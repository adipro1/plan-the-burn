import { findMission } from '../../data/company/missions.ts';
import { needsOf } from '../../game/company/design.ts';
import { missionOfReport } from '../../game/company/records.ts';
import type { Company, FlightReport } from '../../game/company/state.ts';
import type { LandStage } from '../../render/land/LandStage.ts';
import type { PhotoOrder } from '../../render/land/Postcard.ts';

/** What stands in front of the Earth on the picture of a job. */
const THINGS: Readonly<Record<string, string>> = {
  'space-lighthouse': 'lighthouse',
  'sourdough-start': 'sourdough',
  'crystal-garden': 'crystals',
  'lost-glove': 'glove',
  'time-capsule': 'jam',
};

type View = Pick<PhotoOrder, 'latitude' | 'longitude' | 'sun' | 'down' | 'fov'>;
/** What a camera sees. Each picture of a kind of job shows another place. */
const VIEWS: readonly View[] = [
  { latitude: 45, longitude: 12, sun: 0.55, down: 0.35, fov: 50 },
  { latitude: 30, longitude: 32, sun: 0.6, down: 0.12, fov: 55 },
  { latitude: 36, longitude: -8, sun: 0.5, down: 0.5, fov: 50 },
  { latitude: 5, longitude: -60, sun: 0.6, down: 0.2, fov: 60 },
  { latitude: 10, longitude: 100, sun: 0.1, down: 0.05, fov: 60 },
  { latitude: -34, longitude: 20, sun: 0.45, down: 0.3, fov: 55 },
];
const PLACES: Readonly<Record<string, View>> = {
  'ice-report': { latitude: 72, longitude: -40, sun: 0.35, down: 0.2, fov: 55 },
  'city-lights': { latitude: 46, longitude: 9, sun: -0.35, down: 0.15, fov: 55 },
  'eclipse-hunt': { latitude: 12, longitude: -30, sun: 0.4, down: 0.1, fov: 58 },
};
/** The finale: by day, over the ice, and at night. */
const LEGS: readonly View[] = [
  { latitude: 48, longitude: 8, sun: 0.6, down: 0.15, fov: 58 },
  { latitude: 76, longitude: -42, sun: 0.3, down: 0.12, fov: 55 },
  { latitude: 41, longitude: 13, sun: -0.35, down: 0.1, fov: 58 },
];

/** The picture that a satellite sends home, or null if nobody asked for one. */
export function photoOf(company: Company, report: FlightReport): PhotoOrder | null {
  const mission = missionOfReport(company, report);
  if (mission === '' || report.outcome === 'lost') return null;
  const leg = company.crafts.find(({ id }) => id === report.craft)?.leg;
  const { equipment, type } = findMission(mission);
  const { altitude } = needsOf(mission, [], leg);
  const thing = type === 'bet' ? mission.slice(4) : THINGS[mission];
  // The first picture has the best light. All of them look the same again after loading.
  if (thing !== undefined)
    return {
      thing,
      altitude,
      latitude: 44,
      longitude: 8,
      sun: thing === 'disco' ? 0.25 : 0.55,
      down: 0,
      fov: 42,
    };
  if (!equipment.includes('camera')) return null;
  const at = company.reports.findIndex(({ craft }) => craft === report.craft);
  const earlier = company.reports
    .slice(0, at)
    .filter((one) => findMission(missionOfReport(company, one)).equipment.includes('camera'));
  const view =
    PLACES[mission] ??
    (leg === undefined ? undefined : LEGS[leg]) ??
    VIEWS[earlier.length % VIEWS.length];
  return view ? { thing: null, altitude, ...view } : null;
}

/** Pictures of this visit, by the number of the craft. The album takes the others again. */
const album = new Map<number, Promise<HTMLCanvasElement>>();
export function takePhoto(
  stage: LandStage,
  report: FlightReport,
  order: PhotoOrder,
): Promise<HTMLCanvasElement> {
  const key = report.craft * 1_000_000 + report.day;
  const picture = album.get(key) ?? stage.photograph(order);
  album.set(key, picture);
  return picture;
}
