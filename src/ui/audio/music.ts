import { type Loop, audio, follow, hush, loop, shot, stream } from './engine.ts';
import { PIECES, type Scene, fade, musicGain, pause, staysOn, wait } from './mix.ts';

/** Short pieces that lie in the files of the effects, because they have to start on the dot. */
const LOOPS = new Set(['hold', 'trouble']);
const ONCE = new Set(['count']);

type Player = NonNullable<ReturnType<typeof stream>>;

/**
 * Decides which piece plays. Each scene has a list of pieces that take turns, with long pauses.
 * A piece that was interrupted goes on where it stopped when the player comes back soon.
 */
export function createMusic() {
  let scene: Scene | null = null;
  let current: { name: string; player: Player } | null = null;
  let held: { name: string; loop: Loop } | null = null;
  let quietUntil = 0;
  const turns = new Map<Scene, number>();
  const rests = new Map<string, { player: Player; since: number }>();
  let waitingFor: string | null = null;

  const rest = (seconds: number) => {
    if (held) held.loop.stop(seconds);
    held = null;
    if (!current) return;
    const { name, player } = current;
    follow(player.gain.gain, 0, seconds / 4);
    rests.set(name, { player, since: performance.now() });
    setTimeout(() => {
      if (current?.player !== player) player.element.pause();
    }, seconds * 1000);
    current = null;
  };

  const begin = (now: Scene, name: string, seconds: number) => {
    const level = musicGain(now);
    if (LOOPS.has(name)) {
      const started = loop(name, 'music', false);
      if (!started) return false;
      follow(started.gain, level, seconds / 4);
      held = { name, loop: started };
      return true;
    }
    if (ONCE.has(name)) return shot(name, { gain: level }) > 0;
    const old = rests.get(name);
    const player = old?.player ?? stream(name);
    if (!player) return false;
    rests.delete(name);
    const again = old !== undefined && performance.now() - old.since < 240000;
    if (!again || player.element.ended) player.element.currentTime = 0;
    player.element.play().catch(() => {
      // The browser wants a real click first, or the net is slow. It tries again a little later.
      if (current?.player !== player) return;
      current = null;
      rests.set(name, { player, since: performance.now() });
      quietUntil = performance.now() + 3000;
    });
    follow(player.gain.gain, level, again ? seconds / 3 : 0.05);
    const over = () => {
      if (current?.player !== player) return;
      current = null;
      quietUntil = performance.now() + pause(now, Math.random()) * 1000;
    };
    player.element.addEventListener('ended', over, { once: true });
    current = { name, player };
    return true;
  };

  return {
    /** Call it a few times a second with what is going on. */
    follow(next: Scene): void {
      if (!audio()) return;
      const before = scene;
      if (next !== before) {
        const seconds = fade(before, next);
        // Whoever skips the launch does not hear the count to its end.
        if (before === 'count' && next !== 'flight') hush('count');
        const pieces = PIECES[next];
        const stays = current !== null && staysOn(current.name, next);
        if (stays && current) follow(current.player.gain.gain, musicGain(next), 0.6);
        else rest(seconds);
        scene = next;
        // Every flight into space begins with its own piece.
        if (next === 'space') turns.delete(next);
        // The land may be quiet for a moment before the first tune, and a sting rings out.
        quietUntil = stays ? 0 : performance.now() + wait(next) * 1000;
        waitingFor = pieces[0] ?? null;
      }
      if (current || held || waitingFor === null || performance.now() < quietUntil) return;
      const pieces = PIECES[next];
      // Whoever comes back hears the piece that was interrupted.
      const resting = pieces.find((name) => {
        const one = rests.get(name);
        return one && !one.player.element.ended && performance.now() - one.since < 240000;
      });
      const turn = turns.get(next) ?? 0;
      const name = resting ?? pieces[turn % pieces.length];
      if (name === undefined) return;
      const begun = begin(next, name, fade(before, next));
      // A count that comes late is worse than none.
      if (next === 'count') waitingFor = null;
      if (!begun) return;
      if (!resting) turns.set(next, turn + 1);
      // The chapter has one tune, once.
      if (next === 'chapter') waitingFor = null;
    },
    stop() {
      rest(0.2);
    },
  };
}
