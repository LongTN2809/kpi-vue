import { ref, onMounted, onUnmounted } from "vue";
import { useRouter } from "vue-router";
import { supabase } from "@/lib/supabase";
import { systemServices } from "@/services/systemServices";

export function useMaintenanceWatcher() {
  const router = useRouter();
  const countdown = ref(null); // null = không đếm ngược
  let timer = null;
  let unsubscribe = null;

  // null = chưa đăng nhập, true/false = có phải admin không
  const isAdmin = async () => {
    const {
      data: { session },
    } = await supabase.auth.getSession();
    if (!session) return null;

    const { data } = await supabase
      .from("users")
      .select("role")
      .eq("id", session.user.id)
      .single();

    return data?.role === "1";
  };

  const stopCountdown = () => {
    clearInterval(timer);
    timer = null;
    countdown.value = null;
  };

  const kickOut = async () => {
    stopCountdown();
    await supabase.auth.signOut();
    router.replace({ path: "/login", query: { reason: "maintenance" } });
  };

  const apply = async (setting) => {
    if (!setting.is_maintenance) return stopCountdown(); // admin mở lại thì hủy đếm ngược

    const admin = await isAdmin();
    if (admin !== false) return; // admin hoặc chưa đăng nhập thì bỏ qua
    if (timer) return;

    countdown.value = 30;
    timer = setInterval(() => {
      countdown.value--;
      if (countdown.value <= 0) kickOut();
    }, 1000);
  };

  // phòng khi realtime rớt: quay lại tab thì kiểm tra lại
  const onVisible = async () => {
    if (document.visibilityState === "visible") {
      apply(await systemServices.getCurrentSetting());
    }
  };

  onMounted(async () => {
    apply(await systemServices.getCurrentSetting()); // lúc mở web
    unsubscribe = systemServices.subscribeSetting(apply); // realtime
    document.addEventListener("visibilitychange", onVisible);
  });

  onUnmounted(() => {
    unsubscribe?.();
    stopCountdown();
    document.removeEventListener("visibilitychange", onVisible);
  });

  return { countdown };
}
