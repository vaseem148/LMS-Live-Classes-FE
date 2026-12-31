<script setup lang="ts">
// Looks something up in a list. The key "/" brings somebody here from anywhere on the page.
import { onBeforeUnmount, onMounted, useTemplateRef } from 'vue';
import Icon from '../ui/Icon.vue';

const { label } = defineProps<{ label: string }>();
const text = defineModel<string>({ required: true });
const field = useTemplateRef<HTMLInputElement>('field');

function key(e: KeyboardEvent): void {
  if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey) return;
  if ((e.target as Element).closest('input, textarea, select, dialog')) return;
  e.preventDefault();
  field.value?.focus();
  field.value?.select();
}
onMounted(() => addEventListener('keydown', key));
onBeforeUnmount(() => removeEventListener('keydown', key));
</script>

<template>
  <label class="search">
    <Icon name="search" :size="19" />
    <span class="unseen">{{ label }}</span>
    <input
      ref="field"
      v-model="text"
      type="search"
      :placeholder="label"
      autocomplete="off"
      spellcheck="false"
      @keydown.esc="text = ''"
    />
    <kbd v-if="!text" aria-hidden="true">/</kbd>
  </label>
</template>

<style scoped>
.search {
  position: relative;
  display: block;
  min-width: 0;
}
input {
  padding-inline: 38px;
}
input::-webkit-search-cancel-button {
  cursor: pointer;
}
svg {
  position: absolute;
  top: 12px;
  left: 11px;
  color: var(--soft);
  pointer-events: none;
}
kbd {
  position: absolute;
  top: 10px;
  right: 10px;
  min-width: 22px;
  border: 1px solid var(--edge);
  border-radius: 4px;
  color: var(--soft);
  font: 500 0.8125rem/20px var(--text);
  text-align: center;
  pointer-events: none;
}
@media (hover: none) {
  kbd {
    display: none;
  }
}
</style>
