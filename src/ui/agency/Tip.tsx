import { useEffect, useState } from 'react';
import { isNew, type Tip as Key } from '../../game/company/tips.ts';
import { learnTip, useAgency } from '../../state/agencyStore.ts';
import { tipText } from '../../text/tips.ts';
import { Face } from './Face.tsx';
import './tip.css';

/** Long enough to have read it, ms. Whoever is gone sooner meets it again. */
const READ = 2500;

/** Notes what the player has seen for long enough. */
export function useLearned(tip: Key | null): void {
  useEffect(() => {
    if (tip === null) return undefined;
    const timer = setTimeout(() => learnTip(tip), READ);
    return () => clearTimeout(timer);
  }, [tip]);
}

/** What there is to say about something the first time it is there. It stays until it is left. */
export function useTip(tip: Key): readonly [string | null, () => void] {
  const [fresh, setFresh] = useState(() => {
    const { company } = useAgency.getState();
    return company !== null && isNew(company, tip);
  });
  const text = fresh ? (tipText.tips[tip] ?? null) : null;
  useLearned(text === null ? null : tip);
  const close = () => {
    learnTip(tip);
    setFresh(false);
  };
  return [text, close];
}

/** Toni explains something once. In a room that fills the window it floats above. */
export function Tip({ about, floats = false }: { about: Key; floats?: boolean }) {
  const [text, close] = useTip(about);
  if (text === null) return null;
  return (
    <aside className="tip" data-floats={floats ? '' : undefined}>
      {/* In such a room Toni stands below already, and there is only one of him. */}
      {!floats && (
        <span className="tip-face">
          <Face portrait="toni" mood="happy" />
        </span>
      )}
      <p>{text}</p>
      <button type="button" onClick={close}>
        {tipText.done}
      </button>
    </aside>
  );
}

/** The same on Toni's own card, where nobody has to close it. */
export function TipLine({ about }: { about: Key }) {
  const [text] = useTip(about);
  return text && <p className="mt-2 text-muted">{text}</p>;
}
