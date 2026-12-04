import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath, URL } from 'node:url';

export default defineConfig(({ mode }) => {
  // Loads frontend/.env*. Only VITE_* values reach the browser; API_PROXY_TARGET stays in the dev server.
  const env = loadEnv(mode, process.cwd(), '');

  return {
    plugins: [react()],
    resolve: {
      alias: [
        {
          find: '@shared',
          replacement: fileURLToPath(new URL('../backend/src/shared/index.ts', import.meta.url)),
        },
        // zod is resolved from this folder's own node_modules, so the frontend needs no backend install.
        { find: /^zod$/, replacement: fileURLToPath(new URL('./node_modules/zod', import.meta.url)) },
        { find: '@', replacement: fileURLToPath(new URL('./src', import.meta.url)) },
      ],
    },
    server: {
      port: 5173,
      // The shared schemas are imported from the backend folder; the dev server may serve them.
      fs: { allow: ['.', '../backend/src/shared'] },
      // Same-origin API in dev so cookies stay SameSite=Strict and CORS stays closed.
      proxy: { '/api': env.API_PROXY_TARGET || 'http://localhost:4000' },
    },
  };
});
