import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// CLOSEST is a static site: the host's browser is the game server.
// base './' lets the build run from any folder or sub-path (GitHub Pages, Netlify, a USB stick…).
export default defineConfig({
  base: './',
  plugins: [react()],
  server: { host: true, port: 5173 },
  build: { outDir: 'dist' },
});
