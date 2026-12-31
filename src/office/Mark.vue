<script setup lang="ts">
// The name of a course with its colour.
import { colour, short } from './courses';

const { slug, title, long = false } = defineProps<{ slug: string | null; title: string; long?: boolean }>();
</script>

<template>
  <span class="mark" :title="long ? undefined : title"
    ><i :style="{ background: colour(slug) }" />{{ long || !slug ? title : short(slug) }}</span
  >
</template>

<style scoped>
.mark {
  display: inline-flex;
  align-items: baseline;
  gap: 6px;
}
i {
  flex: none;
  width: 9px;
  height: 9px;
  border-radius: 2px;
}
</style>
