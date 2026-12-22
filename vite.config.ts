import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';
import { GAME_NAME } from './src/text/en.ts';

export default defineConfig({
  // Relative addresses, so the built game also runs from a subfolder, as on itch.io.
  base: './',
  plugins: [
    react(),
    tailwindcss(),
    {
      name: 'game-name-in-page-title',
      transformIndexHtml: (html) => html.replaceAll('%GAME_NAME%', GAME_NAME),
    },
  ],
  test: { include: ['tests/unit/**/*.test.ts'] },
});
