<script setup lang="ts">
// First passwords on slips, to be cut out and handed over. On paper there is nothing else on the page.
import { ref } from 'vue';
import { get } from '../lib/api';
import type { Slip } from '../lib/types';
import SlipCard from './SlipCard.vue';

const { slips, site } = defineProps<{ slips: Slip[]; site: 'learn' | 'teach' }>();
/** On this computer the school is "localhost", and that would lead nobody else anywhere. */
const at = ref(location.origin);
void get<{ at: string | null }>('/api/address').then(
  (known) => (at.value = known.at ?? at.value),
  () => {},
);
</script>

<template>
  <ul class="slips">
    <SlipCard v-for="slip in slips" :key="slip.id" :slip="slip" :site="site" :at="at" />
  </ul>
  <Teleport to="body">
    <ul class="slips-on-paper" aria-hidden="true">
      <SlipCard v-for="slip in slips" :key="slip.id" :slip="slip" :site="site" :at="at" />
    </ul>
  </Teleport>
</template>

<style scoped>
.slips {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 330px), 1fr));
  gap: 12px;
}
</style>
<style>
.slips-on-paper {
  display: none;
}
@page slips {
  size: A4 portrait;
  margin: 10mm;
}
@media print {
  body:has(> .slips-on-paper) > :not(.slips-on-paper) {
    display: none !important;
  }
  body:has(> .slips-on-paper) {
    background: #fff;
  }
  /* Ten on a sheet of paper. The lines are for the scissors. */
  .slips-on-paper {
    display: grid;
    grid-template-columns: repeat(2, 94.5mm);
    grid-auto-rows: 55mm;
    page: slips;
  }
  .slips-on-paper .slip {
    margin: 0 -1px -1px 0;
    padding: 5mm;
    border-color: #777;
    break-inside: avoid;
  }
}
</style>
