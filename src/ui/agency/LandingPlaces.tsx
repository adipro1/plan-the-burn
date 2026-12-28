import { LANDING_PLACES } from '../../data/company/comeback.ts';
import { nextStep } from '../../game/company/guide.ts';
import { buyPlace, canComeBack } from '../../game/company/rocket/again.ts';
import { hangarOf } from '../../game/company/rocket/hangar.ts';
import type { ReturnPlace } from '../../sim/boosterReturn.ts';
import { doIt, open } from '../../state/agencyStore.ts';
import { agencyText } from '../../text/agency.ts';
import { chapterThreeText } from '../../text/chapter-three.ts';
import { MainButton } from '../MainButton.tsx';
import { million } from '../format.ts';
import { Heading, Small, useCompany } from './parts.tsx';

const text = chapterThreeText.places;
const PLACES: readonly ReturnPlace[] = ['ship', 'field'];

/** Where first stages can land. None of them needs a plot, so they are offered on their own. */
export function LandingPlaces() {
  const company = useCompany();
  if (!canComeBack(company)) return null;
  const { places = {} } = hangarOf(company);
  const first = nextStep(company).kind === 'place';
  return (
    <section className="mb-5">
      <Heading>{text.heading}</Heading>
      <ul className="building-cards">
        {PLACES.map((key) => {
          const { name, text: about } = text[key];
          const { price, days } = LANDING_PLACES[key];
          const ready = places[key];
          const left = Math.ceil((ready ?? 0) - company.day);
          const buy = () => void (doIt(buyPlace(key)) && open(null));
          // The ship keeps more of the payload, so it is the one to begin with, if there is enough.
          const best =
            first && key === (company.money >= LANDING_PLACES.ship.price ? 'ship' : 'field');
          return (
            <li key={key} className="card building-card" data-best={best || undefined}>
              {key === 'ship' ? <ShipPicture /> : <FieldPicture />}
              <div className="building-card-text">
                <p className="text-lg leading-tight font-bold">{name}</p>
                <p className="mt-1 leading-snug">{about}</p>
                {ready === undefined ? (
                  <>
                    <p className="mt-1 mb-3 text-muted">
                      {agencyText.build.cost(million(price), days)}
                    </p>
                    <div className="mt-auto">
                      {best ? (
                        <MainButton onClick={buy}>{text.buy}</MainButton>
                      ) : (
                        <Small onClick={buy}>{text.buy}</Small>
                      )}
                    </div>
                  </>
                ) : (
                  <p className={`mt-2 font-semibold ${left > 0 ? 'text-muted' : 'text-go'}`}>
                    {left > 0 ? text.until(left) : text.ready}
                  </p>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** A stage that comes down on its legs, 34 wide, its feet at (0, 0). */
const Stage = () => (
  <g>
    <path
      d="M-6 0l-22 26M6 0l22 26"
      stroke="#2a2f3a"
      strokeWidth="6"
      transform="translate(0 -26)"
    />
    <path d="M-34 0h14M20 0h14" stroke="#2a2f3a" strokeWidth="6" />
    <path d="M-11-22h22v-104h-22z" fill="#e9eef5" />
    <path d="M3-22h8v-104h-8z" fill="#b9c4d3" />
    <path d="M-11-22h22v-34h-22z" fill="#3b3f49" opacity=".75" />
    <path d="M-11-88h22v9h-22z" fill="#d8432f" />
    <path d="M-20-122h9v7h-9zM11-122h9v7h-9z" fill="#2a2f3a" />
  </g>
);

const ShipPicture = () => (
  <svg
    viewBox="0 0 480 300"
    className="building-picture"
    preserveAspectRatio="xMidYMid slice"
    aria-hidden="true"
  >
    <path d="M0 0h480v300H0z" fill="#8fc6e8" />
    <circle cx="392" cy="70" r="26" fill="#ffe2a0" />
    <path d="M40 84c10-20 40-20 48-4 22-6 34 14 22 24H36c-14 0-12-18 4-20z" fill="#e4f2fb" />
    <path d="M0 168h480v132H0z" fill="#1f6a99" />
    <path d="M0 168h480v10H0z" fill="#4c97c2" />
    <path d="M84 196h312l-24 46H108z" fill="#26324a" />
    <path d="M76 182h328v16H76z" fill="#4a5568" />
    <path d="M150 182h180v5H150z" fill="#ffb71b" />
    <path d="M92 182v-34h34v34zM352 182v-26h34v26z" fill="#e9eef5" />
    <path d="M98 156h22v8H98z" fill="#24508c" />
    <path d="M366 156v-30M372 134h-12" stroke="#e9eef5" strokeWidth="4" />
    <g transform="translate(238 183)">
      <Stage />
    </g>
    <path
      d="M20 252c30-10 40 8 70 0s44 8 74 0 44 8 74 0 44 8 74 0 44 8 74 0 40 6 74-2"
      fill="none"
      stroke="#7db9da"
      strokeWidth="5"
      strokeLinecap="round"
    />
  </svg>
);

const FieldPicture = () => (
  <svg
    viewBox="0 0 480 300"
    className="building-picture"
    preserveAspectRatio="xMidYMid slice"
    aria-hidden="true"
  >
    <path d="M0 0h480v300H0z" fill="#a9d7ef" />
    <path d="M300 60c10-20 40-20 48-4 22-6 34 14 22 24h-74c-14 0-12-18 4-20z" fill="#eef8fe" />
    <path d="M0 132h480v50H0z" fill="#2c7dad" />
    <path d="M0 164c90-22 190-26 300-20s130 12 180 22v134H0z" fill="#6f9a45" />
    <path d="M0 214c120-20 320-22 480 4v82H0z" fill="#5f8a3a" />
    <ellipse cx="240" cy="222" rx="168" ry="46" fill="#8b8f96" />
    <ellipse cx="240" cy="216" rx="162" ry="43" fill="#c3c8cf" />
    <ellipse cx="240" cy="216" rx="142" ry="37" fill="none" stroke="#fff" strokeWidth="5" />
    <ellipse cx="240" cy="216" rx="56" ry="14.500" fill="none" stroke="#ffb71b" strokeWidth="6" />
    <g transform="translate(240 218) scale(1.150)">
      <Stage />
    </g>
    <path d="M52 236h54v-26H52z" fill="#b8bec7" />
    <path d="M48 204h62v8H48z" fill="#8b8f96" />
    <path d="M400 246v-62" stroke="#e9eef5" strokeWidth="4" />
    <path d="M400 184l38 6-4 14-34 0z" fill="#ff8a3d" />
  </svg>
);
