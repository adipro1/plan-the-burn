import type { Notice } from '../../game/company/state.ts';
import { astronautText, firstName } from '../../text/astronauts.ts';
import { chapterThreeText } from '../../text/chapter-three.ts';
import { later } from '../../text/later.ts';

/** The words of chapter 3 for everything that is said outside its own screens. Loaded with it. */

function noticeOf({ kind, values }: Pick<Notice, 'kind' | 'values'>) {
  const said = astronautText.notices[kind];
  if (said === undefined) return null;
  const names = [values['person'], values['other']]
    .filter((one) => one !== undefined)
    .map((one) => firstName(String(one)));
  return { title: names.length > 0 ? `${names.join(' and ')} ${said}` : said, text: '' };
}

later.notice = noticeOf;
later.refusals = { ...astronautText.refusals, ...chapterThreeText.refusals };
