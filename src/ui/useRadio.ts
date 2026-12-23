import { useEffect } from 'react';
import { create } from 'zustand';
import { type Call, Radio } from '../game/radio.ts';
import { accuracy } from '../game/score.ts';
import { altitude } from '../sim/elements.ts';
import { clock, useFlight } from '../state/flightStore.ts';
import { useGame } from '../state/gameStore.ts';
import { useSave } from '../state/storage.ts';
import { en } from '../text/en.ts';
import { km, precise } from './format.ts';
import { isRisky } from './words.ts';

/** Help for a player who has not touched the control after this long, s. */
const HELP_AFTER = 9;
/** Marlow lets the player look around first, s. */
const FIRST_CALL_AFTER = 0.5;
/** From this share of the accuracy points on, a flight went where it should. */
const CLEAN = 0.8;

/** The call that is on the screen right now. */
export const useRadioCall = create<{ call: Call | null }>()(() => ({ call: null }));
const setCall = (call: Call | null) => useRadioCall.setState({ call });

/** What the team says on every flight after the first one. */
function talkAboutJob(radio: Radio, now: number, flights: number): void {
  const { calls, briefings } = en.radio;
  const {
    phase,
    mission,
    terms,
    burns,
    plannedOutcome,
    problem,
    flown,
    flownOutcome,
    started,
    planned,
  } = useFlight.getState();
  if (phase === 'planning') {
    if (now > FIRST_CALL_AFTER) {
      if (flights <= 1) radio.say('briefing', briefings[mission.id]);
      else radio.say('retry', calls.retry);
    }
    if (mission.placedBurn !== undefined) return;
    if (burns.length === 0 && now > HELP_AFTER) radio.say('first-burn', calls['first-burn']);
    const { misses, verdict } = plannedOutcome;
    if (verdict === 'good' && !problem && !isRisky(useFlight.getState())) {
      const down = mission.standard.goal.lowest.from === -Infinity;
      radio.say(
        down ? 'on-target-down' : 'on-target',
        calls[down ? 'on-target-down' : 'on-target'],
      );
    }
    // One end is right and the other is not: that needs a burn on the other side.
    const round = mission.standard.goal.lowest === mission.standard.goal.highest;
    if (round && burns.length === 1 && burns[0]?.push && !planned.over && misses.length === 1)
      radio.say('second-burn', calls['second-burn']);
    return;
  }
  if (!flown) return;
  const burn = flown.burns.find((one) => clock.t < one.cutoff);
  if (burn && clock.t >= burn.ignition) {
    const back = (burns[burn.node]?.push ?? 0) < 0;
    radio.say(back ? 'ignition-back' : 'ignition', calls[back ? 'ignition-back' : 'ignition']);
  }
  const last = flown.burns.findLast((one) => one.cutoff <= clock.t);
  const wanted = last && burns[last.node];
  if (last && wanted) {
    const difference = last.deltaV - Math.abs(wanted.push);
    const words = calls.cutoff(precise(Math.abs(difference)));
    radio.say('cutoff', difference < 0 ? words.under : words.over);
    if (phase === 'flying' && started < burns.length) radio.say('way-ahead', calls['way-ahead']);
  }
  if (phase === 'done' && flownOutcome) {
    const { verdict } = flownOutcome;
    if (verdict === 'good') {
      // Praise fits only a flight that also scores well on accuracy.
      const clean = accuracy(terms.goal, flownOutcome) >= CLEAN;
      radio.say('job-good', calls[clean ? 'job-good' : 'job-fair']);
    } else if (verdict === 'falls') radio.say('job-falls', calls['job-falls']);
    else if (flown.over) radio.say('job-shallow', calls['job-shallow']);
    else if (flown.propellantLeft < 1) radio.say('job-empty', calls['job-empty']);
    else if (verdict === 'too-low') radio.say('job-low', calls['job-low']);
    else radio.say('job-high', calls['job-high']);
  }
}

/** Listens to the flight and lets the team speak at the right moments. */
export function useRadio(): void {
  useEffect(() => {
    const radio = new Radio();
    const { calls } = en.radio;
    let started = performance.now();
    let touched = false;
    let flights = 1;

    const update = () => {
      if (useGame.getState().stage !== 'flight') return;
      const now = (performance.now() - started) / 1000;
      const { phase, setup, plannedOutcome, flown, flownOutcome, burns, mission } =
        useFlight.getState();
      const deltaV = burns[0]?.push ?? 0;
      if (mission.placedBurn === undefined || useSave.getState().results[mission.id]) {
        talkAboutJob(radio, now, flights);
        setCall(radio.update(now));
        return;
      }

      if (phase === 'planning') {
        if (now > FIRST_CALL_AFTER) {
          if (flights === 1) radio.say('arrival', calls.arrival(km(altitude(setup.start))));
          else radio.say('retry', calls.retry);
        }
        if (!touched && deltaV > 0) {
          touched = true;
          // The player has understood. The first words make room for the picture.
          radio.clear();
        }
        if (!touched && now > HELP_AFTER) radio.say('waiting', calls.waiting);
        if (flights === 1) {
          if (plannedOutcome.verdict === 'good') radio.say('closed', calls.closed);
          if (plannedOutcome.verdict === 'too-high')
            radio.say('climbs-too-high', calls['climbs-too-high']);
        }
      } else if (flown) {
        const burn = flown.burns[0];
        if (burn && phase === 'flying' && clock.t >= burn.ignition && clock.t < burn.cutoff)
          radio.say('ignition', calls.ignition);
        if (burn && clock.t >= burn.cutoff) {
          const difference = burn.deltaV - deltaV;
          const words = calls.cutoff(precise(Math.abs(difference)));
          radio.say('cutoff', difference < 0 ? words.under : words.over);
        }
        if (phase === 'done' && flownOutcome)
          radio.say(flownOutcome.verdict, calls[flownOutcome.verdict]);
      }
      setCall(radio.update(now));
    };

    const unsubscribe = useFlight.subscribe((now, before) => {
      const other = now.mission !== before.mission;
      if (now.phase !== 'planning' || (before.phase === 'planning' && !other)) return;
      if (other) flights = 0;
      radio.reset();
      flights++;
      started = performance.now();
      setCall(null);
    });
    const unsubscribeStage = useGame.subscribe((now, before) => {
      if (now.stage === 'flight' && before.stage !== 'flight' && before.stage !== 'naming')
        started = performance.now();
    });
    const timer = setInterval(update, 100);
    return () => {
      clearInterval(timer);
      unsubscribe();
      unsubscribeStage();
    };
  }, []);
}
