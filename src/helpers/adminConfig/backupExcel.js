import * as XLSX from "xlsx";
import { supabase } from "@/lib/supabase";

// ⚠️ Khai báo các bảng cần backup
//  - table:   tên bảng trong Supabase
//  - sheet:   tên sheet trong file Excel (tối đa 31 ký tự)
//  - columns: { tên_cột_trong_db: "Tên hiển thị" }, bỏ trống thì xuất tên gốc
export const BACKUP_TABLES = [
  {
    table: "users",
    sheet: "Tài khoản",
    dependsOn: [],
    integerColumns: [],
    identityColumns: [],
    columns: {
      display_name: "Tên hiển thị",
      role: "Vai trò",
      created_at: "Ngày tạo",
      group_tech: "Nhóm kỹ thuật",
      id: "ID tài khoản",
    },
  },

  {
    table: "tasks",
    sheet: "Công việc tuần",
    dependsOn: ["groups", "weeks", "maintenance_folders", "maintenance_forms"],
    integerColumns: [
      "id",
      "parent_task_id",
      "reassign_count",
      "week_id",
      "maintenance_form_id",
      "maintenance_system_id",
      "group",
    ],
    identityColumns: [],
    columns: {
      id: "ID công việc",
      task_date: "Ngày thực hiện",
      shift: "Ca làm việc",
      area: "Khu vực",
      content: "Nội dung công việc",
      progress: "Tiến độ",
      parent_task_id: "ID công việc cha",
      reassign_count: "Số lần phân công lại",
      is_visible: "Hiển thị",
      task_note: "Ghi chú công việc",
      week_id: "ID tuần",
      created_at: "Ngày tạo",
      google_sheet_link: "Link Google Sheet",
      maintenance_form_id: "ID form bảo trì",
      maintenance_system_id: "ID hệ thống bảo trì",
      group: "Nhóm",
      shift_text: "Tên ca",
    },
  },

  {
    table: "weeks",
    sheet: "Tuần",
    dependsOn: [],
    integerColumns: ["id", "week_num"],
    identityColumns: [],
    columns: {
      id: "ID tuần",
      date_start: "Ngày bắt đầu",
      date_end: "Ngày kết thúc",
      week_num: "Số tuần",
    },
  },

  {
    table: "users_tasks",
    sheet: "Phân công công việc",
    dependsOn: ["users", "tasks"],
    integerColumns: ["id", "task_id"],
    identityColumns: [],
    columns: {
      id: "ID phân công",
      task_id: "ID công việc",
      user_id: "ID người dùng",
      role_in_task: "Vai trò trong công việc",
    },
  },

  {
    table: "groups",
    sheet: "Nhóm",
    dependsOn: [],
    integerColumns: ["group_Id"],
    identityColumns: [],
    columns: {
      group_Id: "ID nhóm",
      group_name: "Tên nhóm",
    },
  },

  {
    table: "maintenance_folders",
    sheet: "Thư mục bảo trì",
    dependsOn: [],
    integerColumns: ["id", "parent_id"],
    identityColumns: [],
    columns: {
      id: "ID thư mục",
      name: "Tên thư mục",
      parent_id: "ID thư mục cha",
      created_at: "Ngày tạo",
    },
  },

  {
    table: "maintenance_forms",
    sheet: "Form bảo trì",
    dependsOn: ["maintenance_folders"],
    integerColumns: ["id", "folder_id", "sub_folder_id"],
    identityColumns: [],
    columns: {
      id: "ID form",
      form_name: "Tên form",
      folder_id: "ID thư mục",
      sub_folder_id: "ID thư mục con",
      created_at: "Ngày tạo",
    },
  },

  {
    table: "form_questions",
    sheet: "Câu hỏi form",
    dependsOn: ["maintenance_forms"],
    integerColumns: ["id", "form_id", "step_order"],
    identityColumns: [],
    columns: {
      id: "ID câu hỏi",
      form_id: "ID form",
      step_order: "Thứ tự bước",
      question_title: "Tên câu hỏi",
      description: "Mô tả",
      answer_type: "Loại câu trả lời",
      options: "Các lựa chọn",
      created_at: "Ngày tạo",
    },
  },

  {
    table: "form_submissions",
    sheet: "Kết quả form",
    dependsOn: ["tasks", "maintenance_forms"],
    integerColumns: [
      "id",
      "task_id",
      "form_id",
      "technician_id",
      "lead_tech_id",
    ],
    identityColumns: [],
    columns: {
      id: "ID kết quả",
      task_id: "ID công việc",
      form_id: "ID form",
      evidence_url: "Link minh chứng",
      answers_data: "Dữ liệu câu trả lời",
      technician_id: "ID kỹ thuật viên",
      technician_signature_url: "Link chữ ký kỹ thuật viên",
      lead_tech_id: "ID trưởng kỹ thuật",
      lead_tech_signature_url: "Link chữ ký trưởng kỹ thuật",
      partner_name: "Tên đối tác",
      partner_signature_url: "Link chữ ký đối tác",
      pdf_file_url: "Link file PDF",
      submitted_at: "Thời gian gửi",
    },
  },

  {
    table: "task_evidence",
    sheet: "Minh chứng công việc",
    dependsOn: ["tasks"],
    integerColumns: ["id", "task_id"],
    identityColumns: [],
    columns: {
      id: "ID minh chứng",
      task_id: "ID công việc",
      file_path: "Đường dẫn file",
      created_at: "Ngày tạo",
    },
  },

  {
    table: "kpi_records",
    sheet: "KPI",
    dependsOn: [],
    integerColumns: [
      "id",
      "user_id",
      "total_tasks",
      "attitude_score",
      "monthly_rank",
    ],
    identityColumns: [],
    columns: {
      id: "ID KPI",
      user_id: "ID người dùng",
      month_year: "Tháng đánh giá",
      total_tasks: "Tổng số công việc",
      completion_rate: "Tỷ lệ hoàn thành",
      attitude_score: "Điểm thái độ",
      monthly_rank: "Xếp hạng tháng",
      is_excellent_award: "Đạt danh hiệu xuất sắc",
      finalized_at: "Thời gian chốt KPI",
    },
  },

  {
    table: "attitude_evaluations",
    sheet: "Đánh giá thái độ",
    dependsOn: [],
    integerColumns: [
      "id",
      "user_id",
      "evaluator_id",
      "attitude_supervisor",
      "diligence",
      "initiative",
      "customer_feedback",
      "total_score",
    ],
    identityColumns: [],
    columns: {
      id: "ID đánh giá",
      user_id: "ID người được đánh giá",
      evaluator_id: "ID người đánh giá",
      month_year: "Tháng đánh giá",
      attitude_supervisor: "Đánh giá của quản lý",
      diligence: "Chăm chỉ",
      initiative: "Chủ động",
      customer_feedback: "Phản hồi khách hàng",
      total_score: "Tổng điểm",
      created_at: "Ngày tạo",
    },
  },

  {
    table: "system_logs",
    sheet: "Nhật ký hệ thống",
    dependsOn: [],
    integerColumns: ["id", "user_id"],
    identityColumns: [],
    columns: {
      id: "ID nhật ký",
      user_id: "ID người dùng",
      action: "Hành động",
      description: "Mô tả",
      created_at: "Ngày tạo",
    },
  },

  {
    table: "system_settings",
    sheet: "Cài đặt hệ thống",
    dependsOn: [],
    restoreMode: "singleton",
    integerColumns: ["id", "backup_interval_days"],
    identityColumns: ["id"],
    columns: {
      id: "ID cài đặt",
      is_maintenance: "Đang bảo trì",
      can_view_maintenance: "Cho phép xem trang bảo trì",
      can_view_dashboard: "Cho phép xem Dashboard",
      updated_at: "Thời gian cập nhật",
      backup_interval_days: "Chu kỳ sao lưu (ngày)",
      last_backup_at: "Lần sao lưu gần nhất",
    },
  },
];

// Supabase mặc định chỉ trả tối đa 1000 dòng / lần,
// nên phải lấy từng trang cho đến hết, nếu không file backup sẽ bị thiếu dữ liệu
async function fetchAllRows(table) {
  const pageSize = 1000;
  let from = 0;
  let all = [];

  while (true) {
    const { data, error } = await supabase
      .from(table)
      .select("*")
      .range(from, from + pageSize - 1);

    if (error) throw error;

    all = all.concat(data);
    if (data.length < pageSize) break;
    from += pageSize;
  }

  return all;
}

// Đổi tên cột sang tên hiển thị (nếu có khai báo)
function mapColumns(rows, columns) {
  if (!columns || Object.keys(columns).length === 0) return rows;

  return rows.map((row) => {
    const newRow = {};
    for (const [dbKey, label] of Object.entries(columns)) {
      newRow[label] = row[dbKey] ?? "";
    }
    return newRow;
  });
}

export const backupAllToExcel = async () => {
  const workbook = XLSX.utils.book_new();

  for (const item of BACKUP_TABLES) {
    const rows = await fetchAllRows(item.table);
    const exportData = mapColumns(rows, item.columns);

    const worksheet = XLSX.utils.json_to_sheet(exportData);
    XLSX.utils.book_append_sheet(workbook, worksheet, item.sheet);
  }

  const today = new Date().toISOString().slice(0, 10); // 2026-11-09
  XLSX.writeFile(workbook, `Backup_KPI_${today}.xlsx`);
};
