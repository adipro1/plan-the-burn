import { useEffect, useRef, useState } from 'react';
import { driveOn } from '../../game/company/mars/drive.ts';
import { roverOf } from '../../game/company/mars/agency.ts';
import type { Company } from '../../game/company/state.ts';
import { marsStoryText } from '../../text/mars-story.ts';
import { MainButton } from '../MainButton.tsx';
import { play } from '../agency/effects.ts';
import { Patch } from '../agency/Patch.tsx';
import { Talk } from '../agency/Talk.tsx';
import { useCompany } from '../agency/parts.tsx';
import { nameOfPerson, portraitOf } from '../crew/person.ts';
import { climbed } from '../format.ts';
import { ChapterDone } from './ChapterDone.tsx';
import { paintEuropa } from './paintEuropa.ts';
import './marsEnd.css';

const text = marsStoryText.end;
/** The picture of the moon is on the wall after so long, ms, and its pin a little later. */
const PIN = 1150;

/**
 * The end of chapter 4: the stone at the old river, and what it took. Then somebody of the lab pins
 * a white, cracked moon to the wall. The map with chapter 5 follows after it.
 */
export default function MarsEnd({
  onClose,
  photo = null,
}: {
  onClose: () => void;
  /** The last picture of the drive, if somebody has it already. */
  photo?: string | null;
}) {
  const company = useCompany();
  const [wall, setWall] = useState(false);
  const [picture, setPicture] = useState(photo);
  const [state] = useState(() => company.mars?.drive);
  useEffect(() => {
    if (picture !== null || !state) return undefined;
    let gone = false;
    lastPhoto(state).then((found) => !gone && found && setPicture(found), console.error);
    return () => void (gone = true);
  }, [picture, state]);
  // It takes about a second to work it out, so it begins while the first page is read.
  const moon = useMoon();
  return wall ? (
    <Wall company={company} photo={picture} moon={moon} onClose={onClose} />
  ) : (
    <Stone company={company} photo={picture} onClose={() => setWall(true)} />
  );
}

/** The company photo of the stone, as long as the page that has taken it is open. */
async function lastPhoto(drive: NonNullable<Company['mars']>['drive']): Promise<string | null> {
  if (!drive) return null;
  const { knownPhoto } = await import('../../render/mars/drive/DriveScene.ts');
  const state = driveOn(drive.plan, drive.choices);
  const leg = state.legs.length - 1;
  const known = await knownPhoto(state, leg);
  if (known) return known;
  // Whoever has loaded the page again since then gets it taken once more.
  return (await import('../mars/drive/photo.ts')).drivePhoto(state, leg);
}

/** The moon on a sheet of its own, which the wall takes over when it is there. */
function useMoon(): HTMLCanvasElement | null {
  const [moon, setMoon] = useState<HTMLCanvasElement | null>(null);
  useEffect(() => {
    let gone = false;
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 720;
    // The first page comes in first.
    const timer = setTimeout(() => {
      paintEuropa(canvas, () => gone)
        .then(() => !gone && setMoon(canvas))
        .catch(console.error);
    }, 900);
    return () => {
      gone = true;
      clearTimeout(timer);
    };
  }, []);
  return moon;
}

function Stone({
  company,
  photo,
  onClose,
}: {
  company: Company;
  photo: string | null;
  onClose: () => void;
}) {
  const { mars, day } = company;
  const end = mars?.drive?.end;
  useEffect(() => play('confirm'), []);
  const numbers = [
    text.days(String(day - (mars?.since ?? day))),
    text.way(climbed((end?.metres ?? 0) / 1000)),
    text.finds(end?.finds.length ?? 0),
    text.craft(mars?.onMars.length ?? 0),
  ];
  const rover = roverOf(company)?.name ?? mars?.rover?.name ?? '';
  return (
    <dialog open aria-label={text.title} className="chapter mars-end">
      {photo ? (
        <img src={photo} alt={text.caption} className="mars-end-picture" />
      ) : (
        <svg
          viewBox="0 0 1600 900"
          preserveAspectRatio="xMidYMid slice"
          role="img"
          aria-label={text.caption}
          className="mars-end-picture"
        >
          <StoneView />
        </svg>
      )}
      <div className="mars-end-words">
        <Patch mission="old-river" size={92} />
        <ChapterDone number={4} />
        <h1>{text.title}</h1>
        <p className="mt-3 text-lg">{text.text(rover)}</p>
        <ul className="chapter-numbers">
          {numbers.map(([value, what]) => (
            <li key={what}>
              <strong className="title">{value}</strong> {what}
            </li>
          ))}
        </ul>
        <div className="mt-6">
          <MainButton onClick={onClose}>{text.button}</MainButton>
        </div>
      </div>
    </dialog>
  );
}

/** Layers of an old river bed, in the blue evening light that Mars really has. */
function StoneView() {
  return (
    <>
      <path d="M0 0h1600v900H0z" fill="#3b2a35" />
      <path d="M0 150c500-40 1100-40 1600 0v750H0z" fill="#64434a" />
      <path d="M0 270c500-40 1100-40 1600 0v630H0z" fill="#96655a" />
      <path d="M0 372c500-34 1100-34 1600 0v528H0z" fill="#c08a72" />
      {/* The evening is blue there, right around the sun. */}
      <circle cx="420" cy="330" r="190" fill="#9fc3dc" opacity=".14" />
      <circle cx="420" cy="330" r="110" fill="#b5d5e8" opacity=".25" />
      <circle cx="420" cy="330" r="54" fill="#d4e9f4" opacity=".5" />
      <circle cx="420" cy="330" r="22" fill="#fff" />
      <path
        d="M0 470l70-52 90 10 60-40 120 6 80 50 110-8 60 26 130-40 90 8 60 40 160-16 110-44 120 14 90 44 250-20v460H0z"
        fill="#7a4038"
      />
      <path d="M0 520c500-46 1100-46 1600 0v380H0z" fill="#a0533a" />
      {/* The dry bed comes from far away and ends right here. */}
      <path
        d="M690 512c-120 20 130 34-20 62S180 610 250 690s260 70 230 210H1190c60-140-130-170-90-240s230-70 90-108-330-8-290-40z"
        fill="#74321f"
      />
      <path
        d="M712 518c-90 24 140 34-10 66S300 630 350 700s240 70 230 200"
        fill="none"
        stroke="#cc825c"
        strokeWidth="7"
        opacity=".55"
      />
      <path d="M0 700c220-60 420-20 520 40s300 130 640 160H0z" fill="#8a4028" />
      {/* Everything that a river has left, one winter after the other. */}
      <g transform="translate(500 470)">
        <path d="M-300 372c60-46 640-70 760 6-120 40-640 44-760-6z" fill="#3a1610" opacity=".55" />
        <path
          d="M-262 330L-226 150-120 40 60 0 250 34 392 150 428 330 330 392-160 396z"
          fill="#d9b394"
        />
        <path d="M250 34L392 150 428 330 330 392 210 396 262 210z" fill="#8f5e4a" />
        <path d="M-120 40L60 0l190 34-60 46-200 20-90-14z" fill="#f2dcc2" />
        <g fill="none" strokeLinecap="round">
          <path
            d="M-214 156c120-34 330-34 468-4M-232 214c150-30 340-26 490 2M-246 292c160-24 330-20 474 6"
            stroke="#a4573a"
            strokeWidth="13"
          />
          <path
            d="M-222 186c130-32 330-32 480-2M-240 254c160-28 330-24 480 4M-252 326c160-20 320-16 466 6"
            stroke="#8fb3c4"
            strokeWidth="9"
          />
          <path
            d="M-200 128c110-30 310-30 440-6M-236 234c150-30 340-26 484 2M-248 310c160-22 320-18 470 6M-240 354c160-14 300-12 450 2"
            stroke="#f6e6d2"
            strokeWidth="5"
          />
          <path
            d="M262 160l128 66M258 218l146 68M242 300l160 44"
            stroke="#5f3528"
            strokeWidth="10"
          />
        </g>
        {/* Round pebbles only come from running water. */}
        {[
          [-150, 372, 26],
          [-88, 388, 19],
          [-30, 380, 24],
          [40, 394, 17],
          [96, 384, 22],
          [-206, 392, 16],
        ].map(([x = 0, y = 0, r = 0]) => (
          <g key={x}>
            <ellipse cx={x} cy={y} rx={r} ry={r * 0.72} fill="#c99a7e" />
            <ellipse cx={x - r * 0.2} cy={y - r * 0.24} rx={r * 0.5} ry={r * 0.26} fill="#efd6bd" />
          </g>
        ))}
        {/* Where the drill has been. */}
        <ellipse cx="60" cy="112" rx="17" ry="15" fill="#6d3a28" />
        <ellipse cx="60" cy="115" rx="11" ry="10" fill="#2f1510" />
        <path d="M34 128q26 18 54 0 10 30-26 34-34-4-28-34z" fill="#8d9aa6" opacity=".8" />
      </g>
      {/* The rover has turned its head once more. */}
      <g transform="translate(190 640) scale(1.250)">
        <path d="M-90 74c40-12 170-12 200 0-30 14-160 16-200 0z" fill="#3a1610" opacity=".55" />
        <path d="M-58 48l22-26h64l30 26" stroke="#1d1a22" strokeWidth="8" fill="none" />
        <path d="M-72-26H56l12 40H-86z" fill="#e6dccb" />
        <path d="M-4-26h60l12 40H-4z" fill="#000" opacity=".16" />
        <path d="M-94-40l128-8v14l-128 9z" fill="#23365c" stroke="#e6dccb" strokeWidth="2" />
        <path d="M40-26v-74" stroke="#1d1a22" strokeWidth="8" />
        <path d="M14-130h62v34H14z" fill="#e6dccb" />
        <circle cx="42" cy="-113" r="9" fill="#1d1a22" />
        <circle cx="64" cy="-113" r="6" fill="#1d1a22" />
        {[-58, -4, 52].map((x) => (
          <g key={x}>
            <circle cx={x} cy="50" r="23" fill="#1d1a22" />
            <circle cx={x} cy="50" r="8" fill="#8a8f9c" />
          </g>
        ))}
      </g>
    </>
  );
}

/** The wall of the lab, a thread from the stone to the moon, and somebody who has an idea. */
function Wall({
  company,
  photo,
  moon,
  onClose,
}: {
  company: Company;
  photo: string | null;
  moon: HTMLCanvasElement | null;
  onClose: () => void;
}) {
  const box = useRef<HTMLDialogElement>(null);
  const print = useRef<HTMLDivElement>(null);
  const answer = company.mars?.letter?.answer;
  const leader = company.teams.research.leader;
  useEffect(() => {
    box.current?.querySelector<HTMLElement>('.action-tag')?.focus();
    const timers = [setTimeout(() => play('paper'), 450), setTimeout(() => play('stamp'), PIN)];
    return () => timers.forEach(clearTimeout);
  }, []);
  useEffect(() => {
    if (!moon) return;
    moon.setAttribute('aria-hidden', 'true');
    print.current?.replaceChildren(moon);
  }, [moon]);
  const who = leader
    ? { portrait: portraitOf(leader.person), name: nameOfPerson(leader.person) }
    : { portrait: 'portrait-05', name: text.wall.who };
  return (
    <dialog ref={box} open aria-label={text.wall.label} className="chapter mars-wall">
      <div className="mars-wall-room">
        <svg viewBox="0 0 1600 900" aria-hidden="true">
          <WallView photo={photo} letter={answer !== undefined && answer !== null} />
        </svg>
        <figure className="mars-print">
          <div ref={print} />
          <figcaption>{text.wall.note}</figcaption>
          <svg viewBox="0 0 40 40" aria-hidden="true" className="mars-pin">
            <circle cx="24" cy="27" r="14" fill="#0b1526" opacity=".35" />
            <circle cx="19" cy="19" r="15" fill="#d8432f" />
            <circle cx="14" cy="14" r="5" fill="#ff9d8c" />
          </svg>
        </figure>
      </div>
      <section className="guide land-sheet" aria-live="polite">
        <Talk
          who={who}
          mood="happy"
          title={text.wall.says}
          text={text.wall.about}
          aside={<MainButton onClick={onClose}>{text.wall.button}</MainButton>}
        >
          {answer !== undefined && answer !== null && (
            <p className="mt-2 text-muted">{text.wall.letter[answer]}</p>
          )}
        </Talk>
      </section>
    </dialog>
  );
}

const pin = (x: number, y: number, color = '#ffb71b') => (
  <g key={`${String(x)} ${String(y)}`}>
    <circle cx={x + 4} cy={y + 6} r="10" fill="#0b1526" opacity=".35" />
    <circle cx={x} cy={y} r="10" fill={color} />
    <circle cx={x - 3} cy={y - 3} r="3" fill="#fff" opacity=".6" />
  </g>
);

export function WallView({ photo, letter }: { photo: string | null; letter: boolean }) {
  return (
    <>
      <path d="M-800-450h3200v1800H-800z" fill="#22324c" />
      {[-640, -320, 0, 320, 640, 960, 1280, 1600, 1920].map((x) => (
        <path key={x} d={`M${String(x)}-450h5v1800h-5z`} fill="#1a2840" />
      ))}
      {/* One lamp from above. */}
      <path d="M560-450h500l620 1500H-60z" fill="#ffe9bd" opacity=".05" />
      <ellipse cx="820" cy="350" rx="640" ry="420" fill="#ffe9bd" opacity=".07" />
      <ellipse cx="860" cy="340" rx="430" ry="310" fill="#ffe9bd" opacity=".08" />

      {/* The stone, as it hangs there since this morning. */}
      <g transform="translate(120 132) rotate(-4)">
        <path d="M8 12h420v312H8z" fill="#0b1526" opacity=".35" />
        <path d="M0 0h420v312H0z" fill="#fbf8ef" />
        {photo ? (
          <image
            href={photo}
            x="16"
            y="16"
            width="388"
            height="252"
            preserveAspectRatio="xMidYMid slice"
          />
        ) : (
          <svg
            x="16"
            y="16"
            width="388"
            height="252"
            viewBox="60 240 1000 650"
            preserveAspectRatio="xMidYMid slice"
          >
            <StoneView />
          </svg>
        )}
        <text x="210" y="299" textAnchor="middle" className="mars-hand">
          {text.caption}
        </text>
      </g>
      {letter ? (
        <g transform="translate(238 486) rotate(5)">
          <path d="M6 9h250v190H6z" fill="#0b1526" opacity=".32" />
          <path d="M0 0h250v190H0z" fill="#f6efd9" />
          {/* Drawn with three crayons: a fish with a helmet, and the bread. */}
          <g fill="none" strokeLinecap="round" strokeLinejoin="round" strokeWidth="6">
            <path
              d="M60 96c24-38 84-40 112-4-26 38-88 40-112 4zM60 96L30 70l4 52z"
              stroke="#e0672c"
            />
            <path d="M128 60c40-16 74 10 68 44s-46 40-66 22" stroke="#4a7fb5" />
            <path d="M24 164q12-12 24 0t24 0 24 0 24 0 24 0 24 0 24 0" stroke="#4a7fb5" />
            <path d="M206 44h26v22h-26z" stroke="#a9672f" />
          </g>
          <circle cx="146" cy="86" r="6" fill="#26324a" />
          {pin(124, 14, '#5cc0ff')}
        </g>
      ) : (
        <g transform="translate(250 494) rotate(4)">
          <path d="M6 9h210v150H6z" fill="#0b1526" opacity=".32" />
          <path d="M0 0h210v150H0z" fill="#dfeaf5" />
          <g fill="none" stroke="#26324a" strokeWidth="4" strokeLinecap="round">
            <path d="M24 38h120M24 62h160M24 86h90" />
            <path d="M150 116c0-14 12-22 12-34 12 12 14 20 14 34s-26 14-26 0z" stroke="#2f86c9" />
          </g>
          {pin(104, 14, '#5cc0ff')}
        </g>
      )}
      {/* A list of the lab, and the map of the river. */}
      <g transform="translate(1278 128) rotate(3)">
        <path d="M6 9h210v270H6z" fill="#0b1526" opacity=".32" />
        <path d="M0 0h210v270H0z" fill="#ffe27a" />
        <g fill="none" stroke="#26324a" strokeWidth="5" strokeLinecap="round">
          <path d="M64 62h112M64 108h92M64 154h104" />
          <path d="M28 60l9 9 14-18M28 106l9 9 14-18" stroke="#2f7d55" />
          <path d="M28 144h20v20H28z" />
          <path d="M64 206q14-14 28 0t28 0 28 0" stroke="#2f86c9" />
        </g>
        {pin(105, 16, '#43d692')}
      </g>
      <g transform="translate(1326 452) rotate(-5)">
        <path d="M6 9h196v176H6z" fill="#0b1526" opacity=".32" />
        <path d="M0 0h196v176H0z" fill="#d9b394" />
        <path
          d="M150 0c-20 30-70 22-74 52s44 30 30 62-70 26-76 62"
          fill="none"
          stroke="#8f5e4a"
          strokeWidth="12"
        />
        <path d="M30 150l12-16 12 16M42 134v28" stroke="#d8432f" strokeWidth="5" fill="none" />
        {pin(98, 14)}
      </g>
      {/* Where there was water once, and where it may be now. */}
      <path d="M330 146C450 214 640 190 800 92" className="mars-string" pathLength="1" />
      {pin(330, 146, '#d8432f')}
    </>
  );
}
