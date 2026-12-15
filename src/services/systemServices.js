import { supabase } from "@/lib/supabase";
import { backupAllToExcel } from "@/helpers/adminConfig/backupExcel";

export const systemServices = {
  async getCurrentSetting() {
    const { data, error } = await supabase
      .from("system_settings")
      .select("*")
      .single();

    if (error) throw error;

    return data;
  },

  async updateNewSetting(data) {
    const { error } = await supabase
      .from("system_settings")
      .update(data)
      .eq("id", 1);

    if (error) throw error;
  },
  // Lắng nghe thay đổi realtime, trả về hàm để hủy lắng nghe
  subscribeSetting(callback) {
    const channel = supabase
      .channel("system-settings")
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "system_settings",
          filter: "id=eq.1",
        },
        (payload) => callback(payload.new),
      )
      .subscribe();

    return () => supabase.removeChannel(channel);
  },
  async backupData() {
    await backupAllToExcel();
  },
};
