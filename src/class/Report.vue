<script setup lang="ts">
// A class that is over, for the teacher: the board and the voice, and next to it who has heard how much of it.
import { computed, ref } from 'vue';
import { RouterLink } from 'vue-router';
import BoardView from '../board/BoardView.vue';
import type { Stroke } from '../board/ink';
import { useLoad } from '../lib/load';
import { clock, count, hour, percent, shortDate } from '../lib/say';
import type { Report } from '../lib/types';
import Icon from '../ui/Icon.vue';
import Sign from '../ui/Sign.vue';
import type { Attended } from './attend';
import Controls from './Controls.vue';
import Curve from './Curve.vue';
import Frame from './Frame.vue';
import Tallies from './Tallies.vue';
import Timeline, { type Mark } from './Timeline.vue';

const { room, id } = defineProps<{ room: Attended; id: number }>();
const { lesson, clock: times } = room;
// People go on listening after the class, so this page looks again once in a while.
const { data: report } = useLoad<Report>(() => `/api/teach/classes/${id}`, 15_000);
const page = ref<number | null>(null);
const captions = ref(false);
const boards = computed(() => (times.stamp, lesson.value.board.pages.length));
const lost = computed(() => {
  const groups: { at: number; many: number }[] = [];
  for (const at of report.value?.marks.lost ?? []) {
    const last = groups.at(-1);
    if (last && at - last.at < 9000) last.many++;
    else groups.push({ at, many: 1 });
  }
  return groups;
});
const marks = computed((): Mark[] => [
  ...lost.value.map(({ at, many }): Mark => ({ at, kind: 'lost', text: `${count(many, 'learner')} could not follow` })),
  ...(report.value?.marks.votes ?? []).map(({ at, text }): Mark => ({ at, kind: 'vote', text })),
  ...(report.value?.marks.asked ?? []).map(({ at, name, text }): Mark => ({ at, kind: 'ask', text: `${name}: ${text}` })),
]);
const present = computed(() => report.value?.register.filter((one) => one.live >= 0.5).length ?? 0);
const enough = computed(() => report.value?.register.filter((one) => one.heard >= 0.8).length ?? 0);
const touch = (stroke: Stroke | undefined) => stroke && room.listen(stroke.from);
</script>

<template>
  <Frame
    back="/teach"
    :title="report?.title ?? ''"
    :sub="report ? `${report.in}, ${shortDate(report.starts)}, ${hour(report.starts)}` : ''"
  >
    <template #top>
      <RouterLink :to="`/teach/classes/${id}/notes`" class="btn light tight"><Icon name="print" :size="18" />Notes</RouterLink>
    </template>
    <template v-if="room.mode.value === 'tape'">
      <BoardView
        :lesson="lesson"
        :now="room.here"
        :still="room.cover.value !== null"
        :page="page"
        :captions="captions && room.worded.value"
        label="The board of this class"
        @touch="touch"
      />
      <div class="below">
        <Controls
          :room="room"
          :captions="captions"
          :page="page"
          :boards="boards"
          @captions="captions = $event"
          @page="page = $event"
        />
        <Timeline :lesson="lesson" :now="times.now" :long="times.long" :marks="marks" :stamp="times.stamp" @seek="room.seek" />
      </div>
    </template>
    <p v-else class="sheet-paper none">{{ room.error.value || 'The class is being loaded.' }}</p>

    <template v-if="report" #side>
      <div class="sheet-paper say">
        <dl>
          <div>
            <dt>were there</dt>
            <dd class="numbers">
              {{ present }} <small>of {{ report.learners }}</small>
            </dd>
          </div>
          <div>
            <dt>have heard enough</dt>
            <dd class="numbers">
              {{ enough }} <small>of {{ report.learners }}</small>
            </dd>
          </div>
        </dl>
        <Curve v-if="report.curve.length > 2" :curve="report.curve" :most="report.most" @seek="room.seek" />
      </div>
      <div v-if="lost.length" class="sheet-paper say">
        <h2>Where they could not follow</h2>
        <ul class="lost">
          <li v-for="one in lost" :key="one.at">
            <button type="button" class="btn light tight numbers" @click="room.listen(Math.max(0, one.at - 6000))">
              <Icon name="play" :size="15" />{{ clock(one.at) }}
            </button>
            {{ count(one.many, 'learner') }}
          </li>
        </ul>
      </div>
      <div v-for="vote in report.marks.votes" :key="vote.at" class="sheet-paper say">
        <h2>{{ vote.text }}</h2>
        <Tallies :vote="vote" />
      </div>
      <div v-if="report.marks.asked.length" class="sheet-paper say">
        <h2>Questions</h2>
        <ul class="asked">
          <li v-for="(one, i) in report.marks.asked" :key="i">
            {{ one.text }} <span class="soft small">{{ one.name }}{{ one.done ? '' : ', not answered yet' }}</span>
          </li>
        </ul>
      </div>
      <div class="sheet-paper say">
        <h2>Who has heard how much</h2>
        <ul class="register">
          <li v-for="one in report.register" :key="one.id">
            <Sign :name="one.sign" :size="28" /><span>{{ one.name }}</span>
            <i :class="{ enough: one.heard >= 0.8 }"><b :style="{ width: percent(one.heard) }" /></i>
            <span class="numbers">{{ percent(one.heard) }}</span>
          </li>
        </ul>
        <p class="soft small">Listening to the recording counts like being there. With 80% a class counts for the certificate.</p>
      </div>
    </template>
  </Frame>
</template>

<style scoped>
.below {
  display: grid;
  gap: 8px;
  margin-top: 14px;
}
.none {
  padding: 24px;
}
.say {
  display: grid;
  gap: 14px;
  padding: 16px 17px;
}
dl {
  display: flex;
  gap: 26px;
  margin: 0;
}
dl div {
  display: flex;
  flex-direction: column-reverse;
}
dt {
  color: var(--soft);
  font-size: var(--small);
}
dd {
  margin: 0;
  font: 560 1.7rem/1.1 var(--display);
}
dd small {
  font: 400 1rem var(--text);
}
.lost,
.asked {
  display: grid;
  gap: 8px;
}
.lost li {
  display: flex;
  align-items: center;
  gap: 10px;
}
.register {
  display: grid;
  gap: 5px;
}
.register li {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) 70px 42px;
  align-items: center;
  gap: 9px;
  font-size: 0.9375rem;
}
.register li > span:nth-child(2) {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.register i {
  height: 7px;
  border-radius: 2px;
  background: var(--wall-deep);
}
.register b {
  display: block;
  height: 100%;
  border-radius: 2px;
  background: #7fa79b;
}
.register .enough b {
  background: var(--low);
}
.register .numbers {
  text-align: right;
}
</style>
