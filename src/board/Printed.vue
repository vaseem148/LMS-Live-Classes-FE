<script setup lang="ts">
// A board on white paper. The numbers are the same as beside the sentences that were said meanwhile.
import { SPOT, type Kept } from '../class/kept';
import { HIGH, WIDE, type Chart } from './ink';

const {
  board,
  label,
  lit = 0,
  picture = () => undefined,
} = defineProps<{
  board: Kept;
  label: string;
  /** The number that somebody points at. */
  lit?: number;
  /** Where to find a picture that the teacher has hung up. The wall charts are known. */
  picture?: (slug: string, at: number) => string | undefined;
}>();
defineEmits<{ point: [n: number]; pick: [n: number] }>();

const source = (chart: Chart) => (chart.slug.startsWith('#') ? picture(chart.slug, board.at) : `/charts/${chart.slug}.webp`);
const part = (value: number, of: number) => `${(value / of) * 100}%`;
</script>

<template>
  <div class="printed" role="img" :aria-label="label">
    <img
      v-for="chart in board.charts"
      :key="chart.slug"
      :src="source(chart)"
      alt=""
      :class="{ chart: !chart.slug.startsWith('#') }"
      :style="{ left: part(chart.x, WIDE), top: part(chart.y, HIGH), width: part(chart.w, WIDE) }"
    />
    <svg :viewBox="`0 0 ${WIDE} ${HIGH}`" aria-hidden="true">
      <g fill="none" stroke-linecap="round" stroke-linejoin="round">
        <path v-for="(line, i) in board.ink" :key="i" :d="line.d" :stroke="line.colour" :stroke-width="line.width" />
      </g>
      <g
        v-for="spot in board.spots"
        :key="spot.n"
        class="spot"
        :class="{ lit: lit === spot.n }"
        @pointerenter="$emit('point', spot.n)"
        @pointerleave="$emit('point', 0)"
        @click="$emit('pick', spot.n)"
      >
        <rect :x="spot.x - SPOT / 2" :y="spot.y - SPOT / 2" :width="SPOT" :height="SPOT" rx="60" />
        <text :x="spot.x" :y="spot.y + 104">{{ spot.n }}</text>
      </g>
    </svg>
  </div>
</template>

<style scoped>
.printed {
  position: relative;
  aspect-ratio: 16 / 9;
  background: #fff;
}
svg {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
}
img {
  position: absolute;
}
/* Nobody wants to print a black chart. Turned round, its colours are the same, and the ground is white. */
.chart {
  filter: invert(1) hue-rotate(180deg);
}
.spot {
  cursor: pointer;
}
.spot rect {
  fill: var(--low);
  transition: fill 0.12s;
}
.spot.lit rect {
  fill: var(--ink);
}
text {
  fill: #fff;
  font: 700 300px var(--text);
  text-anchor: middle;
}
</style>
