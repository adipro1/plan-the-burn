import { useGame } from '../state/gameStore.ts';
import { GAME_NAME, en } from '../text/en.ts';
import { MainButton } from './MainButton.tsx';

export function TitleScreen() {
  const ready = useGame((s) => s.ready);
  const launch = useGame((s) => s.launch);
  return (
    <div className="absolute inset-0 flex flex-col justify-end p-6 pb-16 md:p-20 md:pb-24">
      <h1 className="max-w-md text-6xl leading-none font-medium tracking-tight text-balance md:text-8xl">
        {GAME_NAME}
        <BurnMark />
      </h1>
      <div className="mt-10">
        <MainButton large onClick={launch} disabled={!ready}>
          {ready ? en.title.launch : en.title.loading}
        </MainButton>
      </div>
    </div>
  );
}

/** The handle that the player will pull, as part of the name. */
function BurnMark() {
  return (
    <svg
      viewBox="0 0 150 60"
      aria-hidden="true"
      className="ml-[0.16em] inline-block h-[0.42em] stroke-plan align-[0.05em]"
    >
      <circle cx="9" cy="30" r="6" className="fill-none" strokeWidth="5" />
      <path d="M17 30h84" strokeWidth="6" />
      <circle cx="121" cy="30" r="27" className="fill-plan stroke-none" />
      <path d="M115 18l12 12-12 12" className="fill-none stroke-ground" strokeWidth="6" />
    </svg>
  );
}
