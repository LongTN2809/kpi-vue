<script setup>
import { RouterView, RouterLink, useRoute } from "vue-router";
import AppHeader from "./components/AppHeader.vue";
import { useMaintenanceWatcher } from "@/composables/useMaintenanceWatcher";
const { countdown } = useMaintenanceWatcher();
const route = useRoute();
import { useBackupReminder } from "@/composables/useBackupReminder";

const {
  showReminder,
  confirm: confirmBackup,
  cancel: cancelBackup,
} = useBackupReminder(() => systemServices.backupData());
</script>

<template>
  <div id="app" class=".mode">
    <div
      v-if="countdown !== null"
      style="
        background: #f59e0b;
        color: #000;
        padding: 10px;
        text-align: center;
        font-weight: 700;
        margin-top: 95px;
      "
    >
      Hệ thống sắp bảo trì. Bạn sẽ bị đăng xuất sau {{ countdown }} giây, vui
      lòng lưu công việc.
    </div>

    <!-- Box nhắc nhở backup -->
    <div v-if="showReminder" class="modal-backdrop">
      <div class="modal">
        <h3>Nhắc nhở sao lưu dữ liệu</h3>
        <p>Đã đến hạn sao lưu. Bạn có muốn sao lưu ngay không?</p>
        <button @click="confirmBackup">OK, sao lưu</button>
        <button @click="cancelBackup">Hủy</button>
      </div>
    </div>

    <AppHeader v-if="route.path !== '/login'" />

    <!-- PAGE CONTENT -->
    <main class="main-content">
      <router-view />
    </main>
  </div>
</template>

<style></style>
