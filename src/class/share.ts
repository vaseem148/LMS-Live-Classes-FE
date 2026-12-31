// Pictures for the board: from a file, from the clipboard, or from the screen, which gives a new one when it has changed.
const WIDEST = 1500;
/** The server takes no message above a megabyte, and a phone does not like large ones either. */
const LARGEST = 420_000;

export interface Shot {
  bytes: Uint8Array;
  wide: number;
  high: number;
}

/** Makes a picture small enough to be sent to a whole class. */
export async function shrink(source: ImageBitmap | HTMLVideoElement): Promise<Shot> {
  const [w, h] = source instanceof HTMLVideoElement ? [source.videoWidth, source.videoHeight] : [source.width, source.height];
  for (let part = Math.min(1, WIDEST / Math.max(w, h)), quality = 0.82; ; part *= 0.8, quality = Math.max(0.5, quality - 0.1)) {
    const [wide, high] = [Math.max(1, Math.round(w * part)), Math.max(1, Math.round(h * part))];
    const canvas = Object.assign(document.createElement('canvas'), { width: wide, height: high });
    canvas.getContext('2d')!.drawImage(source, 0, 0, wide, high);
    const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/webp', quality));
    if (!blob) throw new Error('This picture cannot be read.');
    if (blob.size <= LARGEST || part < 0.1) return { bytes: new Uint8Array(await blob.arrayBuffer()), wide, high };
  }
}

export async function fromFile(file: Blob): Promise<Shot> {
  const picture = await createImageBitmap(file).catch(() => {
    throw new Error('This file is not a picture that a browser can show.');
  });
  return shrink(picture);
}

/** The screen of a teacher. Slides and pages of a book stand still most of the time, so pictures are enough. */
export class Screen {
  readonly #stream: MediaStream;
  readonly #video: HTMLVideoElement;
  readonly #timer: ReturnType<typeof setInterval>;
  #last: Uint8ClampedArray | null = null;
  #sent = 0;
  #busy = false;

  private constructor(stream: MediaStream, video: HTMLVideoElement, out: (shot: Shot) => void, end: () => void) {
    this.#stream = stream;
    this.#video = video;
    stream.getVideoTracks()[0]!.addEventListener('ended', () => {
      this.close();
      end();
    });
    this.#timer = setInterval(() => void this.#look(out), 700);
    void this.#look(out);
  }

  static async open(out: (shot: Shot) => void, end: () => void): Promise<Screen> {
    const stream = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: 5 }, audio: false });
    const video = Object.assign(document.createElement('video'), { srcObject: stream, muted: true });
    await video.play();
    return new Screen(stream, video, out, end);
  }

  /** Whether a small picture of the screen differs from the last one that went out. */
  #changed(): Uint8ClampedArray | null {
    const small = Object.assign(document.createElement('canvas'), { width: 96, height: 54 });
    const pen = small.getContext('2d', { willReadFrequently: true })!;
    pen.drawImage(this.#video, 0, 0, 96, 54);
    const now = pen.getImageData(0, 0, 96, 54).data;
    if (!this.#last) return now;
    let other = 0;
    for (let i = 0; i < now.length; i += 4)
      if (Math.abs(now[i]! - this.#last[i]!) + Math.abs(now[i + 1]! - this.#last[i + 1]!) > 24) other++;
    return other > 12 ? now : null;
  }

  async #look(out: (shot: Shot) => void): Promise<void> {
    if (this.#busy || !this.#video.videoWidth || performance.now() - this.#sent < 3500) return;
    const now = this.#changed();
    if (!now) return;
    this.#busy = true;
    try {
      out(await shrink(this.#video));
      [this.#last, this.#sent] = [now, performance.now()];
    } finally {
      this.#busy = false;
    }
  }

  close(): void {
    clearInterval(this.#timer);
    this.#stream.getTracks().forEach((track) => track.stop());
  }
}
