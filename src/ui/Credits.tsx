import { useEffect, useRef } from 'react';
import { CREDITS } from '../data/credits.ts';
import { en } from '../text/en.ts';
import { SideButton } from './MainButton.tsx';

export function Credits({ onClose }: { onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => dialog.current?.showModal(), []);
  return (
    <dialog
      ref={dialog}
      aria-label={en.credits.title}
      onClose={onClose}
      className="m-auto max-h-[85dvh] w-full max-w-xl overflow-y-auto rounded-sm border border-muted/30 bg-ground p-6 text-text backdrop:bg-ground/70"
    >
      <h2 className="text-xl font-medium">{en.credits.title}</h2>
      <dl className="mt-4 flex flex-col gap-4">
        {CREDITS.map(({ what, who, links }) => (
          <div key={what}>
            <dt className="font-medium">{what}</dt>
            <dd className="text-muted">
              {who}
              {links.map(({ label, url }) => (
                <a
                  key={url}
                  href={url}
                  target="_blank"
                  rel="noreferrer"
                  className="ml-2 text-text underline underline-offset-4"
                >
                  {label}
                </a>
              ))}
            </dd>
          </div>
        ))}
      </dl>
      <p className="mt-5 text-sm text-muted">{en.credits.note}</p>
      <div className="mt-6">
        <SideButton onClick={() => dialog.current?.close()}>{en.credits.close}</SideButton>
      </div>
    </dialog>
  );
}
