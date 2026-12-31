// Classes are moved and cancelled from two pages, and both times it can be taken back.
import { get, post, put, remove } from '../lib/api';
import { attempt, note } from '../lib/notes';
import { when } from '../lib/say';
import type { ClassCard, Clash } from '../lib/types';

export interface Free {
  against: Clash[];
  free: number[];
}
/** What speaks against another time for a class, and the next times at which nothing does. */
export function free(card: ClassCard, starts: number): Promise<Free> {
  const q = new URLSearchParams({
    class: String(card.id),
    course: String(card.course),
    starts: String(starts),
    minutes: String(card.minutes),
  });
  return get<Free>(`/api/office/free?${q}`);
}

const write = (card: ClassCard, starts: number) =>
  put(`/api/office/classes/${card.id}`, { course: card.course, title: card.title, minutes: card.minutes, starts });

export async function move(card: ClassCard, starts: number, reload: () => Promise<unknown>): Promise<void> {
  if ((await attempt(() => write(card, starts))) === undefined) return;
  const undo = async () => {
    await attempt(() => write(card, card.starts), 'The class is back where it was.');
    await reload();
  };
  note(`“${card.title}”: ${when(starts)}.`, { act: { text: 'Undo', run: () => void undo() } });
  await reload();
}
export async function cancel(card: ClassCard, reload: () => Promise<unknown>): Promise<void> {
  if ((await attempt(() => remove(`/api/office/classes/${card.id}`))) === undefined) return;
  const undo = async () => {
    const { course, lesson, title, starts, minutes } = card;
    await attempt(
      () => post('/api/office/classes', { course, lesson, title, starts, minutes }),
      'The class is in the timetable again.',
    );
    await reload();
  };
  note(`“${card.title}” is cancelled.`, { act: { text: 'Undo', run: () => void undo() } });
  await reload();
}
