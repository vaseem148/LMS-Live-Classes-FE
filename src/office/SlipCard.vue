<script setup lang="ts">
import { computed } from 'vue';
import { sessions } from '../lib/session';
import type { Slip } from '../lib/types';
import Qr from '../ui/Qr.vue';
import Sign from '../ui/Sign.vue';

const { slip, site, at } = defineProps<{ slip: Slip; site: 'learn' | 'teach'; at: string }>();
const door = computed(() => `${at}/${site}/enter`);
/** The practice school of somebody else is behind the same door, and only its key tells them apart. */
const code = computed(() => {
  const { practice } = sessions.office!.school;
  return `${door.value}?${new URLSearchParams({ id: slip.login, ...(practice && { school: practice }) }).toString()}`;
});
</script>

<template>
  <li class="slip">
    <Sign :name="slip.sign" :size="42" />
    <div>
      <b>{{ slip.name }}</b>
      <span>{{ sessions.office?.school.name }}, {{ site === 'learn' ? 'learners' : 'teachers' }}</span>
    </div>
    <Qr :text="code" :label="`The door for ${slip.name}`" />
    <dl>
      <dt>ID</dt>
      <dd>{{ slip.login }}</dd>
      <dt>Password</dt>
      <dd>{{ slip.password }}</dd>
    </dl>
    <p>
      <b>{{ door.replace(/^https?:\/\//, '') }}</b><br />The first time, you choose a password of your own.
    </p>
  </li>
</template>

<style scoped>
.slip {
  display: grid;
  grid-template: auto 1fr auto / 42px minmax(0, 1fr) 84px;
  gap: 8px 12px;
  padding: 14px 14px 12px 16px;
  border: 1px dashed var(--edge);
  background: var(--paper);
}
.slip > div {
  display: grid;
  align-content: center;
  line-height: 1.25;
}
.slip > div b {
  font: 600 1.06rem/1.2 var(--display);
}
.slip > div span {
  color: var(--soft);
  font-size: 0.8125rem;
}
.slip > svg[role='img'] {
  grid-area: 1 / 3 / 3 / 4;
  align-self: start;
  margin: -2px;
}
dl {
  display: grid;
  grid-column: 1 / 3;
  grid-template-columns: auto minmax(0, 1fr);
  align-content: center;
  gap: 2px 14px;
  margin: 0;
}
dt {
  align-self: center;
  color: var(--soft);
  font-size: 0.8125rem;
}
dd {
  margin: 0;
  overflow-wrap: anywhere;
  font-size: 1.13rem;
  font-weight: 650;
  line-height: 1.3;
}
p {
  grid-column: 1 / -1;
  color: var(--soft);
  font-size: 0.75rem;
  line-height: 1.4;
}
p b {
  color: var(--ink);
}
</style>
