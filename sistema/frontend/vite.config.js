import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Em desenvolvimento, as chamadas para /api são repassadas para a API (porta 3001).
// API_URL permite apontar para outra API (usado pelos testes de interface).
export default defineConfig({
  plugins: [react()],
  server: {
    port: Number(process.env.WEB_PORT) || 5173,
    strictPort: true,
    host: true,
    proxy: { '/api': process.env.API_URL || 'http://localhost:3001' },
  },
});
