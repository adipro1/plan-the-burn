import { notYet } from '../../state/chapter.ts';
import { open } from '../../state/agencyStore.ts';
import { agencyText } from '../../text/agency.ts';
import { chapterTwoText } from '../../text/chapter-two.ts';
import { journeyText } from '../../text/journey.ts';
import { MainButton, SideButton } from '../MainButton.tsx';
import { Face } from './Face.tsx';
import { JourneyCloth, JourneyPatch } from './JourneyPictures.tsx';

const text = chapterTwoText.offer;

/** Chapter 1 is over, and the next page can be turned whenever the player likes. */
export function NextChapter() {
  return (
    <section
      className="land-sheet next-chapter absolute top-[84px] left-4 w-[348px] p-4"
      aria-label={text.title}
    >
      <JourneyCloth />
      <div className="flex items-center gap-3">
        <span className="size-14 shrink-0 overflow-hidden rounded-full bg-line">
          <Face portrait="toni" mood="happy" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-sky">{agencyText.toni}</p>
          <h1 className="text-lg">{text.title}</h1>
        </div>
      </div>
      <div className="mt-3 flex items-center gap-4">
        <JourneyPatch name="rocket" size={92} className="shrink-0" />
        <div>
          <p className="text-sm font-semibold text-muted">{journeyText.chapter(2)}</p>
          <p className="title text-lg leading-tight">{journeyText.names.rocket}</p>
          <p className="mt-1 text-sm text-muted">{text.about}</p>
        </div>
      </div>
      <div className="mt-4 flex flex-wrap gap-3">
        <MainButton onClick={() => open('chapter')}>{text.begin}</MainButton>
        <SideButton onClick={notYet}>{text.later}</SideButton>
      </div>
    </section>
  );
}
