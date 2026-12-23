import { CATALOGUE, type Design, type Slot } from '../data/parts.ts';
import { en } from '../text/en.ts';
import { degrees, duration, kg, kilonewtons, percent } from './format.ts';

export function partName(slot: Slot, part: string): string {
  return (en.parts[slot] as Record<string, string>)[part] ?? part;
}

/** What a part can do, in a few words. */
export function partSpec(slot: Slot, part: string): string {
  const { parts } = en;
  switch (slot) {
    case 'engine': {
      const { thrust, isp } = CATALOGUE.engine[part as Design['engine']];
      return parts.engineSpec(kilonewtons(thrust), `${isp} s`);
    }
    case 'tank':
      return parts.tankSpec(kg(CATALOGUE.tank[part as Design['tank']].propellant));
    case 'frame':
      return parts.frameSpec(kg(CATALOGUE.frame[part as Design['frame']].maxLoadedMass));
    case 'guidance': {
      const { pointing, cutoff } = CATALOGUE.guidance[part as Design['guidance']];
      return parts.guidanceSpec(degrees(pointing), percent(cutoff));
    }
    case 'power': {
      const { endurance } = CATALOGUE.power[part as Design['power']];
      return Number.isFinite(endurance) ? parts.powerSpec(duration(endurance)) : parts.powerEndless;
    }
  }
}

/** A photo of the real model, taken in the workshop by `scripts/photograph-parts.mjs`. */
export function PartPicture({
  slot,
  part,
  className,
}: {
  slot: Slot | 'payload';
  part: string;
  className: string;
}) {
  return (
    <img
      src={`${import.meta.env.BASE_URL}parts/${slot}-${part}.webp`}
      alt=""
      loading="lazy"
      draggable={false}
      className={`shrink-0 object-contain ${className}`}
    />
  );
}
