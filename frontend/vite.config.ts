import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import basicSsl from '@vitejs/plugin-basic-ssl';

// `npm run dev:https` (modo "https") serve com certificado autoassinado: o
// navegador do celular só libera a câmera (leitura de QR Code) em HTTPS quando
// o acesso é pelo IP da rede. O `npm run dev` normal segue em HTTP.
export default defineConfig(({ mode }) => ({
  plugins: [react(), ...(mode === 'https' ? [basicSsl()] : [])],
  server: {
    port: 5173,
    host: true,
    proxy: {
      '/api': {
        // API_ALVO aponta o front local para outro backend (o publicado, por
        // exemplo). Atenção: aí os dados alterados são os de verdade.
        target: process.env.API_ALVO ?? 'http://localhost:3000',
        changeOrigin: true,
      },
    },
  },
}));
