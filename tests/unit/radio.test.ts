import { describe, expect, it } from 'vitest';
import { Radio, SHORTEST_CALL } from '../../src/game/radio.ts';
import { en } from '../../src/text/en.ts';

describe('radio', () => {
  it('shows a call long enough to read before the next one', () => {
    const radio = new Radio();
    radio.say('ignition', 'one');
    expect(radio.update(0)?.speaker).toBe('brandt');
    radio.say('cutoff', 'two');
    expect(radio.update(SHORTEST_CALL - 0.1)?.text).toBe('one');
    expect(radio.update(SHORTEST_CALL)?.text).toBe('two');
  });

  it('never repeats a call within a flight, but may in the next', () => {
    const radio = new Radio();
    radio.say('good', 'first');
    radio.update(0);
    radio.say('good', 'again');
    expect(radio.update(100)?.text).toBe('first');
    radio.reset();
    expect(radio.update(101)).toBeNull();
    radio.say('good', 'again');
    expect(radio.update(102)?.text).toBe('again');
  });

  it('drops a waiting call when something newer happens', () => {
    const radio = new Radio();
    radio.say('ignition', 'one');
    radio.update(0);
    radio.say('cutoff', 'two');
    radio.say('good', 'three');
    expect(radio.update(10)?.text).toBe('three');
  });

  it('keeps every call to two sentences, except the agreed opening line', () => {
    const { arrival: _, cutoff, ...rest } = en.radio.calls;
    for (const text of [...Object.values(rest), ...Object.values(cutoff('1.4'))])
      expect(text.replace(/\d\.\d/g, '').match(/[.!?]/g)?.length, text).toBeLessThanOrEqual(2);
  });
});
