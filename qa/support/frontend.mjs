import { createServer } from '../../frontend/node_modules/vite/dist/node/index.js';

const [porta, apiUrl, envDir] = process.argv.slice(2);
const servidor = await createServer({
  envDir,
  server: {
    host: '127.0.0.1',
    port: Number(porta),
    strictPort: true,
    proxy: { '/api': { target: apiUrl, changeOrigin: true } },
  },
});
await servidor.listen();
