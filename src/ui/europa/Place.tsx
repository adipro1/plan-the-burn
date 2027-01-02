import { type ComponentProps, type ComponentType, lazy, useEffect, useMemo } from 'react';
import { EUROPA_JOB_OF } from '../../data/company/europa.ts';
import { marsAsks } from '../../game/company/mars/agency.ts';
import type { LandStage } from '../../render/land/LandStage.ts';
import {
  alertOf,
  closeAlert,
  crewSpeaks,
  doIt,
  isRunning,
  open,
  runTime,
  sleepBeside,
  useAgency,
} from '../../state/agencyStore.ts';
import { useLand } from '../../state/landStore.ts';
import { refusalText } from '../../text/agency.ts';
import { useRest } from '../agency/carry.ts';
import { useCompany } from '../agency/parts.tsx';
import { toRocketWorkshop } from '../agency/rocketSteps.ts';
import { EuropaRoom } from './EuropaRoom.tsx';
import type { EuropaFilms } from './films/types.ts';
import { Unseen } from './Unseen.tsx';
import { europaView } from './view.ts';

/** A film before its props are known. `filmsOn` gives them, and checks them. */
type FilmPart = ComponentType<object>;

/** Without a film the story goes on all the same. */
const unseen = (error: unknown): { default: FilmPart } => {
  console.error(error);
  return { default: Unseen as FilmPart };
};
type OnStage<Key extends keyof EuropaFilms> = ComponentType<
  ComponentProps<EuropaFilms[Key]> & { stage: LandStage }
>;
/** Each film is called like its file. */
const film = <Key extends keyof EuropaFilms>(
  key: Key,
  load: () => Promise<Partial<Record<Key | 'default', unknown>>>,
) =>
  lazy(() =>
    load()
      .then((all) => ({ default: (all[key] ?? all.default) as FilmPart }))
      .catch(unseen),
  ) as unknown as OnStage<Key>;

const Meet = film('Meet', () => import('./films/Meet.tsx'));
const Wing = film('Wing', () => import('./films/Wing.tsx'));
const Leave = film('Leave', () => import('./films/Leave.tsx'));
const MarsPass = film('MarsPass', () => import('./films/MarsPass.tsx'));
const Home = film('Home', () => import('./films/Home.tsx'));
const Brake = film('Brake', () => import('./films/Brake.tsx'));
const Dive = film('Dive', () => import('./films/Dive.tsx'));
const LastDive = film('LastDive', () => import('./films/LastDive.tsx'));
const Goodbye = film('Goodbye', () => import('./films/Goodbye.tsx'));

/** Every film gets the stage. They are made once, or a film would begin again with every day. */
const filmsOn = (stage: LandStage): EuropaFilms => ({
  Meet: (props) => <Meet stage={stage} {...props} />,
  Wing: (props) => <Wing stage={stage} {...props} />,
  Leave: (props) => <Leave stage={stage} {...props} />,
  MarsPass: (props) => <MarsPass stage={stage} {...props} />,
  Home: (props) => <Home stage={stage} {...props} />,
  Brake: (props) => <Brake stage={stage} {...props} />,
  Dive: (props) => <Dive stage={stage} {...props} />,
  LastDive: (props) => <LastDive stage={stage} {...props} />,
  Goodbye: (props) => <Goodbye stage={stage} {...props} />,
});

/** The room of the ship as a screen of the agency. */
export function EuropaPlace({ stage }: { readonly stage: LandStage }) {
  const company = useCompany();
  const { running, speed, why, europaAt: at, doze } = useAgency();
  const runs = useAgency(isRunning);
  const mode = useLand((s) => s.mode);
  const news = useAgency(alertOf);
  /** Something else than the ship wants the player, whether the days are meant to run or not. */
  const needed = useAgency(
    (s) =>
      // A craft at Mars calls. No day passes before it has its answer, also not at Jupiter.
      (s.company !== null && marsAsks(s.company)) ||
      (alertOf(s) !== null && alertOf(s)?.kind !== 'europa-letter') ||
      s.launchDay !== null ||
      !!s.company?.rescue ||
      (s.company !== null && crewSpeaks(s.company)),
  );
  // The letter lies on the desk here already, so nobody has to tell of it on the land.
  useEffect(() => {
    if (news?.kind === 'europa-letter') closeAlert(news);
  }, [news]);
  const films = useMemo(() => filmsOn(stage), [stage]);
  const view = useMemo(() => europaView(company), [company]);
  // The room covers the land, so only the films need the stage.
  useRest(stage, 0);
  if (!view) return null;
  const held = running && !runs;
  /** After a film the land has to come back first. */
  const home = (then: () => void) =>
    useLand.getState().mode === 'land' ? then() : stage.home(then);
  return (
    <EuropaRoom
      key={at}
      at={at}
      view={view}
      money={company.money}
      time={{
        running,
        held,
        speed,
        run: (on, fast) => runTime(on, fast && { speed: fast }),
      }}
      films={films}
      doze={doze}
      onDoze={sleepBeside}
      act={doIt}
      why={why && refusalText(why)}
      waits={
        (held || (needed && !runs) || (doze && !runs)) &&
        mode === 'land' &&
        !view.waits &&
        view.europa.stage !== 'over'
      }
      onHome={home}
      onClose={() => home(() => open(null))}
      onMars={() => home(() => open('mars'))}
      onLab={() => home(() => open('research'))}
      onBuild={(half) => home(() => toRocketWorkshop(company, EUROPA_JOB_OF[half]))}
    />
  );
}
export default EuropaPlace;
