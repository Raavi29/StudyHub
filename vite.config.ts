import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [react()],
  server: { proxy: { '/api': 'http://127.0.0.1:3001' } },
  test: {
    // Server tests run in Node; the screen tests ask for a browser-like page at the top of the file.
    environment: 'node',
    include: ['tests/**/*.test.{js,ts,tsx}'],
  },
});
