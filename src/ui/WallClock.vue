<script setup lang="ts">
// The clock in the corridor. The yellow part of it is what somebody still has to catch up.
import { computed } from 'vue';

const { at, until = 0 } = defineProps<{
  /** Seconds since 1970. */
  at: number;
  until?: number;
}>();
const day = computed(() => {
  const time = new Date(at * 1000);
  return time.getHours() * 3600 + time.getMinutes() * 60 + time.getSeconds();
});
/** This hand has a spring, and must not turn back at the full minute. So its angle goes on growing. */
const second = computed(() => Math.floor(at) * 6);
const minute = computed(() => (day.value / 3600) * 360);
const hour = computed(() => (day.value / 43200) * 360);
const slice = computed(() => {
  const left = Math.min(59.9, until - Math.floor(at));
  if (left <= 0) return '';
  const point = (seconds: number) =>
    `${(Math.sin((seconds * Math.PI) / 30) * 78).toFixed(2)} ${(-Math.cos((seconds * Math.PI) / 30) * 78).toFixed(2)}`;
  const from = Math.floor(at) % 60;
  return `M0 0L${point(from)}A78 78 0 ${left > 30 ? 1 : 0} 1 ${point(from + left)}Z`;
});
const text = computed(() => new Date(at * 1000).toLocaleTimeString('en-GB'));
</script>

<template>
  <svg class="clock" viewBox="-100 -100 200 200" role="img" :aria-label="`It is ${text}`">
    <circle r="97" fill="var(--line)" />
    <circle r="89" fill="#fff" />
    <path v-if="slice" :d="slice" fill="var(--mark)" />
    <g stroke="var(--ink)">
      <path
        v-for="n in 60"
        :key="n"
        :d="n % 5 ? 'M0-84V-79' : n % 15 ? 'M0-84V-69' : 'M0-84V-62'"
        :stroke-width="n % 5 ? 1.6 : 5"
        :transform="`rotate(${n * 6})`"
      />
      <path d="M0 14V-44" stroke-width="8.500" :transform="`rotate(${hour})`" />
      <path d="M0 17V-70" stroke-width="5.500" :transform="`rotate(${minute})`" />
    </g>
    <g class="second" :style="{ transform: `rotate(${second}deg)` }">
      <path d="M0 24V-76" stroke="var(--on)" stroke-width="2.200" />
      <circle r="5" fill="var(--on)" />
    </g>
  </svg>
</template>

<style scoped>
.clock {
  filter: drop-shadow(0 4px 5px rgb(15 59 56 / 0.3));
}
.second {
  transition: transform 0.16s cubic-bezier(0.4, 2.3, 0.6, 1);
}
</style>
