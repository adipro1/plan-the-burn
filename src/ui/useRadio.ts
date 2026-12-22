import { useEffect } from 'react';
import { create } from 'zustand';
import { type Call, Radio } from '../game/radio.ts';
import { altitude } from '../sim/elements.ts';
import { clock, useFlight } from '../state/flightStore.ts';
import { useGame } from '../state/gameStore.ts';
import { en } from '../text/en.ts';
import { km, precise } from './format.ts';

/** Help for a player who has not touched the control after this long, s. */
const HELP_AFTER = 9;
/** Marlow lets the player look around first, s. */
const FIRST_CALL_AFTER = 0.5;

/** The call that is on the screen right now. */
export const useRadioCall = create<{ call: Call | null }>()(() => ({ call: null }));
const setCall = (call: Call | null) => useRadioCall.setState({ call });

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
      const { phase, setup, plannedOutcome, flown, flownOutcome, deltaV } = useFlight.getState();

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
      if (now.phase !== 'planning' || before.phase === 'planning') return;
      radio.reset();
      flights++;
      started = performance.now();
      setCall(null);
    });
    const unsubscribeStage = useGame.subscribe((now, before) => {
      if (now.stage === 'flight' && ['title', 'launch'].includes(before.stage))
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
