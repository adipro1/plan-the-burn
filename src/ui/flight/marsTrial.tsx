import { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import {
  type MarsChoice,
  type MarsEnd,
  type MarsPlan,
  endMars,
  planMars,
} from '../../game/company/rocket/mars.ts';
import type { MarsBeat } from '../../render/mars/schedule.ts';
import { prepareMarsPhotos } from '../../render/mars/sitePhoto.ts';
import { createRandom } from '../../sim/rng.ts';
import { marsEndText, marsText as text, marsTitle } from '../../text/mars.ts';
import { MainButton, SideButton } from '../MainButton.tsx';
import { loadGroup, wake } from '../audio/engine.ts';
import { rememberSound } from '../audio/settings.ts';
import { copyText } from '../copyText.ts';
import '../styles.css';
import { MarsLanding } from './MarsLanding.tsx';
import { MarsStage } from './marsStage.ts';
import './mars.css';

/**
 * A page for trying the landing on Mars alone. Nothing of it is saved, and no game is touched.
 * The address can say which one:  ?seed=  &say=plain,book  (answers so far)
 *   &surprise=lines | shield | radar | swing  &end=stuck (looks for a landing that ends like this)
 *   &still (the film waits). For pictures, window.lab.go(view, share) stops it at one moment.
 */
const wish = new URLSearchParams(location.search);
const wished = (wish.get('say') ?? '').split(',').filter(Boolean);
const TONI = { portrait: 'toni', name: 'Toni', short: 'Toni' } as const;

function findPlan(first: number): { plan: MarsPlan; seed: number } {
  for (let seed = first; ; seed++) {
    const plan = planMars(createRandom(seed * 7919));
    const [surprise, story] = [wish.get('surprise'), wish.get('end')];
    if (surprise && plan.surprise !== surprise) continue;
    if (story && endMars(plan, wished).story !== story) continue;
    return { plan, seed };
  }
}
const someSeed = () =>
  wish.has('seed') ? Number(wish.get('seed')) : 1 + Math.floor(Math.random() * 1e6);

type Phase = 'loading' | 'failed' | 'ready' | 'flies' | 'over';

function Trial({ canvas }: { canvas: HTMLCanvasElement }) {
  const [phase, setPhase] = useState<Phase>('loading');
  const [stage, setStage] = useState<MarsStage | null>(null);
  const [plan, setPlan] = useState(() => findPlan(someSeed()).plan);
  /** Counts the landings, so that each begins with nothing said. */
  const [round, setRound] = useState(0);
  const said = useRef<MarsChoice[]>([...wished]);
  /** What had been said when this landing began. */
  const [before, setBefore] = useState<readonly MarsChoice[]>([]);
  const [end, setEnd] = useState<MarsEnd | null>(null);
  const first = useRef(plan);

  useEffect(() => {
    let wanted = true;
    rememberSound();
    MarsStage.open(canvas)
      .then((made) => {
        if (!wanted) return;
        const start = first.current;
        const { scene } = made;
        if (wish.has('end')) said.current = [...endMars(start, wished).choices];
        scene.start(start, said.current);
        Object.assign(window, {
          lab: {
            stage: made,
            scene,
            plan: start,
            end: () => endMars(start, said.current),
            go(key: MarsBeat, share: number, which = 0): boolean {
              const beat = scene.film?.beats.filter((one) => one.key === key)[which];
              if (!beat) return false;
              scene.show(beat.start + beat.lasts * share);
              made.paint(0);
              return true;
            },
          },
        });
        // One picture of the planet lies behind the card with the button.
        scene.show(5);
        scene.cover(true);
        made.paint(1);
        made.run();
        setStage(made);
        setPhase('ready');
        prepareMarsPhotos().catch(console.error);
      })
      .catch((error: unknown) => {
        console.error(error);
        if (wanted) setPhase('failed');
      });
    return () => {
      wanted = false;
    };
  }, [canvas]);

  const start = (next: MarsPlan) => {
    if (!stage) return;
    wake();
    for (const group of ['desk', 'mars', 'launch'] as const) void loadGroup(group);
    if (round > 0) said.current = [];
    setPlan(next);
    setBefore(said.current);
    setEnd(null);
    setRound(round + 1);
    stage.scene.cover(false);
    stage.scene.start(next, said.current);
    stage.scene.hold(wish.has('still'));
    stage.meter.clear();
    setPhase('flies');
  };

  if (phase === 'loading' || phase === 'failed')
    return (
      <output className="mars-opening title">
        {phase === 'failed' ? text.failed : text.loading}
      </output>
    );
  if (phase === 'ready')
    return (
      <main className="mars-card land-sheet">
        <h1 className="text-3xl">{text.title}</h1>
        <p>{text.about}</p>
        <p className="text-muted">{text.honest}</p>
        <div className="mars-buttons">
          <MainButton large onClick={() => start(plan)}>
            {text.start}
          </MainButton>
        </div>
      </main>
    );
  if (phase === 'over' && end && stage)
    return (
      <main className="mars-card land-sheet" data-end={end.outcome}>
        <h1 className="text-3xl">{marsTitle(end)}</h1>
        <p>{marsEndText(end)}</p>
        <div className="mars-buttons">
          <MainButton onClick={() => start(findPlan(someSeed()).plan)}>{text.again}</MainButton>
          <SideButton onClick={() => start(plan)}>{text.same}</SideButton>
        </div>
        <Smoothness stage={stage} />
      </main>
    );
  if (!stage) return null;
  return (
    <MarsLanding
      key={round}
      plan={plan}
      said={before}
      scene={stage.scene}
      who={TONI}
      onAnswer={(choice) => {
        said.current = [...said.current, choice];
      }}
      onDone={() => {
        stage.scene.hold(true);
        setEnd(endMars(plan, said.current));
        setPhase('over');
      }}
    />
  );
}

function Smoothness({ stage }: { stage: MarsStage }) {
  const [copied, setCopied] = useState(false);
  const [result] = useState(() => stage.meter.result());
  if (!result) return null;
  const copy = () => {
    copyText(stage.numbers().join('\n')).then(setCopied).catch(console.error);
  };
  return (
    <p className="mars-smooth">
      <span>{text.smooth(Math.round(result.average), Math.round(result.slowest))}</span>
      <button type="button" onClick={copy}>
        {copied ? text.copied : text.copy}
      </button>
    </p>
  );
}

const canDraw = document.createElement('canvas').getContext('webgl2') !== null;
const small = window.matchMedia('(pointer: coarse) and (hover: none)').matches;
document.title = text.page;
const [root, canvas] = [document.querySelector('#root'), document.querySelector('canvas')];
if (!root || !canvas) throw new Error('The page is not complete.');
createRoot(root).render(
  <div className="agency mars-trial">
    {small || !canDraw ? (
      <output className="mars-opening title">{small ? text.phone : text.noGraphics}</output>
    ) : (
      <Trial canvas={canvas} />
    )}
  </div>,
);
