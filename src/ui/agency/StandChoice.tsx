import type { Step } from '../../game/company/guide.ts';
import { chanceNow, firingChoice } from '../../game/company/rocket/firing.ts';
import { STAND } from '../../data/company/rockets.ts';
import { hangarOf } from '../../game/company/rocket/hangar.ts';
import { rollOutOwn, fireOwn } from '../../state/ownFlight.ts';
import { chapterTwoText } from '../../text/chapter-two.ts';
import { MainButton, SideButton } from '../MainButton.tsx';
import { percent, price } from '../format.ts';
import { useCompany } from './parts.tsx';

const text = chapterTwoText.fire;
const whole = (share: number) => percent(Math.round(share * 100) / 100);
const width = (share: number) => ({ width: `${String(share * 100)}%` });

/** Whether the finished rocket has a choice to make, or has made one. The first of all has not. */
export const standsBeforeChoice = (step: Step, company: ReturnType<typeof useCompany>): boolean =>
  (step.kind === 'fire' || step.kind === 'roll-out') &&
  (firingChoice(company) !== null || (hangarOf(company).rocket?.firings?.length ?? 0) > 0);

/** To the pad, or to the stand first: what each of them costs, and what the engines would tell. */
export function StandChoice() {
  const company = useCompany();
  const { rocket } = hangarOf(company);
  if (!rocket) return null;
  const choice = firingChoice(company);
  const now = chanceNow(rocket);
  const hard = choice?.how === 'hard';
  const Pad = choice?.advised ? SideButton : MainButton;
  const Fire = choice?.advised ? MainButton : SideButton;
  const pad = <Pad onClick={() => void rollOutOwn()}>{chapterTwoText.rollOut.button}</Pad>;
  const terms = choice && {
    costs: text.price(price(choice.offer.price), choice.offer.days),
    more: text.more(price(choice.offer.risk), STAND.mend.days),
  };
  return (
    <div className="stand-choice">
      <div className="stand-chance">
        <p>
          <span>{text.chance}</span>
          <b>{whole(now)}</b>
        </p>
        <div className="stand-bar" role="presentation">
          {choice && !hard && <i style={width(choice.after)} />}
          <div style={width(now)} />
        </div>
      </div>
      {!choice?.advised && pad}
      {choice && terms && !hard && (
        <div>
          <Fire onClick={() => void fireOwn(choice.how)}>{text.button}</Fire>
          <p className="stand-terms">
            <span>{terms.costs}</span>
            <b>{text.after(whole(choice.after))}</b>
          </p>
          <p className="stand-risk">{text.risk(terms.more)}</p>
        </div>
      )}
      {choice?.advised && pad}
      {choice && terms && hard && (
        <p className="stand-harder">
          <button type="button" onClick={() => void fireOwn('hard')}>
            {text.harder}
          </button>
          <span>{text.hardTerms(terms.costs, whole(choice.after))}</span>
          <span>{text.hardRisk(Math.round(STAND.breaks * 100), terms.more)}</span>
        </p>
      )}
    </div>
  );
}
