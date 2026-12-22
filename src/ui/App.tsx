import { en } from '../text/en.ts';
import { FlightView } from './FlightView.tsx';

const canDraw = (() => {
  const context = document.createElement('canvas').getContext('webgl2');
  context?.getExtension('WEBGL_lose_context')?.loseContext();
  return context !== null;
})();

export function App() {
  if (!canDraw) return <p className="p-6">{en.noGraphics}</p>;
  return <FlightView />;
}
