import { useEffect, useState } from 'react';
import type { StageUse } from '../../game/company/rocket/again.ts';
import { designChance, taskOf } from '../../game/company/rocket/agency.ts';
import { escapeClosed } from '../../game/company/rocket/capsule.ts';
import type { RocketPlan } from '../../game/company/rocket/design.ts';
import { glanceAtRocket } from '../../game/company/rocket/workshop.ts';
import { tryEscapeOwn } from '../../state/ownFlight.ts';
import { useCompany } from '../agency/parts.tsx';
import CapsuleWorkshop from './CapsuleWorkshop.tsx';

/** The crew capsule for one job, with what the rocket below it can lift. */
export default function CapsulePlace({
  job,
  plan,
  use = 'new',
  onDone,
}: {
  job: string;
  plan: RocketPlan;
  use?: StageUse;
  onDone: () => void;
}) {
  const company = useCompany();
  // The rocket stays as it is while somebody works on the capsule.
  const [now] = useState(company);
  const [{ carries }] = useState(() => glanceAtRocket(now, plan, taskOf(now, job)));
  const [rocket, setRocket] = useState<number>();
  useEffect(() => {
    // It flies every kind of failure once, so it comes after the first picture.
    const timer = setTimeout(() => {
      const [low, high] = designChance(now, plan, job, use);
      setRocket((low + high) / 2);
    }, 300);
    return () => clearTimeout(timer);
  }, [now, plan, job, use]);
  return (
    <CapsuleWorkshop
      job={job}
      onDone={onDone}
      {...(carries > 0 && { carries })}
      {...(rocket !== undefined && rocket > 0 && { rocket })}
      {...(escapeClosed(company) === null && { onTry: () => void tryEscapeOwn(job) })}
    />
  );
}
