import type { GuestKey, ModuleKey } from '../../data/company/orbital.ts';
import type { Notice } from '../../game/company/state.ts';
import { firstName } from '../../text/astronauts.ts';
import { later } from '../../text/later.ts';
import { homeLetters } from '../../text/homeLetters.ts';
import { orbitalText as text } from '../../text/orbital.ts';

// First, because it sets the words of its own and mine are added to them.
import '../astronauts/words.ts';

/** The words of the own station for everything that is said outside its own screen. */
export function orbitalNotice({
  kind,
  values,
}: Pick<Notice, 'kind' | 'values'>): { title: string; text: string } | null {
  const { notices } = text;
  const guest = text.guests.people[values['guest'] as GuestKey]?.name ?? '';
  switch (kind) {
    case 'moon-letter': {
      const [title = '', words = ''] = homeLetters[String(values['person'])] ?? [];
      return { title, text: words };
    }
    case 'orbital-module':
      return { title: notices.module(text.modules[values['module'] as ModuleKey].name), text: '' };
    case 'orbital-low':
      return {
        title: notices.low,
        text: text.low(Number(values['days']), values['what'] === 'food' ? 'food' : 'air'),
      };
    case 'orbital-empty':
      return { title: notices.empty, text: '' };
    case 'orbital-event':
      return { title: notices.event(firstName(String(values['person']))), text: '' };
    case 'orbital-letters':
      return { title: notices.letters, text: '' };
    case 'orbital-guest':
      return { title: notices.guest(guest), text: '' };
    case 'orbital-guest-up':
      return { title: text.guests.here(guest), text: '' };
    case 'orbital-review':
      return { title: notices.review(guest), text: text.guests.stars(Number(values['stars'])) };
    case 'orbital-walk':
      return { title: text.broken[values['damage'] as keyof typeof text.broken], text: '' };
    default:
      return null;
  }
}

const before = later.notice;
later.notice = (notice) => orbitalNotice(notice) ?? before?.(notice) ?? null;
later.refusals = { ...later.refusals, ...text.refusals };
