<script setup lang="ts">
// Every certificate that the school has signed, also those that it has taken back.
import { computed, ref, shallowRef } from 'vue';
import { useRoute } from 'vue-router';
import { finder, plain } from '../../office/courses';
import Mark from '../../office/Mark.vue';
import Search from '../../office/Search.vue';
import TakeBack from '../../office/TakeBack.vue';
import { iso } from '../../office/week';
import { save } from '../../lib/csv';
import { useLoad, useMedia } from '../../lib/load';
import { count } from '../../lib/say';
import type { OfficeCertificate } from '../../lib/types';
import Icon from '../../ui/Icon.vue';

type Column = 'name' | 'title' | 'at' | 'score' | 'minutes';

const route = useRoute();
const [small, wide] = [useMedia('(max-width: 759px)'), useMedia('(min-width: 1200px)')];
const { data, error, reload } = useLoad<{ certificates: OfficeCertificate[] }>(() => '/api/office/certificates');
const all = computed(() => data.value?.certificates ?? []);
const [asked, course, state] = [
  ref(String(route.query.find ?? '')),
  ref(String(route.query.course ?? '')),
  ref<'' | 'good' | 'back'>(''),
];
const sort = ref<{ by: Column; down: boolean }>({ by: 'at', down: true });
const courses = computed(() =>
  [...new Map(all.value.map((one) => [one.slug ?? one.title, one.title]))].sort((a, b) => a[1].localeCompare(b[1])),
);
const found = computed(() => {
  const fits = finder(asked.value);
  const { by, down } = sort.value;
  const value = (one: OfficeCertificate) => (by === 'name' || by === 'title' ? plain(one[by]) : one[by]);
  return all.value
    .filter(
      (one) =>
        (!course.value || (one.slug ?? one.title) === course.value) &&
        (!state.value || !!one.back === (state.value === 'back')) &&
        fits(one.name, one.number, one.number.replace('-', '')),
    )
    .sort((a, b) => (value(a) < value(b) ? -1 : value(a) > value(b) ? 1 : 0) * (down ? -1 : 1) || b.at - a.at);
});
const by = (column: Column) =>
  (sort.value = { by: column, down: sort.value.by === column ? !sort.value.down : column !== 'name' && column !== 'title' });

const long = (minutes: number) =>
  !minutes ? 'none' : minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)} h ${minutes % 60} min`;
const DATE = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
const date = (at: number) => DATE.format(at * 1000);
const paper = (one: OfficeCertificate) => `/check#${one.code}`;
const taking = shallowRef<OfficeCertificate | null>(null);
async function taken(): Promise<void> {
  taking.value = null;
  await reload();
}
function csv(): void {
  const day = (at: number | null) => (at ? iso(at) : null);
  save('certificates', [
    ['Number', 'Name', 'Course', 'Date', 'Points', 'Minutes in class', 'Taken back', 'Reason', 'Address'],
    ...found.value.map((one) => [
      one.number,
      one.name,
      one.title,
      day(one.at),
      one.score,
      one.minutes,
      day(one.back),
      one.why,
      location.origin + paper(one),
    ]),
  ]);
}
</script>

<template>
  <h1>Certificates</h1>
  <p v-if="error" class="sheet-paper none">
    {{ error }} <button type="button" class="btn light tight" @click="reload">Try again</button>
  </p>

  <template v-if="data">
    <p v-if="!all.length" class="sheet-paper none">
      There is none yet. A learner gets one when all lessons of a course are done, the classes are heard, and the test is passed.
      The school signs it by itself.
    </p>
    <template v-else>
      <div class="tools">
        <Search v-model="asked" label="Name or number" />
        <select v-model="course" aria-label="Course">
          <option value="">Every course</option>
          <option v-for="[slug, title] in courses" :key="slug" :value="slug">{{ title }}</option>
        </select>
        <select v-model="state" aria-label="Good or taken back">
          <option value="">All of them</option>
          <option value="good">Those that count</option>
          <option value="back">Taken back</option>
        </select>
        <button type="button" class="btn light csv" @click="csv">Save as CSV</button>
      </div>
      <p class="said soft small" role="status">
        {{
          found.length === all.length
            ? count(all.length, 'certificate')
            : `${found.length} of ${count(all.length, 'certificate')}`
        }}
      </p>

      <p v-if="!found.length" class="sheet-paper none">None of them fits this.</p>
      <ul v-else-if="small" class="sheet-paper rows">
        <li v-for="one in found" :key="one.number" :class="{ back: one.back }">
          <div>
            <a :href="paper(one)" target="_blank" class="name">{{ one.name }}</a>
            <Mark :slug="one.slug" :title="one.title" long />
            <span class="numbers">{{ date(one.at) }}, {{ one.score }} points</span>
            <span v-if="one.back" class="reason"><b>Taken back.</b> {{ one.why }}</span>
          </div>
          <button v-if="!one.back" type="button" class="btn bare tight" @click="taking = one">Take back</button>
        </li>
      </ul>
      <div v-else class="sheet-paper">
        <table class="list">
          <thead>
            <tr>
              <th
                v-for="[column, name] in [
                  ['name', 'Name'],
                  ['title', 'Course'],
                  ['at', 'Date'],
                  ['score', 'Points'],
                  ['minutes', 'In class'],
                ] as const"
                :key="column"
                :class="{ num: column === 'score' || column === 'minutes' }"
                :aria-sort="sort.by === column ? (sort.down ? 'descending' : 'ascending') : 'none'"
              >
                <button type="button" @click="by(column)">
                  {{ name }}<Icon v-if="sort.by === column" :name="sort.down ? 'down' : 'up'" :size="15" />
                </button>
              </th>
              <th><span class="unseen">What can be done</span></th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="one in found" :key="one.number" :class="{ back: one.back }">
              <td>
                <a :href="paper(one)" target="_blank" class="name" title="See the paper">{{ one.name }}</a><span
                  class="soft small numbers"
                  >{{ one.number }}</span
                >
              </td>
              <td><Mark :slug="one.slug" :title="one.title" :long="wide" /></td>
              <td class="numbers">{{ date(one.at) }}</td>
              <td class="num">{{ one.score }}</td>
              <td class="num">{{ long(one.minutes) }}</td>
              <td class="do">
                <span v-if="one.back" class="reason small"
                  ><b>Taken back on {{ date(one.back) }}.</b> {{ one.why }}</span
                >
                <template v-else>
                  <a v-if="wide" :href="paper(one)" target="_blank" class="btn bare tight">See the paper</a>
                  <button type="button" class="btn bare tight" @click="taking = one">Take back</button>
                </template>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </template>
  </template>
  <TakeBack v-if="taking" :one="taking" @close="taking = null" @done="taken" />
</template>

<style scoped>
h1 {
  margin-bottom: 18px;
}
.none {
  max-width: 660px;
  padding: 20px;
}
.tools {
  display: grid;
  grid-template-columns: minmax(170px, 340px) minmax(130px, 240px) minmax(130px, 210px) auto;
  gap: 10px;
}
.csv {
  justify-self: start;
}
.said {
  margin: 12px 2px 8px;
}
.list th button {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-weight: 600;
}
.list th button:hover,
.list [aria-sort='ascending'] button,
.list [aria-sort='descending'] button {
  color: var(--ink);
}
.list thead th {
  position: sticky;
  z-index: 1;
  top: 0;
  background: var(--paper);
}
.list td {
  height: 52px;
  padding-block: 5px;
}
.list td:first-child,
.list th:first-child {
  padding-left: 18px;
}
.list td:first-child {
  line-height: 1.25;
}
.list td:first-child span {
  display: block;
}
.list td.num,
.list td.numbers {
  white-space: nowrap;
}
.name {
  color: var(--ink);
  font-weight: 600;
  text-decoration: none;
}
.name:hover {
  text-decoration: underline;
}
.list td:first-child {
  white-space: nowrap;
}
.do {
  text-align: right;
}
.back .name,
.back .num,
.back .numbers {
  color: var(--soft);
  text-decoration: line-through;
}
.reason {
  display: block;
  max-width: 40ch;
  color: var(--ink);
  line-height: 1.35;
  text-align: left;
}
.do .reason {
  margin-left: auto;
}
.reason b {
  color: var(--wrong);
}
.rows li {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 10px 14px;
  border-bottom: 1px solid var(--rule);
}
.rows li:last-child {
  border-bottom: 0;
}
.rows div {
  display: grid;
  gap: 2px;
  color: var(--soft);
  font-size: var(--small);
  line-height: 1.35;
}
.rows .name {
  font-size: 1rem;
}
.rows .btn {
  margin-right: -8px;
}
@media (max-width: 1023px) {
  .tools {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
@media (max-width: 759px) {
  .search {
    grid-column: 1 / -1;
  }
  .csv {
    display: none;
  }
}
</style>
