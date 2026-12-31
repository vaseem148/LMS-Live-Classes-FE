<script setup lang="ts">
// A class on paper. The boards are in dark ink, and every sentence has the number that stands beside its chalk.
import { computed, onScopeDispose, ref, shallowRef, watch } from 'vue';
import { RouterLink, useRoute, useRouter } from 'vue-router';
import Printed from '../board/Printed.vue';
import { remember } from '../class/attend';
import { kept, type Kept } from '../class/kept';
import { Lesson } from '../class/lesson';
import { get, lane, why } from '../lib/api';
import { clock, count, hour, letter } from '../lib/say';
import type { ClassPage, Site, Vote } from '../lib/types';
import Icon from '../ui/Icon.vue';
import Qr from '../ui/Qr.vue';

const [route, router] = [useRoute(), useRouter()];
const site = route.meta.site as Exclude<Site, 'office'>;
const id = Number(route.params.id);
const back = `/${site}/classes/${id}`;

const card = shallowRef<ClassPage | null>(null);
const boards = shallowRef<Kept[]>([]);
const error = ref('');
let lesson: Lesson | null = null;

async function load(): Promise<void> {
  try {
    const found = await get<ClassPage>(`/api/${site}/classes/${id}`);
    if (found.state !== 'over') throw new Error('The notes can be printed when the class is over.');
    const [board, pictures] = await Promise.all(
      ['board', 'pictures'].map((which) => lane(`/api/${site}/classes/${id}/lane/${which}`).catch(() => null)),
    );
    lesson = Lesson.of([board!, null, null, pictures!]);
    boards.value = kept(lesson.board, found.long * 1000);
    card.value = found;
  } catch (problem) {
    error.value = why(problem);
  }
}
void load();

const urls = new Map<string, string>();
function picture(slug: string, at: number): string | undefined {
  const shot = lesson?.pictures.find(slug, at);
  if (!shot) return undefined;
  const key = `${slug} ${shot.at}`;
  if (!urls.has(key)) urls.set(key, URL.createObjectURL(new Blob([shot.bytes as Uint8Array<ArrayBuffer>])));
  return urls.get(key);
}
onScopeDispose(() => urls.forEach((url) => URL.revokeObjectURL(url)));

const FULL = new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
const spoken = computed(() => boards.value.some((board) => board.said.length));
const words = ref(true);
const lit = ref(0);
/** A vote stands below the board that was in front of everybody when it began. */
const votes = (i: number): Vote[] => {
  const [from, until] = [i ? boards.value[i]!.from : 0, boards.value[i + 1]?.from ?? Infinity];
  return (card.value?.marks?.votes ?? []).filter((vote) => vote.at >= from && vote.at < until);
};
const result = (vote: Vote) => {
  const [first, second] = [vote.tallies[0] ?? [], vote.tallies.at(-1) ?? []];
  const all = second.reduce((sum, one) => sum + one, 0);
  if (vote.right === null || !all) return '';
  const now = `${second[vote.right] ?? 0} of ${all} had it right`;
  return vote.tallies.length > 1 ? `${now}. Before talking to each other it was ${first[vote.right] ?? 0}.` : `${now}.`;
};
const asked = computed(() => card.value?.marks?.asked ?? []);

function hear(at: number): void {
  remember(`${site}/${id}`, Math.max(0, at - 100));
  void router.push(back);
}

/** What somebody writes below the boards stays in this browser. */
const NOTES = `sabbura.notes.${site}.${id}`;
const own = ref(localStorage.getItem(NOTES) ?? '');
watch(own, (text) => (text ? localStorage.setItem(NOTES, text) : localStorage.removeItem(NOTES)));

const at = ref(location.origin);
void get<{ at: string | null }>('/api/address').then(
  (known) => (at.value = known.at ?? at.value),
  () => {},
);
const link = computed(() => `${at.value}/learn/classes/${id}`);
const print = () => window.print();
</script>

<template>
  <main>
    <nav>
      <RouterLink :to="back" class="btn bare"><Icon name="left" />Back to the class</RouterLink>
      <template v-if="card">
        <label v-if="spoken"><input v-model="words" type="checkbox" /> with what was said</label>
        <button type="button" class="btn" @click="print"><Icon name="print" />Print it, or save it as PDF</button>
      </template>
    </nav>
    <p v-if="error" class="sheet none">{{ error }}</p>
    <article v-else-if="card" class="sheet">
      <header>
        <div>
          <p class="in">{{ card.in }}</p>
          <h1>{{ card.title }}</h1>
          <p>{{ [card.teacher, FULL.format(card.starts * 1000), hour(card.starts)].filter(Boolean).join(', ') }}</p>
        </div>
        <div class="code">
          <Qr :text="link" label="The address of this class" />
          <p>Hear it again</p>
        </div>
      </header>

      <section v-for="(board, i) in boards" :key="`${board.page} ${board.at}`">
        <Printed
          :board="board"
          :lit="lit"
          :picture="picture"
          :label="`Board ${i + 1}`"
          @point="lit = $event"
          @pick="hear(board.said.find((one) => one.n === $event)!.at)"
        />
        <p class="of numbers">Board {{ i + 1 }}, written from {{ clock(board.from) }} to {{ clock(board.to) }}</p>
        <ol v-if="words && board.said.length" class="said">
          <li
            v-for="one in board.said"
            :key="one.at"
            :class="{ lit: one.n && lit === one.n }"
            @pointerenter="lit = one.n"
            @pointerleave="lit = 0"
          >
            <button
              v-if="one.n"
              type="button"
              class="n numbers"
              :title="`Hear it, from ${clock(one.at)}`"
              :aria-label="`Number ${one.n}. Hear it from ${clock(one.at)}`"
              @click="hear(one.at)"
            >
              {{ one.n }}
            </button>
            <p>{{ one.text }}</p>
          </li>
        </ol>
        <div v-for="vote in votes(i)" :key="vote.at" class="vote">
          <h2>{{ vote.text }}</h2>
          <ol>
            <li v-for="(option, n) in vote.options" :key="n" :class="{ right: vote.right === n }">
              <b>{{ letter(n) }}</b>
              <span>{{ option }}</span>
              <Icon v-if="vote.right === n" name="check" :size="17" />
            </li>
          </ol>
          <p v-if="result(vote)" class="small soft">{{ result(vote) }}</p>
        </div>
      </section>

      <section v-if="asked.length" class="asked">
        <h2>{{ count(asked.length, 'question') }} from the class</h2>
        <ul>
          <li v-for="one in asked" :key="one.at">
            <span class="numbers">{{ clock(one.at) }}</span> {{ one.text }}
          </li>
        </ul>
      </section>

      <label class="own">
        <span>In your own words</span>
        <textarea
          v-model="own"
          rows="7"
          placeholder="Write here what you want to remember, or leave the lines empty for a pen."
        />
      </label>
    </article>
    <p v-else class="sheet none">The boards are being fetched.</p>
    <p v-if="card && spoken" class="soft small tip">
      Point at a number to see its sentence. Touch it, and you are back in that moment of the class.
    </p>
  </main>
</template>

<style scoped>
main {
  max-width: 984px;
  margin: 0 auto;
  padding: 20px var(--gap) 48px;
}
nav {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px 18px;
  margin-bottom: 18px;
}
nav .bare {
  margin-right: auto;
}
nav label {
  display: flex;
  align-items: center;
  gap: 8px;
}
.sheet {
  display: grid;
  gap: 30px;
  padding: clamp(18px, 5.5vw, 56px) clamp(16px, 6vw, 62px);
  background: #fff;
  box-shadow: 0 6px 24px rgb(15 59 56 / 0.2);
}
.none {
  padding-block: 60px;
}
header {
  display: flex;
  justify-content: space-between;
  gap: 24px;
  padding-bottom: 14px;
  border-bottom: 2px solid var(--ink);
}
h1 {
  margin: 3px 0 7px;
}
.in {
  color: var(--low);
  font: 600 1rem/1.3 var(--display);
}
.code {
  flex: none;
  align-self: end;
  width: 88px;
  font-size: 0.8125rem;
  line-height: 1.3;
  text-align: center;
}
.code svg {
  margin: -7px 0 -3px;
}
section {
  display: grid;
  gap: 10px;
}
.printed {
  border: 1.5px solid var(--edge);
}
.of {
  color: var(--soft);
  font-size: 0.8125rem;
}
.said {
  margin-top: 4px;
  columns: 2;
  column-gap: 34px;
}
.said li {
  position: relative;
  padding: 0 0 9px 34px;
  break-inside: avoid;
}
.said p {
  line-height: 1.46;
}
.n {
  position: absolute;
  top: 1px;
  left: 0;
  width: 22px;
  height: 22px;
  border-radius: 3px;
  background: var(--low);
  color: #fff;
  font-size: 0.8125rem;
  font-weight: 700;
  line-height: 22px;
  text-align: center;
}
.said .lit .n,
.n:hover {
  background: var(--ink);
}
.said .lit p {
  box-shadow: inset 0 -0.5em var(--mark-pale);
  background: var(--mark-pale);
}
.vote {
  display: grid;
  gap: 9px;
  padding: 15px 18px 14px;
  border: 1.5px solid var(--ink);
  break-inside: avoid;
}
h2 {
  font-size: 1.1rem;
}
.vote ol {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(230px, 1fr));
  gap: 5px 24px;
}
.vote li {
  display: flex;
  align-items: baseline;
  gap: 9px;
}
.vote .right {
  font-weight: 600;
}
.vote svg {
  align-self: center;
  color: var(--right);
}
.asked li {
  padding: 2px 0;
}
.asked .numbers {
  display: inline-block;
  min-width: 3.1em;
  color: var(--soft);
}
.own {
  display: grid;
  gap: 4px;
  break-inside: avoid;
}
.own span {
  font: 560 1.1rem/1.2 var(--display);
}
textarea {
  --row: 34px;
  min-height: calc(var(--row) * 7);
  padding: 0 2px;
  border: 0;
  border-radius: 0;
  background: repeating-linear-gradient(transparent 0 calc(var(--row) - 1px), #9fbccb calc(var(--row) - 1px) var(--row));
  background-attachment: local;
  line-height: var(--row);
  field-sizing: content;
  resize: none;
  print-color-adjust: exact;
  -webkit-print-color-adjust: exact;
}
.tip {
  max-width: 70ch;
  margin-top: 16px;
}
@media (max-width: 719px) {
  main {
    padding: 10px 8px 40px;
  }
  nav .btn:not(.bare) {
    flex: 1 1 100%;
  }
  .said {
    columns: 1;
  }
  .sheet {
    gap: 24px;
  }
  .printed {
    margin-inline: -8px;
  }
}
@page notes {
  size: A4;
  margin: 13mm 15mm 14mm;
}
@media print {
  main {
    page: notes;
    max-width: none;
    padding: 0;
    font-size: 9.6pt;
  }
  nav,
  .tip {
    display: none;
  }
  .sheet {
    display: block;
    padding: 0;
    box-shadow: none;
  }
  h1 {
    font-size: 19pt;
  }
  header {
    margin-bottom: 4mm;
    padding-bottom: 2mm;
  }
  .code {
    width: 20mm;
  }
  section {
    display: block;
    margin-bottom: 7mm;
  }
  .printed {
    break-inside: avoid;
    break-after: avoid;
  }
  .of {
    margin: 1.4mm 0 3mm;
    break-after: avoid;
  }
  .said {
    columns: 2;
    column-gap: 8mm;
  }
  .said li {
    padding: 0 0 1.5mm 7.4mm;
  }
  .said p {
    line-height: 1.38;
  }
  .n {
    top: 0;
    width: 5mm;
    height: 5mm;
    font-size: 8.4pt;
    line-height: 5mm;
    print-color-adjust: exact;
    -webkit-print-color-adjust: exact;
  }
  .vote {
    margin-top: 3mm;
  }
  textarea {
    --row: 9mm;
    width: 100%;
    min-height: calc(var(--row) * 12);
  }
  textarea::placeholder {
    color: transparent;
  }
}
</style>
