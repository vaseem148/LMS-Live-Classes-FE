<script setup lang="ts">
// Whether a certificate is genuine. The browser finds that out by itself, with the public key of the school. Only whether it
// was taken back later, that the school has to say.
import { computed, ref, shallowRef, watch } from 'vue';
import { RouterLink, useRoute, useRouter } from 'vue-router';
import { get, No } from '../lib/api';
import { genuine, open, schoolKey, written, type Opened } from '../lib/certificate';
import { date } from '../lib/say';
import type { Front } from '../lib/types';
import Icon from '../ui/Icon.vue';
import Paper from '../ui/Paper.vue';

const [route, router] = [useRoute(), useRouter()];
const code = computed(() => decodeURIComponent(route.hash.slice(1)));
const key = shallowRef<Uint8Array | null | undefined>();
void schoolKey().then((found) => (key.value = found));

const opened = computed((): Opened | null => (code.value ? open(code.value) : null));
/** What somebody has changed on this page, to see what happens. */
const [name, score] = [ref(''), ref(0)];
watch(opened, (one) => one && ([name.value, score.value] = [one.paper.name, one.paper.score]), { immediate: true });
const paper = computed(() =>
  opened.value ? { ...opened.value.paper, name: name.value, score: Math.max(0, Math.min(100, Number(score.value) || 0)) } : null,
);
const played = computed(
  () => !!opened.value && (name.value !== opened.value.paper.name || paper.value!.score !== opened.value.paper.score),
);
const good = computed(() => {
  if (!key.value || !opened.value || !paper.value) return null;
  return genuine(played.value ? written(paper.value) : opened.value.content, opened.value.signature, key.value);
});
const specimen = computed(() => opened.value?.paper.number === 'SPECIMEN');

const known = ref<{ back: number | null; why: string | null } | 'unknown' | 'offline' | null>(null);
watch(
  opened,
  async (one) => {
    known.value = null;
    if (!one || one.paper.number === 'SPECIMEN') return;
    try {
      known.value = await get(`/api/check/${encodeURIComponent(one.paper.number)}`);
    } catch (error) {
      known.value = error instanceof No && error.status === 404 ? 'unknown' : 'offline';
    }
  },
  { immediate: true },
);
const back = computed(() => (known.value && typeof known.value === 'object' && known.value.back ? known.value : null));

const front = shallowRef<Front | null>(null);
get<Front>('/api/front').then(
  (found) => (front.value = found),
  () => {},
);
const chart = (paper?: { course: string }) => front.value?.courses.find((one) => one.title === paper?.course)?.slug ?? null;
const slug = computed(() => chart(opened.value?.paper));
/** Shows where the number and the square stand. */
const sample = computed(() => (front.value ? { code: front.value.sample.code, ...open(front.value.sample.code)! } : null));

const [asked, wrong] = [ref(''), ref('')];
/** A number, an address or the whole code. */
async function look(): Promise<void> {
  wrong.value = '';
  const text = asked.value.trim().split('#').at(-1)!;
  if (/^[2-9A-Z]{4}-?[2-9A-Z]{4}$/i.test(text)) {
    const plain = text.toUpperCase().replace('-', '');
    try {
      const found = await get<{ code: string }>(`/api/check/${plain.slice(0, 4)}-${plain.slice(4)}`);
      await router.push({ path: '/check', hash: `#${found.code}` });
    } catch (error) {
      wrong.value =
        error instanceof No && error.status === 404
          ? 'The school has never given out this number.'
          : 'The school cannot be asked right now. Scan the square on the paper instead.';
    }
  } else if (open(text)) await router.push({ path: '/check', hash: `#${text}` });
  else wrong.value = 'This is neither a number nor the address of a certificate.';
}
const { origin } = location;
function undo(): void {
  [name.value, score.value] = [opened.value!.paper.name, opened.value!.paper.score];
}
</script>

<template>
  <div class="check">
    <header><RouterLink to="/" class="plate">Sabbura</RouterLink></header>
    <main :class="{ empty: !opened }">
      <template v-if="opened && paper">
        <section class="says" :class="{ good: good && !back, bad: good === false || back }" role="status">
          <template v-if="key === undefined"><h1>One moment</h1></template>
          <template v-else-if="key === null">
            <h1>This device does not know the school yet</h1>
            <p>It has to be here once with a network. After that it can check certificates without one.</p>
          </template>
          <template v-else-if="good === false">
            <h1>{{ played ? 'Now it is worth nothing' : 'This is not genuine' }}</h1>
            <p v-if="played">
              You have changed what the school has signed. One letter is enough, and the signature does not fit any more.
            </p>
            <p v-else>
              The school has not signed what is written here. Either somebody has changed it, or it comes from another school.
            </p>
          </template>
          <template v-else-if="back">
            <h1>The school has taken it back</h1>
            <p>On {{ date(back.back!) }}. The reason was: {{ back.why }}</p>
          </template>
          <template v-else>
            <h1>{{ specimen ? 'The signature is genuine' : 'This is genuine' }}</h1>
            <p v-if="specimen">But it is only a specimen. Nobody with this name has ever been here.</p>
            <p v-else>{{ paper.school }} has signed exactly this. Your browser has found that out by itself.</p>
          </template>
          <p v-if="good && !specimen" class="ask">
            <template v-if="known === 'offline'"
              ><Icon name="info" :size="18" />The school could not be asked whether it was taken back later.</template
            >
            <template v-else-if="known === 'unknown'"
              ><Icon name="info" :size="18" />The school does not have this number in its books any more.</template
            >
            <template v-else-if="known && !back"
              ><Icon name="check" :size="18" />The school was asked as well: it has not been taken back.</template
            >
          </p>
        </section>
        <Paper :paper="paper" :signature="opened.signature" :slug="slug" :broken="good === false" />
        <form class="cheat" @submit.prevent>
          <h2>Try to cheat</h2>
          <label class="field"><span>Name</span><input v-model="name" type="text" maxlength="60" autocomplete="off" /></label>
          <label class="field points"><span>Points</span><input v-model.number="score" type="number" min="0" max="100" /></label>
          <button type="button" class="btn light" :disabled="!played" @click="undo"><Icon name="undo" />As it was</button>
        </form>
      </template>
      <section v-else class="says">
        <h1>{{ code ? 'This cannot be read' : 'Is a certificate genuine?' }}</h1>
        <p>
          {{
            code
              ? 'A part of the address is missing. Scan the square on the paper once more, or type the number.'
              : 'Scan the square on the paper with the camera of a phone, or type the number that is printed next to it.'
          }}
        </p>
      </section>
      <form class="look" @submit.prevent="look">
        <label class="field"
          ><span>{{ opened ? 'Another one: its number or its address' : 'Number or address' }}</span
          ><input v-model="asked" type="text" required autocomplete="off" spellcheck="false" placeholder="7KQ4-M2XB"
        /></label>
        <button class="btn" :class="{ light: opened }">Check it</button>
        <p v-if="wrong" class="wrong" role="alert">{{ wrong }}</p>
      </form>
      <RouterLink v-if="!opened && sample" class="sample" :to="`/check#${sample.code}`">
        <span class="sheet" aria-hidden="true">
          <Paper
            :paper="sample.paper"
            :signature="sample.signature"
            :slug="chart(sample.paper)"
            :link="`${origin}/check#${sample.code}`"
          />
          <svg viewBox="0 0 297 210">
            <path
              d="M163 188.200c8-2.200 26-2.400 33 .6 6 3 1 6.800-16 7.100-13 .2-21.500-1.500-21.200-4.400.3-2.500 8-4.100 20-4.300"
            />
            <path d="M246 163c8-9 28-10 37-1 9 9 8.500 30-1 37.500-10 7.500-31 6.500-38-2-6.500-9-5-28 5-36" />
          </svg>
        </span>
        <span>None at hand? <b>Take this specimen</b>, and try to change a letter in it.</span>
      </RouterLink>
    </main>
  </div>
</template>

<style scoped>
.check {
  min-height: 100dvh;
  background: linear-gradient(var(--wall) calc(100% - 100px), var(--line) 0 calc(100% - 96px), var(--low) 0);
}
header {
  max-width: 1000px;
  margin: 0 auto;
  padding: 22px var(--gap) 0;
}
.plate {
  display: inline-block;
  padding: 12px 17px;
  color: var(--line);
  font: 620 1.13rem/1.2 var(--display);
  text-decoration: none;
}
main {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 26px;
  max-width: 1000px;
  margin: 0 auto;
  padding: 28px var(--gap) 140px;
}
.sample {
  display: grid;
  gap: 14px;
  color: var(--ink);
  text-decoration: none;
}
.sample b {
  color: var(--low);
  text-decoration: underline;
  text-underline-offset: 3px;
}
.sheet {
  position: relative;
  transition: translate 0.2s;
}
.sample:hover .sheet {
  translate: 0 -3px;
}
.sheet svg {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  fill: none;
  stroke: #2f6f93;
  stroke-width: 1.5;
  stroke-linecap: round;
}
@media (min-width: 900px) {
  .empty {
    grid-template-columns: minmax(0, 9fr) minmax(0, 11fr);
    grid-template-rows: auto 1fr;
    column-gap: clamp(32px, 5vw, 64px);
  }
  .empty .look {
    grid-template-columns: minmax(0, 1fr) auto;
    align-content: start;
  }
  .sample {
    grid-area: 1 / 2 / span 2;
    margin-top: 8px;
  }
}
.says {
  display: grid;
  gap: 8px;
  max-width: 66ch;
}
.good h1 {
  color: var(--right);
}
.bad h1 {
  color: var(--wrong);
}
.ask {
  display: flex;
  align-items: baseline;
  gap: 7px;
}
.ask svg {
  translate: 0 3px;
}
.paper {
  box-shadow: 0 6px 24px rgb(15 59 56 / 0.24);
}
.cheat {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) 100px auto;
  align-items: end;
  gap: 16px;
}
.cheat h2 {
  padding: 0 14px 9px 0;
}
.look {
  display: grid;
  grid-template-columns: minmax(0, 420px) auto;
  align-items: end;
  justify-content: start;
  gap: 12px;
}
.cheat + .look {
  padding-top: 24px;
  border-top: 1px solid var(--edge);
}
.look p {
  grid-column: 1 / -1;
}
.wrong {
  color: var(--wrong);
}
@media (max-width: 699px) {
  .cheat {
    grid-template-columns: minmax(0, 1fr) 90px;
    gap: 12px;
  }
  .cheat h2,
  .cheat .btn {
    grid-column: 1 / -1;
    padding-bottom: 0;
  }
  .cheat .btn {
    padding-bottom: 8px;
  }
}
</style>
