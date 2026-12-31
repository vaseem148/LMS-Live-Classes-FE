<script setup lang="ts">
// A door of an old school. It opens a little when somebody comes near it.
import type { Site } from '../lib/types';

const { site, open = false } = defineProps<{ site: Site; open?: boolean }>();
</script>

<template>
  <span class="door" :class="[site, { open }]" aria-hidden="true">
    <svg class="inside" viewBox="0 0 200 440" preserveAspectRatio="none">
      <path fill="#f7e3a9" d="M0 0h200v440H0z" />
      <path fill="#fdf3d2" d="M0 0h200v330L0 372z" />
      <path fill="#c9a06a" d="m0 372 200-42v110H0z" />
      <path fill="#a9814f" d="m0 372 200-42v5L0 377z" />
      <template v-if="site === 'learn'">
        <path fill="#1e2728" stroke="#8d6a43" stroke-width="7" d="M96 96h120v116H96z" />
        <path
          fill="none"
          stroke="#f1f1ec"
          stroke-width="3"
          stroke-linecap="round"
          d="M112 122h40m-40 16h58m-58 40c8-24 20-24 28 0s20 24 28 0"
        />
      </template>
      <template v-else-if="site === 'teach'">
        <path fill="#7d5d3b" d="M104 262h110v9H104zm8 9h8v110h-8z" />
        <path fill="#3f82a8" d="M126 232h46v30h-46z" />
        <path fill="#cf4b36" d="M134 220h34v12h-34z" />
        <path fill="#5b9c62" d="M120 251h60v11h-60z" />
      </template>
      <template v-else>
        <path fill="#17443f" d="M112 118h100v200H112z" />
        <path fill="#2c6d66" d="M119 126h90v40h-90zm0 47h90v40h-90zm0 47h90v40h-90zm0 47h90v40h-90z" />
        <path fill="#f3f8f5" d="M136 138h26v10h-26zm0 47h26v10h-26zm0 47h26v10h-26zm0 47h26v10h-26z" />
      </template>
    </svg>
    <span class="leaf">
      <svg viewBox="0 0 200 440" preserveAspectRatio="none">
        <path fill="var(--paint)" d="M0 0h200v440H0z" />
        <path fill="#fff" opacity=".1" d="M0 0h7v440H0z" />
        <path fill="#000" opacity=".22" d="M28 34h144v164H28z" />
        <path fill="#dcebe6" d="M35 41h130v150H35z" />
        <path fill="#fff" opacity=".65" d="m35 150 109-109h21v9L35 180zm0-54 55-55h18l-73 73z" />
        <path fill="var(--paint)" d="M96 41h8v150h-8zM35 112h130v8H35z" />
        <path fill="#000" opacity=".2" d="M30 236h140v132H30z" />
        <path fill="#fff" opacity=".16" d="M34 240h136v128h-4V244H34z" />
        <path fill="var(--paint)" d="M36 244h130v120H36z" />
        <path fill="#d8d3c3" d="M10 394h180v36H10z" />
        <path fill="#a49d88" d="M10 427h180v3H10z" />
        <path fill="#e8dcb8" d="M176 206h13v40h-13z" />
        <path fill="#c5ab69" d="M156 220h28v8h-28z" />
      </svg>
    </span>
  </span>
</template>

<style scoped>
.door {
  position: relative;
  display: block;
  aspect-ratio: 200 / 430;
  border: 9px solid #f6faf7;
  border-bottom: 0;
  box-shadow:
    0 0 0 1.5px var(--edge),
    inset 0 0 0 2px rgb(0 0 0 / 0.35);
  perspective: 900px;
}
.learn {
  --paint: #d49a35;
}
.teach {
  --paint: #2f6f93;
}
.office {
  --paint: #96463a;
}
svg {
  width: 100%;
  height: 100%;
}
.inside,
.leaf {
  position: absolute;
  inset: 0;
}
.leaf {
  transform-origin: left;
  transition: transform 0.55s cubic-bezier(0.3, 0.1, 0.2, 1);
}
.open .leaf,
a:hover .leaf,
a:focus-visible .leaf,
button:hover .leaf,
button:focus-visible .leaf {
  transform: rotateY(-38deg);
}
</style>
