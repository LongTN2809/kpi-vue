import { ref } from "vue";
// Trạng thái quyền dùng chung
const canViewMaintenance = ref(false);
const canViewDashboard = ref(false);
const isMaintenance = ref(false);
export function usePagePermissions() {
  return {
    canViewMaintenance,
    canViewDashboard,
    isMaintenance,
  };
}
