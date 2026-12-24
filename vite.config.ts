import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

/**
 * Builds the offline service worker (pwa/sw.js) into dist/sw.js with the exact list
 * of files to precache: every bundled asset plus everything in public/. The version
 * is a hash of all of their contents, so any change to code or data ships a new worker.
 *
 * Chunks that are only reached through a dynamic import() are left out of the precache, so a first visit does not download them.
 * The worker's runtime cache keeps them once they have been used.
 *
 * The assembly info page is a dynamic import() too, but a small one, and it should open
 * offline after one visit (like its data, public/data/officials.json), so its chunks are
 * precached anyway.
 */
const PRECACHE_LAZY = /[\\/]src[\\/]components[\\/](AssemblyPage\.tsx|assembly[\\/])/;

function pwa(): Plugin {
  const publicDir = 'public';
  const listPublic = (dir: string): string[] =>
    readdirSync(dir).flatMap((name) => {
      const p = join(dir, name);
      return statSync(p).isDirectory() ? listPublic(p) : [relative(publicDir, p).replaceAll('\\', '/')];
    });

  return {
    name: 'gce-pwa',
    apply: 'build',
    generateBundle(_options, bundle) {
      // what the page needs at start: entry chunks and everything they import statically
      const eager = new Set<string>();
      const walk = (name: string) => {
        const c = bundle[name];
        if (eager.has(name) || !c || c.type !== 'chunk') return;
        eager.add(name);
        c.viteMetadata?.importedCss.forEach((css) => eager.add(css));
        c.viteMetadata?.importedAssets.forEach((a) => eager.add(a));
        c.imports.forEach(walk);
      };
      for (const [name, c] of Object.entries(bundle)) if (c.type === 'chunk' && c.isEntry) walk(name);
      // on-demand chunks that are precached anyway (the info page), with what they import
      for (const [name, c] of Object.entries(bundle)) {
        if (c.type === 'chunk' && !eager.has(name) && c.moduleIds.some((id) => PRECACHE_LAZY.test(id))) walk(name);
      }
      const lazy = new Set<string>();
      for (const [name, c] of Object.entries(bundle)) {
        if (c.type !== 'chunk' || eager.has(name)) continue;
        lazy.add(name);
        c.viteMetadata?.importedCss.forEach((css) => { if (!eager.has(css)) lazy.add(css); });
      }

      const hash = createHash('sha256');
      const files: string[] = [];
      for (const [fileName, chunk] of Object.entries(bundle)) {
        if (fileName.endsWith('.map')) continue;
        files.push(fileName);
        hash.update(fileName);
        hash.update(chunk.type === 'chunk' ? chunk.code : chunk.source);
      }
      for (const file of listPublic(publicDir)) {
        files.push(file);
        hash.update(file);
        hash.update(readFileSync(join(publicDir, file)));
      }
      const version = hash.digest('hex').slice(0, 12);
      const precache = files.filter((f) => f !== 'index.html' && !lazy.has(f)).sort();
      const source = readFileSync('pwa/sw.js', 'utf8')
        .replace('__VERSION__', version)
        .replace('__PRECACHE__', JSON.stringify(precache, null, 2))
        .replace('__LAZY__', JSON.stringify([...lazy].sort(), null, 2));
      if (/__(VERSION|PRECACHE|LAZY)__/.test(source)) {
        this.error('pwa/sw.js: a placeholder was left unfilled');
      }
      this.emitFile({ type: 'asset', fileName: 'sw.js', source });
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss(), pwa()],
});
