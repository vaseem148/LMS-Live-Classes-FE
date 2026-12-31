<script setup lang="ts">
import { computed } from 'vue';
import { encode } from 'uqr';

const { text, label } = defineProps<{ text: string; label: string }>();
const code = computed(() => encode(text, { ecc: 'M', border: 2 }));
const path = computed(() =>
  code.value.data.flatMap((row, y) => row.flatMap((dark, x) => (dark ? [`M${x} ${y}h1v1h-1z`] : []))).join(''),
);
</script>

<template>
  <svg :viewBox="`0 0 ${code.size} ${code.size}`" role="img" :aria-label="label" shape-rendering="crispEdges">
    <path fill="#fff" :d="`M0 0h${code.size}v${code.size}H0z`" />
    <path fill="#0f2a28" :d="path" />
  </svg>
</template>
