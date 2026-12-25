import { useEffect, useRef } from 'react';
import type { RocketReport } from '../../game/company/rocket/hangar.ts';
import { astronauts, firstName } from '../../text/astronauts.ts';
import { crewText } from '../../text/crewFlight.ts';
import { Portrait } from '../astronauts/looks.tsx';
import { date } from '../format.ts';
import { FreshPatches } from './FreshPatches.tsx';
import { Helmet } from './OwnCrew.tsx';
import { paintEarth } from './paintEarth.ts';

/** The first of us, with the Earth in the window behind: the photo that every newspaper prints. */
export default function FirstHuman({ report, person }: { report: RocketReport; person: string }) {
  const earth = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    // Without the map the photo has a dark window, and the face is what counts.
    if (earth.current)
      paintEarth(earth.current, { latitude: 34, longitude: -12 }).catch(console.error);
  }, []);
  return (
    <>
      <figure className="first-human">
        <div>
          <canvas ref={earth} width={420} height={420} />
          <span>
            <Portrait person={person} mood="happy" suited />
            <Helmet />
          </span>
        </div>
        <figcaption>
          {crewText.photo(firstName(person))}
          <small>{date(report.day)}</small>
        </figcaption>
      </figure>
      <blockquote className="first-words">
        <small>{crewText.firstWords}</small>“{astronauts[person]?.space}”
      </blockquote>
      <FreshPatches report={report} />
    </>
  );
}
