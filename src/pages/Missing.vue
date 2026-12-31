<script setup lang="ts">
import { RouterLink } from 'vue-router';
</script>

<template>
  <main>
    <h1>There is no such room</h1>
    <p>The address is wrong, or what was here has been cleared away.</p>
    <RouterLink class="btn" to="/">To the entrance</RouterLink>
  </main>
</template>

<style scoped>
main {
  display: grid;
  align-content: center;
  justify-items: start;
  gap: 14px;
  min-height: 100dvh;
  max-width: 560px;
  margin: 0 auto;
  padding: 24px;
}
</style>
