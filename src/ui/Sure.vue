<script setup lang="ts">
// Asks once more, before something that cannot be taken back.
import Sheet from './Sheet.vue';

defineProps<{ title: string; yes: string; busy?: boolean }>();
const emit = defineEmits<{ yes: []; close: [] }>();
</script>

<template>
  <Sheet :title="title" :wide="440" @close="emit('close')">
    <p><slot /></p>
    <template #foot>
      <button type="button" class="btn light" @click="emit('close')">Keep it</button>
      <button type="button" class="btn danger" :disabled="busy" @click="emit('yes')">{{ yes }}</button>
    </template>
  </Sheet>
</template>
