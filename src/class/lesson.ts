// A class as an app sees it: the board, the voices and the pictures, with one clock for all of them.
import { BOARD, GUEST, Lane, VOICE } from '../board/lane.ts';
import { Board } from '../board/ink.ts';
import { Player } from '../sound/player.ts';
import { Track } from '../sound/track.ts';
import { PICTURES } from './line.ts';
import { Pictures } from './pictures.ts';

export class Lesson {
  board = new Board();
  voice = new Track();
  guest = new Track();
  pictures = new Pictures();
  readonly player = new Player(this.board, this.voice, this.guest);
  /** Goes up when the board had to be read again from the beginning. */
  version = 0;

  /** Reads what is new in a lane. Returns when the first new sound begins, if there is one. */
  read(n: number, lane: Lane): number | null {
    switch (n) {
      case BOARD:
        for (const entry of lane.read()) this.board.read(entry);
        return null;
      case VOICE:
        return this.voice.read(lane);
      case GUEST:
        return this.guest.read(lane);
      case PICTURES:
        this.pictures.read(lane);
    }
    return null;
  }

  /** Something at the end of a lane was not true after all. */
  again(n: number, lane: Lane): void {
    lane.again();
    if (n === BOARD) this.player.board = this.board = new Board();
    else if (n === PICTURES) this.pictures = new Pictures();
    else {
      const track = n === VOICE ? this.voice : this.guest;
      track.forget();
    }
    this.version++;
    this.read(n, lane);
  }

  /** A whole lane that comes as a file. */
  add(n: number, bytes: Uint8Array | null | undefined): void {
    if (!bytes?.length) return;
    const lane = new Lane();
    lane.take(0, bytes);
    this.read(n, lane);
  }
  static of(files: (Uint8Array | null)[]): Lesson {
    const lesson = new Lesson();
    files.forEach((bytes, n) => lesson.add(n, bytes));
    return lesson;
  }
}
