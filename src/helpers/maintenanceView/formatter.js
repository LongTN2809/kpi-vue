export function formatDate(iso) {
  return iso ? new Date(iso).toLocaleDateString("vi-VN") : "";
}
