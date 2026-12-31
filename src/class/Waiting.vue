<script setup lang="ts">
// The board before the class begins. Whoever comes in early sees it being written.
import { computed, watch } from 'vue';
import BoardView from '../board/BoardView.vue';
import { atTime } from '../lib/say';
import type { ClassCard } from '../lib/types';
import { notice, type Notice } from './notice';

const { card } = defineProps<{ card: ClassCard }>();
/** The page asks for the class again and again, but nobody writes the same thing twice. */
const words = computed(() =>
  JSON.stringify({ title: card.title, when: atTime(card.starts), teacher: card.teacher, slug: card.slug } satisfies Notice),
);
const board = computed(() => notice(JSON.parse(words.value) as Notice));
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
let began: number | null = null;
watch(words, () => (began = null));
function now(): number {
  began ??= performance.now();
  // A second later the chalk is put away.
  const end = board.value.long + 1000;
  return calm ? end : Math.min(end, performance.now() - began);
}
</script>

<template>
  <BoardView :lesson="board.lesson" :now="now" still :label="`On the board: ${card.title}, ${atTime(card.starts)}`" />
</template>
