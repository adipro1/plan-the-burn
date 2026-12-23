import type { ReactNode } from 'react';
import { agencyText } from '../../text/agency.ts';
import { Face, type Mood } from './Face.tsx';

/** Somebody of the crew says one thing. Without `who` it is Toni, who founded the agency with you. */
export function Talk({
  who = { portrait: 'toni', name: agencyText.toni },
  mood = 'calm',
  title,
  text,
  aside,
  children,
}: {
  who?: { readonly portrait: string; readonly name: string };
  mood?: Mood;
  title: string;
  text?: string | undefined;
  /** Buttons beside the words. Things below them are the children. */
  aside?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <div className="flex gap-4 px-5">
      <span className="speaker">
        <Face portrait={who.portrait} mood={mood} />
      </span>
      <div className="min-w-0 flex-1 py-4">
        <div className="flex items-center justify-between gap-5">
          <div>
            <p className="text-sm font-semibold text-sky">{who.name}</p>
            <h1 className="text-xl">{title}</h1>
            {text && <p className="mt-1">{text}</p>}
          </div>
          {aside && <div className="flex shrink-0 gap-3">{aside}</div>}
        </div>
        {children}
      </div>
    </div>
  );
}
