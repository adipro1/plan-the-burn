import { StrictMode, useSyncExternalStore } from 'react';
import { createRoot } from 'react-dom/client';
import type { Damage, GuestKey, ModuleKey } from '../../data/company/orbital.ts';
import { corpsOf, newAstronaut } from '../../game/company/astronauts/crew.ts';
import { play, startCompany } from '../../game/company/company.ts';
import { type Change, act } from '../../game/company/engine.ts';
import {
  answerEvent,
  answerWalk,
  beginWalk,
  dockModule,
  moveIn,
  orbitalOf,
  supply,
} from '../../game/company/orbital/station.ts';
import {
  answerGuest,
  answerWish,
  guestArrives,
  signGuest,
} from '../../game/company/orbital/tourists.ts';
import type { Company } from '../../game/company/state.ts';
import type { labStage } from './labStage.ts';
import { OwnStation } from './OwnStation.tsx';

const TEAM = ['ines', 'callum', 'priya', 'emil', 'zofia', 'kenji', 'davi', 'odile'];

/**
 * The whole screen with a company that is made here. `see` is `calm`, `low`, `empty`, `module`,
 * `letters`, `walk`, `event:<key>`, `told:<key>:<0 or 1>`, `wish:<guest>`, `trouble:<guest>`,
 * `answer:<guest>:<0 or 1>`, `review:<guest>` or `out:<damage>:<answers with commas>`.
 */
export async function playable(
  stage: Awaited<ReturnType<typeof labStage>>,
  see: string,
  modules: readonly ModuleKey[],
) {
  let company = startCompany('Mission Horizon', 'normal', 3);
  const [what = '', which = '', say = ''] = see.split(':');
  company.money = 120;
  company.calendar = [];
  corpsOf(company).crew = TEAM.map((one) => ({
    ...newAstronaut(one, []),
    mood: 0.75,
    status: 'ready' as const,
  }));
  const orbital = orbitalOf(company);
  for (const key of modules) dockModule(company, key);
  if (what !== 'module') orbital.fresh = null;
  const guests = ['letters', 'wish', 'trouble', 'answer', 'review'].includes(what);
  if (what !== 'empty') moveIn(company, TEAM.slice(0, guests ? 2 : 3));
  for (let i = 0; i < 3; i++) supply(company);
  if (what === 'low') Object.assign(orbital, { food: 60, air: 100 });
  if (what === 'walk' || what === 'out') orbital.broken = [(which || 'wing') as Damage];
  if (what === 'event' || what === 'told')
    orbital.event = { key: which as never, day: company.day, who: ['ines', 'callum'] };
  const guest = which as GuestKey;
  const change = (one: Change): boolean => {
    const result = act(company, one);
    if (result.ok) company = result.company;
    else console.info(result.why);
    for (const told of listeners) told();
    return result.ok;
  };
  const listeners = new Set<() => void>();
  if (what === 'letters')
    orbital.letters = { day: company.day, guests: ['opera', 'gnomes', 'gambler'] as never };
  if (['wish', 'trouble', 'answer', 'review'].includes(what)) {
    orbital.letters = { day: company.day, guests: [guest] };
    change(signGuest(guest, ['kenji', 'odile']));
    if (what !== 'wish') {
      change(answerWish(true));
      const next = structuredClone(company);
      guestArrives(next);
      company = play(next, next.day + 3.5);
      if (what !== 'trouble') change(answerGuest(say === '0' ? 0 : 1));
      if (what === 'review') company = play(company, company.day + 5);
    }
  }
  if (what === 'told') change(answerEvent(say === '0' ? 0 : 1));
  if (what === 'out') {
    change(beginWalk(which as Damage, 'ines'));
    for (const one of say.split(',').filter(Boolean)) change(answerWalk(one));
  }
  const host = document.getElementById('root');
  if (!host) return;
  host.className = 'agency on-land';
  Object.assign(host.style, { position: 'fixed', inset: '0' });
  const Page = () => {
    const now = useSyncExternalStore(
      (listener) => {
        listeners.add(listener);
        return () => listeners.delete(listener);
      },
      () => company,
    );
    return (
      <OwnStation company={now} act={change} stage={stage} onClose={() => console.info('close')} />
    );
  };
  createRoot(host).render(
    <StrictMode>
      <Page />
    </StrictMode>,
  );
  Object.assign(window, {
    lab: {
      stage,
      change,
      get company(): Company {
        return company;
      },
      /** Days go by, as on the ground. */
      pass(days: number) {
        company = play(company, company.day + days);
        for (const told of listeners) told();
      },
      async ready() {
        for (let i = 0; i < 400 && !document.querySelector('.orbital[data-ready], .meet'); i++)
          await new Promise((done) => setTimeout(done, 200));
      },
      press(words: string) {
        [...document.querySelectorAll('button')]
          .find((one) => (one.ariaLabel ?? one.textContent ?? '').includes(words))
          ?.click();
      },
    },
  });
}
