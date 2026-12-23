import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';
import { GAME_NAME } from './src/text/en.ts';
import { NEW_NAME } from './src/text/land.ts';

export default defineConfig({
  // Relative addresses, so the built game also runs from a subfolder, as on itch.io.
  base: './',
  plugins: [
    react(),
    tailwindcss(),
    {
      name: 'game-name-in-page-title',
      transformIndexHtml: (html) =>
        html.replaceAll('%GAME_NAME%', GAME_NAME).replaceAll('%NEW_NAME%', NEW_NAME),
    },
  ],
  // The look test is the front page. The older game stays playable on its own page.
  build: { rolldownOptions: { input: ['index.html', 'old.html'] } },
  test: { include: ['tests/unit/**/*.test.ts'] },
});
