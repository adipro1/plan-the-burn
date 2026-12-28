import { useEffect, useRef } from 'react';
import type { TestKind, TestStrength } from '../../game/company/state.ts';
import type { LandStage } from '../../render/land/LandStage.ts';
import { workshopText } from '../../text/workshop.ts';
import { createRattle } from '../audio/bench.ts';

const text = workshopText.bench;
/** From here on it is harder than any flight. Below the first mark nothing counts yet. */
const HARD = 0.72;
const STARTS = 0.22;
/** Seconds that the lever has to be held, on each side. */
const HOLD = 2.4;

/**
 * The lever of the test bench. The player holds it, the machine follows, and the ring fills up.
 * Whoever holds it in the red part for most of the time does the hard test.
 */
export function Lever({
  stage,
  test,
  disabled,
  gold = false,
  onDone,
}: {
  stage: LandStage;
  test: TestKind;
  disabled: boolean;
  /** This is what should happen next. */
  gold?: boolean;
  onDone: (how: TestStrength) => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const finish = useRef(onDone);
  useEffect(() => {
    finish.current = onDone;
  });
  const both = test === 'vacuum';
  useEffect(() => {
    const { workshop } = stage;
    const slider = input.current;
    if (!slider || disabled) return undefined;
    const rattle = createRattle();
    const held = { right: 0, left: 0, hard: 0 };
    let hand = false;
    let level = 0;
    let frame = 0;
    let last = performance.now();
    let over = false;
    const step = (now: number) => {
      const seconds = Math.min(0.1, (now - last) / 1000);
      last = now;
      const wish = Number(slider.value);
      level += (wish - level) * Math.min(1, seconds * 9);
      if (!hand && document.activeElement !== slider && wish !== 0) slider.value = '0';
      const felt = Math.abs(level) < 0.01 ? 0 : level;
      workshop.tell({ level: felt });
      rattle.set(test, felt);
      const power = Math.abs(level);
      const side = level > 0 ? 'right' : 'left';
      if (power > STARTS) {
        held[side] = Math.min(HOLD, held[side] + seconds);
        if (power > HARD) held.hard += seconds;
      }
      const done = both ? (held.left + held.right) / (2 * HOLD) : held.right / HOLD;
      const element = box.current;
      element?.style.setProperty('--at', String((level + 1) / 2));
      element?.style.setProperty('--power', String(level));
      element?.style.setProperty('--left', String(held.left / HOLD));
      element?.style.setProperty('--right', String(held.right / HOLD));
      if (element) element.dataset['hard'] = String(power > HARD);
      if (done >= 1 && !over) {
        over = true;
        slider.blur();
        slider.value = '0';
        hand = false;
        finish.current(held.hard > (both ? HOLD : HOLD / 2) ? 'hard' : 'normal');
      }
      frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    const down = () => {
      hand = true;
    };
    const up = () => {
      if (hand) slider.blur();
      hand = false;
    };
    slider.addEventListener('pointerdown', down);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
    return () => {
      cancelAnimationFrame(frame);
      rattle.stop();
      workshop.tell({ level: 0 });
      slider.removeEventListener('pointerdown', down);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
    };
  }, [stage, test, both, disabled]);
  return (
    <div
      ref={box}
      className="ws-lever"
      data-both={both ? '' : undefined}
      data-gold={gold || undefined}
    >
      <div className="ws-rail" aria-hidden="true">
        {both && <i className="ws-fill ws-fill-left" />}
        <i className="ws-fill ws-fill-right" />
        <i className="ws-knob" />
      </div>
      <input
        ref={input}
        type="range"
        min={both ? -1 : 0}
        max={1}
        step={0.01}
        defaultValue={0}
        disabled={disabled}
        aria-label={text.lever}
      />
      <p className="ws-zones" aria-hidden="true">
        {both ? (
          <>
            <span data-hard="">{text.zones.hard}</span>
            <span className="ws-wide">{text.zones.cold}</span>
            <span className="ws-wide">{text.zones.hot}</span>
            <span data-hard="">{text.zones.hard}</span>
          </>
        ) : (
          <>
            <span className="ws-wide">{text.zones.normal}</span>
            <span data-hard="">{text.zones.hard}</span>
          </>
        )}
      </p>
    </div>
  );
}
