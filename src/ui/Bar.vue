<script setup lang="ts">
const { part, goal, label } = defineProps<{ part: number; goal?: number; label: string }>();
</script>

<template>
  <div
    class="bar"
    role="progressbar"
    :aria-label="label"
    aria-valuemin="0"
    aria-valuemax="100"
    :aria-valuenow="Math.round(part * 100)"
  >
    <i :style="{ width: `${Math.min(1, part) * 100}%` }" />
    <span v-if="goal" :style="{ left: `${goal * 100}%` }" />
  </div>
</template>

<style scoped>
.bar {
  position: relative;
  height: 9px;
  margin: 3px 0;
  border-radius: 2px;
  background: var(--wall-deep);
}
i {
  display: block;
  height: 100%;
  border-radius: 2px;
  background: var(--low);
  transition: width 0.4s;
}
span {
  position: absolute;
  top: -3px;
  bottom: -3px;
  width: 2px;
  margin-left: -1px;
  background: var(--ink);
}
</style>
