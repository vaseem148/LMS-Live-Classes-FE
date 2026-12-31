<script setup lang="ts">
import { ICONS, type IconName } from './icons';

const { name, size = 20 } = defineProps<{ name: IconName; size?: number }>();
</script>

<template>
  <svg class="icon" :width="size" :height="size" viewBox="0 0 24 24" fill="none" stroke="currentColor" aria-hidden="true">
    <path :d="ICONS[name]" stroke-width="1.850" stroke-linecap="round" stroke-linejoin="round" />
  </svg>
</template>

<style scoped>
.icon {
  flex: none;
}
</style>
