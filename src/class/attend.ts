// Being in a class. As long as it is on, that is a line to the server; afterwards it is a few files. Whoever is still
// listening when the class ends hears the rest of it, and notices the difference only by the buttons.
import { computed, onScopeDispose, reactive, ref, shallowRef, triggerRef } from 'vue';
import { BOARD, GUEST, VOICE } from '../board/lane';
import { get, lane, post, why } from '../lib/api';
import { note } from '../lib/notes';
import type { ClassPage, Marks, Site, View } from '../lib/types';
import { Lesson } from './lesson';
import { Line, type Act, type State } from './line';

export type Mode = 'loading' | 'planned' | 'live' | 'tape' | 'gone';

/** Where somebody stopped listening, for the next time. */
const PLACES = 'sabbura.places';
const places = (): Record<string, number> => JSON.parse(localStorage.getItem(PLACES) ?? '{}') as Record<string, number>;
export function remember(id: string, at: number): void {
  const all = Object.entries(places()).filter(([key]) => key !== id);
  localStorage.setItem(PLACES, JSON.stringify(Object.fromEntries([...all.slice(-40), [id, Math.round(at)]])));
}

/** The server believes nobody who has heard more than this in a second, see Purse in core/src/heard.rs. */
const [A_SECOND, FIRST, MOST] = [2.3, 22, 220];

export function useClass(site: Site, id: number) {
  const card = ref<ClassPage | null>(null);
  const mode = ref<Mode>('loading');
  const error = ref('');
  const lesson = shallowRef(new Lesson());
  const line = shallowRef<Line | null>(null);
  const state = ref<State>('opening');
  const view = shallowRef<View | null>(null);
  const marks = shallowRef<Marks | null>(null);
  /** Somebody stands at the board. */
  const teacher = ref(true);
  const pens = ref<number[]>([0, 0, 0, 0]);
  const clock = reactive({ now: 0, edge: 0, long: 0, behind: 0, meets: 0, stamp: 0, waiting: 0 });
  const sound = reactive({ on: false, asked: false });
  const playing = ref(false);
  const heard = shallowRef<[number, number][]>([]);
  const share = ref<number | null>(null);
  const teaches = site !== 'learn';
  const name = `${site}/${id}`;
  let grown = true;
  let turns = 0;
  let first = true;
  let closed = false;
  /** All of the class has come over the line, and nothing has to be loaded. */
  let whole = false;
  /** A recording that nobody has begun to hear shows the board as it was in the end, at this moment. */
  const cover = ref<number | null>(null);

  async function load(): Promise<void> {
    try {
      const found = await get<ClassPage>(`/api/${site}/classes/${id}`);
      if (closed) return;
      card.value = found;
      share.value = found.heard;
      heard.value = found.seconds ?? heard.value;
      marks.value = found.marks ?? marks.value;
      if (found.state === 'on') join();
      else if (found.state === 'planned') mode.value = 'planned';
      else if (!whole) await tape(found);
    } catch (problem) {
      if (mode.value === 'live') return;
      error.value = why(problem);
      mode.value = 'gone';
    }
  }

  // ---- while it is on ------------------------------------------------------------------------------------------------------------------

  function join(): void {
    if (line.value) return;
    const url = new URL(`/api/${site}/classes/${id}/live`, location.href);
    url.protocol = url.protocol.replace('http', 'ws');
    const { player } = lesson.value;
    line.value = new Line(url.href, {
      lane(n) {
        const lanes = line.value!.lanes;
        const began = lesson.value.read(n, lanes[n]!);
        grown = true;
        // Another board in front is to be seen at once, and not only with the next tick.
        if (lesson.value.board.turns.length !== turns) tick();
        if (!line.value!.caughtUp) return;
        if (first) begin();
        else if (began !== null) player.arrived(began);
      },
      cut(n) {
        lesson.value.again(n, line.value!.lanes[n]!);
        grown = true;
        if (n === BOARD) note('Another device has the chalk now.');
      },
      room(next, there) {
        [view.value, teacher.value] = [next, there];
        if (first && line.value!.caughtUp) begin();
      },
      pens: (next) => (pens.value = [...next]),
      state(next) {
        state.value = next;
        if (next === 'over') finish();
        if (next === 'gone' && mode.value === 'live') out();
      },
      no: (text) => note(text, { bad: true }),
    });
    player.edge = () => line.value!.now();
    mode.value = 'live';
  }

  /** The school has closed the line. Why, it says to whoever asks for the class again. */
  function out(): void {
    lesson.value.player.close();
    [lesson.value, line.value, view.value] = [new Lesson(), null, null];
    first = true;
    mode.value = 'loading';
    void load();
  }

  function begin(): void {
    first = false;
    tick();
    const { player, voice } = lesson.value;
    if (teaches) {
      // Teachers are where the class is. They hear those who have the word, and not themselves.
      if (!card.value?.prepared) player.tape.muted.add(voice);
      player.play(line.value!.now());
      void hear(true);
      return;
    }
    const place = places()[name] ?? 0;
    player.play(Math.min(place, Math.max(0, line.value!.now() - player.delay)));
    void hear(true);
  }

  /** The class is over. What is here of it is all of it. */
  function finish(): void {
    const { player } = lesson.value;
    const end = view.value?.ended ?? line.value!.now();
    [player.long, player.edge] = [end, null];
    clock.long = end;
    whole = true;
    mode.value = 'tape';
    void load();
  }

  // ---- afterwards ----------------------------------------------------------------------------------------------------------------------

  async function tape(found: ClassPage): Promise<void> {
    const files = await Promise.all(
      (['board', 'voice', 'guest', 'pictures'] as const).map((which) =>
        lane(`/api/${site}/classes/${id}/lane/${which}`).catch(() => null),
      ),
    );
    if (closed) return;
    if (!files[BOARD] && !files[VOICE]) throw new Error('There is nothing left of this class.');
    const next = Lesson.of(files);
    lesson.value.player.close();
    next.player.long = clock.long = found.long * 1000;
    const place = places()[name] ?? 0;
    const begun = place > 0 && place < clock.long - 3000;
    next.player.seek(begun ? place : 0);
    cover.value = begun ? null : next.board.full(clock.long);
    lesson.value = next;
    tick();
    mode.value = 'tape';
  }
  /** The moment that the board shows. */
  const here = () => cover.value ?? lesson.value.player.now();

  // ---- listening -----------------------------------------------------------------------------------------------------------------------

  async function hear(on: boolean): Promise<void> {
    sound.on = await lesson.value.player.sound(on);
    sound.asked = on;
  }
  function play(): void {
    const { player } = lesson.value;
    cover.value = null;
    if (player.playing) player.pause();
    else {
      void hear(sound.asked || !sound.on);
      player.play(player.now() > player.long - 500 ? 0 : player.now());
    }
    pulse();
  }
  function seek(at: number): void {
    cover.value = null;
    lesson.value.player.seek(at);
    pulse();
  }
  /** Somebody who touches a line wants to hear what was said over it. */
  function listen(at: number): void {
    const { player, voice } = lesson.value;
    cover.value = null;
    player.seek(Math.max(0, voice.sentence(at) - 80));
    if (!player.playing) player.play();
    if (!sound.on) void hear(true);
    pulse();
  }

  function tick(): void {
    [grown, turns] = [false, lesson.value.board.turns.length];
    clock.stamp++;
  }
  function pulse(): void {
    const { player } = lesson.value;
    clock.now = player.now();
    if (mode.value === 'live' && line.value?.started) {
      clock.edge = line.value.now();
      clock.long = Math.max(60_000, clock.edge);
      clock.behind = player.behind;
      clock.waiting = line.value.waiting;
      const wait = player.catchesUpIn();
      clock.meets = wait ? Date.now() / 1000 + wait / 1000 : 0;
      if (clock.behind > 12_000) grown = true;
    }
    playing.value = player.playing;
    if (sound.asked && sound.on !== player.audible) sound.on = player.audible;
  }

  // ---- what was heard ------------------------------------------------------------------------------------------------------------------

  const queue: [from: number, to: number][] = [];
  let purse = FIRST;
  function report(): void {
    if (teaches || !card.value) return;
    const fresh = lesson.value.player.heard();
    if (fresh.length) {
      queue.push(...fresh);
      heard.value = [...heard.value, ...fresh];
      remember(name, lesson.value.player.now());
    }
    purse = Math.min(MOST, purse + A_SECOND * (REPORT / 1000));
    while (queue.length && purse >= 1) {
      const [from, to] = queue[0]!;
      const until = Math.min(to, from + Math.floor(purse));
      if (until >= to) queue.shift();
      else queue[0] = [until, to];
      purse -= until - from;
      if (mode.value === 'live' && state.value === 'open') line.value!.say({ heard: [from, until] });
      else
        post<{ heard: number }>(`/api/${site}/classes/${id}/heard`, { from, to: until }).then(
          (answer) => (share.value = answer.heard),
          () => {},
        );
    }
  }
  const REPORT = 4000;

  const timers = [
    setInterval(pulse, 200),
    setInterval(() => grown && tick(), 1000),
    setInterval(report, REPORT),
    // A class that is planned begins at some time, and a line that was refused may have been too early.
    setInterval(() => mode.value === 'planned' && void load(), 4000),
  ];
  const touched = () => {
    if (sound.asked && !lesson.value.player.audible) void hear(true);
  };
  addEventListener('pointerdown', touched);
  onScopeDispose(() => {
    closed = true;
    report();
    timers.forEach(clearInterval);
    removeEventListener('pointerdown', touched);
    lesson.value.player.close();
    line.value?.close();
  });

  void load();
  const say = (act: Act) => line.value?.say(act);
  const past = computed(() => mode.value === 'tape');
  /** Somebody has written the words down. They come with the first of them. */
  const worded = computed(() => (void clock.stamp, lesson.value.board.words.length > 0));
  /** Whoever writes or speaks here does not hear about it from the line. */
  const grew = () => void (grown = true);
  return {
    card,
    mode,
    past,
    worded,
    grew,
    error,
    lesson,
    line,
    state,
    view,
    marks,
    teacher,
    pens,
    clock,
    sound,
    playing,
    heard,
    share,
    cover,
    here,
    hear,
    play,
    seek,
    listen,
    say,
    load,
    touch: () => triggerRef(lesson),
    GUEST,
  };
}
export type Attended = ReturnType<typeof useClass>;
