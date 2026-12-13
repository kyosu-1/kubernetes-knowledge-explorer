import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  base: '/kubernetes-knowledge-explorer/',
  build: {
    outDir: 'dist',
    sourcemap: false,
  },
});
