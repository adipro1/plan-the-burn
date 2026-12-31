/** Where everything is. Places are in distances from the Earth to the Sun, seen from above. */
export type Place = readonly [x: number, y: number];
export interface Way {
  readonly from: number;
  readonly to: number;
  at(day: number): Place;
}
export interface Sky {
  earth(day: number): Place;
  mars(day: number): Place;
}

export interface MapCraft {
  readonly id: number;
  readonly name: string;
  readonly way: Way;
  /** It asks something now, or waits at Mars. */
  readonly calls: boolean;
  /** Still on its wide loop beside the Earth. */
  readonly loop: boolean;
  /** Where its asteroid waits. */
  readonly goal: Place | null;
}
export interface MapView {
  readonly sky: Sky;
  readonly craft: readonly MapCraft[];
  /** The best way of the next window, shown while nobody is on it. */
  readonly best: Way | null;
  /** Names of what goes round Mars or stands on it. */
  readonly atMars: { readonly orbiter: boolean; readonly ground: boolean };
}
export interface MapWords {
  readonly sun: string;
  readonly earth: string;
  readonly mars: string;
  readonly leaves: (day: number) => string;
  readonly arrives: (day: number) => string;
}
