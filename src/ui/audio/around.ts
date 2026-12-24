import { type Loop, audio, follow, loop, shot } from './engine.ts';
import { type Scene, around, isNight } from './mix.ts';

/**
 * The land itself: now and then a wave, a gull or a hammer, at night some crickets. It is quiet for
 * long stretches on purpose, so there is never a carpet of noise.
 */
export function createAround() {
  let surf: Loop | null = null;
  let crickets: Loop | null = null;
  let murmur: Loop | null = null;
  let breath = 0;
  let nextBreath = 0;
  let nextBird = 12;
  let nextHammer = 20;
  let talking = false;
  let nextTalk = 0;

  return {
    follow(scene: Scene, hour: number, waiting: boolean, building: boolean): void {
      const now = audio()?.currentTime;
      if (now === undefined) return;
      const wish = around(hour, scene);
      if (now > nextBreath) {
        // Waves come nearer and go away again. Half of the time they are hardly there.
        breath = breath > 0.5 ? 0.12 + 0.1 * Math.random() : 0.7 + 0.3 * Math.random();
        nextBreath = now + 14 + 14 * Math.random();
      }
      if (wish.surf > 0) surf ??= loop('surf');
      if (wish.crickets > 0) crickets ??= loop('crickets');
      if (surf) follow(surf.gain, wish.surf * (scene === 'after' ? 1 : breath), 5);
      if (crickets) follow(crickets.gain, wish.crickets * (0.5 + 0.5 * breath), 4);
      const crowd = waiting && (scene === 'waiting' || scene === 'count' || scene === 'day');
      if (crowd) murmur ??= loop('murmur');
      if (now > nextTalk) {
        // The guests talk for a while, and then they look at the sea again.
        talking = !talking;
        nextTalk = now + (talking ? 10 + 10 * Math.random() : 20 + 20 * Math.random());
        if (murmur) follow(murmur.gain, crowd && talking ? 0.05 + 0.03 * Math.random() : 0, 1.8);
      }
      if (murmur && !crowd) follow(murmur.gain, 0, 1);

      if (scene !== 'day') return;
      const side = Math.random() * 1.4 - 0.7;
      if (now > nextBird) {
        nextBird = now + 28 + 45 * Math.random();
        if (!isNight(hour))
          shot(hour < 10 && Math.random() < 0.6 ? 'bird' : 'gull', {
            gain: 0.18 + 0.17 * Math.random(),
            pan: side,
          });
      }
      if (building && now > nextHammer) {
        nextHammer = now + 16 + 26 * Math.random();
        shot('building', { gain: 0.3 + 0.15 * Math.random(), pan: side });
      }
    },
  };
}
