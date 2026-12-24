/** What a launch day looks like. The first launch has the quiet morning of the lesson. */
export interface LaunchDay {
  /** Hour of the day. */
  readonly hour: number;
  /** How many thin high clouds there are, 0 to 2, and what share of the low ones. */
  readonly veil: number;
  readonly clouds: number;
  /** Thicker air over the sea, as a factor. */
  readonly haze: number;
  /** Which of the camera places are used, from 0 to 1. */
  readonly places: number;
}

export const CALM_MORNING: LaunchDay = { hour: 8.4, veil: 1, clouds: 0.75, haze: 1, places: 0 };

/** Just before sunrise the ground is dark, and the rocket climbs into the light. */
export const FIRST_LIGHT = 5.3;

/** `seed` from 0 to 1 is the number of the flight in the save, so a day never changes. */
export function launchDay(seed: number | null): LaunchDay {
  if (seed === null) return CALM_MORNING;
  const dice = (n: number) => {
    const x = Math.sin((seed * 97.3 + n) * 127.1) * 43758.5453;
    return x - Math.floor(x);
  };
  const kind = dice(1);
  const days: Readonly<Record<string, Omit<LaunchDay, 'places'>>> = {
    firstLight: { hour: FIRST_LIGHT, veil: 0.7, clouds: 0.3, haze: 1.5 },
    early: { hour: 6.7, veil: 1.2, clouds: 0.55, haze: 2.2 },
    clear: { hour: 9.6, veil: 0.35, clouds: 0.3, haze: 0.7 },
    noon: { hour: 11.6, veil: 0.8, clouds: 1, haze: 1 },
    evening: { hour: 17.3, veil: 1.5, clouds: 0.6, haze: 1.3 },
  };
  const name =
    kind < 0.12
      ? 'firstLight'
      : kind < 0.36
        ? 'early'
        : kind < 0.58
          ? 'clear'
          : kind < 0.78
            ? 'noon'
            : 'evening';
  return { ...(days[name] ?? CALM_MORNING), places: 0.02 + 0.98 * dice(2) };
}
