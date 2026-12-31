import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import vue from '@vitejs/plugin-vue';
import type { Plugin } from 'vite';
import { defineConfig } from 'vitest/config';

/** Writes the list of files into the service worker, so that the app opens without a network. */
function offline(): Plugin {
  return {
    name: 'offline',
    apply: 'build',
    // Last of all: Vite still takes empty files out, and one that is missing would stop the installation.
    enforce: 'post',
    generateBundle(_, bundle) {
      const built = Object.keys(bundle).filter((f) => !/\.(map|woff|html)$|-(vietnamese|latin-ext|cyrillic)-|charts\//.test(f));
      const files = ['./', ...built, 'icon.svg', 'manifest.webmanifest'];
      const sum = createHash('sha256');
      for (const f of Object.values(bundle)) sum.update(f.type === 'chunk' ? f.code : f.source);
      const source = readFileSync('src/sw.js', 'utf8')
        .replace("'%FILES%'", JSON.stringify(files))
        .replace('%VERSION%', sum.digest('hex').slice(0, 12));
      this.emitFile({ type: 'asset', fileName: 'sw.js', source });
    },
  };
}

const target = process.env.SABBURA ?? 'http://127.0.0.1:4029';
const proxy = { '/api': { target, ws: true } };
export default defineConfig({
  plugins: [vue(), offline()],
  build: { target: 'es2023', assetsInlineLimit: 0 },
  server: { proxy },
  preview: { proxy },
  test: { setupFiles: 'test/setup.ts' },
});
