<script setup lang="ts">
// Classes by day and hour, like the timetable on the inside of a cupboard door.
import { computed } from 'vue';
import { RouterLink } from 'vue-router';
import { day, hour } from '../lib/say';
import type { ClassCard, Site } from '../lib/types';

const {
  classes,
  site,
  course = true,
  now,
} = defineProps<{ classes: ClassCard[]; site: Exclude<Site, 'office'>; course?: boolean; now: number }>();
const days = computed(() => {
  const groups: { day: string; classes: ClassCard[] }[] = [];
  for (const one of classes) {
    const name = day(one.starts, now);
    if (groups.at(-1)?.day !== name) groups.push({ day: name, classes: [] });
    groups.at(-1)!.classes.push(one);
  }
  return groups;
});
</script>

<template>
  <div class="days">
    <section v-for="group in days" :key="group.day">
      <h3>{{ group.day }}</h3>
      <ul>
        <li v-for="one in group.classes" :key="one.id">
          <b class="numbers">{{ hour(one.starts) }}</b>
          <RouterLink :to="`/${site}/classes/${one.id}`">{{ one.title }}</RouterLink>
          <span class="soft small"
            ><template v-if="course">{{ one.in }}, </template>{{ one.minutes }} minutes</span
          >
          <slot :card="one" />
        </li>
      </ul>
    </section>
  </div>
</template>

<style scoped>
.days {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 270px), 1fr));
  gap: 22px 34px;
}
h3 {
  padding-bottom: 5px;
  border-bottom: 1.5px solid var(--ink);
  font-size: 1rem;
}
li {
  display: grid;
  grid-template-columns: 56px minmax(0, 1fr) auto;
  align-items: baseline;
  column-gap: 8px;
  padding: 9px 0;
  border-bottom: 1px solid var(--rule);
  line-height: 1.35;
}
li:last-child {
  border-bottom: 0;
}
li a {
  color: var(--ink);
  font-weight: 600;
  text-decoration: none;
}
li a:hover {
  text-decoration: underline;
}
li span {
  grid-column: 2;
}
li :deep(button) {
  grid-row: 1 / 3;
  grid-column: 3;
  align-self: center;
}
</style>
