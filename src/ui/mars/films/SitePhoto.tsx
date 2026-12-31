import { useEffect, useRef } from 'react';
import type { MarsSite } from '../../../game/company/rocket/mars.ts';
import { MARS_PHOTO, marsPhoto } from '../../../render/mars/sitePhoto.ts';

/** A small photo of a landing place, from orbit. */
export function SitePhoto({ site }: { site: MarsSite }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    let wanted = true;
    marsPhoto(site)
      .then((photo) => wanted && canvas.current?.getContext('2d')?.putImageData(photo, 0, 0))
      .catch(console.error);
    return () => {
      wanted = false;
    };
  }, [site]);
  return <canvas ref={canvas} className="moon-site" {...MARS_PHOTO} />;
}
