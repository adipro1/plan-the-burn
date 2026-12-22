import { useEffect, useRef, useState } from 'react';
import { useFlight } from '../state/flightStore.ts';
import { useGame } from '../state/gameStore.ts';
import { en } from '../text/en.ts';

/** If the film still has not started after this long, the flight begins without it, s. */
const PATIENCE = 2.5;
/** The last picture of the film melts into the first one of the flight, ms. */
const DISSOLVE = 700;

/**
 * The launch film, a video. It loads quietly behind the title, starts with the click and
 * ends in the very view with which the flight begins. A click anywhere, or Escape, skips it.
 */
export function FilmScreen() {
  const stage = useGame((s) => s.stage);
  const arrive = useGame((s) => s.arrive);
  const skipFilm = useGame((s) => s.skipFilm);
  const ready = useGame((s) => s.ready);
  const muted = useFlight((s) => s.muted);
  const [over, setOver] = useState(false);
  const video = useRef<HTMLVideoElement>(null);
  // Upright screens get their own version. It is chosen once, so only one is downloaded.
  const [shape] = useState(() => (window.innerHeight > window.innerWidth ? 'tall' : 'wide'));

  useEffect(() => {
    const film = video.current;
    if (stage !== 'launch' || !film) return;
    film.play().catch((error: unknown) => {
      // Skipping the film stops it too, and then there is nothing to report.
      if (useGame.getState().stage !== 'launch') return;
      console.warn('The film could not be played.', error);
      arrive();
    });
    const wait = setTimeout(() => {
      if (film.currentTime === 0) arrive();
    }, PATIENCE * 1000);
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') skipFilm();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      clearTimeout(wait);
      window.removeEventListener('keydown', onKey);
    };
  }, [stage, arrive, skipFilm]);

  useEffect(() => {
    if (stage === 'title' || stage === 'launch') return;
    video.current?.pause();
    const gone = setTimeout(() => setOver(true), DISSOLVE);
    return () => clearTimeout(gone);
  }, [stage]);

  if (over) return null;
  const source = `${import.meta.env.BASE_URL}film/launch-${shape}`;
  return (
    <section
      aria-label={en.launch.label}
      className="film"
      data-showing={stage === 'launch' || undefined}
    >
      <video
        ref={video}
        className="size-full object-cover"
        // What the launch button waits for comes first, then the film.
        preload={ready ? 'auto' : 'none'}
        playsInline
        disablePictureInPicture
        muted={muted}
        onEnded={arrive}
        aria-hidden="true"
      >
        <source src={`${source}.webm`} type='video/webm; codecs="vp9, opus"' />
        <source src={`${source}.mp4`} type="video/mp4" onError={arrive} />
        {/* Nobody speaks in the film. The captions name its sounds. */}
        <track kind="captions" srcLang="en" src={`${import.meta.env.BASE_URL}film/launch.vtt`} />
      </video>
      {stage === 'launch' && (
        <button
          type="button"
          onClick={skipFilm}
          className="group absolute inset-0 flex w-full cursor-pointer items-end justify-end p-5 outline-none"
        >
          <span className="rounded-sm px-4 py-2.5 text-text/80 outline-offset-3 [text-shadow:0_0_8px_rgb(0_0_0/0.8)] group-hover:text-text group-focus-visible:outline-2">
            {en.launch.skip}
          </span>
        </button>
      )}
    </section>
  );
}
