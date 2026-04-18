import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Bundle version: package.json version + build timestamp.
// Embedded via __APP_VERSION__ define for VersionBanner to compare against /api/version.
const pkg = JSON.parse(fs.readFileSync(path.join(__dirname, 'package.json'), 'utf8'));
const BUILD_VERSION = `${pkg.version}-${Date.now().toString(36)}`;

export default defineConfig({
  root: __dirname,
  plugins: [react()],
  define: {
    __APP_VERSION__: JSON.stringify(BUILD_VERSION),
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    sourcemap: true,
    manifest: true,
    rollupOptions: {
      output: {
        // P-FE-4: lazy chunk for recharts so it does not block initial bundle.
        // Vite 8 / Rolldown requires manualChunks to be a function (the object
        // syntax supported in Vite 5/6 was removed). Returns the chunk name or
        // undefined to fall through to default chunking.
        manualChunks: (id) => {
          if (id.includes('node_modules/recharts')) return 'recharts';
          if (id.includes('node_modules/d3')) return 'recharts'; // recharts d3 deps
          return undefined;
        },
      },
    },
  },
  server: {
    port: 5173,
    strictPort: true,
    proxy: {
      // Dev proxy: Vite forwards /api/* to Express on :5000 so frontend code
      // can call same-origin endpoints without CORS preflight in dev.
      '/api': {
        target: 'http://localhost:5000',
        changeOrigin: true,
      },
    },
  },
  // P-FE-1 explicit envPrefix so only VITE_ prefixed vars are bundled.
  // Backend secrets (NEWSAPI_KEY, etc.) MUST NOT be prefixed VITE_ — they would leak.
  envPrefix: ['VITE_'],
});
