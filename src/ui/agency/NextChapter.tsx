import { chaptersOf } from '../../game/company/chapters.ts';
import { chapterOf } from '../../game/company/rocket/hangar.ts';
import { notYet } from '../../state/chapter.ts';
import { open } from '../../state/agencyStore.ts';
import { agencyText } from '../../text/agency.ts';
import { offerOf } from '../../text/offers.ts';
import { journeyText } from '../../text/journey.ts';
import { MainButton, SideButton } from '../MainButton.tsx';
import { useCompany } from './parts.tsx';
import { Face } from './Face.tsx';
import { ChapterCard } from './JourneyCards.tsx';

/** The chapter is over, and the next page can be turned whenever the player likes. */
export function NextChapter() {
  const next = chaptersOf(useCompany())[chapterOf(useCompany())];
  if (!next) return null;
  const text = offerOf(next.number);
  return (
    <section
      className="land-sheet next-chapter absolute top-[84px] left-4 w-[348px] p-4"
      aria-label={text.title}
    >
      <div className="flex items-center gap-3">
        <span className="size-14 shrink-0 overflow-hidden rounded-full bg-line">
          <Face portrait="toni" mood="happy" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-sky">{agencyText.toni}</p>
          <h1 className="text-lg">{text.title}</h1>
        </div>
      </div>
      <div className="next-chapter-card">
        <ChapterCard chapter={next.key} />
        <p>
          <small>{journeyText.chapterOf(next.number)}</small>
          <b className="title">{journeyText.names[next.key]}</b>
        </p>
      </div>
      <p className="mt-1 text-muted">{text.about}</p>
      <div className="mt-4 flex flex-wrap gap-3">
        <MainButton onClick={() => open('chapter')}>{text.begin}</MainButton>
        <SideButton onClick={notYet}>{text.later}</SideButton>
      </div>
    </section>
  );
}
