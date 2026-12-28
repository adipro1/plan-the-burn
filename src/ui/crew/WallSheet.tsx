import { lazy, Suspense, useMemo } from 'react';
import { GOALS } from '../../data/company/goals.ts';
import { findMission } from '../../data/company/missions.ts';
import {
  allPatches,
  famousRockets,
  missionOfReport,
  openGoals,
  patches,
  recordsOf,
  run,
} from '../../game/company/records.ts';
import type { FlightReport } from '../../game/company/state.ts';
import type { LandStage } from '../../render/land/LandStage.ts';
import type { PhotoOrder } from '../../render/land/Postcard.ts';
import { agencyText, missionText } from '../../text/agency.ts';
import { goalText, photoText, wallText as text } from '../../text/jobs.ts';
import { rocketJobText } from '../../text/offers.ts';
import { chapterTwoText } from '../../text/chapter-two.ts';
import { hangarOf } from '../../game/company/rocket/hangar.ts';
import { usePhoto } from '../flight/Photo.tsx';
import { photoOf } from '../flight/photos.ts';
import { stationPhoto } from '../flight/stationPhoto.ts';
import { Snapshot } from '../flight/Snapshot.tsx';
import { climbed, kg, million } from '../format.ts';
import { Patch } from '../agency/Patch.tsx';
import { Heading, Sheet, useCompany } from '../agency/parts.tsx';

const RocketPhoto = lazy(() =>
  import('./RocketPhoto.tsx').then((all) => ({ default: all.RocketPhoto })),
);

/** From here somebody was still there to send a photo. */
const STANDS: ReadonlySet<string> = new Set(['soft', 'tilted', 'lies', 'hard', 'far']);
const MoonPhoto = lazy(() => import('./MoonPhoto.tsx'));
const MoonwalkWall = lazy(() => import('./MoonwalkWall.tsx'));

/** The newest pictures. More would take too long to develop at once. */
const ALBUM = 6;
/** Goals that are shown at a time, the nearest first. */
const NEAREST = 5;

/** Everything that the agency can be proud of: patches, photos, records, and what comes next. */
export function WallSheet({ stage }: { stage: LandStage }) {
  const company = useCompany();
  const has = patches(company);
  const all = allPatches(company);
  const rockets = famousRockets(company);
  const goals = openGoals(company);
  const { heaviest, cheapest, dearest, longestRun } = recordsOf(company);
  const photos = useMemo(
    () =>
      company.reports
        .flatMap((report) => {
          const order = report.outcome === 'success' ? photoOf(company, report) : null;
          return order ? [{ report, order }] : [];
        })
        .slice(-ALBUM)
        .toReversed(),
    [company],
  );
  const { highest, moon: visits } = hangarOf(company);
  const moon = visits?.flatMap(({ story, site, day }) =>
    site !== null && STANDS.has(story) ? [{ site, day }] : [],
  )[0];
  const records = [
    ...(highest >= 1 ? [[chapterTwoText.highest, climbed(highest), undefined] as const] : []),
    [text.record.heaviest, heaviest && kg(heaviest.value), heaviest?.mission],
    [text.record.cheapest, cheapest && million(cheapest.value), cheapest?.mission],
    [text.record.dearest, dearest && million(dearest.value), dearest?.mission],
    [text.record.run, longestRun > 1 ? text.row(longestRun) : null, undefined],
  ] as const;
  const station = stationPhoto(company);
  return (
    <Sheet icon="wall" title={agencyText.screens.wall} wide>
      <div className="wall">
        <section>
          <Heading>{text.text(has.length, all.length)}</Heading>
          <ul className="wall-patches">
            {[...all]
              .toSorted((a, b) => Number(has.includes(b)) - Number(has.includes(a)))
              .map((key) => {
                const mine = has.includes(key);
                const { name } = nameOf(key);
                return (
                  <li key={key} data-mine={mine || undefined} title={mine ? name : text.missing}>
                    <Patch mission={key} size={62} />
                    <span className="sr-only">{mine ? name : text.missing}</span>
                  </li>
                );
              })}
          </ul>
          <Heading>{text.photos}</Heading>
          <ul className="wall-photos">
            {company.moonwalk && (
              <Suspense>
                <MoonwalkWall memory={company.moonwalk} />
              </Suspense>
            )}
            {moon && (
              <Suspense>
                <MoonPhoto site={moon.site} day={moon.day} />
              </Suspense>
            )}
            {station && (
              <li>
                <img src={station} alt="" />
                <p>{chapterTwoText.photo.station}</p>
              </li>
            )}
            {rockets.length > 0 && (
              <Suspense>
                {rockets.toReversed().map((report) => (
                  <RocketPhoto key={report.id} report={report} first={report === rockets[0]} />
                ))}
              </Suspense>
            )}
            {photos.map(({ report, order }) => (
              <Print
                key={report.craft}
                stage={stage}
                report={report}
                order={order}
                mission={missionOfReport(company, report)}
              />
            ))}
            {Array.from(
              { length: Math.max(0, 3 - photos.length - rockets.length - (moon ? 1 : 0)) },
              (_, i) => (
                <li key={i} data-open aria-hidden="true">
                  <span className="wall-blank" />
                </li>
              ),
            )}
          </ul>
        </section>
        <section>
          <Heading>{text.goals}</Heading>
          <ul>
            {goals.slice(0, NEAREST).map(({ key, done, needed }) => (
              <li key={key} className="card mb-2">
                <p className="flex justify-between gap-3 font-semibold">
                  <span>{goalText[key]?.name}</span>
                  {needed > 1 && (
                    <span className="text-muted">
                      {text.progress(Math.min(done, needed), needed)}
                    </span>
                  )}
                </p>
                <p className="text-sm">{goalText[key]?.text}</p>
                {needed > 1 && (
                  <div className="wall-bar">
                    <div style={{ width: `${String(Math.min(100, (done / needed) * 100))}%` }} />
                  </div>
                )}
                <p className="mt-1 text-sm text-muted">{prize(key)}</p>
              </li>
            ))}
          </ul>
          {company.goals && company.goals.length > 0 && (
            <p className="mt-3 text-sm text-muted">
              {text.reached}: {company.goals.map((key) => goalText[key]?.name).join(', ')}
            </p>
          )}
          <Heading>{text.records}</Heading>
          <dl className="wall-records">
            {records.map(([name, value, mission]) => (
              <div key={name}>
                <dt>{name}</dt>
                <dd>
                  <b>{value ?? text.missing}</b>
                  {mission !== undefined && <span>{missionText(mission).name}</span>}
                </dd>
              </div>
            ))}
          </dl>
          {run(company) > 1 && <p className="mt-3 text-sm text-go">{text.now(run(company))}</p>}
        </section>
      </div>
    </Sheet>
  );
}

/** Small jobs share one patch and are named after the first of their kind. */
const nameOf = (key: string): { readonly name: string } =>
  rocketJobText(key) ??
  (key in chapterTwoText.patches ? { name: chapterTwoText.patches[key] ?? '' } : null) ??
  missionText(key.startsWith('small-') ? `${key}-low` : key);

function prize(key: string): string {
  const { money = 0, fame = 0 } = GOALS[key] ?? {};
  if (money === 0) return text.onlyFame;
  return [text.brings(million(money)), fame > 0 ? text.famous : ''].join(' ').trim();
}

function Print({
  stage,
  report,
  order,
  mission,
}: {
  stage: LandStage;
  report: FlightReport;
  order: PhotoOrder;
  mission: string;
}) {
  const picture = usePhoto(stage, report, order);
  const { title } = photoText.of(mission, false, report);
  return (
    <li title={findMission(mission).type === 'small' ? undefined : missionText(mission).name}>
      {picture ? <Snapshot from={picture} small /> : <span className="wall-blank" />}
      <p>{title}</p>
    </li>
  );
}
