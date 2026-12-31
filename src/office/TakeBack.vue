<script setup lang="ts">
import { ref } from 'vue';
import { post, why } from '../lib/api';
import { note } from '../lib/notes';
import { date } from '../lib/say';
import type { OfficeCertificate } from '../lib/types';
import Sheet from '../ui/Sheet.vue';

const { one } = defineProps<{ one: OfficeCertificate }>();
const emit = defineEmits<{ close: []; done: [] }>();
const [reason, error, busy] = [ref(''), ref(''), ref(false)];

async function go(): Promise<void> {
  [busy.value, error.value] = [true, ''];
  try {
    await post(`/api/office/certificates/${one.number}/back`, { why: reason.value });
    note(`The certificate of ${one.name} is worth nothing any more.`);
    emit('done');
  } catch (problem) {
    error.value = why(problem);
    busy.value = false;
  }
}
</script>

<template>
  <Sheet title="Take a certificate back" @close="emit('close')">
    <form id="back" @submit.prevent="go">
      <p>
        <b>{{ one.name }}</b>, “{{ one.title }}”, {{ date(one.at) }}, number <b class="numbers">{{ one.number }}</b>
      </p>
      <label class="field">
        <span>Why?</span>
        <textarea
          v-model="reason"
          rows="3"
          maxlength="200"
          required
          autofocus
          placeholder="The name was spelled wrong. There is a new one."
        />
        <small>Everybody who checks this certificate reads the reason, and so does {{ one.name }}.</small>
      </label>
      <p class="soft">
        It cannot be given back. Whoever still wants a certificate takes the test again, and gets one with another number.
      </p>
      <p v-if="error" class="wrong" role="alert">{{ error }}</p>
    </form>
    <template #foot>
      <button type="button" class="btn light" @click="emit('close')">Never mind</button>
      <button form="back" class="btn danger" :disabled="busy || !reason.trim()">Take it back</button>
    </template>
  </Sheet>
</template>

<style scoped>
form {
  display: grid;
  gap: 16px;
}
.wrong {
  color: var(--wrong);
}
</style>
