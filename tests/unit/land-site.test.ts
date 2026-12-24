import { BoxGeometry, Group, Mesh, MeshBasicMaterial, type Object3D } from 'three';
import { describe, expect, it } from 'vitest';
import type { Life } from '../../src/game/company/life.ts';
import { type PlotView, Site } from '../../src/render/land/Site.ts';

const WORK: Life['work'] = {
  parts: false,
  hall: false,
  tests: false,
  lab: false,
  warehouse: false,
};
const thing = () => new Mesh(new BoxGeometry(), new MeshBasicMaterial());
const makeSite = () => new Site({ hall: thing(), office: thing(), yard: new Group() }, thing());

const hall = (level: number): PlotView => ({ plot: 1, kind: 'hall', level, stage: level ? 0 : 5 });
const field = (plot: number): PlotView => ({ plot, kind: null, level: 0, stage: 0 });

/** Whether anything on the land is bent out of its shape. */
function bent(site: Site): boolean {
  let found = false;
  site.group.traverse(({ scale }: Object3D) => {
    if (scale.x !== 1 || scale.y !== 1 || scale.z !== 1) found = true;
  });
  return found;
}

describe('the buildings on the land', () => {
  it('lands with a little weight and then stands in full size', () => {
    const site = makeSite();
    site.show([hall(0)]);
    site.show([hall(1)]);
    site.update(10, 0.016, WORK);
    expect(bent(site)).toBe(true);
    site.update(12, 0.016, WORK);
    expect(bent(site)).toBe(false);
  });

  it('is never left squashed when the land changes while it lands', () => {
    const site = makeSite();
    site.show([hall(0)]);
    site.show([hall(1)]);
    site.update(10, 0.016, WORK);
    site.show([hall(1), field(0)]);
    site.update(10.1, 0.016, WORK);
    // It goes on where it was.
    expect(bent(site)).toBe(true);
    site.update(11.6, 0.016, WORK);
    expect(bent(site)).toBe(false);
  });

  it('is in full size at once when it is gone, or when another game is opened', () => {
    const site = makeSite();
    site.show([hall(0)]);
    site.show([hall(1)]);
    site.update(10, 0.016, WORK);
    site.show([field(1)]);
    expect(bent(site)).toBe(false);
    site.show([hall(0)]);
    site.forget();
    site.show([hall(1)]);
    expect(site.finished).toBeNull();
    site.update(20, 0.016, WORK);
    expect(bent(site)).toBe(false);
  });
});
