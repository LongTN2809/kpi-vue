import { supabase } from "@/lib/supabase";
export const maintenanceServices = {
  async deleteMaintenanceFolder(folderId, folderType) {
    const isParent = folderType === "parent";
    const functionName = isParent
      ? "delete_maintenance_parent_folder"
      : "delete_maintenance_child_folder";

    const { data, error } = await supabase.rpc(functionName, {
      p_folder_id: folderId,
    });

    if (error) throw error;

    const urls = Array.isArray(data?.storage_urls) ? data.storage_urls : [];
    const storagePaths = [
      ...new Set(
        urls
          .flatMap((url) => String(url).split(/\r?\n/))
          .map((url) => this.getTaskEvidencePath(url))
          .filter(Boolean),
      ),
    ];

    if (storagePaths.length === 0) {
      return { ...data, storageCleanup: null };
    }

    const { data: removed, error: storageError } = await supabase.storage
      .from("task-evidence")
      .remove(storagePaths);

    return {
      ...data,
      storageCleanup: {
        removed: removed || [],
        error: storageError,
      },
    };
  },

  getTaskEvidencePath(url) {
    const value = String(url || "").trim();
    if (!value) return null;

    try {
      const parsed = new URL(value);
      const marker = "/task-evidence/";
      const markerIndex = parsed.pathname.indexOf(marker);
      if (markerIndex >= 0) {
        return decodeURIComponent(
          parsed.pathname.slice(markerIndex + marker.length),
        );
      }
    } catch {
      // URL thuần không có scheme vẫn có thể là đường dẫn Storage.
    }

    if (value.includes("/task-evidence/")) {
      const path = value.split("/task-evidence/")[1].split(/[?#]/)[0];
      return decodeURIComponent(path);
    }

    return /^[^/?#]+\/maintenance\/[^?#]+$/.test(value) ? value : null;
  },
  async createFolder(data) {
    const { error } = await supabase.from("maintenance_folders").insert(data);

    if (error) throw error;
  },
  async getAllFolders() {
    const { data, error } = await supabase
      .from("maintenance_folders")
      .select("id, name, parent_id");

    if (error) throw error;
    return data;
  },

  async getAllForms() {
    const { data, error } = await supabase
      .from("maintenance_forms")
      .select("*");

    if (error) throw error;

    return data;
  },

  async getSubmissionCountsByFolder() {
    const { data, error } = await supabase
      .from("form_submissions")
      .select("maintenance_forms(folder_id, sub_folder_id)");

    if (error) throw error;

    const parentCounts = {};
    const childCounts = {};

    for (const submission of data || []) {
      const form = Array.isArray(submission.maintenance_forms)
        ? submission.maintenance_forms[0]
        : submission.maintenance_forms;
      if (!form) continue;

      if (form.folder_id != null) {
        parentCounts[form.folder_id] = (parentCounts[form.folder_id] || 0) + 1;
      }

      if (form.sub_folder_id != null) {
        childCounts[form.sub_folder_id] =
          (childCounts[form.sub_folder_id] || 0) + 1;
      }
    }

    return { parentCounts, childCounts };
  },

  async getFormQuestions(formId) {
    const { data, error } = await supabase
      .from("form_questions")
      .select(
        "id, step_order, question_title, description, answer_type, options",
      )
      .eq("form_id", formId)
      .order("step_order", { ascending: true });

    if (error) throw error;
    return data;
  },

  async createForm(form) {
    const { data, error } = await supabase
      .from("maintenance_forms")
      .insert(form)
      .select("id")
      .single();

    if (error) throw error;
    return data;
  },

  async createFormQuestions(questions) {
    const { error } = await supabase.from("form_questions").insert(questions);

    if (error) throw error;
  },

  async uploadMaintenanceImage(file, taskId, kind) {
    const fileExtension = file.name.split(".").pop()?.toLowerCase() || "png";
    const filePath = `${taskId}/maintenance/${kind}-${Date.now()}.${fileExtension}`;

    const { error: uploadError } = await supabase.storage
      .from("task-evidence")
      .upload(filePath, file);

    if (uploadError) throw uploadError;

    return filePath;
  },

  async createFormSubmission(submission) {
    const { data, error } = await supabase
      .from("form_submissions")
      .insert(submission)
      .select()
      .single();

    if (error) throw error;
    return data;
  },

  async getMaintenanceFolder(folderId) {
    if (!folderId) return null;

    const { data, error } = await supabase
      .from("maintenance_folders")
      .select("id, name, parent_id")
      .eq("id", folderId)
      .maybeSingle();

    if (error) throw error;
    return data;
  },

  async getDirectChildFolders(parentId) {
    if (!parentId) return [];

    const { data, error } = await supabase
      .from("maintenance_folders")
      .select("id")
      .eq("parent_id", parentId);

    if (error) throw error;
    return data || [];
  },

  async getFormIdsForFolder(folderId) {
    const folder = await this.getMaintenanceFolder(folderId);
    if (!folder) return [];

    if (folder.parent_id != null) {
      const parentId = folder.parent_id;
      const { data, error } = await supabase
        .from("maintenance_forms")
        .select("id")
        .eq("folder_id", parentId)
        .eq("sub_folder_id", folder.id);

      if (error) throw error;
      return (data || []).map((form) => form.id);
    }

    const parentId = folder.id;
    const childFolders = await this.getDirectChildFolders(parentId);
    const childIds = childFolders.map((child) => child.id);

    const { data: parentForms, error: parentFormsError } = await supabase
      .from("maintenance_forms")
      .select("id")
      .eq("folder_id", parentId)
      .is("sub_folder_id", null);

    if (parentFormsError) throw parentFormsError;

    let childForms = [];
    if (childIds.length > 0) {
      const { data, error } = await supabase
        .from("maintenance_forms")
        .select("id")
        .eq("folder_id", parentId)
        .in("sub_folder_id", childIds);

      if (error) throw error;
      childForms = data || [];
    }

    return [
      ...new Set(
        [...(parentForms || []), ...childForms].map((form) => form.id),
      ),
    ];
  },

  async getFormOfMonth(selectedMonth, folderId) {
    const formIds = await this.getFormIdsForFolder(folderId);
    if (formIds.length === 0) {
      return { forms: [], total: 0 };
    }

    const year = new Date().getFullYear();
    const month = Number(selectedMonth);

    const startDate = new Date(year, month - 1, 1).toISOString();
    const endDate = new Date(year, month, 1).toISOString();

    const { data, count, error } = await supabase
      .from("form_submissions")
      .select(
        `
        *,
        staff_submit:users!form_submissions_staff_submit_id_fkey (
          display_name
        ),
        technician:users!form_submissions_technician_id_fkey (
          display_name
        ),
        lead_tech:users!form_submissions_lead_tech_id_fkey (
          display_name
        ),
        maintenance_forms (
          form_name, folder_id, sub_folder_id
        )
      `,
        { count: "exact" },
      )
      .in("form_id", formIds)
      .gte("submitted_at", startDate)
      .lt("submitted_at", endDate)
      .order("submitted_at", { ascending: false });

    if (error) {
      console.error("Lỗi lấy dữ liệu:", error);
      return { forms: [], total: 0 };
    }

    return { forms: data, total: count };
  },
  async deleteFormSubmitted(formId) {
    const { error } = await supabase
      .from("form_submissions")
      .delete()
      .eq("id", formId);
    if (error) throw error;
  },

  async getMaintenanceImageUrl(filePath) {
    const { data, error } = await supabase.storage
      .from("task-evidence")
      .createSignedUrl(filePath, 60 * 60 * 24 * 7);

    if (error) throw error;

    return data.signedUrl;
  },
};
