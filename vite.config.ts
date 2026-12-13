import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules')) {
            if (id.includes('three')) return 'vendor-three';
            if (id.includes('lucide-react')) return 'vendor-icons';
            if (id.includes('react') || id.includes('zustand')) return 'vendor-react';
          }
          if (
            id.includes('/shared/monsters') ||
            id.includes('/shared/systemsExpanded') ||
            id.includes('/shared/racesExpanded') ||
            id.includes('/shared/originsExpanded') ||
            id.includes('/shared/backgroundsExpanded') ||
            id.includes('/shared/talentsExpanded')
          ) {
            return 'game-data-expanded';
          }
          return undefined;
        },
      },
    },
  },
  server: {
    host: true,
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://localhost:3001',
        changeOrigin: true,
      },
      '/ws': {
        target: 'ws://localhost:3001',
        ws: true,
      },
    },
  },
});
