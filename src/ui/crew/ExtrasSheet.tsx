import type { ReactNode } from 'react';
import { EXTRAS_FOR_SALE } from '../../data/company/extras.ts';
import type { ExtraKey } from '../../data/company/extras.ts';
import { buyExtra, extrasOnOffer, owns } from '../../game/company/extras.ts';
import { doIt } from '../../state/agencyStore.ts';
import { agencyText } from '../../text/agency.ts';
import { extrasText as text } from '../../text/jobs.ts';
import { million } from '../format.ts';
import { play } from '../agency/effects.ts';
import { Onward, Sheet, Small, useCompany } from '../agency/parts.tsx';

/** Things that nobody needs and everybody wants. */
export function ExtrasSheet() {
  const company = useCompany();
  const all = extrasOnOffer(company);
  const list = all.toSorted((a, b) => Number(owns(company, a)) - Number(owns(company, b)));
  return (
    <Sheet icon="extras" title={agencyText.screens.extras}>
      <Onward to="wall" />
      <p className="my-4">{text.text}</p>
      <ul>
        {list.map((key) => {
          const { name, text: about } = text.items[key] ?? { name: key, text: '' };
          const { price } = EXTRAS_FOR_SALE[key];
          const yours = owns(company, key);
          return (
            <li key={key} className="card extra mb-2" data-yours={yours || undefined}>
              <svg viewBox="0 0 64 64" aria-hidden="true">
                {DRAWINGS[key]}
              </svg>
              <div className="min-w-0 flex-1">
                <p className="text-lg leading-tight font-bold">{name}</p>
                <p className="mt-1 text-sm">{about}</p>
                <div className="mt-2">
                  {yours ? (
                    <p className="font-semibold text-go">{text.yours}</p>
                  ) : (
                    <Small
                      disabled={company.money < price}
                      onClick={() => {
                        if (doIt(buyExtra(key))) play('confirm');
                      }}
                    >
                      {text.buy(million(price))}
                    </Small>
                  )}
                </div>
              </div>
            </li>
          );
        })}
      </ul>
      {all.length < Object.keys(EXTRAS_FOR_SALE).length && (
        <p className="mt-4 text-muted">{text.later}</p>
      )}
    </Sheet>
  );
}

const PALE = '#dfe8f2';
const DARK = '#3a5578';
const GOLD = '#ffb71b';
const RED = '#ff6251';
const line = { fill: 'none', strokeLinecap: 'round', strokeLinejoin: 'round' } as const;

const DRAWINGS: Readonly<Record<ExtraKey, ReactNode>> = {
  coffee: (
    <>
      <path d="M6 20h52l-4-10H10z" fill={RED} />
      <path d="M18 10h9l-1 10H16zM37 10h9l2 10H38z" fill={PALE} />
      <path d="M12 20h40v26H12z" fill="#8a5426" />
      <path d="M12 32h40v4H12z" fill="#5e3614" />
      <circle cx="21" cy="50" r="7" fill={DARK} />
      <circle cx="43" cy="50" r="7" fill={DARK} />
      <path d="M26 23h11v6c0 4-11 4-11 0z" fill={PALE} />
      <path d="M37 25h3v3h-3" stroke={PALE} strokeWidth="2" {...line} />
    </>
  ),
  scrapyard: (
    <>
      <path d="M6 50l10-16 10 6 8-14 12 12 6-4 8 16z" fill={DARK} />
      <circle cx="22" cy="46" r="8" fill="#1a2c47" stroke={PALE} strokeWidth="4" />
      <path d="M36 40h14v12H36z" fill="#d98246" />
      <path d="M44 6v12M38 18h12l3 7a9 9 0 01-18 0z" fill={GOLD} stroke={GOLD} strokeWidth="3" />
    </>
  ),
  lookout: (
    <>
      <path d="M32 4L6 24h52z" fill={GOLD} />
      <path d="M32 4L22 24h20z" fill={PALE} />
      <path d="M31 24h3v32h-3z" fill={DARK} />
      <path
        d="M10 40h14l3 16M10 40l-3-13M12 42l-3 14M24 42l-1 14"
        stroke={PALE}
        strokeWidth="3.500"
        {...line}
      />
      <path d="M42 40h14l3-13M42 42l-2 14M56 42l1 14" stroke={PALE} strokeWidth="3.500" {...line} />
    </>
  ),
  tent: (
    <>
      <path d="M6 54V28L32 8l26 20v26z" fill={PALE} />
      <path d="M32 8l26 20v26H40z" fill="#b8c7d8" />
      <path d="M24 54V36c0-9 16-9 16 0v18z" fill="#5cc0ff" />
      <path d="M32 30v24" stroke={PALE} strokeWidth="2.500" />
      <path d="M12 58h9M44 58h9" stroke={GOLD} strokeWidth="4" {...line} />
    </>
  ),
  telescope: (
    <>
      <path d="M10 34L46 12l7 11-37 21z" fill={PALE} />
      <path d="M46 12l5-3 8 14-6 3z" fill={GOLD} />
      <path d="M8 36l5-3 5 9-5 3z" fill={DARK} />
      <path d="M31 36l-11 22M31 36l12 22M31 36v20" stroke={DARK} strokeWidth="4" {...line} />
    </>
  ),
  simulator: (
    <>
      <path d="M4 16c0-4 3-6 6-6h44c4 0 6 3 6 7v29H4z" fill={GOLD} />
      <path d="M9 17h12v12H9zM25 17h12v12H25zM41 17h14v12H41z" fill="#12305a" />
      <path
        d="M44 26l4-6 4 6M11 24h8M28 26c2-6 5-6 7 0"
        stroke="#43d692"
        strokeWidth="2"
        {...line}
      />
      <path d="M4 34h56v4H4z" fill="#b57c00" />
      <circle cx="17" cy="47" r="7" fill="#1a2c47" stroke={PALE} strokeWidth="3" />
      <circle cx="46" cy="47" r="7" fill="#1a2c47" stroke={PALE} strokeWidth="3" />
    </>
  ),
  lawyer: (
    <>
      <path d="M8 24h48v30H8z" fill="#8a5426" />
      <path d="M8 24h48v12L32 42 8 36z" fill="#a86a34" />
      <path d="M24 24v-7c0-3 16-3 16 0v7" stroke={PALE} strokeWidth="4" {...line} />
      <path d="M28 36h8v8h-8z" fill={GOLD} />
      <path d="M44 14l12-8M50 4l8 8" stroke={PALE} strokeWidth="4" {...line} />
    </>
  ),
  seat: (
    <>
      <path d="M6 18h52v9a5 5 0 000 10v9H6v-9a5 5 0 000-10z" fill={GOLD} />
      <path d="M43 20v24" stroke="#8a5a00" strokeWidth="2.500" strokeDasharray="3 4" />
      <path d="M24 22c5 4 6 10 5 15H19c-1-5 0-11 5-15zM19 34l-4 6h5zM29 34l4 6h-5z" fill="#fff" />
      <circle cx="24" cy="31" r="2.500" fill={DARK} />
    </>
  ),
  statue: (
    <>
      <path d="M16 46h32v12H16z" fill={PALE} />
      <path d="M20 50h24v4H20z" fill={DARK} />
      <path d="M20 46c0-12 5-16 12-16s12 4 12 16z" fill="#c8843a" />
      <circle cx="32" cy="20" r="10" fill="#e0a04e" />
      <path d="M22 18c0-12 20-12 20 0-4-4-16-4-20 0z" fill="#9c5f22" />
      <path d="M43 36l8-16" stroke="#c8843a" strokeWidth="6" {...line} />
      <path d="M28 24q4 3 8 0" stroke="#7a4517" strokeWidth="2" {...line} />
    </>
  ),
};
