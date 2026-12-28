import { useEffect } from 'react';
import { firstInSpace } from '../../game/company/rocket/agency.ts';
import type { LandStage } from '../../render/land/LandStage.ts';
import { IGNITION } from '../../render/land/Launcher.ts';
import { useAgency } from '../../state/agencyStore.ts';
import { flightNow, ownNow, useLand } from '../../state/landStore.ts';
import { workshopNow } from '../workshop/place.ts';
import { createAround } from './around.ts';
import { audio, dropGroup, duck, fetchGroup, loadGroup, shot, wake } from './engine.ts';
import { createFlightSound } from './flight.ts';
import { createOwnSound } from './own.ts';
import { type Moment, type Scene, sceneOf } from './mix.ts';
import { createMusic } from './music.ts';
import { newsOf } from './news.ts';
import { rememberSound } from './settings.ts';

/** The guests celebrate for so long after a success, ms. */
const PARTY = 62000;

/** All sound of the game that no button asks for: music, land, launch and news. */
export function useSound(stage: LandStage | null): void {
  useEffect(rememberSound, []);
  useEffect(() => {
    if (!stage) return undefined;
    const music = createMusic();
    const land = createAround();
    const flight = createFlightSound(stage);
    const own = createOwnSound();
    let partyUntil = 0;
    let flying = false;
    let quietSince = 0;

    // The browser allows sound only after a click or a key press, so it starts with the first one.
    window.addEventListener('pointerdown', wake);
    window.addEventListener('keydown', wake);

    const now = (): Moment => {
      const { mode, asking, hour: chosen, skyHour } = useLand.getState();
      const hour = skyHour ?? chosen;
      const agency = useAgency.getState();
      const { events } = stage.launch.ascent;
      return {
        // Behind the title lies the land of the last game, but the title has its own music.
        company: agency.company !== null && agency.title === null,
        // The way to the pad is a morning like others, only from near by.
        mode: agency.arrival ? 'land' : mode,
        t: ownNow.on ? ownNow.t : flightNow.t,
        ignition: IGNITION,
        boosterCutoff: ownNow.on ? ownNow.cutoff : events.boosterCutoff,
        asking,
        lost: ownNow.on ? ownNow.t > ownNow.lossAt - 0.2 : flightNow.t > stage.launch.lossAt - 0.2,
        hour,
        workshop: workshopNow(agency) !== null || agency.screen === 'rocket',
        pages: agency.result !== null,
        chapter: document.querySelector('dialog.chapter') !== null,
        party: performance.now() < partyUntil,
      };
    };
    let scene: Scene | null = null;
    const step = () => {
      const { loaded, mode, flightMood } = useLand.getState();
      if (!loaded || !audio()) return;
      const next = now();
      const agency = useAgency.getState();
      const before = scene;
      scene = sceneOf(next);
      music.follow(scene);
      const building = agency.company?.buildings.some((one) => one.works !== null) ?? false;
      land.follow(scene, next.hour, flightMood === 'waiting', building);
      if (ownNow.on) own.follow();
      else if (mode !== 'land') flight.follow(mode);
      else if (flying) {
        flight.quiet(0.6);
        own.quiet(0.6);
      }
      flying = mode !== 'land';
      // Files come in when they are about to be needed, and their memory goes back afterwards.
      const waits = ['ready', 'pad'].includes(agency.company?.hangar?.rocket?.stage ?? '');
      const soon =
        waits ||
        flying ||
        agency.launchDay !== null ||
        agency.own !== null ||
        agency.firing !== null ||
        agency.after !== null ||
        next.pages;
      if (soon) {
        void loadGroup('launch');
        void loadGroup('film');
        quietSince = performance.now();
      } else if (quietSince > 0 && performance.now() - quietSince > 90000) {
        dropGroup('launch');
        dropGroup('film');
        quietSince = 0;
      }
      if (next.workshop && before !== 'workshop') {
        void loadGroup('workshop');
        // The bench of the first engine test roars like the real one.
        void loadGroup('launch');
      }
    };
    const timer = setInterval(step, 60);
    // The files of the land follow when the picture stands.
    const idle = setTimeout(() => {
      void fetchGroup('desk').catch(() => undefined);
    }, 500);
    const more = setInterval(() => {
      if (!audio() || !useLand.getState().loaded) return;
      clearInterval(more);
      void loadGroup('land').then(() => loadGroup('workshop'));
    }, 1500);

    const stopAgency = useAgency.subscribe((state, before) => {
      if (state.screen !== before.screen && state.company === before.company)
        shot(state.screen === null ? 'close' : 'open');
      if (state.result && !before.result) {
        const { outcome } = state.result;
        const name = outcome === 'success' ? 'win' : outcome === 'partial' ? 'half' : 'loss';
        void loadGroup('film').then(() => duck('sting', shot(name, { after: 0.5 })));
      }
      if (before.result && !state.result && before.result.outcome !== 'lost')
        partyUntil = performance.now() + PARTY;
      const flown = !state.own && before.own?.step === 'result' ? before.own.report : null;
      if (flown && state.company && firstInSpace(state.company, flown))
        partyUntil = performance.now() + PARTY;
      if (!state.company || !before.company || state.company === before.company) return;
      if (state.game !== before.game || state.title !== null) return;
      for (const news of newsOf(before.company, state.company)) {
        if (news === 'signed') {
          shot('stamp');
          duck('sting', shot('mission', { after: 0.28 }));
        }
        if (news === 'hired') {
          shot('sign');
          duck('sting', shot('hired', { after: 0.3 }));
        }
        if (news === 'built') duck('sting', shot('built'));
        if (news === 'works') shot('building', { gain: 0.8 });
      }
    });
    return () => {
      clearInterval(timer);
      clearInterval(more);
      clearTimeout(idle);
      music.stop();
      flight.quiet(0.1);
      own.quiet(0.1);
      stopAgency();
      window.removeEventListener('pointerdown', wake);
      window.removeEventListener('keydown', wake);
    };
  }, [stage]);
}
