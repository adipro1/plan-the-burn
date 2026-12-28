import { expect, it } from 'vitest';
import { playGame, STYLES } from '../../scripts/chapter-one.ts';
import { findMission } from '../../src/data/company/missions.ts';
import type { Company } from '../../src/game/company/state.ts';
import { photoOf } from '../../src/ui/flight/photos.ts';

it('takes the pictures of the whole Earth from the height of each satellite', () => {
  let company: Company | undefined;
  playGame(STYLES.careful, 'easy', 1, (now) => {
    company = now;
  });
  if (!company) throw new Error('Nothing was played.');
  const { legs = [] } = findMission('earth-photos');
  const heights = company.reports.flatMap((report) => {
    const leg = company?.crafts.find(({ id }) => id === report.craft)?.leg;
    const photo = company && photoOf(company, report);
    return leg === undefined || !photo ? [] : [[photo.altitude, legs[leg]?.altitude]];
  });
  expect(heights.length).toBeGreaterThanOrEqual(3);
  expect(new Set(heights.map(([height]) => height)).size).toBe(3);
  for (const [height, wanted] of heights) expect(height).toBe(wanted);
});
