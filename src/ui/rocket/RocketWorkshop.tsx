import { buildRocket } from '../../game/company/rocket/agency.ts';
import { hangarOf } from '../../game/company/rocket/hangar.ts';
import { SAMPLES } from '../../game/company/rocket/samples.ts';
import { doIt, open } from '../../state/agencyStore.ts';
import { Sheet, Small, useCompany } from '../agency/parts.tsx';

/** Stand-in, replaced on joining: two finished drawings to order from. */
export function RocketWorkshop() {
  const { draft, rocket } = hangarOf(useCompany());
  return (
    <Sheet icon="rocket" title="Rocket workshop">
      {rocket ? (
        <p>{rocket.name}</p>
      ) : (
        SAMPLES.slice(0, 2).map(({ key, plan }) => (
          <Small
            key={key}
            onClick={() =>
              doIt(
                buildRocket('Skylark', plan, key === 'edge-of-space' ? (draft?.job ?? null) : null),
              ) && open(null)
            }
          >
            {key}
          </Small>
        ))
      )}
    </Sheet>
  );
}
