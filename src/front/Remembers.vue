<script setup lang="ts">
// A board after the class. Every line knows when it was drawn, and what was said over it.
import { computed, onBeforeUnmount, onMounted, ref, shallowRef, useTemplateRef } from 'vue';
import BoardView from '../board/BoardView.vue';
import type { Stroke } from '../board/ink';
import { kept } from '../class/kept';
import type { Lesson } from '../class/lesson';
import { quiet, voices } from '../class/open';
import { attempt } from '../lib/notes';
import { clock } from '../lib/say';
import Icon from '../ui/Icon.vue';

const { name } = defineProps<{ name: string }>();
const emit = defineEmits<{ speaks: [] }>();
const place = useTemplateRef<HTMLElement>('place');
const lesson = shallowRef<Lesson | null>(null);
const playing = ref(false);
const n = ref(0);
/** Until somebody comes near the board, it shows by itself what it can do. */
const alone = ref(true);

const board = computed(() => (lesson.value ? kept(lesson.value.board, 1e8)[0]! : null));
const all = computed(() => board.value?.said.filter((one) => one.n) ?? []);
const said = computed(() => all.value[n.value]);
const lit = computed(() =>
  said.value ? lesson.value!.board.pages[board.value!.page]!.left(board.value!.at, ...said.value.chalk) : [],
);
const path = (points: [number, number][]) => `M${points.map(([x, y]) => `${Math.round(x)} ${Math.round(y)}`).join('L')}`;
const now = () => (playing.value ? lesson.value!.player.now() : (board.value?.at ?? 0));

const find = (stroke: Stroke) => all.value.findLastIndex((one) => one.chalk[0] <= stroke.from);
let coming: Promise<void> | undefined;
/** The voices are loaded for those who look as if they wanted to hear them. */
const voice = () =>
  (coming ??= voices(lesson.value!, name).catch((error: unknown) => ((coming = undefined), Promise.reject(error))));
function over(stroke: Stroke | undefined): void {
  alone.value = false;
  voice().catch(() => {});
  if (stroke && !playing.value) n.value = Math.max(0, find(stroke));
}
function touch(stroke: Stroke | undefined): void {
  if (stroke) void hear(Math.max(0, find(stroke)));
}
async function hear(which = n.value): Promise<void> {
  const { player } = lesson.value!;
  [n.value, alone.value] = [which, false];
  emit('speaks');
  // Browsers want this to happen while the finger is still on the board.
  void player.sound(true);
  if ((await attempt(async () => (await voice(), true))) === undefined || n.value !== which) return;
  player.brisk = true;
  player.seek(Math.max(0, all.value[which]!.at - 80));
  player.play();
  playing.value = true;
}
function stop(): void {
  lesson.value?.player.pause();
  playing.value = false;
}
function next(): void {
  const which = (n.value + 1) % all.value.length;
  if (playing.value) void hear(which);
  else [n.value, alone.value] = [which, false];
}
defineExpose({ stop });

const timers = [
  setInterval(
    () => playing.value && lesson.value!.player.now() >= Math.min(said.value!.until - 60, board.value!.at - 60) && stop(),
    60,
  ),
  setInterval(
    () =>
      alone.value &&
      lesson.value &&
      !document.hidden &&
      !matchMedia('(prefers-reduced-motion: reduce)').matches &&
      (n.value = (n.value + 1) % all.value.length),
    4200,
  ),
];
let watcher: IntersectionObserver | null = null;
onMounted(() => {
  watcher = new IntersectionObserver(
    ([entry]) => {
      if (!entry!.isIntersecting) return;
      watcher?.disconnect();
      quiet(name).then(
        (whole) => (lesson.value = whole),
        () => {},
      );
    },
    { rootMargin: '700px' },
  );
  watcher.observe(place.value!);
});
onBeforeUnmount(() => {
  timers.forEach(clearInterval);
  watcher?.disconnect();
  lesson.value?.player.close();
});
</script>

<template>
  <section ref="place" class="remembers" aria-labelledby="remembers">
    <div class="words">
      <h2 id="remembers">Afterwards, ask the board</h2>
      <p>
        Every line knows when it was drawn. Point at one, and read what was said over it. Touch it, and the class goes back to
        that moment.
      </p>
      <blockquote v-if="said" :class="{ playing }">
        <p>{{ said.text }}</p>
        <footer class="numbers">{{ clock(said.at) }}</footer>
      </blockquote>
      <div v-if="said" class="acts">
        <button v-if="playing" type="button" class="btn" @click="stop"><Icon name="pause" />Stop</button>
        <button v-else type="button" class="btn" @click="hear()"><Icon name="play" />Hear it</button>
        <button type="button" class="btn light" @click="next">Another line</button>
      </div>
    </div>
    <div class="wall">
      <BoardView
        v-if="lesson && board"
        :lesson="lesson"
        :now="now"
        :page="board.page"
        whole
        label="The board of a class that is over"
        @touch="touch"
        @over="over"
      >
        <template #over>
          <svg v-if="!playing" class="lit" viewBox="0 0 16000 9000" aria-hidden="true">
            <path v-for="(line, i) in lit" :key="i" :d="path(line.points)" :stroke-width="line.width + 150" />
          </svg>
        </template>
      </BoardView>
      <div v-else class="empty" />
    </div>
  </section>
</template>

<style scoped>
.remembers {
  display: grid;
  grid-template-columns: minmax(280px, 4fr) minmax(0, 7fr);
  align-items: center;
  gap: clamp(28px, 4.5vw, 64px);
}
.words {
  display: grid;
  align-content: center;
  gap: 16px;
}
blockquote {
  display: grid;
  align-content: start;
  gap: 8px;
  height: 13.2rem;
  margin: 8px 0 0;
  padding: 18px 20px 16px;
  overflow: hidden;
  border-radius: 6px;
  background: var(--paper);
}
blockquote p {
  overflow: hidden;
  display: -webkit-box;
  font: 440 1.32rem/1.42 var(--display);
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 5;
}
blockquote footer {
  color: var(--soft);
}
.playing {
  background: var(--mark-pale);
}
.acts {
  display: flex;
  gap: 10px;
}
.empty {
  aspect-ratio: 16 / 9;
  border: 12px solid var(--wood);
  background: var(--slate);
}
.lit {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
}
.lit path {
  fill: none;
  stroke: var(--mark);
  stroke-linecap: round;
  stroke-linejoin: round;
  opacity: 0.17;
}
@media (max-width: 899px) {
  .remembers {
    grid-template-columns: minmax(0, 1fr);
  }
  .wall {
    grid-row: 2;
  }
  .words {
    display: contents;
  }
  h2 {
    grid-row: 1;
  }
  .words > p {
    margin-top: -16px;
  }
  blockquote {
    height: 11rem;
    margin: -8px 0 0;
  }
  blockquote p {
    font-size: 1.13rem;
  }
  .acts {
    margin-top: -12px;
  }
}
</style>
