<script setup lang="ts">
import { onBeforeUnmount, onMounted, useTemplateRef } from 'vue';
import { open } from '../lib/notes';
import Icon from './Icon.vue';

const { title, side = false, wide = 520 } = defineProps<{ title: string; side?: boolean; wide?: number }>();
const emit = defineEmits<{ close: [] }>();
const sheet = useTemplateRef<HTMLDialogElement>('sheet');
onMounted(() => {
  sheet.value?.showModal();
  open.push(sheet.value!);
});
onBeforeUnmount(() => {
  open.splice(open.indexOf(sheet.value!), 1);
  // The keyboard goes back to where it was.
  sheet.value?.close();
});

function outside(e: MouseEvent): void {
  if (e.target === sheet.value) emit('close');
}
</script>

<template>
  <Teleport to="body">
    <dialog
      ref="sheet"
      :class="{ side }"
      :style="{ '--wide': `${wide}px` }"
      :aria-label="title"
      @cancel.prevent="emit('close')"
      @mousedown="outside"
    >
      <div class="in">
        <div class="head">
          <h2>{{ title }}</h2>
          <button type="button" aria-label="Close" @click="emit('close')"><Icon name="close" /></button>
        </div>
        <div class="body"><slot /></div>
        <div v-if="$slots.foot" class="foot"><slot name="foot" /></div>
      </div>
    </dialog>
  </Teleport>
</template>

<style scoped>
dialog {
  width: min(var(--wide), calc(100vw - 24px));
  max-width: none;
  max-height: calc(100dvh - 32px);
  padding: 0;
  border: 0;
  border-radius: 8px;
  background: var(--paper);
  color: var(--ink);
  box-shadow: 0 18px 60px rgb(10 40 38 / 0.35);
}
dialog::backdrop {
  background: rgb(15 59 56 / 0.45);
}
.side {
  width: min(var(--wide), 100vw);
  height: 100dvh;
  max-height: none;
  margin: 0 0 0 auto;
  border-radius: 0;
}
.in {
  display: grid;
  grid-template-rows: auto minmax(0, 1fr) auto;
  max-height: inherit;
}
.side .in {
  height: 100%;
}
.head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 14px 12px 14px 22px;
  border-bottom: 1px solid var(--rule);
}
.head button {
  display: grid;
  place-items: center;
  width: 40px;
  height: 40px;
  border-radius: 6px;
}
.head button:hover {
  background: var(--wall);
}
.body {
  overflow-y: auto;
  padding: 20px 22px;
}
.foot {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 10px;
  padding: 14px 22px calc(14px + env(safe-area-inset-bottom));
  border-top: 1px solid var(--rule);
}
@media (prefers-reduced-motion: no-preference) {
  dialog[open] {
    animation: come 0.16s ease-out;
  }
  .side[open] {
    animation-name: slide;
  }
}
@keyframes come {
  from {
    opacity: 0;
    transform: translateY(10px);
  }
}
@keyframes slide {
  from {
    transform: translateX(60px);
    opacity: 0;
  }
}
@media (max-width: 599px) {
  .head {
    padding-left: 16px;
  }
  .body {
    padding: 16px;
  }
  .foot {
    padding-inline: 16px;
  }
}
</style>
