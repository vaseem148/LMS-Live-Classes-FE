<script setup lang="ts">
// A rosette like the ones on old banknotes. It is drawn from the signature, so every certificate has its own, and the one on
// the screen has to look like the one on the paper.
import { computed } from 'vue';

const { signature, broken = false, fine = true } = defineProps<{ signature: Uint8Array; broken?: boolean; fine?: boolean }>();
const INKS = ['#1f5a55', '#96463a', '#b27a1c', '#2f6f93'];

const lines = computed(() => {
  let place = 0;
  const next = (most: number) => signature[place++ % signature.length]! % most;
  const part = () => next(256) / 255;
  const paths: { d: string; ink: string }[] = [];
  const shift = next(4);
  const layers = fine ? 6 : 4;
  let inner = 6 + part() * 8;
  for (let layer = 0; layer < layers; layer++) {
    const room = 96 - inner;
    const outer = layer === layers - 1 ? 97 : inner + room * (0.28 + part() * 0.26);
    const petals = 5 + next(6) + layer * (2 + next(3));
    const second = petals * (2 + next(2));
    const [soft, lean, turns] = [0.12 + part() * 0.3, part() * 6.283, next(3) + 1];
    const count = fine ? 9 : 5;
    for (let i = 0; i < count; i++) {
      const phase = (i / count) * 6.283;
      let d = '';
      const steps = Math.max(fine ? 220 : 130, petals * 14);
      for (let step = 0; step <= steps; step++) {
        const angle = (step / steps) * 6.2832;
        const wave =
          0.5 + 0.5 * (Math.sin(angle * petals + phase) * (1 - soft) + Math.sin(angle * second - phase * turns + lean) * soft);
        const r = inner + (outer - inner) * wave;
        // Somebody has changed a letter, and nothing fits any more.
        const off = broken ? Math.sin(angle * 3 + i * 1.7 + layer) * 9 + Math.sin(angle * 11 + i * 5) * 5 : 0;
        d += `${step ? 'L' : 'M'}${((r + off) * Math.cos(angle)).toFixed(1)} ${((r + off) * Math.sin(angle)).toFixed(1)}`;
      }
      paths.push({ d, ink: INKS[(shift + layer) % INKS.length]! });
    }
    inner = inner + (outer - inner) * (0.55 + part() * 0.35);
  }
  return paths;
});
</script>

<template>
  <svg class="rosette" viewBox="-100 -100 200 200" aria-hidden="true" :class="{ broken }">
    <path v-for="(line, i) in lines" :key="i" :d="line.d" :stroke="line.ink" fill="none" :stroke-width="fine ? 0.42 : 0.7" />
  </svg>
</template>

<style scoped>
.rosette {
  width: 100%;
}
.broken {
  opacity: 0.55;
}
</style>
