<script setup lang="ts">
// A strip of blackboard in its frame, with something written on it and something to do.
import { useTemplateRef } from 'vue';
import ChalkTitle from '../board/ChalkTitle.vue';
import { useMedia } from '../lib/load';

const { text, size = 50 } = defineProps<{ text: string; size?: number }>();
const small = useMedia('(max-width: 699px)');
const words = useTemplateRef<HTMLHeadingElement>('words');
</script>

<template>
  <section class="strip dark">
    <div class="slate"><ChalkTitle :text="text" :size="small ? 36 : size" :box="words" /></div>
    <div class="top"><slot name="top" /></div>
    <h2 ref="words">
      <span class="unseen">{{ text }}</span>
    </h2>
    <div class="low">
      <p><slot /></p>
      <slot name="act" />
    </div>
  </section>
</template>

<style scoped>
.strip {
  position: relative;
  display: grid;
  grid-template-rows: auto minmax(96px, 1fr) auto;
  min-height: 236px;
  border: solid var(--wood);
  border-width: 11px 11px 0;
  border-radius: 4px 4px 0 0;
  background: var(--slate);
  color: #fff;
  box-shadow:
    inset 0 0 0 1.5px rgb(0 0 0 / 0.5),
    0 7px 0 #a37e53,
    0 8px 0 var(--wood-dark),
    0 16px 18px rgb(15 59 56 / 0.24);
}
.slate {
  position: absolute;
  inset: 0;
}
.slate::after {
  content: '';
  position: absolute;
  inset: 0;
  box-shadow:
    inset 0 0 0 1.5px rgb(0 0 0 / 0.5),
    inset 0 5px 12px rgb(0 0 0 / 0.35);
}
.top,
.low {
  position: relative;
  padding: 14px 18px 0 26px;
}

.low {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px 20px;
  padding: 0 18px 17px 26px;
}
.low p {
  color: #d9e3df;
}
.strip :deep(.come) {
  min-height: 46px;
  padding-inline: 22px;
  border-color: var(--mark);
  background: var(--mark);
  color: var(--ink);
  font-size: 1.06rem;
}
.strip :deep(.come:hover) {
  border-color: #ffe27a;
  background: #ffe27a;
}
@media (max-width: 699px) {
  .strip {
    border-width: 7px 7px 0;
  }
  .top,
  .low p {
    padding-left: 0;
  }
  .top {
    padding-inline: 18px;
  }
  .low {
    padding-inline: 18px 14px;
  }
  .low :deep(.btn) {
    width: 100%;
  }
}
</style>
