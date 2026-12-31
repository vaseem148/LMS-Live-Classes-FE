<script setup lang="ts">
// A prepared class, seen by its teacher. The recording does everything, so there is nothing to do but to look.
import { computed, ref } from 'vue';
import BoardView from '../board/BoardView.vue';
import { clock, count } from '../lib/say';
import Sign from '../ui/Sign.vue';
import type { Attended } from './attend';
import Controls from './Controls.vue';
import Frame from './Frame.vue';
import Tallies from './Tallies.vue';
import Timeline from './Timeline.vue';

const { room } = defineProps<{ room: Attended }>();
const { card, lesson, view, clock: times } = room;
const captions = ref(true);
const page = ref<number | null>(null);
const boards = computed(() => (times.stamp, lesson.value.board.pages.length));
const now = () => lesson.value.player.now();
</script>

<template>
  <Frame back="/teach" :title="card?.title ?? ''" :sub="card?.in ?? ''">
    <template #top><span class="tag on">On now</span></template>
    <BoardView
      :lesson="lesson"
      :now="now"
      :page="page"
      :captions="captions && room.worded.value"
      label="The board of this class"
      @touch="(stroke) => stroke && room.listen(stroke.from)"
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
      <Timeline :lesson="lesson" :now="times.now" :long="times.long" :edge="times.edge" :stamp="times.stamp" @seek="room.seek" />
    </div>
    <template v-if="view" #side>
      <p class="sheet-paper say">
        This class was recorded. It runs by the clock, so that somebody is always teaching in a school for trying out. To write on
        the board yourself, plan a class and open it.
      </p>
      <div v-if="view.vote" class="sheet-paper say">
        <h3>{{ view.vote.text }}</h3>
        <Tallies :vote="view.vote" />
      </div>
      <div v-if="view.asked.length" class="sheet-paper say">
        <h3>Questions</h3>
        <p v-for="[n, one] in view.asked" :key="n">
          {{ one.text }} <span class="soft small">{{ one.name }}, {{ clock(one.at) }}</span>
        </p>
      </div>
      <div class="sheet-paper say">
        <b class="numbers">{{ count(view.here, 'learner') }} here</b>
        <ul>
          <li v-for="one in view.people ?? []" :key="one.id" :title="one.name"><Sign :name="one.sign" :size="30" /></li>
        </ul>
      </div>
    </template>
  </Frame>
</template>

<style scoped>
.below {
  display: grid;
  gap: 8px;
  margin-top: 10px;
}
.say {
  display: grid;
  gap: 12px;
  padding: 16px 17px;
}
ul {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
</style>
