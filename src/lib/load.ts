import { onScopeDispose, ref, shallowRef, watch } from 'vue';
import { get, why } from './api';

/** What a page shows, from the server. It stays on the page while it is asked for again. */
export function useLoad<T>(path: () => string | null, every = 0) {
  const data = shallowRef<T | null>(null);
  const error = ref('');
  let turn = 0;
  async function reload(): Promise<void> {
    const [mine, from] = [++turn, path()];
    if (!from) return;
    try {
      const answer = await get<T>(from);
      if (mine !== turn) return;
      [data.value, error.value] = [answer, ''];
    } catch (problem) {
      if (mine === turn && !data.value) error.value = why(problem);
    }
  }
  watch(
    path,
    () => {
      data.value = null;
      void reload();
    },
    { immediate: true },
  );
  if (every) {
    const timer = setInterval(() => document.hidden || void reload(), every);
    onScopeDispose(() => clearInterval(timer));
  }
  return { data, error, reload };
}

/** The time of day, for everything on a page that depends on it. */
export function useNow(every = 1000) {
  const now = ref(Date.now() / 1000);
  const timer = setInterval(() => (now.value = Date.now() / 1000), every);
  onScopeDispose(() => clearInterval(timer));
  return now;
}

export function useMedia(query: string) {
  const list = matchMedia(query);
  const fits = ref(list.matches);
  const look = () => (fits.value = list.matches);
  list.addEventListener('change', look);
  onScopeDispose(() => list.removeEventListener('change', look));
  return fits;
}
