<script setup>
import {
  ref,
  computed,
  watchEffect,
  watch,
  nextTick,
  onMounted,
  onBeforeUnmount,
  useId,
} from "vue";
import { autoResizeTextareas } from "@/helpers/weeklyPlan/autoResizes";
import { taskServices } from "@/services/taskServices";
import { maintenanceServices } from "@/services/maintenanceServices";
import { Html5Qrcode } from "html5-qrcode";
import SignaturePad from "@/components/SignaturePad.vue";
// import { userServices } from "@/services/userServices";
// Data setup
const groups = [
  { id: 1, label: "Bảo trì" },
  { id: 2, label: "Event" },
  { id: 3, label: "Defect" },
  { id: 4, label: "Vận hành" },
  { id: 5, label: "Carpenter" },
];

const dataRow = ref({
  taskId: null,
  shift: "",
  shiftText: "",
  group: "",
  area: "",
  taskContent: "",
  evidence: null,
  system: "",
  form: "",
  progress: "",
  note: "",
  employees: [],
});

const isAssigneeOpen = ref(false);
// Điều khiển trạng thái đóng/mở popup ảnh
const isImageModalOpen = ref(false);
const isMaintenanceFormOpen = ref(false);
const isLoadingQuestions = ref(false);
const maintenanceQuestions = ref([]);
const maintenanceFormError = ref("");
const maintenanceEvidenceError = ref("");
const isUploadingWeeklyEvidence = ref(false);
const weeklyEvidenceError = ref("");
const equipmentName = ref("");
const maintenanceAnswers = ref({});
const maintenanceEvidenceItems = ref([]);
const maintenanceSaveError = ref("");
const isSavingMaintenance = ref(false);
const isQrScannerOpen = ref(false);
const isReadingQrImage = ref(false);
const qrScanNotice = ref("");
const qrScanNoticeType = ref("");
const qrReaderId = useId();
const qrReaderElement = ref(null);
const currentUser = ref(null);
let qrScanner = null;
let qrScannerStarted = false;
let qrScannerCleanupPromise = null;

const searchStaff = ref("");

const isInitializing = ref(true);

const assignedUsers = ref([]);

// Danh sách ID nhân viên đã lưu trong database
const previousStaffIds = ref([]);

let saveTimeOut = null;

const props = defineProps({
  userId: {
    type: String,
    default: null,
  },
  taskDate: Object,
  task: Object,
  staffs: Array,
  folders: Array,
  forms: Array,
  weekId: Number,
  addTask: Function,
  showDate: {
    type: Boolean,
    default: true,
  },
  rowspan: {
    type: Number,
    default: 1,
  },
});

// Đường dẫn tạm để hiển thị ảnh xem trước
const evidenceImages = ref([]);

const previewImageUrl = ref(null);
const employeeSignature = ref("");
const technicalLeadSignature = ref("");
const partnerSupervisorSignature = ref("");
const technicianUserId = ref("");
const leadTechUserId = ref("");
const partnerName = ref("");

// Khi component bị hủy, giải phóng URL tạm
onMounted(() => {
  if (previewImageUrl.value) {
    URL.revokeObjectURL(previewImageUrl.value);
  }
});

// Lay danh sach cac nhan vien duoc phan cong cua moi staff dua tren id cua task tu component cha
const loadAssignedUsers = async (taskId) => {
  if (!taskId) {
    assignedUsers.value = [];
    return;
  }

  try {
    assignedUsers.value = await taskServices.getAssignedUsers(taskId);

    dataRow.value.employees = assignedUsers.value
      .filter((item) => item.users)
      .map((item) => item.users);

    // Lưu lại id những người đã được phân công
    previousStaffIds.value = dataRow.value.employees.map((staff) => staff.id);
  } catch (error) {
    console.error("Lỗi lấy nhân viên:", error);
  }
};

// Filter Staff
const filteredStaffs = computed(() => {
  const keyword = searchStaff.value.toLowerCase().trim();

  if (!keyword) return props.staffs;

  return props.staffs.filter((staff) => {
    return staff.display_name.toLowerCase().includes(keyword);
  });
});

// Filter forms by folder

const filteredForms = computed(() => {
  if (dataRow.value.system == "") return [];

  return props.forms.filter((form) => {
    return (
      form.folder_id === dataRow.value.system ||
      form.sub_folder_id === dataRow.value.system
    );
  });
});

const selectedMaintenanceForm = computed(() =>
  filteredForms.value.find((form) => form.id === dataRow.value.form),
);

const canFillMaintenanceForm = computed(() =>
  Boolean(selectedMaintenanceForm.value),
);

const workDateLabel = computed(() => {
  const date = props.taskDate?.date;
  if (!date) return "";

  const [year, month, day] = date.split("-");
  return year && month && day ? `${day}/${month}/${year}` : date;
});

const getAnswerOptions = (options) =>
  (options || "")
    .split(",")
    .map((option) => option.trim())
    .filter(Boolean);

const dataUrlToFile = async (dataUrl, fileName) => {
  const response = await fetch(dataUrl);
  const blob = await response.blob();
  return new File([blob], fileName, { type: "image/png" });
};

const notifyMaintenanceSaveResult = (message, type) => {
  const toast = globalThis.showCustomToast;
  if (typeof toast === "function") {
    toast(message, type);
  }
};

const notifyQrResult = (message, type) => {
  const toast = globalThis.showCustomToast;
  if (typeof toast === "function") {
    toast(message, type);
    return;
  }

  qrScanNotice.value = message;
  qrScanNoticeType.value = type;
};

const applyScannedEquipmentName = (decodedText) => {
  const value = decodedText.trim();
  if (!value) {
    notifyQrResult("QR không chứa tên thiết bị.", "error");
    return false;
  }

  equipmentName.value = value;
  notifyQrResult("Đã đọc QR thành công!", "success");
  return true;
};

const resetMaintenanceFormFields = () => {
  clearMaintenanceEvidenceItems();
  maintenanceAnswers.value = {};
  equipmentName.value = "";
  employeeSignature.value = "";
  technicalLeadSignature.value = "";
  partnerSupervisorSignature.value = "";
  technicianUserId.value = "";
  leadTechUserId.value = "";
  partnerName.value = "";
  qrScanNotice.value = "";
  qrScanNoticeType.value = "";
  maintenanceEvidenceError.value = "";
  maintenanceSaveError.value = "";
};

const closeQrScanner = async () => {
  if (qrScannerCleanupPromise) {
    await qrScannerCleanupPromise;
    return;
  }

  const scanner = qrScanner;
  if (!scanner) {
    isQrScannerOpen.value = false;
    isReadingQrImage.value = false;
    return;
  }

  qrScannerCleanupPromise = (async () => {
    if (qrScannerStarted) {
      qrScannerStarted = false;
      try {
        await scanner.stop();
      } catch (error) {
        console.error("Lỗi dừng camera quét QR:", error);
      }
    }

    try {
      scanner.clear();
    } catch (error) {
      console.error("Lỗi giải phóng khung quét QR:", error);
    }

    if (qrScanner === scanner) {
      qrScanner = null;
    }
    isQrScannerOpen.value = false;
    isReadingQrImage.value = false;
  })();

  try {
    await qrScannerCleanupPromise;
  } finally {
    qrScannerCleanupPromise = null;
  }
};

const openQrScanner = async () => {
  await closeQrScanner();
  qrScanNotice.value = "";
  isReadingQrImage.value = false;
  isQrScannerOpen.value = true;
  await nextTick();

  try {
    if (!qrReaderElement.value) {
      throw new Error("Không tìm thấy khung quét QR.");
    }

    const scanner = new Html5Qrcode(qrReaderId);
    qrScanner = scanner;
    qrScannerStarted = true;

    await scanner.start(
      { facingMode: "environment" },
      { fps: 10, qrbox: 250 },
      async (decodedText) => {
        if (qrScanner !== scanner || !qrScannerStarted) return;

        if (!applyScannedEquipmentName(decodedText)) {
          await closeQrScanner();
          return;
        }

        await closeQrScanner();
      },
      () => {},
    );
  } catch (error) {
    console.error("Lỗi mở camera quét QR:", error);
    notifyQrResult("Không thể mở camera quét QR.", "error");
    await closeQrScanner();
  }
};

const scanQrFromImage = async (event) => {
  const input = event.currentTarget;
  const file = input.files?.[0];
  if (!file) return;

  qrScanNotice.value = "";
  isQrScannerOpen.value = true;
  isReadingQrImage.value = true;
  await nextTick();

  let scanner = null;
  try {
    if (!qrReaderElement.value) {
      throw new Error("Không tìm thấy khung đọc ảnh QR.");
    }

    scanner = new Html5Qrcode(qrReaderId);
    qrScanner = scanner;
    const decodedText = await scanner.scanFile(file, false);

    if (qrScanner !== scanner) return;
    applyScannedEquipmentName(decodedText);
  } catch (error) {
    console.error("Lỗi đọc ảnh QR:", error);
    if (!scanner || qrScanner === scanner) {
      notifyQrResult("Không tìm thấy QR trong ảnh!", "error");
    }
  } finally {
    input.value = "";
    if (!scanner || qrScanner === scanner) {
      await closeQrScanner();
    }
  }
};

const openMaintenanceForm = async () => {
  if (!canFillMaintenanceForm.value) return;

  resetMaintenanceFormFields();
  isMaintenanceFormOpen.value = true;
  isLoadingQuestions.value = true;
  maintenanceFormError.value = "";
  maintenanceQuestions.value = [];

  try {
    const questions = await maintenanceServices.getFormQuestions(
      selectedMaintenanceForm.value.id,
    );

    maintenanceQuestions.value = questions;
  } catch (error) {
    console.error("Lỗi tải câu hỏi biểu mẫu:", error);
    maintenanceFormError.value =
      error?.message || "Không thể tải danh sách câu hỏi.";
  } finally {
    isLoadingQuestions.value = false;
  }
};

const closeMaintenanceForm = async () => {
  await closeQrScanner();
  isMaintenanceFormOpen.value = false;
  resetMaintenanceFormFields();
};

const saveMaintenanceSubmission = async () => {
  if (isSavingMaintenance.value) return;

  maintenanceSaveError.value = "";
  maintenanceEvidenceError.value = "";

  if (!selectedMaintenanceForm.value) {
    maintenanceSaveError.value = "Vui lòng chọn biểu mẫu bảo trì.";
    return;
  }

  if (!equipmentName.value.trim()) {
    maintenanceSaveError.value = "Vui lòng nhập tên thiết bị.";
    return;
  }

  if (!props.userId) {
    console.log("Loi khong lay duoc id user");
    return;
  }

  const missingAnswer = maintenanceQuestions.value.find((question) => {
    const answer = maintenanceAnswers.value[question.id];
    return (
      answer === undefined || answer === null || String(answer).trim() === ""
    );
  });

  if (missingAnswer) {
    maintenanceSaveError.value = `Vui lòng trả lời câu hỏi: ${missingAnswer.question_title}`;
    return;
  }

  if (!technicianUserId.value) {
    maintenanceSaveError.value = "Vui lòng chọn nhân viên thực hiện.";
    return;
  }

  if (!leadTechUserId.value) {
    maintenanceSaveError.value = "Vui lòng chọn trưởng ca kỹ thuật.";
    return;
  }

  if (!partnerName.value) {
    maintenanceSaveError.value = "Vui lòng nhập tên đối tác giám sát.";
    return;
  }

  if (
    !employeeSignature.value ||
    !technicalLeadSignature.value ||
    !partnerSupervisorSignature.value
  ) {
    maintenanceSaveError.value = "Vui lòng ký đầy đủ ba vị trí xác nhận.";
    return;
  }

  isSavingMaintenance.value = true;

  try {
    if (!dataRow.value.taskId) {
      await saveTask();
    }

    const taskId = dataRow.value.taskId;
    if (!taskId) {
      throw new Error("Không thể xác định công việc cần lưu phiếu.");
    }

    const answersData = {};
    for (const question of maintenanceQuestions.value) {
      const answer = maintenanceAnswers.value[question.id];
      answersData[String(question.id)] =
        typeof answer === "string" ? answer.trim() : answer;
    }

    const [employeeFile, leadFile, partnerFile] = await Promise.all([
      dataUrlToFile(employeeSignature.value, "technician-signature.png"),
      dataUrlToFile(technicalLeadSignature.value, "lead-tech-signature.png"),
      dataUrlToFile(partnerSupervisorSignature.value, "partner-signature.png"),
    ]);

    const [technicianSignatureUrl, leadTechSignatureUrl, partnerSignatureUrl] =
      await Promise.all([
        maintenanceServices.uploadMaintenanceImage(
          employeeFile,
          taskId,
          "technician-signature",
        ),
        maintenanceServices.uploadMaintenanceImage(
          leadFile,
          taskId,
          "lead-tech-signature",
        ),
        maintenanceServices.uploadMaintenanceImage(
          partnerFile,
          taskId,
          "partner-signature",
        ),
      ]);

    const evidenceUrls = maintenanceEvidenceItems.value
      .filter((item) => item.url)
      .map((item) => item.url);

    const temporaryEvidenceItems = maintenanceEvidenceItems.value.filter(
      (item) => item.file,
    );

    for (let index = 0; index < temporaryEvidenceItems.length; index += 1) {
      const evidenceUrl = await maintenanceServices.uploadMaintenanceImage(
        temporaryEvidenceItems[index].file,
        taskId,
        `evidence-${index}-${Date.now()}`,
      );
      evidenceUrls.push(evidenceUrl);
    }

    await maintenanceServices.createFormSubmission({
      staff_submit_id: props.userId,
      task_id: taskId,
      form_id: selectedMaintenanceForm.value.id,
      equipment_name: equipmentName.value.trim(),
      evidence_url: evidenceUrls.length ? evidenceUrls.join("\n") : null,
      answers_data: answersData,
      technician_id: technicianUserId.value,
      lead_tech_id: leadTechUserId.value,
      partner_name: partnerName.value,
      technician_signature_url: technicianSignatureUrl,
      lead_tech_signature_url: leadTechSignatureUrl,
      partner_signature_url: partnerSignatureUrl,
    });

    notifyMaintenanceSaveResult("Lưu phiếu bảo trì thành công!", "success");
    await closeMaintenanceForm();
  } catch (error) {
    console.error("Lỗi lưu phiếu bảo trì:", error);
    maintenanceSaveError.value =
      error?.message || "Không thể lưu phiếu bảo trì.";
  } finally {
    isSavingMaintenance.value = false;
  }
};

onBeforeUnmount(() => {
  void closeQrScanner();
  clearMaintenanceEvidenceItems();
});

// Kiểm tra dòng công việc có dữ liệu cần lưu không
const hasTaskData = () => {
  return (
    dataRow.value.shift !== "" ||
    dataRow.value.shiftText.trim() !== "" ||
    dataRow.value.area.trim() !== "" ||
    dataRow.value.taskContent.trim() !== "" ||
    dataRow.value.group !== "" ||
    dataRow.value.progress !== "" ||
    dataRow.value.note.trim() !== "" ||
    dataRow.value.evidence !== null ||
    dataRow.value.system !== "" ||
    dataRow.value.form !== "" ||
    dataRow.value.employees.length > 0
  );
};

const saveTask = async () => {
  if (!hasTaskData()) return;

  const dataSetup = {
    task_date: props.taskDate.date,
    shift: dataRow.value.shift,
    shift_text: dataRow.value.shiftText,
    area: dataRow.value.area,
    content: dataRow.value.taskContent,
    group: dataRow.value.group,
    maintenance_system_id: dataRow.value.system || null,
    maintenance_form_id: dataRow.value.form || null,
    progress: dataRow.value.progress || "-1",
    task_note: dataRow.value.note,
    week_id: props.weekId,
  };

  try {
    if (dataRow.value.taskId === null) {
      // neu dong cong viec chua co taskid => dong cong viec moi
      const savedTask = await taskServices.createTask(dataSetup);
      dataRow.value.taskId = savedTask.id;
    } else {
      await taskServices.updateTask(dataSetup, dataRow.value.taskId);
    }

    emit("task-updated", {
      taskId: dataRow.value.taskId,
      taskData: dataSetup,
    });

    console.log("Đã tự động lưu task:", dataRow.value.taskId);
  } catch (error) {
    console.error("Lỗi auto save:", error);
  }
};

const saveAssignedStaffs = async (staffIds, taskId) => {
  try {
    await taskServices.saveAssignedUsers(taskId, staffIds);
  } catch (error) {
    console.log("Loi luu nhan vien duco phan viec", error);
  }
};

const handleConfirmAssignemnt = async () => {
  if (dataRow.value.taskId === null) {
    await saveTask();
  }

  const taskId = dataRow.value.taskId;

  if (taskId === null) {
    console.error("Chưa tạo được công việc!");
    return;
  }

  // Lấy danh sách ID của những nhân viên đang được chọn trong checkbox
  const currentStaffIds = dataRow.value.employees.map((staff) => staff.id);

  // Tìm những nhân viên đã được phân công (đã ấn nút 'xác nhận') trước đó
  // nhưng hiện tại không còn được chọn nữa → cần xóa khỏi DB
  const removedStaffIds = previousStaffIds.value.filter(
    (id) => !currentStaffIds.includes(id),
  );

  // Tìm những nhân viên hiện đang được chọn
  // nhưng trước đó chưa được phân công  → cần thêm vào DB
  const addedStaffIds = currentStaffIds.filter(
    (id) => !previousStaffIds.value.includes(id),
  );

  try {
    // Xóa những nhân viên đã bị bỏ chọn
    for (const userId of removedStaffIds) {
      await taskServices.deleteAssignedUser(taskId, userId);
    }

    // Thêm những nhân viên mới được chọn
    if (addedStaffIds.length > 0) {
      await saveAssignedStaffs(addedStaffIds, taskId);
    }

    // Cập nhật danh sách ID đã xác nhận
    previousStaffIds.value = [...currentStaffIds];

    isAssigneeOpen.value = false;
  } catch (error) {
    console.error("Lỗi cập nhật phân công:", error);
  }
};

// Theo doi qua trinh nap du lieu cu tu db (hàm này cũng là đổ dữ liệu vào)
watch(
  () => props.task,
  async (task) => {
    isInitializing.value = true;

    if (task) {
      dataRow.value = {
        ...dataRow.value,
        taskId: task.id,
        shift: task.shift ?? "",
        shiftText: task.shift_text ?? "",
        group: task.group ?? "",
        area: task.area ?? "",
        taskContent: task.content ?? "",
        evidence: task.evidence_url ?? null,
        system: task.maintenance_system_id ?? "",
        form: task.maintenance_form_id ?? "",
        progress: task.progress ?? "",
        note: task.task_note ?? "",
        employees: [],
      };

      // Tải danh sách nhân viên được phân công khi nạp dữ liệu
      await loadAssignedUsers(task.id);

      // Tải ảnh tự động khi nạp dữ liệu
      await loadEvidenceImages(task.id);
    } else {
      dataRow.value.taskId = null;
      assignedUsers.value = [];
    }

    await nextTick();
    isInitializing.value = false;
  },
  { immediate: true },
);

// Theo doi khi nguoi dung chinh sua du lieu thi auto save
watch(
  dataRow,
  () => {
    // Hủy bộ đếm cũ nếu người dùng tiếp tục nhập
    clearTimeout(saveTimeOut);

    // Bỏ qua lúc đang nạp dữ liệu ban đầu
    if (isInitializing.value) {
      return;
    }

    // Không lưu nếu dòng chưa có dữ liệu
    if (!hasTaskData()) {
      return;
    }

    // Đợi người dùng ngừng nhập 800ms
    saveTimeOut = setTimeout(async () => {
      try {
        await saveTask();
        console.log("Lưu công việc thành công!");
      } catch (error) {
        console.error("Lỗi auto save:", error);
      }
    }, 800);
  },
  { deep: true },
);

const emit = defineEmits(["toggle-visibility", "delete-task", "task-updated"]);
const handleToggleVisibility = async () => {
  try {
    const currentStatus = await taskServices.getVisible(props.task.id);
    const newStatus = !currentStatus.is_visible;
    emit("toggle-visibility", {
      taskId: props.task.id,
      isVisible: newStatus,
    });
  } catch (error) {
    console.log(error);
  }
};
const handleDeleteTask = () => {
  emit("delete-task", props.task.id);
};

const handleWeeklyImageChange = async (event) => {
  const files = Array.from(event.target.files);

  if (files.length === 0) return;

  weeklyEvidenceError.value = "";
  isUploadingWeeklyEvidence.value = true;
  try {
    if (!dataRow.value.taskId) {
      await saveTask();
    }

    const taskId = dataRow.value.taskId;
    if (!taskId) {
      throw new Error("Không thể lưu công việc để đính kèm ảnh minh chứng.");
    }

    // Xử lý lần lượt từng ảnh
    for (const file of files) {
      // 1. Upload file lên Supabase Storage
      const filePath = await taskServices.uploadEvidenceImage(file, taskId);

      // 2. Lưu đường dẫn ảnh vào bảng task_evidence
      await taskServices.addEvidence(taskId, filePath);
    }

    // Tải lại danh sách ảnh sau khi thêm xong
    await loadEvidenceImages(taskId);
  } catch (error) {
    console.error("Lỗi thêm ảnh minh chứng:", error);
    weeklyEvidenceError.value =
      error?.message || "Không thể tải ảnh minh chứng lên.";
  } finally {
    isUploadingWeeklyEvidence.value = false;
    // Cho phép chọn lại cùng một file ở lần tiếp theo
    event.target.value = "";
  }
};

const handleMaintenanceImageChange = (event) => {
  const files = Array.from(event.target.files || []);
  if (files.length === 0) return;

  maintenanceEvidenceError.value = "";

  for (const file of files) {
    maintenanceEvidenceItems.value.push({
      id: `temp-${Date.now()}-${Math.random().toString(36).slice(2)}`,
      file,
      previewUrl: URL.createObjectURL(file),
      url: null,
    });
  }

  event.target.value = "";
};

const loadEvidenceImages = async (taskId) => {
  if (!taskId) {
    evidenceImages.value = [];
    return;
  }

  try {
    // 1. Lấy danh sách ảnh từ database
    const images = await taskServices.getEvidenceByTaskId(taskId);

    // 2. Tạo URL xem ảnh cho từng ảnh
    evidenceImages.value = await Promise.all(
      images.map(async (image) => {
        const previewUrl = await taskServices.getEvidenceImageUrl(
          image.file_path,
        );

        return {
          ...image,
          previewUrl: previewUrl,
        };
      }),
    );
  } catch (error) {
    console.error("Lỗi tải ảnh minh chứng:", error);
    evidenceImages.value = [];
  }
};

const openEvidencePreview = (imageUrl) => {
  previewImageUrl.value = imageUrl;
  isImageModalOpen.value = true;
};

const handleDeleteEvidence = async (image) => {
  console.log("Ảnh được chọn:", image);
  console.log("ID bản ghi:", image.id);
  console.log("Đường dẫn file:", image.file_path);
  if (!image.id) return;

  try {
    await taskServices.deleteEvidenceByImageId(image.id, image.file_path);
    await loadEvidenceImages(dataRow.value.taskId);
    console.log("Xoá ảnh thành công");
  } catch (error) {
    console.log("Lỗi khi xoá ảnh minh chứng", error);
  }
};

const removeMaintenanceEvidence = (itemId) => {
  const item = maintenanceEvidenceItems.value.find(
    (current) => current.id === itemId,
  );

  if (item?.file) {
    URL.revokeObjectURL(item.previewUrl);
  }

  maintenanceEvidenceItems.value = maintenanceEvidenceItems.value.filter(
    (current) => current.id !== itemId,
  );
};

const clearMaintenanceEvidenceItems = () => {
  for (const item of maintenanceEvidenceItems.value) {
    if (item.file) {
      URL.revokeObjectURL(item.previewUrl);
    }
  }

  maintenanceEvidenceItems.value = [];
};

const clearMaintenanceEvidence = () => {
  clearMaintenanceEvidenceItems();
  maintenanceEvidenceError.value = "";
};
</script>

<template>
  <tr class="task_row">
    <td v-if="showDate" class="task_col date" :rowspan="rowspan">
      {{ taskDate.dayOfWeek }} <br />
      {{ taskDate.date }}
    </td>
    <td class="task_col shifts">
      <select v-model="dataRow.shift" name="shift" class="select-shift">
        <option selected disabled value="">Chọn ca</option>
        <option value="a">Ca A</option>
        <option value="b">Ca B</option>
        <option value="c">Ca C</option>
        <option value="n">Ca N</option>
      </select>
      <textarea
        v-model="dataRow.shiftText"
        rows="3"
        cols="3"
        name="shift_text"
        class="content_area"
        @input="autoResizeTextareas"
      ></textarea>
    </td>
    <td class="task_col groups">
      <select v-model="dataRow.group" name="groups" class="select-groups">
        <option value="" disabled selected>Chọn nhóm</option>
        <option v-for="group in groups" :key="group.id" :value="group.id">
          {{ group.label }}
        </option>
      </select>
    </td>
    <td class="task_col areas">
      <textarea
        v-model="dataRow.area"
        rows="4"
        cols="8"
        name="content_area"
        class="content_area"
        @input="autoResizeTextareas"
      ></textarea>
    </td>
    <td class="task_col content">
      <textarea
        v-model="dataRow.taskContent"
        rows="4"
        cols="8"
        name="content_area"
        class="content_area"
        @input="autoResizeTextareas"
      ></textarea>
    </td>
    <td class="task_col evidents">
      <div class="evidence-upload">
        <!-- Hiển thị ảnh xem trước nếu người dùng đã chọn -->
        <div class="evidence-gallery">
          <!-- Nút chọn ảnh -->
          <label class="evidence-add">
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              multiple
              @change="handleWeeklyImageChange"
            />
            <span class="evidence-add-icon">+</span>
            <span>Thêm ảnh</span>
          </label>

          <!-- Danh sách ảnh đã lưu -->
          <div
            v-for="image in evidenceImages"
            :key="image.id"
            class="evidence-item"
            @click="openEvidencePreview(image.previewUrl)"
          >
            <img :src="image.previewUrl" alt="Ảnh minh chứng" />
            <button
              type="button"
              class="btn-delete-evidence"
              @click.stop="handleDeleteEvidence(image)"
            >
              <i class="fa-solid fa-xmark"></i>
            </button>
          </div>

          <!--Popup phongs to ảnh -->
          <div
            v-if="isImageModalOpen"
            class="image-modal"
            @click.self="isImageModalOpen = false"
          >
            <div class="image-modal-content">
              <button
                type="button"
                class="image-modal-close"
                @click="isImageModalOpen = false"
                aria-label="Đóng ảnh"
              >
                &times;
              </button>

              <img :src="previewImageUrl" alt="Ảnh minh chứng phóng to" />
            </div>
          </div>
        </div>
      </div>
    </td>
    <td class="task_col forms">
      <select v-model="dataRow.system" name="systems" class="systems">
        <option value="" disabled selected>Hệ thống</option>
        <option
          v-for="folder in props.folders"
          :key="folder.id"
          :value="folder.id"
        >
          {{ folder.name }}
        </option>
      </select>
      <select v-model="dataRow.form" name="forms" class="forms">
        <option value="" disabled selected>Biểu mẫu</option>
        <option v-for="form in filteredForms" :key="form.id" :value="form.id">
          {{ form.form_name }}
        </option>
      </select>
      <button
        v-if="canFillMaintenanceForm"
        type="button"
        class="fill-maintenance-form"
        @click="openMaintenanceForm"
      >
        Điền phiếu
      </button>
    </td>
    <td class="task_col staff_actions">
      <div class="assignee-wrapper">
        <!-- Người đã chọn -->
        <div class="selected-staffs">
          <span
            v-for="staff in dataRow.employees"
            :key="staff.id"
            class="staff-tag"
          >
            <i class="fa-solid fa-user"></i>
            {{ staff.display_name }}
          </span>
        </div>

        <!-- Nút phân việc -->
        <button class="assign-button" @click="isAssigneeOpen = !isAssigneeOpen">
          <i class="fa-solid fa-users"></i>
          Phân việc
        </button>

        <!-- Dropdown -->
        <div v-if="isAssigneeOpen" class="assignee-dropdown">
          <div class="dropdown-title">Phân công nhân sự</div>

          <!-- Tìm kiếm -->
          <input
            v-model="searchStaff"
            type="text"
            placeholder="Tìm tên nhân viên..."
            class="staff-search"
          />

          <!-- Danh sách -->
          <div class="staff-list">
            <label
              v-for="staff in filteredStaffs"
              :key="staff.id"
              class="staff-option"
            >
              <input
                v-model="dataRow.employees"
                type="checkbox"
                :value="staff"
              />

              <span>
                {{ staff.display_name }}
              </span>
            </label>

            <div v-if="filteredStaffs.length === 0" class="no-result">
              Không tìm thấy nhân viên
            </div>
          </div>

          <!-- Xác nhận -->
          <button class="confirm-button" @click="handleConfirmAssignemnt">
            Xác nhận
          </button>
        </div>
      </div>
    </td>
    <td class="task_col kpi-progress">
      <select
        v-model="dataRow.progress"
        name="progress"
        class="select-progress"
      >
        <option selected value="-1">Chọn tiến độ</option>
        <option value="0">Làm lại</option>
        <option value="1">Hoàn thành</option>
        <option value="2">Đang thực hiện</option>
        <option value="3">Bàn Giao</option>
      </select>
    </td>
    <td class="task_col notes">
      <textarea
        v-model="dataRow.note"
        rows="4"
        cols="8"
        name="content_area"
        class="content_area"
        @input="autoResizeTextareas"
      ></textarea>
    </td>
    <td class="task_col actions">
      <button @click="props.addTask(props.taskDate)">
        <i class="fa-solid fa-circle-plus"></i>
      </button>
      <button @click="handleToggleVisibility">
        <i class="fa-solid fa-eye-slash"></i>
      </button>
      <button @click="handleDeleteTask">
        <i class="fa-solid fa-trash"></i>
      </button>
    </td>
  </tr>

  <Teleport to="body">
    <div
      v-if="isMaintenanceFormOpen"
      class="maintenance-form-overlay"
      @click.self="closeMaintenanceForm"
    >
      <section
        class="maintenance-form-modal"
        role="dialog"
        aria-modal="true"
        :aria-label="`Phiếu bảo trì ${selectedMaintenanceForm?.form_name || ''}`"
      >
        <header class="maintenance-form-header">
          <h2>Kiểm tra: {{ selectedMaintenanceForm?.form_name }}</h2>
          <button
            type="button"
            class="maintenance-form-close"
            aria-label="Đóng biểu mẫu"
            @click="closeMaintenanceForm"
          >
            &times;
          </button>
        </header>

        <div class="maintenance-form-body">
          <div class="maintenance-date">
            <span>Ngày làm việc:</span>
            <strong>{{ workDateLabel }}</strong>
          </div>

          <div class="maintenance-field">
            <span>Tên thiết bị</span>
            <div class="equipment-name-controls">
              <input
                v-model="equipmentName"
                type="text"
                placeholder="Nhập tên thiết bị"
              />
              <button
                type="button"
                class="qr-action-button qr-camera-button"
                title="Quét QR bằng camera"
                aria-label="Quét QR bằng camera"
                @click="openQrScanner"
              >
                <i class="fa-solid fa-qrcode"></i>
              </button>
              <label class="qr-action-button qr-image-button">
                <input type="file" accept="image/*" @change="scanQrFromImage" />
                <i class="fa-solid fa-image"></i>
                <span>Tải ảnh QR</span>
              </label>
            </div>
            <p
              v-if="qrScanNotice"
              class="qr-scan-notice"
              :class="`is-${qrScanNoticeType}`"
            >
              {{ qrScanNotice }}
            </p>
          </div>

          <h3 class="maintenance-section-title">Hạng mục kiểm tra chi tiết:</h3>

          <p v-if="isLoadingQuestions" class="maintenance-form-message">
            Đang tải câu hỏi...
          </p>
          <p
            v-else-if="maintenanceFormError"
            class="maintenance-form-message is-error"
          >
            {{ maintenanceFormError }}
          </p>
          <p
            v-else-if="maintenanceQuestions.length === 0"
            class="maintenance-form-message"
          >
            Biểu mẫu chưa có câu hỏi.
          </p>

          <div v-else class="maintenance-question-list">
            <div
              v-for="question in maintenanceQuestions"
              :key="question.id"
              class="maintenance-question-card"
            >
              <strong class="maintenance-question-heading">
                {{ question.step_order }}. {{ question.question_title }}
              </strong>
              <p
                v-if="question.description"
                class="maintenance-question-description"
              >
                {{ question.description }}
              </p>

              <div
                v-if="question.answer_type === 'radio'"
                class="maintenance-radio-options"
              >
                <label
                  v-for="option in getAnswerOptions(question.options)"
                  :key="option"
                  class="maintenance-radio-option"
                >
                  <input
                    v-model="maintenanceAnswers[question.id]"
                    type="radio"
                    :name="`maintenance-question-${question.id}`"
                    :value="option"
                  />
                  {{ option }}
                </label>
              </div>
              <input
                v-else-if="question.answer_type === 'text'"
                v-model="maintenanceAnswers[question.id]"
                class="maintenance-answer-input"
                type="text"
                placeholder="Nhập câu trả lời"
              />
              <input
                v-else-if="question.answer_type === 'date'"
                v-model="maintenanceAnswers[question.id]"
                class="maintenance-answer-input"
                type="date"
              />
              <span v-else class="maintenance-answer-type">
                Loại câu trả lời: {{ question.answer_type }}
              </span>
            </div>
          </div>

          <section class="maintenance-evidence-section">
            <h3>Ảnh minh chứng hiện trạng công việc:</h3>
            <label class="maintenance-evidence-upload">
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                multiple
                @change="handleMaintenanceImageChange"
              />
              <i class="fa-solid fa-image"></i>
              Tải ảnh minh chứng
            </label>
            <button
              v-if="maintenanceEvidenceItems.length"
              type="button"
              class="maintenance-evidence-clear"
              @click="clearMaintenanceEvidence"
            >
              <i class="fa-solid fa-trash"></i>
              Xóa tất cả ảnh
            </button>
            <p
              v-if="maintenanceEvidenceError"
              class="maintenance-form-message is-error"
            >
              {{ maintenanceEvidenceError }}
            </p>
            <div
              v-if="maintenanceEvidenceItems.length"
              class="maintenance-evidence-gallery"
            >
              <button
                v-for="image in maintenanceEvidenceItems"
                :key="image.id"
                type="button"
                class="maintenance-evidence-item"
                :aria-label="`Xem ảnh minh chứng ${image.id}`"
                @click="openEvidencePreview(image.previewUrl)"
              >
                <img :src="image.previewUrl" alt="Ảnh minh chứng" />
                <span
                  class="maintenance-evidence-remove"
                  role="button"
                  :aria-label="`Xóa ảnh minh chứng ${image.id}`"
                  @click.stop="removeMaintenanceEvidence(image.id)"
                >
                  &times;
                </span>
              </button>
            </div>
          </section>

          <section class="maintenance-signature-section">
            <h3>Ký xác nhận nghiệm thu trực tiếp:</h3>
            <div class="maintenance-signature-list">
              <div class="maintenance-signature-column">
                <label class="maintenance-signature-user">
                  <span>Nhân viên thực hiện</span>
                  <select v-model="technicianUserId">
                    <option value="">-- Chọn nhân viên --</option>
                    <option
                      v-for="staff in props.staffs"
                      :key="staff.id"
                      :value="staff.id"
                    >
                      {{ staff.display_name }}
                    </option>
                  </select>
                </label>
                <SignaturePad
                  v-model="employeeSignature"
                  title="Nhân viên thực hiện"
                />
              </div>
              <div class="maintenance-signature-column">
                <label class="maintenance-signature-user">
                  <span>Trưởng ca kỹ thuật</span>
                  <select v-model="leadTechUserId">
                    <option value="">-- Chọn trưởng ca --</option>
                    <option
                      v-for="staff in props.staffs"
                      :key="staff.id"
                      :value="staff.id"
                    >
                      {{ staff.display_name }}
                    </option>
                  </select>
                </label>
                <SignaturePad
                  v-model="technicalLeadSignature"
                  title="Trưởng ca kỹ thuật"
                />
              </div>
              <div class="maintenance-signature-column">
                <label class="maintenance-signature-user">
                  <span>Đối tác giám sát</span>
                  <input
                    v-model="partnerName"
                    type="text"
                    class="partner_name"
                  />
                </label>
                <SignaturePad
                  v-model="partnerSupervisorSignature"
                  title="Đối tác giám sát"
                />
              </div>
            </div>
          </section>
        </div>

        <footer class="maintenance-form-footer">
          <button
            type="button"
            class="maintenance-cancel-button"
            @click="closeMaintenanceForm"
          >
            Hủy
          </button>
          <p
            v-if="maintenanceSaveError"
            class="maintenance-form-message is-error maintenance-save-error"
          >
            {{ maintenanceSaveError }}
          </p>
          <button
            type="button"
            class="maintenance-save-button"
            :disabled="isSavingMaintenance"
            @click="saveMaintenanceSubmission"
          >
            {{ isSavingMaintenance ? "Đang lưu..." : "Lưu phiếu bảo trì" }}
          </button>
        </footer>
      </section>
    </div>

    <div
      v-if="isQrScannerOpen"
      class="qr-scanner-overlay"
      @click.self="closeQrScanner"
    >
      <section
        class="qr-scanner-modal"
        role="dialog"
        aria-modal="true"
        aria-label="Quét QR tên thiết bị"
      >
        <header class="qr-scanner-header">
          <h3>{{ isReadingQrImage ? "Đọc ảnh QR" : "Quét QR thiết bị" }}</h3>
          <button
            type="button"
            aria-label="Đóng khung quét QR"
            @click="closeQrScanner"
          >
            &times;
          </button>
        </header>
        <div :id="qrReaderId" ref="qrReaderElement" class="qr-reader"></div>
        <p v-if="isReadingQrImage" class="qr-scanner-hint">
          Đang đọc mã QR từ ảnh...
        </p>
        <p v-else class="qr-scanner-hint">
          Đưa mã QR chứa tên thiết bị vào khung quét.
        </p>
      </section>
    </div>
  </Teleport>
</template>

<style>
.assignee-wrapper {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-height: 50px;
}

.selected-staffs {
  display: flex;
  flex-wrap: wrap;
  max-width: 100%;
}

.staff-tag {
  display: inline-block;
  margin: 2px;
  padding: 3px 6px;

  background: white;
  border: 1px solid #d1d5db;
  border-radius: 5px;

  font-size: 9px;
  font-weight: 700;
  color: #334155;

  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.05);
}

.staff-tag i {
  color: #3b82f6;
  margin-right: 4px;
}

.assign-button {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 5px;

  padding: 5px 8px;

  background: #f1f5f9;
  border: 1px solid #cbd5e1;
  border-radius: 7px;

  color: #334155;
  font-size: 9px;
  font-weight: 800;

  cursor: pointer;
}

.assign-button:hover {
  background: #e2e8f0;
}

.assignee-dropdown {
  position: absolute;
  top: 100%;
  left: 0;

  z-index: 30;

  width: 208px;
  margin-top: 4px;
  padding: 8px;

  background: white;
  border: 1px solid #dbe2ea;
  border-radius: 12px;

  box-shadow: 0 8px 25px rgba(0, 0, 0, 0.15);

  display: flex;
  flex-direction: column;
  gap: 5px;
}

.dropdown-title {
  padding-bottom: 5px;

  border-bottom: 1px solid #e5e7eb;

  color: #94a3b8;
  font-size: 9px;
  font-weight: 700;
  text-transform: uppercase;
}

.staff-search {
  width: 100%;
  box-sizing: border-box;

  padding: 5px 8px;

  border: 1px solid #d1d5db;
  border-radius: 7px;

  font-size: 10px;
  font-weight: 600;

  outline: none;
}

.staff-search:focus {
  border-color: #60a5fa;
}

.staff-list {
  max-height: 160px;
  overflow-y: auto;
}

.staff-option {
  display: flex;
  align-items: center;
  gap: 7px;

  padding: 5px 8px;

  color: #334155;
  font-size: 12px;
  font-weight: 700;

  cursor: pointer;
}

.staff-option:hover {
  background: #f1f5f9;
}

.staff-option input {
  width: 16px;
  height: 16px;
  cursor: pointer;
}

.no-result {
  padding: 10px;

  color: #94a3b8;
  font-size: 10px;
  font-style: italic;
  text-align: center;
}

.confirm-button {
  padding: 5px;

  background: #2563eb;
  border: none;
  border-radius: 5px;

  color: white;
  font-size: 9px;
  font-weight: 700;

  cursor: pointer;
}

.confirm-button:hover {
  background: #1d4ed8;
}

.task_col.actions button {
  background: transparent;
  border: none;
  outline: none;
}

/* Lớp nền phủ toàn màn hình */
.image-modal {
  position: fixed;
  inset: 0;
  z-index: 10002;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px;
  background: rgba(0, 0, 0, 0.78);
}

/* Khung chứa ảnh lớn */
.image-modal-content {
  position: relative;
  max-width: 90vw;
  max-height: 90vh;
  display: flex;
  align-items: center;
  justify-content: center;
}

/* Ảnh không vượt khỏi màn hình */
.image-modal-content img {
  display: block;
  max-width: 90vw;
  max-height: 85vh;
  object-fit: contain;
  border-radius: 8px;
  box-shadow: 0 8px 30px rgba(0, 0, 0, 0.3);
}

/* Nút đóng */
.image-modal-close {
  position: absolute;
  top: -14px;
  right: -14px;
  z-index: 1;
  width: 34px;
  height: 34px;
  border: none;
  border-radius: 50%;
  background: #ffffff;
  color: #111827;
  font-size: 26px;
  line-height: 1;
  cursor: pointer;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.25);
}

.image-modal-close:hover {
  background: #e5e7eb;
}

.evidence-gallery {
  display: flex;
  justify-content: center;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  padding: 8px 0;
}

/* Nút thêm ảnh */
.evidence-add {
  width: 76px;
  height: 76px;
  flex-shrink: 0;

  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 4px;

  border: 1px dashed #64748b;
  border-radius: 8px;
  background: #1e293b;
  color: #cbd5e1;

  font-size: 11px;
  cursor: pointer;
  transition:
    background 0.2s,
    border-color 0.2s;
}

.evidence-add:hover {
  background: #334155;
  border-color: #38bdf8;
}

.evidence-add input {
  display: none;
}

.evidence-add-icon {
  font-size: 25px;
  line-height: 1;
}

/* Thumbnail ảnh */
.evidence-item {
  position: relative;
  width: 76px;
  height: 76px;
  flex-shrink: 0;

  overflow: hidden;
  border: 1px solid #475569;
  border-radius: 8px;
  cursor: pointer;
  transition:
    border-color 0.2s,
    transform 0.2s;
}

.evidence-item:hover {
  border-color: #38bdf8;
  transform: scale(1.04);
}

.evidence-item img {
  width: 100%;
  height: 100%;
  display: block;
  object-fit: cover;
}

.btn-delete-evidence {
  position: absolute;
  top: 0px;
  right: 0;
  cursor: pointer;
  color: red;
  border: none;
  background: transparent;
}

/* ==========================================================================
   Modal phiếu bảo trì — dùng biến theme, tự đổi theo dark/light
   ========================================================================== */

/* Nút "Điền phiếu" trong bảng weekly plan */
.task_col.forms .fill-maintenance-form {
  display: block;
  width: 100%;
  margin-top: 4px;
  padding: 6px 8px;
  border: 0;
  border-radius: var(--radius-sm);
  background: var(--color-primary);
  color: #ffffff;
  font-family: var(--font-body);
  font-size: 11px;
  font-weight: 700;
  cursor: pointer;
  transition: background-color var(--transition-fast);
}

.task_col.forms .fill-maintenance-form:hover {
  background: var(--color-primary-dark);
}

/* ---- Lớp nền + khung modal ---- */
.maintenance-form-overlay {
  position: fixed;
  inset: 0;
  z-index: 10000;
  display: flex;
  justify-content: center;
  align-items: center;
  padding: 24px;
  background: rgba(15, 23, 42, 0.62);
}

.maintenance-form-modal {
  display: flex;
  flex-direction: column;
  width: min(600px, 100%);
  max-height: 88vh;
  overflow: hidden;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-lg);
  background: var(--color-bg);
  color: var(--color-text);
  box-shadow: 0 16px 48px rgba(0, 0, 0, 0.35);
}

.maintenance-form-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-shrink: 0;
  margin: 0 20px;
  padding: 17px 0 13px;
  border-bottom: 1px solid var(--color-border);
}

.maintenance-form-header h2 {
  margin: 0;
  font-size: 17px;
  font-weight: 800;
  color: var(--color-text);
}

.maintenance-form-close {
  width: 30px;
  height: 30px;
  border: 0;
  border-radius: 50%;
  background: transparent;
  color: var(--color-text-light);
  font-size: 22px;
  line-height: 1;
  cursor: pointer;
  transition:
    background-color var(--transition-fast),
    color var(--transition-fast);
}

.maintenance-form-close:hover {
  background: var(--color-bg-mute);
  color: var(--color-danger);
}

.maintenance-form-body {
  overflow-y: auto;
  padding: 14px 20px 20px;
}

/* ---- Ngày làm việc + tên thiết bị ---- */
.maintenance-date {
  display: flex;
  flex-direction: column;
  gap: 2px;
  margin-bottom: 14px;
  padding: 12px;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  background: var(--color-bg-soft);
  color: var(--color-text-light);
  font-size: 12px;
}

.maintenance-date strong {
  color: var(--color-text);
  font-size: 13px;
}

.maintenance-field {
  display: flex;
  flex-direction: column;
  gap: 5px;
  margin: 0 0 13px;
  color: var(--color-text-light);
  font-size: 10px;
  font-weight: 700;
  text-transform: uppercase;
}

/* Lưu ý: ở dark mode, rule `:root[data-theme="dark"] input` trong main.css
   sẽ đổi nền input sang --color-bg-mute (đúng ý muốn) */
.maintenance-field input,
.maintenance-answer-input {
  width: 100%;
  min-height: 36px;
  padding: 8px 10px;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  background: var(--color-bg);
  color: var(--color-text);
  font-size: 12px;
  text-transform: none;
}

.equipment-name-controls {
  display: flex;
  align-items: stretch;
  gap: 7px;
}

.equipment-name-controls input[type="text"] {
  flex: 1;
  min-width: 0;
  width: auto;
}

.qr-action-button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  gap: 6px;
  min-height: 36px;
  padding: 0 11px;
  border: 0;
  border-radius: var(--radius-md);
  color: #ffffff;
  font-size: 11px;
  font-weight: 700;
  cursor: pointer;
}

.qr-camera-button {
  width: 38px;
  padding: 0;
  background: #4f46e5;
}

.qr-camera-button:hover {
  background: #4338ca;
}

.qr-image-button {
  background: #059669;
  text-transform: none;
}

.qr-image-button:hover {
  background: #047857;
}

.qr-image-button input {
  display: none;
}

.qr-scan-notice {
  margin: 5px 0 0;
  font-size: 11px;
  font-weight: 600;
  text-transform: none;
}

.qr-scan-notice.is-success {
  color: #059669;
}

.qr-scan-notice.is-error {
  color: var(--color-danger);
}

.maintenance-section-title,
.maintenance-evidence-section h3,
.maintenance-signature-section h3 {
  margin: 14px 0 8px;
  font-size: 13px;
  color: var(--color-text);
}

/* ---- Danh sách câu hỏi ---- */
.maintenance-question-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.maintenance-question-card {
  padding: 12px;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  background: var(--color-bg-soft);
}

.maintenance-question-heading {
  display: block;
  font-size: 12px;
  line-height: 1.5;
  color: var(--color-text);
}

.maintenance-question-description {
  margin: 5px 0 8px;
  color: var(--color-text-light);
  font-size: 11px;
  line-height: 1.5;
  white-space: pre-line;
}

.maintenance-radio-options {
  display: flex;
  flex-wrap: wrap;
  gap: 7px;
  margin-top: 8px;
}

.maintenance-radio-option {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  margin: 0;
  padding: 7px 10px;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  background: var(--color-bg);
  color: var(--color-text);
  font-size: 11px;
  font-weight: 500;
  cursor: pointer;
}

/* base.css set input { width: 100% } nên radio phải ghi đè lại */
.maintenance-radio-option input {
  width: auto;
  margin: 0;
  accent-color: var(--color-primary);
}

.maintenance-answer-input {
  margin-top: 8px;
}

.maintenance-answer-type {
  display: block;
  margin-top: 8px;
  color: var(--color-text-light);
  font-size: 11px;
}

.maintenance-form-message {
  padding: 18px 10px;
  color: var(--color-text-light);
  font-size: 12px;
  text-align: center;
}

.maintenance-form-message.is-error {
  color: var(--color-danger);
}

/* ---- Ảnh minh chứng + chữ ký ---- */
.maintenance-evidence-section,
.maintenance-signature-section {
  margin-top: 16px;
  padding-top: 12px;
  border-top: 1px solid var(--color-border);
}

.maintenance-evidence-upload {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 9px 13px;
  border-radius: 9px;
  background: #059669;
  color: #ffffff;
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
}

.maintenance-evidence-upload:hover {
  background: #047857;
}

.maintenance-evidence-clear {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  margin-left: 8px;
  padding: 9px 13px;
  border: 0;
  border-radius: 9px;
  background: var(--color-danger);
  color: #ffffff;
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
}

.maintenance-evidence-clear:disabled {
  cursor: not-allowed;
  opacity: 0.65;
}

.maintenance-evidence-upload input {
  display: none;
}

.maintenance-evidence-gallery {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 10px;
}

.maintenance-evidence-item {
  position: relative;
  width: 76px;
  height: 76px;
  padding: 0;
  overflow: hidden;
  border: 1px solid #cbd5e1;
  border-radius: 8px;
  background: #ffffff;
  cursor: pointer;
}

.maintenance-evidence-item img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.maintenance-evidence-remove {
  position: absolute;
  top: 3px;
  right: 3px;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 18px;
  height: 18px;
  border-radius: 50%;
  background: rgba(220, 38, 38, 0.92);
  color: #ffffff;
  font-size: 15px;
  line-height: 1;
}

.maintenance-signature-list {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 9px;
}

.maintenance-signature-column,
.maintenance-signature-user {
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-width: 0;
}

.maintenance-signature-user span {
  font-size: 12px;
  font-weight: 600;
  color: var(--color-text);
}

.maintenance-signature-user select {
  width: 100%;
  min-height: 36px;
  padding: 7px 9px;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-sm);
  background: var(--color-bg);
  color: var(--color-text);
  outline: none;
}

.maintenance-signature-card {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 10px;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  background: var(--color-bg-soft);
  color: var(--color-text);
  font-size: 10px;
}

/* Ô ký luôn nền trắng ở cả 2 theme: nét ký thường màu đen,
   nền tối sẽ làm chữ ký biến mất */
.maintenance-signature-placeholder {
  height: 72px;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-sm);
  background: #ffffff;
}

.maintenance-signature-card span {
  color: var(--color-danger);
  cursor: pointer;
}

/* ---- Footer ---- */
.maintenance-form-footer {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  flex-shrink: 0;
  padding: 12px 20px 16px;
  border-top: 1px solid var(--color-border);
}

.maintenance-form-footer button {
  padding: 9px 14px;
  border: 0;
  border-radius: var(--radius-md);
  font-family: var(--font-body);
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
  transition: background-color var(--transition-fast);
}

.maintenance-cancel-button {
  background: var(--color-bg-mute);
  color: var(--color-text-light);
}
.maintenance-cancel-button:hover {
  background: var(--color-border);
}

.maintenance-save-button {
  background: var(--color-primary);
  color: #ffffff;
}

.qr-scanner-overlay {
  position: fixed;
  inset: 0;
  z-index: 10005;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
  background: rgba(15, 23, 42, 0.72);
}

.qr-scanner-modal {
  width: min(420px, 100%);
  padding: 16px;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  background: var(--color-bg);
  color: var(--color-text);
  box-shadow: var(--shadow-md);
}

.qr-scanner-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 12px;
}

.qr-scanner-header h3 {
  margin: 0;
  font-size: 15px;
}

.qr-scanner-header button {
  border: 0;
  background: transparent;
  color: var(--color-text-light);
  font-size: 24px;
  cursor: pointer;
}

.qr-reader {
  width: 100%;
  min-height: 250px;
  overflow: hidden;
  border-radius: var(--radius-sm);
  background: #0f172a;
}

.qr-reader video {
  width: 100% !important;
  object-fit: cover;
}

.qr-scanner-hint {
  margin: 10px 0 0;
  color: var(--color-text-light);
  font-size: 12px;
  text-align: center;
}
.maintenance-save-button:hover {
  background: var(--color-primary-dark);
}

.maintenance-save-button:disabled {
  cursor: not-allowed;
  opacity: 0.65;
}

.maintenance-save-error {
  margin: 0 auto 0 0;
  padding: 0;
  text-align: left;
}

@media (max-width: 560px) {
  .maintenance-form-overlay {
    padding: 10px;
  }

  .maintenance-form-modal {
    max-height: 94vh;
    border-radius: var(--radius-md);
  }

  .maintenance-signature-list {
    grid-template-columns: 1fr;
  }

  .equipment-name-controls {
    flex-wrap: wrap;
  }

  .equipment-name-controls input[type="text"] {
    flex-basis: 100%;
  }

  .qr-image-button {
    flex: 1;
  }
}
</style>
