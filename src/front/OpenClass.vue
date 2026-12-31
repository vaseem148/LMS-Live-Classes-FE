<script setup lang="ts">
// The class that is on now, with the door open. Whoever comes to this page comes late, and can watch how that is made up for.
import { computed, ref, watch } from 'vue';
import BoardView from '../board/BoardView.vue';
import type { Stroke } from '../board/ink';
import { useOpenClass } from '../class/open';
import Timeline from '../class/Timeline.vue';
import { useNow } from '../lib/load';
import { clock as length, count } from '../lib/say';
import type { Front } from '../lib/types';
import Icon from '../ui/Icon.vue';
import WallClock from '../ui/WallClock.vue';

const { front, going = false } = defineProps<{ front: Front; going?: boolean }>();
defineEmits<{ go: [slug: string, title: string] }>();

const room = useOpenClass(front);
const { card, lesson, place, clock, sound } = room;
const now = useNow();
const TIME = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', second: '2-digit' });

const began = computed(() => {
  const gone = now.value - card.value!.began / 1000;
  return gone < 50 ? 'It has only just begun.' : `It began ${count(Math.round(gone / 60), 'minute')} ago.`;
});
/** What the slider says while somebody is still moving it. */
const late = ref(room.late.value);
watch(room.late, (seconds) => (late.value = seconds));
const comes = computed(() => (late.value ? count(late.value, 'second') : 'in time'));

const here = () => lesson.value.player.now();
const back = (stroke: Stroke | undefined) => stroke && room.seek(Math.max(0, lesson.value.voice.sentence(stroke.from) - 80));
defineExpose({ quiet: () => sound.value && room.hear(false) });
</script>

<template>
  <section class="open">
    <h1>Come in late. <span>You miss nothing.</span></h1>
    <div class="wall">
      <BoardView
        :lesson="lesson"
        :now="here"
        captions
        :label="card ? `The board of the class ${card.title}` : 'An empty board'"
        @touch="back"
      />
      <Timeline
        :lesson="lesson"
        :now="clock.now"
        :long="clock.long"
        :edge="card && place !== 'rest' ? clock.edge : null"
        :stamp="clock.stamp"
        @seek="room.seek"
      />
    </div>
    <div class="side">
      <div class="what">
        <span class="tag on">On now</span>
        <template v-if="card">
          <h2>{{ card.title }}</h2>
          <p>{{ card.teacher }} is at the board. {{ began }}</p>
        </template>
        <p v-else>
          {{
            place === 'gone'
              ? 'The school cannot be reached right now.'
              : 'Somebody is always teaching here. The door is being opened.'
          }}
        </p>
      </div>
      <div class="how">
        <WallClock :at="now" :until="place === 'late' ? clock.meets : 0" />
        <p v-if="place === 'late'" class="numbers">
          <b>{{ length(clock.behind) }} behind</b>
          <template v-if="clock.meets"
            >The chalk runs and the voice is a little faster. You are with the others at
            {{ TIME.format(clock.meets * 1000) }}.</template
          >
          <template v-else>The class will be over before you are there, but you hear the end of it as well.</template>
        </p>
        <p v-else-if="place === 'rest'"><b>It is over</b>You hear the rest of it, and then the next class begins.</p>
        <p v-else-if="place === 'there'">
          <b>You are there</b
          >{{
            clock.took > 5
              ? `It took you ${count(clock.took, 'second')}, and nothing was left out.`
              : 'You see and hear what everybody sees and hears.'
          }}
        </p>
      </div>
      <label class="late">
        <span
          >How late do you come? <b class="numbers">{{ comes }}</b></span
        >
        <input
          v-model.number="late"
          type="range"
          min="0"
          :max="Math.max(5, Math.min(120, Math.floor(clock.edge / 5000) * 5))"
          step="5"
          :disabled="!card"
          :aria-valuetext="comes"
          @change="room.choose(late)"
        />
      </label>
      <div class="acts">
        <button
          type="button"
          class="btn"
          :class="sound ? 'light' : 'call'"
          :disabled="!card"
          :aria-pressed="sound"
          @click="room.hear(!sound)"
        >
          <Icon :name="sound ? 'sound' : 'silent'" />{{ sound ? 'The voice is on' : 'Turn on the voice' }}
        </button>
        <button type="button" class="btn light" :disabled="!card || going" @click="$emit('go', card!.slug, card!.title)">
          Sit down in this class<Icon name="right" :size="18" />
        </button>
      </div>
    </div>
  </section>
</template>

<style scoped>
/* The board is as large as the window allows, with everything that belongs to it still on the first screen. */
.open {
  --board: min(calc(100% - 330px), calc((100dvh - 342px) * 1.78));
  display: grid;
  grid-template-columns: max(700px, var(--board)) minmax(280px, 1fr);
  gap: 20px clamp(24px, 3.4vw, 46px);
}
h1 {
  grid-column: 1 / -1;
  font-size: clamp(2.2rem, 0.9rem + 3.3vw, 3.7rem);
  font-weight: 640;
  line-height: 1.06;
  letter-spacing: -0.024em;
}
h1 span {
  display: inline-block;
}
.side {
  display: flex;
  flex-direction: column;
  gap: 24px;
  padding-top: 4px;
}
.what {
  display: grid;
  justify-items: start;
  gap: 9px;
  min-height: 8.6rem;
  align-content: start;
}
h2 {
  font-size: 1.7rem;
  font-weight: 600;
}
.how {
  display: grid;
  grid-template-columns: 104px minmax(0, 1fr);
  gap: 18px;
  min-height: 8.1rem;
}
.how p {
  line-height: 1.42;
}
.how b {
  display: block;
  margin-bottom: 3px;
  font: 600 1.45rem/1.2 var(--display);
  letter-spacing: -0.01em;
}
.late {
  display: grid;
  align-content: start;
  gap: 8px;
}
.late span {
  display: flex;
  justify-content: space-between;
}
.acts {
  display: grid;
  gap: 10px;
}
.acts .btn {
  min-height: 46px;
}
.call {
  background: var(--mark);
  color: var(--ink);
}
.call:hover {
  background: #eac23a;
}
.wall :deep(.said) {
  min-height: 2.6em;
  margin-top: 7px;
}
@media (max-width: 1099px) {
  .open {
    grid-template-columns: minmax(0, 1fr);
  }
  .side {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 22px 32px;
    padding-top: 14px;
  }
}
@media (max-width: 699px) {
  .open {
    gap: 14px;
  }
  .side {
    grid-template-columns: minmax(0, 1fr);
    gap: 18px;
  }
  .what,
  .how {
    min-height: 0;
  }
  .how {
    grid-template-columns: 92px minmax(0, 1fr);
    min-height: 7.4rem;
  }
}
</style>
