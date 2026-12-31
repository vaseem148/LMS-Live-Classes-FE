<script setup lang="ts">
// A class that begins now, without a plan.
import { ref } from 'vue';
import { useRouter } from 'vue-router';
import { post, why } from '../lib/api';
import Icon from '../ui/Icon.vue';
import Sheet from '../ui/Sheet.vue';

const {
  course,
  name,
  lessons,
  minutes = 45,
} = defineProps<{ course: number; name: string; lessons: { id: number; title: string }[]; minutes?: number }>();
const emit = defineEmits<{ close: [] }>();
const router = useRouter();
const [lesson, title] = [ref<number | null>(lessons[0]?.id ?? null), ref(lessons[0]?.title ?? '')];
const [error, busy] = [ref(''), ref(false)];
const named = () => (title.value = lessons.find((one) => one.id === lesson.value)?.title ?? title.value);

async function begin(): Promise<void> {
  [busy.value, error.value] = [true, ''];
  try {
    const { id } = await post<{ id: number }>('/api/teach/classes', {
      course,
      lesson: lesson.value,
      title: title.value,
      minutes,
    });
    await post(`/api/teach/classes/${id}/begin`);
    await router.push(`/teach/classes/${id}`);
  } catch (problem) {
    error.value = why(problem);
    busy.value = false;
  }
}
</script>

<template>
  <Sheet title="Teach now" :wide="460" @close="emit('close')">
    <form id="begin" @submit.prevent="begin">
      <p>The class begins as soon as you open it, and everybody in “{{ name }}” sees that it is on.</p>
      <label v-if="lessons.length" class="field">
        <span>Lesson</span>
        <select v-model="lesson" @change="named">
          <option v-for="one in lessons" :key="one.id" :value="one.id">{{ one.title }}</option>
          <option :value="null">Something else</option>
        </select>
      </label>
      <label class="field"
        ><span>What it says on the door</span><input v-model="title" type="text" maxlength="80" required
      /></label>
      <p v-if="error" class="wrong" role="alert">{{ error }}</p>
    </form>
    <template #foot>
      <button type="button" class="btn light" @click="emit('close')">Never mind</button>
      <button form="begin" class="btn" :disabled="busy"><Icon name="chalk" />Open the class</button>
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
