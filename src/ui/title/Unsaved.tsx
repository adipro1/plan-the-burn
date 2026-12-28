import {
  gameAsText,
  keepPicture,
  moveAway,
  playSlot,
  showTitle,
  useAgency,
} from '../../state/agencyStore.ts';
import { useEffect, useState } from 'react';
import { create } from 'zustand';
import type { LandStage } from '../../render/land/LandStage.ts';
import { isEmbedded, openOwnWindow, showOwnWindow } from '../../state/ownWindow.ts';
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

/** The game has moved to a window of its own. */
export function Moved() {
  return (
    <div className="elsewhere">
      <section role="alertdialog" aria-label={text.moved} className="land-sheet pops w-[460px] p-6">
        <h1 className="text-2xl">{text.moved}</h1>
        <p className="mt-1 text-muted">{text.movedText}</p>
        <div className="mt-5 flex gap-3">
          <MainButton onClick={showOwnWindow}>{text.show}</MainButton>
          <SideButton onClick={() => moveAway(false)}>{text.stay}</SideButton>
        </div>
      </section>
    </div>
  );
}

const useNote = create<{ closed: boolean }>()(() => ({ closed: false }));

/**
 * The browser does not keep the game, so the player can. The box stands where nobody speaks, and
 * once it was closed only a small sign stays. Nothing is shown over a flight or an open screen.
 */
export function Unsaved() {
  const saving = useAgency((s) => s.saving);
  const title = useAgency((s) => s.title);
  const screen = useAgency((s) => s.screen);
  const mode = useLand((s) => s.mode);
  const { closed } = useNote();
  const [blocked, setBlocked] = useState(false);
  if (saving !== 'full' && saving !== 'off') return null;
  if (title === null ? screen !== null || mode !== 'land' : title !== 'home') return null;
  const inside = saving === 'off' && isEmbedded();
  // On the title nothing can be lost yet, so only what helps is said there.
  if (title !== null && !inside) return null;
  if (closed && title === null)
    return (
      <button
        type="button"
        className="unsaved unsaved-sign land-sheet"
        onClick={() => useNote.setState({ closed: false })}
      >
        {text.sign}
      </button>
    );
  return (
    <section className="unsaved land-sheet pops">
      {title === null && (
        <button
          type="button"
          aria-label={text.close}
          title={text.close}
          className="round-button unsaved-close"
          onClick={() => useNote.setState({ closed: true })}
        >
          <svg viewBox="0 0 20 20" className="size-5 stroke-current stroke-2" aria-hidden="true">
            <path d="M5 5l10 10M15 5L5 15" />
          </svg>
        </button>
      )}
      <output className="block pr-8">
        {blocked ? text.blocked : inside ? text.inside : text[saving]}
        {title !== null && ` ${text.insideTitle}`}
      </output>
      <div className="mt-3 flex flex-col items-start gap-2">
        {inside && <MainButton onClick={() => setBlocked(!openOwnWindow())}>{text.own}</MainButton>}
        {title === null && (
          <SideButton
            onClick={() => saveFile(useAgency.getState().company?.name ?? null, gameAsText() ?? '')}
          >
            {savesText.file}
          </SideButton>
        )}
      </div>
    </section>
  );
}

/** The land changes slowly, so a new one is seldom needed, ms. */
const REST = 90_000;
const [WIDE, HIGH] = [296, 160];

/** Turns the dots into a small file, as a data address. The browser does it on the side. */
async function pack(dots: Uint8ClampedArray<ArrayBuffer>): Promise<string | null> {
  const canvas = document.createElement('canvas');
  canvas.width = WIDE;
  canvas.height = HIGH;
  const row = WIDE * 4;
  const upright = new ImageData(WIDE, HIGH);
  for (let y = 0; y < HIGH; y++)
    upright.data.set(dots.subarray(y * row, (y + 1) * row), (HIGH - 1 - y) * row);
  // This one stays away from the graphics chip.
  canvas.getContext('2d', { willReadFrequently: true })?.putImageData(upright, 0, 0);
  const file = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/webp', 0.75));
  if (!file) return null;
  return new Promise((done, fail) => {
    const reader = new FileReader();
    reader.addEventListener('load', () => done(String(reader.result)));
    reader.addEventListener('error', () => fail(new Error('The picture cannot be read')));
    reader.readAsDataURL(file);
  });
}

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
      const { slot } = useAgency.getState();
      stage
        .copy(WIDE, HIGH)
        .then(pack)
        .then((picture) => {
          // By now another game may have been opened.
          const { slot: open, title: page } = useAgency.getState();
          if (picture && page === null && open === slot) keepPicture(picture);
        })
        // The list then shows the picture from before, or none.
        .catch(() => undefined);
    });
  }, [stage]);
}
