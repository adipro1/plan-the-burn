import type { ReactNode } from 'react';

/** The one main action on the screen. */
export function MainButton({
  onClick,
  children,
  disabled = false,
  large = false,
  submit = false,
}: {
  onClick?: () => void;
  children: ReactNode;
  disabled?: boolean;
  large?: boolean;
  /** Sends the form it is in. */
  submit?: boolean;
}) {
  return (
    <button
      type={submit ? 'submit' : 'button'}
      onClick={onClick}
      disabled={disabled}
      className={`rounded-sm bg-plan font-medium text-ground hover:brightness-110 active:brightness-95 disabled:bg-muted/30 disabled:text-text ${large ? 'min-h-14 px-10 text-xl' : 'min-h-11 px-6'}`}
    >
      {children}
    </button>
  );
}

export function SideButton({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="min-h-11 rounded-sm border border-muted/50 px-4 hover:border-text"
    >
      {children}
    </button>
  );
}
