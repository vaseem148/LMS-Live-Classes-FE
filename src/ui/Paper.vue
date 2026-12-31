<script setup lang="ts">
// A certificate as it comes out of the printer. The left third is the wall chart of the course.
import { computed } from 'vue';
import type { Paper } from '../lib/certificate';
import { count, date } from '../lib/say';
import Qr from './Qr.vue';
import Rosette from './Rosette.vue';

const {
  paper,
  signature,
  slug = null,
  link = '',
  broken = false,
} = defineProps<{
  paper: Paper;
  signature: Uint8Array;
  slug?: string | null;
  link?: string;
  broken?: boolean;
}>();
const hours = computed(() => {
  const { minutes } = paper;
  if (minutes < 1) return '';
  return minutes < 90 ? count(minutes, 'minute') : count(Math.round(minutes / 60), 'hour');
});
</script>

<template>
  <article class="paper" :class="{ broken }">
    <div class="picture" :style="slug ? { backgroundImage: `url(/charts/${slug}.webp)` } : {}" />
    <div class="words">
      <p class="school">{{ paper.school }}</p>
      <h2>Certificate</h2>
      <p class="name">
        <slot name="name">{{ paper.name }}</slot>
      </p>
      <p class="says">
        has finished the course <b>{{ paper.course }}</b>, with
        <slot name="score"
          ><b class="numbers">{{ paper.score }}</b></slot
        >
        of 100 points in the final test<template v-if="hours"> and {{ hours }} in class</template>.
      </p>
      <div class="low">
        <Rosette :signature="signature" :broken="broken" />
        <p>
          <span>{{ date(paper.day * 86400) }}</span>
          <span class="numbers">No. {{ paper.number }}</span>
        </p>
        <Qr v-if="link" :text="link" label="The address where this certificate can be checked" />
      </div>
    </div>
  </article>
</template>

<style scoped>
/* All of it is measured in parts of the width, so that it looks the same on a phone, on a screen and on A4. */
.paper {
  container-type: inline-size;
  display: grid;
  grid-template-columns: 31% minmax(0, 1fr);
  aspect-ratio: 297 / 210;
  background: #fff;
  color: var(--ink);
  print-color-adjust: exact;
  -webkit-print-color-adjust: exact;
}
.picture {
  background: #17150f center / cover;
}
.words {
  position: relative;
  display: grid;
  grid-template-rows: auto auto auto 1fr auto;
  align-content: start;
  padding: 5.6cqi 5.4cqi 4.6cqi 6cqi;
}
.school {
  color: var(--low);
  font: 600 1.9cqi/1.3 var(--display);
}
h2 {
  margin-top: 0.9cqi;
  font-size: 5.3cqi;
  font-weight: 640;
  line-height: 1.05;
}
.name {
  margin-top: 5.2cqi;
  padding-bottom: 1cqi;
  border-bottom: 0.16cqi solid var(--ink);
  font: 460 4cqi/1.2 var(--display);
  letter-spacing: -0.01em;
  overflow-wrap: anywhere;
}
.says {
  margin-top: 1.9cqi;
  font-size: 1.95cqi;
  line-height: 1.52;
  text-wrap: pretty;
}
.low {
  display: grid;
  grid-template-columns: 15.5cqi minmax(0, 1fr) 11.5cqi;
  align-items: end;
  gap: 2.4cqi;
}
.low p {
  display: grid;
  padding-bottom: 0.4cqi;
  font-size: 1.62cqi;
  line-height: 1.5;
}
.broken .low p {
  text-decoration: line-through;
}
</style>
