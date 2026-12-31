import { type ComponentProps, lazy, useMemo } from 'react';
import { MARS_JOB_OF } from '../../data/company/mars.ts';
import { asksNow } from '../../game/company/moonway.ts';
import { marsAsks } from '../../game/company/mars/agency.ts';
import type { LandStage } from '../../render/land/LandStage.ts';
import { liveryOf } from '../../render/rocket/livery.ts';
import { alertOf, doIt, isRunning, open, runTime, useAgency } from '../../state/agencyStore.ts';
import { useLand } from '../../state/landStore.ts';
import { refusalText } from '../../text/agency.ts';
import { useRest } from '../agency/carry.ts';
import { useCompany } from '../agency/parts.tsx';
import { toRocketWorkshop } from '../agency/rocketSteps.ts';
import { Unseen } from './films/Unseen.tsx';
import { type Films, MarsRoom } from './MarsRoom.tsx';
import { marsView } from './view.ts';

/** Without a film the story goes on all the same. */
const unseen = (error: unknown) => {
  console.error(error);
  return { default: Unseen };
};
const Swing = lazy(() => import('./films/SwingFilm.tsx').catch(unseen));
const Orbit = lazy(() => import('./films/ArriveFilm.tsx').catch(unseen));
const Bounce = lazy(() => import('./films/BounceFilm.tsx').catch(unseen));
const Crane = lazy(() => import('./films/LandingFilm.tsx').catch(unseen));
const Touch = lazy(() => import('./touch/TouchFilm.tsx').catch(unseen));
const Drive = lazy(() => import('./drive/DriveFilm.tsx').catch(unseen));

/** Every film gets the stage. They are made once, or a film would begin again with every day. */
const filmsOn = (stage: LandStage): Films => ({
  Swing: (props: ComponentProps<Films['Swing']>) => <Swing stage={stage} {...props} />,
  Orbit: (props: ComponentProps<Films['Orbit']>) => <Orbit stage={stage} {...props} />,
  Bounce: (props: ComponentProps<Films['Bounce']>) => <Bounce stage={stage} {...props} />,
  Crane: (props: ComponentProps<Films['Crane']>) => <Crane stage={stage} {...props} />,
  Touch: (props: ComponentProps<Films['Touch']>) => <Touch stage={stage} {...props} />,
  Drive: (props: ComponentProps<Films['Drive']>) => <Drive stage={stage} {...props} />,
});

const photo: ComponentProps<typeof MarsRoom>['photo'] = async (state, leg) =>
  (await import('./drive/photo.ts')).drivePhoto(state, leg);

/** The Mars room as a screen of the agency. */
export default function MarsPlace({ stage }: { stage: LandStage }) {
  const company = useCompany();
  const { running, speed, why, marsAt: at } = useAgency();
  const runs = useAgency(isRunning);
  const mode = useLand((s) => s.mode);
  /** Something else than Mars wants the player, whether the days are meant to run or not. */
  const needed = useAgency(
    (s) =>
      alertOf(s) !== null ||
      s.launchDay !== null ||
      !!s.company?.rescue ||
      !!s.company?.crew?.moment ||
      (s.company !== null && asksNow(s.company)),
  );
  const films = useMemo(() => filmsOn(stage), [stage]);
  const view = useMemo(() => marsView(company), [company]);
  // The map covers the land, so only the films need the stage.
  useRest(stage, 0);
  if (!view) return null;
  const held = running && !runs;
  /** After a film the land has to come back first. */
  const home = (then: () => void) =>
    useLand.getState().mode === 'land' ? then() : stage.home(then);
  return (
    <MarsRoom
      key={at}
      at={at}
      onLab={() => home(() => open('research'))}
      view={view}
      accent={liveryOf(company).accent}
      money={company.money}
      time={{
        running,
        held,
        speed,
        run: (on, fast) => runTime(on, fast && { speed: fast }),
      }}
      films={films}
      photo={photo}
      act={doIt}
      why={why && refusalText(why)}
      waits={(held || needed) && mode === 'land' && !marsAsks(company)}
      onHome={home}
      onClose={() => home(() => open(null))}
      onBuild={(kind) => home(() => toRocketWorkshop(company, MARS_JOB_OF[kind]))}
    />
  );
}
