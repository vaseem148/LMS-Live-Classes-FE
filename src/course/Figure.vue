<script setup lang="ts">
// One figure of a wall chart. Whoever touches it sees the whole chart.
import { computed, ref } from 'vue';
import Icon from '../ui/Icon.vue';
import { CHARTS } from './charts';
import Whole from './Whole.vue';

const { slug, n } = defineProps<{ slug: string; n: number }>();
const figure = computed(() => CHARTS[slug]?.figures[n]);
const whole = ref(false);
/** The picture is as large as the whole chart would be, and the frame shows a part of it. */
const place = computed(() => {
  const [left, right, top, bottom] = figure.value!.box;
  const [w, h] = [right - left, bottom - top];
  return {
    frame: { aspectRatio: `${w * 3} / ${h * 4}`, maxWidth: `${Math.min(100, (w / h) * 76)}%` },
    picture: { width: `${10_000 / w}%`, left: `${(-left / w) * 100}%`, top: `${(-top / h) * 100}%` },
  };
});
</script>

<template>
  <figure v-if="figure">
    <button
      type="button"
      class="frame"
      :style="place.frame"
      :aria-label="`Figure ${n}: ${figure.text} Open the whole chart.`"
      @click="whole = true"
    >
      <img
        :src="`/charts/${slug}.webp`"
        alt=""
        :style="place.picture"
        width="1440"
        height="1920"
        loading="lazy"
        decoding="async"
      />
      <span><Icon name="large" :size="18" /></span>
    </button>
    <figcaption><slot /></figcaption>
    <Whole v-if="whole" :slug="slug" @close="whole = false" />
  </figure>
</template>

<style scoped>
figure {
  margin: 0;
}
.frame {
  position: relative;
  display: block;
  overflow: hidden;
  width: 100%;
  margin-inline: auto;
  border-radius: 3px;
  background: #17150f;
  cursor: zoom-in;
}
img {
  position: absolute;
  height: auto;
  max-width: none;
}
.frame span {
  position: absolute;
  right: 8px;
  bottom: 8px;
  display: grid;
  place-items: center;
  width: 36px;
  height: 36px;
  border-radius: 6px;
  background: rgb(255 255 255 / 0.93);
  color: var(--line);
  opacity: 0;
  transition: opacity 0.15s;
}
.frame:hover span,
.frame:focus-visible span {
  opacity: 1;
}
figcaption {
  margin-top: 9px;
  color: var(--soft);
  font-size: 0.9375rem;
  line-height: 1.45;
}
@media (hover: none) {
  .frame span {
    opacity: 1;
  }
}
@media print {
  .frame span {
    display: none;
  }
}
</style>
