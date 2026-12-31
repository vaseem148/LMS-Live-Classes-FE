<script setup lang="ts">
// Rows that are put into another order: with a finger, with the mouse, or with the two buttons.
import { ref, useTemplateRef } from 'vue';
import Icon from '../ui/Icon.vue';

const {
  items,
  order,
  left = [],
  shut = false,
  good = [],
} = defineProps<{
  items: string[];
  /** Which item stands in each row. */
  order: number[];
  /** What stays where it is, next to the rows. */
  left?: string[];
  shut?: boolean;
  /** Which rows were right, as soon as that is known. */
  good?: boolean[];
}>();
const emit = defineEmits<{ order: [order: number[]] }>();
const list = useTemplateRef<HTMLOListElement>('list');
const held = ref<number | null>(null);

function move(from: number, to: number): void {
  if (to < 0 || to >= order.length || from === to) return;
  const next = [...order];
  // Next to a fixed side two rows change places. In a list the others make room.
  if (left.length) [next[from], next[to]] = [next[to]!, next[from]!];
  else next.splice(to, 0, ...next.splice(from, 1));
  emit('order', next);
}
function grab(e: PointerEvent, item: number): void {
  if (shut || e.button !== 0) return;
  (e.currentTarget as Element).setPointerCapture(e.pointerId);
  held.value = item;
}
function drag(e: PointerEvent): void {
  if (held.value === null) return;
  const rows = [...list.value!.children].map((row) => row.getBoundingClientRect());
  const over = rows.findIndex((row) => e.clientY >= row.top && e.clientY < row.bottom);
  const to = over >= 0 ? over : e.clientY < rows[0]!.top ? 0 : rows.length - 1;
  move(order.indexOf(held.value), to);
}
</script>

<template>
  <div class="both" :class="{ pairs: left.length }">
    <ul v-if="left.length">
      <li v-for="one in left" :key="one">{{ one }}</li>
    </ul>
    <TransitionGroup ref="list" tag="ol" name="row">
      <li
        v-for="(item, i) in order"
        :key="item"
        :class="{ held: held === item, shut, right: good[i] === true, wrong: good[i] === false }"
      >
        <span
          class="grip"
          @pointerdown="grab($event, item)"
          @pointermove="drag"
          @pointerup="held = null"
          @pointercancel="held = null"
        >
          <b v-if="!left.length" class="numbers">{{ i + 1 }}</b>
          <span>{{ items[item] }}</span>
        </span>
        <Icon v-if="good.length" :name="good[i] ? 'check' : 'close'" :size="18" />
        <template v-if="!shut">
          <button type="button" :disabled="i === 0" :aria-label="`Up: ${items[item]}`" @click="move(i, i - 1)">
            <Icon name="up" :size="18" />
          </button>
          <button type="button" :disabled="i === order.length - 1" :aria-label="`Down: ${items[item]}`" @click="move(i, i + 1)">
            <Icon name="down" :size="18" />
          </button>
        </template>
      </li>
    </TransitionGroup>
  </div>
</template>

<style scoped>
.both {
  display: grid;
}
.pairs {
  grid-template-columns: minmax(0, 1fr) minmax(0, 1.2fr);
  gap: 12px;
}
ol,
ul {
  display: grid;
  grid-auto-rows: 1fr;
  gap: 8px;
}
li {
  display: flex;
  align-items: center;
  min-height: 50px;
  border: 1.5px solid var(--edge);
  border-radius: 6px;
  background: var(--paper);
  line-height: 1.3;
}
ul li {
  justify-content: flex-end;
  padding: 6px 4px 6px 0;
  border-color: transparent;
  background: none;
  font-weight: 600;
  text-align: right;
}
.grip {
  display: flex;
  flex: 1;
  align-items: center;
  gap: 11px;
  min-height: 47px;
  padding: 6px 4px 6px 8px;
  cursor: grab;
  touch-action: none;
  user-select: none;
}
.shut .grip {
  cursor: default;
  touch-action: auto;
}
.pairs .grip {
  padding-left: 13px;
}
b {
  display: grid;
  flex: none;
  place-items: center;
  width: 30px;
  height: 30px;
  border-radius: 4px;
  background: var(--wall);
}
.held {
  position: relative;
  z-index: 1;
  border-color: var(--low);
  box-shadow: 0 5px 14px rgb(15 59 56 / 0.25);
}
.held .grip {
  cursor: grabbing;
}
button {
  display: grid;
  place-items: center;
  width: 38px;
  height: 46px;
  color: var(--low);
}
button:last-child {
  margin-right: 2px;
}
button:disabled {
  opacity: 0.25;
}
button:not(:disabled):hover {
  background: var(--wall);
}
li > svg {
  margin-right: 12px;
}
.right {
  border-color: var(--right);
  background: var(--right-pale);
}
.right > svg {
  color: var(--right);
}
.wrong {
  border-color: var(--wrong);
  background: var(--wrong-pale);
}
.wrong > svg {
  color: var(--wrong);
}
.row-move {
  transition: transform 0.16s ease-out;
}
@media (max-width: 559px) {
  .pairs {
    gap: 8px;
  }
  .pairs button {
    width: 30px;
  }
}
</style>
