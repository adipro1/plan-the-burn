import { type How, duck, shot, wake } from './engine.ts';

/**
 * What a screen can ask for. `play('snap')` is all it needs. The names say what happens, not how it
 * sounds, so that the sounds can change without the screens.
 */
export type Effect =
  | 'tap'
  | 'tick'
  | 'confirm'
  | 'right'
  | 'wrong'
  | 'open'
  | 'close'
  | 'grab'
  | 'snap'
  | 'back'
  | 'coin'
  | 'pay'
  | 'spend'
  | 'paper'
  | 'sign'
  | 'stamp'
  | 'note'
  | 'crack'
  | 'alarm'
  | 'firework'
  | 'cheer'
  | 'win'
  | 'half'
  | 'loss';

type Material = 'metal' | 'panel' | 'foil';
const MADE_OF: Readonly<Record<string, Material>> = {
  'fixed-panels': 'panel',
  'folding-panel': 'panel',
  'wide-camera': 'panel',
  'earth-camera': 'panel',
  'reliable-computer': 'panel',
  'star-tracker': 'panel',
  'insulating-foil': 'foil',
  'catch-net': 'foil',
};
const materialOf = (part: string | undefined): Material => MADE_OF[part ?? ''] ?? 'metal';

/** The part in the hand, which is the one that locks in next. */
let inHand: Material = 'metal';

/** Plays what belongs to an event. `part` is the key of a part that is taken. */
export function play(effect: Effect, part?: string): void {
  wake();
  switch (effect) {
    case 'grab':
      inHand = materialOf(part);
      shot(`grab-${inHand}`);
      return;
    case 'snap':
      shot(`snap-${inHand}`);
      return;
    case 'firework': {
      const how: How = { gain: 0.5 + 0.6 * Math.random(), pan: Math.random() * 1.2 - 0.6 };
      shot('firework', how);
      return;
    }
    case 'win':
    case 'half':
    case 'loss':
      duck('sting', shot(effect));
      return;
    case 'crack':
      duck('sting', 1.6);
      shot('crack');
      return;
    default:
      shot(effect);
  }
}

function answer(event: MouseEvent): void {
  const button = event.target instanceof Element ? event.target.closest('button') : null;
  if (!button || button.disabled || button.dataset['silent'] !== undefined) return;
  play(button.matches('.action-tag, .land-tag-act, .badge') ? 'confirm' : 'tap');
}

/** Every button answers. The one that matters sounds a little fuller. */
export function answerClicks(root: HTMLElement): () => void {
  root.addEventListener('click', answer);
  return () => root.removeEventListener('click', answer);
}
