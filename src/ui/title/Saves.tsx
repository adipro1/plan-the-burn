import { useEffect, useRef, useState } from 'react';
import { findMission } from '../../data/company/missions.ts';
import { MILESTONE } from '../../game/company/guide.ts';
import { chapterNow } from '../../game/company/journey.ts';
import { writeSave } from '../../game/company/save.ts';
import type { Company } from '../../game/company/state.ts';
import { freeSlot, playSlot, shelf, showTitle } from '../../state/agencyStore.ts';
import {
  copySlot,
  deleteSlot,
  importSlot,
  rawSlot,
  readSlot,
  restoreEarlier,
  type Slot,
  SLOTS,
  type SlotState,
  writeSlot,
} from '../../state/slots.ts';
import { agencyText } from '../../text/agency.ts';
import { chapterName } from '../../text/journey.ts';
import { savesText as text } from '../../text/screens.ts';
import { MainButton, SideButton } from '../MainButton.tsx';
import { date, million } from '../format.ts';
import { Patch } from '../agency/Patch.tsx';
import { Sign } from '../workshop/pieces.tsx';
import { saveFile } from './file.ts';

const DAY = 86_400_000;

/** All games of this browser, one under another, like the pages of a logbook. */
export function Saves() {
  // What lies in the browser's storage is read anew after every change.
  const [, setChanges] = useState(0);
  const again = () => setChanges((n) => n + 1);
  const states = SLOTS.map((slot) => [slot, readSlot(shelf, slot)] as const);
  const [open, setOpen] = useState<Slot | null>(
    () =>
      states
        .toSorted(([, x], [, y]) => playedAt(y) - playedAt(x))
        .find(([, state]) => state.kind !== 'empty')?.[0] ?? null,
  );
  const [problem, setProblem] = useState<string | null>(null);
  const change = (act: () => string | null | void) => {
    setProblem(act() ?? null);
    again();
    // The land behind the list belongs to the game that was played last.
    showTitle('saves');
  };
  return (
    <section className="saves beside land-sheet drawer" aria-label={text.title}>
      <header>
        <h1 className="text-2xl">{text.title}</h1>
        <button
          type="button"
          aria-label={agencyText.close}
          title={agencyText.close}
          onClick={() => showTitle('home')}
          className="round-button"
        >
          <Sign name="close" />
        </button>
      </header>
      {states.every(([, state]) => state.kind !== 'empty') && (
        <p className="px-6 pb-3 text-muted">{text.full}</p>
      )}
      {problem && (
        <p role="alert" className="px-6 pb-3 font-semibold text-danger">
          {problem}
        </p>
      )}
      <ul>
        {states.map(([slot, state]) => (
          <li
            key={slot}
            className="save"
            data-open={open === slot || undefined}
            data-empty={state.kind === 'empty' || undefined}
          >
            <Line
              slot={slot}
              state={state}
              open={open === slot}
              onOpen={() => setOpen(slot)}
              change={change}
            />
          </li>
        ))}
      </ul>
    </section>
  );
}

const playedAt = (state: SlotState) =>
  state.kind === 'game' ? state.about.played : state.kind === 'empty' ? -2 : -1;

interface LineProps {
  readonly slot: Slot;
  readonly state: SlotState;
  readonly open: boolean;
  readonly onOpen: () => void;
  /** Does something to the slots. What it returns is a problem to show. */
  readonly change: (act: () => string | null | void) => void;
}

function Line({ slot, state, open, onOpen, change }: LineProps) {
  const [doing, setDoing] = useState<'rename' | 'delete' | null>(null);
  if (!open && doing) setDoing(null);
  if (state.kind === 'empty') return <Empty slot={slot} change={change} />;
  const company = state.kind === 'game' ? state.save.company : null;
  const name = company?.name ?? (state.kind === 'newer' ? text.newer : text.broken);
  const earlier = 'earlier' in state ? state.earlier : null;
  const remove = () =>
    change(() => {
      deleteSlot(shelf, slot);
      setDoing(null);
    });
  return (
    <>
      <div className="save-line" onDoubleClick={() => company && !doing && playSlot(slot)}>
        <button
          type="button"
          className="save-pick"
          aria-label={name}
          aria-expanded={open}
          onClick={onOpen}
        />
        <Picture state={state} />
        <div className="min-w-0">
          {doing === 'rename' && state.kind === 'game' ? (
            <Rename
              name={name}
              onDone={(next) => {
                setDoing(null);
                if (next === name) return;
                const save = { ...state.save, company: { ...state.save.company, name: next } };
                change(() =>
                  writeSlot(shelf, slot, writeSave(save), save.company.day) === 'ok'
                    ? null
                    : text.failed,
                );
              }}
            />
          ) : (
            <h2 className="save-name title">{name}</h2>
          )}
          {company ? (
            <Facts company={company} played={state.kind === 'game' ? state.about.played : 0} />
          ) : (
            <p className="text-muted">
              {state.kind === 'newer' ? text.newerText : text.brokenText}
            </p>
          )}
        </div>
        {open && company && <MainButton onClick={() => playSlot(slot)}>{text.open}</MainButton>}
      </div>
      {open && doing === 'delete' ? (
        <div className="save-tools" role="alertdialog" aria-label={text.sure(name)}>
          <p className="w-full font-semibold">{company ? text.sure(name) : text.sureBroken}</p>
          <SideButton onClick={remove}>{text.yes}</SideButton>
          <SideButton onClick={() => setDoing(null)}>{text.no}</SideButton>
        </div>
      ) : (
        open && (
          <div className="save-tools">
            {company && (
              <>
                <Word onClick={() => setDoing('rename')}>{text.rename}</Word>
                <Word
                  disabled={freeSlot() === null}
                  title={freeSlot() === null ? text.noRoom : undefined}
                  onClick={() =>
                    change(() => {
                      const to = freeSlot();
                      if (to !== null && copySlot(shelf, slot, to) !== 'ok') return text.failed;
                      return null;
                    })
                  }
                >
                  {text.copy}
                </Word>
              </>
            )}
            <Word onClick={() => saveFile(company?.name ?? null, rawSlot(shelf, slot) ?? '')}>
              {text.file}
            </Word>
            {earlier && (
              <Word
                onClick={() =>
                  change(() => (restoreEarlier(shelf, slot) === 'ok' ? null : text.failed))
                }
              >
                {text.earlier(date(earlier.company.day))}
              </Word>
            )}
            <Word bad onClick={() => setDoing('delete')}>
              {text.delete}
            </Word>
          </div>
        )
      )}
    </>
  );
}

/** The land as it looked last, with the newest patch sewn onto its corner. */
function Picture({ state }: { state: SlotState }) {
  if (state.kind !== 'game') return <span className="save-picture" data-empty="" />;
  const { company } = state.save;
  const newest = patchesOf(company).at(-1);
  return (
    <span className="save-picture">
      <img
        src={state.about.picture ?? `${import.meta.env.BASE_URL}land/pictures/hall-1.webp`}
        alt=""
      />
      {newest && <Patch mission={newest} size={46} />}
    </span>
  );
}

const patchesOf = ({ contracts }: Company) =>
  contracts.filter(({ stage }) => stage === 'done').map(({ mission }) => findMission(mission).key);

function Facts({ company, played }: { company: Company; played: number }) {
  const [now] = useState(() => Date.now());
  const patches = patchesOf(company);
  const done = patches.includes(MILESTONE);
  const current = chapterNow(company);
  const chapter = chapterName(current);
  return (
    <>
      <p>
        <span>{date(company.day)}</span>
        <span className="ml-4 font-semibold text-foil">{million(company.money)}</span>
      </p>
      <p className="text-sm text-muted">
        {done && current.state === 'done'
          ? text.chapterDone(chapter)
          : patches.length > 0
            ? `${chapter}, ${text.patches(patches.length)}`
            : text.noPatch}
        {played > 0 && `. ${text.played(daysBetween(played, now))}.`}
      </p>
    </>
  );
}

/** Midnights between two moments, because yesterday evening was yesterday. */
const daysBetween = (from: number, to: number) =>
  Math.max(0, Math.round((midnight(to) - midnight(from)) / DAY));
const midnight = (time: number) => new Date(time).setHours(0, 0, 0, 0);

function Rename({ name, onDone }: { name: string; onDone: (name: string) => void }) {
  const [now, setNow] = useState(name);
  const field = useRef<HTMLInputElement>(null);
  useEffect(() => field.current?.select(), []);
  return (
    <form
      className="flex items-center gap-2"
      onSubmit={(event) => {
        event.preventDefault();
        onDone(now.trim() || name);
      }}
    >
      <input
        ref={field}
        aria-label={text.name}
        className="land-field"
        value={now}
        maxLength={30}
        onChange={(event) => setNow(event.target.value)}
        onKeyDown={(event) => {
          if (event.key !== 'Escape') return;
          event.stopPropagation();
          onDone(name);
        }}
      />
      <Word submit>{text.renameDone}</Word>
    </form>
  );
}

/** A place for one more game, or for one from a file. */
function Empty({ slot, change }: Pick<LineProps, 'slot' | 'change'>) {
  const file = useRef<HTMLInputElement>(null);
  const read = (chosen: File | undefined) => {
    if (!chosen) return;
    void chosen
      .text()
      .catch(() => '')
      .then((found) =>
        change(() => {
          const how = importSlot(shelf, slot, found);
          return how === 'ok' ? null : how === 'unreadable' ? text.unreadable : text.failed;
        }),
      );
  };
  return (
    <div className="save-line">
      <span className="save-picture" data-empty="" />
      <h2 className="save-name text-muted">{text.empty}</h2>
      <div className="flex items-center gap-5">
        <Word onClick={() => file.current?.click()}>{text.fromFile}</Word>
        <input
          ref={file}
          type="file"
          accept=".json,application/json"
          hidden
          onChange={(event) => {
            read(event.target.files?.[0]);
            event.target.value = '';
          }}
        />
        <Word onClick={() => showTitle('new', slot)}>{text.start}</Word>
      </div>
    </div>
  );
}

function Word({
  children,
  onClick,
  disabled = false,
  bad = false,
  submit = false,
  title,
}: {
  children: React.ReactNode;
  onClick?: () => void;
  disabled?: boolean;
  bad?: boolean;
  submit?: boolean;
  title?: string | undefined;
}) {
  return (
    <button
      type={submit ? 'submit' : 'button'}
      className="word"
      data-bad={bad ? '' : undefined}
      disabled={disabled}
      title={title}
      onClick={onClick}
    >
      {children}
    </button>
  );
}
