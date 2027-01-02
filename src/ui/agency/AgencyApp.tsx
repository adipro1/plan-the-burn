import { optionsOf } from '../../game/company/options.ts';
import { optionsText } from '../../text/options.ts';
import { Options } from './Options.tsx';
import { freshAreas } from '../../game/company/tips.ts';
import { tipText } from '../../text/tips.ts';
import { TipLine, useLearned } from './Tip.tsx';
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { HEADLAND } from '../../data/company/buildings.ts';
import { HOME } from '../../data/land.ts';
import { areasOf, besideStep, lessonOf, nextStep, type Step } from '../../game/company/guide.ts';
import { centreOf, quietUntil } from '../../game/company/astronauts/crew.ts';
import { europaAsks } from '../../game/company/europa/agency.ts';
import { marsAsks, yardOf } from '../../game/company/mars/agency.ts';
import { asksNow, stationHint } from '../../game/company/moonway.ts';
import { chapterOf } from '../../game/company/rocket/hangar.ts';
import { greatFlight } from '../../game/company/way.ts';
import { chapterThreeText } from '../../text/chapter-three.ts';
import { europaLandText } from '../../text/europa-land.ts';
import { marsWayText } from '../../text/mars-way.ts';
import { marsStoryText } from '../../text/mars-story.ts';
import { chapterTwoText } from '../../text/chapter-two.ts';
import { restOf } from '../../game/company/contracts.ts';
import { fixedCosts, moneyLasts, rescueOptions } from '../../game/company/money.ts';
import { landForSale, ownPlots, placeBuilding } from '../../game/company/land.ts';
import { looksAtMars, waitNow, workNow } from '../../game/company/skips.ts';
import type { BuildingKind, Company } from '../../game/company/state.ts';
import { useOffer } from '../../state/chapter.ts';
import { LandStage } from '../../render/land/LandStage.ts';
import type { PlotView, SaleView } from '../../render/land/Site.ts';
import {
  alertOf,
  doIt,
  endFlight,
  isRunning,
  loadAgency,
  open,
  runClock,
  runTime,
  type Screen,
  siteStage,
  type Speed,
  useAgency,
  worksStep,
} from '../../state/agencyStore.ts';
import { type Place, useLand } from '../../state/landStore.ts';
import { keepPreferences } from '../../state/preferences.ts';
import {
  agencyText,
  buildingText,
  lessonText,
  noticeText,
  refusalText,
} from '../../text/agency.ts';
import { NEW_NAME, landText as text } from '../../text/land.ts';
import { awayText } from '../../text/away.ts';
import { skipText } from '../../text/skips.ts';
import { shortText } from '../../text/money.ts';
import { MainButton, SideButton } from '../MainButton.tsx';
import { date, million, monthDay } from '../format.ts';
import { tell, watch } from '../flight/film.ts';
import { Aftermath } from '../flight/Aftermath.tsx';
import { OwnNumbers, OwnRoad } from '../flight/OwnNumbers.tsx';
import { OwnFiringNumbers } from '../flight/OwnFiring.tsx';
import { OwnOutcome } from '../flight/OwnResult.tsx';
import { OwnPhase } from '../flight/OwnPhase.tsx';
import { seesHeadland, useOwn } from '../flight/useOwn.ts';
import { FlightNumbers } from '../land/FlightNumbers.tsx';
import { LifeNews } from '../land/LifeNews.tsx';
import { useLife } from '../land/useLife.ts';
import { Advert } from './Advert.tsx';
import { BuildSheet } from './BuildSheet.tsx';
import { AlertCard, LaunchCard, RescueCard } from './Cards.tsx';
import { CraftSheet } from './CraftSheet.tsx';
import { JobsSheet } from './JobsSheet.tsx';
import { JourneyMark, JourneyMoments } from './JourneyMark.tsx';
import { JourneyScreen } from './JourneyScreen.tsx';
import { MoneySheet } from './MoneySheet.tsx';
import { PeopleSheet } from './PeopleSheet.tsx';
import { ResearchSheet } from './ResearchSheet.tsx';
import { SettingsSheet } from './SettingsSheet.tsx';
import { StoreSheet } from './StoreSheet.tsx';
import { jobName } from './names.ts';
import { buildHall, Lesson } from './Lesson.tsx';
import { Bubble } from '../crew/Bubble.tsx';
import { useSpeech } from '../crew/speech.ts';
import { TONI } from '../../game/company/crew.ts';
import { ExtrasSheet } from '../crew/ExtrasSheet.tsx';
import { WallSheet } from '../crew/WallSheet.tsx';
import { LateCard, useLateJob } from '../crew/LateCard.tsx';
import { MomentScene, MomentTold } from '../crew/MomentScene.tsx';
import { useSound } from '../audio/useSound.ts';
import { answerClicks, play } from './effects.ts';
import { Face } from './Face.tsx';
import { CentreSavings, Savings, WorksSavings } from './Headland.tsx';
import { callsOf, lateJobOf, newsOf, type Side, sidesOf } from './besides.ts';
import { GreatGoal } from './GreatGoal.tsx';
import { useCarry } from './carry.ts';
import { Icon } from './Icon.tsx';
import { Knocking } from './Knocking.tsx';
import { NextChapter } from './NextChapter.tsx';
import { StandChoice, standsBeforeChoice } from './StandChoice.tsx';
import { Talk } from './Talk.tsx';
import { SaleNews } from './LandDeal.tsx';
import { useLater } from './useLater.ts';
import { waitWords } from './waits.ts';
import { workshopNow } from '../workshop/place.ts';
import { enlarged } from '../land/scale.ts';
import { WorkshopScreen } from '../workshop/WorkshopScreen.tsx';
import { actionOf, FollowButton, useCompany, WorkBar, wordsOf } from './parts.tsx';
import './storyDark.css';
import { Sewing, Title } from '../title/Title.tsx';
import { fetchGame, isOwnWindow, listenToOwnWindow } from '../../state/ownWindow.ts';
import { Elsewhere, Moved, Unsaved, useLandPicture } from '../title/Unsaved.tsx';

const RocketWorkshop = lazy(() => import('../rocket/RocketWorkshop.tsx'));
const ChapterOpening = lazy(() =>
  import('./ChapterOpening.tsx').then((all) => ({ default: all.ChapterOpening })),
);

const LettersOpening = lazy(() =>
  import('./LettersOpening.tsx').then((all) => ({ default: all.LettersOpening })),
);
const MarsOpening = lazy(() =>
  import('./MarsOpening.tsx').then((all) => ({ default: all.MarsOpening })),
);
const EuropaOpening = lazy(() =>
  import('./EuropaOpening.tsx').then((all) => ({ default: all.EuropaOpening })),
);
const EuropaRoom = lazy(() => import('../europa/Place.tsx'));
const MarsRoom = lazy(() => import('../mars/Place.tsx'));
const OwnStation = lazy(() => import('../orbital/Place.tsx'));
const Astronauts = lazy(() => import('../astronauts/Screen.tsx'));
const Loss = lazy(() => import('../astronauts/Loss.tsx'));
const Boarding = lazy(() => import('../rocket/Boarding.tsx'));
const EscapeTried = lazy(() => import('../flight/EscapeTried.tsx'));
const CabinPicture = lazy(() =>
  import('../flight/OwnCrew.tsx').then((all) => ({ default: all.CabinPicture })),
);

const NOBODY: readonly string[] = [];

/** These explain themselves, so having been there is enough. */
const SILENT = ['astronauts', 'station', 'mars', 'europa', 'extras', 'wall'] as const;
const isSilent = (screen: Screen): screen is (typeof SILENT)[number] =>
  (SILENT as readonly Screen[]).includes(screen);

/** The yard of red sand. A click on it leads to the room of the people who practise there. */
const YARD = 'yard';

/** The steps of the first satellite that only need the land. */
const EARLY = ['hall', 'works', 'job', 'team'] as const;
const isEarly = (lesson: string | null) => (EARLY as readonly (string | null)[]).includes(lesson);

export function AgencyApp() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [stage, setStage] = useState<LandStage | null>(null);
  const [hovered, setHovered] = useState<Place | null>(null);
  const { loaded, whole, failed, mode, dark, held, place } = useLand();
  const company = useAgency((s) => s.company);
  const screen = useAgency((s) => s.screen);
  const title = useAgency((s) => s.title);
  const elsewhere = useAgency((s) => s.saving === 'elsewhere');
  const moved = useAgency((s) => s.saving === 'moved');
  useEffect(() => {
    if (!canvas.current) return undefined;
    loadAgency();
    const stopListening = listenToOwnWindow();
    if (isOwnWindow()) void fetchGame();
    const stopKeeping = keepPreferences();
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
      stopListening();
      stopKeeping();
      made.dispose();
    };
  }, []);
  const above = useAgency((s) => s.screen === 'station');
  const mars = useAgency((s) => s.screen === 'mars');
  const europa = useAgency((s) => s.screen === 'europa');
  useLastPages(company);
  const dusk = useDusk(company);
  const night = useCarry((s) => s.night);
  const party = useParty();
  useLearned(screen !== null && isSilent(screen) ? screen : null);
  const page = useRef<HTMLElement>(null);
  useEffect(() => (page.current ? answerClicks(page.current) : undefined), []);
  useSound(stage);
  useKeys(stage);
  useLife(stage, company, loaded);
  useOwn(stage, company, whole);
  useLater(stage, company, loaded);
  const own = useAgency((s) => s.own !== null);
  /** The film of the climb is over, and the flight goes on in another scene. */
  const later = useAgency((s) =>
    s.own && s.own.step !== 'film' && s.own.step !== 'result' ? s.own.report : null,
  );
  const road = useAgency((s) => s.arrival !== null);
  /** The escape rocket was fired, and the player has not seen it yet. */
  const tried = useAgency((s) => !!s.company?.capsule?.test);
  /** Who is in the cabin while the rocket climbs. Nobody means the dummy. */
  const inside = useAgency((s) =>
    s.own?.step === 'film' && s.own.report.capsule ? (s.own.report.crew ?? NOBODY) : null,
  );
  const firing = useAgency((s) => s.firing !== null);
  useLandPicture(stage);
  const plots = usePlots(company);
  const lesson = company ? lessonOf(company) : null;
  const hallPlot = company?.buildings.find((one) => one.kind === 'hall')?.plot ?? HOME.hall;
  // The names of places belong to the land, not to the workshop or to a page after a flight.
  const away = useAgency(
    (s) =>
      workshopNow(s) !== null ||
      s.result !== null ||
      s.own !== null ||
      s.screen === 'rocket' ||
      s.screen === 'astronauts' ||
      s.screen === 'crew' ||
      s.screen === 'station' ||
      s.screen === 'mars' ||
      s.screen === 'europa' ||
      s.screen === 'chapter',
  );
  const placing = useAgency((s) => s.placing);
  useEffect(() => {
    if (!loaded || !stage) return;
    const free = plots
      .filter(({ kind, plot }) => kind === null && plot !== HEADLAND)
      .map(({ plot }) => plot);
    if (lesson === 'hall') stage.choose('hall', [HOME.hall], false);
    else stage.choose(placing, free);
  }, [stage, loaded, placing, lesson, plots]);
  useEffect(() => {
    if (loaded) stage?.showPlots(plots);
  }, [stage, loaded, plots]);
  const sale = useSale(company);
  useEffect(() => {
    if (loaded) stage?.showSale(sale);
  }, [stage, loaded, sale]);
  useEffect(() => {
    if (!loaded) return;
    const big = enlarged();
    // The pennant of the title hangs on the left.
    if (title !== null)
      stage?.cover(title === 'settings' ? 0 : -340 * big, title === 'new' ? 200 : 0);
    else if (mode !== 'land') stage?.cover(0, 0);
    else if (screen !== null && lesson === null) stage?.cover(456 * big, 0);
    else stage?.cover(0, (lesson === null || lesson === 'hall' ? 120 : 210) * big);
    // Closing the screen of a building leaves the building too. The pad has no screen.
    // The first satellite is made in the hall, so the view stays there until it flies.
    if (title !== null) return;
    if (lesson !== null && lesson !== 'hall') stage?.visit(hallPlot);
    else if (screen === null && typeof useLand.getState().place === 'number') stage?.visit(null);
  }, [stage, loaded, mode, screen, title, lesson, hallPlot]);
  useEffect(() => {
    if (mode === 'done') endFlight();
  }, [mode]);

  // A new agency needs neither the workshop nor a launch for a while, and need not wait for them.
  const waits = title === null && company !== null && !whole && !isEarly(lesson);
  useEffect(() => useLand.setState({ waits }), [waits]);
  const playing = loaded && stage !== null && company !== null && title === null && !waits;
  return (
    <main ref={page} className="agency relative overflow-hidden select-none">
      <canvas ref={canvas} className="block size-full touch-none" aria-label={NEW_NAME} />
      {playing && mode === 'land' && !away && (
        <Tags stage={stage} plots={plots} hovered={hovered} place={place} />
      )}
      {playing && mode === 'land' && !away && <LifeNews stage={stage} />}
      <div
        className={`land-dark ${dark ? 'opacity-100' : 'opacity-0'}`}
        style={held === null ? undefined : { backgroundImage: `url(${held})` }}
      />
      {loaded && stage && title !== null && <Title stage={stage} />}
      {loaded && title === 'settings' && <SettingsSheet />}
      {playing && (
        <>
          {later && <OwnPhase report={later} stage={stage} />}
          {tried && (
            <Suspense>
              <EscapeTried stage={stage} />
            </Suspense>
          )}
          {above && (
            <Suspense>
              <OwnStation stage={stage} />
            </Suspense>
          )}
          {mars && (
            <Suspense fallback={<div className="rk-opening" />}>
              <MarsRoom stage={stage} />
            </Suspense>
          )}
          {europa && (
            <Suspense fallback={<div className="rk-opening" />}>
              <EuropaRoom stage={stage} />
            </Suspense>
          )}
          {mode === 'land' && !later && !tried && !above && !mars && !europa && (
            <Land stage={stage} company={company} party={party} />
          )}
          {dusk && (
            <div
              className="story-dark"
              data-over={screen !== null || undefined}
              data-night={night}
            />
          )}
          <JourneyMoments />
          {mode === 'ready' && !dark && <Ready stage={stage} />}
          {mode === 'launch' &&
            (road ? (
              <OwnRoad stage={stage} />
            ) : firing ? (
              <OwnFiringNumbers stage={stage} />
            ) : own ? (
              <>
                <OwnNumbers stage={stage} />
                {inside && (
                  <Suspense>
                    <CabinPicture crew={inside} />
                  </Suspense>
                )}
              </>
            ) : (
              <FlightNumbers stage={stage} />
            ))}
          {mode === 'done' && !dark && <OwnOutcome stage={stage} />}
          {mode === 'done' && !dark && <Result stage={stage} flown />}
        </>
      )}
      {loaded && mode !== 'land' && (
        <div className="absolute top-4 right-4">
          <SoundButton />
        </div>
      )}
      {playing && <Advert />}
      {loaded && stage && <Unsaved />}
      {elsewhere && <Elsewhere />}
      {moved && <Moved />}
      <Sewing waits={waits} failed={failed} />
    </main>
  );
}

/** A click on a plot opens what belongs to it. */
function goTo(stage: LandStage, place: Place): void {
  const {
    company,
    title,
    launchDay,
    result,
    after,
    own: film,
    firing,
    arrival,
  } = useAgency.getState();
  if (!company || title !== null || launchDay !== null) return;
  if (result || after || film || firing || arrival) return;
  const lesson = lessonOf(company);
  if (lesson) {
    if (lesson === 'hall' && place === HOME.hall) buildHall();
    return;
  }
  const { placing } = useAgency.getState();
  if (placing) {
    if (typeof place === 'number' && !company.buildings.some((one) => one.plot === place))
      if (doIt(placeBuilding(placing, place))) {
        open(null);
        stage.visit(place);
      }
    return;
  }
  if (place === 'pad') {
    open(null);
    stage.visit('pad');
    return;
  }
  if (place === 'centre') {
    open('astronauts');
    return;
  }
  if (place === YARD) {
    open('mars', { marsAt: 'yard' });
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
    (company ? [...ownPlots(company), ...(seesHeadland(company) ? [HEADLAND] : [])] : []).map(
      (plot): PlotView => {
        const building = company?.buildings.find((one) => one.plot === plot);
        return {
          plot,
          kind: building?.kind ?? null,
          level: building?.level ?? 0,
          stage: company ? siteStage(company, plot) : 0,
          ...(company &&
            building?.works &&
            building.level > 0 && { larger: true, step: worksStep(company, plot) }),
        };
      },
    ),
  );
  return useMemo(() => JSON.parse(now) as PlotView[], [now]);
}

/** The land that the next neighbour could sell. The first lesson has enough to show without it. */
function useSale(company: Company | null): SaleView | null {
  const offer = company && !lessonOf(company) ? landForSale(company)[0] : undefined;
  const { plot = -1, ready = false } = offer ?? {};
  return useMemo(() => (plot < 0 ? null : { plot, ready }), [plot, ready]);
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
    typeof key === 'number' &&
    (key !== HEADLAND || placing === 'pad') &&
    !company?.buildings.some((one) => one.plot === key);
  const asked = (key: Place) => (placing ? free(key) : lesson === 'hall' && key === HOME.hall);
  const working = (key: Place) =>
    !lesson && company?.buildings.some((one) => one.plot === key && one.works);
  const nameOf = ({ plot, kind }: PlotView) => {
    if (asked(plot)) return placing ? agencyText.build.spot : lessonText.hall.tag;
    if (kind === null) return plot === HEADLAND ? agencyText.headland : agencyText.empty;
    const works = company?.buildings.find((one) => one.plot === plot)?.works;
    const { name } = buildingText(kind);
    return works && company ? `${name}, ${agencyText.building(works.ready - company.day)}` : name;
  };
  // Beside an open building or card the names would only lie over its walls.
  const looks = useAgency((s) => s.screen !== null && s.placing === null);
  const over = useLand((s) => s.mode === 'done');
  const quiet = !placing && (looks || over || place !== null);
  const offer = company && !lesson && !placing ? landForSale(company)[0] : undefined;
  const tags: (readonly [Place, string])[] = [
    ...plots.map((one) => [one.plot, nameOf(one)] as const),
    ...(offer
      ? [[offer.plot, text.neighbours[offer.key as keyof typeof text.neighbours]] as const]
      : []),
    ['pad', agencyText.pad],
    ...(company && centreOf(company) ? [['centre', chapterThreeText.centre] as const] : []),
    ...(company && yardOf(company)?.step === 0 ? [[YARD, marsStoryText.yard] as const] : []),
  ];
  return (
    <div className="on-land pointer-events-none absolute inset-0 overflow-hidden">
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
            hidden={quiet || place === key}
            tabIndex={lesson && !asked(key) ? -1 : 0}
            className={`land-tag ${hovered === key && !lesson ? 'land-tag-on' : ''} ${working(key) || (offer?.ready && key === offer.plot) ? 'land-tag-stays' : ''} ${asked(key) ? 'land-tag-act' : ''}`}
          >
            {name}
          </button>
        </div>
      ))}
    </div>
  );
}

function Land({
  stage,
  company,
  party,
}: {
  stage: LandStage;
  company: Company;
  /** Everybody celebrates first. What else has happened can wait that long. */
  party: boolean;
}) {
  const state = useAgency();
  const { screen, launchDay, result, after } = state;
  const great = useCarry((s) => s.great);
  // Whoever lets time run wants to go on, and then the crew may speak.
  const quiet = useCarry((s) => s.quiet) && !state.running;
  const alert = party ? null : alertOf(state);
  const lateJob = useLateJob(alert);
  const { moment, told: ending } =
    (party || quiet || looksAtMars(company) ? null : company.crew) ?? {};
  const told = state.skipTo === null ? ending : null;
  const flown = state.own?.step === 'result' || state.firing !== null;
  const busy =
    launchDay !== null || result !== null || after !== null || flown || state.arrival !== null;
  const lesson = lessonOf(company);
  // The first launch is what everything led to, so nobody asks whether to watch it.
  const first = lesson !== null && launchDay !== null && after === null;
  useEffect(() => {
    if (first) watch(stage);
  }, [first, stage]);
  // The big hall takes a while to open, so it opens while the player still looks at the land.
  const wantsHall = nextStep(company).kind === 'rocket' && screen === null && !busy;
  useEffect(() => {
    if (!wantsHall) return undefined;
    const timer = setTimeout(() => {
      const { company: now } = useAgency.getState();
      if (now)
        import('../rocket/openHall.ts').then(({ openHall }) => openHall(now)).catch(console.error);
    }, 2500);
    return () => clearTimeout(timer);
  }, [wantsHall]);
  const asked = useAstronauts(company, busy);
  useCalls(company, busy || party || !!alert || !!moment || !!told || !!company.rescue);
  const inWorkshop = alert ? null : workshopNow(state);
  if (company.astronauts && company.astronauts.open !== null && !busy)
    return (
      <Suspense>
        <Loss />
      </Suspense>
    );
  if (screen === 'astronauts' && !busy && (!alert || asked))
    return (
      <Suspense fallback={<div className="rk-opening" />}>
        <Astronauts />
      </Suspense>
    );
  if (screen === 'crew' && !busy && !alert)
    return (
      <Suspense fallback={<div className="rk-opening" />}>
        <Boarding stage={stage} />
      </Suspense>
    );
  if ((screen === 'rocket' && !alert && !busy) || screen === 'chapter')
    return (
      <Suspense>
        {screen === 'rocket' ? (
          <RocketWorkshop />
        ) : chapterOf(company) > 3 ? (
          <EuropaOpening stage={stage} />
        ) : chapterOf(company) === 3 ? (
          <MarsOpening stage={stage} />
        ) : chapterOf(company) === 2 ? (
          <LettersOpening stage={stage} />
        ) : (
          <ChapterOpening stage={stage} />
        )}
      </Suspense>
    );
  if (inWorkshop) return <WorkshopScreen key={inWorkshop.kind} stage={stage} what={inWorkshop} />;
  return (
    <>
      <Hud company={company} />
      {/* Whatever has ended the skip may cover the land, so this stands under the clock. */}
      {state.skipKept && screen === null && !busy && (
        <output className="skip-kept land-sheet">{skipText.kept}</output>
      )}
      {state.away && !state.skipKept && screen === null && !busy && (
        <output className="skip-kept land-sheet">
          {state.away.days > 0 && <span className="block">{awayText.days(state.away.days)}</span>}
          {state.away.why && <span className="block">{awayText.why[state.away.why]}</span>}
        </output>
      )}
      {!busy && !company.rescue && <JourneyMark company={company} />}
      <Bubble />
      {!busy && !company.rescue && ((!moment && !told && !alert) || screen !== null) && (
        <Dock company={company} />
      )}
      {result ? (
        <Result stage={stage} flown={false} />
      ) : flown ? (
        <OwnOutcome stage={stage} />
      ) : company.rescue ? (
        <RescueCard />
      ) : alert && screen === null ? (
        lateJob ? (
          <LateCard job={lateJob} notice={alert} />
        ) : (
          <AlertCard notice={alert} stage={stage} />
        )
      ) : told && !busy && screen === null ? (
        <MomentTold told={told} />
      ) : moment && !busy && screen === null ? (
        <MomentScene moment={moment} />
      ) : lesson ? (
        !busy && screen !== 'settings' && screen !== 'money' && <Lesson />
      ) : launchDay !== null && after === null ? (
        <LaunchCard craft={launchDay} onWatch={() => watch(stage)} onSkip={() => tell(stage)} />
      ) : (
        // The end of a chapter comes after the fireworks, and nobody speaks of work until then.
        screen === null &&
        !busy &&
        !(party && (great || chapterEnds(state))) && <Next company={company} stage={stage} />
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

/**
 * Loads what chapter 3 says as soon as it has begun, and brings the player to whoever waits for an
 * answer: somebody at the door, or a test that is not over. Gives back whether somebody does.
 */
function useAstronauts(company: Company, busy: boolean): boolean {
  const begun = chapterOf(company) > 2;
  const [, setReady] = useState(false);
  useEffect(() => {
    // Whatever was said before the words were there is said again with them.
    if (begun) import('../orbital/words.ts').then(() => setReady(true)).catch(console.error);
  }, [begun]);
  // After a loss nobody goes to the training rooms: the stone has a page of its own.
  // While the rover drives or a craft calls, whoever is at the door waits, too.
  const asked = asksNow(company) && company.astronauts?.open === null && !looksAtMars(company);
  const elsewhere = useAgency(
    (s) => s.screen !== 'astronauts' && s.screen !== 'mars' && s.screen !== 'europa',
  );
  useEffect(() => {
    if (asked && elsewhere && !busy) open('astronauts');
  }, [asked, elsewhere, busy]);
  return asked;
}

/**
 * Something at Mars or the ship to Europa waits for an answer, and no day passes until it has one.
 * The room opens by itself, but only when the player looks at the land and nothing else speaks to
 * them.
 */
function useCalls(company: Company, busy: boolean): void {
  const ship = europaAsks(company);
  const asked = ship || marsAsks(company);
  const free = useAgency((s) => s.screen === null && s.placing === null && s.title === null);
  useEffect(() => {
    if (asked && free && !busy) open(ship ? 'europa' : 'mars');
  }, [asked, ship, free, busy]);
}

/**
 * With the picture of the stone, or with the last button, the chapter is over. Its last pages come
 * after the room.
 */
function useLastPages(company: Company | null): void {
  const over = useAgency(
    (s) =>
      (s.screen === 'mars' || s.screen === 'europa') &&
      s.title === null &&
      chapterEnds(s) &&
      !!s.company?.mars,
  );
  const asked = company !== null && (marsAsks(company) || europaAsks(company));
  // The room brings the land back itself when the last picture is put away.
  const here = useLand((s) => s.mode === 'land');
  useEffect(() => {
    if (over && !asked && here) open(null);
  }, [over, asked, here]);
}

/**
 * The ship is gone, and its last page has not been closed yet. From the end of the film on nothing of
 * the day may be seen, until it is night.
 */
const useDusk = (company: Company | null): boolean => {
  const ends = useAgency((s) => {
    const alert = alertOf(s);
    return alert?.kind === 'milestone-reached' && alert.values['mission'] === 'ocean';
  });
  const here = useLand((s) => s.mode === 'land');
  return ends && here && company !== null && !europaAsks(company);
};

const chapterEnds = (state: ReturnType<typeof useAgency.getState>): boolean =>
  alertOf(state)?.kind === 'milestone-reached';

/** The fireworks have the land for themselves for so long, ms. */
const PARTY_TIME = 8000;
/** After a day that nobody will forget they burn a little longer. */
const GREAT_TIME = 12_000;
/** The evening after the first people on the Moon belongs to everybody, until the lights go out. */
const MOON_TIME = 24_000;

/** Whether a success is being celebrated. After a flight it begins when the land can be seen again. */
function useParty(): boolean {
  const [party, setParty] = useState(false);
  const seen = useLand((s) => s.mode === 'land' && !s.dark);
  useEffect(
    () =>
      useAgency.subscribe(({ result, own, company }, before) => {
        if (before.result && !result && before.result.outcome === 'success') setParty(true);
        const flown = own === null && before.own?.step === 'result' ? before.own.report : null;
        if (flown && company && greatFlight(company, flown)) {
          setParty(true);
          useCarry.setState({ great: true, moon: flown.phase?.kind === 'moonwalk' });
        }
      }),
    [],
  );
  useEffect(() => {
    if (!party || !seen) return undefined;
    let timer = 0;
    const end = () => {
      // The badge of the day has the land for itself, too. Nothing waits longer than that.
      const { badge } = useCarry.getState();
      const waits = badge && alertOf(useAgency.getState()) === null && performance.now() < last;
      if (waits) timer = window.setTimeout(end, 300);
      else {
        setParty(false);
        useCarry.setState({ great: false, moon: false });
      }
    };
    const { great, moon } = useCarry.getState();
    const lasts = moon ? MOON_TIME : great ? GREAT_TIME : PARTY_TIME;
    const last = performance.now() + Math.max(lasts, PARTY_TIME * 2);
    timer = window.setTimeout(end, lasts);
    return () => clearTimeout(timer);
  }, [party, seen]);
  return party;
}

function Screens({ screen, stage }: { screen: Screen; stage: LandStage }) {
  switch (screen) {
    case 'journey':
      return <JourneyScreen stage={stage} />;
    case 'jobs':
      return <JobsSheet />;
    case 'craft':
      return <CraftSheet />;
    case 'people':
      return <PeopleSheet />;
    case 'research':
      return <ResearchSheet pictures={stage.workshop.pictures} />;
    case 'store':
      return <StoreSheet />;
    case 'money':
      return <MoneySheet />;
    case 'extras':
      return <ExtrasSheet />;
    case 'wall':
      return <WallSheet stage={stage} />;
    case 'build':
      return <BuildSheet visit={(plot) => stage.visit(plot)} />;
    case 'settings':
      return <SettingsSheet />;
    // These fill the whole window and have been shown instead of the land.
    case 'rocket':
    case 'astronauts':
    case 'crew':
    case 'station':
    case 'mars':
    case 'europa':
    case 'chapter':
      return null;
  }
}

const SPEEDS: readonly Speed[] = [2, 5];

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
              onClick={() => runTime(false)}
              path="M6 4v12M14 4v12"
            />
            {SPEEDS.map((value, i) => (
              <SpeedButton
                key={value}
                name={bar.speeds[value]}
                on={running && speed === value}
                held={held}
                onClick={() => runTime(true, { speed: value, screen: null })}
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
    if (change < -0.5) play('spend');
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

/** Two screens have no button of their own: the way to them is on another screen. */
const WITHIN = { store: 'build', wall: 'extras' } as const;
type Within = keyof typeof WITHIN;

/** Everything the player can do, as big buttons at the bottom. Ten at most. */
function Dock({ company }: { company: Company }) {
  const screen = useAgency((s) => s.screen);
  const plot = useAgency((s) => s.plot);
  const areas = areasOf(company).filter((key) => !(key in WITHIN));
  const { bar, screens } = agencyText;
  // What lies within another screen lights up the button that leads there.
  const shown = screen !== null && screen in WITHIN ? WITHIN[screen as Within] : screen;
  const calls = useMemo(() => callsOf(company), [company]);
  const fresh = freshAreas(company);
  if (areas.length === 0) return null;
  return (
    <nav
      className="land-sheet dock"
      data-beside={screen === null ? undefined : screen === 'wall' ? 'wide' : ''}
      aria-label={bar.menu}
    >
      {areas.map((key) => (
        <button
          key={key}
          type="button"
          aria-pressed={shown === key}
          title={shown !== key && fresh.includes(key) ? tipText.fresh : undefined}
          data-calls={calls.has(key) && shown !== key ? '' : undefined}
          // From one building the way leads back to all of them.
          onClick={() => open(screen === key && plot === null ? null : key)}
          className="dock-button"
        >
          <Icon name={key} />
          {screens[key]}
          {shown !== key && !calls.has(key) && fresh.includes(key) && (
            <span className="dock-new" data-word={tipText.fresh} aria-hidden="true" />
          )}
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

/** The one thing to do next, or what everybody is waiting for. */
function Next({ company, stage }: { company: Company; stage: LandStage }) {
  const placing = useAgency((s) => s.placing);
  const place = useLand((s) => s.place);
  const step = nextStep(company);
  const offer = useOffer(company);
  // Toni is here already, so what he has to say stands on his card and not in a bubble.
  const speech = useSpeech((s) => (s.speech?.person === TONI ? s.speech : null));
  // While a skip runs, the card goes on naming what it is for.
  const skipFor = useAgency((s) => s.skipFor);
  const wait = skipFor ?? waitNow(company);
  const waits = wait && waitWords(wait, company);
  const waiting = step.kind === 'wait' || step.kind === 'free';
  const quiet = step.kind === 'wait' && step.why === 'quiet';
  const options = optionsOf(company);
  const chooses = options.length > 0;
  const { text: line, about } = chooses
    ? { text: optionsText.title, about: undefined }
    : waits && waiting && !quiet
      ? waits
      : wordsOf(step, company);
  // A finished rocket is work for everybody as soon as the player says so.
  const idle =
    useAgency((s) => s.idle) && !quiet && !['fire', 'roll-out', 'launch'].includes(step.kind);
  const tip = chooses || step.kind === 'sign' ? 'lead' : waits && waiting ? 'time' : null;
  const choosing = standsBeforeChoice(step, company);
  if (placing) return <Placing kind={placing} />;
  if (offer) return <NextChapter />;
  const more = wait !== null && !waiting;
  // One main thing and one line beside it. All the rest are red dots on the menu.
  const [side] = sidesOf(company, step, {
    idle,
    skips: more && skipFor !== null,
    waits: more,
    chooses,
  });
  return (
    <section className="land-sheet next-card" aria-live="polite" aria-label={line}>
      <div className="flex items-center gap-3">
        <span className="size-14 shrink-0 overflow-hidden rounded-full bg-line">
          <Face portrait="toni" mood={quiet ? 'worried' : (speech?.mood ?? 'calm')} />
        </span>
        <div className="min-w-0">
          <p className="text-sm font-semibold text-sky">{agencyText.toni}</p>
          <h1 className="text-lg">{line}</h1>
        </div>
      </div>
      {speech && !quiet ? (
        <p className="mt-2 font-semibold">“{speech.words}”</p>
      ) : about ? (
        <p className="mt-2 text-muted">{about}</p>
      ) : (
        tip && <TipLine key={tip} about={tip} />
      )}
      {chooses ? (
        <>
          <Options key={step.kind} company={company} options={options} />
          <WorkNow company={company} />
        </>
      ) : (
        <GreatGoal step={step} />
      )}
      {choosing && <StandChoice />}
      <div className="mt-3 flex flex-wrap gap-3 empty:hidden">
        {!choosing && !chooses && <FollowButton step={step} />}
        {place !== null && <SideButton onClick={() => stage.visit(null)}>{text.back}</SideButton>}
      </div>
      {wait && waits && waiting && !quiet && (
        <WorkBar name={waits.name} until={wait.until}>
          {waits.day(monthDay(wait.until))}
        </WorkBar>
      )}
      {side && <SideLine side={side} company={company} step={step} waits={waits} />}
    </section>
  );
}

/** What goes on while the player could do something else. Time may pass before they choose. */
function WorkNow({ company }: { company: Company }) {
  const running = useAgency((s) => s.running);
  const work = workNow(company);
  if (!work) return null;
  const words = waitWords(work, company);
  return (
    <div className="work-now">
      <p>{words.text}</p>
      <WorkBar name={words.name} until={work.until}>
        {words.day(monthDay(work.until))}
      </WorkBar>
      {!running && (
        <button type="button" onClick={() => runTime(true)}>
          {agencyText.run}
        </button>
      )}
    </div>
  );
}

/** The one line under the next step. */
function SideLine({
  side,
  company,
  step,
  waits,
}: {
  side: Side;
  company: Company;
  step: Step;
  waits: ReturnType<typeof waitWords> | null;
}) {
  const skipFor = useAgency((s) => s.skipFor);
  const wait = skipFor ?? waitNow(company);
  const late = lateJobOf(company);
  const beside = besideStep(company, step);
  const news = newsOf(company);
  switch (side) {
    case 'skip':
    case 'wait':
      return (
        wait &&
        waits && (
          <>
            {/* A hint stands above, so this line says what time goes on for. */}
            <p className="mt-4 -mb-1 text-muted">{waits.text}</p>
            <WorkBar name={waits.name} until={wait.until}>
              {waits.day(monthDay(wait.until))}
            </WorkBar>
          </>
        )
      );
    case 'short':
      return <Short company={company} days={moneyLasts(company) ?? 0} />;
    case 'late':
      return (
        late && (
          <p className="mt-3 text-danger">
            {agencyText.jobs.due(jobName(late), (late.deadline ?? 0) - company.day)}
          </p>
        )
      );
    case 'quiet':
      return (
        <p className="mt-3 text-muted">
          {chapterThreeText.quiet.until(monthDay(quietUntil(company) ?? company.day))}
        </p>
      );
    case 'idle':
      return <p className="mt-3 text-danger">{shortText.idle(million(fixedCosts(company)))}</p>;
    case 'knocking':
      return <Knocking company={company} />;
    case 'pad':
      return <Savings />;
    case 'works':
      return <WorksSavings />;
    case 'centre':
      return <CentreSavings />;
    case 'beside':
      return beside && <Beside step={beside} />;
    case 'home':
    case 'station':
      return <StationLine company={company} />;
    case 'done':
      return <p className="mt-3 text-muted">{doneText(company)}</p>;
    case 'news':
      return news && <p className="mt-3 text-muted">{noticeText(news).title}</p>;
    case 'sale':
      return <SaleNews />;
  }
}

/** What Toni says when a chapter is over, until the player turns the page. */
function doneText(company: Company): string {
  if (chapterOf(company) > 4) return europaLandText.done;
  if (chapterOf(company) > 3) return marsWayText.done.over;
  return chapterOf(company) > 2 ? chapterThreeText.done : chapterTwoText.done;
}

/** What the own station could need, once there are people who can fly. */
function StationLine({ company }: { company: Company }) {
  const hint = stationHint(company);
  return (
    hint && (
      <p className="mt-3 border-t border-line pt-3 text-sm">
        <span className="text-muted">{chapterThreeText.station[hint]} </span>
        <button type="button" className="text-sky underline" onClick={() => open('station')}>
          {chapterThreeText.station.go}
        </button>
      </p>
    )
  );
}

/** A satellite that waits as well, while Toni speaks of the rocket. */
function Beside({ step }: { step: Step }) {
  const company = useCompany();
  const action = actionOf(step, company);
  if (!action) return null;
  return (
    <p className="mt-3 border-t border-line pt-3 text-sm">
      <span className="text-muted">{wordsOf(step, company).text}. </span>
      <button type="button" className="text-sky underline" onClick={action.go}>
        {action.name}
      </button>
    </p>
  );
}

/** Toni does the sums before the bank does, and knows what would help. */
function Short({ company, days }: { company: Company; days: number }) {
  // The satellite that is nearest to its pay.
  const job = ['waiting', 'ready', 'testing', 'assembly', 'parts']
    .flatMap((stage) => company.crafts.filter((craft) => craft.stage === stage))
    .flatMap((craft) => company.contracts.filter(({ id }) => id === craft.contract))[0];
  const signed = company.contracts.some(({ stage }) => stage === 'signed');
  const help = rescueOptions(company).length > 0;
  return (
    <div className="mt-3">
      <p className="text-foil">{shortText.lasts(days)}</p>
      {job ? (
        <p className="text-muted">
          {shortText.brings(jobName(job), million(restOf(company, job)))}
        </p>
      ) : signed ? null : (
        <p className="text-muted">{shortText.sign}</p>
      )}
      {help && (
        <button type="button" className="mt-1 text-sky underline" onClick={() => open('money')}>
          {shortText.rescue}
        </button>
      )}
    </div>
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
  return report && <Aftermath report={report} stage={stage} flown={flown} />;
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

function Ready({ stage }: { stage: LandStage }) {
  const first = useAgency((s) => s.company?.reports.length === 0);
  return (
    <section className="guide guide-corner land-sheet pops">
      <Talk title={text.launch.ready}>
        <div className="mt-3 flex gap-3">
          {!first && (
            <SideButton
              onClick={() => {
                useAgency.setState({ after: null });
                useLand.setState({ flightMood: null });
                stage.home();
              }}
            >
              {text.launch.notNow}
            </SideButton>
          )}
          <MainButton onClick={() => stage.go()}>{text.launch.go}</MainButton>
        </div>
      </Talk>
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
      else if (event.key === 'Escape' && useLand.getState().mode === 'launch') stage.skipOwn();
      else if (useLand.getState().mode !== 'land' || useAgency.getState().title) return;
      else if (event.key === 'Escape') {
        // These rooms know themselves what can be left. A film on its way there cannot.
        const { screen } = useAgency.getState();
        if (screen === 'mars' || screen === 'europa') return;
        open(null);
        stage.visit(null);
      } else if (event.key === ' ' && !(event.target instanceof HTMLButtonElement)) {
        event.preventDefault();
        runTime(!useAgency.getState().running);
      }
    };
    window.addEventListener('keydown', press);
    return () => window.removeEventListener('keydown', press);
  }, [stage]);
}
