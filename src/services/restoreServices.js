import { supabase } from "@/lib/supabase";
export const restoreService = {
  async restoreTable(tableName, rows) {
    const { data, error } = await supabase
      .from(tableName)
      .upsert(rows)
      .select();

    if (error) {
      console.log("Lỗi restore:", error);
      console.log("Table:", tableName);
      console.log("Rows:", rows);

      throw error;
    }

    return data;
  },
  async restoreSingletonTable(tableName, rows) {
    if (!rows || rows.length !== 1) {
      throw new Error(`Bảng ${tableName} phải có đúng 1 dòng để khôi phục`);
    }

    const row = rows[0];

    // Lấy id để xác định dòng cần cập nhật
    const id = row.id;

    if (id === undefined || id === null || id === "") {
      throw new Error(`Không tìm thấy ID của bảng singleton ${tableName}`);
    }

    // Không gửi id khi UPDATE vì id là identity column
    const updateData = { ...row };
    delete updateData.id;

    const { data, error } = await supabase
      .from(tableName)
      .update(updateData)
      .eq("id", id)
      .select();

    if (error) {
      throw error;
    }

    return data;
  },
};
