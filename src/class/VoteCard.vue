<script setup lang="ts">
// A vote, as a learner sees it. First everybody thinks alone, then those who disagree talk, and then they vote once more.
import { computed, ref } from 'vue';
import { count, letter } from '../lib/say';
import type { Vote } from '../lib/types';
import Icon from '../ui/Icon.vue';
import Sign from '../ui/Sign.vue';
import Tallies from './Tallies.vue';

const { vote, here, alone = false } = defineProps<{ vote: Vote; here: number; alone?: boolean }>();
const emit = defineEmits<{ pick: [n: number]; say: [text: string] }>();
const text = ref('');
const open = computed(() => vote.stage === 'first' || vote.stage === 'second');
const chosen = computed(() => (vote.stage === 'second' && !vote.again ? null : vote.picked));
const many = computed(() => vote.partners.length > 1);
const differs = computed(() => vote.partners.some((one) => one.pick !== vote.picked));

function send(): void {
  if (!text.value.trim()) return;
  emit('say', text.value.trim());
  text.value = '';
}
</script>

<template>
  <section class="vote" :class="{ open }" aria-label="Vote">
    <h2>{{ vote.text }}</h2>
    <template v-if="open">
      <p v-if="vote.stage === 'second'" class="soft">The same question again. Have you changed your mind?</p>
      <div class="options">
        <button
          v-for="(option, i) in vote.options"
          :key="i"
          type="button"
          :class="{ mine: chosen === i }"
          :aria-pressed="chosen === i"
          @click="emit('pick', i)"
        >
          <b>{{ letter(i) }}</b><span>{{ option }}</span>
        </button>
      </div>
      <p v-if="alone" class="soft small">
        The others have voted already. Think first, and in a moment you will hear what is right.
      </p>
      <p v-else class="soft small">
        {{ chosen === null ? 'Nobody sees what you choose before everybody has voted.' : 'You can still change it.' }}
        <span class="numbers">{{ vote.count }} of {{ here }} have voted.</span>
      </p>
    </template>
    <template v-else-if="vote.stage === 'talk'">
      <template v-if="vote.partners.length">
        <div v-for="(one, i) in vote.partners" :key="i" class="partner">
          <Sign :name="one.sign" :size="many ? 32 : 40" />
          <p>
            <b>{{ one.name }}</b> {{ one.pick === vote.picked ? 'also thinks' : 'thinks' }} it is
            <b>{{ one.pick === null ? 'something else' : letter(one.pick) }}</b>.
            <template v-if="i === vote.partners.length - 1">
              <template v-if="differs">You said {{ vote.picked === null ? 'nothing yet' : letter(vote.picked) }}.</template>
              Tell each other why.
            </template>
          </p>
        </div>
        <ul v-if="vote.said.length" class="said">
          <li v-for="(line, i) in vote.said" :key="i" :class="{ mine: line.mine }">
            <b v-if="many && !line.mine">{{ line.name }}</b>{{ line.text }}
          </li>
        </ul>
        <form @submit.prevent="send">
          <input v-model="text" type="text" maxlength="240" aria-label="Why do you think so?" placeholder="Because …" />
          <button class="btn" aria-label="Send"><Icon name="right" /></button>
        </form>
      </template>
      <p v-else class="soft">
        The others are talking to somebody who disagrees with them. Make up your mind: in a moment everybody votes once more.
      </p>
    </template>
    <Tallies v-else :vote="vote" />
    <p v-if="vote.stage === 'shut'" class="soft small numbers">{{ count(vote.count, 'vote') }} at the end</p>
  </section>
</template>

<style scoped>
.vote {
  display: grid;
  gap: 13px;
}
.vote h2 {
  font-size: 1.16rem;
}
.options {
  display: grid;
  gap: 8px;
}
.options button {
  display: grid;
  grid-template-columns: 30px minmax(0, 1fr);
  align-items: center;
  gap: 11px;
  min-height: 48px;
  padding: 7px 12px 7px 8px;
  border: 1.5px solid var(--edge);
  border-radius: 6px;
  background: var(--paper);
  line-height: 1.3;
}
.options button b {
  display: grid;
  place-items: center;
  width: 30px;
  height: 30px;
  border-radius: 4px;
  background: var(--wall);
}
.options button:hover {
  border-color: var(--low);
}
.options .mine {
  border-color: var(--low);
  background: var(--low);
  color: #fff;
}
.options .mine b {
  background: #fff;
  color: var(--line);
}
.partner {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  align-items: start;
  gap: 11px;
}
.said {
  display: grid;
  gap: 6px;
  justify-items: start;
}
.said li {
  max-width: 88%;
  padding: 6px 11px;
  border-radius: 3px 10px 10px;
  background: var(--wall);
  overflow-wrap: anywhere;
}
.said b {
  display: block;
  font-size: 0.82rem;
}
.said .mine {
  justify-self: end;
  border-radius: 10px 3px 10px 10px;
  background: var(--low);
  color: #fff;
}
form {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 8px;
}
</style>
