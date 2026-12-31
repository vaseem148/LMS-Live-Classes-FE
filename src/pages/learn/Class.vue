<script setup lang="ts">
import { computed, onScopeDispose, ref, shallowRef, watch } from 'vue';
import { RouterLink, useRoute, useRouter } from 'vue-router';
import BoardView from '../../board/BoardView.vue';
import type { Stroke } from '../../board/ink';
import { useClass } from '../../class/attend';
import Controls from '../../class/Controls.vue';
import Frame from '../../class/Frame.vue';
import { Mic, NoVoice } from '../../sound/mic';
import { SOUND } from '../../sound/track';
import Tallies from '../../class/Tallies.vue';
import Timeline, { type Mark } from '../../class/Timeline.vue';
import VoteCard from '../../class/VoteCard.vue';
import Waiting from '../../class/Waiting.vue';
import { useNow } from '../../lib/load';
import { note } from '../../lib/notes';
import { atTime, clock, count, daysTo, hour, percent } from '../../lib/say';
import { sessions } from '../../lib/session';
import Bar from '../../ui/Bar.vue';
import Icon from '../../ui/Icon.vue';
import Sign from '../../ui/Sign.vue';

const id = Number(useRoute().params.id);
const router = useRouter();
const room = useClass('learn', id);
const { card, mode, lesson, view, state, teacher, clock: times, marks, heard, share } = room;
const me = computed(() => sessions.learn?.me.id ?? null);

const captions = ref(localStorage.getItem('sabbura.words') !== 'no');
function words(on: boolean): void {
  captions.value = on;
  localStorage.setItem('sabbura.words', on ? 'yes' : 'no');
}
const page = ref<number | null>(null);
const boards = computed(() => (times.stamp, lesson.value.board.pages.length));

function touch(stroke: Stroke | undefined): void {
  if (!stroke) return;
  room.listen(stroke.from);
  if (mode.value === 'live' && times.edge - stroke.from > 4000) note(`Back to ${clock(stroke.from)}. You will catch up again.`);
}

const events = computed((): Mark[] => {
  void times.stamp;
  const all: Mark[] = [];
  const known = marks.value;
  const now = view.value;
  const reached = (at: number) => mode.value !== 'live' || at <= times.now + 2000;
  for (const vote of known?.votes ?? (now?.vote ? [now.vote] : []))
    if (reached(vote.at)) all.push({ at: vote.at, kind: 'vote', text: `Vote: ${vote.text}` });
  for (const asked of known?.asked ?? now?.asked.map(([, one]) => one) ?? [])
    if (reached(asked.at)) all.push({ at: asked.at, kind: 'ask', text: `${asked.name} asks: ${asked.text}` });
  lesson.value.board.turns.slice(1).forEach(({ at, page: n }) => all.push({ at, kind: 'board', text: `Board ${n + 1}` }));
  return all;
});

/** Whoever is late hears the question after the others have voted. Then it is still worth thinking about. */
const own = ref<{ at: number; pick: number } | null>(null);
const alone = computed(() => {
  const real = view.value?.vote;
  return !!real && real.stage === 'shut' && real.picked === null && times.now < real.since - 1500;
});
const vote = computed(() => {
  const real = view.value?.vote;
  if (!real || (alone.value && times.now < real.at - 1000)) return null;
  const mine = own.value?.at === real.at ? own.value.pick : null;
  if (alone.value) return { ...real, stage: 'first' as const, picked: mine };
  return real.picked === null && mine !== null ? { ...real, picked: mine } : real;
});
function pick(n: number): void {
  if (alone.value) own.value = { at: view.value!.vote!.at, pick: n };
  else room.say({ pick: n });
}
const questions = computed(() =>
  (view.value?.asked ?? []).filter(([, one]) => one.id === me.value || one.at <= times.now + 2000),
);

// ---- what a learner can say ---------------------------------------------------------------------------------------------------------------

const up = computed(() => !!view.value?.hands.some((one) => one.id === me.value));
const speaks = computed(() => view.value?.word?.id === me.value);
const place = computed(() => (view.value?.hands.findIndex((one) => one.id === me.value) ?? -1) + 1);
const lost = ref(false);
const question = ref('');
function sayLost(): void {
  room.say('lost');
  lost.value = true;
  setTimeout(() => (lost.value = false), 12_000);
}
function ask(): void {
  const text = question.value.trim();
  if (!text) return;
  room.say({ ask: text });
  question.value = '';
}

/** Whoever has the word may switch on the microphone, and the others hear it like the teacher. */
const mic = shallowRef<Mic | null>(null);
const level = ref(0);
let meter: ReturnType<typeof setInterval> | undefined;
async function speak(): Promise<void> {
  const line = room.line.value!;
  line.ask(room.GUEST);
  lesson.value.player.tape.muted.add(lesson.value.guest);
  try {
    mic.value = await Mic.open(
      () => line.now(),
      (at, body) => {
        if (!line.writes(room.GUEST)) return;
        line.lanes[room.GUEST]!.write(at, SOUND, body);
        lesson.value.read(room.GUEST, line.lanes[room.GUEST]!);
      },
    );
    meter = setInterval(() => {
      level.value = mic.value?.level ?? 0;
      if (!speaks.value) quiet();
    }, 80);
  } catch (error) {
    note(error instanceof NoVoice ? error.message : 'The microphone does not work.', { bad: true });
  }
}
function quiet(): void {
  clearInterval(meter);
  mic.value?.close();
  mic.value = null;
  lesson.value.player.tape.muted.delete(lesson.value.guest);
}
onScopeDispose(quiet);

// ---- how it goes ---------------------------------------------------------------------------------------------------------------------------

const now = useNow();
/** A few seconds are nobody's business. Whoever was late stays it until the class is reached. */
const late = ref(false);
watch(
  () => (mode.value === 'live' ? times.behind : 0),
  (behind) => (late.value = behind > (late.value ? 2500 : 9000)),
);
const meets = computed(() => {
  const end = card.value ? card.value.starts + card.value.minutes * 60 : 0;
  if (!late.value || !times.meets) return null;
  return Number.isFinite(times.meets) && (card.value?.prepared || times.meets < end + 600) ? times.meets : null;
});
const course = computed(() => (card.value ? `/learn/courses/${card.value.course}` : '/learn'));
const sub = computed(() => (card.value ? [card.value.in, card.value.teacher].filter(Boolean).join(', ') : ''));
</script>

<template>
  <Frame :back="course" :title="card?.title ?? 'Class'" :sub="sub">
    <template #top>
      <span v-if="mode === 'live'" class="tag on">On now</span>
      <RouterLink v-if="mode === 'tape'" :to="`/learn/classes/${id}/notes`" class="btn light tight"
        ><Icon name="print" :size="18" />Notes</RouterLink
      >
    </template>

    <div v-if="mode === 'gone'" class="alone sheet-paper">
      <h2>You cannot go in</h2>
      <p>{{ room.error.value }}</p>
      <RouterLink class="btn" to="/learn">Back to Today</RouterLink>
    </div>
    <Waiting v-else-if="mode === 'planned' && card" :card="card" />
    <template v-else>
      <BoardView
        :key="mode === 'tape' ? lesson.version : 0"
        :lesson="lesson"
        :now="room.here"
        :still="room.cover.value !== null"
        :page="page"
        :captions="captions && room.worded.value"
        :label="`The board of the class ${card?.title ?? ''}`"
        @touch="touch"
      />
      <div class="below">
        <Controls :room="room" :captions="captions" :page="page" :boards="boards" @captions="words" @page="page = $event" />
        <Timeline
          :lesson="lesson"
          :now="times.now"
          :long="times.long"
          :edge="mode === 'live' ? times.edge : null"
          :heard="heard"
          :marks="events"
          :stamp="times.stamp"
          @seek="room.seek"
        />
      </div>
    </template>

    <template v-if="mode === 'planned' && card" #side>
      <div class="sheet-paper say early">
        <template v-if="card.starts > now">
          <h2>It begins {{ atTime(card.starts, now) }}</h2>
          <p v-if="card.starts - now < 3600" class="left numbers">{{ clock((card.starts - now) * 1000) }}</p>
          <p v-else class="soft">
            That is in
            {{
              daysTo(card.starts, now) > 1
                ? count(daysTo(card.starts, now), 'day')
                : count(Math.round((card.starts - now) / 3600), 'hour')
            }}.
          </p>
        </template>
        <h2 v-else>The teacher is not here yet</h2>
        <p v-if="card.starts - now < 3600">You can stay on this page. The door opens by itself.</p>
        <RouterLink v-if="card.lesson" class="btn light" :to="`/learn/lessons/${card.lesson}`"
          ><Icon name="book" />Read the lesson before</RouterLink
        >
      </div>
    </template>
    <template v-else-if="mode === 'live' || mode === 'tape'" #side>
      <div v-if="late" class="late">
        <h2 class="numbers">{{ clock(times.behind) }} behind</h2>
        <p v-if="meets">
          You hear everything a little faster, and are with the class at <b class="numbers">{{ hour(meets) }}</b>. Nothing is left
          out.
        </p>
        <p v-else>The class will be over before you are there. You can listen to the end of it afterwards.</p>
        <button type="button" class="btn light tight" @click="room.seek(times.edge)">
          Leave it out and go to where they are
        </button>
      </div>
      <p v-if="state === 'broken'" class="sheet-paper say wait">
        <Icon name="again" /> The line is broken. Nothing is lost: what you miss now comes later.
      </p>
      <p v-else-if="mode === 'live' && !teacher" class="sheet-paper say wait">
        <Icon name="clock" /> The teacher is not at the board at the moment.
      </p>

      <template v-if="mode === 'live' && view">
        <div v-if="vote" class="sheet-paper say" :class="{ loud: vote.stage !== 'shut' }">
          <VoteCard :vote="vote" :here="view.here" :alone="alone" @pick="pick" @say="room.say({ say: $event })" />
        </div>
        <div v-if="speaks" class="sheet-paper say word">
          <h2>You have the word</h2>
          <template v-if="mic">
            <div class="level"><i :style="{ width: `${Math.max(0, level * 1.3 - 0.3) * 100}%` }" /></div>
            <p class="soft">Everybody can hear you.</p>
            <button type="button" class="btn light" @click="quiet"><Icon name="micoff" />Switch off the microphone</button>
          </template>
          <button v-else type="button" class="btn" @click="speak"><Icon name="mic" />Speak</button>
        </div>
        <div class="sheet-paper say acts">
          <div class="two">
            <button
              type="button"
              class="btn"
              :class="{ light: !up }"
              :aria-pressed="up"
              :disabled="speaks"
              @click="room.say({ hand: !up })"
            >
              <Icon name="raise" />{{ up ? (place > 1 ? `Raised, ${place - 1} before you` : 'Raised') : 'Raise' }}
            </button>
            <button type="button" class="btn light" :disabled="lost" @click="sayLost">
              <Icon name="lost" />{{ lost ? 'The teacher knows' : 'I am lost' }}
            </button>
          </div>
          <form @submit.prevent="ask">
            <input v-model="question" type="text" maxlength="280" aria-label="Your question" placeholder="Ask something" />
            <button class="btn light" aria-label="Send"><Icon name="right" /></button>
          </form>
          <ul v-if="questions.length" class="asked">
            <li v-for="[n, one] in questions" :key="n">
              <button type="button" class="numbers" @click="room.seek(one.at)">{{ clock(one.at) }}</button>
              <p>
                {{ one.text }}
                <span class="soft small">{{ one.id === me ? 'You' : one.name }}{{ one.done ? ', answered' : '' }}</span>
              </p>
            </li>
          </ul>
          <p class="soft small numbers">
            {{ count(view.here, 'learner') }} here<template v-if="view.word && !speaks"
              >. {{ view.word.name }} has the word</template
            >
          </p>
        </div>
        <ul v-if="view.hands.length || (view.word && !speaks)" class="hands" aria-label="Raised">
          <li v-if="view.word && !speaks" class="speaking"><Sign :name="view.word.sign" :size="34" />{{ view.word.name }}</li>
          <li v-for="one in view.hands" :key="one.id"><Sign :name="one.sign" :size="34" />{{ one.name }}</li>
        </ul>
        <p v-if="card?.prepared" class="soft small honest">
          This teacher was recorded, and the class runs by the clock, again and again. Votes and questions work, but nobody will
          call you up.
        </p>
      </template>

      <template v-if="mode === 'tape'">
        <div class="sheet-paper say">
          <h2>{{ view ? 'The class is over' : 'Touch any line' }}</h2>
          <p>
            {{ view ? 'You can go on listening.' : '' }} Touch something on the board, and you hear what was said while it was
            written.
          </p>
          <div v-if="share !== null">
            <p class="share">
              <span>Heard by you</span><b class="numbers">{{ percent(share) }}</b>
            </p>
            <Bar :part="share" :goal="0.8" label="Heard" />
            <p class="soft small">
              {{ share >= 0.8 ? 'It counts for your certificate.' : 'With 80% it counts for your certificate.' }}
            </p>
          </div>
        </div>
        <div v-for="one in marks?.votes ?? []" :key="one.at" class="sheet-paper say">
          <h3>{{ one.text }}</h3>
          <Tallies :vote="one" />
          <button type="button" class="btn bare tight back" @click="room.listen(one.at)">
            <Icon name="play" :size="16" />Listen from {{ clock(one.at) }}
          </button>
        </div>
        <div v-if="marks?.asked.length" class="sheet-paper say">
          <h3>Questions in this class</h3>
          <ul class="asked">
            <li v-for="(one, i) in marks.asked" :key="i">
              <button type="button" class="numbers" @click="room.listen(one.at)">{{ clock(one.at) }}</button>
              <p>
                {{ one.text }} <span class="soft small">{{ one.name }}</span>
              </p>
            </li>
          </ul>
        </div>
        <button v-if="card?.lesson" type="button" class="btn light" @click="router.push(`/learn/lessons/${card.lesson}`)">
          <Icon name="book" />Go on with the lesson
        </button>
      </template>
    </template>
  </Frame>
</template>

<style scoped>
.below {
  display: grid;
  gap: 8px;
  margin-top: 10px;
}
.late {
  display: grid;
  gap: 8px;
  padding: 15px 18px 17px;
  border-radius: 6px;
  background: var(--mark);
}
.late .btn {
  justify-self: start;
  margin-top: 4px;
}
.alone {
  display: grid;
  justify-items: start;
  gap: 12px;
  max-width: 520px;
  margin: 12vh auto 0;
  padding: 26px;
}
.say {
  display: grid;
  gap: 13px;
  padding: 17px 18px;
}
.say h3 {
  line-height: 1.3;
}
.early {
  justify-items: start;
}
.early .left {
  color: var(--low);
  font: 560 3.4rem/1 var(--display);
}
.loud {
  border-color: transparent;
  box-shadow: 0 0 0 3px var(--mark);
}
.wait {
  grid-template-columns: auto minmax(0, 1fr);
  background: var(--mark-pale);
}
.word {
  box-shadow: 0 0 0 3px var(--low);
}
.level {
  height: 8px;
  border-radius: 2px;
  background: var(--wall);
}
.level i {
  display: block;
  height: 100%;
  border-radius: 2px;
  background: var(--right);
}
.two {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
}
.two .btn {
  padding-inline: 8px;
  white-space: normal;
}
form {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 8px;
}
.asked {
  display: grid;
  gap: 9px;
}
.asked li {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  gap: 10px;
  line-height: 1.4;
}
.asked button {
  align-self: start;
  padding: 1px 6px;
  border-radius: 4px;
  background: var(--wall);
  color: var(--line);
  font-size: var(--small);
  font-weight: 600;
}
.asked button:hover {
  background: var(--wall-deep);
}
.hands {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 14px;
}
.hands li {
  display: flex;
  align-items: center;
  gap: 8px;
}
.speaking {
  font-weight: 650;
}
.honest {
  padding: 0 4px;
}
.share {
  display: flex;
  justify-content: space-between;
  margin-bottom: 5px;
}
.back {
  justify-self: start;
  margin-left: -8px;
}
</style>
