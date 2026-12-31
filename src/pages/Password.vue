<script setup lang="ts">
import { computed, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { post, why } from '../lib/api';
import { note } from '../lib/notes';
import { came, sessions } from '../lib/session';
import type { Session } from '../lib/types';
import Icon from '../ui/Icon.vue';

const router = useRouter();
const site = useRoute().meta.site!;
const session = computed(() => sessions[site]);
const [old, next, error, busy] = [ref(''), ref(''), ref(''), ref(false)];
const long = computed(() => next.value.length >= 10);

async function save(): Promise<void> {
  [busy.value, error.value] = [true, ''];
  try {
    await post(`/api/${site}/password`, { old: old.value, new: next.value });
    came(site, { ...session.value!, me: { ...session.value!.me, fresh: false } } satisfies Session);
    note('Your new password works from now on.');
    await router.push(`/${site}`);
  } catch (problem) {
    error.value = why(problem);
  } finally {
    busy.value = false;
  }
}
</script>

<template>
  <form class="sheet-paper" @submit.prevent="save">
    <h1>{{ session?.me.fresh ? 'Choose your own password' : 'Change your password' }}</h1>
    <p v-if="session?.me.fresh">The one on the slip was only for the first time. Somebody in the office has seen it.</p>
    <input type="text" name="username" autocomplete="username" :value="session?.me.login" hidden />
    <label class="field"
      ><span>The password that you have now</span><input v-model="old" type="password" autocomplete="current-password" required
    /></label>
    <label class="field">
      <span>A new one</span
      ><input v-model="next" type="password" autocomplete="new-password" minlength="10" maxlength="100" required />
      <small :class="{ good: long }"
        ><Icon v-if="long" name="check" :size="15" />At least ten letters. Four words that nobody would put together are better
        than one with signs.</small
      >
    </label>
    <p v-if="error" class="wrong" role="alert">{{ error }}</p>
    <button class="btn" :disabled="busy || !long">Save it</button>
  </form>
</template>

<style scoped>
form {
  display: grid;
  gap: 17px;
  max-width: 460px;
  padding: 26px;
}
.wrong {
  color: var(--wrong);
}
.good {
  color: var(--right);
}
.good svg {
  display: inline;
  margin-right: 4px;
  vertical-align: -2px;
}
.btn {
  justify-self: start;
}
</style>
