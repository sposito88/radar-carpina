import {defineConfig} from 'vite';
import react from '@vitejs/plugin-react';

// base relativa: funciona no GitHub Pages (usuario.github.io/repo/) e em domínio próprio
export default defineConfig({
  base: './',
  plugins: [react()],
  build: {outDir: 'dist', assetsInlineLimit: 0},
});
