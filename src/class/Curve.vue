<script setup lang="ts">
// How many were listening at each moment of a class.
import { computed, ref } from 'vue';
import { clock, count } from '../lib/say';

const { curve, most, step = 10_000 } = defineProps<{ curve: number[]; most: number; step?: number }>();
const emit = defineEmits<{ seek: [at: number] }>();
const [WIDE, HIGH] = [600, 92];
const top = computed(() => Math.max(1, most, ...curve));
const x = (i: number) => (i / Math.max(1, curve.length - 1)) * WIDE;
const y = (n: number) => HIGH - (n / top.value) * (HIGH - 10);
const line = computed(() => curve.map((n, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(n).toFixed(1)}`).join(''));
const over = ref<number | null>(null);
function look(e: PointerEvent): void {
  const box = (e.currentTarget as Element).getBoundingClientRect();
  over.value = Math.max(0, Math.min(curve.length - 1, Math.round(((e.clientX - box.left) / box.width) * (curve.length - 1))));
}
</script>

<template>
  <figure>
    <div class="plot" @pointermove="look" @pointerleave="over = null" @click="over !== null && emit('seek', over * step)">
      <svg
        :viewBox="`0 0 ${WIDE} ${HIGH}`"
        preserveAspectRatio="none"
        role="img"
        :aria-label="`Between ${Math.min(...curve)} and ${Math.max(...curve)} learners were listening`"
      >
        <path class="area" :d="`${line}L${WIDE} ${HIGH}L0 ${HIGH}Z`" />
        <path class="line" :d="line" vector-effect="non-scaling-stroke" />
      </svg>
      <template v-if="over !== null">
        <i :style="{ left: `${(x(over) / WIDE) * 100}%` }" />
        <span class="numbers" :style="{ left: `clamp(70px, ${(x(over) / WIDE) * 100}%, calc(100% - 70px))` }"
          >{{ count(curve[over]!, 'learner') }} at {{ clock(over * step) }}</span
        >
      </template>
    </div>
    <figcaption class="soft small numbers">
      <span>0:00</span><span>Listening at each moment, {{ top }} at most</span><span>{{ clock((curve.length - 1) * step) }}</span>
    </figcaption>
  </figure>
</template>

<style scoped>
figure {
  margin: 0;
}
.plot {
  position: relative;
  border-bottom: 1.5px solid var(--edge);
  cursor: pointer;
}
svg {
  width: 100%;
  height: 92px;
}
.area {
  fill: var(--wall);
}
.line {
  fill: none;
  stroke: var(--low);
  stroke-width: 2;
  stroke-linejoin: round;
}
i {
  position: absolute;
  top: 0;
  bottom: 0;
  width: 1px;
  background: var(--ink);
}
.plot span {
  position: absolute;
  top: -6px;
  translate: -50% -100%;
  padding: 3px 9px;
  border-radius: 4px;
  background: var(--line);
  color: #fff;
  font-size: var(--small);
  white-space: nowrap;
}
figcaption {
  display: flex;
  justify-content: space-between;
  margin-top: 5px;
}
</style>
