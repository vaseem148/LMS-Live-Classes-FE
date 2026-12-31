// A course has the same colour on every page of the office. The six can also be told apart by people who do not see red or
// green: in every pair, next to each other or not.
const COLOURS: Record<string, string> = {
  moon: '#21588b',
  palm: '#52883e',
  electricity: '#d9a040',
  patterns: '#38b0c0',
  bread: '#8c4320',
  sound: '#a067a4',
};
export const colour = (slug: string | null) => COLOURS[slug ?? ''] ?? '#6b7d77';
/** Moon, Palm, Bread: enough where there is no room for the whole title. */
export const short = (slug: string) => slug.charAt(0).toUpperCase() + slug.slice(1);

/** For looking something up as people type it, without accents and capital letters. */
export const plain = (text: string) =>
  text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
/** Whether all the words of a question are in one of the texts. */
export function finder(asked: string): (...texts: string[]) => boolean {
  const words = plain(asked).split(/\s+/).filter(Boolean);
  return (...texts) => {
    const all = texts.map(plain).join(' ');
    return words.every((word) => all.includes(word));
  };
}
