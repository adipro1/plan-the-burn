import { GAME_NAME, en } from '../text/en.ts';

export function App() {
  return (
    <main className="flex min-h-dvh flex-col justify-end gap-1 p-6">
      <h1 className="text-2xl font-medium">{GAME_NAME}</h1>
      <p className="font-mono text-sm text-muted tabular-nums">{en.version(APP_VERSION)}</p>
    </main>
  );
}
