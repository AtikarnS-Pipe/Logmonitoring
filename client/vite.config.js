import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  
  return {
    plugins: [react()],
    server: {
      port: parseInt(env.VITE_CLIENT_PORT) || 3001,
      proxy: {
        '/api': {
          target: `http://localhost:${env.VITE_SERVER_PORT || 5555}`,
          changeOrigin: true,
          secure: false,
        },
          '/backapi': {
          target: `http://localhost:5007`,
        },
        '/socket.io': {
          target: `http://localhost:${env.VITE_SERVER_PORT || 5555}`,
          changeOrigin: true,
          secure: false,
          ws: true,
        },
      },
    },
    build: {
      outDir: 'dist',
      assetsDir: 'assets',
      sourcemap: false,
      rollupOptions: {
        output: {
          manualChunks: {
            vendor: ['react', 'react-dom'],
            ui: ['lucide-react'],
            charts: ['recharts'],
            network: ['axios', 'socket.io-client'],
          },
        },
      },
    },
    optimizeDeps: {
      include: ['react', 'react-dom', 'axios', 'socket.io-client', 'lucide-react', 'recharts'],
    },
  }
}) 