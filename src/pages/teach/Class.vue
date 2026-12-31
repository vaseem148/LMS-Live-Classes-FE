<script setup lang="ts">
import { computed, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useClass } from '../../class/attend';
import Desk from '../../class/Desk.vue';
import Frame from '../../class/Frame.vue';
import Report from '../../class/Report.vue';
import Waiting from '../../class/Waiting.vue';
import Watch from '../../class/Watch.vue';
import { post, remove } from '../../lib/api';
import { attempt } from '../../lib/notes';
import { atTime, count } from '../../lib/say';
import Icon from '../../ui/Icon.vue';
import PlanSheet from '../../ui/PlanSheet.vue';

const id = Number(useRoute().params.id);
const router = useRouter();
const room = useClass('teach', id);
const { card, mode } = room;
const busy = ref(false);
const plans = ref(false);
const early = computed(() => (card.value ? card.value.starts - Date.now() / 1000 : 0));

async function begin(): Promise<void> {
  busy.value = true;
  await attempt(() => post(`/api/teach/classes/${id}/begin`));
  await room.load();
  busy.value = false;
}
async function drop(): Promise<void> {
  if ((await attempt(() => remove(`/api/teach/classes/${id}`), 'The class is cancelled.')) !== undefined)
    await router.push('/teach');
}
</script>

<template>
  <Desk v-if="mode === 'live' && card && !card.prepared" :room="room" />
  <Watch v-else-if="mode === 'live'" :room="room" />
  <Report v-else-if="mode === 'tape'" :id="id" :room="room" />
  <Frame v-else back="/teach" :title="card?.title ?? 'Class'" :sub="card?.in ?? ''">
    <Waiting v-if="mode === 'planned' && card" :card="card" />
    <section v-else-if="mode === 'gone'" class="sheet-paper wait alone">
      <h2>This class is not there</h2>
      <p>{{ room.error.value }}</p>
    </section>
    <template v-if="mode === 'planned' && card" #side>
      <section class="sheet-paper wait">
        <h2>It begins {{ atTime(card.starts) }}</h2>
        <p class="soft">{{ count(card.minutes, 'minute') }}. Your learners see this board until you open the class.</p>
        <p v-if="early > 900">It is not time yet. If you open the class now, it begins now.</p>
        <p v-else>Your chalk and your voice go out as soon as you open it.</p>
        <div class="ways">
          <button type="button" class="btn" :disabled="busy" @click="begin"><Icon name="chalk" />Open the class</button>
          <button type="button" class="btn light" @click="plans = true">Move it</button>
          <button type="button" class="btn bare" @click="drop">Cancel it</button>
        </div>
      </section>
    </template>
    <PlanSheet v-if="plans && card" :card="card" @close="plans = false" @done="((plans = false), room.load())" />
  </Frame>
</template>

<style scoped>
.wait {
  display: grid;
  gap: 12px;
  padding: 20px;
}
.alone {
  max-width: 540px;
  margin: 10vh auto 0;
  padding: 26px;
}
.ways {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  margin-top: 6px;
}
</style>
