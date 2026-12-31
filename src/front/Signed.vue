<script setup lang="ts">
// A certificate that somebody may try to improve.
import { computed, ref } from 'vue';
import { genuine, open, written } from '../lib/certificate';
import type { Front } from '../lib/types';
import Icon from '../ui/Icon.vue';
import Paper from '../ui/Paper.vue';

const { front } = defineProps<{ front: Front }>();
const opened = open(front.sample.code)!;
const slug = front.courses.find((one) => one.title === opened.paper.course)?.slug;
const [name, score] = [ref(opened.paper.name), ref(opened.paper.score)];
const paper = computed(() => ({
  ...opened.paper,
  name: name.value,
  score: Math.max(0, Math.min(100, Number(score.value) || 0)),
}));
const good = computed(() => genuine(written(paper.value), opened.signature, new Uint8Array(front.key)));
function undo(): void {
  [name.value, score.value] = [opened.paper.name, opened.paper.score];
}
</script>

<template>
  <section class="signed" aria-labelledby="signed">
    <Paper :paper="paper" :signature="opened.signature" :slug="slug" :broken="!good" />
    <div class="words">
      <h2 id="signed">Go on, give yourself 100 points</h2>
      <p>
        The school signs every certificate. Change a letter or a number in this one, and the signature does not fit any more. Your
        browser finds that out by itself, and it could do it in a cellar without a network.
      </p>
      <form @submit.prevent>
        <label class="field"><span>Name</span><input v-model="name" type="text" maxlength="40" autocomplete="off" /></label>
        <label class="field"><span>Points</span><input v-model.number="score" type="number" min="0" max="100" /></label>
      </form>
      <p class="state" :class="good ? 'good' : 'bad'" role="status">
        <Icon :name="good ? 'check' : 'close'" /><span>{{
          good ? 'Signed by the school, exactly like this' : 'The school has never signed this'
        }}</span>
        <button v-if="!good" type="button" class="btn light tight" @click="undo">As it was</button>
      </p>
    </div>
  </section>
</template>

<style scoped>
.signed {
  display: grid;
  grid-template-columns: minmax(0, 7fr) minmax(280px, 4fr);
  align-items: center;
  gap: clamp(28px, 4.5vw, 64px);
}
.paper {
  box-shadow: 0 6px 24px rgb(15 59 56 / 0.24);
}
.words {
  display: grid;
  gap: 16px;
}
form {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 92px;
  gap: 12px;
  margin-top: 8px;
}
.state {
  display: flex;
  align-items: center;
  gap: 9px;
  min-height: 40px;
  font-weight: 650;
}
.state .btn {
  margin-left: auto;
}
.good {
  color: var(--right);
}
.bad {
  color: var(--wrong);
}
@media (max-width: 899px) {
  .signed {
    grid-template-columns: minmax(0, 1fr);
  }
  .paper {
    grid-row: 2;
  }
}
</style>
