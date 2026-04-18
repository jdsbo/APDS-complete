import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/test-setup.js'],
  },
  // Mirror vite.config.js define so unit tests that touch versionCheck.js
  // still get a real __APP_VERSION__ (not undefined).
  define: {
    __APP_VERSION__: JSON.stringify('test-bundle'),
  },
});
