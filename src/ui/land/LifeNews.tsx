import type { LandStage } from '../../render/land/LandStage.ts';
import { useLand } from '../../state/landStore.ts';
import { baseText } from '../../text/base.ts';

/** The name of what has just come to the land, over its place. */
export function LifeNews({ stage }: { stage: LandStage }) {
  const news = useLand((s) => s.news);
  if (!news) return null;
  return (
    <div
      className="on-land pointer-events-none absolute inset-0 overflow-hidden"
      aria-live="polite"
    >
      <div
        ref={(element) => stage.tagNews(news, element)}
        className="absolute top-0 left-0"
        style={{ visibility: 'hidden' }}
      >
        <p className="land-news">{baseText.fresh(news)}</p>
      </div>
    </div>
  );
}
