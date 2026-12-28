import { Component, type ReactNode } from 'react';
import { showTitle } from '../../state/agencyStore.ts';
import { mishapText as text } from '../../text/screens.ts';
import { MainButton } from '../MainButton.tsx';
import { Face } from '../agency/Face.tsx';

/** If a screen breaks, the player reads that nothing is lost, instead of seeing an empty page. */
export class Mishap extends Component<{ children: ReactNode }, { broken: boolean }> {
  override state = { broken: false };

  static getDerivedStateFromError() {
    return { broken: true };
  }

  override render() {
    if (!this.state.broken) return this.props.children;
    return (
      <main className="agency mishap">
        <section role="alert" className="land-sheet">
          <Face portrait="toni" mood="worried" />
          <div>
            <h1 className="text-2xl">{text.title}</h1>
            <p className="mt-1 mb-4 text-muted">{text.text}</p>
            <MainButton
              onClick={() => {
                // Back to the title, because the same screen could break again.
                showTitle('home');
                window.location.reload();
              }}
            >
              {text.again}
            </MainButton>
          </div>
        </section>
      </main>
    );
  }
}
