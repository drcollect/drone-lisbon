import { defineConfig } from 'vite';
export default defineConfig({ base: './', server: { port: 5310, strictPort: true, watch: { ignored: ['**/data/**', '**/shots/**', '**/.venv/**'] } }, build: { target: 'es2022', rollupOptions: { input: ['index.html', 'credits.html'] }, chunkSizeWarningLimit: 4000 } });
