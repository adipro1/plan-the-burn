import type { FunctionComponent } from 'react';
import { createRoot } from 'react-dom/client';
import { ACESFilmicToneMapping, PCFShadowMap, WebGLRenderer } from 'three';
import { corpsOf, newAstronaut } from '../../game/company/astronauts/crew.ts';
import { startCompany } from '../../game/company/company.ts';
import type { CapsuleDesign } from '../../game/company/rocket/capsule.ts';
import {
  type MoonwalkPlan,
  type MoonwalkQuestion,
  type MoonwalkStory,
  bookMoonwalk,
  endMoonwalk,
  moonwalkChoices,
  planMoonwalk,
} from '../../game/company/rocket/moonwalk.ts';
import type { MoonSite } from '../../game/company/rocket/moon.ts';
import { LandStage } from '../../render/land/LandStage.ts';
import { Screen } from '../../render/land/Screen.ts';
import { MoonScene } from '../../render/moon/MoonScene.ts';
import { Finale } from '../../render/moon/walk/Finale.ts';
import { shoreFilm, walkFilm } from '../../render/moon/walk/film.ts';
import { createNoise } from '../../render/noise.ts';
import { liveryOf } from '../../render/rocket/livery.ts';
import { createRandom } from '../../sim/rng.ts';
import { useAgency } from '../../state/agencyStore.ts';
import { useLand } from '../../state/landStore.ts';
import '../crew/extras.css';
import '../styles.css';
import { crewScene } from './crewScene.ts';
import { moonwalkScene } from './moonwalkScene.ts';

/**
 * The landing with people without the game around it. The address says which one:
 *   ?view=moon (only its pictures) | shore (the way home) | play (everything) | end (the last page)
 *   | wall (photo and stone)
 *   &crew=ines,priya,kenji  &seed=  &site=plain | crater | tube  &errand=ice | robot | ...
 *   &until=errand (stops at this question)  &end=walked | alone | turned | lost  &robot=plain
 * For pictures, window.lab.go(view, share) stops the film at one moment.
 */
const wish = new URLSearchParams(location.search);
const view = wish.get('view') ?? 'moon';
const people = (wish.get('crew') ?? 'ines,priya,kenji').split(',');
const until = wish.get('until');
const design: CapsuleDesign = {
  seats: 3,
  air: 12,
  shield: 50,
  escape: true,
  spare: true,
  windows: 2,
};

const planned = (seed: number): MoonwalkPlan =>
  planMoonwalk(
    {
      design,
      crew: people.map((person) => ({ ...newAstronaut(person, []), tests: 1 })),
      tried: true,
      robot: (wish.get('robot') as MoonSite | null) ?? null,
      bonds: {},
      mortal: wish.get('mortal') !== 'no',
    },
    createRandom(seed),
  );

/** What a careful player would say, or one who wants the worst. */
function says({ ask, options, crew }: MoonwalkQuestion): string {
  const wanted = wish.get(ask);
  if (ask === 'site' && wanted === null) return 'plain';
  if (wanted !== null) return wanted;
  if (wish.get('end') === 'alone')
    return (
      options.find(({ warns }) => warns)?.key ??
      { brake: 'late', alarm: 'go', radar: 'trust', dust: 'down' }[ask as string] ??
      crew
    );
  return options.find(({ key, warns }) => key === crew && !warns)?.key ?? crew;
}
function answers(plan: MoonwalkPlan): string[] {
  const said: string[] = [];
  for (;;) {
    const next = moonwalkChoices(plan, said);
    if (!next || next.ask === until) return said;
    said.push(says(next));
  }
}

let seed = Number(wish.get('seed') ?? 1);
let plan = planned(seed);
let said = answers(plan);
const wanted = wish.get('end') as MoonwalkStory | null;
for (let i = 0; i < 400 && ![null, endMoonwalk(plan, said).story].includes(wanted); i++) {
  plan = planned(++seed);
  said = answers(plan);
}
if (view === 'play' && !wish.has('all')) said = until === null ? [] : said;

const canvas = document.querySelector('canvas');
const root = document.querySelector('#root');
const [wide, high] = [innerWidth, innerHeight];

/** Only the Moon, without the land of the agency. It is there in a few seconds. */
async function pictures(gl: WebGLRenderer): Promise<void> {
  gl.toneMapping = ACESFilmicToneMapping;
  gl.autoClear = false;
  gl.shadowMap.enabled = true;
  gl.shadowMap.type = PCFShadowMap;
  gl.shadowMap.autoUpdate = false;
  gl.info.autoReset = false;
  const screen = new Screen();
  screen.resize(gl, wide, high, 1, 1);
  const name = wish.get('name') ?? 'Field Works';
  const scene = await MoonScene.make(gl, createNoise(), liveryOf({ name }), 'crew');
  scene.invite(new Finale(plan.design, plan.robot, people));
  const { plan: moon, film, ask } = walkFilm(plan, said);
  scene.play(moon, film, 0);
  scene.rehearse(gl, screen);
  scene.frozen = true;
  const beats = film.beats.map(({ key, start }) => `${key} ${start.toFixed(1)}`);
  const draw = (seconds: number) => {
    gl.info.reset();
    scene.draw(gl, screen, seconds, wide, high);
    const { calls, triangles } = gl.info.render;
    return { calls, triangles, programs: gl.info.programs?.length };
  };
  const lab = {
    scene,
    plan,
    said,
    ask,
    beats,
    end: endMoonwalk(plan, said),
    go(key: string, share: number, which = 0) {
      const beat = scene.film?.beats.filter((one) => one.key === key)[which];
      if (!beat) return null;
      scene.show(beat.start + beat.lasts * share);
      const began = performance.now();
      return { ...draw(0), ms: Math.round(performance.now() - began) };
    },
  };
  Object.assign(window, { lab });
}

if (canvas && root) {
  if (view === 'moon')
    await pictures(new WebGLRenderer({ canvas, antialias: false, depth: false }));
  else {
    const stage = new LandStage(canvas);
    await stage.load();
    await stage.whole();
    useLand.setState({ loaded: true, dark: false });
    const company = startCompany('Field Works', 'normal', 1);
    company.capsule = { design, dummy: [3], escape: [] };
    company.astronauts = {
      ...corpsOf(company),
      crew: people.map((one) => ({ ...newAstronaut(one, []), tests: 1 })),
    };
    company.day = 2310;
    if (view === 'end' || view === 'wall') bookMoonwalk(company, plan, endMoonwalk(plan, said));
    useAgency.setState({ company, title: null });
    const lab: Record<string, unknown> = { stage, plan, said, end: endMoonwalk(plan, said) };
    if (view === 'shore') {
      const film = await crewScene(stage, design, people);
      film.startHome(shoreFilm(plan, said));
      film.frozen = true;
      await stage.host(async (gl, screen) => {
        if (wish.has('warm')) await film.rehearse(gl, screen);
        return film;
      });
      lab['beats'] = film.film?.beats.map(({ key }) => key);
      lab['go'] = (key: string, share: number) => {
        const beat = film.film?.beats.find((one) => one.key === key);
        if (beat) film.show(beat.start + beat.lasts * share);
        return beat ? key : null;
      };
    }
    Object.assign(window, { lab });
    if (view === 'wall') {
      const { default: Wall } = await import('../crew/MoonwalkWall.tsx');
      const { moonwalk } = company;
      createRoot(root).render(
        <div className="agency absolute inset-x-10 top-10">
          <ul className="wall-photos">{moonwalk && <Wall memory={moonwalk} />}</ul>
        </div>,
      );
    }
    if (view === 'play' || view === 'end') {
      const page = await (view === 'end' ? import('./MoonEnd.tsx') : import('./OwnMoonwalk.tsx'));
      const props = {
        stage,
        report: { phase: { kind: 'moonwalk', plan, choices: said, end: null } },
        onAnswer: (choice: string) => (lab['said'] = [...(lab['said'] as string[]), choice]),
        onDone: () => {
          // The booking comes after the film, as in the game, and then the last page.
          bookMoonwalk(company, plan, endMoonwalk(plan, lab['said'] as string[]));
          useAgency.setState({ company: { ...company } });
          if (company.moonwalk) show(true);
          else lab['done'] = true;
        },
        onClose: () => (lab['done'] = true),
      };
      const Page = page.default as FunctionComponent<typeof props>;
      // It is the same one that the page asks for a moment later.
      if (view === 'play') void moonwalkScene(stage, plan).then((scene) => (lab['scene'] = scene));
      const { default: End } = await import('./MoonEnd.tsx');
      const place = createRoot(root);
      const show = (last: boolean) =>
        place.render(
          <div className="agency">
            {last ? <End onClose={() => (lab['done'] = true)} /> : <Page {...props} />}
          </div>,
        );
      show(false);
    }
  }
}
