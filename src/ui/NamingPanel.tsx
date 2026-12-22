import { useEffect, useRef, useState } from 'react';
import { LONGEST_NAME, cleanName } from '../game/save.ts';
import { useGame } from '../state/gameStore.ts';
import { en } from '../text/en.ts';
import { MainButton } from './MainButton.tsx';

export function NamingPanel() {
  const found = useGame((s) => s.found);
  const [name, setName] = useState('');
  const field = useRef<HTMLInputElement>(null);
  useEffect(() => field.current?.focus(), []);
  return (
    <form
      aria-label={en.naming.label}
      onSubmit={(event) => {
        event.preventDefault();
        found(name);
      }}
      className="flex flex-wrap items-center justify-between gap-x-6 gap-y-4"
    >
      <div className="flex-1 basis-64">
        <h2 className="text-xl font-medium">{en.naming.label}</h2>
        <p className="mt-1 text-muted">{en.naming.why}</p>
      </div>
      <div className="flex flex-1 basis-72 items-center gap-4">
        <input
          ref={field}
          type="text"
          aria-label={en.naming.field}
          placeholder={en.naming.field}
          maxLength={LONGEST_NAME}
          autoComplete="off"
          spellCheck={false}
          value={name}
          onChange={(event) => setName(event.target.value)}
          className="min-h-11 min-w-0 flex-1 border-b border-muted bg-transparent text-xl placeholder:text-muted/70 focus:border-text focus:outline-none"
        />
        <MainButton submit disabled={!cleanName(name)}>
          {en.naming.done}
        </MainButton>
      </div>
    </form>
  );
}
