<script setup lang="ts">
// Everybody in a course, as in the book on a teacher's desk. On top are those who need a word.
import { computed, ref } from 'vue';
import { save } from '../lib/csv';
import { ago, count, daysTo, percent, shortDate } from '../lib/say';
import type { LearnerRow, TeachCourse } from '../lib/types';
import Bar from '../ui/Bar.vue';
import Icon from '../ui/Icon.vue';
import Sign from '../ui/Sign.vue';

const { course, now } = defineProps<{ course: TeachCourse; now: number }>();
const held = computed(() => course.classes.filter((one) => one.state === 'over'));

/** Why somebody should be asked how it goes. */
function worry(one: LearnerRow): string {
  if (one.certificate) return '';
  const days = -daysTo(one.seen ?? one.since, now);
  if (days >= 14) return `Not here for ${count(days, 'day')}`;
  if (one.test !== null && one.test < course.pass) return `${one.test} points in the test`;
  if (one.right !== null && one.done > 1 && one.right < 0.5) return `Only ${percent(one.right)} right`;
  return '';
}
type Column = 'worry' | 'name' | 'way' | 'done' | 'right' | 'test' | 'seen';
const [by, up, only, asked] = [ref<Column>('worry'), ref(false), ref<'all' | 'worry' | 'done'>('all'), ref('')];
const rows = computed(() => course.learners.map((one) => ({ ...one, worry: worry(one) })));
const counts = computed(() => ({
  all: rows.value.length,
  worry: rows.value.filter((one) => one.worry).length,
  done: rows.value.filter((one) => one.certificate).length,
}));
const shown = computed(() => {
  const word = asked.value.trim().toLowerCase();
  const value = (one: (typeof rows.value)[number]) => {
    if (by.value === 'worry') return one.worry ? 2 - (one.seen ?? 0) / 1e10 : -1;
    return by.value === 'name' ? one.name : (one[by.value] ?? -1);
  };
  return rows.value
    .filter(
      (one) =>
        (only.value === 'all' || (only.value === 'worry' ? one.worry : one.certificate)) && one.name.toLowerCase().includes(word),
    )
    .sort((a, b) => {
      const [x, y] = [value(a), value(b)];
      const turn = typeof x === 'string' ? x.localeCompare(String(y)) : Number(y) - x;
      return (up.value ? -turn : turn) || a.name.localeCompare(b.name);
    });
});
function sort(column: Column): void {
  up.value = by.value === column && !up.value;
  by.value = column;
}
const state = (column: Column) =>
  by.value === column ? ((column === 'name') === up.value ? 'descending' : 'ascending') : undefined;

function download(): void {
  const heard = held.value.map((one) => `Heard: ${one.title}, ${shortDate(one.starts)}`);
  save(`${course.title}, learners`, [
    ['Name', 'Way', 'Lessons', ...heard, 'Right', 'Test', 'Last here', 'Certificate'],
    ...shown.value.map((one) => [
      one.name,
      percent(one.way),
      one.done,
      ...one.heard.map((part) => percent(part ?? 0)),
      one.right === null ? '' : percent(one.right),
      one.test ?? '',
      one.seen ? new Date(one.seen * 1000).toISOString().slice(0, 10) : '',
      one.certificate ?? '',
    ]),
  ]);
}
</script>

<template>
  <section class="book">
    <div class="tools">
      <label class="search"
        ><Icon name="search" :size="18" /><input
          v-model="asked"
          type="search"
          placeholder="Find a learner"
          aria-label="Find a learner"
      /></label>
      <div class="only" role="group" aria-label="Who is shown">
        <button
          v-for="[one, name] in [
            ['all', 'All'],
            ['worry', 'Need a word'],
            ['done', 'Finished'],
          ] as const"
          :key="one"
          type="button"
          class="btn tight numbers"
          :class="{ light: only !== one }"
          :aria-pressed="only === one"
          @click="only = one"
        >
          {{ name }} {{ counts[one] }}
        </button>
      </div>
      <button type="button" class="btn bare tight" @click="download"><Icon name="save" :size="17" />CSV</button>
    </div>
    <div class="sheet-paper scroll">
      <table class="list">
        <thead>
          <tr>
            <th :aria-sort="state('name')"><button type="button" @click="sort('name')">Learner</button></th>
            <th class="worry" :aria-sort="state('worry')"><button type="button" @click="sort('worry')">Needs a word</button></th>
            <th :aria-sort="state('way')"><button type="button" @click="sort('way')">Way</button></th>
            <th class="num wide" :aria-sort="state('done')"><button type="button" @click="sort('done')">Lessons</button></th>
            <th v-for="one in held" :key="one.id" class="num wide" :title="one.title">
              Class of {{ shortDate(one.starts).replace(/^\w+,? /, '') }}
            </th>
            <th class="num wide" :aria-sort="state('right')"><button type="button" @click="sort('right')">Right</button></th>
            <th class="num wide" :aria-sort="state('test')"><button type="button" @click="sort('test')">Test</button></th>
            <th class="wide" :aria-sort="state('seen')"><button type="button" @click="sort('seen')">Last here</button></th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="one in shown" :key="one.id">
            <td>
              <span class="who"
                ><Sign :name="one.sign" :size="30" /><span
                  >{{ one.name }}<small v-if="one.worry" class="under">{{ one.worry }}</small></span
                ></span
              >
            </td>
            <td class="worry">
              <span v-if="one.worry" class="tag mark">{{ one.worry }}</span>
            </td>
            <td class="way">
              <span v-if="one.certificate" class="done"><Icon name="certificate" :size="18" />Finished</span>
              <span v-else class="numbers"
                ><Bar :part="one.way" :label="`${one.name}: ${percent(one.way)} of the way`" />{{ percent(one.way) }}</span
              >
            </td>
            <td class="num wide">{{ one.done }} of {{ course.lessons.length }}</td>
            <td
              v-for="(part, i) in one.heard.slice(0, held.length)"
              :key="i"
              class="num wide"
              :class="{ less: (part ?? 0) * 100 < course.heard }"
            >
              {{ percent(part ?? 0) }}
            </td>
            <td class="num wide">{{ one.right === null ? '' : percent(one.right) }}</td>
            <td class="num wide" :class="{ less: one.test !== null && one.test < course.pass }">{{ one.test ?? '' }}</td>
            <td class="wide soft">{{ ago(one.seen, now) }}</td>
          </tr>
        </tbody>
      </table>
      <p v-if="!shown.length" class="none soft">
        {{ course.learners.length ? 'Nobody fits.' : 'Nobody is in this course yet. The office can put learners into it.' }}
      </p>
    </div>
    <p class="soft small">
      For the certificate: all lessons, at least {{ course.heard }}% of every class, live or later, and {{ course.pass }} points
      in the test. “Right” is the first try of every question.
    </p>
  </section>
</template>

<style scoped>
.book {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 12px;
}
.tools {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px 14px;
}
.search {
  position: relative;
  width: min(100%, 260px);
}
.search svg {
  position: absolute;
  top: 10px;
  left: 10px;
  color: var(--soft);
}
.search input {
  min-height: 38px;
  padding-left: 36px;
}
.only {
  display: flex;
  gap: 6px;
}
.tools > .bare {
  margin-left: auto;
}
.scroll {
  overflow-x: auto;
}
th button {
  font-weight: 600;
}
th button:hover {
  color: var(--ink);
}
th[aria-sort] button {
  color: var(--ink);
  text-decoration: underline;
  text-decoration-thickness: 2px;
  text-underline-offset: 5px;
}
.who {
  display: flex;
  align-items: center;
  gap: 10px;
  font-weight: 600;
  line-height: 1.25;
}
.under {
  display: none;
}
.way {
  width: 150px;
}
.way > span {
  display: grid;
  grid-template-columns: minmax(60px, 1fr) 42px;
  align-items: center;
  gap: 9px;
  text-align: right;
}
.way .done {
  display: flex;
  color: var(--right);
  font-weight: 600;
}
.less {
  color: var(--wrong);
  font-weight: 600;
}
.none {
  padding: 18px;
}
@media (max-width: 899px) {
  .wide,
  .worry {
    display: none;
  }
  .under {
    display: block;
    color: #6b5200;
    font-size: 0.8125rem;
    font-weight: 400;
  }
  .way {
    width: 128px;
  }
}
@media (max-width: 599px) {
  .search {
    width: 100%;
  }
  .list td,
  .list th {
    padding-inline: 10px;
  }
}
</style>
