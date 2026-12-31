<script setup lang="ts">
// A lesson while it is written. What is typed is saved by itself, and next to it stands what learners will read.
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref, useTemplateRef, watch } from 'vue';
import { put, why } from '../lib/api';
import { hour, minutes } from '../lib/say';
import Icon from '../ui/Icon.vue';
import { CHARTS } from './charts';
import LessonText from './LessonText.vue';
import { reading } from './markup';

const { id, slug, title, body } = defineProps<{ id: number; slug: string; title: string; body: string }>();
const emit = defineEmits<{ saved: [title: string, body: string] }>();
const words = reactive({ title, body });
const area = useTemplateRef<HTMLTextAreaElement>('area');
const [side, figures] = [ref<'write' | 'read'>('write'), ref(false)];

// ---- saving -------------------------------------------------------------------------------------------------------------------------------

let kept = JSON.stringify(words);
let timer: ReturnType<typeof setTimeout> | undefined;
const [saved, problem, open] = [ref(0), ref(''), ref(false)];
watch(words, () => {
  open.value = JSON.stringify(words) !== kept;
  later(900);
});
function later(ms: number): void {
  clearTimeout(timer);
  timer = setTimeout(save, ms);
}
async function save(): Promise<void> {
  clearTimeout(timer);
  const now = JSON.stringify(words);
  if (now === kept) return;
  const { title, body } = words;
  if (!title.trim()) {
    problem.value = 'A lesson needs a title.';
    return;
  }
  try {
    await put(`/api/teach/lessons/${id}`, { title, body });
    [kept, problem.value, saved.value] = [now, '', Date.now() / 1000];
    open.value = JSON.stringify(words) !== kept;
    emit('saved', title.trim(), body);
  } catch (error) {
    problem.value = why(error);
    later(5000);
  }
}
const state = computed(
  () =>
    problem.value ||
    (open.value ? 'Is being saved' : saved.value ? `Saved at ${hour(saved.value)}` : 'Everything you write is saved by itself'),
);
const stay = (e: BeforeUnloadEvent) => open.value && e.preventDefault();
onMounted(() => addEventListener('beforeunload', stay));
onBeforeUnmount(() => {
  removeEventListener('beforeunload', stay);
  void save();
  clearTimeout(timer);
});

// ---- the marks in the text ----------------------------------------------------------------------------------------------------------------

/** Puts text where the selection is. Only this old command leaves it to Ctrl+Z to take it back. */
function write(from: number, to: number, text: string, select?: [from: number, to: number]): void {
  const box = area.value!;
  box.focus();
  box.setSelectionRange(from, to);
  if (!document.execCommand('insertText', false, text)) {
    box.setRangeText(text, from, to, 'end');
    words.body = box.value;
  }
  if (select) box.setSelectionRange(...select);
}
/** Puts a mark in front of every line of the selection, or takes it away again. */
function line(mark: string): void {
  const { value, selectionStart, selectionEnd } = area.value!;
  const from = value.lastIndexOf('\n', selectionStart - 1) + 1;
  const end = value.indexOf('\n', selectionEnd);
  const to = end < 0 ? value.length : end;
  const lines = value.slice(from, to).split('\n');
  const on = lines.every((one) => one.startsWith(`${mark} `));
  write(from, to, lines.map((one) => (on ? one.slice(2) : `${mark} ${one.replace(/^[#=-]\s+/, '')}`)).join('\n'));
}
function strong(): void {
  const { value, selectionStart: from, selectionEnd: to } = area.value!;
  const [text, around] = [value.slice(from, to), value[from - 1] === '*' && value[to] === '*'];
  if (around) write(from - 1, to + 1, text, [from - 1, to - 1]);
  else write(from, to, `*${text}*`, [from + 1, to + 1]);
}
async function figure(n: number, text: string): Promise<void> {
  figures.value = false;
  await nextTick();
  const { value, selectionEnd } = area.value!;
  const end = value.indexOf('\n', selectionEnd);
  const at = end < 0 ? value.length : end;
  const head = `${at && value[at - 1] !== '\n' ? '\n\n' : ''}! ${n} | `;
  write(at, at, `${head}${text}\n`, [at + head.length, at + head.length + text.length]);
}
function key(e: KeyboardEvent): void {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'b') {
    e.preventDefault();
    strong();
  }
}
defineExpose({ focus: () => document.querySelector<HTMLInputElement>('#lesson-title')?.select() });
</script>

<template>
  <div class="desk" :data-side="side">
    <div class="which" role="group" aria-label="What is shown">
      <button
        type="button"
        class="btn tight"
        :class="{ light: side === 'read' }"
        :aria-pressed="side === 'write'"
        @click="side = 'write'"
      >
        Write
      </button>
      <button
        type="button"
        class="btn tight"
        :class="{ light: side === 'write' }"
        :aria-pressed="side === 'read'"
        @click="side = 'read'"
      >
        Read
      </button>
    </div>
    <section class="sheet-paper write">
      <input id="lesson-title" v-model="words.title" type="text" maxlength="80" aria-label="Title of the lesson" class="title" />
      <div class="tools" role="toolbar" aria-label="Marks in the text">
        <button type="button" title="# in front of the line" @click="line('#')">Heading</button>
        <button type="button" title="- in front of the line" @click="line('-')">List</button>
        <button type="button" title="Between two stars, or Ctrl+B" @click="strong"><b>Important</b></button>
        <button type="button" title="= in front of the line: a sentence that is worth writing down" @click="line('=')">
          For the notebook
        </button>
        <span
          v-if="CHARTS[slug]"
          class="pick"
          @keydown.esc="figures = false"
          @focusout="figures = !!($event.relatedTarget as Element | null)?.closest('.pick') && figures"
        >
          <button
            type="button"
            title="! and the number of a figure on the wall chart"
            :aria-expanded="figures"
            @click="figures = !figures"
          >
            Figure<Icon name="down" :size="15" />
          </button>
          <span v-if="figures" class="figures">
            <button v-for="(one, n) in CHARTS[slug]!.figures" :key="n" type="button" @click="figure(Number(n), one.text)">
              <b>{{ n }}</b>{{ one.text }}
            </button>
          </span>
        </span>
      </div>
      <textarea
        ref="area"
        v-model="words.body"
        :rows="Math.max(14, Math.round(words.body.length / 52) + words.body.split('\n').length)"
        maxlength="20000"
        aria-label="Text of the lesson"
        @keydown="key"
      />
      <p class="state small" :class="{ wrong: problem }" role="status">{{ state }}</p>
    </section>
    <section class="read" aria-label="What learners read">
      <p class="soft small">What learners read, {{ minutes(reading(words.body)) }}</p>
      <div class="sheet-paper">
        <h2>{{ words.title }}</h2>
        <LessonText v-if="words.body.trim()" :body="words.body" :slug="slug" />
        <p v-else class="soft">There is nothing here yet.</p>
      </div>
    </section>
  </div>
</template>

<style scoped>
.desk {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  align-items: start;
  gap: 18px;
}
.which {
  display: none;
}
.write {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
}
.title {
  padding: 15px 18px 6px;
  border: 0;
  background: none;
  font: 560 1.4rem/1.2 var(--display);
}
.title:focus-visible,
textarea:focus-visible {
  outline: 0;
}
.write:has(input:focus-visible, textarea:focus-visible) {
  outline: 3px solid rgb(31 90 85 / 0.35);
}
.tools {
  position: sticky;
  z-index: 2;
  top: 0;
  display: flex;
  flex-wrap: wrap;
  gap: 2px;
  padding: 4px 10px;
  border-bottom: 1px solid var(--rule);
  background: var(--paper);
}
.tools > button,
.pick > button {
  display: flex;
  align-items: center;
  gap: 4px;
  min-height: 34px;
  padding: 4px 8px;
  border-radius: 5px;
  color: var(--low);
  font-size: var(--small);
}
.tools > button:hover,
.pick > button:hover {
  background: var(--wall);
}
.pick {
  position: relative;
}
.figures {
  position: absolute;
  z-index: 3;
  top: 100%;
  right: 0;
  display: grid;
  width: min(360px, 82vw);
  padding: 6px;
  border-radius: 6px;
  background: var(--paper);
  box-shadow: 0 8px 28px rgb(15 59 56 / 0.3);
}
.figures button {
  display: grid;
  grid-template-columns: 24px minmax(0, 1fr);
  padding: 9px 10px;
  border-radius: 4px;
  font-size: 0.9375rem;
  line-height: 1.4;
}
.figures button:hover,
.figures button:focus-visible {
  background: var(--wall);
}
textarea {
  padding: 14px 18px;
  border: 0;
  background: none;
  font-size: 1.03rem;
  line-height: 1.6;
  resize: none;
  field-sizing: content;
}
.state {
  padding: 8px 18px 11px;
  color: var(--soft);
}
.state.wrong {
  color: var(--wrong);
}
.read {
  display: grid;
  gap: 8px;
}
.read .sheet-paper {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 16px;
  padding: 20px 24px 28px;
}
.read :deep(.text) {
  font-size: 1rem;
}
.read :deep(.text h2) {
  font-size: 1.22rem;
}
.read .sheet-paper > h2 {
  font-size: 1.6rem;
}
@media (max-width: 1239px) {
  .desk {
    grid-template-columns: minmax(0, 1fr);
    gap: 12px;
  }
  .which {
    display: flex;
    gap: 6px;
  }
  [data-side='write'] .read,
  [data-side='read'] .write {
    display: none;
  }
}
</style>
