<script setup lang="ts">
// Votes, as the teacher runs them: ask, look at the answers, let them talk, ask again, and say what is right.
import { computed, ref } from 'vue';
import { count, letter, percent } from '../lib/say';
import type { EditQuestion, Vote } from '../lib/types';
import Icon from '../ui/Icon.vue';
import Sheet from '../ui/Sheet.vue';
import type { Act } from './line';
import Tallies from './Tallies.vue';

const { vote, here, questions } = defineProps<{ vote: Vote | null; here: number; questions: EditQuestion[] }>();
const emit = defineEmits<{ say: [act: Act] }>();
const open = computed(() => vote && vote.stage !== 'shut');
const asks = ref(false);
const draft = ref({ text: '', options: ['', ''], right: null as number | null });

const share = computed(() => {
  const tally = vote?.tallies.at(-1);
  if (!vote || !tally || vote.right === null) return null;
  const all = tally.reduce((sum, n) => sum + n, 0);
  return all ? tally[vote.right]! / all : null;
});
/** Between these two, those who are right can convince the others. Below, nobody knows it, and above, nobody needs it. */
const advice = computed(() => {
  if (!vote || vote.stage !== 'first' || share.value === null || vote.count < here * 0.6) return '';
  if (share.value < 0.3) return `Only ${percent(share.value)} are right. It is better to explain it again.`;
  if (share.value <= 0.72) return `${percent(share.value)} are right. This is the moment to let them talk.`;
  return `${percent(share.value)} are right. You can go on.`;
});

function start(text: string, options: string[], right: number | null): void {
  emit('say', { vote: { text, options, right } });
  asks.value = false;
  draft.value = { text: '', options: ['', ''], right: null };
}
function own(): void {
  const { text, options, right } = draft.value;
  const kept = options.map((option, i) => ({ text: option.trim(), i })).filter((option) => option.text);
  const place = kept.findIndex(({ i }) => i === right);
  start(
    text.trim(),
    kept.map((option) => option.text),
    place < 0 ? null : place,
  );
}
const fits = computed(() => draft.value.text.trim() && draft.value.options.filter((option) => option.trim()).length >= 2);
</script>

<template>
  <section class="desk">
    <template v-if="open && vote">
      <h2>{{ vote.text }}</h2>
      <p class="soft small numbers">
        {{
          vote.stage === 'talk'
            ? 'They are talking, in twos and threes.'
            : `${vote.count} of ${here} have voted${vote.stage === 'second' ? ' again' : ''}.`
        }}
        Only you see this.
      </p>
      <Tallies :vote="vote" />
      <p v-if="advice" class="advice">{{ advice }}</p>
      <div class="next">
        <button v-if="vote.stage === 'first'" type="button" class="btn" :disabled="vote.count < 2" @click="emit('say', 'talk')">
          Let them talk
        </button>
        <button v-if="vote.stage === 'talk'" type="button" class="btn" @click="emit('say', 'again')">Vote again</button>
        <button type="button" class="btn" :class="{ light: vote.stage !== 'second' }" @click="emit('say', 'shut')">
          Show the answer
        </button>
      </div>
    </template>
    <template v-else>
      <button type="button" class="btn light" @click="asks = true"><Icon name="ask" />Ask the class</button>
      <details v-if="vote">
        <summary>The last vote: {{ vote.text }}</summary>
        <Tallies :vote="vote" />
      </details>
    </template>

    <Sheet v-if="asks" title="Ask the class" side :wide="480" @close="asks = false">
      <div class="ways">
        <section>
          <h3>Ask it aloud</h3>
          <div class="quick">
            <button type="button" class="btn light" @click="start('Yes or no?', ['Yes', 'No'], null)">Yes or no</button>
            <button type="button" class="btn light" @click="start('What do you think?', ['A', 'B', 'C', 'D'], null)">
              A, B, C, D
            </button>
          </div>
        </section>
        <section v-if="questions.length">
          <h3>From this lesson</h3>
          <button
            v-for="one in questions"
            :key="one.id"
            type="button"
            class="ready"
            @click="start(one.text, one.options as string[], one.right as number)"
          >
            <b>{{ one.text }}</b>
            <span>{{ (one.options as string[]).join(' · ') }}</span>
          </button>
        </section>
        <form @submit.prevent="own">
          <h3>Write one</h3>
          <label class="field"><span>Question</span><input v-model="draft.text" type="text" maxlength="200" /></label>
          <div v-for="(_, i) in draft.options" :key="i" class="option">
            <input
              v-model="draft.options[i]"
              type="text"
              maxlength="100"
              :aria-label="`Answer ${letter(i)}`"
              :placeholder="`Answer ${letter(i)}`"
            />
            <label><input v-model="draft.right" type="radio" name="right" :value="i" /> right</label>
          </div>
          <button v-if="draft.options.length < 6" type="button" class="btn bare tight" @click="draft.options.push('')">
            <Icon name="plus" :size="17" />One more answer
          </button>
          <button class="btn" :disabled="!fits">Ask {{ count(here, 'learner') }}</button>
        </form>
      </div>
    </Sheet>
  </section>
</template>

<style scoped>
.desk {
  display: grid;
  gap: 12px;
}
.desk > h2 {
  font-size: 1.13rem;
}
.advice {
  padding: 8px 11px;
  border-radius: 5px;
  background: var(--mark-pale);
}
.next {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
details summary {
  margin-bottom: 10px;
  color: var(--soft);
  cursor: pointer;
}
.ways {
  display: grid;
  gap: 26px;
}
.ways section,
form {
  display: grid;
  gap: 10px;
}
.quick {
  display: flex;
  gap: 8px;
}
.ready {
  display: grid;
  gap: 2px;
  padding: 10px 12px;
  border: 1.5px solid var(--rule);
  border-radius: 6px;
}
.ready:hover {
  border-color: var(--low);
}
.ready span {
  color: var(--soft);
  font-size: var(--small);
}
.option {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: center;
  gap: 12px;
}
.option label {
  display: flex;
  align-items: center;
  gap: 6px;
}
form .btn {
  justify-self: start;
}
</style>
