import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Em dev, o Vite roda na 5173 e faz proxy de /api para o Express (3000).
// Em producao, o Express serve o build (client/dist) e a API no mesmo processo.
export default defineConfig({
  plugins: [react()],
  server: {
    host: true, // expoe o dev server na LAN tambem
    proxy: {
      '/api': 'http://localhost:3000',
    },
  },
  build: {
    outDir: 'dist',
  },
});
