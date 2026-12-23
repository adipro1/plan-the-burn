import { useEffect, useMemo, useRef, useState } from 'react';
import { findMission } from '../../data/company/missions.ts';
import { massOf } from '../../game/company/design.ts';
import { HOME } from '../../data/land.ts';
import { areasOf, lessonOf, nextStep } from '../../game/company/guide.ts';
import { placeBuilding } from '../../game/company/land.ts';
import type { BuildingKind, Company, Difficulty } from '../../game/company/state.ts';
import { HOLD, LandStage } from '../../render/land/LandStage.ts';
import { IGNITION } from '../../render/land/Launcher.ts';
import type { PlotView } from '../../render/land/Site.ts';
import {
  alertOf,
  beginFlight,
  doIt,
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
import {
  agencyText,
  buildingText,
  lessonText,
  noticeText,
  refusalText,
  stepText,
} from '../../text/agency.ts';
import { NEW_NAME, landText as text } from '../../text/land.ts';
import { Credits } from '../Credits.tsx';
import { MainButton, SideButton } from '../MainButton.tsx';
import { date, million } from '../format.ts';
import { FlightNumbers } from '../land/FlightNumbers.tsx';
import { LifeNews } from '../land/LifeNews.tsx';
import { useLife } from '../land/useLife.ts';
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
import { jobName } from './names.ts';
import { buildHall, Lesson } from './Lesson.tsx';
import { Bubble } from '../crew/Bubble.tsx';
import { LateCard, useLateJob } from '../crew/LateCard.tsx';
import { MomentScene, MomentTold } from '../crew/MomentScene.tsx';
import { answerClicks, play } from './effects.ts';
import { Face } from './Face.tsx';
import { Icon } from './Icon.tsx';
import { Talk } from './Talk.tsx';
import { workshopNow } from '../workshop/place.ts';
import { WorkshopScreen } from '../workshop/WorkshopScreen.tsx';
import { FollowButton, More, SCREENS, Sheet, WorkBar } from './parts.tsx';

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
  const page = useRef<HTMLElement>(null);
  useEffect(() => (page.current ? answerClicks(page.current) : undefined), []);
  useLandSound(stage);
  useKeys(stage);
  useLife(stage, company, loaded);
  const plots = usePlots(company);
  const lesson = company ? lessonOf(company) : null;
  const hallPlot = company?.buildings.find((one) => one.kind === 'hall')?.plot ?? HOME.hall;
  useEffect(() => {
    if (loaded) stage?.showPlots(plots);
  }, [stage, loaded, plots]);
  useEffect(() => {
    if (!loaded) return;
    if (mode !== 'land') stage?.cover(0, 0);
    else if (screen !== null && lesson === null) stage?.cover(456, 0);
    else stage?.cover(0, lesson === null || lesson === 'hall' ? 120 : 210);
    // Closing the screen of a building leaves the building too. The pad has no screen.
    // The first satellite is made in the hall, so the view stays there until it flies.
    if (lesson !== null && lesson !== 'hall') stage?.visit(hallPlot);
    else if (screen === null && typeof useLand.getState().place === 'number') stage?.visit(null);
  }, [stage, loaded, mode, screen, lesson, hallPlot]);
  useEffect(() => {
    if (mode === 'done') endFlight();
  }, [mode]);

  const playing = loaded && stage !== null && company !== null;
  return (
    <main ref={page} className="agency relative h-dvh w-full overflow-hidden select-none">
      <canvas ref={canvas} className="block size-full touch-none" aria-label={NEW_NAME} />
      {playing && mode === 'land' && (
        <Tags stage={stage} plots={plots} hovered={hovered} place={place} />
      )}
      {playing && mode === 'land' && <LifeNews stage={stage} />}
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
  const lesson = lessonOf(company);
  if (lesson) {
    if (lesson === 'hall' && place === HOME.hall) buildHall();
    return;
  }
  const { placing } = useAgency.getState();
  if (placing) {
    if (typeof place === 'number' && !company.buildings.some((one) => one.plot === place))
      if (doIt(placeBuilding(placing, place))) open(null);
    return;
  }
  if (place === 'pad') {
    open(null);
    stage.visit('pad');
    return;
  }
  const building = company.buildings.find((one) => one.plot === place);
  const screens = { hall: 'craft', office: 'people', lab: 'research', warehouse: 'store' } as const;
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
  const lesson = company ? lessonOf(company) : null;
  const placing = useAgency((s) => s.placing);
  const free = (key: Place) =>
    typeof key === 'number' && !company?.buildings.some((one) => one.plot === key);
  const asked = (key: Place) => (placing ? free(key) : lesson === 'hall' && key === HOME.hall);
  const working = (key: Place) =>
    !lesson && company?.buildings.some((one) => one.plot === key && one.works);
  const nameOf = ({ plot, kind }: PlotView) => {
    if (asked(plot)) return placing ? agencyText.build.spot : lessonText.hall.tag;
    if (kind === null) return agencyText.empty;
    const works = company?.buildings.find((one) => one.plot === plot)?.works;
    const { name } = buildingText(kind);
    return works && company ? `${name}, ${agencyText.building(works.ready - company.day)}` : name;
  };
  const tags: (readonly [Place, string])[] = [
    ...plots.map((one) => [one.plot, nameOf(one)] as const),
    ['pad', agencyText.pad],
  ];
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden">
      {tags.map(([key, name]) => (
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
            tabIndex={lesson && !asked(key) ? -1 : 0}
            className={`land-tag ${hovered === key && !lesson ? 'land-tag-on' : ''} ${working(key) ? 'land-tag-stays' : ''} ${asked(key) ? 'land-tag-act' : ''}`}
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
      className="guide land-sheet pops"
      onSubmit={(event) => {
        event.preventDefault();
        newAgency(name.trim() || start.suggestion, level);
      }}
    >
      <Talk title={start.title} text={start.text} mood="happy">
        {broken && <p className="mt-2 text-danger">{start.broken}</p>}
        <div className="mt-4 flex items-end gap-4">
          <label className="flex-1">
            {start.name}
            <input
              className="land-field mt-1"
              value={name}
              maxLength={30}
              onChange={(event) => setName(event.target.value)}
            />
          </label>
          <MainButton submit>{start.begin}</MainButton>
        </div>
        <More label={`${start.difficulty}: ${start.levels[level][0].toLowerCase()}`}>
          <fieldset className="grid grid-cols-3 gap-4">
            {(Object.keys(start.levels) as Difficulty[]).map((key) => (
              <label key={key} className="flex cursor-pointer items-start gap-2">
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
        </More>
      </Talk>
    </form>
  );
}

/** Works out the flight and brings the rocket to the pad. */
function watch(stage: LandStage): void {
  const next = beginFlight(true);
  if (!next) return;
  const report = next.reports.at(-1);
  const craft = next.crafts.find((one) => one.id === report?.craft);
  const design = next.designs.find((one) => one.id === craft?.design);
  const contract = next.contracts.find((one) => one.id === craft?.contract);
  if (!design || !contract || !report) return endFlight();
  const { altitude, deltaV, cargo } = findMission(contract.mission);
  useLand.setState({ outcome: report.outcome });
  stage.prepare(
    massOf(design, cargo),
    deltaV === null ? Math.min(altitude, HIGHEST_DROP) : DROP_FOR_ENGINES,
    [design.body, ...Object.values(design.parts)],
    cargo !== undefined,
  );
}

function Land({ stage, company }: { stage: LandStage; company: Company }) {
  const state = useAgency();
  const { screen, launchDay, result, after } = state;
  const alert = alertOf(state);
  const lateJob = useLateJob(alert);
  const { moment, told } = company.crew ?? {};
  const busy = launchDay !== null || result !== null || after !== null;
  const lesson = lessonOf(company);
  // The first launch is what everything led to, so nobody asks whether to watch it.
  const first = lesson !== null && launchDay !== null && after === null;
  useEffect(() => {
    if (first) watch(stage);
  }, [first, stage]);
  const inWorkshop = alert ? null : workshopNow(state);
  if (inWorkshop) return <WorkshopScreen key={inWorkshop.kind} stage={stage} what={inWorkshop} />;
  return (
    <>
      <Hud company={company} />
      <Bubble />
      {!busy && !company.rescue && ((!moment && !told && !alert) || screen !== null) && (
        <Dock company={company} />
      )}
      {result ? (
        <Result stage={stage} flown={false} />
      ) : company.rescue ? (
        <RescueCard />
      ) : alert && screen === null ? (
        lateJob ? (
          <LateCard job={lateJob} notice={alert} />
        ) : (
          <AlertCard notice={alert} />
        )
      ) : told && !busy && screen === null ? (
        <MomentTold told={told} />
      ) : moment && !busy && screen === null ? (
        <MomentScene moment={moment} />
      ) : lesson ? (
        !busy && screen !== 'settings' && screen !== 'money' && <Lesson />
      ) : launchDay !== null && after === null ? (
        <LaunchCard
          craft={launchDay}
          onWatch={() => watch(stage)}
          onSkip={() => beginFlight(false)}
        />
      ) : (
        screen === null && <Next company={company} stage={stage} />
      )}
      {!busy &&
        !company.rescue &&
        screen &&
        (!lesson || screen === 'settings' || screen === 'money') && (
          <Screens screen={screen} stage={stage} />
        )}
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

const SPEEDS: readonly Speed[] = [4, 12];

/** The agency and its money on the left, the calendar on the right. They stay all the time. */
function Hud({ company }: { company: Company }) {
  const state = useAgency();
  const { screen, speed, running } = state;
  const { bar } = agencyText;
  const areas = areasOf(company);
  const held = running && !isRunning(state);
  const toggle = (key: Screen) => open(screen === key ? null : key);
  return (
    <>
      <header className="land-sheet hud absolute top-4 left-4 whitespace-nowrap">
        <p className="title max-w-56 truncate px-3 text-lg">{company.name}</p>
        <button
          type="button"
          onClick={() => toggle('money')}
          className="flex h-10 items-center gap-2 rounded-lg bg-raised pr-4 pl-2 text-lg font-bold hover:bg-line"
          aria-label={`${bar.money}: ${million(company.money)}`}
          aria-pressed={screen === 'money'}
          title={bar.money}
        >
          <Icon name="money" className="size-7 text-foil" />
          <Money value={company.money} />
        </button>
      </header>
      <div className="land-sheet hud absolute top-4 right-4 whitespace-nowrap">
        {areas.length > 0 && (
          <>
            <p className="min-w-28 px-3 text-center font-medium">{date(company.day)}</p>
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
                path={['M7 4l8 6-8 6z', 'M3 4l7 6-7 6zM10 4l7 6-7 6z'][i] ?? ''}
              />
            ))}
          </>
        )}
        <button
          type="button"
          aria-label={bar.settings}
          aria-pressed={screen === 'settings'}
          title={bar.settings}
          onClick={() => toggle('settings')}
          className="round-button"
        >
          <svg viewBox="0 0 20 20" className="size-5 fill-none stroke-current stroke-2" aria-hidden>
            <path d="M2 6h8M15 6h3M2 14h3M10 14h8" />
            <circle cx="12.5" cy="6" r="2.5" />
            <circle cx="7.5" cy="14" r="2.5" />
          </svg>
        </button>
      </div>
    </>
  );
}

/** The amount runs to its new value, so that a payment can be seen coming in. */
function Money({ value }: { value: number }) {
  const element = useRef<HTMLSpanElement>(null);
  const shown = useRef(value);
  const [first] = useState(() => million(value));
  useEffect(() => {
    const from = shown.current;
    const change = value - from;
    if (change > 0.3) play('coin');
    const start = performance.now();
    let frame = 0;
    const step = (now: number) => {
      const done = Math.min(1, (now - start) / 500);
      shown.current = from + change * (1 - (1 - done) ** 3);
      if (element.current) element.current.textContent = million(shown.current);
      if (done < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [value]);
  return <span ref={element}>{first}</span>;
}

/** Everything the player can do, as big buttons at the bottom. */
function Dock({ company }: { company: Company }) {
  const screen = useAgency((s) => s.screen);
  const areas = areasOf(company);
  const { bar, screens } = agencyText;
  if (areas.length === 0) return null;
  const calls = SCREENS[nextStep(company).kind];
  return (
    <nav className="land-sheet dock" aria-label={bar.menu}>
      {areas.map((key) => (
        <button
          key={key}
          type="button"
          aria-pressed={screen === key}
          data-calls={calls === key && screen !== key ? '' : undefined}
          onClick={() => open(screen === key ? null : key)}
          className="dock-button"
        >
          <Icon name={key} />
          {screens[key]}
        </button>
      ))}
    </nav>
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
      className={`round-button ${on && held ? 'opacity-60' : ''}`}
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

/** The last thing worth knowing that did not stop the clock. */
/** From so many days before a deadline on, the player is reminded of it. */
const DUE_SOON = 30;
const NEWS: readonly string[] = ['new-offer', 'delivery-late', 'team-tired', 'satellite-retired'];

/** The one thing to do next, or what everybody is waiting for. */
function Next({ company, stage }: { company: Company; stage: LandStage }) {
  const placing = useAgency((s) => s.placing);
  const place = useLand((s) => s.place);
  const step = nextStep(company);
  const { text: line, about } = stepText(step);
  const news = company.notices.findLast((one) => NEWS.includes(one.kind));
  const craft = company.crafts.find((one) => one.stage !== 'gone' && one.until !== null);
  if (placing) return <Placing kind={placing} />;
  // A job that is not yet on its way to the rocket and has little time left.
  const late = company.contracts.find(
    ({ id, stage: state, deadline }) =>
      state === 'signed' &&
      deadline !== null &&
      deadline >= company.day &&
      deadline - company.day <= DUE_SOON &&
      !company.crafts.some((one) => one.contract === id && one.stage === 'waiting'),
  );
  return (
    <section
      className="land-sheet absolute top-[84px] left-4 w-[348px] p-4"
      aria-live="polite"
      aria-label={line}
    >
      <div className="flex items-center gap-3">
        <span className="size-14 shrink-0 overflow-hidden rounded-full bg-line">
          <Face portrait="toni" />
        </span>
        <div className="min-w-0">
          <p className="text-sm font-semibold text-sky">{agencyText.toni}</p>
          <h1 className="text-lg">{line}</h1>
        </div>
      </div>
      {about && <p className="mt-2 text-muted">{about}</p>}
      <div className="mt-3 flex flex-wrap gap-3 empty:hidden">
        <FollowButton step={step} />
        {place !== null && <SideButton onClick={() => stage.visit(null)}>{text.back}</SideButton>}
      </div>
      {step.kind === 'wait' && craft?.until != null && (
        <WorkBar name={`${String(craft.id)} ${craft.stage}`} left={craft.until - company.day} />
      )}
      {late && (
        <p className="mt-3 text-danger">
          {agencyText.jobs.due(jobName(late), (late.deadline ?? 0) - company.day)}
        </p>
      )}
      {!late && news && news.day > company.day - 10 && step.kind !== 'sign' && (
        <p className="mt-3 text-muted">{noticeText(news).title}</p>
      )}
    </section>
  );
}

/** Asks for a click on the land. */
function Placing({ kind }: { kind: BuildingKind }) {
  const { where, click, cancel } = agencyText.build;
  const why = useAgency((s) => s.why);
  return (
    <section className="guide guide-high land-sheet pops" aria-live="polite">
      <Talk
        title={where(buildingText(kind).name)}
        text={click}
        aside={<SideButton onClick={() => open(null)}>{cancel}</SideButton>}
      >
        {why && <p className="mt-2 text-danger">{refusalText(why)}</p>}
      </Talk>
    </section>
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
  const { hour, volume, muted } = useLand();
  const [credits, setCredits] = useState(false);
  const [asking, setAsking] = useState(false);
  const settings = agencyText.settings;
  return (
    <Sheet title={agencyText.screens.settings}>
      <label htmlFor="volume">{settings.volume}</label>
      <input
        id="volume"
        type="range"
        min={0}
        max={1}
        step={0.01}
        value={muted ? 0 : volume}
        onChange={(event) => useLand.setState({ volume: Number(event.target.value), muted: false })}
        className="land-slider mt-1 mb-5 w-full"
      />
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

function SoundButton() {
  const muted = useLand((s) => s.muted);
  const label = muted ? text.sound.on : text.sound.off;
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={() => useLand.setState({ muted: !muted })}
      className="round-button land-panel"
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
  const first = useAgency((s) => s.company?.reports.length === 0);
  return (
    <section className="guide land-sheet pops">
      <Talk
        title={text.launch.ready}
        aside={
          <>
            {!first && (
              <SideButton
                onClick={() => {
                  useAgency.setState({ after: null });
                  stage.home();
                }}
              >
                {text.launch.notNow}
              </SideButton>
            )}
            <MainButton onClick={() => stage.go()}>{text.launch.go}</MainButton>
          </>
        }
      />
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
    };
    window.addEventListener('pointerdown', start);
    window.addEventListener('keydown', start);
    const timer = setInterval(() => {
      if (!sound || !useLand.getState().loaded) return;
      const { mode, muted, volume } = useLand.getState();
      sound.volume(muted || document.hidden ? 0 : volume);
      if (mode === 'land') return sound.land();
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
      window.removeEventListener('pointerdown', start);
      window.removeEventListener('keydown', start);
      void sound?.context.close();
    };
  }, [stage]);
}
