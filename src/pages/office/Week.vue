<script setup lang="ts">
import { computed, ref, shallowRef } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { colour, short } from '../../office/courses';
import Grid from '../../office/Grid.vue';
import MoveSheet from '../../office/MoveSheet.vue';
import { cancel, free, type Free, move } from '../../office/plan';
import { dayAfter, iso, moment, monday, reasons } from '../../office/week';
import { useLoad, useMedia, useNow } from '../../lib/load';
import { attempt } from '../../lib/notes';
import { count, DAY_LONG, daysTo, hour } from '../../lib/say';
import { sessions } from '../../lib/session';
import type { ClassCard, ClashPair, OfficeCourse } from '../../lib/types';
import Icon from '../../ui/Icon.vue';
import PlanSheet from '../../ui/PlanSheet.vue';

const [route, router] = [useRoute(), useRouter()];
const now = useNow(20_000);
/** On paper it is always the whole week. */
const [small, wide] = [useMedia('screen and (max-width: 799px)'), useMedia('print, (min-width: 1200px)')];
/** Any day of the week that is shown, in the address, so that it can be sent to somebody. */
const first = computed(() => {
  const asked = /^\d{4}-\d\d-\d\d$/.test(String(route.query.week))
    ? new Date(`${String(route.query.week)}T12:00`).getTime() / 1000
    : NaN;
  return monday(Number.isNaN(asked) ? now.value : asked);
});
const last = computed(() => dayAfter(first.value, 7));
const {
  data: plan,
  error,
  reload,
} = useLoad<{ classes: ClassCard[]; clashes: ClashPair[] }>(
  () => `/api/office/timetable?from=${first.value}&to=${last.value - 1}`,
  30_000,
);
const { data: about } = useLoad<{ courses: OfficeCourse[] }>(() => '/api/office/courses');
const courses = computed(() => about.value?.courses ?? []);
const classes = computed(() => plan.value?.classes ?? []);
const why = computed(() => reasons(plan.value?.clashes ?? []));
const only = ref(0);

function go(weeks: number): void {
  void router.replace({ query: weeks ? { week: iso(dayAfter(first.value, weeks * 7)) } : {} });
}
const DAY = new Intl.DateTimeFormat('en-GB', { day: 'numeric' });
const [MONTH, BRIEF] = (['long', 'short'] as const).map(
  (month) => new Intl.DateTimeFormat('en-GB', { day: 'numeric', month }),
) as [Intl.DateTimeFormat, Intl.DateTimeFormat];
const LONG = new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
const title = computed(() => {
  const [a, b] = [new Date(first.value * 1000), new Date(dayAfter(first.value, 6) * 1000)];
  // Where the buttons stand next to it, the months are short.
  const name = small.value || wide.value ? MONTH : BRIEF;
  return `${(a.getMonth() === b.getMonth() ? DAY : name).format(a)} to ${name.format(b)}`;
});
const weeks = computed(() => Math.round(daysTo(first.value, monday(now.value)) / 7));
const which = computed(() =>
  weeks.value === 0
    ? 'This week'
    : weeks.value === 1
      ? 'Next week'
      : weeks.value === -1
        ? 'Last week'
        : weeks.value > 0
          ? `In ${weeks.value} weeks`
          : `${-weeks.value} weeks ago`,
);
const on = (day: number) => classes.value.filter((one) => one.starts >= day && one.starts < dayAfter(day, 1));
/** On a phone the days that are over are only in the way, unless something happened on them. */
const days = computed(() =>
  Array.from({ length: 7 }, (_, i) => dayAfter(first.value, i)).filter((day) => day + DAY_LONG > now.value || on(day).length),
);

// ---- planning and moving --------------------------------------------------------------------------------------------------------------

const sheet = shallowRef<{ card?: ClassCard; at?: number } | null>(null);
const asked = shallowRef<{ card: ClassCard; starts: number; said: Free } | null>(null);

async function pulled(card: ClassCard, starts: number): Promise<void> {
  const said = await attempt(() => free(card, starts));
  if (!said) return;
  if (said.against.length) asked.value = { card, starts, said };
  else await move(card, starts, reload);
}
async function anyway(starts: number): Promise<void> {
  const { card } = asked.value!;
  asked.value = null;
  await move(card, starts, reload);
}
/** What is over can be read about, but not moved. */
function look(card: ClassCard): void {
  if (card.state === 'planned') sheet.value = { card };
}
async function done(): Promise<void> {
  sheet.value = null;
  await reload();
}
async function drop(card: ClassCard): Promise<void> {
  sheet.value = null;
  await cancel(card, reload);
}
const print = () => window.print();
</script>

<template>
  <header class="top">
    <div>
      <h1>{{ title }}</h1>
      <p class="soft">{{ which }}, {{ plan ? count(classes.length, 'class', 'classes') : '…' }}</p>
      <p class="school">{{ sessions.office?.school.name }}</p>
    </div>
    <div class="ways">
      <button type="button" class="btn light" aria-label="The week before" @click="go(-1)"><Icon name="before" /></button>
      <button type="button" class="btn light" :disabled="weeks === 0" @click="go(0)">This week</button>
      <button type="button" class="btn light" aria-label="The week after" @click="go(1)"><Icon name="next" /></button>
      <button type="button" class="btn light paper" aria-label="Print this week" title="Print this week" @click="print">
        <Icon name="print" />
      </button>
      <button type="button" class="btn" @click="sheet = {}"><Icon name="plus" />Plan a class</button>
    </div>
  </header>
  <p v-if="error" class="sheet-paper none">
    {{ error }} <button type="button" class="btn light tight" @click="reload">Try again</button>
  </p>

  <ul class="courses" aria-label="Look at one course only">
    <li v-for="one in courses" :key="one.id">
      <button type="button" :aria-pressed="only === one.id" @click="only = only === one.id ? 0 : one.id">
        <i :style="{ background: colour(one.slug) }" />{{ wide ? one.title : short(one.slug) }}
      </button>
    </li>
  </ul>

  <Grid
    v-if="!small"
    :classes="classes"
    :first="first"
    :now="now"
    :why="why"
    :only="only"
    :ask="(card, starts) => free(card, starts).then((said) => said.against)"
    @look="look"
    @plan="sheet = { at: $event }"
    @move="pulled"
  />
  <ol v-else class="days">
    <li v-for="day in days" :key="day" class="sheet-paper" :class="{ today: daysTo(day, now) === 0 }">
      <h2>
        {{ LONG.format(day * 1000) }}<span v-if="daysTo(day, now) === 0" class="tag">Today</span>
        <button
          v-if="day + DAY_LONG > now"
          type="button"
          :aria-label="`Plan a class on ${LONG.format(day * 1000)}`"
          @click="sheet = { at: moment(day, 18 * 60) }"
        >
          <Icon name="plus" />
        </button>
      </h2>
      <ul v-if="on(day).length">
        <li v-for="one in on(day)" :key="one.id">
          <button
            type="button"
            class="row"
            :class="{ over: one.state === 'over', aside: only && only !== one.course }"
            :disabled="one.state !== 'planned'"
            :style="{ '--paint': colour(one.slug) }"
            @click="look(one)"
          >
            <b class="numbers">{{ hour(one.starts) }}</b>
            <strong>{{ one.title }}</strong>
            <span v-if="one.state === 'on'" class="tag on">On now</span>
            <span class="soft small"
              >{{ one.in }}<template v-if="one.teacher">, {{ one.teacher }}</template
              >, {{ one.minutes }} min</span
            >
            <span v-for="reason in why.get(one.id)" :key="reason" class="reason small"
              ><Icon name="info" :size="16" />{{ reason }}</span
            >
          </button>
        </li>
      </ul>
    </li>
  </ol>

  <PlanSheet
    v-if="sheet"
    :card="sheet.card"
    :at="sheet.at"
    site="office"
    :courses="courses"
    @close="sheet = null"
    @done="done"
    @drop="drop"
  />
  <MoveSheet v-if="asked" v-bind="asked" @close="asked = null" @move="anyway" />
</template>

<style scoped>
.top {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px 20px;
  margin-bottom: 14px;
}
.school {
  display: none;
}
.ways {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.ways .btn[aria-label] {
  padding-inline: 10px;
}
.paper {
  margin-left: 8px;
}
.none {
  margin-bottom: 14px;
  padding: 18px;
}
.courses {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 6px;
  margin: 0 0 8px 40px;
}
.courses button {
  display: flex;
  align-items: center;
  gap: 7px;
  min-height: 30px;
  padding: 0 9px 0 6px;
  border-radius: 4px;
  font-size: var(--small);
}
.courses button:hover {
  background: rgb(255 255 255 / 0.5);
}
.courses [aria-pressed='true'] {
  background: var(--paper);
  font-weight: 650;
}
.courses i {
  width: 11px;
  height: 11px;
  border-radius: 2px;
}
.days {
  display: grid;
  gap: 10px;
}
.days > li {
  padding: 4px 14px;
}
.days h2 {
  display: flex;
  align-items: center;
  gap: 10px;
  min-height: 44px;
  font-size: 1.06rem;
}
.days h2 button {
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  margin: 0 -10px 0 auto;
  color: var(--low);
}
.days .today {
  border-color: var(--low);
}
.days ul {
  padding-bottom: 8px;
}
.row {
  display: grid;
  grid-template-columns: 50px minmax(0, 1fr) auto;
  gap: 0 8px;
  width: 100%;
  margin-top: 5px;
  padding: 8px 10px 8px 13px;
  border-radius: 4px;
  background: linear-gradient(90deg, var(--paint) 4px, color-mix(in oklab, var(--paint) 16%, #fff) 0);
  line-height: 1.35;
}
.row > .small {
  grid-column: 2 / -1;
}
.row.over {
  background: linear-gradient(90deg, var(--paint) 4px, color-mix(in oklab, var(--paint) 7%, #fff) 0);
}
.aside {
  opacity: 0.35;
}
.reason {
  display: flex;
  gap: 5px;
  font-weight: 600;
}
.reason svg {
  flex: none;
  margin-top: 2px;
}
@media (max-width: 799px) {
  .ways {
    width: 100%;
  }
  .ways .btn:last-child {
    flex: 1;
    padding-inline: 8px;
  }
  .paper {
    display: none;
  }
  .courses {
    flex-wrap: nowrap;
    margin: 0 calc(var(--gap) * -1) 12px;
    padding: 0 var(--gap);
    overflow-x: auto;
  }
  .courses button {
    min-height: 40px;
    white-space: nowrap;
  }
}
/* A week for the wall of the school. */
@page week {
  size: A4 landscape;
  margin: 10mm;
}
@media print {
  :global(main:has(.week)) {
    padding: 0;
  }
  .top,
  .courses {
    page: week;
    margin-bottom: 2mm;
    print-color-adjust: exact;
  }
  .ways,
  .top p {
    display: none;
  }
  .top .school {
    display: block;
  }
}
</style>
