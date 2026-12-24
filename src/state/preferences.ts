import { useAgency } from './agencyStore.ts';
import { type Look, useLand } from './landStore.ts';

/** What the player has set for all games in this browser: sound, detail, time of day. */
const KEY = 'field-to-orbit/settings';
const LOOKS: readonly Look[] = ['auto', 'smooth', 'beautiful'];

const within = (value: unknown, low: number, high: number): number | null =>
  typeof value === 'number' && value >= low && value <= high ? value : null;

/** The number of steps of detail stands in `FrameMeter`. */
const HIGHEST_STEP = 4;
function stepsIn(value: unknown): readonly [number, number] | null {
  if (!Array.isArray(value)) return null;
  const [land, launch] = value.map((one) => within(one, 0, HIGHEST_STEP));
  const whole = Number.isInteger(land) && Number.isInteger(launch);
  return whole ? [land ?? 0, launch ?? 0] : null;
}

/** The title has a light of its own, which is not the player's choice. */
let ownHour = useLand.getState().hour;

function write(): void {
  const { volume, muted, look, steps, hour: now } = useLand.getState();
  const hour = useAgency.getState().title === null ? now : ownHour;
  ownHour = hour;
  try {
    localStorage.setItem(KEY, JSON.stringify({ hour, volume, muted, look, steps }));
  } catch {
    // They count until the page is closed.
  }
}

/** Reads the settings and keeps them from now on. Whatever is odd stays as it was. */
export function keepPreferences(): () => void {
  try {
    const known = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Record<string, unknown>;
    const now = useLand.getState();
    ownHour = within(known['hour'], 5, 21) ?? now.hour;
    useLand.setState({
      hour: ownHour,
      volume: within(known['volume'], 0, 1) ?? now.volume,
      muted: typeof known['muted'] === 'boolean' ? known['muted'] : now.muted,
      look: LOOKS.find((one) => one === known['look']) ?? now.look,
      steps: stepsIn(known['steps']) ?? now.steps,
    });
  } catch {
    // Without them the game starts as it always does.
  }
  let timer: ReturnType<typeof setTimeout> | undefined;
  const stop = useLand.subscribe((now, before) => {
    if (
      now.hour === before.hour &&
      now.volume === before.volume &&
      now.muted === before.muted &&
      now.look === before.look &&
      now.steps?.join() === before.steps?.join()
    )
      return;
    // A slider moves many times a second.
    clearTimeout(timer);
    timer = setTimeout(write, 400);
  });
  return () => {
    stop();
    clearTimeout(timer);
  };
}
