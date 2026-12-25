import { useEffect, useMemo, useRef } from 'react';
import { GROWTH, type Life, lifeOf } from '../../game/company/life.ts';
import { LOST } from '../../game/company/rocket/hangar.ts';
import type { Company, Outcome } from '../../game/company/state.ts';
import { greatFlight } from '../../game/company/way.ts';
import type { HallShown } from '../../render/land/HallCraft.ts';
import type { LandStage } from '../../render/land/LandStage.ts';
import { BURST_TIMES, GRAND_TIMES } from '../../render/land/LifeShow.ts';
import { useAgency } from '../../state/agencyStore.ts';
import { type FlightMood, useLand } from '../../state/landStore.ts';
import { findMission } from '../../data/company/missions.ts';
import { play } from '../agency/effects.ts';
import { patchWall } from './patchWall.tsx';

/** How long the name of a new thing stays on the land, ms. */
const NEWS_TIME = 10000;

/** How the guests feel, from what is known about the flight. */
function moodNow(): FlightMood {
  const { mode, outcome } = useLand.getState();
  const { launchDay, result, arrival, own, firing } = useAgency.getState();
  if (arrival || firing) return null;
  if (mode === 'launch') return 'flying';
  if (own?.step === 'result') return LOST.includes(own.report.end) ? 'shocked' : 'cheering';
  if (mode === 'done') return outcome === 'lost' ? 'shocked' : 'cheering';
  if (result) return result.outcome === 'lost' ? 'shocked' : 'cheering';
  return launchDay !== null || mode === 'ready' ? 'waiting' : null;
}

/** The satellite that stands in the hall: the newest one that has not flown, or the one on paper. */
function craftInHall(company: Company): HallShown | null {
  const craft = company.crafts.findLast(({ stage }) => stage !== 'gone' && stage !== 'flying');
  const design = craft && company.designs.find(({ id }) => id === craft.design);
  const signed = company.contracts.filter(({ stage }) => stage === 'signed');
  const drawn = signed.findLast(({ id }) => company.drafts?.[id]);
  const shown = design ?? (drawn && company.drafts?.[drawn.id]);
  const contract = signed.find(({ id }) => id === craft?.contract) ?? drawn ?? signed.at(-1);
  if (!shown && !contract) return null;
  const { body, parts } = shown ?? { body: 'small-satellite', parts: {} };
  return {
    body,
    parts,
    pink: craft?.pink ?? false,
    cargo: contract !== undefined && findMission(contract.mission).cargo !== undefined,
  };
}

/** Keeps the land in step with the agency: its growth, its people, the crowd and the parties. */
export function useLife(stage: LandStage | null, company: Company | null, loaded: boolean): void {
  // Most days change nothing that can be seen, so the text of it tells whether to do anything.
  const text = company ? JSON.stringify(lifeOf(company)) : null;
  const life = useMemo(() => (text ? (JSON.parse(text) as Life) : null), [text]);
  const craft = company ? JSON.stringify(craftInHall(company)) : 'null';
  useEffect(() => {
    if (loaded) stage?.showCraft(JSON.parse(craft) as HallShown | null);
  }, [stage, loaded, craft]);
  // The meadows change so slowly that every tenth day is enough.
  const day = Math.floor((company?.day ?? 0) / 10) * 10;
  useEffect(() => {
    stage?.setSeason(day);
  }, [stage, day]);
  // Another game begins with a land that shows nothing of the last one.
  const game = useAgency((s) => s.game);
  const shown = useRef(game);
  useEffect(() => {
    if (!loaded || !stage) return;
    if (shown.current !== game) stage.reset();
    shown.current = game;
    if (life) stage.showLife(life);
  }, [stage, loaded, life, game]);
  const name = company?.name ?? '';
  const patches = life?.patches.join(' ') ?? '';
  useEffect(() => {
    let old = false;
    if (loaded && name)
      void patchWall(name, patches ? patches.split(' ') : []).then((picture) => {
        if (!old) stage?.showWall(picture);
      });
    return () => {
      old = true;
    };
  }, [stage, loaded, name, patches]);

  useEffect(() => {
    if (!stage || !loaded) return undefined;
    // The mood changes only when what it follows from has changed, so a flight can set its own.
    let known: FlightMood = null;
    const feel = () => {
      const mood = moodNow();
      if (mood === known) return;
      known = mood;
      // After the flight everybody stays for the party, which sends them home at its end.
      if (mood !== null || useLand.getState().flightMood === 'waiting')
        useLand.setState({ flightMood: mood });
    };
    feel();
    const timers: ReturnType<typeof setTimeout>[] = [];
    // Nothing of this party is left when the player goes to another game meanwhile.
    const later = (ms: number, act: () => void) =>
      timers.push(setTimeout(() => useAgency.getState().game === game && act(), ms));
    const party = (outcome: Outcome) => {
      const won = outcome !== 'lost';
      stage.celebrate(won ? 'win' : 'loss');
      const now = useAgency.getState().company;
      if (!won || !now) return;
      const { wins, grown } = lifeOf(now);
      const thing = grown.at(-1);
      if (outcome === 'success' && wins < GROWTH.length && thing) {
        later(900, () => useLand.setState({ news: thing }));
        later(NEWS_TIME, () => useLand.setState({ news: null }));
      }
      later(700, () => play('cheer'));
      // Sound takes a moment to come over the water.
      for (const seconds of BURST_TIMES) later(900 + seconds * 1000, () => play('firework'));
    };
    /** The first in space, in orbit, back home, or together. No other evening is as bright. */
    const grandParty = () => {
      stage.celebrate('win', true);
      for (const seconds of [700, 6500, 13000]) later(seconds, () => play('cheer'));
      for (const seconds of [...BURST_TIMES, ...GRAND_TIMES])
        later(900 + seconds * 1000, () => play('firework'));
    };
    const stopLand = useLand.subscribe(({ mode }, before) => {
      feel();
      // Whoever flies again does not hear the end of the last party.
      if (mode !== 'land' && before.mode === 'land') timers.splice(0).forEach(clearTimeout);
    });
    const stopAgency = useAgency.subscribe(({ result, own, company: now }, before) => {
      if (before.result && !result) party(before.result.outcome);
      if (before.own?.step === 'result' && !own && now && useAgency.getState().game === game) {
        if (greatFlight(now, before.own.report)) grandParty();
        // After any other flight of an own rocket everybody goes back to work.
        else useLand.setState({ flightMood: null });
      }
      feel();
    });
    return () => {
      stopLand();
      stopAgency();
      timers.forEach(clearTimeout);
    };
  }, [stage, loaded, game]);
}
