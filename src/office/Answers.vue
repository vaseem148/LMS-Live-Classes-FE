<script setup lang="ts">
// How much was answered on each of the last three weeks' days: a sign of life, not a mark.
import { computed, ref } from 'vue';
import { count, DAY_LONG, day, shortDate } from '../lib/say';

const { days, now } = defineProps<{ days: [ago: number, count: number][]; now: number }>();
const LONG = 21;
const bars = computed(() => {
  const by = new Map(days);
  return Array.from({ length: LONG }, (_, i) => ({ at: now - (LONG - 1 - i) * DAY_LONG, many: by.get(LONG - 1 - i) ?? 0 }));
});
const most = computed(() => Math.max(...bars.value.map((one) => one.many)));
const all = computed(() => bars.value.reduce((sum, one) => sum + one.many, 0));
/** A round number that nothing reaches above. */
const top = computed(() => {
  const step = 10 ** Math.floor(Math.log10(Math.max(10, most.value)));
  return [1, 2, 3, 4, 5, 6, 8, 10].map((n) => n * step).find((n) => n >= most.value) ?? step * 10;
});
const over = ref<number | null>(null);

function step(e: KeyboardEvent): void {
  const way = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
  if (!way) return;
  e.preventDefault();
  over.value = Math.max(0, Math.min(LONG - 1, (over.value ?? LONG - 1) + way));
}
</script>

<template>
  <figure>
    <figcaption>
      <h2>Answers per day</h2>
      <p class="numbers" aria-live="polite">
        <template v-if="over !== null"
          >{{ day(bars[over]!.at, now) }}: <b>{{ count(bars[over]!.many, 'answer') }}</b></template
        >
        <template v-else>{{ count(all, 'answer') }} in three weeks</template>
      </p>
    </figcaption>
    <div
      class="plot numbers"
      tabindex="0"
      role="img"
      :aria-label="`Answers per day for three weeks, ${all} in all, at most ${most} on one day. The arrow keys go from day to day.`"
      @pointerleave="over = null"
      @blur="over = null"
      @keydown="step"
    >
      <span class="top">{{ top }}</span>
      <div v-for="(one, i) in bars" :key="i" :class="{ over: over === i }" @pointerenter="over = i">
        <i :style="{ height: `${(one.many / top) * 100}%` }" />
      </div>
    </div>
    <p class="axis numbers">
      <span v-for="i in [0, 7, 14, 20]" :key="i" :style="{ '--i': i }">{{
        i === 20 ? 'today' : shortDate(bars[i]!.at).replace(',', '')
      }}</span>
    </p>
  </figure>
</template>

<style scoped>
figure {
  margin: 0;
}
figcaption {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 2px 16px;
}
figcaption p {
  color: var(--soft);
}
figcaption b {
  color: var(--ink);
}
.plot {
  position: relative;
  display: grid;
  grid-template-columns: repeat(21, minmax(0, 1fr));
  height: 124px;
  margin-top: 14px;
  border-bottom: 1.5px solid var(--ink);
  background: linear-gradient(var(--rule) 1px, transparent 0) 0 0 / 100% 50% repeat-y;
}
.top {
  position: absolute;
  top: 2px;
  left: 0;
  color: var(--soft);
  font-size: 0.75rem;
  line-height: 1.2;
}
.plot div {
  display: flex;
  align-items: end;
  justify-content: center;
  height: 100%;
}
.plot i {
  width: min(100% - 4px, 16px);
  border-radius: 4px 4px 0 0;
  background: var(--low);
}
.plot .over {
  background: rgb(31 90 85 / 0.1);
}
.axis {
  position: relative;
  height: 20px;
  margin-top: 5px;
  color: var(--soft);
  font-size: 0.8125rem;
}
.axis span {
  position: absolute;
  left: calc((var(--i) + 0.5) / 21 * 100%);
  white-space: nowrap;
  translate: -50%;
}
.axis span:first-child {
  left: 0;
  translate: 0;
}
.axis span:last-child {
  right: 0;
  left: auto;
  translate: 0;
}
</style>
