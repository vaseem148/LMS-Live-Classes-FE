import { afterEach, describe, expect, it, vi } from 'vitest';
import { bytesOf, codeOf, genuine, open, schoolKey, written } from '../src/lib/certificate';

// Signed by a running server.
const CODE =
  'AQAAUVFbAAABOAhTUEVDSU1FThZTYWJidXJhIEV2ZW5pbmcgU2Nob29sC0FtYWwgU2FtcGxlFFRoZSBtb29uIGFuZCB0aGUgc2t5wlL4QQo9K16h1FPQWOPDxECc8zFq-nrUnw_OUlTufBRIzAsL-E8Ezvyn7LT5ZkliflfTJm-arIa0-M0kDOJ2Bg';
const KEY = Uint8Array.from([
  47, 86, 246, 252, 193, 236, 43, 10, 168, 90, 246, 109, 57, 148, 230, 123, 98, 97, 76, 40, 75, 254, 85, 239, 91, 195, 40, 85, 7,
  101, 159, 145,
]);
const good = (code: string, key = KEY) => {
  const opened = open(code);
  return !!opened && genuine(opened.content, opened.signature, key);
};

describe('a certificate', () => {
  it('says what the server has written, and is genuine', () => {
    expect(open(CODE)!.paper).toEqual({
      number: 'SPECIMEN',
      school: 'Sabbura Evening School',
      name: 'Amal Sample',
      course: 'The moon and the sky',
      day: 20_817,
      score: 91,
      minutes: 312,
    });
    expect(good(CODE)).toBe(true);
    expect(good(` ${CODE}\n`)).toBe(true);
  });

  it('is written down here as on the server, letter by letter', () => {
    const { paper, content } = open(CODE)!;
    expect([...written(paper)]).toEqual([...content]);
    const arabic = { ...paper, name: 'نور رحمن', course: 'Ä'.repeat(80) };
    const again = open(codeOf(new Uint8Array([...written(arabic), ...new Uint8Array(64)])))!.paper;
    expect([again.name, again.course]).toEqual(['نور رحمن', 'Ä'.repeat(60)]);
  });

  it('is worth nothing as soon as a single bit of it is another one', () => {
    const bytes = bytesOf(CODE);
    for (let i = 0; i < bytes.length; i++) {
      const other = bytes.slice();
      other[i]! ^= 1 << (i % 8);
      expect(good(codeOf(other)), `byte ${i}`).toBe(false);
    }
  });

  it('is worth nothing with a better name or a better mark', () => {
    const { paper, signature } = open(CODE)!;
    for (const change of [
      { score: 100 },
      { name: 'Amal Simple' },
      { course: 'The moon and the skies' },
      { day: paper.day + 1 },
    ]) {
      expect(genuine(written({ ...paper, ...change }), signature, KEY)).toBe(false);
    }
  });

  it('is not genuine for another school', () => {
    expect(
      good(
        CODE,
        KEY.map((byte, i) => (i ? byte : byte ^ 1)),
      ),
    ).toBe(false);
    expect(good(CODE, new Uint8Array(32))).toBe(false);
  });

  it('is nothing at all when it is something else', () => {
    for (const code of ['', 'hello', '%%%', CODE.slice(0, 90), `AQ${CODE}`, CODE.slice(4), 'A'.repeat(200)])
      expect(good(code), code).toBe(false);
  });
});

describe('the key of the school', () => {
  afterEach(() => void vi.unstubAllGlobals());
  it('is kept for the day on which there is no network', async () => {
    const storage = globalThis.localStorage;
    vi.stubGlobal('fetch', () => Promise.reject(new Error('no network')));
    expect(await schoolKey()).toBeNull();
    vi.stubGlobal('fetch', () => Promise.resolve({ json: () => Promise.resolve({ key: [...KEY] }) }));
    expect(await schoolKey()).toEqual(KEY);
    vi.stubGlobal('fetch', () => Promise.reject(new Error('no network')));
    vi.stubGlobal('localStorage', storage);
    expect(await schoolKey()).toEqual(KEY);
  });
});
