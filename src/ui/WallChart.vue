<script setup lang="ts">
// A wall chart between two wooden rods, hanging from a nail.
import { CHARTS } from '../course/charts';

const { slug, small = false } = defineProps<{ slug: string | null; small?: boolean }>();
</script>

<template>
  <span class="chart">
    <svg class="cord" viewBox="0 0 300 34" aria-hidden="true">
      <path d="M22 34 150 5l128 29" fill="none" stroke="#8b7551" stroke-width="2" />
      <path d="M146 1h8l-1.500 8h-5z" fill="#3b4746" />
    </svg>
    <i class="rod" />
    <img
      v-if="slug"
      :src="`/charts/${slug}${small ? '-s' : ''}.webp`"
      :alt="CHARTS[slug]?.all ?? ''"
      width="480"
      height="640"
      loading="lazy"
      decoding="async"
    />
    <i class="rod" />
  </span>
</template>

<style scoped>
.chart {
  position: relative;
  display: block;
  container-type: inline-size;
  padding: 0 3.6%;
  filter: drop-shadow(0 7px 6px rgb(15 59 56 / 0.3));
}
.cord {
  width: 100%;
  margin-bottom: -1px;
}
img {
  width: 100%;
  height: auto;
  aspect-ratio: 3 / 4;
  background: #17150f;
}
/* The paper is never quite flat. */
.chart::after {
  content: '';
  position: absolute;
  inset: 11cqi 3.6cqi 3cqi;
  background: linear-gradient(
    90deg,
    rgb(255 255 255 / 0.09),
    transparent 9% 47%,
    rgb(255 255 255 / 0.05) 58%,
    transparent 70%,
    rgb(0 0 0 / 0.26)
  );
  pointer-events: none;
}
.rod {
  position: relative;
  display: block;
  height: clamp(6px, 3.5cqi, 13px);
  margin: 0 -3.6cqi;
  border-radius: 2px;
  background:
    linear-gradient(90deg, var(--wood-dark) 1.6%, transparent 0 98.4%, var(--wood-dark) 0),
    linear-gradient(#d8b483, #b98f5f 45%, #7d5d3b);
}
</style>
