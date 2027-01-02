import { useState } from 'react';
import { LATE_COSTS, PAYS } from '../../data/company/europa.ts';
import type { WayOption, WayQuestion } from '../../game/company/europa/voyage.ts';
import { type AskedWay, europaRoomText } from '../../text/europa-room.ts';
import { firstName } from '../../text/astronauts.ts';
import { Face } from '../agency/Face.tsx';
import { million } from '../format.ts';
import { MainButton } from '../MainButton.tsx';
import { Sheet, useNumbers } from '../mars/pieces.tsx';
import { AskPicture } from './AskPictures.tsx';
import type { EuropaView } from './view.ts';

const text = europaRoomText.ask;

/** The ship calls. The picture says what the answers mean, the words only name them. */
export function Ask({
  view,
  question,
  cover,
  onAnswer,
}: {
  readonly view: EuropaView;
  readonly question: WayQuestion;
  readonly cover: (pixels: number) => void;
  readonly onAnswer: (key: string) => void;
}) {
  const { options, sign, crew } = question;
  const ask = question.ask as AskedWay;
  const [over, setOver] = useState<string | null>(null);
  useNumbers(
    options.map(({ key }) => key),
    onAnswer,
  );
  const { design } = view.europa;
  const words = text[ask];
  const says = words.says(design?.name ?? '');
  return (
    <Sheet label={says} className="mars-call eu-call" role="alertdialog" cover={cover}>
      <figure className="mars-call-picture">
        {design && <AskPicture ask={ask} chosen={over} sign={sign} design={design} />}
      </figure>
      <div className="mars-call-words">
        <header>
          <span className="mars-face">
            <Face portrait="toni" mood={ask === 'wing' || ask === 'cold' ? 'worried' : 'calm'} />
          </span>
          <div>
            <p className="text-sm font-semibold text-sky">{europaRoomText.who}</p>
            <h1 className="text-xl">{says}</h1>
          </div>
        </header>
        <p className="text-muted">{words.about}</p>
        {sign && words.signs[sign] && <p className="mars-sign">{words.signs[sign]}</p>}
        <ul>
          {options.map((option) => {
            const { key } = option;
            const [name, price] = text.choice(ask, key);
            return (
              <li key={key}>
                <button
                  type="button"
                  className="trouble-choice mars-choice"
                  onMouseEnter={() => setOver(key)}
                  onMouseLeave={() => setOver(null)}
                  onFocus={() => setOver(key)}
                  onBlur={() => setOver(null)}
                  onClick={() => onAnswer(key)}
                  data-silent
                >
                  <span className="title text-lg">{name}</span>
                  <Facts
                    option={option}
                    brings={
                      ask !== 'mars'
                        ? null
                        : key === 'near'
                          ? [text.photo, PAYS.rover]
                          : view.rover.sees
                            ? [text.star, PAYS.star]
                            : null
                    }
                  />
                  <span className="trouble-price">
                    {ask === 'wing' && key === 'walk' && view.walker
                      ? `${firstName(view.walker)}. ${price}`
                      : price}
                  </span>
                  {/* Only where something can be guessed does it help to know what they think. */}
                  {sign && key === crew && (
                    <span className="eu-crew-says">
                      <span className="mars-face">
                        <Face portrait="toni" mood="calm" />
                      </span>
                      {text.crew}
                    </span>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </Sheet>
  );
}

function Facts({
  option: { dives, worst, health },
  brings,
}: {
  option: WayOption;
  /** A photo, and the M that it brings. */
  brings: readonly [words: string, pays: number] | null;
}) {
  const most = worst ?? dives;
  return (
    <span className="mars-facts">
      {brings && <span data-good>{`${brings[0]}, +${million(brings[1])}`}</span>}
      <span data-good={most < 0.25 || undefined} data-low={most > 1.9 || undefined}>
        {europaRoomText.costs(dives, most)}
      </span>
      {health && (
        <span data-good={health[1] < 0.005 || undefined} data-low={health[1] > 0.1 || undefined}>
          {text.health(...health)}
        </span>
      )}
    </span>
  );
}

/** The good day. There is nothing to choose, only something to let go of. */
export function Go({
  view,
  cover,
  onGo,
}: {
  readonly view: EuropaView;
  readonly cover: (pixels: number) => void;
  readonly onGo: () => void;
}) {
  const { design } = view.europa;
  const [over, setOver] = useState(false);
  const late = view.day - view.start;
  const says = text.go.says(design?.name ?? '');
  return (
    <Sheet label={says} className="mars-call eu-call" role="alertdialog" cover={cover}>
      <figure className="mars-call-picture">
        {design && <AskPicture ask="go" chosen={over ? 'go' : null} sign={null} design={design} />}
      </figure>
      <div className="mars-call-words eu-go">
        <h1 className="text-2xl">{says}</h1>
        <p className="text-lg text-muted">{text.go.about}</p>
        <p className="mars-sign">{text.late(late, late * LATE_COSTS)}</p>
        <div
          onMouseEnter={() => setOver(true)}
          onMouseLeave={() => setOver(false)}
          className="eu-go-button"
        >
          <MainButton large onClick={onGo}>
            {text.choice('go', 'go')[0]}
          </MainButton>
        </div>
      </div>
    </Sheet>
  );
}
