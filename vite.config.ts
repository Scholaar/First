import { defineConfig } from 'vite';

export default defineConfig({
  // The production site is mounted by Nginx at http://<ip>/first/.
  base: '/first/',
  server: {
    host: '0.0.0.0',
    port: 5173,
    strictPort: true,
  },
  preview: {
    host: '0.0.0.0',
    port: 4173,
    strictPort: true,
  },
});
