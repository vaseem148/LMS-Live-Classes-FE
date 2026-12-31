<script setup lang="ts">
// Everybody at the school. The table stays quick with hundreds of people, because only what somebody has scrolled to is drawn.
import { computed, onBeforeUnmount, ref, useTemplateRef, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import AddSheet from '../../office/AddSheet.vue';
import { finder, plain } from '../../office/courses';
import Mark from '../../office/Mark.vue';
import PersonSheet from '../../office/PersonSheet.vue';
import Search from '../../office/Search.vue';
import { iso } from '../../office/week';
import { put } from '../../lib/api';
import { save } from '../../lib/csv';
import { useLoad, useMedia, useNow } from '../../lib/load';
import { attempt, note } from '../../lib/notes';
import { ago, count, DAY_LONG } from '../../lib/say';
import type { OfficeCourse, PersonRow } from '../../lib/types';
import Icon from '../../ui/Icon.vue';
import Sign from '../../ui/Sign.vue';

type State = '' | 'away' | 'slip' | 'shut';
type Column = 'name' | 'courses' | 'seen' | 'certificates';

const [route, router] = [useRoute(), useRouter()];
const { data, error, reload } = useLoad<{ people: PersonRow[] }>(() => '/api/office/people', 60_000);
const { data: about, reload: again } = useLoad<{ courses: OfficeCourse[] }>(() => '/api/office/courses');
const now = useNow(30_000);
const small = useMedia('(max-width: 759px)');
const people = computed(() => data.value?.people ?? []);
const courses = computed(() => about.value?.courses ?? []);
const course = computed(() => new Map(courses.value.map((one) => [one.id, one])));

const [asked, site, which] = [ref(''), ref<'' | 'learn' | 'teach'>(''), ref(Number(route.query.course ?? 0))];
const state = ref<State>(['away', 'slip', 'shut'].includes(String(route.query.show)) ? (route.query.show as State) : '');
const sort = ref<{ by: Column; down: boolean }>({ by: 'name', down: false });
// The address says what is asked for, so that it can be sent to somebody.
watch([which, state], ([course, show]) => {
  void router.replace({ query: { ...route.query, course: course || undefined, show: show || undefined } });
});

const TWO_WEEKS = 14 * DAY_LONG;
const STATES: Record<Exclude<State, ''>, (one: PersonRow) => boolean> = {
  away: (one) => one.site === 'learn' && one.open && (one.seen || one.made) < now.value - TWO_WEEKS,
  slip: (one) => one.open && one.fresh,
  shut: (one) => !one.open,
};
const many = (state: Exclude<State, ''>) => people.value.filter(STATES[state]).length;
const learners = computed(() => people.value.filter((one) => one.site === 'learn').length);
const lately = computed(
  () => people.value.filter((one) => one.site === 'learn' && one.open && (one.seen ?? 0) > now.value - 7 * DAY_LONG).length,
);

const VALUES: Record<Column, (one: PersonRow) => string | number> = {
  name: (one) => plain(one.name),
  courses: (one) => one.courses.length,
  seen: (one) => one.seen ?? 0,
  certificates: (one) => one.certificates,
};
const found = computed(() => {
  const fits = finder(asked.value);
  const some = people.value.filter(
    (one) =>
      (!site.value || one.site === site.value) &&
      (!which.value || one.courses.includes(which.value)) &&
      (!state.value || STATES[state.value](one)) &&
      fits(one.name, one.login),
  );
  const { by, down } = sort.value;
  const value = VALUES[by];
  // People with the same value stay in the order of their names.
  return some.sort(
    (a, b) =>
      (value(a) < value(b) ? -1 : value(a) > value(b) ? 1 : 0) * (down ? -1 : 1) || (plain(a.name) < plain(b.name) ? -1 : 1),
  );
});
function by(column: Column): void {
  // Numbers are asked for from the top.
  sort.value = { by: column, down: sort.value.by === column ? !sort.value.down : column !== 'name' };
}
const filtered = computed(() => !!(asked.value || site.value || which.value || state.value));
function everybody(): void {
  [asked.value, site.value, which.value, state.value] = ['', '', 0, ''];
}

const STEP = 60;
const most = ref(STEP);
watch([asked, site, which, state, sort], () => (most.value = STEP));
const end = useTemplateRef<HTMLElement>('end');
const watcher = new IntersectionObserver(
  ([seen]) => seen!.isIntersecting && most.value < found.value.length && (most.value += STEP),
  { rootMargin: '900px' },
);
watch(end, (now, before) => {
  if (before) watcher.unobserve(before);
  if (now) watcher.observe(now);
});
onBeforeUnmount(() => watcher.disconnect());

// ---- one of them ----------------------------------------------------------------------------------------------------------------------

const person = computed(() => people.value.find((one) => one.id === Number(route.query.id)));
const look = (one: PersonRow) => router.push({ query: { ...route.query, id: one.id } });
/** The way back is the one of the browser, if somebody came from this list. */
function close(): void {
  const before = history.state.back as string | null;
  if (before && router.resolve(before).path === route.path) router.back();
  else void router.replace({ query: { ...route.query, id: undefined } });
}

/** Writes something down about somebody, and offers to take it back. */
async function change(who: PersonRow, what: Partial<Pick<PersonRow, 'name' | 'open' | 'courses'>>, done: string): Promise<void> {
  const before = Object.fromEntries(Object.keys(what).map((key) => [key, who[key as keyof typeof what]]));
  if ((await attempt(() => put(`/api/office/people/${who.id}`, what))) === undefined) return;
  const undo = async () => {
    await attempt(() => put(`/api/office/people/${who.id}`, before), 'It is as it was.');
    await reload();
  };
  note(done, { act: { text: 'Undo', run: () => void undo() } });
  await reload();
}
async function teach(who: PersonRow, one: OfficeCourse, on: boolean): Promise<void> {
  const set = async (teacher: number, done?: string) => {
    const said = await attempt(() => put(`/api/office/courses/${one.id}`, { teacher }), done);
    await Promise.all([reload(), again()]);
    return said !== undefined;
  };
  const before = one.teacher ?? 0;
  if (!(await set(on ? who.id : 0))) return;
  note(on ? `${who.name} teaches “${one.title}” now.` : `Nobody teaches “${one.title}” now.`, {
    act: { text: 'Undo', run: () => void set(before, 'It is as it was.') },
  });
}
function into(who: PersonRow, courses: number[]): void {
  const more = courses.length > who.courses.length;
  const changed = course.value.get((more ? courses : who.courses).find((id) => !(more ? who.courses : courses).includes(id))!);
  void change(who, { courses }, `${who.name} is ${more ? 'in' : 'no longer in'} “${changed?.title}”.`);
}
const lock = (who: PersonRow, open: boolean) =>
  change(who, { open }, open ? `${who.name} can come in again.` : `${who.name} cannot come in any more.`);

/** The start page of a new school leads here, to the teachers. */
const adding = ref('add' in route.query);
function added(): void {
  adding.value = false;
  if ('add' in route.query) void router.replace({ query: {} });
}
/** From the search into the list with the arrow down, and then up and down in it. */
function step(e: KeyboardEvent, way: 1 | -1): void {
  const names = [...document.querySelectorAll<HTMLElement>('[data-name]')];
  const next = names[names.indexOf(document.activeElement as HTMLElement) + way];
  if (!next) return;
  e.preventDefault();
  next.focus();
}
function csv(): void {
  const day = (at: number | null) => (at ? iso(at) : null);
  save('people', [
    ['Name', 'ID', 'Site', 'Courses', 'Last here', 'At the school since', 'Certificates', 'Account'],
    ...found.value.map((one) => [
      one.name,
      one.login,
      one.site === 'learn' ? 'Learner' : 'Teacher',
      one.courses.map((id) => course.value.get(id)?.title ?? '').join('; '),
      day(one.seen),
      day(one.made),
      one.certificates,
      one.open ? (one.fresh ? 'password from the slip' : 'open') : 'closed',
    ]),
  ]);
}
</script>

<template>
  <header class="top">
    <h1>People</h1>
    <button type="button" class="btn" @click="adding = true"><Icon name="plus" />Add people</button>
  </header>
  <p v-if="error" class="sheet-paper none">
    {{ error }} <button type="button" class="btn light tight" @click="reload">Try again</button>
  </p>

  <template v-if="data">
    <div v-if="people.length" class="tools">
      <Search
        v-model="asked"
        label="Name or ID"
        @keydown.down="step($event, 1)"
        @keydown.enter="found.length === 1 && look(found[0]!)"
      />
      <div class="sites" role="group" aria-label="Learners or teachers">
        <button
          v-for="[value, name, n] in [
            ['', 'Everybody', people.length],
            ['learn', 'Learners', learners],
            ['teach', 'Teachers', people.length - learners],
          ] as const"
          :key="value"
          type="button"
          :aria-pressed="site === value"
          @click="site = value"
        >
          {{ name }}<span class="numbers">{{ n }}</span>
        </button>
      </div>
      <select v-model="which" aria-label="Course">
        <option :value="0">Every course</option>
        <option v-for="one in courses" :key="one.id" :value="one.id">{{ one.title }}</option>
      </select>
      <select v-model="state" aria-label="Account">
        <option value="">Every account</option>
        <option value="away">Not here for two weeks ({{ many('away') }})</option>
        <option value="slip">Password from the slip ({{ many('slip') }})</option>
        <option value="shut">Closed ({{ many('shut') }})</option>
      </select>
      <button type="button" class="btn light csv" @click="csv">Save as CSV</button>
    </div>

    <p v-if="people.length" class="said soft small" role="status">
      <template v-if="filtered"
        >{{ count(found.length, 'person', 'people') }} of {{ people.length }}.
        <button type="button" @click="everybody">Show everybody</button></template
      >
      <template v-else>
        {{ count(lately, 'learner was', 'learners were') }} here in the last seven days.
        <template v-if="many('away')">
          <button type="button" @click="state = 'away'">
            {{ many('away') }} {{ many('away') === 1 ? 'has' : 'have' }} stayed away for two weeks</button
          >.
        </template>
        <template v-if="many('shut')">
          <button type="button" @click="state = 'shut'">
            {{ count(many('shut'), 'account is closed', 'accounts are closed') }}</button>.
        </template>
      </template>
    </p>

    <p v-if="!people.length" class="sheet-paper none">
      Nobody is here yet. Paste a list of names, and everybody on it gets an account and a slip with the first password.
    </p>
    <p v-else-if="!found.length" class="sheet-paper none">Nobody fits this. Perhaps the name is written in another way?</p>
    <ul v-else-if="small" class="sheet-paper rows">
      <li v-for="one in found.slice(0, most)" :key="one.id" :class="{ shut: !one.open }">
        <button type="button" @click="look(one)">
          <Sign :name="one.sign" :size="38" />
          <b>{{ one.name }}</b>
          <span class="soft small numbers">{{ one.seen ? ago(one.seen, now) : 'never' }}</span>
          <span class="soft small in">
            <span v-if="one.site === 'teach'" class="tag">Teacher</span><span v-if="!one.open" class="tag wrong">Closed</span
            ><span v-else-if="one.fresh" class="tag mark">First password</span>
            <Mark v-for="id in one.courses" :key="id" :slug="course.get(id)?.slug ?? null" :title="course.get(id)?.title ?? ''" />
          </span>
        </button>
      </li>
    </ul>
    <div v-else class="sheet-paper table">
      <table class="list" @keydown.down="step($event, 1)" @keydown.up="step($event, -1)">
        <thead>
          <tr>
            <th
              v-for="[column, name] in [
                ['name', 'Name'],
                ['courses', 'Courses'],
                ['seen', 'Last here'],
                ['certificates', 'Certificates'],
              ] as const"
              :key="column"
              :class="{ num: column === 'certificates' }"
              :aria-sort="sort.by === column ? (sort.down ? 'descending' : 'ascending') : 'none'"
            >
              <button type="button" @click="by(column)">
                {{ name }}<Icon v-if="sort.by === column" :name="sort.down ? 'down' : 'up'" :size="15" />
              </button>
            </th>
            <th>Account</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="one in found.slice(0, most)" :key="one.id" :class="{ shut: !one.open }" @click="look(one)">
            <td>
              <span class="who"
                ><Sign :name="one.sign" :size="32" /><span
                  ><button type="button" data-name>{{ one.name }}</button><span class="soft small">{{ one.login }}</span></span
                ></span
              >
            </td>
            <td>
              <span class="in"
                ><Mark
                  v-for="id in one.courses"
                  :key="id"
                  :slug="course.get(id)?.slug ?? null"
                  :title="course.get(id)?.title ?? ''"
              /></span>
            </td>
            <td class="numbers" :class="{ late: STATES.away(one) }">{{ one.seen ? ago(one.seen, now) : 'never' }}</td>
            <td class="num">{{ one.certificates || '' }}</td>
            <td>
              <span v-if="!one.open" class="tag wrong">Closed</span
              ><span v-else-if="one.fresh" class="tag mark">First password</span
              ><span v-else-if="one.site === 'teach'" class="tag">Teacher</span>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
    <i ref="end" />
  </template>

  <PersonSheet
    v-if="person"
    :key="person.id"
    :row="person"
    :courses="courses"
    @close="close"
    @rename="change(person, { name: $event }, `The name is ${$event.trim()} now.`)"
    @open="lock(person, $event)"
    @into="into(person, $event)"
    @teach="(one, on) => teach(person!, one, on)"
  />
  <AddSheet
    v-if="adding"
    :courses="courses"
    :people="people"
    :site="route.query.add === 'teach' ? 'teach' : 'learn'"
    @close="added"
    @changed="reload"
  />
</template>

<style scoped>
.top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 18px;
}
.none {
  padding: 20px;
}
.tools {
  display: grid;
  grid-template-columns: minmax(170px, 1fr) auto minmax(130px, 200px) minmax(130px, 200px) auto;
  gap: 10px;
}
.sites {
  display: flex;
  border: 1.5px solid var(--edge);
  border-radius: 5px;
  background: var(--paper);
}
.sites button {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 0 12px;
  border-radius: 3px;
  font-weight: 550;
  white-space: nowrap;
}
.sites span {
  color: var(--soft);
  font-size: var(--small);
  font-weight: 400;
}
.sites [aria-pressed='true'] {
  background: var(--low);
  color: #fff;
}
.sites [aria-pressed='true'] span {
  color: #cfe5de;
}
.said {
  margin: 12px 2px 8px;
}
.said button {
  color: var(--low);
  text-decoration: underline;
  text-underline-offset: 0.18em;
}
.list thead th {
  position: sticky;
  z-index: 1;
  top: 0;
  background: var(--paper);
}
.list th:first-child {
  border-radius: 6px 0 0;
}
.list th:last-child {
  border-radius: 0 6px 0 0;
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
.list tbody tr {
  cursor: pointer;
}
.list td {
  height: 48px;
  padding-block: 4px;
}
.list td:first-child,
.list th:first-child {
  padding-left: 16px;
}
.who {
  display: flex;
  align-items: center;
  gap: 11px;
}
.who > span {
  display: grid;
  line-height: 1.25;
}
.who button {
  font-weight: 600;
}
tr:hover .who button {
  text-decoration: underline;
  text-underline-offset: 0.18em;
}
.in {
  display: flex;
  flex-wrap: wrap;
  gap: 1px 14px;
}
.list td.numbers {
  white-space: nowrap;
}
.late {
  color: var(--wrong);
}
.shut .who,
.shut .in,
.shut td.numbers {
  opacity: 0.55;
}
.rows li {
  border-bottom: 1px solid var(--rule);
}
.rows li:last-child {
  border-bottom: 0;
}
.rows button {
  display: grid;
  grid-template-columns: 38px minmax(0, 1fr) auto;
  align-items: baseline;
  gap: 1px 12px;
  width: 100%;
  padding: 10px 14px;
}
.rows .sign {
  grid-row: 1 / 3;
  align-self: center;
}
.rows .in {
  grid-column: 2 / -1;
}
@media (max-width: 1180px) {
  .tools {
    grid-template-columns: minmax(0, 1fr) auto auto;
  }
  .tools select {
    grid-row: 2;
  }
  .tools select:first-of-type {
    grid-column: 1;
  }
  .tools select:last-of-type {
    grid-column: 2 / -1;
  }
}
@media (max-width: 759px) {
  .tools {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .search,
  .sites {
    grid-column: 1 / -1;
  }
  .sites {
    min-height: 44px;
  }
  .sites button {
    flex: 1;
    justify-content: center;
    padding: 0 6px;
  }
  .tools select,
  .tools select:first-of-type,
  .tools select:last-of-type {
    grid-row: auto;
    grid-column: auto;
  }
  .csv {
    display: none;
  }
}
</style>
