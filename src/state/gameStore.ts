import { create } from 'zustand';
import { type Mission, findMission } from '../data/missions.ts';
import type { Design, Slot } from '../data/parts.ts';
import type { ResearchId } from '../data/research.ts';
import { betterResult, giveBack, hindrance, suggested } from '../game/agency.ts';
import { missingResearch } from '../game/craft.ts';
import { EMPTY_SAVE, type SavedResult, cleanName } from '../game/save.ts';
import { pointsFor } from '../game/score.ts';
import { stateAt } from '../sim/flight.ts';
import { clock, useFlight } from './flightStore.ts';
import { useSave } from './storage.ts';

/** What the player is looking at. */
export type Stage =
  'title' | 'launch' | 'flight' | 'naming' | 'founded' | 'headquarters' | 'workshop';

export interface GameStore {
  readonly stage: Stage;
  /** The pictures of Earth are there, so the game can start. */
  readonly ready: boolean;
  /** The camera has backed away from the craft and shows the whole path. */
  readonly settled: boolean;
  /** The player skipped the film, so the first view is short too. */
  readonly hurried: boolean;
  /** The mission that is being looked at, designed for or flown. */
  readonly job: Mission;
  readonly ambitious: boolean;
  /** The craft in the workshop. */
  readonly design: Design;
  /** The place in the craft whose parts are shown. */
  readonly slot: Slot;
  /** What headquarters shows. */
  readonly view: 'jobs' | 'research';
  readonly node: ResearchId;
  /** The hall and the parts are loaded. */
  readonly workshopReady: boolean;
  /** What the last flight added to the research points. */
  readonly gained: number;
  setReady: () => void;
  settle: (settled: boolean) => void;
  launch: () => void;
  arrive: () => void;
  skipFilm: () => void;
  askForName: () => void;
  found: (name: string) => void;
  flyAgain: () => void;
  /** Goes to headquarters, from the title or after a flight. */
  goToHeadquarters: () => void;
  look: (job: Mission) => void;
  setAmbitious: (ambitious: boolean) => void;
  /** Takes the job. The first flight starts at once, every other one in the workshop. */
  accept: () => void;
  chooseSlot: (slot: Slot) => void;
  choosePart: (slot: Slot, part: string) => void;
  fly: () => void;
  /** Goes to a piece of research at headquarters. */
  study: (id: ResearchId) => void;
  learn: (id: ResearchId) => void;
  forget: (id: ResearchId) => void;
  /** Deletes the agency and everything it has done. */
  startOver: () => void;
}

const lessMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

/** The craft to start from: the last one built for this job, as far as its parts are still open. */
function draft(job: Mission): Design {
  const { designs, research } = useSave.getState();
  const last = designs[job.id];
  return last && !missingResearch(last, research) ? last : job.design;
}

export const useGame = create<GameStore>()((set, get) => ({
  stage: 'title',
  ready: false,
  settled: false,
  hurried: false,
  job: suggested(useSave.getState().results),
  ambitious: false,
  design: draft(suggested(useSave.getState().results)),
  slot: 'engine',
  view: 'jobs',
  node: 's1',
  workshopReady: false,
  gained: 0,

  setReady: () => set({ ready: true }),
  settle: (settled) => set({ settled }),
  launch: () => {
    if (get().stage !== 'title' || !get().ready) return;
    // The film is all movement, so people who asked for less go straight to the flight.
    set({ stage: lessMotion.matches ? 'flight' : 'launch' });
  },
  arrive: () => {
    if (get().stage === 'launch') set({ stage: 'flight' });
  },
  skipFilm: () => {
    if (get().stage === 'launch') set({ stage: 'flight', hurried: true });
  },
  askForName: () => {
    const won = useFlight.getState().flownOutcome?.verdict === 'good';
    if (get().stage === 'flight' && won) set({ stage: 'naming' });
  },
  found: (typed) => {
    const agency = cleanName(typed);
    if (get().stage !== 'naming' || !agency) return;
    useSave.setState({ agency });
    useFlight.getState().waitForSunrise();
    set({ stage: 'founded' });
  },
  flyAgain: () => {
    useFlight.getState().flyAgain();
    set({ stage: 'flight' });
  },
  goToHeadquarters: () => {
    const { results, flight } = useSave.getState();
    if (get().stage === 'title' && flight) {
      // The page was closed during a flight: it goes on where it stopped.
      const job = findMission(flight.mission);
      useFlight.getState().resume(flight);
      set({ stage: 'flight', job, ambitious: flight.ambitious, design: flight.design });
      return;
    }
    // After a success the next open job is suggested, otherwise the same one stays.
    const job = results[get().job.id] ? suggested(results) : get().job;
    if (job !== get().job) set({ ambitious: false });
    set({ stage: 'headquarters', job, design: draft(job) });
  },
  look: (job) => {
    if (job === get().job) return;
    set({ job, ambitious: false, design: draft(job) });
  },
  setAmbitious: (ambitious) => set({ ambitious: ambitious && get().job.ambitious !== undefined }),
  accept: () => {
    const { job, ambitious, design } = get();
    if (job.placedBurn === undefined) {
      set({ stage: 'workshop', design: draft(job) });
      return;
    }
    useFlight.getState().prepare(job, ambitious, design);
    set({ stage: 'flight', hurried: true });
  },
  chooseSlot: (slot) => set({ slot }),
  choosePart: (slot, part) => {
    const design = { ...get().design, [slot]: part } as Design;
    if (missingResearch(design, useSave.getState().research)) return;
    set({ design, slot });
    useSave.setState(({ designs }) => ({ designs: { ...designs, [get().job.id]: design } }));
  },
  fly: () => {
    const { job, ambitious, design } = get();
    useFlight.getState().prepare(job, ambitious, design);
    set({ stage: 'flight', hurried: true });
  },
  study: (node) => {
    get().goToHeadquarters();
    set({ view: 'research', node });
  },
  learn: (id) => {
    const save = useSave.getState();
    if (!hindrance(id, save)) useSave.setState({ research: [...save.research, id] });
  },
  forget: (id) => {
    useSave.setState(({ research }) => ({ research: giveBack(id, research) }));
    set({ design: draft(get().job) });
  },
  startOver: () => {
    useSave.setState(EMPTY_SAVE);
    const job = suggested({});
    useFlight.getState().prepare(job, false, job.design);
    useFlight.getState().setPush(0);
    set({ stage: 'title', job, design: job.design, ambitious: false, hurried: false });
  },
}));

// A finished flight goes into the books of the agency. Only what it adds is paid.
useFlight.subscribe((now, before) => {
  if (now.score === before.score || !now.score || !now.flown) return;
  const { mission, ambitious, design, score, flown } = now;
  const { state } = stateAt(flown, clock.t);
  const result: SavedResult = {
    score: score.total,
    points: pointsFor(mission, ambitious, score.total),
    ambitious,
    design,
    orbit: flown.over ? null : [state.x, state.y, state.vx, state.vy],
  };
  useSave.setState(({ results, tries }) => {
    const old = results[mission.id];
    useGame.setState({ gained: Math.max(0, result.points - (old?.points ?? 0)) });
    return {
      results: { ...results, [mission.id]: betterResult(old, result) },
      tries: { ...tries, [mission.id]: 0 },
    };
  });
});
