<script setup lang="ts">
// One person: what they are in, how far they are, and their account.
import { computed, ref, watch } from 'vue';
import { post } from '../lib/api';
import { useLoad } from '../lib/load';
import { attempt } from '../lib/notes';
import { ago, count, date, day } from '../lib/say';
import type { OfficeCourse, PersonPage, PersonRow, Progress, Slip } from '../lib/types';
import Bar from '../ui/Bar.vue';
import Icon from '../ui/Icon.vue';
import Sheet from '../ui/Sheet.vue';
import Sign from '../ui/Sign.vue';
import Mark from './Mark.vue';
import Slips from './Slips.vue';

const { row, courses } = defineProps<{ row: PersonRow; courses: OfficeCourse[] }>();
const emit = defineEmits<{
  close: [];
  rename: [name: string];
  open: [open: boolean];
  into: [courses: number[]];
  teach: [course: OfficeCourse, on: boolean];
}>();

const { data: page, error, reload } = useLoad<PersonPage>(() => `/api/office/people/${row.id}`);
watch(() => row, reload);
const name = ref(row.name);
watch(
  () => row.name,
  (new_) => (name.value = new_),
);
const learner = computed(() => row.site === 'learn');
const inside = (course: OfficeCourse) => row.courses.includes(course.id);
const way = (course: OfficeCourse): Progress | undefined => page.value?.courses.find((one) => one.id === course.id)?.progress;

function tick(course: OfficeCourse): void {
  if (!learner.value) emit('teach', course, !inside(course));
  else emit('into', inside(course) ? row.courses.filter((id) => id !== course.id) : [...row.courses, course.id]);
}
function steps(p: Progress): string {
  const said = [`${p.done} of ${count(p.lessons, 'lesson')}`];
  if (p.classes) said.push(`${p.heard} of ${count(p.classes, 'class', 'classes')} heard`);
  if (p.test !== null) said.push(`${p.test} points`);
  return said.join(', ');
}
/** What happened, by day, the newest first. */
const past = computed(() => {
  const days: { day: string; answers: number; lines: string[] }[] = [];
  for (const { at, what, title, count: many } of page.value?.past ?? []) {
    const name = day(at);
    if (days.at(-1)?.day !== name) days.push({ day: name, answers: 0, lines: [] });
    const today = days.at(-1)!;
    if (what === 'answers') today.answers += many;
    else if (what === 'test') today.lines.push(`Took the test of “${title}”: ${many} points`);
    else today.lines.push(what === 'certificate' ? `Got the certificate for “${title}”` : `Heard the class “${title}”`);
  }
  for (const one of days) if (one.answers) one.lines.push(`Answered ${count(one.answers, 'question')}`);
  return days.slice(0, 7);
});

const [asking, busy, slips] = [ref(false), ref(false), ref<Slip[]>([])];
async function password(): Promise<void> {
  busy.value = true;
  const made = await attempt(() => post<{ slips: Slip[] }>(`/api/office/people/${row.id}/password`));
  [busy.value, asking.value] = [false, false];
  if (made) slips.value = made.slips;
}
const print = () => window.print();
</script>

<template>
  <Sheet :title="row.name" side :wide="520" @close="emit('close')">
    <div class="person">
      <div class="top">
        <Sign :name="row.sign" :size="54" />
        <p>
          <b>{{ learner ? 'Learner' : 'Teacher' }}</b><template v-if="!row.open">, <b class="shut">account closed</b></template
          ><br />
          ID <b>{{ row.login }}</b><br />
          <span class="soft"
            >{{ row.seen ? `Here ${ago(row.seen)}` : 'Never signed in' }}, account since {{ date(row.made) }}</span
          >
        </p>
      </div>

      <form class="name" @submit.prevent="emit('rename', name)">
        <label class="field"
          ><span>Name</span><input v-model="name" type="text" required maxlength="48" autocomplete="off" spellcheck="false"
        /></label>
        <button v-if="name.trim() !== row.name" class="btn">Save</button>
      </form>

      <section>
        <h3>{{ learner ? 'Courses' : 'Teaches' }}</h3>
        <ul class="courses">
          <li v-for="one in courses" :key="one.id">
            <label
              ><input type="checkbox" :checked="inside(one)" @click.prevent="tick(one)" /><Mark
                :slug="one.slug"
                :title="one.title"
                long
            /></label>
            <template v-if="learner && way(one)">
              <Bar :part="way(one)!.way" :label="`${one.title}, ${Math.round(way(one)!.way * 100)}% of the way`" />
              <span class="soft small numbers">
                {{ steps(way(one)!)
                }}<template v-if="way(one)!.certificate"
                  >,
                  <RouterLink :to="{ path: '/office/certificates', query: { find: way(one)!.certificate } }"
                    >certificate</RouterLink
                  ></template
                >
              </span>
            </template>
            <span v-else-if="!learner && one.teacher !== row.id" class="soft small">{{
              one.teacherName ?? 'Nobody teaches it'
            }}</span>
          </li>
        </ul>
      </section>

      <section v-if="past.length">
        <h3>Lately</h3>
        <dl class="past">
          <template v-for="one in past" :key="one.day">
            <dt class="soft">{{ one.day }}</dt>
            <dd>
              <p v-for="line in one.lines" :key="line">{{ line }}</p>
            </dd>
          </template>
        </dl>
      </section>
      <p v-else-if="error" class="wrong">{{ error }}</p>

      <section class="account">
        <h3>Account</h3>
        <template v-if="slips.length">
          <p>The old password is dead. This slip is the only place where the new one can be read.</p>
          <Slips :slips="slips" :site="row.site" />
          <button type="button" class="btn" @click="print"><Icon name="print" />Print the slip</button>
        </template>
        <template v-else-if="asking">
          <p>The old password stops working at once, on every device.</p>
          <div>
            <button type="button" class="btn" :disabled="busy" @click="password">Make a new one</button>
            <button type="button" class="btn light" @click="asking = false">Never mind</button>
          </div>
        </template>
        <template v-else>
          <p class="soft">
            {{
              !row.open
                ? 'Nobody can sign in with it. Everything this person did is still here.'
                : row.fresh
                  ? 'The password is still the one from the slip.'
                  : 'The password is one of their own. Not even the office can see it.'
            }}
          </p>
          <div>
            <button v-if="row.open" type="button" class="btn light" @click="asking = true">
              <Icon name="lock" :size="18" />New password
            </button>
            <button type="button" class="btn" :class="row.open ? 'bare shut' : ''" @click="emit('open', !row.open)">
              {{ row.open ? 'Close the account' : 'Open it again' }}
            </button>
          </div>
        </template>
      </section>
    </div>
  </Sheet>
</template>

<style scoped>
.person {
  display: grid;
  gap: 24px;
}
.top {
  display: flex;
  gap: 14px;
  line-height: 1.45;
}
.name {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: end;
  gap: 10px;
}
.name .field:only-child {
  grid-column: 1 / -1;
}
h3 {
  margin-bottom: 6px;
}
.courses li {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 128px;
  align-items: center;
  gap: 0 16px;
  padding: 7px 0;
  border-bottom: 1px solid var(--rule);
}
.courses li:last-child {
  border-bottom: 0;
}
.courses label {
  display: flex;
  align-items: center;
  gap: 10px;
  min-height: 28px;
  line-height: 1.3;
  cursor: pointer;
}
.courses li > .small {
  grid-column: 1 / -1;
  padding-left: 29px;
}
.past {
  display: grid;
  grid-template-columns: minmax(92px, auto) minmax(0, 1fr);
  gap: 6px 16px;
  margin: 0;
  line-height: 1.4;
}
.past dd {
  margin: 0;
}
.account {
  display: grid;
  justify-items: start;
  gap: 11px;
  padding-top: 20px;
  border-top: 1px solid var(--edge);
}
.account h3 {
  margin: 0;
}
.account > div {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.account .slips {
  width: 100%;
}
.shut,
.wrong {
  color: var(--wrong);
}
@media (max-width: 559px) {
  .courses li {
    grid-template-columns: minmax(0, 1fr) 84px;
  }
}
</style>
