<script setup lang="ts">
import { RouterLink } from 'vue-router';
import { open } from '../../lib/certificate';
import { useLoad } from '../../lib/load';
import type { CertificateRow, LearnHome } from '../../lib/types';
import Bar from '../../ui/Bar.vue';
import Paper from '../../ui/Paper.vue';

const { data, error } = useLoad<{ certificates: CertificateRow[] }>(() => '/api/learn/certificates');
const { data: home } = useLoad<LearnHome>(() => '/api/learn/home');
const papers = (rows: CertificateRow[]) => rows.map((row) => ({ row, opened: open(row.code)! }));
</script>

<template>
  <h1>Certificates</h1>
  <p v-if="error" class="sheet-paper none">{{ error }}</p>
  <template v-if="data">
    <ul v-if="data.certificates.length" class="papers">
      <li v-for="{ row, opened } in papers(data.certificates)" :key="row.number">
        <RouterLink :to="`/learn/certificates/${row.number}`"
          ><Paper :paper="opened.paper" :signature="opened.signature" :slug="row.slug"
        /></RouterLink>
      </li>
    </ul>
    <p v-else class="sheet-paper none">
      There is none yet. You get one when all lessons of a course are done, the classes are heard, and the test is passed.
    </p>
  </template>
  <section v-if="home?.courses.some((one) => one.progress && !one.progress.certificate)">
    <h2>On the way</h2>
    <ul class="sheet-paper way">
      <li v-for="one in home.courses.filter((course) => course.progress && !course.progress.certificate)" :key="one.id">
        <RouterLink :to="`/learn/courses/${one.id}`">{{ one.title }}</RouterLink>
        <Bar :part="one.progress!.way" :label="one.title" />
        <span class="numbers soft">{{ Math.round(one.progress!.way * 100) }}%</span>
      </li>
    </ul>
  </section>
</template>

<style scoped>
h1 {
  margin-bottom: 20px;
}
.none {
  max-width: 620px;
  padding: 20px 22px;
}
.papers {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 420px), 1fr));
  gap: 26px;
}
.papers a {
  display: block;
  color: inherit;
  text-decoration: none;
  box-shadow: 0 3px 10px rgb(15 59 56 / 0.22);
  transition: translate 0.15s;
}
.papers a:hover {
  translate: 0 -4px;
}
section {
  max-width: 620px;
  margin-top: 38px;
}
h2 {
  margin-bottom: 11px;
}
.way {
  padding: 4px 18px;
}
.way li {
  display: grid;
  grid-template-columns: minmax(0, 1.3fr) minmax(70px, 1fr) 44px;
  align-items: center;
  gap: 16px;
  min-height: 50px;
  border-bottom: 1px solid var(--rule);
}
.way li:last-child {
  border-bottom: 0;
}
.way a {
  color: var(--ink);
  font-weight: 600;
  text-decoration: none;
}
.way a:hover {
  text-decoration: underline;
}
.way span {
  text-align: right;
}
</style>
