<script setup>
import { computed, ref, onMounted, watch } from "vue";
import { maintenanceServices } from "@/services/maintenanceServices";
import MaintenanceFolderList from "@/components/maintenanceFolderList.vue";
import { MagicString } from "vue/compiler-sfc";
import FormSubmitted from "@/components/formSubmitted.vue";
// Load cac folder cha va con cho phan sidebar trai
const allFolders = ref([]);
const folder_groups = new Map();
const rootFolders = ref([]);
const selectedParentId = ref("");
const selectedChildId = ref("");
const formName = ref("");
const questions = ref([]);
const formError = ref("");
const formSuccess = ref("");
const isSaving = ref(false);
const submissionCounts = ref({
  parentCounts: {},
  childCounts: {},
});

const month = ref(new Date().getMonth() + 1);
const form_data = ref({
  forms: [],
  total: 0,
});
const isAddFolderBoxOpen = ref(false);
const isAddChildOpen = ref(false);
const folder_name = ref("");
const selectedStorageParentId = ref("");
const msg_create_folder_success = ref("");
const selectedFolderId = ref(null);
const childFolders = computed(() =>
  allFolders.value.filter(
    (folder) => folder.parent_id === selectedParentId.value,
  ),
);

const loadFolders = async () => {
  allFolders.value = await maintenanceServices.getAllFolders();
};

const loadSubmissionCounts = async () => {
  submissionCounts.value =
    await maintenanceServices.getSubmissionCountsByFolder();
};

const refreshFolderData = async () => {
  await Promise.all([loadFolders(), loadSubmissionCounts()]);
  separate();
};
// Ham phan nhom
const separate = () => {
  rootFolders.value = [];
  folder_groups.clear();

  // Chuan bi children cho tung folder
  allFolders.value.forEach((folder) => {
    folder.children = [];
    folder_groups.set(folder.id, folder);
  });

  allFolders.value.forEach((folder) => {
    if (folder.parent_id != null) {
      const parent = folder_groups.get(folder.parent_id);
      if (parent) parent.children.push(folder);
    } else {
      rootFolders.value.push(folder);
    }
  });
};

const createQuestion = () => ({
  question_title: "",
  description: "",
  answer_type: "radio",
  options: "YES, NO, N/A",
});

const addQuestion = () => {
  questions.value.push(createQuestion());
};

const removeQuestion = (index) => {
  questions.value.splice(index, 1);
};

const onParentFolderChange = () => {
  selectedChildId.value = "";
};

const validateForm = () => {
  if (!formName.value.trim()) {
    return "Vui lòng nhập tên biểu mẫu.";
  }

  if (!selectedParentId.value) {
    return "Vui lòng chọn thư mục cha.";
  }

  if (questions.value.length === 0) {
    return "Vui lòng thêm ít nhất một bước kiểm tra.";
  }

  for (let index = 0; index < questions.value.length; index += 1) {
    const question = questions.value[index];

    if (!question.question_title.trim()) {
      return `Vui lòng nhập tiêu đề câu hỏi ở bước ${index + 1}.`;
    }

    if (!question.answer_type) {
      return `Vui lòng chọn kiểu trả lời ở bước ${index + 1}.`;
    }

    if (question.answer_type === "radio" && !question.options.trim()) {
      return `Vui lòng nhập các lựa chọn ở bước ${index + 1}.`;
    }
  }

  return "";
};

const submitForm = async () => {
  formError.value = "";
  formSuccess.value = "";

  const validationError = validateForm();
  if (validationError) {
    formError.value = validationError;
    return;
  }

  isSaving.value = true;

  try {
    const form = await maintenanceServices.createForm({
      form_name: formName.value.trim(),
      folder_id: selectedParentId.value,
      sub_folder_id: selectedChildId.value || null,
    });

    const questionRows = questions.value.map((question, index) => ({
      form_id: form.id,
      step_order: index + 1,
      question_title: question.question_title.trim(),
      description: question.description.trim() || null,
      answer_type: question.answer_type,
      options:
        question.answer_type === "radio" ? question.options.trim() : null,
    }));

    await maintenanceServices.createFormQuestions(questionRows);
    await loadSubmissionCounts();

    formSuccess.value = "Tạo biểu mẫu bảo trì thành công.";
    formName.value = "";
    selectedParentId.value = "";
    selectedChildId.value = "";
    questions.value = [createQuestion()];
  } catch (error) {
    console.error("Lỗi tạo biểu mẫu bảo trì:", error);
    formError.value = error?.message || "Không thể tạo biểu mẫu bảo trì.";
  } finally {
    isSaving.value = false;
  }
};

const loadFormDependOnMonth = async (id) => {
  form_data.value = await maintenanceServices.getFormOfMonth(month.value, id);
  selectedFolderId.value = id;
  console.log(form_data.value);
};

onMounted(async () => {
  try {
    await refreshFolderData();
    addQuestion();
  } catch (error) {
    console.error("Lỗi tải thư mục bảo trì:", error);
    formError.value = error?.message || "Không thể tải danh sách thư mục.";
  }
});

const addFolder = () => {
  isAddFolderBoxOpen.value = true;
  folder_name.value = "";
  msg_create_folder_success.value = "";
  selectedStorageParentId.value = "";
};

const addChildFolder = () => {
  isAddFolderBoxOpen.value = true;
  isAddChildOpen.value = true;
  folder_name.value = "";
  msg_create_folder_success.value = "";
  selectedStorageParentId.value = "";
};

const createFolder = async () => {
  const data = {
    name: folder_name.value,
    parent_id: selectedStorageParentId.value || null,
  };
  await maintenanceServices.createFolder(data);
  await refreshFolderData();
  msg_create_folder_success.value = "Tạo folder thành công";
};

const notifyFolderDeleteResult = (message, type = "success") => {
  const toast = globalThis.showCustomToast;
  if (typeof toast === "function") {
    toast(message, type);
  } else if (type === "success") {
    formSuccess.value = message;
  } else {
    formError.value = message;
  }
};

const handleDeleteChildFolder = async (_parent, child) => {
  if (!child?.id) return;

  const confirmed = window.confirm(
    `Xóa thư mục con "${child.name}"?\nThao tác này sẽ xóa các phiếu, câu hỏi và biểu mẫu thuộc thư mục con.`,
  );
  if (!confirmed) return;

  try {
    const result = await maintenanceServices.deleteMaintenanceFolder(
      child.id,
      "child",
    );
    await refreshFolderData();

    if (result?.storageCleanup?.error) {
      notifyFolderDeleteResult(
        "Đã xóa dữ liệu thư mục con. Dọn file Storage chưa hoàn tất.",
        "error",
      );
    } else {
      notifyFolderDeleteResult(
        `Đã xóa thư mục con "${child.name}" thành công.`,
        "success",
      );
    }
  } catch (error) {
    console.error("Lỗi xóa thư mục con bảo trì:", error);
    notifyFolderDeleteResult(
      error?.message || "Không thể xóa thư mục con bảo trì.",
      "error",
    );
  }
};

const handleDeleteParentFolder = async (parent) => {
  if (!parent?.id) return;

  const confirmed = window.confirm(
    `Xóa thư mục cha "${parent.name}" và toàn bộ thư mục con?\nThao tác này sẽ xóa các phiếu, câu hỏi và biểu mẫu liên quan.`,
  );
  if (!confirmed) return;

  try {
    const result = await maintenanceServices.deleteMaintenanceFolder(
      parent.id,
      "parent",
    );
    await refreshFolderData();

    if (result?.storageCleanup?.error) {
      notifyFolderDeleteResult(
        "Đã xóa dữ liệu thư mục cha. Dọn file Storage chưa hoàn tất.",
        "error",
      );
    } else {
      notifyFolderDeleteResult(
        `Đã xóa thư mục cha "${parent.name}" và thư mục con thành công.`,
        "success",
      );
    }
  } catch (error) {
    console.error("Lỗi xóa thư mục cha bảo trì:", error);
    notifyFolderDeleteResult(
      error?.message || "Không thể xóa thư mục cha bảo trì.",
      "error",
    );
  }
};

const folderName = computed(() => {
  const folder = allFolders.value.find((folder) => {
    return folder.id == selectedFolderId.value;
  });

  return folder ? folder.name : "";
});
console.log(folderName.value);

const handleFormDeleted = async () => {
  await loadFormDependOnMonth(selectedFolderId.value);
  await loadSubmissionCounts();
};
</script>

<template>
  <main style="margin-top: 20px; display: flex; gap: 20px">
    <aside class="left-sidebar">
      <header>
        <h3><i class="fa-solid fa-folder-open"></i>Thư mục hệ thống</h3>
        <div class="folder-actions">
          <button @click="addFolder">Thêm thư mục</button>
          <button @click="addChildFolder">Thêm thư mục con</button>
        </div>
      </header>

      <div class="folders">
        <MaintenanceFolderList
          :root-folders="rootFolders"
          :submission-counts="submissionCounts"
          @delete-parent="handleDeleteParentFolder"
          @delete-child="handleDeleteChildFolder"
          @selected-folder-id="loadFormDependOnMonth"
        />
      </div>
    </aside>
    <div class="right">
      <!-- Thiết kế form và thư viện biểu mẫu -->
      <div class="top-content">
        <!-- Thiết kế Form Bảo Trì -->
        <main class="form-designer">
          <div class="section-header">
            <h3>
              <i class="fa-solid fa-wand-magic-sparkles"></i> Thiết kế Form Bảo
              Trì (V2.8)
            </h3>
            <span>Tùy biến cao</span>
          </div>

          <div class="form-group">
            <label>TÊN FORM HỆ THỐNG</label>
            <input
              v-model="formName"
              type="text"
              placeholder="Ví dụ: COOLING TOWER, MÁY PHÁT ĐIỆN"
            />
          </div>

          <div class="form-group">
            <label>THƯ MỤC CHỈ ĐỊNH LƯU TRỮ</label>
            <select v-model="selectedParentId" @change="onParentFolderChange">
              <option value="">Chọn thư mục cha</option>
              <option
                v-for="folder in rootFolders"
                :key="folder.id"
                :value="folder.id"
              >
                {{ folder.name }}
              </option>
            </select>
          </div>

          <div class="form-group">
            <label>THƯ MỤC CON LƯU TRỮ</label>
            <select v-model="selectedChildId" :disabled="!selectedParentId">
              <option value="">Không chọn (dùng thư mục cha)</option>
              <option
                v-for="folder in childFolders"
                :key="folder.id"
                :value="folder.id"
              >
                {{ folder.name }}
              </option>
            </select>
          </div>

          <div class="section-title">HẠNG MỤC KIỂM TRA & CÂU HỎI</div>

          <div
            v-for="(question, index) in questions"
            :key="index"
            class="question-card"
          >
            <div class="question-header">
              <strong>Bước {{ index + 1 }}</strong>
              <button
                type="button"
                class="btn-delete"
                @click="removeQuestion(index)"
              >
                🗑 Xóa
              </button>
            </div>

            <input
              v-model="question.question_title"
              type="text"
              placeholder="Tên câu hỏi (ví dụ: KIỂM TRA ĐIỆN ÁP TRỤC)"
            />
            <textarea
              v-model="question.description"
              placeholder="Mô tả quy trình kiểm tra cụ thể..."
            ></textarea>

            <div class="form-row">
              <div>
                <label>KIỂU TRẢ LỜI</label>
                <select v-model="question.answer_type">
                  <option value="radio">Lựa chọn (Radio Button)</option>
                  <option value="text">Văn bản</option>
                  <option value="date">Ngày</option>
                </select>
              </div>
              <div v-if="question.answer_type === 'radio'">
                <label>CÁC LỰA CHỌN CÂU TRẢ LỜI</label>
                <input
                  v-model="question.options"
                  type="text"
                  placeholder="YES, NO, N/A"
                />
              </div>
            </div>
          </div>

          <button type="button" class="btn-add" @click="addQuestion">
            ＋ Thêm bước kiểm tra mới
          </button>
          <p v-if="formError" class="form-message form-error">
            {{ formError }}
          </p>
          <p v-if="formSuccess" class="form-message form-success">
            {{ formSuccess }}
          </p>
          <button
            type="button"
            class="btn-submit"
            :disabled="isSaving"
            @click="submitForm"
          >
            {{ isSaving ? "ĐANG TẠO..." : "TẠO BIỂU MẪU MỚI" }}
          </button>
        </main>

        <!-- Thư viện biểu mẫu -->
        <aside class="form-library">
          <div class="section-header">
            <h3>
              <i class="fa-solid fa-list-check"></i> Thư viện biểu mẫu sẵn có
            </h3>
          </div>

          <!-- <div class="library-list">
            <div v-for="form in " :key="form.id" class="library-item">
              <div class="library-info">
                <strong>{{ form.name }}</strong>
                <small>{{ form.folder }}</small>
              </div>
              <div class="library-actions">
                <button>Xem trước</button>
                <button class="btn-edit">Sửa</button>
                <button class="btn-delete">Xóa</button>
              </div>
            </div>
          </div> -->
        </aside>
      </div>

      <!-- Các phiếu đã nộp -->
      <section class="submitted_forms">
        <div class="submitted-header">
          <h3>
            <i class="fa-solid fa-folder-open"></i>
            Các phiếu đã nộp trong thư mục:
            <span>{{ folderName }}</span>
          </h3>

          <div class="submitted-actions">
            <button>▤ Tải PDF hàng loạt</button>
            <select
              v-model="month"
              @change="loadFormDependOnMonth(selectedFolderId)"
            >
              <option value="1">Tháng 1</option>
              <option value="2">Tháng 2</option>
              <option value="3">Tháng 3</option>
              <option value="4">Tháng 4</option>
              <option value="5">Tháng 5</option>
              <option value="6">Tháng 6</option>
              <option value="7">Tháng 7</option>
              <option value="9">Tháng 8</option>
              <option value="8">Tháng 9</option>
              <option value="10">Tháng 10</option>
              <option value="11">Tháng 11</option>
              <option value="12">Tháng 12</option>
            </select>
          </div>
        </div>

        <div v-if="form_data.forms.length <= 0" class="submitted-empty">
          Thư mục trống.
        </div>
        <div v-else class="submitted-forms">
          <FormSubmitted
            :form_data="form_data"
            @delete-form-submitted="handleFormDeleted"
          />
        </div>
      </section>
    </div>
  </main>

  <!--Box Tao folder -->
  <Teleport to="body">
    <div
      v-show="isAddFolderBoxOpen"
      class="overlay"
      @click="isAddFolderBoxOpen = false"
    ></div>

    <div v-show="isAddFolderBoxOpen" class="addFolderBox">
      <button
        type="button"
        class="close-folder-box"
        aria-label="Đóng hộp thêm thư mục"
        @click="isAddFolderBoxOpen = false"
      >
        ×
      </button>
      <h2>Nhập tên thư mục</h2>
      <input
        v-model="folder_name"
        type="text"
        class="folderName"
        placeholder="THƯ MỤC A"
        required
      />

      <select v-show="isAddChildOpen" v-model="selectedStorageParentId">
        <option value="">Chọn thư mục cha</option>
        <option
          v-for="folder in rootFolders"
          :key="folder.id"
          :value="folder.id"
        >
          {{ folder.name }}
        </option>
      </select>
      <div class="btn-actions">
        <button
          type="button"
          class="cancle"
          aria-label="Hủy tạo thư mục"
          @click="isAddFolderBoxOpen = false"
        >
          Hủy
        </button>
        <button
          type="button"
          class="createFolder"
          aria-label="Tạo thư mục"
          @click="createFolder"
        >
          Tạo
        </button>
      </div>

      <h3
        style="text-align: center; color: green"
        v-if="msg_create_folder_success"
        class="message"
      >
        {{ msg_create_folder_success }}
      </h3>
    </div>
  </Teleport>
</template>

<style scoped>
/* Lớp phủ nền */
.overlay {
  position: fixed;
  inset: 0;
  background: rgba(15, 23, 42, 0.55);
  backdrop-filter: blur(3px);
  z-index: 9998;
}

/* Hộp thêm thư mục */
.addFolderBox {
  position: fixed;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);

  width: min(450px, calc(100% - 32px));
  padding: 28px;

  background: var(--card-bg, #ffffff);
  color: var(--text-color, #1e293b);

  border: 1px solid var(--border-color, #e2e8f0);
  border-radius: 14px;
  box-shadow: 0 20px 60px rgba(0, 0, 0, 0.2);

  z-index: 9999;
}

.btn-actions {
  display: flex;
  justify-content: end;
  gap: 10px;
}

.createFolder {
  width: 60px;
  height: 30px;
  cursor: pointer;
  background-color: var(--color-primary);
  color: white;
  border: none;
  outline: none;
  border-radius: 5px;
}

.cancle {
  width: 60px;
  height: 30px;
  cursor: pointer;
  background: var(--color-bg-mute);
  color: var(--color-text-light);
  border: none;
  outline: none;
  border-radius: 5px;
}
.createFolder:hover {
  background: var(--color-primary-dark);
}
.close-folder-box {
  position: absolute;
  top: -6px;
  right: 6px;
  background: none;
  color: red;
  outline: none;
  border: none;
  font-size: 38px;
  cursor: pointer;
}

/* Tiêu đề */
.addFolderBox h2 {
  font-size: 21px;
  font-weight: 700;
  margin-bottom: 20px;
  color: black;
}

/* Input và Select */
.addFolderBox input,
.addFolderBox select {
  width: 100%;
  padding: 12px 14px;
  margin-bottom: 14px;

  border: 1px solid var(--border-color, #cbd5e1);
  border-radius: 8px;

  background: var(--input-bg, #ffffff);
  color: var(--text-color, #1e293b);

  font-size: 14px;
  outline: none;
  box-sizing: border-box;
}

.addFolderBox input:focus,
.addFolderBox select:focus {
  border-color: #0284c7;
  box-shadow: 0 0 0 3px rgba(2, 132, 199, 0.12);
}
.left-sidebar {
  padding: 1.25rem;
  background-color: var(--color-bg);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  width: 25%;
}

/* ---- Header ---- */
.left-sidebar > header {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  padding-bottom: 0.9rem;
  margin-bottom: 0.9rem;
  border-bottom: 1px solid var(--color-border);
}

.left-sidebar h3 {
  margin: 0;
  font-size: 1rem;
}

.left-sidebar h3 i {
  margin-right: 0.5rem;
  color: var(--color-warning);
}

.folder-actions {
  display: flex;
  gap: 0.5rem;
}

.folder-actions button {
  flex: 1;
  padding: 0.45rem 0.6rem;
  font-family: var(--font-body);
  font-size: 0.75rem;
  font-weight: 600;
  color: var(--color-primary);
  background-color: var(--color-tertiary);
  border: none;
  border-radius: var(--radius-sm);
  cursor: pointer;
  transition:
    background-color var(--transition-fast),
    color var(--transition-fast);
}

.folder-actions button:hover {
  background-color: var(--color-primary);
  color: #ffffff;
}

/* ---- Khung bên phải: xếp dọc (top-content, rồi phiếu đã nộp) ---- */
.right {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 1.5rem;
}

/* ---- Hàng trên: form designer + thư viện, xếp ngang ---- */
.top-content {
  display: flex;
  align-items: flex-start;
  gap: 1.5rem;
}

.form-designer {
  flex: 1.8 1 0;
  min-width: 0;
}

.form-library {
  flex: 1 1 0;
  min-width: 0;
}

/* ---- Card dùng chung ---- */
.form-designer,
.form-library,
.submitted_forms {
  padding: 1.25rem 1.5rem;
  background-color: var(--color-bg);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
}

.section-header,
.submitted-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  padding-bottom: 0.9rem;
  margin-bottom: 1rem;
  border-bottom: 1px solid var(--color-border);
}

.section-header h3,
.submitted-header h3 {
  margin: 0;
  font-size: 1rem;
}

.section-header h3 i,
.submitted-header h3 i {
  margin-right: 0.4rem;
  color: var(--color-primary);
}

.section-header > span {
  padding: 0.2rem 0.6rem;
  font-size: 0.7rem;
  font-weight: 600;
  color: var(--color-text-light);
  background-color: var(--color-bg-mute);
  border-radius: 999px;
}

/* ---- Form designer ---- */
.form-group {
  margin-bottom: 1rem;
}

/* label nhỏ, hoa, màu nhạt: dùng chung cho cả .form-group và .form-row */
.form-designer label {
  font-size: 0.7rem;
  font-weight: 600;
  letter-spacing: 0.03em;
  text-transform: uppercase;
  color: var(--color-text-light);
}

.section-title {
  margin: 1.5rem 0 0.9rem;
  padding-top: 1rem;
  border-top: 1px solid var(--color-border);
  font-size: 0.75rem;
  font-weight: 700;
  letter-spacing: 0.03em;
  color: var(--color-primary);
}

/* ---- Thẻ câu hỏi ---- */
.question-card {
  padding: 1rem;
  background-color: var(--color-bg-soft);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
}

.question-card + .question-card {
  margin-top: 0.75rem;
}

.question-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 0.75rem;
  font-size: 0.85rem;
  color: var(--color-primary);
}

.question-card > input,
.question-card > textarea {
  margin-bottom: 0.75rem;
}

.question-card textarea {
  min-height: 80px;
  resize: vertical;
}

.form-row {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 1rem;
  padding-top: 0.75rem;
  border-top: 1px dashed var(--color-border);
}

/* ---- Các nút (không dùng class .btn nên tự khai báo font/con trỏ) ---- */
.btn-delete,
.btn-edit,
.library-actions button,
.btn-add,
.btn-submit,
.submitted-actions button {
  font-family: var(--font-body);
  cursor: pointer;
  transition:
    background-color var(--transition-fast),
    color var(--transition-fast);
}

/* Nút xoá dạng chữ đỏ, dùng chung cho cả câu hỏi và thư viện */
.btn-delete {
  padding: 0;
  background: none;
  border: none;
  color: var(--color-danger);
  font-size: 0.8rem;
  font-weight: 600;
}
.btn-delete:hover {
  text-decoration: underline;
}

.btn-add {
  width: 100%;
  margin-top: 1rem;
  padding: 0.7rem;
  background-color: var(--color-tertiary);
  border: 1.5px dashed var(--color-primary);
  border-radius: var(--radius-sm);
  color: var(--color-primary);
  font-size: 0.85rem;
  font-weight: 600;
}
.btn-add:hover {
  background-color: var(--color-primary);
  color: #ffffff;
}

.btn-submit {
  width: 100%;
  margin-top: 0.75rem;
  padding: 0.85rem;
  background-color: var(--color-primary);
  border: none;
  border-radius: var(--radius-sm);
  color: #ffffff;
  font-size: 0.85rem;
  font-weight: 700;
  letter-spacing: 0.03em;
}
.btn-submit:hover {
  background-color: var(--color-primary-dark);
}

.btn-submit:disabled {
  cursor: not-allowed;
  opacity: 0.65;
}

.form-message {
  margin: 0.75rem 0 0;
  padding: 0.65rem 0.75rem;
  border-radius: var(--radius-sm);
  font-size: 0.8rem;
}

.form-error {
  background-color: rgba(220, 38, 38, 0.1);
  color: var(--color-danger);
}

.form-success {
  background-color: rgba(22, 163, 74, 0.1);
  color: #16a34a;
}

/* ---- Thư viện biểu mẫu ---- */
.library-list {
  display: flex;
  flex-direction: column;
  gap: 0.6rem;
  max-height: 560px; /* chỉnh theo chiều cao form designer của bạn */
  overflow-y: auto;
  padding-right: 0.25rem;
}

.library-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  padding: 0.75rem 0.9rem;
  background-color: var(--color-bg-soft);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-sm);
  transition: border-color var(--transition-fast);
}
.library-item:hover {
  border-color: var(--color-primary);
}

.library-info {
  min-width: 0;
}
.library-info strong {
  display: block;
  font-size: 0.85rem;
  text-transform: uppercase;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.library-info small {
  color: var(--color-text-light);
  font-size: 0.75rem;
}

.library-actions {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  flex-shrink: 0;
}

.library-actions button {
  padding: 0.3rem 0.6rem;
  background: none;
  border: none;
  border-radius: var(--radius-sm);
  color: var(--color-primary);
  font-size: 0.75rem;
  font-weight: 600;
}
.library-actions button:hover {
  background-color: var(--color-tertiary);
}

/* nút Sửa: nền vàng nhạt, chữ vàng trộn với màu chữ để vẫn đọc được ở cả 2 theme */
.library-actions .btn-edit {
  background-color: rgba(245, 158, 11, 0.15);
  color: color-mix(in srgb, var(--color-warning) 65%, var(--color-text));
}
.library-actions .btn-edit:hover {
  background-color: rgba(245, 158, 11, 0.28);
}

.library-actions .btn-delete {
  color: var(--color-danger);
}
.library-actions .btn-delete:hover {
  background-color: rgba(220, 38, 38, 0.1);
  text-decoration: none;
}

/* ---- Phiếu đã nộp ---- */
.submitted-header h3 span {
  color: var(--color-primary);
}

.submitted-actions {
  display: flex;
  align-items: center;
  gap: 0.6rem;
}

.submitted-actions select {
  width: auto;
}

.submitted-actions button {
  padding: 0.55rem 0.9rem;
  background-color: var(--color-bg);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-sm);
  color: var(--color-text);
  font-size: 0.8rem;
  font-weight: 600;
}
.submitted-actions button:hover {
  background-color: var(--color-bg-mute);
}

.submitted-empty {
  padding: 2.5rem 0;
  text-align: center;
  color: var(--color-text-light);
  font-size: 0.85rem;
}

/* ---- Màn hình hẹp: form designer và thư viện xếp dọc ---- */
@media (max-width: 1200px) {
  .top-content {
    flex-direction: column;
    align-items: stretch;
  }
}
</style>
