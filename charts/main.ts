import '@fontsource-variable/besley/index.css';
import '@fontsource-variable/besley/wght-italic.css';
import { BLACK, css, HIGH, paint, sheet, weather, WIDE, type Pen } from './brush.ts';

/** A chart: what is painted, and what is written on it afterwards. */
export interface Chart {
  model(pen: Pen): void;
  letters(pen: Pen): void;
}
const CHARTS = import.meta.glob<{ default: Chart }>(['./*.ts', '!./main.ts', '!./brush.ts', '!./prepare.ts']);

const ask = new URLSearchParams(location.search);
const slug = ask.get('chart') ?? 'moon';
await Promise.all(['480 40px "Besley Variable"', 'italic 480 40px "Besley Variable"'].map((font) => document.fonts.load(font)));
const { default: chart } = await CHARTS[`./${slug}.ts`]!();
const seed = [...slug].reduce((sum, letter) => sum * 31 + letter.charCodeAt(0), 7) >>> 0;

const model = sheet();
model.fillStyle = css(BLACK);
model.fillRect(0, 0, WIDE, HIGH);
chart.model(model);
const letters = sheet();
chart.letters(letters);
if (ask.has('model')) {
  model.drawImage(letters.canvas, 0, 0);
  document.body.append(model.canvas);
} else document.body.append(weather(paint(model, seed % 9973), letters, seed % 7919).canvas);
document.title = 'done';
