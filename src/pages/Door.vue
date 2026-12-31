<script setup lang="ts">
// The door of one of the three websites. Nobody can make an account here: the office does that, and hands out a slip.
import { computed, ref, shallowRef } from 'vue';
import { RouterLink, useRoute, useRouter } from 'vue-router';
import { get, why } from '../lib/api';
import { enter, practise } from '../lib/session';
import type { Doors, Session, Site } from '../lib/types';
import DoorLeaf from '../ui/DoorLeaf.vue';
import Icon from '../ui/Icon.vue';

const WORDS: Record<Site, { name: string; line: string }> = {
  learn: { name: 'Learners', line: 'Your classes, your lessons, and what is worth repeating today.' },
  teach: { name: 'Teachers', line: 'The board, the chalk, and who could not follow.' },
  office: { name: 'Office', line: 'Who learns here, who teaches when, and who gets a certificate.' },
};
const [route, router] = [useRoute(), useRouter()];
const site = route.meta.site!;
const words = WORDS[site];
const others = computed(() => (['learn', 'teach', 'office'] as const).filter((one) => one !== site));

const doors = shallowRef<Doors | null>(null);
void get<Doors>('/api/doors').then(
  (found) => (doors.value = found),
  () => {},
);
/** The square on a slip knows whose it is, and from which school. */
const asked = (name: string) => (typeof route.query[name] === 'string' ? route.query[name] : undefined);
const [login, password, error, busy, open, seen] = [ref(asked('id') ?? ''), ref(''), ref(''), ref(false), ref(false), ref(false)];

async function go(how: () => Promise<Session>): Promise<void> {
  [busy.value, error.value] = [true, ''];
  try {
    await how();
    open.value = true;
    await new Promise((done) => setTimeout(done, matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 520));
    const to = String(route.query.to ?? '');
    await router.replace(to.startsWith(`/${site}/`) ? to : `/${site}`);
  } catch (problem) {
    error.value = why(problem);
    busy.value = false;
  }
}
function fill(): void {
  [login.value, password.value] = [doors.value?.accounts?.[site] ?? '', doors.value?.password ?? ''];
}
</script>

<template>
  <div class="corridor">
    <header>
      <RouterLink to="/" class="plate name">{{ doors?.school ?? 'Sabbura' }}</RouterLink>
    </header>
    <main>
      <div class="way">
        <DoorLeaf :site="site" :open="open" />
        <p class="plate sign">{{ words.name }}</p>
      </div>
      <form class="sheet-paper" @submit.prevent="go(() => enter(site, login, password, asked('school')))">
        <div>
          <h1>{{ words.name }}</h1>
          <p class="soft">{{ words.line }}</p>
        </div>
        <label class="field">
          <span>ID</span>
          <input
            v-model="login"
            type="text"
            name="username"
            autocomplete="username"
            autocapitalize="none"
            spellcheck="false"
            required
            placeholder="first.last"
          />
        </label>
        <label class="field">
          <span>Password</span>
          <span class="secret">
            <input
              v-model="password"
              :type="seen ? 'text' : 'password'"
              name="password"
              autocomplete="current-password"
              required
            />
            <button type="button" :aria-pressed="seen" @click="seen = !seen">{{ seen ? 'Hide' : 'Show' }}</button>
          </span>
        </label>
        <p v-if="error" class="wrong" role="alert"><Icon name="info" :size="18" />{{ error }}</p>
        <button class="btn" :disabled="busy">Come in</button>
        <p class="soft small">You got both on a slip from the office. If you have lost it, they print you a new one.</p>
        <div v-if="doors?.accounts" class="try">
          <p>
            Only looking around? This is a school for trying out. Sign in as <b>{{ doors.accounts[site] }}</b> with
            <b>{{ doors.password }}</b>, or open one that is only yours.
          </p>
          <div>
            <button type="button" class="btn light tight" @click="fill">Fill it in</button>
            <button type="button" class="btn light tight" :disabled="busy" @click="go(() => practise(site))">
              Open my own school
            </button>
          </div>
        </div>
      </form>
    </main>
    <footer class="dark">
      <nav aria-label="Other doors">
        <RouterLink v-for="one in others" :key="one" :to="`/${one}/enter`">{{ WORDS[one].name }}</RouterLink>
        <RouterLink to="/check">Check a certificate</RouterLink>
      </nav>
    </footer>
  </div>
</template>

<style scoped>
.corridor {
  display: grid;
  grid-template-rows: auto 1fr auto;
  min-height: 100dvh;
  background: linear-gradient(
    var(--wall) calc(100% - 226px),
    var(--line) 0 calc(100% - 222px),
    var(--low) 0 calc(100% - 64px),
    var(--low-deep) 0
  );
}
header {
  padding: 22px var(--gap);
}
.name {
  display: inline-block;
  padding: 12px 17px;
  color: var(--line);
  font: 620 1.13rem/1.2 var(--display);
  text-decoration: none;
}
main {
  display: grid;
  grid-template-columns: auto minmax(0, 420px);
  align-items: end;
  justify-content: center;
  gap: clamp(150px, 13vw, 200px);
  padding: 0 var(--gap);
}
.way {
  position: relative;
  width: clamp(200px, 23vw, 270px);
}
.sign {
  position: absolute;
  top: 24%;
  left: calc(100% + 16px);
  padding: 9px 14px;
  font: 600 1rem/1.2 var(--display);
}
form {
  display: grid;
  gap: 17px;
  align-self: center;
  margin-bottom: 92px;
  padding: 26px;
  box-shadow: 0 2px 3px rgb(15 59 56 / 0.18);
}
form h1 {
  margin-bottom: 4px;
}
.secret {
  position: relative;
}
.secret button {
  position: absolute;
  top: 0;
  right: 0;
  height: 42px;
  padding: 0 12px;
  color: var(--low);
  font-size: var(--small);
  font-weight: 600;
}
.wrong {
  display: flex;
  align-items: center;
  gap: 8px;
  color: var(--wrong);
}
.try {
  display: grid;
  gap: 10px;
  padding-top: 15px;
  border-top: 1px solid var(--rule);
  font-size: 0.9375rem;
}
.try div {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
footer {
  display: flex;
  align-items: center;
  height: 64px;
  padding: 0 var(--gap);
}
nav {
  display: flex;
  flex-wrap: wrap;
  gap: 6px 22px;
}
nav a {
  color: #fff;
}
@media (max-width: 899px) {
  main {
    grid-template-columns: minmax(0, 440px);
    align-items: center;
  }
  .way {
    display: none;
  }
  form {
    margin: 0 0 26px;
    padding: 20px;
  }
  header {
    padding: 14px;
  }
  main {
    padding: 0 14px;
  }
}
</style>
