import { useEffect, useMemo, useRef, useState } from 'react';
import { findMission } from '../../data/company/missions.ts';
import { massOf } from '../../game/company/design.ts';
import { nextStep } from '../../game/company/guide.ts';
import { fixedCosts, monthlyIncome } from '../../game/company/money.ts';
import type { Company, Difficulty } from '../../game/company/state.ts';
import { HOLD, LandStage } from '../../render/land/LandStage.ts';
import { IGNITION } from '../../render/land/Launcher.ts';
import type { PlotView } from '../../render/land/Site.ts';
import {
  alertOf,
  beginFlight,
  endFlight,
  forgetAgency,
  isRunning,
  loadAgency,
  newAgency,
  open,
  runClock,
  type Screen,
  siteStage,
  type Speed,
  useAgency,
} from '../../state/agencyStore.ts';
import { type Place, flightNow, useLand } from '../../state/landStore.ts';
import { agencyText, buildingText, noticeText, stepText } from '../../text/agency.ts';
import { NEW_NAME, landText as text } from '../../text/land.ts';
import { Credits } from '../Credits.tsx';
import { MainButton, SideButton } from '../MainButton.tsx';
import { date, million } from '../format.ts';
import { FlightNumbers } from '../land/FlightNumbers.tsx';
import { SmoothPanel } from '../land/SmoothPanel.tsx';
import { type LandSound, createLandSound } from '../land/sound.ts';
import { BuildSheet } from './BuildSheet.tsx';
import { AlertCard, LaunchCard, RescueCard, ResultCard } from './Cards.tsx';
import { CraftSheet } from './CraftSheet.tsx';
import { JobsSheet } from './JobsSheet.tsx';
import { MoneySheet } from './MoneySheet.tsx';
import { PeopleSheet } from './PeopleSheet.tsx';
import { ResearchSheet } from './ResearchSheet.tsx';
import { StoreSheet } from './StoreSheet.tsx';
import { FollowButton, Sheet } from './parts.tsx';

/** The rented rocket lets go here at the highest. A satellite climbs further by itself, km. */
const HIGHEST_DROP = 700;
const DROP_FOR_ENGINES = 500;

export function AgencyApp() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [stage, setStage] = useState<LandStage | null>(null);
  const [hovered, setHovered] = useState<Place | null>(null);
  const { loaded, failed, mode, dark, place } = useLand();
  const company = useAgency((s) => s.company);
  const screen = useAgency((s) => s.screen);
  useEffect(() => {
    if (!canvas.current) return undefined;
    loadAgency();
    const made = new LandStage(canvas.current);
    made.onHover = setHovered;
    made.onPick = (picked) => goTo(made, picked);
    made.load().catch((error: unknown) => {
      console.error(error);
      useLand.setState({ failed: true });
    });
    setStage(made);
    const stopClock = runClock();
    return () => {
      stopClock();
      made.dispose();
    };
  }, []);
  useLandSound(stage);
  useKeys(stage);
  const plots = usePlots(company);
  useEffect(() => {
    if (loaded) stage?.showPlots(plots);
  }, [stage, loaded, plots]);
  useEffect(() => {
    // The designer covers so much that nothing of the land needs to stay in view.
    stage?.cover(screen === null ? 0 : 480);
    // Closing the screen of a building leaves the building too. The pad has no screen.
    if (screen === null && typeof useLand.getState().place === 'number') stage?.visit(null);
  }, [stage, screen]);
  useEffect(() => {
    if (mode === 'done') endFlight();
  }, [mode]);

  const playing = loaded && stage !== null && company !== null;
  return (
    <main className="relative h-dvh w-full overflow-hidden select-none">
      <canvas ref={canvas} className="block size-full touch-none" aria-label={NEW_NAME} />
      {playing && mode === 'land' && (
        <Tags stage={stage} plots={plots} hovered={hovered} place={place} />
      )}
      <div className={`land-dark ${dark ? 'opacity-100' : 'opacity-0'}`} />
      {!loaded && <Loading failed={failed} />}
      {loaded && !company && <Start />}
      {playing && (
        <>
          {mode === 'land' && <Land stage={stage} company={company} />}
          {mode === 'ready' && !dark && <Ready stage={stage} />}
          {mode === 'launch' && <FlightNumbers stage={stage} />}
          {mode === 'done' && !dark && <Result stage={stage} flown />}
        </>
      )}
      {loaded && mode !== 'land' && (
        <div className="absolute top-4 right-4">
          <SoundButton />
        </div>
      )}
    </main>
  );
}

/** A click on a plot opens what belongs to it. */
function goTo(stage: LandStage, place: Place): void {
  const { company, launchDay, result, after } = useAgency.getState();
  if (!company || launchDay !== null || result || after) return;
  if (place === 'pad') {
    open(null);
    stage.visit('pad');
    return;
  }
  const building = company.buildings.find((one) => one.plot === place);
  const screens = { hall: 'craft', office: 'jobs', lab: 'research', warehouse: 'store' } as const;
  const own =
    building && building.level > 0 && building.kind in screens
      ? screens[building.kind as keyof typeof screens]
      : null;
  if (own) open(own);
  else open('build', { plot: place });
  stage.visit(place);
}

function usePlots(company: Company | null): readonly PlotView[] {
  // The picture changes only when a building does, not every day.
  const now = JSON.stringify(
    Array.from({ length: company?.plots ?? 0 }, (_, plot): PlotView => {
      const building = company?.buildings.find((one) => one.plot === plot);
      return {
        plot,
        kind: building?.kind ?? null,
        level: building?.level ?? 0,
        stage: company ? siteStage(company, plot) : 0,
      };
    }),
  );
  return useMemo(() => JSON.parse(now) as PlotView[], [now]);
}

/** Names over the buildings and the empty plots. */
function Tags({
  stage,
  plots,
  hovered,
  place,
}: {
  stage: LandStage;
  plots: readonly PlotView[];
  hovered: Place | null;
  place: Place | null;
}) {
  const company = useAgency((s) => s.company);
  const nameOf = ({ plot, kind }: PlotView) => {
    if (kind === null) return agencyText.empty;
    const works = company?.buildings.find((one) => one.plot === plot)?.works;
    const { name } = buildingText(kind);
    return works && company ? `${name}, ${agencyText.building(works.ready - company.day)}` : name;
  };
  const tags: (readonly [Place, string, boolean])[] = [
    ...plots.map((one) => [one.plot, nameOf(one), one.kind === null] as const),
    ['pad', agencyText.pad, false],
  ];
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden">
      {tags.map(([key, name, empty]) => (
        <div
          key={key}
          ref={(element) => stage.tag(key, element)}
          className="absolute top-0 left-0"
          style={{ visibility: 'hidden' }}
        >
          <button
            type="button"
            onClick={() => goTo(stage, key)}
            hidden={place === key}
            className={`land-tag pointer-events-auto ${hovered === key ? 'land-tag-on' : ''} ${empty ? 'text-muted' : ''}`}
          >
            {name}
          </button>
        </div>
      ))}
    </div>
  );
}

function Start() {
  const start = agencyText.start;
  const broken = useAgency((s) => s.broken);
  const [name, setName] = useState<string>(start.suggestion);
  const [level, setLevel] = useState<Difficulty>('normal');
  return (
    <form
      className="land-sheet absolute top-4 left-4 max-h-[calc(100dvh-2rem)] w-md overflow-y-auto p-7"
      onSubmit={(event) => {
        event.preventDefault();
        newAgency(name.trim() || start.suggestion, level);
      }}
    >
      <p className="flex items-baseline justify-between text-muted">
        <span className="font-medium text-text">{NEW_NAME}</span>
        {agencyText.stage}
      </p>
      <h1 className="mt-5 text-2xl font-medium">{start.title}</h1>
      {broken && <p className="mt-2 text-danger">{start.broken}</p>}
      <p className="mt-2 text-muted">{start.text}</p>
      <label className="mt-6 block">
        {start.name}
        <input
          className="land-field mt-1"
          value={name}
          maxLength={30}
          onChange={(event) => setName(event.target.value)}
        />
      </label>
      <fieldset className="mt-5">
        <legend>{start.difficulty}</legend>
        {(Object.keys(start.levels) as Difficulty[]).map((key) => (
          <label key={key} className="mt-2 flex cursor-pointer items-start gap-3">
            <input
              type="radio"
              name="level"
              className="choice mt-1"
              checked={level === key}
              onChange={() => setLevel(key)}
            />
            <span>
              {start.levels[key][0]}
              <span className="block text-sm text-muted">{start.levels[key][1]}</span>
            </span>
          </label>
        ))}
      </fieldset>
      <div className="mt-6">
        <MainButton submit>{start.begin}</MainButton>
      </div>
    </form>
  );
}

function Land({ stage, company }: { stage: LandStage; company: Company }) {
  const state = useAgency();
  const { screen, launchDay, result, after } = state;
  const alert = alertOf(state);
  const busy = launchDay !== null || result !== null || after !== null;
  const watch = () => {
    const next = beginFlight(true);
    if (!next) return;
    const report = next.reports.at(-1);
    const craft = next.crafts.find((one) => one.id === report?.craft);
    const design = next.designs.find((one) => one.id === craft?.design);
    const contract = next.contracts.find((one) => one.id === craft?.contract);
    if (!design || !contract || !report) return endFlight();
    const { altitude, deltaV } = findMission(contract.mission);
    useLand.setState({ outcome: report.outcome });
    stage.prepare(
      massOf(design),
      deltaV === null ? Math.min(altitude, HIGHEST_DROP) : DROP_FOR_ENGINES,
      design.parts['panels'] === 'folding-panel',
    );
  };
  return (
    <>
      <TopBar company={company} />
      {result ? (
        <Result stage={stage} flown={false} />
      ) : company.rescue ? (
        <RescueCard />
      ) : alert && screen === null ? (
        <AlertCard notice={alert} />
      ) : launchDay !== null && after === null ? (
        <LaunchCard craft={launchDay} onWatch={watch} onSkip={() => beginFlight(false)} />
      ) : (
        <>
          {screen === null && <Next company={company} stage={stage} />}
          {screen === null && <News company={company} />}
        </>
      )}
      {!busy && !company.rescue && screen && <Screens screen={screen} stage={stage} />}
    </>
  );
}

function Screens({ screen, stage }: { screen: Screen; stage: LandStage }) {
  switch (screen) {
    case 'jobs':
      return <JobsSheet />;
    case 'craft':
      return <CraftSheet />;
    case 'people':
      return <PeopleSheet />;
    case 'research':
      return <ResearchSheet />;
    case 'store':
      return <StoreSheet />;
    case 'money':
      return <MoneySheet />;
    case 'build':
      return <BuildSheet visit={(plot) => stage.visit(plot)} />;
    case 'settings':
      return <SettingsSheet />;
  }
}

const TABS: readonly Screen[] = ['jobs', 'craft', 'people', 'research', 'store', 'build'];
const SPEEDS: readonly Speed[] = [1, 4, 12];

function TopBar({ company }: { company: Company }) {
  const state = useAgency();
  const { screen, speed, running } = state;
  const bar = agencyText.bar;
  const month = monthlyIncome(company) - fixedCosts(company);
  const held = running && !isRunning(state);
  return (
    <header className="land-sheet absolute inset-x-0 top-0 flex h-14 items-center gap-5 px-4 whitespace-nowrap">
      <nav className="flex items-center">
        {TABS.map((key) => (
          <button
            key={key}
            type="button"
            aria-pressed={screen === key}
            onClick={() => open(screen === key ? null : key)}
            className={`land-tab ${screen === key ? 'land-tab-on' : ''}`}
          >
            {agencyText.screens[key]}
          </button>
        ))}
      </nav>
      <button
        type="button"
        onClick={() => open(screen === 'money' ? null : 'money')}
        className="ml-auto min-h-11 text-right hover:underline"
        aria-label={`${bar.money}: ${million(company.money)}, ${bar.month(million(month))}`}
      >
        <span className="text-lg font-medium">{million(company.money)}</span>
        <span className="ml-2 text-muted">{bar.month(million(month))}</span>
      </button>
      <p title={date(company.day)}>
        {bar.day(company.day)} <span className="ml-1 text-muted">{date(company.day)}</span>
      </p>
      <div className="flex items-center" title={held ? bar.held : undefined}>
        <SpeedButton
          name={bar.pause}
          on={!running}
          onClick={() => useAgency.setState({ running: false })}
          path="M6 4v12M14 4v12"
        />
        {SPEEDS.map((value, i) => (
          <SpeedButton
            key={value}
            name={bar.speeds[value]}
            on={running && speed === value}
            held={held}
            onClick={() => useAgency.setState({ running: true, speed: value, screen: null })}
            path={
              [
                'M7 4l8 6-8 6z',
                'M3 4l7 6-7 6zM10 4l7 6-7 6z',
                'M1 5l6 5-6 5zM7 5l6 5-6 5zM13 5l6 5-6 5z',
              ][i] ?? ''
            }
          />
        ))}
      </div>
      <button
        type="button"
        onClick={() => open(screen === 'settings' ? null : 'settings')}
        className={`land-tab ${screen === 'settings' ? 'land-tab-on' : ''}`}
      >
        {agencyText.screens.settings}
      </button>
      <SoundButton bare />
    </header>
  );
}

function SpeedButton({
  name,
  on,
  held = false,
  onClick,
  path,
}: {
  name: string;
  on: boolean;
  held?: boolean;
  onClick: () => void;
  path: string;
}) {
  return (
    <button
      type="button"
      aria-label={name}
      aria-pressed={on}
      title={name}
      onClick={onClick}
      className={`grid h-11 w-10 place-items-center ${on ? (held ? 'text-muted' : 'text-text') : 'text-muted/60 hover:text-text'}`}
    >
      <svg
        viewBox="0 0 20 20"
        className={`size-5 stroke-current stroke-2 ${on ? 'fill-current' : 'fill-none'}`}
        aria-hidden="true"
      >
        <path d={path} />
      </svg>
    </button>
  );
}

/** The one thing to do next. */
function Next({ company, stage }: { company: Company; stage: LandStage }) {
  const place = useLand((s) => s.place);
  const step = nextStep(company);
  const { text: line } = stepText(step);
  return (
    <section className="land-sheet absolute top-20 left-4 w-80 p-5">
      <p className="font-medium">{company.name}</p>
      <p className="mt-2">{line}</p>
      <div className="mt-4 flex flex-wrap gap-3">
        <FollowButton step={step} />
        {place !== null && <SideButton onClick={() => stage.visit(null)}>{text.back}</SideButton>}
      </div>
    </section>
  );
}

/** The last few things that happened, without stopping the clock. */
function News({ company }: { company: Company }) {
  const last = company.notices
    .filter((notice) => !notice.stop && notice.day > company.day - 12)
    .slice(-3);
  if (last.length === 0) return null;
  return (
    <ul className="land-sheet absolute bottom-4 left-4 w-80 px-5 py-3">
      {last.map((notice) => (
        <li key={notice.id} className="py-1 text-sm">
          {noticeText(notice).title}
        </li>
      ))}
    </ul>
  );
}

function Result({ stage, flown }: { stage: LandStage; flown: boolean }) {
  const report = useAgency((s) => s.result);
  if (!report) return null;
  const close = () => {
    useAgency.setState({ result: null });
    if (flown) stage.home();
  };
  return <ResultCard report={report} stage={stage} flown={flown} onClose={close} />;
}

function SettingsSheet() {
  const hour = useLand((s) => s.hour);
  const [credits, setCredits] = useState(false);
  const [asking, setAsking] = useState(false);
  const settings = agencyText.settings;
  return (
    <Sheet title={agencyText.screens.settings}>
      <p className="flex justify-between">
        <label htmlFor="hour">{text.time}</label>
        <span className="font-mono">{text.hour(hour)}</span>
      </p>
      <input
        id="hour"
        type="range"
        min={5}
        max={21}
        step={0.05}
        value={hour}
        onChange={(event) => useLand.setState({ hour: Number(event.target.value) })}
        className="land-slider mt-1 w-full"
      />
      <p className="mt-1 text-sm text-muted">{text.help}</p>
      <div className="mt-6">
        <SmoothPanel />
      </div>
      <p className="mt-8 text-muted">{settings.saved}</p>
      <div className="mt-3">
        {asking ? (
          <>
            <p className="mb-3">{settings.sure}</p>
            <div className="flex gap-3">
              <SideButton onClick={forgetAgency}>{settings.yes}</SideButton>
              <SideButton onClick={() => setAsking(false)}>{settings.no}</SideButton>
            </div>
          </>
        ) : (
          <SideButton onClick={() => setAsking(true)}>{settings.new}</SideButton>
        )}
      </div>
      <p className="mt-8 flex gap-4 text-sm text-muted">
        <button
          type="button"
          onClick={() => setCredits(true)}
          className="underline underline-offset-4 hover:text-text"
        >
          {text.credits}
        </button>
        <a href="./old.html" className="underline underline-offset-4 hover:text-text">
          {text.old}
        </a>
      </p>
      {credits && <Credits onClose={() => setCredits(false)} />}
    </Sheet>
  );
}

function SoundButton({ bare = false }: { bare?: boolean }) {
  const muted = useLand((s) => s.muted);
  const label = muted ? text.sound.on : text.sound.off;
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={() => useLand.setState({ muted: !muted })}
      className={`grid size-11 place-items-center ${bare ? 'text-muted hover:text-text' : 'land-panel hover:text-plan'}`}
    >
      <svg
        viewBox="0 0 20 20"
        className="size-5 fill-none stroke-current stroke-2"
        aria-hidden="true"
      >
        <path d="M3 8v4h3l4 3V5L6 8z" />
        <path d={muted ? 'M13 8l4 4M17 8l-4 4' : 'M13 7.5a4 4 0 010 5M15.5 5a7.5 7.5 0 010 10'} />
      </svg>
    </button>
  );
}

function Loading({ failed }: { failed: boolean }) {
  const progress = useLand((s) => s.progress);
  return (
    <div className="absolute inset-0 grid place-items-center bg-ground">
      <div className="w-72">
        <h1 className="text-2xl font-medium">{NEW_NAME}</h1>
        <output className="mt-2 block text-muted">{failed ? text.failed : text.loading}</output>
        {!failed && (
          <div className="mt-4 h-0.5 bg-muted/30">
            <div
              className="h-full bg-text transition-[width] duration-500"
              style={{ width: `${Math.max(4, progress * 100)}%` }}
            />
          </div>
        )}
      </div>
    </div>
  );
}

function Ready({ stage }: { stage: LandStage }) {
  return (
    <section className="land-panel absolute bottom-10 left-1/2 w-96 -translate-x-1/2 p-5 text-center">
      <p>{text.launch.ready}</p>
      <div className="mt-4 flex justify-center gap-3">
        <SideButton
          onClick={() => {
            useAgency.setState({ after: null });
            stage.home();
          }}
        >
          {text.launch.notNow}
        </SideButton>
        <MainButton onClick={() => stage.go()}>{text.launch.go}</MainButton>
      </div>
    </section>
  );
}

/** Arrow keys turn the view, plus and minus go closer, Escape goes back, space stops time. */
function useKeys(stage: LandStage | null): void {
  useEffect(() => {
    if (!stage) return undefined;
    const press = (event: KeyboardEvent) => {
      if (
        event.target instanceof HTMLElement &&
        event.target.closest('input, select, form, dialog')
      )
        return;
      const moves: Record<string, readonly [number, number, number]> = {
        ArrowLeft: [-0.08, 0, 0],
        ArrowRight: [0.08, 0, 0],
        ArrowUp: [0, 0.05, 0],
        ArrowDown: [0, -0.05, 0],
        '+': [0, 0, -0.12],
        '-': [0, 0, 0.12],
      };
      const move = moves[event.key];
      if (move) stage.turn(...move);
      else if (useLand.getState().mode !== 'land') return;
      else if (event.key === 'Escape') {
        open(null);
        stage.visit(null);
      } else if (event.key === ' ' && !(event.target instanceof HTMLButtonElement)) {
        event.preventDefault();
        useAgency.setState(({ running }) => ({ running: !running }));
      }
    };
    window.addEventListener('keydown', press);
    return () => window.removeEventListener('keydown', press);
  }, [stage]);
}

/** The browser allows sound only after a click or a key press, so it starts with the first one. */
function useLandSound(stage: LandStage | null): void {
  useEffect(() => {
    if (!stage) return undefined;
    let sound: LandSound | null = null;
    let caption: string | null = null;
    const start = () => {
      if (sound) return void sound.context.resume();
      sound = createLandSound(new AudioContext());
      sound.mute(useLand.getState().muted);
    };
    window.addEventListener('pointerdown', start);
    window.addEventListener('keydown', start);
    const stopListening = useLand.subscribe((now, before) => {
      if (now.muted !== before.muted) sound?.mute(now.muted);
    });
    const timer = setInterval(() => {
      if (!sound || !useLand.getState().loaded) return;
      sound.mute(useLand.getState().muted || document.hidden);
      const { mode } = useLand.getState();
      if (mode === 'land') return sound.land(performance.now() / 1000);
      const { ascent } = stage.launch;
      const power = (t: number) =>
        t < IGNITION || t > ascent.events.boosterCutoff ? 0 : Math.min(1, (t - IGNITION) / 1.6);
      const t = mode === 'launch' ? flightNow.t : mode === 'done' ? stage.launch.end : HOLD;
      sound.flight(t, ascent, stage.launch.state(t), power);
      const now = useLand.getState().caption;
      if (now !== caption && mode === 'launch') {
        if (now === 'signal' || now === 'weak') sound.signal();
        else if (now && t > ascent.events.boosterCutoff) sound.radio();
      }
      caption = now;
      return undefined;
    }, 60);
    return () => {
      clearInterval(timer);
      stopListening();
      window.removeEventListener('pointerdown', start);
      window.removeEventListener('keydown', start);
      void sound?.context.close();
    };
  }, [stage]);
}
