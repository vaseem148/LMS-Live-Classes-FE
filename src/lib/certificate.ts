// Reads a certificate and checks who has signed it, without asking anybody. The same thing is done by certificate.rs.
import { hashes, verify } from '@noble/ed25519';
import { sha512 } from '@noble/hashes/sha2.js';

// The browser has this as well, but only on pages that came over https.
hashes.sha512 = sha512;

export interface Paper {
  number: string;
  school: string;
  name: string;
  course: string;
  /** Days since 1970. */
  day: number;
  score: number;
  minutes: number;
}
const FORM = 1;
const SIGNED = 64;

export function bytesOf(code: string): Uint8Array {
  const plain = atob(code.trim().replaceAll('-', '+').replaceAll('_', '/'));
  return Uint8Array.from(plain, (letter) => letter.charCodeAt(0));
}
export function codeOf(bytes: Uint8Array): string {
  return btoa(String.fromCharCode(...bytes))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replaceAll('=', '');
}

/** Everything that stands on the paper, as it is signed. */
export function written(paper: Paper): Uint8Array {
  const out: number[] = [FORM];
  const number = (value: number) => out.push((value >>> 24) & 255, (value >>> 16) & 255, (value >>> 8) & 255, value & 255);
  number(paper.day);
  out.push(paper.score & 255);
  number(paper.minutes);
  for (const text of [paper.number, paper.school, paper.name, paper.course]) {
    const bytes = new TextEncoder().encode([...text].slice(0, 60).join(''));
    out.push(bytes.length, ...bytes);
  }
  return new Uint8Array(out);
}

export interface Opened {
  paper: Paper;
  content: Uint8Array;
  signature: Uint8Array;
}
/** What a code says. Whether it is true is another question. */
export function open(code: string): Opened | null {
  let bytes: Uint8Array;
  try {
    bytes = bytesOf(code);
  } catch {
    return null;
  }
  if (bytes.length < SIGNED + 14 || bytes[0] !== FORM) return null;
  const content = bytes.slice(0, -SIGNED);
  const view = new DataView(content.buffer);
  const words = new TextDecoder('utf-8', { fatal: true });
  let at = 10;
  try {
    const text = () => {
      const long = content[at]!;
      const part = content.subarray(at + 1, at + 1 + long);
      if (part.length !== long) throw new Error('cut off');
      at += 1 + long;
      return words.decode(part);
    };
    const [number, school, name, course] = [text(), text(), text(), text()];
    if (at !== content.length) return null;
    return {
      paper: { number, school, name, course, day: view.getUint32(1), score: content[5]!, minutes: view.getUint32(6) },
      content,
      signature: bytes.slice(-SIGNED),
    };
  } catch {
    return null;
  }
}

export function genuine(content: Uint8Array, signature: Uint8Array, key: Uint8Array): boolean {
  try {
    return verify(signature, content, key, { zip215: false });
  } catch {
    return false;
  }
}

const KEY = 'sabbura.key';
/** The public key of the school. Whoever has been here once can check a certificate in a cellar. */
export async function schoolKey(): Promise<Uint8Array | null> {
  try {
    const { key } = (await fetch('/api/front', { signal: AbortSignal.timeout(6000) }).then((answer) => answer.json())) as {
      key: number[];
    };
    localStorage.setItem(KEY, codeOf(new Uint8Array(key)));
    return new Uint8Array(key);
  } catch {
    const kept = localStorage.getItem(KEY);
    return kept ? bytesOf(kept) : null;
  }
}
