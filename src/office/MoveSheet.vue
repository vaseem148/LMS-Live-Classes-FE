<script setup lang="ts">
// Asked when a class has been pulled to a time at which somebody would be missing.
import { computed } from 'vue';
import { clash, day, hour, when } from '../lib/say';
import type { ClassCard } from '../lib/types';
import Icon from '../ui/Icon.vue';
import Sheet from '../ui/Sheet.vue';
import type { Free } from './plan';

const { card, starts, said } = defineProps<{ card: ClassCard; starts: number; said: Free }>();
const emit = defineEmits<{ close: []; move: [starts: number] }>();
/** Learners can hear a class later. A teacher cannot stand in two rooms. */
const never = computed(() => said.against.some((one) => one.what === 'teacher'));
</script>

<template>
  <Sheet :title="`${when(starts)}?`" @close="emit('close')">
    <p>“{{ card.title }}” would then be at the same time as something else:</p>
    <ul>
      <li v-for="one in said.against" :key="one.class + one.what"><Icon name="info" :size="18" />{{ clash(one) }}</li>
    </ul>
    <template v-if="said.free.length">
      <p class="soft">Free for everybody:</p>
      <div class="free">
        <button v-for="at in said.free" :key="at" type="button" class="btn light tight numbers" @click="emit('move', at)">
          {{ day(at) }}, {{ hour(at) }}
        </button>
      </div>
    </template>
    <template #foot>
      <button type="button" class="btn light" autofocus @click="emit('close')">Leave it where it was</button>
      <button v-if="!never" type="button" class="btn" @click="emit('move', starts)">Move it anyway</button>
    </template>
  </Sheet>
</template>

<style scoped>
ul {
  display: grid;
  gap: 8px;
  margin: 12px 0 18px;
  padding: 11px 13px;
  border-radius: 5px;
  background: var(--mark-pale);
}
li {
  display: flex;
  gap: 8px;
  line-height: 1.4;
}
.free {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 6px;
}
</style>
