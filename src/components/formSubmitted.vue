<script setup>
import { ref, onMounted, onUnmounted, computed, watch } from "vue";
import { formatDate } from "@/helpers/maintenanceView/formatter";
import { maintenanceServices } from "@/services/maintenanceServices";
// ---- Dữ liệu giả. Sau này đổi thành: const props = defineProps({ forms: Array }) ----
const props = defineProps({
  form_data: {
    type: Object,
    default: () => ({
      forms: [],
      total: 0,
    }),
  },
});

const emit = defineEmits(["delete-form-submitted"]);
const parentName = ref("");
const childName = ref("");
console.log(props.form_data);
const selected = ref(null);

async function openDetail(form) {
  selected.value = form;

  if (selected.value.maintenance_forms.sub_folder_id != null) {
    childName.value = await maintenanceServices.getMaintenanceFolder(
      selected.value.maintenance_forms.sub_folder_id,
    );
  }
  parentName.value = await maintenanceServices.getMaintenanceFolder(
    selected.value.maintenance_forms.folder_id,
  );

  console.log(typeof childName.value);
  console.log(parentName.value);
}

const deleteForm = async function (form) {
  await maintenanceServices.deleteFormSubmitted(form.id);
  emit("delete-form-submitted");
};

function closeDetail() {
  selected.value = null;
}

function downloadPdf(form) {
  // TODO: gọi hàm xuất PDF thật ở đây
  console.log("Tải PDF phiếu", form.id);
}
const answerRows = computed(() =>
  Object.entries(selected.value?.answers_data ?? {}).map(
    ([questionId, answer]) => ({ questionId, answer }),
  ),
);

// Bấm Esc để đóng modal
function onKeydown(e) {
  if (e.key === "Escape") closeDetail();
}
onMounted(() => window.addEventListener("keydown", onKeydown));
onUnmounted(() => window.removeEventListener("keydown", onKeydown));
</script>

<template>
  <section class="submitted-list">
    <!-- Danh sách thẻ -->
    <div v-if="props.form_data.forms.length > 0" class="submitted-grid">
      <article
        v-for="form in props.form_data.forms"
        :key="form.id"
        class="submitted-card"
        :class="{ active: selected?.id === form.id }"
      >
        <h4>{{ form.maintenance_forms.form_name }}</h4>
        <p class="meta">Tên thiết bị: {{ form.equipment_name }}</p>
        <p class="meta">Ngày nộp: {{ formatDate(form.submitted_at) }}</p>
        <p class="staff">Nhân viên: {{ form.staff_submit.display_name }}</p>

        <div class="card-actions">
          <button type="button" class="act act-view" @click="openDetail(form)">
            Xem
          </button>
          <button type="button" class="act act-pdf" @click="downloadPdf(form)">
            Tải PDF
          </button>
          <button type="button" class="act act-del" @click="deleteForm(form)">
            Xóa
          </button>
        </div>
      </article>
    </div>
    <p v-else class="empty">Thư mục trống.</p>
    <!-- Modal chi tiết -->
    <Teleport to="body">
      <div v-if="selected" class="detail-overlay" @click.self="closeDetail">
        <section class="detail-modal" role="dialog" aria-modal="true">
          <header class="detail-header">
            <h3>{{ selected.maintenance_forms.form_name }}</h3>
            <button
              type="button"
              class="detail-close"
              aria-label="Đóng"
              @click="closeDetail"
            >
              <i class="fa-solid fa-xmark"></i>
            </button>
          </header>

          <div class="detail-info">
            <p>
              <span>Thư mục lưu trữ:</span>
              {{
                childName.name
                  ? `${parentName.name} / ${childName.name}`
                  : parentName.name
              }}
            </p>
            <p><span>Tên thiết bị:</span> {{ selected.equipment_name }}</p>
            <p>
              <span>Ngày nộp:</span> {{ formatDate(selected.submitted_at) }}
            </p>
            <p>
              <span>Nhân sự nộp:</span> {{ selected.staff_submit.display_name }}
            </p>
          </div>

          <div class="detail-body">
            <p v-if="!answerRows.length" class="answer-loading">
              Phiếu chưa có câu trả lời.
            </p>

            <div
              v-for="a in answerRows"
              :key="a.questionId"
              class="answer-card"
            >
              <strong class="answer-title">Câu hỏi {{ a.questionId }}</strong>
              <p class="answer-result">
                Kết quả: <b>{{ a.answer || "—" }}</b>
              </p>
            </div>
          </div>

          <footer class="detail-footer">
            <button type="button" class="btn-close-modal" @click="closeDetail">
              Đóng
            </button>
            <button
              type="button"
              class="btn-pdf-modal"
              @click="downloadPdf(selected)"
            >
              <i class="fa-solid fa-file-pdf"></i> Tải PDF phiếu này
            </button>
          </footer>
        </section>
      </div>
    </Teleport>
  </section>
</template>

<style scoped>
.answer-loading {
  padding: 1.5rem 0;
  text-align: center;
  font-size: 0.85rem;
  color: var(--color-text-light);
}
/* ---- Lưới thẻ ---- */
.submitted-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(320px, 1fr));
  gap: 1rem;
}

.submitted-card {
  padding: 1.25rem 1.4rem 1rem;
  background-color: var(--color-bg);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-lg);
  transition:
    border-color var(--transition-fast),
    box-shadow var(--transition-fast);
}

.submitted-card:hover,
.submitted-card.active {
  border-color: var(--color-secondary);
  box-shadow: var(--shadow-md);
}

.submitted-card h4 {
  margin: 0 0 0.6rem;
  font-size: 1.1rem;
  text-transform: uppercase;
}

.submitted-card p {
  margin: 0 0 0.4rem;
  font-size: 0.85rem;
}

.submitted-card .staff {
  margin: 0.2rem 0 0.9rem;
  font-weight: 700;
  color: var(--color-text-light);
}

.card-actions {
  display: flex;
  justify-content: flex-end;
  gap: 0.5rem;
  padding-top: 0.8rem;
  border-top: 1px solid var(--color-border);
}

.act {
  padding: 0.35rem 0.8rem;
  border: none;
  border-radius: var(--radius-sm);
  font-family: var(--font-body);
  font-size: 0.78rem;
  font-weight: 700;
  cursor: pointer;
  transition:
    background-color var(--transition-fast),
    color var(--transition-fast);
}

.act-view {
  background-color: var(--color-tertiary);
  color: var(--color-primary);
}
.act-view:hover {
  background-color: var(--color-primary);
  color: #ffffff;
}

.act-pdf {
  background-color: rgba(220, 38, 38, 0.1);
  color: var(--color-danger);
}
.act-pdf:hover {
  background-color: var(--color-danger);
  color: #ffffff;
}

.act-del {
  background: none;
  color: var(--color-danger);
  padding-inline: 0.4rem;
}
.act-del:hover {
  text-decoration: underline;
}

.empty {
  padding: 2.5rem 0;
  text-align: center;
  font-size: 0.85rem;
  color: var(--color-text-light);
}

/* ---- Modal chi tiết ---- */
.detail-overlay {
  position: fixed;
  inset: 0;
  z-index: 10000;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 1.5rem;
  background-color: rgba(15, 23, 42, 0.6);
}

.detail-modal {
  display: flex;
  flex-direction: column;
  width: min(820px, 100%);
  max-height: 88vh;
  background-color: var(--color-bg);
  color: var(--color-text);
  border: 1px solid var(--color-border);
  border-radius: 24px;
  box-shadow: 0 16px 48px rgba(0, 0, 0, 0.35);
  overflow: hidden;
}

.detail-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin: 0 2rem;
  padding: 1.6rem 0 1rem;
  border-bottom: 1px solid var(--color-border);
}

.detail-header h3 {
  margin: 0;
  font-size: 1.4rem;
  text-transform: uppercase;
}

.detail-close {
  width: 32px;
  height: 32px;
  border: none;
  border-radius: 50%;
  background: none;
  color: var(--color-text-light);
  font-size: 1rem;
  cursor: pointer;
  transition:
    background-color var(--transition-fast),
    color var(--transition-fast);
}
.detail-close:hover {
  background-color: var(--color-bg-mute);
  color: var(--color-danger);
}

/* Thông tin chung: lưới 2 cột */
.detail-info {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 0.7rem 2rem;
  margin: 0 2rem;
  padding: 1rem 0;
  border-bottom: 1px solid var(--color-border);
}

.detail-info p {
  margin: 0;
  font-size: 0.85rem;
  color: var(--color-text);
}

.detail-info span {
  font-weight: 700;
}

/* Danh sách câu trả lời: có thanh cuộn riêng */
.detail-body {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  margin: 0.25rem 0.75rem 0.25rem 2rem;
  padding: 0.75rem 0.75rem 0.75rem 0;
  overflow-y: auto;
}

.answer-card {
  padding: 0.8rem 1rem;
  background-color: var(--color-bg-soft);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
}

.answer-title {
  display: block;
  margin-bottom: 0.2rem;
  font-size: 0.9rem;
  text-transform: uppercase;
}

.answer-card p {
  margin: 0.1rem 0 0;
  font-size: 0.9rem;
  color: var(--color-text);
}

.answer-result b {
  color: var(--color-primary);
}

.answer-card .answer-note {
  font-size: 0.8rem;
  font-style: italic;
  color: var(--color-text-light);
}

.detail-footer {
  display: flex;
  justify-content: flex-end;
  gap: 0.75rem;
  margin: 0 2rem;
  padding: 1rem 0 1.4rem;
  border-top: 1px solid var(--color-border);
}

.detail-footer button {
  padding: 0.7rem 1.3rem;
  border: none;
  border-radius: var(--radius-md);
  font-family: var(--font-body);
  font-size: 0.9rem;
  font-weight: 700;
  cursor: pointer;
  transition: background-color var(--transition-fast);
}

.btn-close-modal {
  background-color: var(--color-bg-mute);
  color: var(--color-text-light);
}
.btn-close-modal:hover {
  background-color: var(--color-border);
}

.btn-pdf-modal {
  background-color: #e11d48;
  color: #ffffff;
}
.btn-pdf-modal:hover {
  background-color: #be123c;
}
.btn-pdf-modal i {
  margin-right: 0.35rem;
}

@media (max-width: 600px) {
  .detail-info {
    grid-template-columns: 1fr;
  }
}
</style>
