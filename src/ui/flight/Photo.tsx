import { useEffect, useState } from 'react';
import type { FlightReport } from '../../game/company/state.ts';
import type { LandStage } from '../../render/land/LandStage.ts';
import type { PhotoOrder } from '../../render/land/Postcard.ts';
import { missionText } from '../../text/agency.ts';
import { photoText } from '../../text/jobs.ts';
import { MainButton } from '../MainButton.tsx';
import { play } from '../agency/effects.ts';
import { date, km } from '../format.ts';
import { takePhoto } from './photos.ts';
import { Snapshot } from './Snapshot.tsx';

/** A picture from space as soon as it has been drawn, or nothing until then. */
export function usePhoto(
  stage: LandStage,
  report: FlightReport,
  order: PhotoOrder | null,
): HTMLCanvasElement | undefined {
  const [picture, setPicture] = useState<HTMLCanvasElement>();
  useEffect(() => {
    let here = true;
    if (order)
      takePhoto(stage, report, order)
        .then((one) => here && setPicture(one))
        .catch(console.error);
    return () => {
      here = false;
    };
  }, [stage, report, order]);
  return picture;
}

/** The picture that all of this was for, as large as the screen. */
export function Photo({
  picture,
  report,
  mission,
  altitude,
  onClose,
}: {
  picture: HTMLCanvasElement | undefined;
  report: FlightReport;
  mission: string;
  /** km */
  altitude: number;
  onClose: () => void;
}) {
  const half = report.outcome === 'partial';
  const { title, line } = photoText.of(mission, half, report.craft);
  useEffect(() => {
    if (picture) play('snap');
  }, [picture]);
  return (
    <dialog open aria-label={title} className="photo-page">
      {picture && (
        <figure data-half={half || undefined}>
          <Snapshot from={picture} />
          <figcaption>
            <span>{missionText(mission).name}</span>
            <span>{photoText.from(km(altitude), date(report.day))}</span>
          </figcaption>
          <span className="photo-flash" aria-hidden="true" />
        </figure>
      )}
      <div className="photo-line land-sheet">
        <div className="min-w-0 flex-1">
          <h1 className="text-2xl">{title}</h1>
          <p className="mt-1">{line}</p>
        </div>
        <MainButton onClick={onClose}>{photoText.keep}</MainButton>
      </div>
    </dialog>
  );
}
