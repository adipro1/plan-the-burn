import { useState } from 'react';

/** A picture that was taken during the flight. */
export function Snapshot({ from, className }: { from: HTMLCanvasElement; className?: string }) {
  const [picture] = useState(() => from.toDataURL('image/jpeg', 0.88));
  return <img src={picture} alt="" className={className} />;
}
