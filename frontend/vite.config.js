import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:5000',
        changeOrigin: true,
        timeout: 0,
        proxyTimeout: 0,
        configure: (proxy) => {
          proxy.on('error', (err, req, res) => {
            if (err.code === 'ECONNRESET' || err.code === 'EPIPE') {
              // Normal when browser closes/refreshes an active SSE stream
              return;
            }
            console.warn(`[Vite Proxy] ${err.code || err.message} on ${req?.url}`);
            if (res && !res.headersSent && typeof res.writeHead === 'function') {
              res.writeHead(502, { 'Content-Type': 'application/json' });
              res.end(
                JSON.stringify({
                  success: false,
                  message: 'Backend server unavailable on port 5000.',
                }),
              );
            }
          });
        },
      },
    },
  },
});
