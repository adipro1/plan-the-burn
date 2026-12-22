import type { ReactNode } from 'react';

/** The one main action on the screen. */
export function MainButton({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="min-h-11 rounded-sm bg-plan px-6 font-medium text-ground hover:brightness-110 active:brightness-95"
    >
      {children}
    </button>
  );
}
