<script setup lang="ts">
// One certificate, for the printer and for whoever wants to see whether it is true.
import { computed, ref } from 'vue';
import { RouterLink, useRoute } from 'vue-router';
import { get } from '../../lib/api';
import { open } from '../../lib/certificate';
import { useLoad } from '../../lib/load';
import { note } from '../../lib/notes';
import type { CertificateRow } from '../../lib/types';
import Icon from '../../ui/Icon.vue';
import Paper from '../../ui/Paper.vue';

const number = String(useRoute().params.number);
const { data, error } = useLoad<{ certificates: CertificateRow[] }>(() => '/api/learn/certificates');
const row = computed(() => data.value?.certificates.find((one) => one.number === number));
const opened = computed(() => (row.value ? open(row.value.code) : null));
/** On this computer the server knows a better address than “localhost”, one that a phone finds as well. */
const at = ref(location.origin);
void get<{ at: string | null }>('/api/address').then(
  (known) => (at.value = known.at ?? at.value),
  () => {},
);
const link = computed(() => `${at.value}/check#${row.value?.code}`);

async function copy(): Promise<void> {
  try {
    await navigator.clipboard.writeText(link.value);
    note('The address is copied. Whoever opens it sees that the certificate is genuine.');
  } catch {
    prompt('The address of this certificate:', link.value);
  }
}
const print = () => window.print();
</script>

<template>
  <main>
    <nav>
      <RouterLink to="/learn/certificates" class="btn bare"><Icon name="left" />Certificates</RouterLink>
      <template v-if="row">
        <button type="button" class="btn" @click="print"><Icon name="print" />Print it, or save it as PDF</button>
        <button type="button" class="btn light" @click="copy"><Icon name="link" />Copy its address</button>
        <RouterLink :to="`/check#${row.code}`" class="btn light">Check it like somebody else</RouterLink>
      </template>
    </nav>
    <p v-if="error" class="none">{{ error }}</p>
    <p v-else-if="data && !row" class="none">There is no certificate with this number.</p>
    <h1 v-if="row" class="unseen">Certificate: {{ row.title }}</h1>
    <Paper v-if="row && opened" class="page" :paper="opened.paper" :signature="opened.signature" :slug="row.slug" :link="link" />
    <p v-if="row" class="soft about">
      Everything on this page is signed by the school, and the signature is in the small square. Whoever scans it can check it
      without asking anybody, even without a network. The rosette is drawn from the same signature: no other certificate has this
      one.
    </p>
  </main>
</template>

<style scoped>
main {
  max-width: 1080px;
  margin: 0 auto;
  padding: 20px var(--gap) 48px;
}
nav {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  margin-bottom: 20px;
}
nav .bare {
  margin-right: auto;
}
.none {
  padding: 40px 0;
}
.page {
  box-shadow: 0 6px 24px rgb(15 59 56 / 0.24);
}
.about {
  max-width: 70ch;
  margin-top: 20px;
}
@media (max-width: 699px) {
  main {
    padding: 10px 10px 40px;
  }
  nav .btn:not(.bare) {
    flex: 1 1 100%;
  }
}
/* With a name, because the styles of a page stay in the document after somebody has left it. */
@page certificate {
  size: A4 landscape;
  margin: 0;
}
@media print {
  main {
    page: certificate;
    max-width: none;
    padding: 0;
  }
  nav,
  .about {
    display: none;
  }
  .page {
    width: 297mm;
    height: 209.5mm;
    box-shadow: none;
  }
}
</style>
