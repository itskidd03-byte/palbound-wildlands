import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  server: { host: '0.0.0.0', port: 3002 },
  preview: { host: '0.0.0.0', port: 3002 },
  build: { target: 'es2020', chunkSizeWarningLimit: 2000, sourcemap: false },
});
