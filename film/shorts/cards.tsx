import { createRoot } from 'react-dom/client';
import { BETS } from '../../src/data/company/bets.ts';
import { startCompany } from '../../src/game/company/company.ts';
import { offer } from '../../src/game/company/contracts.ts';
import { useAgency } from '../../src/state/agencyStore.ts';
import { agencyText } from '../../src/text/agency.ts';
import { JobsSheet } from '../../src/ui/agency/JobsSheet.tsx';
import { Paper } from '../../src/ui/flight/Paper.tsx';
import '../../src/ui/styles.css';
import '../../src/ui/crew/crew.css';
import '../../src/ui/flight/flight.css';

/** The game's own cards alone on an empty page: `card=job` or `card=paper`. */
const wish = new URLSearchParams(location.search);
const name = agencyText.start.suggestion;
const company = startCompany(name, 'normal', 3);
company.reports = [1, 2, 3].map((craft) => ({
  craft,
  day: craft * 30,
  outcome: 'success',
  fault: null,
  test: null,
  pay: 1,
}));
const bet = BETS.find(({ key }) => key === 'bet-goldfish');
if (bet) offer(company, bet, bet.client, bet.pay, bet.days, company.day + 35);
useAgency.setState({ company, title: null });

const root = document.querySelector('#root');
if (root) {
  if (wish.get('card') === 'paper') {
    const picture = new Image();
    picture.src = wish.get('photo') ?? '';
    await picture.decode();
    const photo = document.createElement('canvas');
    photo.width = 960;
    photo.height = 600;
    // The middle of the picture, as the game cuts it out for the paper.
    const high = (picture.width * 600) / 960;
    photo
      .getContext('2d')
      ?.drawImage(picture, 0, picture.height * 0.5 - high / 2, picture.width, high, 0, 0, 960, 600);
    createRoot(root).render(
      <Paper
        kind="lost"
        turn={0}
        name={name}
        mission="bet-goldfish"
        day={212}
        issue={1}
        photo={photo}
        by={agencyText.start.suggestion}
        onClose={() => undefined}
      />,
    );
  } else createRoot(root).render(<JobsSheet />);
}
