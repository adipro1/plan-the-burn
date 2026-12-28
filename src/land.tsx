import { type ReactNode, StrictMode, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { landText as text } from './text/land.ts';
import { SideButton } from './ui/MainButton.tsx';
import { GamePatch } from './ui/title/GamePatch.tsx';
import { Mishap } from './ui/title/Mishap.tsx';
import { AgencyApp } from './ui/agency/AgencyApp.tsx';
import './ui/styles.css';

const canDraw = (() => {
  const context = document.createElement('canvas').getContext('webgl2');
  context?.getExtension('WEBGL_lose_context')?.loseContext();
  return context !== null;
})();
/** Phones and small tablets: held in a hand, without a mouse. */
const small = window.matchMedia('(pointer: coarse) and (hover: none)').matches;

/** For whoever cannot play here. */
function Sorry({
  title,
  about,
  children,
}: {
  title: string;
  about?: string;
  children?: ReactNode;
}) {
  return (
    <main className="agency sorry">
      <div>
        <GamePatch />
        <h1 className="text-2xl">{title}</h1>
        {about && <p className="mt-2 mb-6 text-muted">{about}</p>}
        {children}
      </div>
    </main>
  );
}

function Page() {
  const [anyway, setAnyway] = useState(false);
  if (small && !anyway)
    return (
      <Sorry title={text.phone.title} about={text.phone.text}>
        <SideButton onClick={() => setAnyway(true)}>{text.phone.anyway}</SideButton>
      </Sorry>
    );
  if (!canDraw) return <Sorry title={text.noGraphics} />;
  return <AgencyApp />;
}

const root = document.getElementById('root');
if (!root) throw new Error('The page has no #root element.');
createRoot(root).render(
  <StrictMode>
    <Mishap>
      <Page />
    </Mishap>
  </StrictMode>,
);
