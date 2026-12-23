import { type ReactNode, useEffect, useRef, useState } from 'react';
import { MISSIONS, type Mission } from '../data/missions.ts';
import { CATALOGUE, SLOTS, type Slot } from '../data/parts.ts';
import { FIELDS, RESEARCH, type ResearchId } from '../data/research.ts';
import { hindrance, isOpen, points } from '../game/agency.ts';
import { pointsFor } from '../game/score.ts';
import { useGame } from '../state/gameStore.ts';
import { sidePanels } from '../state/scene.ts';
import type { Save } from '../game/save.ts';
import { useSave } from '../state/storage.ts';
import { en } from '../text/en.ts';
import { Credits } from './Credits.tsx';
import { MainButton } from './MainButton.tsx';
import { PartPicture, partName, partSpec } from './parts.tsx';
import { goalRows } from './words.ts';
import { kg, metresPerSecond } from './format.ts';

// What the player can do never changes, so nothing has to watch it.
const { setAmbitious, accept, learn, forget } = useGame.getState();

/** The home of the agency: which jobs there are, what has been learned, and who is in orbit. */
export function Headquarters() {
  const agency = useSave((s) => s.agency);
  const left = useSave((s) => points(s).left);
  const view = useGame((s) => s.view);
  const node = useGame((s) => s.node);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus(), []);
  useEffect(() => {
    sidePanels.left = sidePanels.right = 0;
  }, []);
  return (
    <div className="panel pointer-events-none absolute inset-0 grid grid-cols-[clamp(17rem,27%,24rem)_1fr_clamp(18rem,28%,25rem)]">
      <section
        aria-label={en.headquarters.label}
        className="side side-left pointer-events-auto flex min-h-0 flex-col p-7"
      >
        <h1
          ref={heading}
          tabIndex={-1}
          className="text-3xl leading-tight font-medium tracking-tight wrap-anywhere outline-none"
        >
          {agency ?? en.headquarters.label}
        </h1>
        <p className="mt-1 text-muted" data-testid="points">
          {left > 0 ? en.headquarters.points(left) : en.headquarters.pointsNone}
        </p>
        <div role="tablist" className="mt-6 flex gap-6 border-b border-muted/25">
          {(['jobs', 'research'] as const).map((one) => (
            <button
              key={one}
              type="button"
              role="tab"
              aria-selected={view === one}
              onClick={() => useGame.setState({ view: one })}
              className="-mb-px min-h-11 border-b-2 border-transparent text-muted hover:text-text aria-selected:border-text aria-selected:text-text"
            >
              {en.headquarters[one]}
            </button>
          ))}
        </div>
        <div className="-mx-3 min-h-0 flex-1 overflow-y-auto py-2">
          {view === 'jobs' ? (
            <Jobs />
          ) : (
            <ResearchList chosen={node} onChoose={(chosen) => useGame.setState({ node: chosen })} />
          )}
        </div>
        <Footer />
      </section>
      <div />
      <section className="side side-right pointer-events-auto relative flex min-h-0 flex-col">
        {view === 'jobs' ? <Job /> : <ResearchDetail id={node} />}
      </section>
    </div>
  );
}

function Row({
  chosen,
  onClick,
  title,
  note,
  state,
  dim = false,
  tight = false,
}: {
  chosen: boolean;
  onClick: () => void;
  title: string;
  note: string;
  state: ReactNode;
  dim?: boolean;
  tight?: boolean;
}) {
  return (
    <button
      type="button"
      aria-pressed={chosen}
      onClick={onClick}
      className={`flex w-full items-baseline gap-4 rounded-sm px-3 text-left hover:bg-text/5 aria-pressed:bg-text/10 ${dim ? 'text-muted' : ''} ${tight ? 'py-1.5' : 'py-3 [@media(max-height:720px)]:py-2'}`}
    >
      <span className="flex-1">
        <span className="block font-medium">{title}</span>
        <span className="mt-0.5 block text-sm text-muted">{note}</span>
      </span>
      <span className="shrink-0 font-mono text-sm tabular-nums">{state}</span>
    </button>
  );
}

function Jobs() {
  const results = useSave((s) => s.results);
  const job = useGame((s) => s.job);
  const look = useGame((s) => s.look);
  return (
    <ul>
      {MISSIONS.map((mission) => {
        const open = isOpen(mission, results);
        const result = results[mission.id];
        const words = en.missions[mission.id];
        return (
          <li key={mission.id}>
            <Row
              chosen={mission === job}
              onClick={() => look(mission)}
              title={words.name}
              note={words.client}
              dim={!open}
              state={
                result ? (
                  result.score > 0 ? (
                    en.headquarters.best(result.score)
                  ) : (
                    en.headquarters.done
                  )
                ) : open ? (
                  en.headquarters.open
                ) : (
                  <span className="font-sans">
                    {mission.after && en.headquarters.lockedBy(en.missions[mission.after].name)}
                  </span>
                )
              }
            />
          </li>
        );
      })}
    </ul>
  );
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex justify-between gap-4 border-b border-muted/20 py-2">
      <dt className="text-muted">{label}</dt>
      <dd className="text-right font-mono tabular-nums">{children}</dd>
    </div>
  );
}

/** What the chosen row is about. Its button stays in view, however long the text is. */
function Detail({ action, children }: { action: ReactNode; children: ReactNode }) {
  return (
    <>
      <div className="min-h-0 flex-1 overflow-y-auto p-5 pb-4 xl:p-7 xl:pb-4">{children}</div>
      <div className="border-t border-muted/20 px-5 py-4 xl:px-7">{action}</div>
    </>
  );
}

function Job() {
  const job = useGame((s) => s.job);
  const ambitious = useGame((s) => s.ambitious);
  const results = useSave((s) => s.results);
  const words = en.missions[job.id];
  const terms = (ambitious && job.ambitious) || job.standard;
  const open = isOpen(job, results);
  const text = en.headquarters;
  return (
    <Detail
      action={
        open ? (
          <>
            {job.ambitious && <Terms job={job} ambitious={ambitious} onChange={setAmbitious} />}
            <MainButton onClick={accept}>
              {job.placedBurn === undefined ? text.design : text.fly}
            </MainButton>
          </>
        ) : (
          <p className="text-muted">{job.after && text.lockedBy(en.missions[job.after].name)}</p>
        )
      }
    >
      <h2 className="pr-10 text-2xl font-medium">{words.name}</h2>
      <p className="text-sm text-muted">{words.client}</p>
      <PartPicture
        slot="payload"
        part={job.id}
        className="mx-auto mt-2 size-[clamp(5rem,20vh,12rem)] [@media(max-height:720px)]:float-right [@media(max-height:720px)]:m-0 [@media(max-height:720px)]:ml-3 [@media(max-height:720px)]:size-20"
      />
      <p className="mt-2">{words.goal}</p>
      <p className="mt-2 text-sm text-muted">{words.brief}</p>
      <dl className="mt-5 border-t border-muted/20 text-sm">
        {goalRows(terms.goal).map(({ label, value }) => (
          <Fact key={label} label={label}>
            {value}
          </Fact>
        ))}
        <Fact label={text.budget}>{text.credits(terms.cap)}</Fact>
        <Fact label={text.pays}>
          {text.paysPoints(pointsFor(job, ambitious, 0), pointsFor(job, ambitious, 100))}
        </Fact>
        <Fact label={text.payload}>{kg(job.payload)}</Fact>
        <Fact label={text.need}>{metresPerSecond(job.need)}</Fact>
      </dl>
      {results[job.id] && (
        <details className="mt-8 border-t border-muted/25 pt-3 text-sm">
          <summary className="min-h-8 cursor-pointer">{text.history}</summary>
          <p className="mt-1">{words.history.text}</p>
          <a
            href={words.history.url}
            target="_blank"
            rel="noreferrer"
            className="mt-2 inline-block text-muted underline underline-offset-4 hover:text-text"
          >
            {text.source}: {words.history.source}
          </a>
        </details>
      )}
    </Detail>
  );
}

function Terms({
  job,
  ambitious,
  onChange,
}: {
  job: Mission;
  ambitious: boolean;
  onChange: (ambitious: boolean) => void;
}) {
  const text = en.headquarters;
  const exact = job.ambitious?.goal !== job.standard.goal && job.id !== 'clean-sweep';
  return (
    <fieldset className="mb-4">
      <legend className="sr-only">{text.terms}</legend>
      <div className="flex gap-6">
        {[false, true].map((one) => (
          <label key={String(one)} className="flex min-h-11 cursor-pointer items-center gap-2">
            <input
              type="radio"
              name="terms"
              checked={ambitious === one}
              onChange={() => onChange(one)}
              className="choice"
            />
            {one ? text.ambitious : text.standard}
          </label>
        ))}
      </div>
      <p className="min-h-10 text-sm text-muted">
        {!ambitious ? text.standardWhy : exact ? text.ambitiousWhy : text.ambitiousWhyBudget}
      </p>
    </fieldset>
  );
}

function ResearchList({
  chosen,
  onChoose,
}: {
  chosen: ResearchId;
  onChoose: (id: ResearchId) => void;
}) {
  const save = useSave();
  const { left } = points(save);
  return (
    <>
      {Object.entries(FIELDS).map(([field, nodes]) => (
        <div key={field} className="mt-2 first:mt-0">
          <h3 className="px-3 text-sm text-muted">
            {en.research.fields[field as keyof typeof FIELDS]}
          </h3>
          {nodes.map((id, i) => (
            <div key={id} className={i > 0 ? 'ml-4 border-l border-muted/40' : ''}>
              <Row
                tight
                chosen={id === chosen}
                onClick={() => onChoose(id)}
                title={en.research.nodes[id].name}
                note={opened(id)
                  .map(({ slot, id: part }) => partName(slot, part))
                  .join(', ')}
                state={priceOf(id, save, left)}
                dim={hindrance(id, save) === 'order' || hindrance(id, save) === 'points'}
              />
            </div>
          ))}
        </div>
      ))}
    </>
  );
}

/** What a piece of research costs, and what is still in the way. */
function priceOf(id: ResearchId, save: Pick<Save, 'results' | 'research'>, left: number) {
  const { cost, requires } = RESEARCH[id];
  const problem = hindrance(id, save);
  if (problem === 'known') return en.research.known;
  if (problem === 'order' && requires)
    return (
      <span className="font-sans">
        {en.headquarters.lockedBy(en.research.nodes[requires].name)}
      </span>
    );
  return problem === 'points' ? en.research.more(cost - left) : cost;
}

/** The parts that one piece of research opens. */
function opened(id: ResearchId): { slot: Slot; id: string }[] {
  return SLOTS.flatMap((slot) =>
    Object.entries(CATALOGUE[slot] as Record<string, { needs?: ResearchId }>)
      .filter(([, { needs }]) => needs === id)
      .map(([part]) => ({ slot, id: part })),
  );
}

function ResearchDetail({ id }: { id: ResearchId }) {
  const save = useSave();
  const words = en.research.nodes[id];
  const { cost, requires } = RESEARCH[id];
  const problem = hindrance(id, save);
  return (
    <Detail
      action={
        problem === 'known' ? (
          <button
            type="button"
            onClick={() => forget(id)}
            className="min-h-11 rounded-sm border border-muted/50 px-4 hover:border-text"
          >
            {en.research.giveBack}
          </button>
        ) : (
          <MainButton onClick={() => learn(id)} disabled={problem !== null}>
            {problem === 'order' && requires
              ? en.research.needs(en.research.nodes[requires].name)
              : problem === 'points'
                ? en.research.short(cost - points(save).left)
                : en.research.learn}
          </MainButton>
        )
      }
    >
      <h2 className="pr-10 text-2xl font-medium">{words.name}</h2>
      <p className="font-mono text-sm text-muted">{en.research.cost(cost)}</p>
      <p className="mt-4">{words.why}</p>
      <h3 className="mt-6 text-sm text-muted">{en.research.opens}</h3>
      <ul>
        {opened(id).map(({ slot, id: part }) => (
          <li key={part} className="flex items-center gap-4 border-b border-muted/20 py-3">
            <PartPicture slot={slot} part={part} className="size-24" />
            <div>
              <p className="font-medium">
                {partName(slot, part)}{' '}
                <span className="font-normal text-muted">{en.parts.slots[slot].toLowerCase()}</span>
              </p>
              <p className="text-sm text-muted">{partSpec(slot, part)}</p>
            </div>
          </li>
        ))}
      </ul>
      <p className="mt-4 text-sm text-muted">{en.research.freely}</p>
    </Detail>
  );
}

function Footer() {
  const [credits, setCredits] = useState(false);
  const [asking, setAsking] = useState(false);
  const startOver = useGame((s) => s.startOver);
  const text = en.headquarters;
  const quiet = 'min-h-11 text-sm text-muted hover:text-text';
  return (
    <footer className="flex flex-wrap items-center gap-x-6 pt-2">
      {asking ? (
        <>
          <p className="text-sm">{text.startOverSure}</p>
          <button type="button" className="min-h-11 text-sm text-danger" onClick={startOver}>
            {text.startOverYes}
          </button>
          <button type="button" className={quiet} onClick={() => setAsking(false)}>
            {text.startOverNo}
          </button>
        </>
      ) : (
        <>
          <button type="button" className={quiet} onClick={() => setCredits(true)}>
            {en.credits.open}
          </button>
          <button type="button" className={quiet} onClick={() => setAsking(true)}>
            {text.startOver}
          </button>
        </>
      )}
      {credits && <Credits onClose={() => setCredits(false)} />}
    </footer>
  );
}
