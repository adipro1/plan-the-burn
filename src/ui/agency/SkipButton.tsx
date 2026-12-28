import { SKIPS } from '../../data/company/skips.ts';
import { adWorth, skipsOf, waitLeft } from '../../game/company/skips.ts';
import type { Company } from '../../game/company/state.ts';
import { skipAhead, useAgency } from '../../state/agencyStore.ts';
import { skipText as text } from '../../text/skips.ts';
import { useCompany } from './parts.tsx';

/** Days that a skip would save now, or 0 if that is not worth one. */
export function skippable(company: Company): number {
  const days = Math.min(waitLeft(company) ?? 0, SKIPS.days);
  return days > SKIPS.tooShort ? days : 0;
}

/** Lets time rush to the end of the wait. The marks show how often that still goes. */
export function SkipButton() {
  const company = useCompany();
  const left = skipsOf(company);
  const running = useAgency((s) => s.skipTo !== null);
  const days = skippable(company);
  if (!running && (left > 0 ? days === 0 : !adWorth(company))) return null;
  const name = running ? text.running : left > 0 ? text.skip(days) : text.more(SKIPS.perAd);
  const about = left > 0 || running ? text.about : text.moreAbout(SKIPS.adSeconds);
  return (
    <button
      type="button"
      className="side-button skip-button"
      aria-label={left > 0 ? `${name}, ${text.left(left)}` : name}
      title={about}
      data-running={running || undefined}
      onClick={skipAhead}
    >
      <svg viewBox="0 0 20 20" className="size-5 fill-current" aria-hidden="true">
        {left > 0 || running ? (
          <path d="M2 4.500l7 5.500-7 5.500zM9 4.500l7 5.500-7 5.500zM16 4.500h2.400v11H16z" />
        ) : (
          <path d="M3 3.500h14a1.500 1.500 0 011.500 1.500v10a1.500 1.500 0 01-1.500 1.500H3A1.500 1.500 0 011.500 15V5A1.500 1.500 0 013 3.500zm5 3.300v6.400l5.500-3.200z" />
        )}
      </svg>
      {name}
      {(left > 0 || running) && (
        <span className="skip-marks" aria-hidden="true">
          {Array.from({ length: SKIPS.most }, (_, at) => (
            <i key={at} data-on={at < left || undefined} />
          ))}
        </span>
      )}
    </button>
  );
}
