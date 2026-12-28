import { doIt, open } from '../../state/agencyStore.ts';
import { useCompany } from '../agency/parts.tsx';
import { Astronauts } from './Astronauts.tsx';

/** The astronauts, as a screen of the agency that fills the whole window. */
export default function AstronautsScreen() {
  return <Astronauts company={useCompany()} act={doIt} onClose={() => open(null)} />;
}
