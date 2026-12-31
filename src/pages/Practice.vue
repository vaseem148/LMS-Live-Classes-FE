<script setup lang="ts">
// A school that belongs to one browser. Here somebody can be the learner, the teacher and the office at the same time.
import { ref, shallowRef } from 'vue';
import { RouterLink, useRoute, useRouter } from 'vue-router';
import { get, why } from '../lib/api';
import { practiceKey, practise } from '../lib/session';
import type { Site } from '../lib/types';
import DoorLeaf from '../ui/DoorLeaf.vue';
import Qr from '../ui/Qr.vue';

const DOORS: [site: Site, name: string, text: string][] = [
  ['learn', 'Noor, a learner', 'Go to the class that is on, do a lesson, take a test and print the certificate.'],
  ['teach', 'Mariam, a teacher', 'Open a class, write on the board, and speak. Change a lesson. See who could not follow.'],
  ['office', 'The office', 'Make accounts, print the slips, and try to put two classes into the same hour.'],
];
const [route, router] = [useRoute(), useRouter()];
const given = String(route.params.key ?? '') || undefined;
const [error, going] = [ref(''), ref<Site | null>(null)];
const address = ref('');
const key = shallowRef(given ?? practiceKey());
void get<{ at: string | null }>('/api/address').then(
  ({ at }) => (address.value = at ?? location.origin),
  () => {},
);

async function go(site: Site): Promise<void> {
  [going.value, error.value] = [site, ''];
  try {
    const session = await practise(site, given);
    key.value = session.school.practice;
    await router.push(`/${site}`);
  } catch (problem) {
    [error.value, going.value] = [why(problem), null];
  }
}
</script>

<template>
  <div class="corridor">
    <main>
      <RouterLink to="/" class="plate name">Sabbura</RouterLink>
      <div class="words">
        <h1>A school that is only yours</h1>
        <p>
          It has six courses and sixty learners, and a class is on at any time. Nothing that you do here can break anything. After
          three days without a visit it is gone.
        </p>
        <p v-if="error" class="wrong" role="alert">{{ error }}</p>
      </div>
      <ul>
        <li v-for="[site, name, text] in DOORS" :key="site">
          <button type="button" :disabled="!!going" @click="go(site)">
            <DoorLeaf :site="site" :open="going === site" />
            <span class="plate">{{ name }}</span>
          </button>
          <p>{{ text }}</p>
        </li>
      </ul>
    </main>
    <section v-if="key && address" class="phone dark">
      <Qr :text="`${address}/practice/${key}`" label="The address of this practice school for a phone" />
      <div>
        <h2>One of them on your phone</h2>
        <p>
          Be the teacher here and a learner there: scan this with a phone in the same network, write on the board, and watch the
          chalk arrive.
        </p>
      </div>
    </section>
  </div>
</template>

<style scoped>
.corridor {
  display: flex;
  flex-direction: column;
  min-height: 100dvh;
}
main {
  display: grid;
  gap: 26px;
  width: 100%;
  max-width: 1080px;
  margin: 0 auto;
  padding: 22px var(--gap) 0;
}
.name {
  justify-self: start;
  padding: 12px 17px;
  color: var(--line);
  font: 620 1.13rem/1.2 var(--display);
  text-decoration: none;
}
.words {
  display: grid;
  gap: 10px;
  max-width: 62ch;
}
.wrong {
  color: var(--wrong);
}
ul {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: clamp(20px, 6vw, 84px);
  margin-top: 8px;
}
li {
  display: flex;
  flex-direction: column;
}
li button {
  display: grid;
  gap: 14px;
  order: 2;
  width: 100%;
  max-width: 218px;
  margin: 18px auto 0;
}
li .plate {
  order: -1;
  padding: 11px 10px;
  font: 600 1rem/1.2 var(--display);
  text-align: center;
}
li p {
  min-height: 4.6em;
}
.phone {
  display: grid;
  grid-template-columns: 150px minmax(0, 52ch);
  align-items: center;
  justify-content: center;
  gap: 28px;
  flex: 1;
  padding: 30px var(--gap) 36px;
  border-top: 5px solid var(--line);
  background: var(--low);
  color: #fff;
}
.phone h2 {
  margin-bottom: 6px;
}
@media (max-width: 719px) {
  main {
    padding: 16px 14px 24px;
  }
  ul {
    grid-template-columns: minmax(0, 1fr);
    gap: 14px;
  }
  li {
    display: grid;
    grid-template-columns: 84px minmax(0, 1fr);
    gap: 4px 16px;
    padding: 12px;
    border-radius: 6px;
    background: var(--paper);
  }
  li button {
    display: contents;
  }
  li button > .door {
    grid-row: 1 / 3;
  }
  li .plate {
    order: 0;
    align-self: end;
    padding: 0;
    border-radius: 0;
    box-shadow: none;
    font-size: 1.13rem;
    text-align: left;
  }
  li p {
    grid-column: 2;
    min-height: 0;
    font-size: 0.9375rem;
  }
  .phone {
    grid-template-columns: 110px minmax(0, 1fr);
    gap: 16px;
  }
}
</style>
