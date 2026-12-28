import { BODIES } from '../../data/company/bodies.ts';
import { PARTS } from '../../data/company/parts.ts';
import {
  cannotBuy,
  order,
  priceOf,
  RESALE,
  sellPart,
  storeRoom,
  storeUsed,
} from '../../game/company/shop.ts';
import { doIt } from '../../state/agencyStore.ts';
import { agencyText, partText } from '../../text/agency.ts';
import { million } from '../format.ts';
import { LevelTag } from './Standing.tsx';
import { Heading, Row, Sheet, Small, useCompany } from './parts.tsx';

const text = agencyText.store;

export function StoreSheet() {
  const company = useCompany();
  const loose = company.stock.filter((item) => item.craft === null);
  const offered = [...Object.keys(BODIES), ...Object.keys(PARTS)].filter(
    (key) => cannotBuy(company, key) === null,
  );
  return (
    <Sheet icon="store" beside={<LevelTag kind="warehouse" />} title={agencyText.screens.store}>
      <p>{text.room(storeUsed(company), storeRoom(company))}</p>
      {loose.length === 0 && <p className="mt-1 text-muted">{text.empty}</p>}
      <ul className="mt-3">
        {loose.map((item) => (
          <Row key={item.id}>
            <div className="flex items-center justify-between gap-4">
              <span>{partText(item.part).name}</span>
              {item.delivered ? (
                <Small onClick={() => doIt(sellPart(item.id))}>
                  {text.sell(million(item.paid * RESALE))}
                </Small>
              ) : (
                <span className="text-muted">{text.arrives(item.arrives - company.day)}</span>
              )}
            </div>
          </Row>
        ))}
      </ul>
      <Heading>{text.buy}</Heading>
      <ul>
        {offered.map((key) => (
          <Row key={key}>
            <div className="flex items-start justify-between gap-4">
              <div>
                <p>{partText(key).name}</p>
                <p className="text-sm text-muted">{partText(key).text}</p>
              </div>
              <Small onClick={() => doIt(order(key, 'standard'))}>
                {`${text.order}, ${million(priceOf(key, 'standard', company))}`}
              </Small>
            </div>
          </Row>
        ))}
      </ul>
    </Sheet>
  );
}
