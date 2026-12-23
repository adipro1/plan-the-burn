import { StrictMode, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { landText as text } from './text/land.ts';
import { SideButton } from './ui/MainButton.tsx';
import { AgencyApp } from './ui/agency/AgencyApp.tsx';
import './ui/styles.css';

const canDraw = (() => {
  const context = document.createElement('canvas').getContext('webgl2');
  context?.getExtension('WEBGL_lose_context')?.loseContext();
  return context !== null;
})();
/** Phones and small tablets: held in a hand, without a mouse. */
const small = window.matchMedia('(pointer: coarse) and (hover: none)').matches;

function Page() {
  const [anyway, setAnyway] = useState(false);
  if (small && !anyway)
    return (
      <main className="grid h-dvh place-items-center p-8">
        <div className="max-w-sm">
          <h1 className="text-2xl font-medium">{text.phone.title}</h1>
          <p className="mt-2 mb-6 text-muted">{text.phone.text}</p>
          <SideButton onClick={() => setAnyway(true)}>{text.phone.anyway}</SideButton>
        </div>
      </main>
    );
  if (!canDraw) return <p className="p-6">{text.noGraphics}</p>;
  return <AgencyApp />;
}

const root = document.getElementById('root');
if (!root) throw new Error('The page has no #root element.');
createRoot(root).render(
  <StrictMode>
    <Page />
  </StrictMode>,
);
