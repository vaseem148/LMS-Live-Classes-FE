<script setup lang="ts">
// Some lines of text. Enter goes to the next one, and a list that is pasted falls into its lines.
import { nextTick, useTemplateRef } from 'vue';
import Icon from '../ui/Icon.vue';

const lines = defineModel<string[]>({ required: true });
const {
  name,
  least = 2,
  most = 8,
  more = 'One more',
} = defineProps<{ name: string; least?: number; most?: number; more?: string }>();
const emit = defineEmits<{ drop: [i: number] }>();
const rows = useTemplateRef<HTMLOListElement>('rows');

async function go(to: number): Promise<void> {
  if (to >= lines.value.length && lines.value.length < most) lines.value = [...lines.value, ''];
  await nextTick();
  rows.value?.querySelectorAll<HTMLInputElement>('input[type="text"]')[to]?.focus();
}
function change(i: number, text: string): void {
  lines.value = lines.value.map((line, j) => (j === i ? text : line));
}
function drop(i: number): void {
  lines.value = lines.value.filter((_, j) => j !== i);
  emit('drop', i);
}
function paste(e: ClipboardEvent, i: number): void {
  const pasted = (e.clipboardData?.getData('text') ?? '')
    .split(/\r?\n/)
    .map((line) => line.replace(/^\s*(?:[-*•]|\d+[.)])\s+/, '').trim())
    .filter(Boolean);
  if (pasted.length < 2) return;
  e.preventDefault();
  const all = [...lines.value];
  all.splice(i, pasted.length, ...pasted);
  lines.value = all.slice(0, most);
  void go(Math.min(i + pasted.length, lines.value.length) - 1);
}
</script>

<template>
  <ol ref="rows">
    <li v-for="(line, i) in lines" :key="i">
      <slot :i="i"
        ><b class="numbers">{{ i + 1 }}</b></slot
      >
      <input
        type="text"
        :value="line"
        maxlength="200"
        :aria-label="`${name} ${i + 1}`"
        @input="change(i, ($event.target as HTMLInputElement).value)"
        @keydown.enter.prevent="go(i + 1)"
        @paste="paste($event, i)"
      />
      <button v-if="lines.length > least" type="button" :aria-label="`Remove ${name.toLowerCase()} ${i + 1}`" @click="drop(i)">
        <Icon name="close" :size="17" />
      </button>
    </li>
  </ol>
  <button v-if="lines.length < most" type="button" class="btn bare tight" @click="go(lines.length)">
    <Icon name="plus" :size="17" />{{ more }}
  </button>
</template>

<style scoped>
ol {
  display: grid;
  gap: 7px;
}
li {
  display: grid;
  grid-template-columns: 30px minmax(0, 1fr) 34px;
  align-items: center;
  gap: 6px;
}
b {
  color: var(--soft);
  font-weight: 600;
  text-align: center;
}
li button {
  display: grid;
  place-items: center;
  height: 38px;
  border-radius: 5px;
  color: var(--soft);
}
li button:hover {
  background: var(--wall);
  color: var(--wrong);
}
.btn {
  justify-self: start;
  margin: 4px 0 0 26px;
}
</style>
