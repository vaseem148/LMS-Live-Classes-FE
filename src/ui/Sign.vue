<script setup lang="ts">
import { SIGNS } from './signs';

const { name, size = 36 } = defineProps<{ name: string; size?: number }>();
</script>

<template>
  <svg class="sign" :width="size" :height="size" viewBox="0 0 40 40" aria-hidden="true">
    <rect x="0.750" y="0.750" width="38.500" height="38.500" rx="6" fill="#fff" stroke="#9db5ab" stroke-width="1.500" />
    <g transform="translate(4 4) scale(0.8)">
      <path
        v-for="([path, colour, line], i) in SIGNS[name] ?? SIGNS.star"
        :key="i"
        :d="path"
        :fill="line ? 'none' : colour"
        :stroke="line ? colour : 'none'"
        :stroke-width="line"
        fill-rule="evenodd"
        stroke-linecap="round"
        stroke-linejoin="round"
      />
    </g>
  </svg>
</template>

<style scoped>
.sign {
  flex: none;
}
</style>
