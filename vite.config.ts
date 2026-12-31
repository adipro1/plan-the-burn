import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';
import { GAME_NAME } from './src/text/en.ts';
import { NEW_NAME } from './src/text/land.ts';

/** `npm run itch` makes the version for itch.io, without the older game. */
const forItch = process.env['VITE_ITCH'] === '1';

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
  // The older game stays playable on a page of its own, but only on the test link.
  build: {
    rolldownOptions: { input: forItch ? ['index.html'] : ['index.html', 'old.html', 'mars.html'] },
  },
  // Some tests play whole chapters. The usual 5 seconds are too few for them on a busy computer, and
  // the limit is only there to end a test that hangs.
  test: { include: ['tests/unit/**/*.test.ts'], testTimeout: 30_000 },
});
