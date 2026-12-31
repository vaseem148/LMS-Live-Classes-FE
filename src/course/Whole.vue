<script setup lang="ts">
// A wall chart from near. A tap makes it larger still.
import { onMounted, ref, useTemplateRef } from 'vue';
import Icon from '../ui/Icon.vue';
import { CHARTS } from './charts';

const { slug } = defineProps<{ slug: string }>();
const emit = defineEmits<{ close: [] }>();
const sheet = useTemplateRef<HTMLDialogElement>('sheet');
const near = ref(false);
onMounted(() => sheet.value?.showModal());

function zoom(e: MouseEvent): void {
  const box = (e.currentTarget as Element).getBoundingClientRect();
  const [x, y] = [(e.clientX - box.left) / box.width, (e.clientY - box.top) / box.height];
  near.value = !near.value;
  requestAnimationFrame(() => {
    const room = sheet.value!;
    room.scrollTo(x * room.scrollWidth - room.clientWidth / 2, y * room.scrollHeight - room.clientHeight / 2);
  });
}
</script>

<template>
  <Teleport to="body">
    <dialog
      ref="sheet"
      class="dark"
      :aria-label="CHARTS[slug]?.title"
      @cancel.prevent="emit('close')"
      @mousedown.self="emit('close')"
    >
      <img :src="`/charts/${slug}.webp`" :alt="CHARTS[slug]?.all" :class="{ near }" width="1440" height="1920" @click="zoom" />
      <button type="button" aria-label="Close" @click="emit('close')"><Icon name="close" /></button>
    </dialog>
  </Teleport>
</template>

<style scoped>
dialog {
  overflow: auto;
  max-width: 100vw;
  max-height: 100dvh;
  padding: 0;
  border: 0;
  background: none;
}
dialog::backdrop {
  background: rgb(12 40 38 / 0.82);
}
img {
  width: auto;
  height: min(100dvh, calc(100vw * 4 / 3));
  cursor: zoom-in;
}
.near {
  width: 1440px;
  max-width: none;
  height: auto;
  cursor: zoom-out;
}
button {
  position: fixed;
  top: 14px;
  right: 14px;
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  border-radius: 6px;
  background: #fff;
  color: var(--line);
}
</style>
