import { useState } from 'react';

/** A picture that was taken during the flight. */
export function Snapshot({
  from,
  className,
  small = false,
}: {
  from: HTMLCanvasElement;
  className?: string;
  /** For the album, where a small copy is enough. */
  small?: boolean;
}) {
  const [picture] = useState(() => (small ? shrink(from) : from).toDataURL('image/jpeg', 0.88));
  return <img src={picture} alt="" className={className} />;
}

function shrink(from: HTMLCanvasElement): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = 400;
  canvas.height = 250;
  canvas.getContext('2d')?.drawImage(from, 0, 0, 400, 250);
  return canvas;
}
