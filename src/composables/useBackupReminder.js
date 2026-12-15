import { ref, onMounted, onUnmounted } from "vue";
import { supabase } from "@/lib/supabase";
import { systemServices } from "@/services/systemServices";

export function useBackupReminder(handleBackup) {
  const showReminder = ref(false);
  let timer = null;

  // ⚠️ SỬA đúng bảng/cột lưu quyền admin của bạn
  const isAdmin = async () => {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) return false;

    const { data } = await supabase
      .from("users")
      .select("role")
      .eq("id", session.user.id)
      .single();

    return data?.role === "admin";
  };

  const check = async () => {
    if (showReminder.value) return;         // đang hiện popup thì thôi
    if (!(await isAdmin())) return;         // chỉ nhắc admin

    const s = await systemServices.getCurrentSetting();
    if (!s.backup_interval_days) return;    // 0 = tắt nhắc

    const dueAt =
      new Date(s.last_backup_at).getTime() +
      s.backup_interval_days * 24 * 60 * 60 * 1000;

    if (Date.now() >= dueAt) showReminder.value = true;
  };

  const markDone = () =>
    systemServices.updateNewSetting({
      last_backup_at: new Date().toISOString(),
    });

  // OK: backup rồi ghi mốc
  const confirm = async () => {
    showReminder.value = false;
    await handleBackup();
    await markDone();
  };

  // Hủy: không backup, chỉ ghi mốc, tới kỳ sau mới nhắc
  const cancel = async () => {
    showReminder.value = false;
    await markDone();
  };

  onMounted(() => {
    check();
    timer = setInterval(check, 10 * 60 * 1000); // kiểm tra mỗi 10 phút
  });
  onUnmounted(() => clearInterval(timer));

  return { showReminder, confirm, cancel };
}