import type { Site } from './types';

/** An answer of the server that says no, in words for whoever asked. */
export class No extends Error {
  readonly status: number;
  constructor(status: number, text: string) {
    super(text);
    this.status = status;
  }
}

/** Is told when a door has been closed: the cookie is too old, or the password still has to be changed. */
export const doors: { closed: (site: Site, status: number) => void } = { closed: () => {} };

export async function call<T>(method: string, path: string, body?: unknown): Promise<T> {
  let answer: Response;
  try {
    answer = await fetch(path, {
      method,
      signal: AbortSignal.timeout(20_000),
      headers: body === undefined ? {} : { 'content-type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new No(0, 'There is no connection to the school right now.');
  }
  if (answer.ok) return (answer.status === 204 ? null : await answer.json()) as T;
  const { text } = (await answer.json().catch(() => ({}))) as { text?: string };
  const site = /^\/api\/(learn|teach|office)\//.exec(path)?.[1] as Site | undefined;
  if (site && !/\/(enter|me|password|practice)$/.test(path) && (answer.status === 401 || answer.status === 403))
    doors.closed(site, answer.status);
  throw new No(answer.status, text ?? 'Something is broken here. It is not your fault.');
}

export const get = <T>(path: string) => call<T>('GET', path);
export const post = <T>(path: string, body: unknown = {}) => call<T>('POST', path, body);
export const put = <T>(path: string, body: unknown) => call<T>('PUT', path, body);
export const remove = <T>(path: string) => call<T>('DELETE', path);

/** One of the lanes of a class that is over. */
export async function lane(path: string): Promise<Uint8Array> {
  const answer = await fetch(path).catch(() => null);
  if (!answer?.ok) throw new No(answer?.status ?? 0, 'The class could not be loaded.');
  return new Uint8Array(await answer.arrayBuffer());
}

export const why = (error: unknown): string => (error instanceof Error ? error.message : String(error));
