<script setup lang="ts">
// The ledge of the teacher's board, with everything that lies on it.
import { COLOURS } from '../board/ink';
import { CHALKS } from '../board/stage';

defineProps<{ colour: number; sponge: boolean; off: boolean }>();
const emit = defineEmits<{ colour: [n: number]; sponge: [] }>();
</script>

<template>
  <div class="tray dark" role="group" aria-label="Chalk">
    <button
      v-for="(name, i) in COLOURS"
      :key="name"
      type="button"
      :disabled="off"
      :aria-label="`${name} chalk`"
      :aria-pressed="!sponge && colour === i"
      :title="`${name[0]!.toUpperCase()}${name.slice(1)} chalk (${i + 1})`"
      :style="{ '--chalk': CHALKS[i] }"
      @click="emit('colour', i)"
    >
      <i class="piece" />
    </button>
    <button type="button" :disabled="off" aria-label="sponge" :aria-pressed="sponge" title="Sponge (S)" @click="emit('sponge')">
      <i class="sponge" />
    </button>
  </div>
</template>

<style scoped>
.tray {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 4px clamp(4px, 1.6vw, 18px);
  padding: 2px 10px 5px;
}
button {
  position: relative;
  display: grid;
  place-items: center;
  width: 70px;
  height: 40px;
}
.piece {
  width: 58px;
  height: 15px;
  border-radius: 4px 8px 8px 4px;
  background:
    linear-gradient(90deg, rgb(0 0 0 / 0.14) 0 5px, transparent 5px),
    linear-gradient(rgb(255 255 255 / 0.5) 0 4px, transparent 4px 10px, rgb(0 0 0 / 0.18)) var(--chalk);
  box-shadow: 0 4px 4px rgb(60 35 10 / 0.5);
  transition:
    translate 0.12s,
    box-shadow 0.12s;
}
.sponge {
  width: 58px;
  height: 25px;
  border-radius: 4px;
  background: linear-gradient(#e6be62 0 15px, #b98d35 15px);
  box-shadow: 0 4px 4px rgb(60 35 10 / 0.5);
  transition:
    translate 0.12s,
    box-shadow 0.12s;
}
button:hover:not(:disabled) i {
  translate: 0 -2px;
}
button[aria-pressed='true'] i {
  translate: 0 -5px;
  box-shadow:
    0 0 0 2.5px #fff,
    0 0 0 4.5px var(--line),
    0 11px 7px rgb(60 35 10 / 0.45);
}
button:disabled {
  opacity: 0.55;
}
@media (max-width: 699px) {
  button {
    width: 52px;
  }
  .piece,
  .sponge {
    width: 42px;
  }
}
</style>
