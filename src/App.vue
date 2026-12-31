<script setup lang="ts">
import { RouterView } from 'vue-router';
import { hush, noted, open } from './lib/notes';
import Icon from './ui/Icon.vue';
</script>

<template>
  <RouterView />
  <Teleport :to="open.at(-1) ?? 'body'">
    <Transition name="note">
      <p v-if="noted" :key="noted.text" class="note" :class="{ bad: noted.bad }" role="status">
        <Icon :name="noted.bad ? 'info' : 'check'" />
        <span>{{ noted.text }}</span>
        <button v-if="noted.act" type="button" class="act" @click="(noted.act.run(), hush())">{{ noted.act.text }}</button>
        <button type="button" class="away" aria-label="Close" @click="hush"><Icon name="close" :size="16" /></button>
      </p>
    </Transition>
  </Teleport>
</template>

<style scoped>
.note {
  position: fixed;
  z-index: 60;
  bottom: calc(20px + env(safe-area-inset-bottom));
  left: 50%;
  translate: -50% 0;
  display: flex;
  align-items: center;
  gap: 10px;
  width: max-content;
  max-width: min(560px, calc(100vw - 24px));
  padding: 10px 10px 10px 14px;
  border-radius: 6px;
  background: var(--line);
  color: #fff;
  box-shadow: 0 6px 24px rgb(15 59 56 / 0.3);
}
.note.bad {
  background: var(--wrong);
}
.act {
  padding: 4px 8px;
  border-radius: 4px;
  background: rgb(255 255 255 / 0.16);
  font-weight: 600;
  white-space: nowrap;
}
.away {
  display: grid;
  place-items: center;
  width: 32px;
  height: 32px;
  border-radius: 4px;
}
.away:hover,
.act:hover {
  background: rgb(255 255 255 / 0.24);
}
@media (max-width: 899px) {
  .note {
    bottom: calc(78px + env(safe-area-inset-bottom));
  }
}
.note-enter-active,
.note-leave-active {
  transition:
    opacity 0.18s,
    transform 0.18s;
}
.note-enter-from,
.note-leave-to {
  opacity: 0;
  transform: translateY(10px);
}
</style>
