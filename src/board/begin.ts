// The graphics card needs a moment before it can draw, on the first visit even most of a second. The page does not wait for it.
import { Slate } from './chalk';

/** Makes a slate once the page is on the screen, and hands it over as soon as it can draw. Returns how to put it away. */
export function begin(canvas: HTMLCanvasElement, done: (slate: Slate) => void, failed: (why: string) => void): () => void {
  let slate: Slate | null = null;
  let [turn, later] = [0, 0];
  function look(): void {
    try {
      slate ??= new Slate(canvas);
      if (!slate.ready()) return void (turn = requestAnimationFrame(look));
    } catch (error) {
      return failed(error instanceof Error ? error.message : '');
    }
    done(slate);
  }
  turn = requestAnimationFrame(() => (later = window.setTimeout(look)));
  return () => {
    cancelAnimationFrame(turn);
    clearTimeout(later);
    slate?.forget();
  };
}
