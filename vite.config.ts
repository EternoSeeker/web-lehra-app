import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ command, mode }) => {
  // GitHub Pages serves the site from /web-lehra-app/, so that is the build default.
  // Hosts that serve from the root (Netlify) set VITE_BASE=/ (see netlify.toml).
  const env = loadEnv(mode, '.', 'VITE_');
  return {
    base: command === 'build' ? (env.VITE_BASE ?? '/web-lehra-app/') : '/',
    plugins: [react()],
    // Large local test recordings; the dev server serves them but need not watch them.
    server: { watch: { ignored: ['**/local-files/**'] } },
    test: {
      environment: 'node',
      include: ['src/**/*.test.ts'],
    },
  };
});
