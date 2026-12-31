// How the text of a lesson is written down. Teachers type it, so there is not much to learn:
//
//   # A heading
//   - one of several things
//   = A sentence for the notebook
//   ! 2 | A figure from the wall chart, and what one sees on it
//   Everything else is text, with *important* words between stars.

export interface Span {
  text: string;
  strong: boolean;
}
export type Block =
  | { kind: 'heading' | 'text' | 'key'; text: Span[] }
  | { kind: 'list'; items: Span[][] }
  | { kind: 'figure'; n: number; text: Span[] };

export function spans(text: string): Span[] {
  return text
    .split(/(\*[^*\n]+\*)/)
    .filter(Boolean)
    .map((part) => (/^\*[^*]+\*$/.test(part) ? { text: part.slice(1, -1), strong: true } : { text: part, strong: false }));
}

export function blocks(body: string): Block[] {
  const out: Block[] = [];
  let open: string[] = [];
  const close = () => {
    if (open.length) out.push({ kind: 'text', text: spans(open.join(' ')) });
    open = [];
  };
  for (const raw of body.split('\n')) {
    const line = raw.trim();
    const [, mark, rest = ''] = /^([#=!-])\s+(.*)$/.exec(line) ?? [];
    if (line && !mark) {
      open.push(line);
      continue;
    }
    close();
    if (!mark) continue;
    const last = out.at(-1);
    const figure = /^(\d+)\s*(?:\|\s*(.*))?$/.exec(rest);
    if (mark === '-' && last?.kind === 'list') last.items.push(spans(rest));
    else if (mark === '-') out.push({ kind: 'list', items: [spans(rest)] });
    else if (mark === '!' && figure) out.push({ kind: 'figure', n: Number(figure[1]), text: spans(figure[2] ?? '') });
    else out.push({ kind: mark === '#' ? 'heading' : mark === '=' ? 'key' : 'text', text: spans(rest) });
  }
  close();
  return out;
}

/** How long it takes to read, in seconds. */
export const reading = (body: string) => (body.split(/\s+/).length / 190) * 60;
