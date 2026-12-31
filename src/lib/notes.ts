// Short messages at the lower edge of the page, one at a time.
import { ref, shallowReactive } from 'vue';
import { why } from './api';

export interface Note {
  text: string;
  bad: boolean;
  /** Something that can be done about it, like taking it back. */
  act?: { text: string; run: () => void };
}
export const noted = ref<Note | null>(null);
/** The sheets that are open, the one on top last. Everything behind it is out of reach, so a note has to be in it. */
export const open = shallowReactive<HTMLElement[]>([]);
let timer: ReturnType<typeof setTimeout> | undefined;

export function note(text: string, more: Partial<Note> = {}): void {
  noted.value = { text, bad: false, ...more };
  clearTimeout(timer);
  timer = setTimeout(() => (noted.value = null), more.act ? 7000 : 4500);
}
export const hush = () => (noted.value = null);

/** Does something, and says so if it did not work. */
export async function attempt<T>(what: () => Promise<T>, done?: string): Promise<T | undefined> {
  try {
    const result = await what();
    if (done) note(done);
    return result;
  } catch (error) {
    note(why(error), { bad: true });
    return undefined;
  }
}
