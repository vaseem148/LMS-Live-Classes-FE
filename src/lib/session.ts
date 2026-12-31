// Who has come through which door. Each of the three websites has its own visitor.
import { reactive } from 'vue';
import { call, get, post } from './api';
import type { Session, Site } from './types';

export const sessions = reactive<Record<Site, Session | null>>({ learn: null, teach: null, office: null });
const asked = new Map<Site, Promise<Session | null>>();

/** Asks the server only once. */
export function visitor(site: Site): Promise<Session | null> {
  let answer = asked.get(site);
  if (!answer) {
    answer = get<Session>(`/api/${site}/me`).then(
      (session) => (sessions[site] = session),
      () => (sessions[site] = null),
    );
    asked.set(site, answer);
  }
  return answer;
}
export function came(site: Site, session: Session | null): void {
  sessions[site] = session;
  if (session) asked.set(site, Promise.resolve(session));
  else asked.delete(site);
}
export async function leave(site: Site): Promise<void> {
  await call('POST', `/api/${site}/leave`, {}).catch(() => {});
  came(site, null);
}

const KEY = 'sabbura.practice';
export const practiceKey = (): string | null => localStorage.getItem(KEY);

/** Signs in with a slip. One from the office of a practice school opens only the door of that school. */
export async function enter(site: Site, login: string, password: string, school = practiceKey()): Promise<Session> {
  const session = await post<Session>(`/api/${site}/enter`, { login, password, key: school });
  if (session.school.practice) localStorage.setItem(KEY, session.school.practice);
  came(site, session);
  return session;
}

/** Opens the practice school of this browser, or the one with this key, and goes in through a door. */
export async function practise(site: Site, key?: string): Promise<Session> {
  const school = key ?? (await post<{ key: string }>('/api/practice', { key: practiceKey() })).key;
  const session = await post<Session>(`/api/${site}/practice`, { key: school });
  localStorage.setItem(KEY, school);
  came(site, session);
  return session;
}
