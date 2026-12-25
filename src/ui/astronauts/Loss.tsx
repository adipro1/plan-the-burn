import { findCause, griefOf, quietUntil } from '../../game/company/astronauts/crew.ts';
import { doIt, open } from '../../state/agencyStore.ts';
import { useCompany } from '../agency/parts.tsx';
import { LostCard } from './SecretCard.tsx';

/** After a flight that somebody did not come back from. Closing it is where the search begins. */
export default function Loss() {
  const company = useCompany();
  const lost = company.astronauts?.lost.at(-1);
  if (!lost) return null;
  return (
    <LostCard
      lost={lost}
      from={griefOf(company)?.person ?? null}
      until={quietUntil(company) ?? company.day}
      onClose={() => {
        doIt(findCause());
        open(null);
      }}
    />
  );
}
