import { fixedCosts, monthlyIncome, rescueOptions } from '../../game/company/money.ts';
import type { MoneyKind } from '../../game/company/state.ts';
import { agencyText, missionText } from '../../text/agency.ts';
import { shortText } from '../../text/money.ts';
import { moneyText as words } from '../../text/screens.ts';
import { taxDay, taxDue } from '../../game/company/tax.ts';
import { playText } from '../../text/play.ts';
import { million, monthDay, pay } from '../format.ts';
import { MoneyCurve } from './MoneyCurve.tsx';
import { Patch } from './Patch.tsx';
import { RescueList } from './RescueList.tsx';
import { Heading, Sheet, useCompany } from './parts.tsx';

const text = agencyText.money;
const DAYS = 90;

export function MoneySheet() {
  const company = useCompany();
  const [income, costs] = [monthlyIncome(company), fixedCosts(company)];
  const sums = new Map<MoneyKind, number>();
  for (const { day, kind, amount } of company.bookings)
    if (day >= company.day - DAYS) sums.set(kind, (sums.get(kind) ?? 0) + amount);
  const lines = [...sums].filter(([, sum]) => sum !== 0).toSorted(([, x], [, y]) => y - x);
  const visit = taxDay(company);
  const month: Line[] = [
    { name: words.comes, amount: income },
    { name: words.goes, amount: -costs },
  ];
  return (
    <Sheet icon="money" title={agencyText.screens.money}>
      <p className="flex items-baseline justify-between">
        <span className="text-muted">{text.now}</span>
        <strong className="title text-3xl">{million(company.money)}</strong>
      </p>
      {company.aunt ? (
        <p className="text-muted">{shortText.aunt.owed(million(company.aunt))}</p>
      ) : null}
      {visit !== null && (
        <p className="mt-1 text-muted">
          {taxDue(company) > 0
            ? playText.tax.soon(monthDay(visit), million(taxDue(company)))
            : playText.tax.poor(monthDay(visit))}
        </p>
      )}
      {!company.rescue && rescueOptions(company).length > 0 && (
        <>
          <p className="mt-4 mb-3">{text.help}</p>
          <RescueList />
        </>
      )}
      <Heading>{words.curve}</Heading>
      <MoneyCurve company={company} />
      <Heading>{words.month}</Heading>
      <Flow lines={month} />
      <Heading>{words.last}</Heading>
      {lines.length === 0 ? (
        <p className="text-muted">{words.quiet}</p>
      ) : (
        <Flow lines={lines.map(([kind, amount]) => ({ name: text.kinds[kind] ?? kind, amount }))} />
      )}
      <Heading>{text.satellites}</Heading>
      {company.satellites.length === 0 && <p className="text-muted">{text.noSatellites}</p>}
      <ul className="grid gap-2">
        {company.satellites.map((one) => (
          <li key={one.id} className="flex items-center gap-3">
            <Patch mission={one.mission} size={34} />
            <span className="flex-1">{missionText(one.mission).name}</span>
            <span className="font-semibold">{agencyText.bar.month(pay(one.income))}</span>
          </li>
        ))}
      </ul>
    </Sheet>
  );
}

interface Line {
  readonly name: string;
  /** M. Costs are negative. */
  readonly amount: number;
}

/** What comes in and what goes out, all bars in the same measure. */
function Flow({ lines }: { lines: readonly Line[] }) {
  const most = Math.max(...lines.map(({ amount }) => Math.abs(amount)), 0.01);
  return (
    <ul className="flow">
      {lines.map(({ name, amount }) => (
        <li key={name} data-in={amount > 0 || undefined}>
          <span>{name}</span>
          <span className="flow-bar" aria-hidden="true">
            <span style={{ width: `${String((Math.abs(amount) / most) * 100)}%` }} />
          </span>
          <b>{pay(amount)}</b>
        </li>
      ))}
    </ul>
  );
}
