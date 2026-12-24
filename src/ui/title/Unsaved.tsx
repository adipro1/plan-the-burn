import {
  gameAsText,
  keepPicture,
  playSlot,
  showTitle,
  useAgency,
} from '../../state/agencyStore.ts';
import { useEffect } from 'react';
import type { LandStage } from '../../render/land/LandStage.ts';
import { useLand } from '../../state/landStore.ts';
import { savingText as text } from '../../text/screens.ts';
import { MainButton, SideButton } from '../MainButton.tsx';
import { savesText } from '../../text/screens.ts';
import { saveFile } from './file.ts';

/** The same game was opened somewhere else. This page waits, so that neither spoils the other. */
export function Elsewhere() {
  const slot = useAgency((s) => s.slot);
  return (
    <div className="elsewhere">
      <section
        role="alertdialog"
        aria-label={text.elsewhere}
        className="land-sheet pops w-[460px] p-6"
      >
        <h1 className="text-2xl">{text.elsewhere}</h1>
        <p className="mt-1 text-muted">{text.elsewhereText}</p>
        <div className="mt-5 flex gap-3">
          <MainButton
            onClick={() => {
              if (slot === null || !playSlot(slot)) showTitle('home');
            }}
          >
            {text.here}
          </MainButton>
          <SideButton onClick={() => showTitle('home')}>{text.toTitle}</SideButton>
        </div>
      </section>
    </div>
  );
}

/** The browser does not keep the game, so the player can. */
export function Unsaved() {
  const saving = useAgency((s) => s.saving);
  if (saving !== 'full' && saving !== 'off') return null;
  return (
    <section className="unsaved land-sheet pops">
      <output className="block">{text[saving]}</output>
      <div className="mt-3">
        <SideButton
          onClick={() => saveFile(useAgency.getState().company?.name ?? null, gameAsText() ?? '')}
        >
          {savesText.file}
        </SideButton>
      </div>
    </section>
  );
}

/** Taking one costs a moment, so it happens when a screen opens and seldom, ms. */
const REST = 90_000;
const [WIDE, HIGH] = [296, 160];

/** Keeps a small picture of the land for the list of saved games. */
export function useLandPicture(stage: LandStage | null): void {
  useEffect(() => {
    if (!stage) return undefined;
    let taken = -REST;
    return useAgency.subscribe(({ screen, title }, before) => {
      const opens = screen !== null && before.screen === null;
      if (title !== null || !opens || performance.now() - taken < REST) return;
      if (useLand.getState().mode !== 'land' || stage.inWorkshop) return;
      taken = performance.now();
      stage.photo = (land) => {
        const canvas = document.createElement('canvas');
        canvas.width = WIDE;
        canvas.height = HIGH;
        // The middle of the picture, a little closer than the player sees it.
        const wide = Math.min(land.width, (land.height * WIDE) / HIGH) * 0.72;
        const high = (wide * HIGH) / WIDE;
        const [x, y] = [(land.width - wide) / 2, (land.height - high) * 0.62];
        canvas.getContext('2d')?.drawImage(land, x, y, wide, high, 0, 0, WIDE, HIGH);
        keepPicture(canvas.toDataURL('image/webp', 0.75));
      };
    });
  }, [stage]);
}
