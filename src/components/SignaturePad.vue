<script setup>
import { nextTick, onBeforeUnmount, onMounted, ref } from "vue";
import SignaturePadLib from "signature_pad";

const props = defineProps({
  title: String,
  modelValue: {
    type: String,
    default: "",
  },
});

const emit = defineEmits([
  "update:modelValue",
  "signature-change",
  "signature-clear",
  "empty-change",
]);

const canvasRef = ref(null);
const signaturePad = ref(null);

let resizeObserver = null;
let resizeFrame = null;
let logicalWidth = 0;
let logicalHeight = 0;

const isEmpty = () => signaturePad.value?.isEmpty() ?? true;

const exportPng = () => {
  if (isEmpty()) {
    emit("update:modelValue", "");
    emit("signature-change", "");
    emit("empty-change", true);
    return "";
  }

  const pngData = signaturePad.value.toDataURL("image/png");
  emit("update:modelValue", pngData);
  emit("signature-change", pngData);
  emit("empty-change", false);
  return pngData;
};

const clearSignature = () => {
  if (!signaturePad.value) return;

  signaturePad.value.clear();
  emit("update:modelValue", "");
  emit("signature-change", "");
  emit("signature-clear");
  emit("empty-change", true);
};

const scaleSignatureData = (data, scaleX, scaleY) =>
  data.map((stroke) => ({
    ...stroke,
    points: stroke.points.map((point) => ({
      ...point,
      x: point.x * scaleX,
      y: point.y * scaleY,
    })),
  }));

const resizeCanvas = () => {
  const canvas = canvasRef.value;
  if (!canvas) return;

  const rect = canvas.getBoundingClientRect();
  const width = Math.max(1, Math.round(rect.width));
  const height = Math.max(1, Math.round(rect.height));
  const dpr = Math.max(1, window.devicePixelRatio || 1);

  if (
    canvas.width === Math.round(width * dpr) &&
    canvas.height === Math.round(height * dpr) &&
    logicalWidth === width &&
    logicalHeight === height
  ) {
    return;
  }

  const savedData = signaturePad.value?.toData() || [];
  const scaleX = logicalWidth > 0 ? width / logicalWidth : 1;
  const scaleY = logicalHeight > 0 ? height / logicalHeight : 1;

  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);

  const context = canvas.getContext("2d");
  context.setTransform(dpr, 0, 0, dpr, 0, 0);

  if (!signaturePad.value) {
    signaturePad.value = new SignaturePadLib(canvas, {
      minWidth: 0.5,
      maxWidth: 2.5,
      penColor: "#111827",
      backgroundColor: "#ffffff",
      throttle: 16,
      minDistance: 1,
    });
  } else {
    signaturePad.value.off();
  }

  signaturePad.value.clear();

  if (savedData.length > 0) {
    signaturePad.value.fromData(
      scaleSignatureData(savedData, scaleX, scaleY),
    );
  }

  signaturePad.value.on();
  logicalWidth = width;
  logicalHeight = height;
};

const scheduleResize = () => {
  if (resizeFrame !== null) cancelAnimationFrame(resizeFrame);

  resizeFrame = requestAnimationFrame(() => {
    resizeFrame = null;
    resizeCanvas();
  });
};

const handleEndStroke = () => {
  exportPng();
};

onMounted(async () => {
  await nextTick();

  resizeCanvas();

  if (signaturePad.value) {
    signaturePad.value.addEventListener("endStroke", handleEndStroke);
  }

  resizeObserver = new ResizeObserver(scheduleResize);
  if (canvasRef.value) resizeObserver.observe(canvasRef.value);

  window.addEventListener("resize", scheduleResize);
  window.addEventListener("orientationchange", scheduleResize);
});

onBeforeUnmount(() => {
  if (resizeFrame !== null) cancelAnimationFrame(resizeFrame);
  if (resizeObserver) resizeObserver.disconnect();

  window.removeEventListener("resize", scheduleResize);
  window.removeEventListener("orientationchange", scheduleResize);

  if (signaturePad.value) {
    signaturePad.value.removeEventListener("endStroke", handleEndStroke);
    signaturePad.value.off();
  }

  signaturePad.value = null;
});

defineExpose({
  clear: clearSignature,
  exportPng,
  isEmpty,
});
</script>

<template>
  <div class="maintenance-signature-card">
    <strong>{{ title }}</strong>
    <canvas
      ref="canvasRef"
      class="maintenance-signature-placeholder"
      aria-label="Khung ký tên"
    ></canvas>
    <button type="button" class="maintenance-signature-clear" @click="clearSignature">
      Xóa ký lại
    </button>
  </div>
</template>

<style scoped>
.maintenance-signature-placeholder {
  width: 100%;
  height: 72px;
  display: block;
  touch-action: none;
  cursor: crosshair;
  box-sizing: border-box;
}

.maintenance-signature-clear {
  align-self: flex-start;
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--color-danger);
  font-size: 10px;
  cursor: pointer;
}
</style>
