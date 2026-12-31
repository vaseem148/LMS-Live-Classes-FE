<script setup lang="ts">
import { computed } from 'vue';
import Figure from './Figure.vue';
import { blocks } from './markup';

const { body, slug } = defineProps<{ body: string; slug: string }>();
const all = computed(() => blocks(body));
</script>

<template>
  <div class="text">
    <template v-for="(block, i) in all" :key="i">
      <ul v-if="block.kind === 'list'">
        <li v-for="(item, j) in block.items" :key="j">
          <component :is="span.strong ? 'strong' : 'span'" v-for="(span, k) in item" :key="k">{{ span.text }}</component>
        </li>
      </ul>
      <Figure v-else-if="block.kind === 'figure'" :slug="slug" :n="block.n">
        <component :is="span.strong ? 'strong' : 'span'" v-for="(span, k) in block.text" :key="k">{{ span.text }}</component>
      </Figure>
      <component :is="block.kind === 'heading' ? 'h2' : 'p'" v-else :class="{ key: block.kind === 'key' }">
        <component :is="span.strong ? 'strong' : 'span'" v-for="(span, k) in block.text" :key="k">{{ span.text }}</component>
      </component>
    </template>
  </div>
</template>

<style scoped>
.text {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 1.05em;
  font-size: 1.125rem;
  line-height: 1.6;
}
h2 {
  margin-top: 0.7em;
  font-size: 1.4rem;
}
strong {
  font-weight: 700;
}
ul {
  display: grid;
  gap: 0.4em;
}
li {
  position: relative;
  padding-left: 1.3em;
}
li::before {
  content: '';
  position: absolute;
  top: 0.78em;
  left: 0.15em;
  width: 0.55em;
  height: 2px;
  background: var(--low);
}
figure {
  margin-block: 0.7em;
}
/* A page from an exercise book: this sentence is worth writing down. */
.key {
  --row: 1.95em;
  margin-block: 0.5em;
  padding: 0 1em 0 2.6em;
  border: solid var(--rule);
  border-width: 1px 1px 0;
  background:
    linear-gradient(90deg, transparent 1.75em, #dd8f83 0 calc(1.75em + 1.5px), transparent 0),
    repeating-linear-gradient(transparent 0 calc(var(--row) - 1px), #bcd3df 0 var(--row)), #fcfeff;
  font-family: var(--display);
  font-weight: 500;
  line-height: var(--row);
  text-wrap: wrap;
}
</style>
