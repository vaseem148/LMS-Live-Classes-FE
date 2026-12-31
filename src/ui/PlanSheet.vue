<script setup lang="ts">
// When a class is. The server says whom it would keep from another one, before anybody has written it into a calendar.
import { computed, reactive, ref, watch } from 'vue';
import { get, post, put, why } from '../lib/api';
import { note } from '../lib/notes';
import { clash, day, hour } from '../lib/say';
import type { ClassCard, Clash, Site } from '../lib/types';
import Icon from './Icon.vue';
import Sheet from './Sheet.vue';

const {
  card,
  course,
  at,
  lessons = [],
  site = 'teach',
  courses = [],
} = defineProps<{
  card?: ClassCard;
  course?: number;
  /** When a new class begins, if somebody has pointed at a place in the timetable. */
  at?: number;
  lessons?: { id: number; title: string }[];
  site?: Exclude<Site, 'learn'>;
  /** The office can plan for every course, and a teacher for the one they are looking at. */
  courses?: { id: number; title: string; titles: { id: number; title: string }[] }[];
}>();
const emit = defineEmits<{ close: []; done: [id: number]; drop: [card: ClassCard] }>();

const two = (n: number) => String(n).padStart(2, '0');
const local = (at: number) => {
  const d = new Date(at * 1000);
  return {
    date: `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`,
    time: `${two(d.getHours())}:${two(d.getMinutes())}`,
  };
};
/** The next full hour. */
const soon = () => Math.ceil(Date.now() / 3_600_000 + 0.1) * 3600;
const plan = reactive({
  course: card?.course ?? course ?? courses[0]?.id ?? 0,
  lesson: card?.lesson ?? null,
  title: card?.title ?? '',
  minutes: card?.minutes ?? 45,
  ...local(card?.starts ?? at ?? soon()),
});
const starts = computed(() => new Date(`${plan.date}T${plan.time}`).getTime() / 1000);
const [error, busy] = [ref(''), ref(false)];
const about = computed(() => courses.find((one) => one.id === plan.course)?.titles ?? lessons);
function named(): void {
  const lesson = about.value.find((one) => one.id === plan.lesson);
  if (lesson) plan.title = lesson.title;
}

/** Only the office can ask for the free hours of a course. */
const free = ref<{ against: Clash[]; free: number[] } | null>(null);
watch(
  [starts, () => plan.minutes, () => plan.course],
  () => {
    if (site !== 'office' || !starts.value) return;
    const q = new URLSearchParams({ course: String(plan.course), starts: String(starts.value), minutes: String(plan.minutes) });
    if (card) q.set('class', String(card.id));
    get<{ against: Clash[]; free: number[] }>(`/api/office/free?${q}`).then(
      (found) => (free.value = found),
      () => (free.value = null),
    );
  },
  { immediate: true },
);

async function save(): Promise<void> {
  [busy.value, error.value] = [true, ''];
  const { title, minutes, course: which, lesson } = plan;
  try {
    const said = card
      ? await put<{ id?: number; against: Clash[] }>(`/api/${site}/classes/${card.id}`, {
          course: which,
          title,
          minutes,
          starts: starts.value,
        })
      : await post<{ id?: number; against: Clash[] }>(`/api/${site}/classes`, {
          course: which,
          lesson,
          title,
          minutes,
          starts: starts.value,
        });
    note(said.against.length ? `It is in the timetable, but ${clash(said.against[0]!)}` : 'It is in the timetable.');
    emit('done', said.id ?? card!.id);
  } catch (problem) {
    error.value = why(problem);
  } finally {
    busy.value = false;
  }
}
watch(
  () => plan.course,
  () => {
    const first = about.value[0];
    if (!card && first) [plan.lesson, plan.title] = [first.id, first.title];
  },
  { immediate: true },
);
</script>

<template>
  <Sheet :title="card ? 'Move the class' : 'Plan a class'" side :wide="460" @close="emit('close')">
    <form id="plan" @submit.prevent="save">
      <label v-if="!card && courses.length" class="field">
        <span>Course</span>
        <select v-model="plan.course">
          <option v-for="one in courses" :key="one.id" :value="one.id">{{ one.title }}</option>
        </select>
      </label>
      <label v-if="!card && about.length" class="field">
        <span>Lesson</span>
        <select v-model="plan.lesson" @change="named">
          <option v-for="one in about" :key="one.id" :value="one.id">{{ one.title }}</option>
          <option :value="null">Something else</option>
        </select>
      </label>
      <label class="field"><span>Title</span><input v-model="plan.title" type="text" maxlength="80" required /></label>
      <div class="when">
        <label class="field"><span>Day</span><input v-model="plan.date" type="date" required /></label>
        <label class="field"><span>Begins</span><input v-model="plan.time" type="time" required /></label>
        <label class="field"
          ><span>Minutes</span><input v-model.number="plan.minutes" type="number" min="5" max="180" step="5" required
        /></label>
      </div>
      <template v-if="free">
        <ul v-if="free.against.length" class="against">
          <li v-for="one in free.against" :key="one.class"><Icon name="info" :size="18" />{{ clash(one) }}</li>
        </ul>
        <p v-else class="fine"><Icon name="check" :size="18" />Nobody has another class then.</p>
        <div v-if="free.against.length && free.free.length">
          <p class="soft small">Free for everybody:</p>
          <div class="free">
            <button
              v-for="time in free.free.slice(0, 6)"
              :key="time"
              type="button"
              class="btn light tight numbers"
              @click="Object.assign(plan, local(time))"
            >
              {{ day(time) }}, {{ hour(time) }}
            </button>
          </div>
        </div>
      </template>
      <p v-if="error" class="wrong" role="alert">{{ error }}</p>
    </form>
    <template #foot>
      <button v-if="card && site === 'office'" type="button" class="btn bare drop" @click="emit('drop', card)">
        <Icon name="bin" :size="18" />Cancel the class
      </button>
      <button type="button" class="btn light" @click="emit('close')">Never mind</button>
      <button form="plan" class="btn" :disabled="busy">{{ card ? 'Move it' : 'Plan it' }}</button>
    </template>
  </Sheet>
</template>

<style scoped>
form {
  display: grid;
  gap: 16px;
}
.when {
  display: grid;
  grid-template-columns: 1.4fr 1fr 0.9fr;
  gap: 10px;
}
.against {
  display: grid;
  gap: 8px;
  padding: 11px 13px;
  border-radius: 5px;
  background: var(--mark-pale);
}
.against li,
.fine {
  display: flex;
  gap: 8px;
  line-height: 1.4;
}
.fine {
  color: var(--right);
}
.free {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 6px;
}
.wrong,
.drop {
  color: var(--wrong);
}
.drop {
  margin-right: auto;
}
@media (max-width: 479px) {
  .drop {
    flex-basis: 100%;
    justify-content: flex-start;
  }
}
</style>
