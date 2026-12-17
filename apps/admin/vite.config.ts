import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Admin is an internal English-only tool; farmer-facing apps are EN + TE.
export default defineConfig({
  base: './',
  plugins: [react()],
  server: { host: true, port: 5173 },
  preview: { host: true, port: 4173 },
});
