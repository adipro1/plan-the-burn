import { useEffect, useEffectEvent, useRef, useState } from 'react';
import type { DriveState } from '../../../game/company/mars/drive.ts';
import { DriveScene, nameOf } from '../../../render/mars/drive/DriveScene.ts';
import { type DriveView, bestOf } from '../../../render/mars/drive/film.ts';
import { findWords, marsDriveText as text } from '../../../text/mars-drive.ts';
import { SideButton } from '../../MainButton.tsx';
import '../../flight/meet.css';
import { Opening } from '../films/Frame.tsx';
import { useFilmSound } from '../films/sound.ts';
import type { FilmStage } from '../films/stage.ts';
import { useFilm } from '../films/useFilm.ts';
import './drive.css';
import { driveSound } from './sound.ts';

/** One order as a film. With `leg` null the rover stands where it is, behind the cards. */
export default function DriveFilm({
  stage,
  state,
  leg,
  onDone,
}: {
  stage: FilmStage;
  state: DriveState;
  leg: number | null;
  onDone: () => void;
}) {
  // The order and the drive before it are the film. The same again from the save is no new film.
  const name = `${nameOf(state, state.legs.length - 1)} ${String(leg)}`;
  const playing = useRef('');
  const [view, setView] = useState<{ of: string; key: DriveView } | null>(null);
  const [failed, setFailed] = useState(false);

  const scene = useFilm(
    stage,
    async (gl, noise, livery) => {
      const made = await DriveScene.make(gl, noise, livery, state);
      // Its first ground is there before the dark is over.
      made.play(state, leg);
      playing.current = name;
      return made;
    },
    () => setFailed(true),
  );
  const follow = useEffectEvent((one: DriveScene, of: string) => {
    if (playing.current !== of) {
      playing.current = of;
      one.play(state, leg);
    }
    one.listen({ onView: (key) => setView({ of, key }), onEnd: () => onDone() });
    DriveScene.live = one;
    // The picture for the album costs nothing now, because the film stops there anyway.
    if (leg !== null) void one.photo(leg);
  });
  useEffect(() => {
    if (scene) follow(scene, name);
  }, [scene, name]);

  // Without its picture the order is over at once, and the cards say what happened.
  const over = useEffectEvent(onDone);
  useEffect(() => {
    if (failed && leg !== null) over();
  }, [failed, leg]);

  if (!scene) return failed ? null : <Opening />;
  return (
    <>
      <Sound scene={scene} />
      {leg !== null && (
        <Film
          key={name}
          state={state}
          leg={leg}
          view={view?.of === name ? view.key : null}
          onSkip={() => scene.skip()}
        />
      )}
    </>
  );
}

function Sound({ scene }: { scene: DriveScene }) {
  const [heard] = useState(() => driveSound(scene.now, () => DriveScene.live === scene));
  useFilmSound(() => scene.now.view, heard);
  return null;
}

function Film({
  state,
  leg,
  view,
  onSkip,
}: {
  state: DriveState;
  leg: number;
  view: DriveView | null;
  onSkip: () => void;
}) {
  const order = state.legs[leg];
  // The words of the first view say how far it is.
  const [first, setFirst] = useState<DriveView | null>(null);
  if (view && !first) setFirst(view);
  const press = useEffectEvent((event: KeyboardEvent) => {
    if (event.key !== 'Escape') return;
    // Otherwise the room behind the film would close as well.
    event.stopImmediatePropagation();
    if (!event.repeat) onSkip();
  });
  useEffect(() => {
    window.addEventListener('keydown', press, true);
    return () => window.removeEventListener('keydown', press, true);
  }, []);
  if (!order) return null;
  const day = state.legs.slice(0, leg + 1).reduce((sum, { days }) => sum + days, 0);
  const went = text.went(order.metres, order.days);
  const words = !view
    ? ''
    : view === 'work'
      ? (text.work[order.key] ?? '')
      : (text.views[view] ?? (view === first ? went : ''));
  return (
    <div className="meet">
      {view === 'photo' ? (
        <figure className="drive-photo">
          <figcaption>
            <b>{findWords(order, bestOf(order.found))}</b>
            <span>{text.photo(state.plan.design.name, day)}</span>
          </figcaption>
        </figure>
      ) : (
        words && (
          <output
            key={words}
            className="own-caption land-caption absolute bottom-16 left-1/2 max-w-2xl -translate-x-1/2 text-center text-xl"
          >
            {words}
          </output>
        )
      )}
      <div className="absolute right-4 bottom-4">
        <SideButton onClick={onSkip}>{text.skip}</SideButton>
      </div>
    </div>
  );
}
