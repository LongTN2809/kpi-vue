import { supabase } from "@/lib/supabase";

export const userServices = {
  // Lay id , ten nhan vien
  async getUserInfor() {
    const { data, error } = await supabase
      .from("users")
      .select("id, display_name, role");

    if (error) throw error;
    return data;
  },
  async saveUserProfile(userData) {
    const { error } = await supabase.from("users").insert(userData);
    if (error) {
      error.serviceName = "saveUserProfile";
      throw error;
    }
  },
  async getAllUserProfiles() {
    const { data, error } = await supabase.from("users").select("*");

    if (error) {
      throw error;
    }

    return data;
  },
  async registerAuthUser(userEmail, userPassword) {
    const { data: authData, error: authError } = await supabase.auth.signUp({
      email: userEmail,
      password: userPassword,
    });

    if (authError) {
      authError.serviceName = "registerAuthUser";
      throw authError;
    }
    return authData;
  },
  async getUser() {
    const { data, error } = await supabase.auth.getUser();
    if (error) {
      console.error("Lỗi lấy thông tin:", error);
      return;
    }

    return data.user;
  },
  async getRoleOfUser(userId) {
    const { data, error } = await supabase
      .from("users")
      .select("role")
      .eq("id", userId)
      .maybeSingle();

    if (error) throw error;

    return data;
  },
  async deleteAuthUser(userId) {
    const { data, error } = await supabase.functions.invoke("delete-user", {
      body: {
        userId,
      },
    });

    if (error) throw error;

    return data;
  },
  async deleteUserProfile(userId) {
    const { error } = await supabase.from("users").delete().eq("id", userId);

    if (error) throw error;

    return true;
  },
};
