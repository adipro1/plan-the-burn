import { fixedCosts, forecast, monthlyIncome, rescueOptions } from '../../game/company/money.ts';
import type { MoneyKind } from '../../game/company/state.ts';
import { agencyText, missionText } from '../../text/agency.ts';
import { million } from '../format.ts';
import { RescueList } from './RescueList.tsx';
import { Facts, Heading, Row, Sheet, useCompany } from './parts.tsx';

const text = agencyText.money;
const DAYS = 90;

export function MoneySheet() {
  const company = useCompany();
  const months = forecast(company).filter((_, i) => i === 0 || i === 2 || i === 5);
  const sums = new Map<MoneyKind, number>();
  for (const { day, kind, amount } of company.bookings)
    if (day >= company.day - DAYS) sums.set(kind, (sums.get(kind) ?? 0) + amount);
  const lines = [...sums].toSorted(([, x], [, y]) => y - x);
  return (
    <Sheet icon="money" title={agencyText.screens.money}>
      <Facts
        list={[
          [
            text.now,
            <span key="now" className="text-2xl">
              {million(company.money)}
            </span>,
          ],
          [text.income, million(monthlyIncome(company))],
          [text.fixed, million(-fixedCosts(company))],
        ]}
      />
      {!company.rescue && rescueOptions(company).length > 0 && (
        <>
          <p className="mt-6 mb-3">{text.help}</p>
          <RescueList />
        </>
      )}
      <Heading>{text.forecast}</Heading>
      <Facts
        list={months.map(({ day, money }) => [
          text.after(Math.max(1, Math.round((day - company.day) / 30))),
          <span key={day} className={money < 0 ? 'text-danger' : ''}>
            {million(money)}
          </span>,
        ])}
      />
      {lines.length > 0 && (
        <>
          <Heading>{text.last}</Heading>
          <Facts list={lines.map(([kind, sum]) => [text.kinds[kind] ?? kind, million(sum)])} />
        </>
      )}
      <Heading>{text.satellites}</Heading>
      {company.satellites.length === 0 && <p className="text-muted">{text.noSatellites}</p>}
      <ul>
        {company.satellites.map((one) => (
          <Row key={one.id}>
            <p className="flex justify-between gap-4">
              <span>{missionText(one.mission).name}</span>
              <span>{agencyText.bar.month(million(one.income))}</span>
            </p>
          </Row>
        ))}
      </ul>
    </Sheet>
  );
}
