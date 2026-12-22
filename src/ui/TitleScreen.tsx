import { useGame } from '../state/gameStore.ts';
import { GAME_NAME, en } from '../text/en.ts';
import { MainButton } from './MainButton.tsx';

export function TitleScreen() {
  const ready = useGame((s) => s.ready);
  const launch = useGame((s) => s.launch);
  return (
    <div className="absolute inset-0 flex flex-col justify-end p-6 pb-16 md:justify-center md:p-20">
      <h1 className="max-w-md text-6xl leading-none font-medium tracking-tight text-balance md:text-8xl">
        {GAME_NAME}
      </h1>
      <div className="mt-10">
        <MainButton large onClick={launch} disabled={!ready}>
          {ready ? en.title.launch : en.title.loading}
        </MainButton>
      </div>
    </div>
  );
}
