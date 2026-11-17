import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const environment = loadEnv(mode, process.cwd(), 'DEV_')
  return {
    plugins: [react()],
    server: {
      port: 5173,
      strictPort: true,
      proxy: {
        '/api': {
          target: environment.DEV_API_TARGET || 'http://127.0.0.1:5078',
          changeOrigin: true,
          configure(proxy) {
            proxy.on('error', (_error, _request, response) => {
              if ('writeHead' in response && !response.headersSent) {
                response.writeHead(503, { 'Content-Type': 'application/problem+json' })
                response.end(
                  JSON.stringify({
                    status: 503,
                    title: 'Servicio no disponible',
                    detail:
                      'El servicio de acceso no está disponible. Inténtalo de nuevo en unos momentos.',
                  }),
                )
              }
            })
          },
        },
      },
    },
  }
})
