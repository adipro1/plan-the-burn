import { nextStep } from '../../game/company/guide.ts';
import { rocketJobs, taskOf } from '../../game/company/rocket/agency.ts';
import { hangarOf } from '../../game/company/rocket/hangar.ts';
import { chosenJobs } from '../../game/company/way.ts';
import { chapterTwoText } from '../../text/chapter-two.ts';
import { MainButton } from '../MainButton.tsx';
import { million } from '../format.ts';
import { JourneyCloth, JourneyPatch, type PictureName } from './JourneyPictures.tsx';
import { toRocketWorkshop } from './rocketSteps.ts';
import { Heading, Small, useCompany } from './parts.tsx';

const text = chapterTwoText;

/** Every kind of flight has a patch, and the large ones that of their goal. */
const PATCHES: Readonly<Record<string, PictureName>> = {
  'weather-balloon': 'edge-of-space',
  'first-orbit': 'song',
  'polar-weather': 'poles',
  'lost-satellite': 'rescue',
  sweeping: 'sweeping',
  'the-eye': 'telescope',
  'far-watcher': 'far',
  'there-and-back': 'capsule',
  station: 'station',
  docking: 'station',
};

/** Clients who want to fly on the player's own rocket. Nothing has to be signed: whoever flies is paid. */
export function RocketJobs() {
  const company = useCompany();
  // What Toni speaks of comes first, and then whoever pays best.
  const chosen = chosenJobs(company);
  const jobs = rocketJobs(company).toSorted(
    (a, b) =>
      Number(chosen.includes(b)) - Number(chosen.includes(a)) ||
      taskOf(company, b).pay - taskOf(company, a).pay,
  );
  if (jobs.length === 0) return null;
  const { rocket, jobs: done } = hangarOf(company);
  const step = nextStep(company);
  return (
    <>
      <Heading>{text.job.heading}</Heading>
      <ul className="mb-6">
        {jobs.map((key) => {
          const words = text.jobs[key];
          if (!words) return null;
          const times = done[key] ?? 0;
          // With a real choice no button stands out, because the player says who comes first.
          const best = step.kind === 'rocket' && step.job === key;
          const build = () => toRocketWorkshop(company, key);
          return (
            <li key={key} className="card mb-2">
              <div className="flex gap-4">
                <JourneyPatch name={PATCHES[key] ?? 'own-orbit'} size={64} className="shrink-0" />
                <div className="min-w-0 flex-1">
                  <p className="flex justify-between gap-3 text-lg leading-tight font-medium">
                    <span>{words.name}</span>
                    <span className="text-xl whitespace-nowrap text-foil">
                      {million(taskOf(company, key).pay)}
                    </span>
                  </p>
                  <p className="text-sm text-muted">{words.client}</p>
                  <p className="mt-1">{words.text}</p>
                </div>
              </div>
              <div className="mt-3 flex items-center justify-between gap-4">
                <p className="text-sm text-muted">{times > 0 && text.job.done(times)}</p>
                {rocket ? (
                  <p className="text-muted">
                    {rocket.stage === 'firing' ? text.job.firing : text.job.making}
                  </p>
                ) : best ? (
                  <MainButton onClick={build}>{text.job.build}</MainButton>
                ) : (
                  <Small onClick={build}>{text.job.build}</Small>
                )}
              </div>
            </li>
          );
        })}
      </ul>
      <JourneyCloth />
    </>
  );
}
