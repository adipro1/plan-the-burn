/**
 * Mina from the side, with the dot in her eye. Her coat, her hair and the headset are the ones that
 * she has in the room of the ship (`src/ui/europa/draw/Mina.tsx`). The light comes from above right.
 */
const shade = (id: string, light: string, dark: string) => (
  <linearGradient id={id} x1="0.9" y1="0" x2="0.15" y2="0.9">
    <stop offset="0" stopColor={light} />
    <stop offset="0.9" stopColor={dark} />
  </linearGradient>
);

export const MinaLooksUp = () => (
  <svg viewBox="0 0 640 760" aria-hidden="true" className="europa-mina">
    <defs>
      {shade('mina-skin', '#e0a680', '#7d5146')}
      {shade('mina-coat', '#e6ab34', '#6b4a2a')}
      {shade('mina-hair', '#58371f', '#1d1315')}
      {shade('mina-blue', '#4484c6', '#1b3c66')}
    </defs>
    {/* The hair that falls down her back. */}
    <path
      d="M196 250C118 300 96 420 92 520c-2 62 8 112 22 142 52 10 118 0 158-26 6-90 10-180 34-250z"
      fill="url(#mina-hair)"
    />
    <path
      d="M40 760c6-112 62-176 160-204 44-12 82-16 124-8 92 18 148 86 168 212z"
      fill="url(#mina-coat)"
    />
    <path
      d="M196 556c-18 62-22 130-18 204M372 566c26 60 36 126 36 194"
      stroke="#4f351f"
      strokeWidth="5"
      fill="none"
      opacity=".45"
    />
    <path
      d="M214 380c0 100-10 146-30 178 46 42 118 44 156 8-16-28-26-62-28-106v-90z"
      fill="url(#mina-skin)"
    />
    <path d="M214 430c34 58 66 74 101 74-2-18-3-34-3-60z" fill="#5f3a35" opacity=".4" />
    <path d="M164 556c40 62 152 76 204 4l20 20c-50 82-194 78-242 0z" fill="#d99a20" />
    <path d="M164 556c40 62 152 76 204 4l6 6c-54 74-170 62-214 2z" fill="#7a5222" opacity=".6" />
    {/* The headset hangs around her neck. */}
    <path
      d="M172 524c-34 48 18 92 96 92s136-34 110-84"
      stroke="url(#mina-blue)"
      strokeWidth="19"
      fill="none"
      strokeLinecap="round"
    />
    <rect
      x="346"
      y="492"
      width="44"
      height="76"
      rx="19"
      transform="rotate(-16 368 530)"
      fill="url(#mina-blue)"
    />
    <rect
      x="378"
      y="500"
      width="15"
      height="58"
      rx="7"
      transform="rotate(-16 386 530)"
      fill="#16283f"
    />
    {/* Her head, thrown back. */}
    <g transform="translate(0 30) rotate(-21 250 420)">
      <path
        d="M300 148c42 20 62 58 64 96 0 14-3 22 1 33 4 12 15 18 20 28 5 11-7 15-16 17-2 7 6 10 6 17 0 6-7 8-9 11 4 5 7 9 5 15-3 8-10 9-11 17 4 8 5 18 0 28-8 16-24 26-44 28-38 4-72-12-96-38l-40-130z"
        fill="url(#mina-skin)"
      />
      {/* A thin line of light along her face. */}
      <path
        d="M352 204c8 16 12 28 12 40 0 14-3 22 1 33 4 12 15 18 20 28"
        stroke="#ffe2c0"
        strokeWidth="5"
        fill="none"
        strokeLinecap="round"
        opacity=".8"
      />
      <path
        d="M370 353c-12 7-28 6-39-3"
        stroke="#6b332c"
        strokeWidth="6"
        fill="none"
        strokeLinecap="round"
      />
      <path
        d="M318 238c12-10 26-11 38-5"
        stroke="#2c1a12"
        strokeWidth="8"
        fill="none"
        strokeLinecap="round"
      />
      <ellipse cx="338" cy="270" rx="9.500" ry="13" fill="#1d120e" />
      <circle cx="342" cy="263" r="4.600" fill="#fff6e0" />
      <path
        d="M326 258c6-8 18-9 25-3"
        stroke="#2c1a12"
        strokeWidth="4.500"
        fill="none"
        strokeLinecap="round"
      />
      <g fill="#9a5f48">
        <circle cx="322" cy="302" r="3.600" />
        <circle cx="336" cy="309" r="3.600" />
        <circle cx="347" cy="300" r="3.200" />
        <circle cx="326" cy="317" r="3" />
      </g>
      <ellipse cx="318" cy="322" rx="26" ry="17" fill="#d9694f" opacity=".2" />
      {/* Hair, and an ear that looks out of it. */}
      <path
        d="M318 142c-70-46-176-12-196 78-14 66 6 148 40 206 30 20 66 12 82-4-8-40-6-74 2-104 40-18 70-58 76-106 10 12 24 22 40 26-2-40-16-76-44-96z"
        fill="url(#mina-hair)"
      />
      <path
        d="M306 150c-52-26-118-10-148 44M254 322c26-20 52-52 60-92M180 232c-8 54-2 112 16 166"
        stroke="#7a5233"
        strokeWidth="5"
        fill="none"
        strokeLinecap="round"
        opacity=".5"
      />
      <path d="M246 292c-4-24 28-30 34-8 4 20-10 24-12 40-4 14-22 8-20-6z" fill="url(#mina-skin)" />
      <path
        d="M254 292c4-10 16-9 18 2"
        stroke="#7d4a3a"
        strokeWidth="4"
        fill="none"
        strokeLinecap="round"
      />
    </g>
  </svg>
);
