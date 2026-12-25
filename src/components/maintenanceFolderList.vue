<script setup>
import { computed, watch, ref } from "vue";

const selectedFolderId = ref(null);
const props = defineProps({
  rootFolders: {
    type: Array,
    default: () => [],
  },
  submissionCounts: {
    type: Object,
    default: () => ({
      parentCounts: {},
      childCounts: {},
    }),
  },
});

const emit = defineEmits([
  "delete-parent",
  "delete-child",
  "selected-folder-id",
]);

const parentCounts = computed(() => props.submissionCounts?.parentCounts || {});
const childCounts = computed(() => props.submissionCounts?.childCounts || {});

const getCount = (counts, folderId) =>
  counts[folderId] == null ? 0 : counts[folderId];

const delete_parent_folder = (folder) => {
  emit("delete-parent", folder);
};
const delete_child_folder = (parent, child) => {
  emit("delete-child", parent, child);
};

const selectedFolder = (folderId) => {
  console.log(folderId);
  selectedFolderId.value = folderId;
  emit("selected-folder-id", folderId);
};
</script>

<template>
  <div class="folders">
    <div v-for="folder in rootFolders" :key="folder.id">
      <div
        class="folder_parent"
        @click="selectedFolder(folder.id)"
        :class="{ active: selectedFolderId == folder.id }"
      >
        <i class="fa-solid fa-folder"></i>
        <span class="folder-name">{{ folder.name }}</span>
        <span class="folder-count">
          {{ getCount(parentCounts, folder.id) }}
        </span>
        <i
          class="fa-solid fa-trash"
          role="button"
          aria-label="Xóa thư mục cha"
          @click.stop="delete_parent_folder(folder)"
        ></i>
      </div>

      <div
        v-for="child in folder.children"
        :key="child.id"
        class="folder_child"
        @click="selectedFolder(child.id)"
        :class="{ active: selectedFolderId == child.id }"
      >
        <i class="fa-solid fa-folder"></i>
        <span class="folder-name">{{ child.name }}</span>
        <span class="folder-count">
          {{ getCount(childCounts, child.id) }}
        </span>
        <i
          class="fa-solid fa-trash"
          role="button"
          aria-label="Xóa thư mục con"
          @click.stop="delete_child_folder(folder, child)"
        ></i>
      </div>
    </div>
  </div>
</template>

<style scoped>
.active {
  background-color: #eff6ff !important;
  color: #1d4eda !important;
  border-radius: 8px;
}

.folders {
  display: flex;
  flex-direction: column;
  gap: 0.15rem;
  max-height: 60vh;
  overflow-y: auto;
  padding-right: 0.25rem;
}

.folder_parent,
.folder_child {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  min-height: 36px;
  padding: 0.5rem 0.75rem;
  border-radius: var(--radius-sm);
  border-left: 3px solid transparent;
  color: var(--color-text);
  cursor: pointer;
  transition: background-color var(--transition-fast);
}

.folder_parent:hover,
.folder_child:hover {
  background-color: var(--color-bg-mute);
}

.folder_parent {
  margin-top: 0.35rem;
  font-weight: 700;
}

.folder_parent i {
  color: var(--color-warning);
}

.folder_parent .fa-trash,
.folder_child .fa-trash {
  color: red !important;
}

.folder_child {
  margin-left: 1.5rem;
  font-size: 0.9rem;
  font-weight: 500;
  color: var(--color-text-light);
}

.folder_child i {
  color: var(--color-primary);
}

.folder-name {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.folder-count {
  min-width: 1.75rem;
  padding: 0.15rem 0.45rem;
  border-radius: 999px;
  background-color: var(--color-tertiary);
  color: var(--color-primary);
  font-size: 0.75rem;
  font-weight: 700;
  text-align: center;
  flex-shrink: 0;
}
</style>
