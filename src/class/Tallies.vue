<script setup lang="ts">
// How a vote went. With two rounds one sees what talking to each other has changed.
import { letter } from '../lib/say';
import type { Vote } from '../lib/types';
import Icon from '../ui/Icon.vue';

const { vote } = defineProps<{ vote: Pick<Vote, 'options' | 'tallies' | 'right' | 'picked'> }>();
const share = (round: number, option: number) => {
  const tally = vote.tallies[round] ?? [];
  return (tally[option] ?? 0) / Math.max(1, Math.max(...vote.tallies.flat()));
};
</script>

<template>
  <div class="tallies">
    <p v-if="vote.tallies.length > 1" class="legend small"><i class="old" /> before talking <i class="new" /> after it</p>
    <ol>
      <li v-for="(option, i) in vote.options" :key="i">
        <p>
          <b>{{ letter(i) }}</b> <span>{{ option }}</span>
          <span v-if="vote.right === i" class="tag right"><Icon name="check" :size="15" />right</span>
          <span v-else-if="vote.picked === i" class="tag">yours</span>
        </p>
        <div v-for="(tally, round) in vote.tallies" :key="round" class="bar">
          <i :class="vote.tallies.length > 1 && round === 0 ? 'old' : 'new'" :style="{ width: `${share(round, i) * 84}%` }" />
          <span class="numbers">{{ tally[i] }}</span>
        </div>
      </li>
    </ol>
  </div>
</template>

<style scoped>
ol {
  display: grid;
  gap: 12px;
}
li > p {
  display: flex;
  gap: 7px;
  line-height: 1.35;
}
li > p .tag {
  margin-left: auto;
  align-self: start;
}
.bar {
  display: flex;
  align-items: center;
  gap: 7px;
  height: 16px;
  font-size: 0.8125rem;
}
.bar i {
  height: 9px;
  min-width: 2px;
  border-radius: 0 3px 3px 0;
}
.old {
  background: #a9c2b8;
}
.new {
  background: var(--low);
}
.legend {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-bottom: 10px;
  color: var(--soft);
}
.legend i {
  width: 14px;
  height: 9px;
  border-radius: 2px;
}
.legend .new {
  margin-left: 8px;
}
</style>
