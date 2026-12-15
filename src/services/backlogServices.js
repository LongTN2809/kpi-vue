import { supabase } from "@/lib/supabase";

export const backlogServices = {
  async getTaskRedo() {
    const { data, error } = await supabase
      .from("tasks")
      .select("*")
      .or("progress.eq.3,progress.eq.0");

    if (error) throw error;
    return data;
  },

  async getTaskRedoByWeek(weekId) {
    const { data, error } = await supabase
      .from("tasks")
      .select("*")
      .eq("week_id", weekId)
      .or("progress.eq.3,progress.eq.0");

    if (error) throw error;
    return data;
  },
};
