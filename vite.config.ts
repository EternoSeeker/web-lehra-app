import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

export default defineConfig(({ command }) => ({
  // GitHub Pages serves the site from /web-lehra-app/; the dev server stays at /.
  base: command === 'build' ? '/web-lehra-app/' : '/',
  plugins: [react()],
  // Large local test recordings; the dev server serves them but need not watch them.
  server: { watch: { ignored: ['**/local-files/**'] } },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
}));
