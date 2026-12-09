import { defineConfig } from 'vite';

export default defineConfig({
  // relative asset paths, so the built game runs from any folder or sub-path (itch.io, GitHub Pages)
  base: './',
  server: { host: true },   // also serve on your local network, to test on a phone
  build: {
    target: 'es2020',
    chunkSizeWarningLimit: 900,   // three.js alone is about 700 kB before gzip
  },
});
