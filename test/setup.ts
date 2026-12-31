// Tests run in Node. A browser's storage is a map, and a worker is somebody who does nothing.
import { vi } from 'vitest';

class Storage {
  kept = new Map<string, string>();
  getItem = (name: string) => this.kept.get(name) ?? null;
  setItem = (name: string, value: string) => void this.kept.set(name, value);
  removeItem = (name: string) => void this.kept.delete(name);
}
vi.stubGlobal('localStorage', new Storage());
vi.stubGlobal('sessionStorage', new Storage());
vi.stubGlobal(
  'Worker',
  class {
    onmessage = null;
    terminate() {}
  },
);
