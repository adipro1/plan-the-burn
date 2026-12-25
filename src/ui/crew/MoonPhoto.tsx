import { useEffect, useRef } from 'react';
import type { MoonSite } from '../../game/company/rocket/moon.ts';
import { drawSite } from '../../render/moon/sitePhoto.ts';
import { chapterThreeText } from '../../text/chapter-three.ts';
import { date } from '../format.ts';

const text = chapterThreeText.moon;

/** The place where the first robot stands, as it has photographed it on its way down. */
export default function MoonPhoto({ site, day }: { site: MoonSite; day: number }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (canvas.current) drawSite(canvas.current, site).catch(console.error);
  }, [site]);
  return (
    <li>
      <canvas ref={canvas} width={240} height={150} className="wall-moon" />
      <p>{text.wall}</p>
      <p className="text-sm text-muted">{text.day(date(day))}</p>
    </li>
  );
}
