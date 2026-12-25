import { defineConfig } from 'vite';

// Relative Pfade: Der Ordner dist/ läuft auf jedem Webspace, auch in einem Unterordner.
export default defineConfig({
  base: './',
  build: { rollupOptions: { input: ['index.html', 'impressum.html'] } },
});
