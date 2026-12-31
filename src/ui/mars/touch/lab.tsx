import { Vector3 } from 'three';
import '../../styles.css';

const wish = new URLSearchParams(location.search);
const number = (key: string, otherwise: number) => Number(wish.get(key) ?? otherwise);
const canvas = document.querySelector('canvas');
if (canvas && wish.get('see') === 'yard') {
  const { landLab } = await import('../../../render/land/yard/lab.ts');
  const lab = await landLab(canvas, {
    far: number('far', 90),
    turn: number('turn', 0.2),
    level: number('level', 0.4),
    look: new Vector3(number('x', 0), number('y', 26), number('z', 0)),
    hour: number('hour', 10),
    fov: number('fov', 38),
  });
  const step = number('step', 0);
  if (step >= 0)
    lab.stage.showLater({
      centre: null,
      spinning: false,
      flying: false,
      field: null,
      stones: 0,
      yard: {
        step,
        twin: wish.has('bare')
          ? null
          : {
              size: wish.get('size') === 'small' ? 'small' : 'large',
              wheels: wish.get('wheels') === 'hard' ? 'hard' : 'soft',
              power: wish.get('power') === 'nuclear' ? 'nuclear' : 'sun',
            },
        drives: !wish.has('rest'),
      },
    });
  Object.assign(window, { lab });
} else {
  const { touchLab } = await import('./touchLab.tsx');
  touchLab(wish);
}
