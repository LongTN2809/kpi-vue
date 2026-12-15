<script setup>
import { computed, onMounted, ref, watch } from "vue";
import WeeklyTaskRow from "@/components/WeeklyTaskRow.vue";
import { maintenanceServices } from "@/services/maintenanceServices.js";
import { taskServices } from "@/services/taskServices";
import { userServices } from "@/services/userServices";
import { backlogServices } from "@/services/backlogServices";
import { weeklyPlanServices } from "@/services/weeklyPlanServices.js";
import { getDayInfoFromDate } from "@/helpers/weeklyPlan/calWeeks.js";
import {
  isTableVisible,
  toggleTable,
} from "@/helpers/weeklyPlan/visibleComponents.js";
import { useResizableColumns } from "@/helpers/weeklyPlan/useResizableColumns";

const selectedWeek = ref(null);
const allWeeks = ref([]);
const allStaffs = ref([]);
const allFolders = ref([]);
const allForms = ref([]);
const allTasks = ref([]);

const selectedWeekData = computed(() =>
  allWeeks.value.find((week) => week.week_num === selectedWeek.value),
);

const headers = [
  "NGÀY",
  "CA LÀM",
  "NHÓM",
  "KHU VỰC",
  "NỘI DUNG",
  "MINH CHỨNG",
  "FORM BT",
  "NGƯỜI THỰC HIỆN",
  "TIẾN ĐỘ KPI",
  "GHI CHÚ",
  "THAO TÁC",
];

const { widths, totalWidth, startResize } = useResizableColumns([
  120, 160, 160, 150, 180, 140, 140, 150, 160, 180, 130,
]);

const isBacklogProgress = (progress) =>
  progress === 0 || progress === 3 || progress === "0" || progress === "3";

const groupTasksByDate = (tasks) => {
  const groups = new Map();

  for (const task of tasks) {
    if (!groups.has(task.task_date)) {
      groups.set(task.task_date, {
        taskDate: getDayInfoFromDate(task.task_date),
        tasks: [],
      });
    }

    groups.get(task.task_date).tasks.push(task);
  }

  return Array.from(groups.values());
};

const visibleTaskGroups = computed(() =>
  groupTasksByDate(allTasks.value.filter((task) => task.is_visible === true)),
);

const hiddenTaskGroups = computed(() =>
  groupTasksByDate(allTasks.value.filter((task) => task.is_visible === false)),
);

const loadAllWeeks = async () => {
  allWeeks.value = await weeklyPlanServices.getAllWeeks();
};

const loadLatestWeek = async () => {
  const latestWeek = await weeklyPlanServices.getLatestWeek();
  if (latestWeek) selectedWeek.value = latestWeek.week_num;
};

const loadBacklogTasks = async (weekId) => {
  allTasks.value = await backlogServices.getTaskRedoByWeek(weekId);
};

const addTask = async (relatedTask) => {
  try {
    const savedTask = await taskServices.createTask({
      week_id: relatedTask.week_id,
      task_date: relatedTask.task_date,
      shift: "",
      shift_text: "",
      area: "",
      content: "",
      progress: "3",
      task_note: "",
      is_visible: true,
    });

    allTasks.value.push(savedTask);
  } catch (error) {
    console.error("Lỗi tạo task phát sinh:", error);
  }
};

const loadAllStaffs = async () => {
  allStaffs.value = await userServices.getUserInfor();
};

const loadAllFolders = async () => {
  allFolders.value = await maintenanceServices.getAllFolders();
};

const loadAllForms = async () => {
  allForms.value = await maintenanceServices.getAllForms();
};

const handleTaskUpdated = ({ taskId, taskData }) => {
  const task = allTasks.value.find((item) => item.id === taskId);
  if (!task) return;

  Object.assign(task, taskData);

  if (!isBacklogProgress(task.progress)) {
    allTasks.value = allTasks.value.filter((item) => item.id !== taskId);
  }
};

const handleToggleVisibility = async ({ taskId, isVisible }) => {
  try {
    await taskServices.updateVisible(taskId, isVisible);

    const task = allTasks.value.find((item) => item.id === taskId);
    if (task) task.is_visible = isVisible;
  } catch (error) {
    console.error("Lỗi khi ẩn/hiện task:", error);
  }
};

const handleDeleteTask = async (taskId) => {
  try {
    await taskServices.deleteTaskOfDay(taskId);
    allTasks.value = allTasks.value.filter((task) => task.id !== taskId);
  } catch (error) {
    console.error("Lỗi khi xóa task:", error);
  }
};

watch(
  () => selectedWeekData.value?.id,
  async (weekId) => {
    if (!weekId) {
      allTasks.value = [];
      return;
    }

    try {
      await loadBacklogTasks(weekId);
    } catch (error) {
      console.error("Lỗi tải task Backlog theo tuần:", error);
    }
  },
  { immediate: true },
);

onMounted(async () => {
  try {
    await loadAllWeeks();
    await loadLatestWeek();

    await Promise.all([loadAllStaffs(), loadAllFolders(), loadAllForms()]);
  } catch (error) {
    console.error("Lỗi tải dữ liệu Backlog:", error);
  }
});
</script>

<template>
  <article class="hero-section">
    <div class="hero-section-rows">
      <div class="row">
        <h3>Tồn đọng / Phát sinh</h3>
        <select v-model="selectedWeek" name="select_week" id="select_week">
          <option v-if="allWeeks.length <= 0" value="">
            Chưa có tuần nào được tạo
          </option>
          <option
            v-else
            v-for="week in allWeeks"
            :key="week.id"
            :value="week.week_num"
          >
            Tuần {{ week.week_num }} ( {{ week.date_start }} -
            {{ week.date_end }} )
          </option>
        </select>
      </div>
      <div class="row">
        <button @click="toggleTable" class="show_task btn btn-action">
          <i class="fa-solid fa-eye-slash"></i>
          Công việc bị ẩn
        </button>
      </div>
    </div>
  </article>

  <article class="weekly-plan-wrapper">
    <div class="table-wrapper" style="max-height: 700px; overflow-y: auto">
      <table id="weekly-plan" :style="{ width: totalWidth + 'px' }">
        <colgroup>
          <col
            v-for="(width, index) in widths"
            :key="index"
            :style="{ width: width + 'px' }"
          />
        </colgroup>
        <thead>
          <tr>
            <th v-for="(header, index) in headers" :key="header">
              {{ header }}
              <span
                class="col-resizer"
                @pointerdown.prevent="startResize($event, index)"
              ></span>
            </th>
          </tr>
        </thead>
        <tbody>
          <tr v-if="selectedWeekData && allTasks.length === 0">
            <td
              :colspan="headers.length"
              style="text-align: center; padding: 20px"
            >
              Tuần này không có công việc phát sinh.
            </td>
          </tr>
          <template
            v-for="dateGroup in visibleTaskGroups"
            :key="dateGroup.taskDate.date"
          >
            <WeeklyTaskRow
              v-for="(task, taskIndex) in dateGroup.tasks"
              :key="task.id"
              :task-date="dateGroup.taskDate"
              :task="task"
              :staffs="allStaffs"
              :week-id="task.week_id"
              :folders="allFolders"
              :forms="allForms"
              :add-task="() => addTask(task)"
              :show-date="taskIndex === 0"
              :rowspan="dateGroup.tasks.length"
              @task-updated="handleTaskUpdated"
              @toggle-visibility="handleToggleVisibility"
              @delete-task="handleDeleteTask"
            />
          </template>
        </tbody>
      </table>
    </div>

    <div class="table-wrapper hide" style="max-height: 700px; overflow-y: auto">
      <table
        id="weekly-plan-hide"
        v-show="isTableVisible"
        :style="{ width: totalWidth + 'px' }"
      >
        <colgroup>
          <col
            v-for="(width, index) in widths"
            :key="index"
            :style="{ width: width + 'px' }"
          />
        </colgroup>
        <thead>
          <tr>
            <th v-for="(header, index) in headers" :key="header">
              {{ header }}
              <span
                class="col-resizer"
                @pointerdown.prevent="startResize($event, index)"
              ></span>
            </th>
          </tr>
        </thead>
        <tbody>
          <template
            v-for="dateGroup in hiddenTaskGroups"
            :key="dateGroup.taskDate.date"
          >
            <WeeklyTaskRow
              v-for="(task, taskIndex) in dateGroup.tasks"
              :key="task.id"
              :task-date="dateGroup.taskDate"
              :task="task"
              :staffs="allStaffs"
              :week-id="task.week_id"
              :folders="allFolders"
              :forms="allForms"
              :add-task="() => addTask(task)"
              :show-date="taskIndex === 0"
              :rowspan="dateGroup.tasks.length"
              @task-updated="handleTaskUpdated"
              @toggle-visibility="handleToggleVisibility"
              @delete-task="handleDeleteTask"
            />
          </template>
        </tbody>
      </table>
    </div>
  </article>
</template>

<style>
.hero-section {
  background: white;
  box-shadow: var(--shadow-md);
  border-radius: 10px;
  padding: 20px;
  margin: 30px 0;
}

.hero-section-rows {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.row {
  display: flex;
  align-items: center;
  gap: 20px;
}
select#select_week {
  width: 290px;
}
</style>
