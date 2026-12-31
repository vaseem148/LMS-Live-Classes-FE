<script setup lang="ts">
// A list of names becomes accounts. The first passwords are seen only here, and only now.
import { computed, reactive, ref } from 'vue';
import { post, why } from '../lib/api';
import { count, list } from '../lib/say';
import type { OfficeCourse, PersonRow, Slip } from '../lib/types';
import Icon from '../ui/Icon.vue';
import Sheet from '../ui/Sheet.vue';
import { plain } from './courses';
import Mark from './Mark.vue';
import Slips from './Slips.vue';

const {
  courses,
  people,
  site = 'learn',
} = defineProps<{ courses: OfficeCourse[]; people: PersonRow[]; site?: 'learn' | 'teach' }>();
const emit = defineEmits<{ close: []; changed: [] }>();

/** The server makes so many at a time. */
const MOST = 40;
const add = reactive({ site, text: '', courses: [] as number[] });
const names = computed(() =>
  add.text
    .split('\n')
    .map((line) => line.trim().replace(/\s+/g, ' '))
    .filter(Boolean),
);
const known = computed(() => {
  const here = new Set(people.filter((one) => one.site === add.site).map((one) => plain(one.name)));
  return [...new Set(names.value)].filter((name) => here.has(plain(name)));
});
const [slips, busy, error, printed, sure] = [ref<Slip[]>([]), ref(false), ref(''), ref(false), ref(false)];
const ready = ref(false);

async function make(): Promise<void> {
  [busy.value, error.value] = [true, ''];
  try {
    while (names.value.length) {
      const [some, rest] = [names.value.slice(0, MOST), names.value.slice(MOST)];
      const made = await post<{ slips: Slip[] }>('/api/office/people', { site: add.site, names: some, courses: add.courses });
      slips.value = [...slips.value, ...made.slips];
      add.text = rest.join('\n');
      emit('changed');
    }
    ready.value = true;
  } catch (problem) {
    error.value = why(problem);
  } finally {
    busy.value = false;
  }
}
function print(): void {
  window.print();
  printed.value = true;
}
/** Nobody loses a slip by closing too early. */
function close(): void {
  if (busy.value) return;
  if (slips.value.length && !ready.value) ready.value = true;
  else if (slips.value.length && !printed.value && !sure.value) sure.value = true;
  else emit('close');
}
</script>

<template>
  <Sheet v-if="!ready" title="Add people" side :wide="500" @close="close">
    <form id="add" @submit.prevent="make">
      <fieldset>
        <legend class="unseen">Who they are</legend>
        <label><input v-model="add.site" type="radio" value="learn" />Learners</label>
        <label><input v-model="add.site" type="radio" value="teach" />Teachers</label>
      </fieldset>
      <label class="field">
        <span>Names, one in every line</span>
        <textarea
          v-model="add.text"
          rows="9"
          autofocus
          spellcheck="false"
          placeholder="Amina Yusuf&#10;Bilal Sheikh&#10;Chloe Martin"
        />
        <small>You can paste a column from a spreadsheet. Everybody gets an ID that is made of the name.</small>
      </label>
      <p v-if="known.length" class="known">
        <Icon name="info" :size="18" />{{ list(known.slice(0, 3)) }}{{ known.length > 3 ? ` and ${known.length - 3} more` : '' }}
        {{ known.length === 1 ? 'is' : 'are' }} here already. If you go on, there will be two of them.
      </p>
      <fieldset v-if="add.site === 'learn'" class="courses">
        <legend>Their courses</legend>
        <label v-for="one in courses" :key="one.id"
          ><input v-model="add.courses" type="checkbox" :value="one.id" /><Mark :slug="one.slug" :title="one.title" long
        /></label>
      </fieldset>
      <p v-else class="soft">Who teaches what, you choose on the page of the courses.</p>
      <p v-if="error" class="wrong" role="alert">
        {{ error
        }}<template v-if="slips.length">
          {{ count(slips.length, 'account is', 'accounts are') }} ready, the others are still in the list above.</template
        >
      </p>
    </form>
    <template #foot>
      <button v-if="slips.length && !busy" type="button" class="btn light" @click="ready = true">
        See the {{ count(slips.length, 'slip') }}
      </button>
      <button v-else type="button" class="btn light" :disabled="busy" @click="emit('close')">Never mind</button>
      <button form="add" class="btn" :disabled="busy || !names.length">
        {{
          busy
            ? `${slips.length} of ${slips.length + names.length} …`
            : names.length
              ? `Make ${count(names.length, 'account')}`
              : 'Make the accounts'
        }}
      </button>
    </template>
  </Sheet>
  <Sheet v-else :title="`${count(slips.length, 'slip')} to hand out`" :wide="820" @close="close">
    <p class="once">
      <Icon name="lock" :size="19" />The passwords are shown here once and nowhere else. Whoever loses a slip gets a new one.
    </p>
    <Slips :slips="slips" :site="add.site" />
    <template #foot>
      <p v-if="sure" class="sure" role="alert">They are not printed yet, and you will not see these passwords again.</p>
      <button type="button" class="btn light" @click="close">{{ sure ? 'Close anyway' : 'Close' }}</button>
      <button type="button" class="btn" @click="print"><Icon name="print" />Print and cut</button>
    </template>
  </Sheet>
</template>

<style scoped>
form {
  display: grid;
  gap: 20px;
}
fieldset {
  display: flex;
  gap: 8px 22px;
  margin: 0;
  padding: 0;
  border: 0;
}
fieldset label {
  display: flex;
  align-items: center;
  gap: 9px;
  min-height: 34px;
  cursor: pointer;
}
.courses {
  display: grid;
  gap: 0;
}
legend {
  padding: 0 0 4px;
  font-weight: 600;
  font-size: var(--small);
}
.known,
.once {
  display: flex;
  gap: 9px;
  padding: 11px 13px;
  border-radius: 5px;
  background: var(--mark-pale);
  line-height: 1.4;
}
.known svg,
.once svg {
  flex: none;
  margin-top: 1px;
}
.once {
  margin-bottom: 16px;
}
.wrong {
  color: var(--wrong);
}
.sure {
  flex: 1 1 240px;
  align-self: center;
  color: var(--wrong);
  line-height: 1.35;
}
</style>
