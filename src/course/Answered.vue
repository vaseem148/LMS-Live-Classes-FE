<script setup lang="ts">
// A question as its teacher sees it: what is right, and what the learners took when they saw it for the first time.
import { computed } from 'vue';
import { count, percent } from '../lib/say';
import type { EditQuestion } from '../lib/types';
import Icon from '../ui/Icon.vue';
import { KINDS, solution } from './draft';

const { question, n } = defineProps<{ question: EditQuestion; n: number }>();
const emit = defineEmits<{ edit: []; drop: [] }>();
const options = computed(() => {
  const { kind, options, right, picks, answers } = question;
  if (kind !== 'one' && kind !== 'many') return null;
  const all = (options as string[]).map((text, i) => ({
    text,
    right: kind === 'one' ? right === i : (right as number[]).includes(i),
    many: picks?.[i] ?? 0,
  }));
  const lure = Math.max(...all.filter((one) => !one.right).map((one) => one.many));
  // A wrong answer that a quarter of them took is a wrong idea, and not an accident.
  return all.map((one) => ({ ...one, lure: !one.right && !!answers && one.many === lure && lure / answers >= 0.25 }));
});
</script>

<template>
  <article>
    <header>
      <b class="n numbers">{{ n }}</b>
      <h3>{{ question.text }}</h3>
      <button type="button" class="btn light tight" @click="emit('edit')">Change</button>
      <button type="button" class="btn bare tight" :aria-label="`Delete question ${n}`" @click="emit('drop')">
        <Icon name="bin" :size="18" />
      </button>
    </header>
    <ul v-if="options">
      <li v-for="(option, i) in options" :key="i" :class="{ right: option.right, lure: option.lure }">
        <Icon v-if="option.right" name="check" :size="18" />
        <span>{{ option.text }}</span>
        <template v-if="question.answers">
          <i><b :style="{ width: percent(option.many / question.answers) }" /></i>
          <em class="numbers">{{ option.many }}</em>
        </template>
      </li>
    </ul>
    <p v-else-if="question.kind !== 'place'" class="so"><Icon name="check" :size="18" />{{ solution(question) }}</p>
    <p class="soft small numbers">
      {{ KINDS[question.kind]
      }}<template v-if="question.answers"
        >. {{ count(question.answers, 'learner') }} answered it,
        <b :class="{ hard: question.share! < 0.5 }">{{ percent(question.share!) }}</b> of the points at the first try</template
      ><template v-else>. Nobody has answered it yet</template>.
    </p>
  </article>
</template>

<style scoped>
article {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 9px;
  padding: 15px 18px 14px;
}
header {
  display: grid;
  grid-template-columns: 28px minmax(0, 1fr) auto auto;
  align-items: start;
  gap: 4px 10px;
}
.n {
  display: grid;
  place-items: center;
  width: 28px;
  height: 28px;
  border-radius: 4px;
  background: var(--wall);
  font-size: var(--small);
}
h3 {
  padding-top: 3px;
  text-wrap: pretty;
}
ul,
p {
  margin-left: 38px;
}
ul {
  display: grid;
  gap: 3px;
}
li {
  display: grid;
  grid-template-columns: 18px minmax(0, 1.15fr) minmax(60px, 1fr) 30px;
  align-items: center;
  gap: 8px;
  line-height: 1.35;
}
li > span {
  grid-column: 2;
}
li svg,
p svg {
  color: var(--right);
}
.right > span {
  font-weight: 600;
}
.lure > span {
  color: var(--wrong);
}
i {
  height: 9px;
  border-radius: 2px;
  background: var(--faint);
}
i b {
  display: block;
  height: 100%;
  border-radius: 2px;
  background: #a9beb5;
}
.right i b {
  background: var(--right);
}
.lure i b {
  background: var(--wrong);
}
em {
  font-style: normal;
  text-align: right;
}
.so {
  display: grid;
  grid-template-columns: 18px minmax(0, 1fr);
  gap: 8px;
}
.so svg {
  margin-top: 3px;
}
.hard {
  color: var(--wrong);
}
@media (max-width: 599px) {
  article {
    padding-inline: 14px;
  }
  header {
    grid-template-columns: 28px minmax(0, 1fr) auto;
  }
  header .light {
    grid-row: 2;
    grid-column: 2;
    justify-self: start;
  }
  header .bare {
    grid-row: 2;
    grid-column: 3;
  }
  ul,
  p {
    margin-left: 0;
  }
  li {
    grid-template-columns: 18px minmax(0, 1fr) 80px 26px;
  }
}
</style>
