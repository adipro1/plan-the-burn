import type { Change } from '../../game/company/engine.ts';
import type { Company } from '../../game/company/state.ts';
import { CrewChoice, OtherLetters } from './CrewChoice.tsx';
import { ExamRoom } from './ExamRoom.tsx';
import { Interview } from './Interview.tsx';
import { LettersTable } from './LettersTable.tsx';
import { SecretCard } from './SecretCard.tsx';
import { TrainingRooms } from './TrainingRooms.tsx';
import './astronauts.css';

/** What every scene here needs. `act` is `doIt` of the agency: true when it was possible. */
export interface SceneProps {
  readonly company: Company;
  readonly act: (change: Change) => boolean;
}

/**
 * Everything about the astronauts on one screen. The saved state says which scene it is, so a
 * reload comes back to the same place.
 */
export function Astronauts({
  company,
  act,
  onClose,
}: SceneProps & { readonly onClose: () => void }) {
  const corps = company.astronauts;
  if (!corps) return null;
  const { choice, exam, tells } = corps;
  const scene = { company, act };
  if (exam) return <ExamRoom {...scene} exam={exam} />;
  if (choice?.step === 'letters') return <LettersTable {...scene} choice={choice} />;
  if (choice?.step === 'talks') return <Interview {...scene} choice={choice} />;
  if (choice?.step === 'choice') return <CrewChoice {...scene} choice={choice} />;
  if (choice?.step === 'others') return <OtherLetters {...scene} />;
  return (
    <>
      <TrainingRooms {...scene} corps={corps} onClose={onClose} />
      {tells !== null && <SecretCard act={act} person={tells} />}
    </>
  );
}
