import { useEffect, useRef } from 'react';
import type { MoonSite } from '../../game/company/rocket/moon.ts';
import { PHOTO, sitePhoto } from '../../render/moon/sitePhoto.ts';
import { chapterThreeText } from '../../text/chapter-three.ts';
import { date } from '../format.ts';

const text = chapterThreeText.moon;

/** The place where the first robot stands, as it has photographed it on its way down. */
export default function MoonPhoto({ site, day }: { site: MoonSite; day: number }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    sitePhoto(site)
      .then((photo) => canvas.current?.getContext('2d')?.putImageData(photo, 0, 0))
      .catch(console.error);
  }, [site]);
  return (
    <li>
      <canvas ref={canvas} {...PHOTO} className="wall-moon" />
      <p>{text.wall}</p>
      <p className="wall-when">{text.day(date(day))}</p>
    </li>
  );
}
