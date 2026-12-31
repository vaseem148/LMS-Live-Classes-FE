<script setup lang="ts">
// What lies on the ledge below the board: sound, words, speed, and the other boards.
import { computed, ref } from 'vue';
import { clock } from '../lib/say';
import Icon from '../ui/Icon.vue';
import type { Attended } from './attend';

const { room } = defineProps<{ room: Attended; captions: boolean; page: number | null; boards: number }>();
const emit = defineEmits<{ captions: [on: boolean]; page: [n: number | null] }>();
const SPEEDS = [1, 1.25, 1.5, 2];
const speed = ref(1);
const brisk = ref(false);
const tape = computed(() => room.mode.value === 'tape');
const player = computed(() => room.lesson.value.player);

function faster(): void {
  speed.value = SPEEDS[(SPEEDS.indexOf(speed.value) + 1) % SPEEDS.length]!;
  player.value.speed = speed.value;
}
function skip(): void {
  brisk.value = !brisk.value;
  player.value.brisk = brisk.value;
}
</script>

<template>
  <div class="controls">
    <button v-if="tape" type="button" class="btn play" :aria-label="room.playing.value ? 'Pause' : 'Play'" @click="room.play">
      <Icon :name="room.playing.value ? 'pause' : 'play'" :size="22" />
    </button>
    <button
      type="button"
      class="btn light"
      :class="{ call: !room.sound.on && !tape }"
      :aria-pressed="room.sound.on"
      @click="room.hear(!room.sound.on)"
    >
      <Icon :name="room.sound.on ? 'sound' : 'silent'" />{{ room.sound.on ? 'Sound' : tape ? 'No sound' : 'Turn on the sound' }}
    </button>
    <p class="time numbers">
      <b>{{ clock(room.clock.now) }}</b><span v-if="tape"> / {{ clock(room.clock.long) }}</span>
    </p>
    <span class="far" />
    <div v-if="boards > 1" class="boards" role="group" aria-label="Boards">
      <button
        v-for="n in boards"
        :key="n"
        type="button"
        :class="{ here: page === n - 1 }"
        :aria-pressed="page === n - 1"
        @click="emit('page', page === n - 1 ? null : n - 1)"
      >
        {{ n }}
      </button>
      <button v-if="page !== null" type="button" class="front" @click="emit('page', null)">Back to the one in front</button>
    </div>
    <button
      v-if="room.worded.value"
      type="button"
      class="btn light words"
      :aria-label="captions ? 'Hide words' : 'Show words'"
      :aria-pressed="captions"
      @click="emit('captions', !captions)"
    >
      <Icon name="words" /><span>{{ captions ? 'Hide words' : 'Show words' }}</span>
    </button>
    <template v-if="tape">
      <button type="button" class="btn light numbers" :aria-label="`Speed: ${speed}`" @click="faster">
        <Icon name="speed" />{{ speed }} ×
      </button>
      <button type="button" class="btn light" :class="{ set: brisk }" :aria-pressed="brisk" @click="skip">
        <Icon v-if="brisk" name="check" :size="17" />Skip pauses
      </button>
    </template>
  </div>
</template>

<style scoped>
.controls {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}
.play {
  width: 54px;
  padding: 0;
}
.call {
  border-color: var(--low);
  background: var(--mark);
}
.call:hover {
  background: #eac23a !important;
}
.set {
  border-color: var(--low);
  box-shadow: inset 0 0 0 1px var(--low);
}
.time {
  margin-left: 6px;
  font-size: 1.0625rem;
}
.time span {
  color: var(--soft);
}
.far {
  flex: 1;
}
.boards {
  display: flex;
  align-items: center;
  gap: 5px;
}
.boards button {
  min-width: 40px;
  height: 30px;
  border: 2px solid var(--wood);
  border-radius: 3px;
  background: var(--slate);
  color: #fff;
  font-weight: 600;
  text-align: center;
}
.boards .here {
  outline: 2.5px solid var(--low);
  outline-offset: 1px;
}
.boards .front {
  padding: 0 9px;
  border: 0;
  background: none;
  color: var(--low);
  font-size: var(--small);
  text-decoration: underline;
}
@media (max-width: 699px) {
  .far {
    display: none;
  }
  .boards ~ .words span {
    display: none;
  }
}
</style>
