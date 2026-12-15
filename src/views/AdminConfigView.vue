<script setup>
import { userServices } from "@/services/userServices";
import { restoreService } from "@/services/restoreServices";
import { formatFunctions } from "@/helpers/adminConfig/formatter";
import { ref, onMounted } from "vue";
import { usePagePermissions } from "@/composables/usePagePermissions";
import { useUserManagement } from "@/composables/useUserManagement";
import { systemServices } from "@/services/systemServices";
const { accountsInfor, getAccounts, deleteUser } = useUserManagement();
const { canViewMaintenance, canViewDashboard, isMaintenance } =
  usePagePermissions();
import * as XLSX from "xlsx";
import { BACKUP_TABLES } from "@/helpers/adminConfig/backupExcel";
import { sortRestoreData } from "@/helpers/adminConfig/restore";
const showFormCreateAccount = ref(false);
const msgPopup = ref("");
let addSuccessfully = false;
// let messagePopup = "";
const backupIntervalDays = ref(7);

const showPopup = () => {
  showFormCreateAccount.value = true;
};
const hidePopup = () => {
  showFormCreateAccount.value = false;
};

// Xử lý lấy dữ liệu từ form thêm tài khoản
const handleSubmit = async (event) => {
  try {
    const formData = new FormData(event.target);
    const formDataObject = Object.fromEntries(formData.entries());
    const authData = await userServices.registerAuthUser(
      formDataObject.email_login,
      formDataObject.password_default,
    );

    if (!authData?.user) {
      throw new Error("Không lấy được thông tin User ID sau khi đăng ký");
    }

    const dataSetup = {
      id: authData.user.id,
      display_name: formDataObject.display_name,
      role: parseInt(formDataObject.role),
      group_tech: formDataObject.group_tech,
    };

    await userServices.saveUserProfile(dataSetup);

    addSuccessfully = true;
    msgPopup.value = "Tạo tài khoản thành công";
    await getAccounts();
  } catch (error) {
    if (error.serviceName === "registerAuthUser") {
      console.error(
        "Lỗi tại registerAuthUser (Tạo Auth):",
        error.message || error,
      );
    } else if (error.serviceName === "saveUserProfile") {
      console.error(
        "Lỗi tại saveUserProfile (Lưu DB Profile):",
        error.message || error,
      );
    } else {
      console.error("Lỗi không xác định khác:", error);
    }

    msgPopup.value = "Lỗi khi tạo tài khoản";
  }
};

const groups_tech = [
  { code: "de", label: "Duty Engineer" },
  { code: "te", label: "Technician" },
  { code: "car", label: "Carpenter" },
];
// Thông tin user hiện tại

// Xoa tai khoan
const handleDeleteAccount = async (account) => {
  const confirmed = confirm(`Xóa tài khoản ${account.display_name}?`);

  if (!confirmed) return;
  console.log("da bam ok");
  await deleteUser(account);
};

// Lay setting he thong hien tai
const loadSettings = async () => {
  const settings = await systemServices.getCurrentSetting();

  canViewMaintenance.value = settings.can_view_maintenance;
  canViewDashboard.value = settings.can_view_dashboard;
  isMaintenance.value = settings.is_maintenance;
  backupIntervalDays.value = settings.backup_interval_days;
};

// Cap nhat setting he thong
const handleUpdateSetting = async (data) => {
  try {
    await systemServices.updateNewSetting(data);
  } catch (error) {
    console.error("Lỗi cập nhật cài đặt:", error);

    // Nếu update DB thất bại thì load lại giá trị cũ
    await loadSettings();
  }
};

// Cap nhap trang thai xem 2 tab KPI va FORM BAO TRI
const updateMaintenancePermission = async () => {
  try {
    await handleUpdateSetting({
      can_view_maintenance: canViewMaintenance.value,
    });
  } catch (error) {
    console.log("FORM BAO TRI: ", error);
  }
};

const updateDashboardPermission = async () => {
  try {
    await handleUpdateSetting({
      can_view_dashboard: canViewDashboard.value,
    });
  } catch (error) {
    console.log("KPI: ", error);
  }
};

const handleMaintenanceSystem = async () => {
  const msg = isMaintenance.value
    ? "Mở lại hệ thống cho mọi người?"
    : "Chắc chắn dừng hệ thống? Nhân viên sẽ bị đăng xuất sau 30 giây.";

  if (!confirm(msg)) return; // bấm Hủy thì dừng luôn

  isMaintenance.value = !isMaintenance.value;
  await handleUpdateSetting({ is_maintenance: isMaintenance.value });
};

const updateBackupInterval = async () => {
  await handleUpdateSetting({
    backup_interval_days: backupIntervalDays.value,
  });
};

const handleBackup = async () => {
  try {
    await systemServices.backupData();
  } catch (error) {
    console.error("Lỗi sao lưu:", error);
    alert("Sao lưu thất bại, vui lòng thử lại");
  }
};

const restoreFileInput = ref(null);

function convertIntegerColumns(row, integerColumns) {
  integerColumns.forEach((column) => {
    const value = row[column];

    if (value === "") {
      row[column] = null;
      return;
    }

    if (typeof value === "string" && /^\d+$/.test(value)) {
      row[column] = Number(value);
    }
  });

  return row;
}

function removeIdentityColumns(row, identityColumns) {
  identityColumns.forEach((column) => {
    delete row[column];
  });

  return row;
}

const handleRestoreFile = async (event) => {
  const file = event.target.files[0];

  if (!file) {
    return;
  }

  const data = await file.arrayBuffer();

  const workbook = XLSX.read(data);

  const restoreData = [];

  workbook.SheetNames.forEach((sheet) => {
    const tableConfig = BACKUP_TABLES.find((item) => item.sheet === sheet);

    if (tableConfig) {
      const worksheet = workbook.Sheets[sheet];

      const rows = XLSX.utils.sheet_to_json(worksheet);

      const convertedRows = rows.map((row) => {
        const newRow = {};

        Object.entries(tableConfig.columns).forEach(
          ([dbColumn, excelColumn]) => {
            newRow[dbColumn] = row[excelColumn];
          },
        );

        convertIntegerColumns(newRow, tableConfig.integerColumns);
        // removeIdentityColumns(newRow, tableConfig.identityColumns);

        return newRow;
      });

      restoreData.push({
        table: tableConfig.table,
        rows: convertedRows,
        restoreMode: tableConfig.restoreMode || "normal",
      });
    }
  });

  const sortedRestoreData = sortRestoreData(restoreData, BACKUP_TABLES);

  console.log("Thứ tự restore:", sortedRestoreData);

  for (const item of sortedRestoreData) {
    if (item.restoreMode === "singleton") {
      await restoreService.restoreSingletonTable(item.table, item.rows);
    } else {
      console.log("Bang system ko vao trong if", item.table);
      await restoreService.restoreTable(item.table, item.rows);
    }
  }
};

onMounted(() => {
  getAccounts();
  loadSettings();
});
</script>

<template>
  <main class="container">
    <!-- Popup form thêm tài khoản -->
    <form
      action=""
      class="add-account-form"
      @submit.prevent="handleSubmit"
      v-if="showFormCreateAccount"
    >
      <button type="button" class="modal-close" @click="hidePopup">
        <i class="fa-solid fa-xmark"></i>
      </button>
      <header><h3>Thêm tài khoản nhân viên</h3></header>
      <div class="field-group">
        <label for="display_name">Họ và tên*</label>
        <input
          type="text"
          class="display_name"
          name="display_name"
          required
          placeholder="VD: Nguyễn Văn A"
        />
      </div>
      <div class="field-group">
        <label for="email_login">Email đăng nhập*</label>
        <input
          type="email"
          class="email_login"
          name="email_login"
          required
          placeholder="VD: abc@gmail.com"
        />
      </div>
      <div class="field-group">
        <label for="password_default">Mật khẩu ban đầu* </label>
        <input
          type="text"
          class="password_default"
          name="password_default"
          required
          value="123456"
          minlength="6"
        />
        <small class="hint-text">Mật khẩu cần tối thiểu 6 ký tự</small>
      </div>
      <div class="field-group">
        <label for="group_tech">Nhóm kỹ thuật*</label>
        <select name="group_tech" id="group_tech">
          <option
            v-for="group in groups_tech"
            :value="group.code"
            :key="group.code"
          >
            {{ group.label }}
          </option>
        </select>
      </div>
      <div class="field-group">
        <label for="role">Vai trò*</label>
        <select name="role" id="system_role">
          <option value="1">Admin</option>
          <option value="2">Nhân viên</option>
        </select>
      </div>

      <div class="modal-actions">
        <button type="button" class="btn btn-secondary" @click="hidePopup">
          Huỷ
        </button>
        <button type="submit" class="btn btn-primary">Thêm tài khoản</button>
      </div>

      <p
        v-if="addSuccessfully"
        style="color: #2e8b57; text-align: center; margin-top: 20px"
      >
        {{ msgPopup }}
      </p>
      <p v-else="!addSuccessfully" style="color: red; text-align: center">
        {{ msgPopup }}
      </p>
    </form>

    <div class="overlay" v-if="showFormCreateAccount"></div>
    <div class="top-sections">
      <section class="left system-featureds">
        <!-- Chức năng nhân viên -->
        <div class="permission-list">
          <div class="permission-item">
            <label>
              <input
                type="checkbox"
                name="viewKPI"
                v-model="canViewDashboard"
                @change="updateDashboardPermission"
              />
              Cho phép nhân viên xem TAB KPI
            </label>
          </div>

          <div class="permission-item">
            <label>
              <input
                type="checkbox"
                name="viewMaintenanceForm"
                v-model="canViewMaintenance"
                @change="updateMaintenancePermission"
              />
              Cho phép nhân viên xem TAB FORM BẢO TRÌ
            </label>
          </div>

          <label>Nhắc backup mỗi:</label>
          <select
            v-model.number="backupIntervalDays"
            @change="updateBackupInterval"
          >
            <option :value="0">Không nhắc</option>
            <option :value="1">1 ngày</option>
            <option :value="3">3 ngày</option>
            <option :value="7">7 ngày</option>
            <option :value="14">14 ngày</option>
            <option :value="30">30 ngày</option>
          </select>
        </div>

        <!--Khôi phục / Bảo trì dữ liệu -->

        <div class="system-actions">
          <button
            @click="handleMaintenanceSystem"
            class="btn btn-action stop-maintenance"
          >
            {{ isMaintenance ? "MỞ LẠI HỆ THỐNG" : "DỪNG HỆ THỐNG" }}
          </button>
          <button @click="handleBackup" class="btn btn-action backup-data">
            SAO LƯU DỮ LIỆU</button
          ><button
            @click="restoreFileInput.click()"
            class="btn btn-action restore-data"
          >
            KHÔI PHỤC DỮ LIỆU
          </button>
          <input
            ref="restoreFileInput"
            type="file"
            accept=".xlsx"
            style="display: none"
            @change="handleRestoreFile"
          />
        </div>
      </section>

      <!-- Quản lý tài khoản nhân viên -->
      <section class="right manage-staff-accounts">
        <header>
          <h4>
            <i class="fa-solid fa-user-gear"></i> Quản lý danh sách tài khoản
            nhân viên
          </h4>

          <button @click="showPopup" class="btn btn-action add-new-account">
            <i class="fa-solid fa-person-circle-plus"></i>
            Thêm tài khoản
          </button>
        </header>

        <!--bảng tài khoản-->
        <div class="table-scroll">
          <table>
            <thead>
              <tr>
                <th>HỌ & TÊN</th>
                <th>CHỨC VỤ</th>
                <th>VAI TRÒ HỆ THỐNG</th>
                <th>HÀNH ĐỘNG</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="account in accountsInfor" :key="account.id">
                <td>{{ account.display_name }}</td>
                <td>{{ formatFunctions.formatRole(account.role) }}</td>
                <td>
                  {{ formatFunctions.formatPosition(account.group_tech) }}
                </td>
                <td>
                  <button
                    class="btn"
                    @click="handleDeleteAccount(account)"
                    type="button"
                  >
                    Xoá bỏ
                  </button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </div>

    <!-- Nhật ký hệ thống -->
    <div class="bottom-sections">
      <section class="bottom system-history">
        <header>
          <h4>
            <i class="fa-solid fa-clock-rotate-left"></i> Nhật ký đăng nhập hệ
            thống
          </h4>
        </header>

        <!-- bảng hoạt động đăng nhập của các tài khoản-->
        <div class="system-logs">
          <table>
            <thead>
              <tr>
                <th>Thời gian</th>
                <th>Tài khoản</th>
                <th>Hành động</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td></td>
                <td></td>
                <td></td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </div>
  </main>
</template>

<style scoped>
/* ---- Bố cục trang ---- */
.container {
  display: flex;
  flex-direction: column;
  gap: 1.5rem;
  max-width: var(--main-width);
  margin: 40px auto;
}

.top-sections {
  display: grid;
  grid-template-columns: minmax(0, 4fr) minmax(0, 5fr);
  gap: 1.5rem;
  align-items: start;
}

/* ---- Card dùng chung ---- */
.system-featureds,
.manage-staff-accounts,
.system-history {
  background-color: var(--color-bg);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  padding: 1.25rem 1.5rem;
}

section > header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  padding-bottom: 0.9rem;
  margin-bottom: 1rem;
  border-bottom: 1px solid var(--color-border);
}

section > header h4 {
  margin: 0;
  font-size: 1rem;
}

section > header h4 i {
  margin-right: 0.4rem;
  color: var(--color-primary);
}

/* ---- Phân quyền nhân viên ---- */
.permission-list {
  display: flex;
  flex-direction: column;
  gap: 0.6rem;
}

.permission-item {
  padding: 0.6rem 0.85rem;
  background-color: var(--color-bg-soft);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-sm);
}

.permission-item label {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  margin: 0;
  font-size: 0.9rem;
  font-weight: 500;
  cursor: pointer;
}

/* base.css đang set input { width: 100% } nên checkbox phải ghi đè lại */
.permission-item input[type="checkbox"] {
  width: auto;
  accent-color: var(--color-primary);
}

/* ---- Nút khôi phục / bảo trì ---- */
.system-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.6rem;
  margin-top: 1.25rem;
  padding-top: 1.25rem;
  border-top: 1px solid var(--color-border);
}

/* dùng `background` (không phải background-color) để xoá gradient của .btn-action */
.system-actions .stop-maintenance {
  background: var(--color-warning);
  color: #1e293b;
  box-shadow: none;
}
.system-actions .stop-maintenance:hover {
  background: #d98e04;
}

.system-actions .restore-default {
  background: var(--color-danger);
  color: #ffffff;
  box-shadow: none;
}
.system-actions .restore-default:hover {
  background: #b91c1c;
}

.system-actions .backup-data {
  background: var(--color-primary);
  color: #ffffff;
  box-shadow: none;
}
.system-actions .backup-data:hover {
  background: var(--color-primary-dark);
}

.system-actions .restore-data {
  background: transparent;
  color: var(--color-primary);
  border-color: var(--color-primary);
  box-shadow: none;
}
.system-actions .restore-data:hover {
  background: var(--color-tertiary);
}

.manage-staff-accounts .add-new-account {
  background: var(--color-primary);
  color: #ffffff;
  box-shadow: none;
}
.manage-staff-accounts .add-new-account:hover {
  background: var(--color-primary-dark);
}

/* ---- Bảng (nhân viên + nhật ký) ---- */
.table-scroll,
.system-logs {
  max-height: 320px;
  overflow: auto;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-sm);
}

.manage-staff-accounts table,
.system-history table {
  width: 100%;
  border-collapse: collapse;
  font-size: 0.875rem;
  text-align: left;
}

thead th {
  position: sticky;
  top: 0;
  z-index: 1;
  padding: 0.7rem 0.9rem;
  background-color: var(--color-bg-mute);
  color: var(--color-text-light);
  font-size: 0.75rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.03em;
  white-space: nowrap;
}

tbody td {
  padding: 0.7rem 0.9rem;
  border-top: 1px solid var(--color-border);
}

tbody tr:hover {
  background-color: var(--color-bg-soft);
}

/* nút Xoá trong bảng: dạng chữ, không cần nền */
tbody td button {
  padding: 0;
  background: none;
  border: none;
  color: var(--color-danger);
  font-family: var(--font-body);
  font-weight: 600;
  cursor: pointer;
}
tbody td button:hover {
  text-decoration: underline;
}

/* Lớp nền mờ phủ toàn màn hình, nằm dưới form */
.overlay {
  position: fixed;
  inset: 0;
  z-index: 290;
  background-color: rgba(15, 23, 42, 0.55);
}

/* Form popup: tự canh giữa màn hình */
.add-account-form {
  position: fixed;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  z-index: 300;
  width: calc(100% - 2rem);
  max-width: 420px;
  max-height: 90vh;
  overflow-y: auto;
  padding: 1.75rem;
  background-color: var(--color-bg);
  color: var(--color-text);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-md);
}

.add-account-form header h3 {
  margin: 0;
  font-size: 1.15rem;
  color: var(--color-primary);
}

.add-account-form hr {
  margin: 0.9rem 0 1.25rem;
  border: none;
  border-top: 1px solid var(--color-border);
}

.add-account-form .field-group {
  margin-bottom: 1rem;
}

.add-account-form label {
  font-size: 0.8rem;
  color: var(--color-text-light);
}

/* Nút đóng nằm gọn trong góc */
.modal-close {
  position: absolute;
  top: 0.9rem;
  right: 0.9rem;
  width: 30px;
  height: 30px;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 0;
  background: none;
  border: none;
  border-radius: 50%;
  color: var(--color-text-light);
  font-size: 1rem;
  cursor: pointer;
  transition:
    background-color var(--transition-fast),
    color var(--transition-fast);
}

.modal-close:hover {
  background-color: var(--color-bg-mute);
  color: var(--color-danger);
}

.modal-actions {
  display: flex;
  justify-content: flex-end;
  gap: 0.6rem;
  margin-top: 1.5rem;
}
.hint-text {
  color: red;
}

/* ---- Màn hình nhỏ: xếp dọc ---- */
@media (max-width: 1000px) {
  .top-sections {
    grid-template-columns: 1fr;
  }
}
</style>
