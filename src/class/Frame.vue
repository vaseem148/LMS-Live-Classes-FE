<script setup lang="ts">
// The room in which a class is held: a narrow line at the top, the board on the wall, and paper at the side.
import { RouterLink } from 'vue-router';
import Icon from '../ui/Icon.vue';

defineProps<{ back: string; title: string; sub: string }>();
</script>

<template>
  <div class="room">
    <header>
      <RouterLink :to="back" class="back" aria-label="Leave the class"><Icon name="left" /></RouterLink>
      <div class="name">
        <h1>{{ title }}</h1>
        <p>{{ sub }}</p>
      </div>
      <div class="right"><slot name="top" /></div>
    </header>
    <main>
      <section class="wall"><slot /></section>
      <aside v-if="$slots.side"><slot name="side" /></aside>
    </main>
  </div>
</template>

<style scoped>
.room {
  display: flex;
  flex-direction: column;
  min-height: 100dvh;
}
header {
  display: flex;
  align-items: center;
  gap: 14px;
  min-height: 60px;
  padding: 7px var(--gap) 7px 12px;
  border-bottom: 4px solid var(--line);
  background: var(--low);
  color: #fff;
}
.back {
  display: grid;
  place-items: center;
  width: 42px;
  height: 42px;
  border-radius: 6px;
  color: #fff;
}
.back:hover {
  background: rgb(255 255 255 / 0.14);
}
.name {
  min-width: 0;
}
h1 {
  overflow: hidden;
  font-size: 1.2rem;
  line-height: 1.32;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.name p {
  overflow: hidden;
  color: #d3e6df;
  font-size: var(--small);
  line-height: 1.35;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.right {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-left: auto;
}
main {
  display: grid;
  flex: 1;
  grid-template-columns: minmax(0, 1fr) 340px;
  gap: var(--gap);
  width: 100%;
  max-width: 1760px;
  margin: 0 auto;
  padding: 22px var(--gap) 28px;
}
main:not(:has(aside)) {
  grid-template-columns: minmax(0, 1fr);
}
.wall {
  min-width: 0;
}
/* The board gets as large as the window lets it, and what is below it has to fit as well. */
.wall > :deep(.board) {
  width: min(100%, calc((100dvh - var(--rest, 344px)) * 16 / 9));
  min-width: min(100%, 460px);
  margin-inline: auto;
}
aside {
  display: flex;
  flex-direction: column;
  gap: 16px;
  min-width: 0;
}
@media (max-width: 1099px) {
  main {
    grid-template-columns: minmax(0, 1fr);
    align-content: start;
  }
}
@media (max-width: 699px) {
  header {
    gap: 8px;
    padding: 5px 12px 5px 4px;
  }
  h1 {
    font-size: 1.05rem;
  }
  main {
    padding: 10px 10px 24px;
  }
  .wall > :deep(.board) {
    width: 100%;
  }
}
@media print {
  header {
    display: none;
  }
}
</style>
