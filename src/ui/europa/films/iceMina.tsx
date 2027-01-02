const line = { fill: 'none', strokeLinecap: 'round', strokeLinejoin: 'round' } as const;

/** Everything of her in one outline, for the light that falls on it. */
const COAT = 'M4 104q4-28 31-34l7-3h16l7 3q27 6 31 34z';
const HAIR = 'M50 10q-27 0-28 33-1 22-4 34 7 5 15 3l3-6h28l3 6q8 2 15-3-3-12-4-34-1-33-28-33z';
const FACE = 'M31 42q0-23 19-23t19 23q0 13-5 21-6 10-14 10t-14-10q-5-8-5-21z';
const NECK = 'M41 64v10l9 11 9-11V64z';

/** The fish with a helmet full of water. She drew it when she was eight, and it still hangs there. */
function Fish() {
  return (
    <g transform="translate(150 190) rotate(-5)">
      <path d="M8 14l452-4 3 318-450 5z" fill="#000" opacity=".45" />
      <path d="M0 0l454 5-3 314-448 3z" fill="#f4eedd" />
      <g stroke="#a9c4dc" strokeWidth="1" opacity=".8">
        {Array.from({ length: 15 }, (_, i) => (
          <path key={i} d={`M3 ${String(20 + i * 20)}h447`} />
        ))}
        {Array.from({ length: 22 }, (_, i) => (
          <path key={i} d={`M${String(20 + i * 20)} 3v315`} />
        ))}
      </g>
      <g filter="url(#ice-wax)">
        <g transform="translate(-322 -128) scale(1.28)" {...line}>
          <g stroke="#2f7fd0" strokeWidth="9">
            <path d="M330 262q50-54 122-34 36 12 50 38-24 34-70 38-62 4-102-42z" />
            <path d="M330 262q-30-34-50-32 10 32-2 66 30-2 52-34z" />
            <path
              d="M352 262l34-30M366 274l50-46M384 284l52-52M404 294l54-54M428 298l48-46"
              strokeWidth="7"
              opacity=".85"
            />
          </g>
          <path d="M398 226q8-26 34-24 4 14-6 24" stroke="#1ea05a" strokeWidth="8" />
          <path d="M392 306l-6 34h-20M432 304l2 36h22" stroke="#d9532c" strokeWidth="9" />
          <circle cx="478" cy="256" r="6" fill="#16253d" />
          <path d="M486 280q10 4 16-6" stroke="#16253d" strokeWidth="5" />
          <circle cx="474" cy="262" r="56" stroke="#7fbfe8" strokeWidth="7" />
        </g>
        <g stroke="#f5b400" strokeWidth="8" {...line}>
          <circle cx="66" cy="62" r="24" />
          <path d="M54 52l20 18M60 44l20 20M102 54l14-4M98 84l12 8M66 98v14M34 88l-10 10" />
        </g>
      </g>
      {/* The paper has been folded, carried around and pinned up more than once. */}
      <path d="M226 3l-2 317M1 160l450 4" stroke="#000" strokeOpacity=".1" strokeWidth="4" />
      <circle cx="228" cy="15" r="9" fill="#e0584a" />
      <circle cx="225" cy="12" r="3" fill="#ffb0a4" />
    </g>
  );
}

/** Mina in front of the last button, in its light. She is not smiling, and she is not crying. */
export function IceMina() {
  return (
    <svg
      className="ice-mina"
      viewBox="0 0 1600 900"
      preserveAspectRatio="xMidYMax slice"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="ice-room" x2="0" y2="1">
          <stop offset="0" stopColor="#070d19" />
          <stop offset="1" stopColor="#101c31" />
        </linearGradient>
        <radialGradient id="ice-red" gradientUnits="userSpaceOnUse" cx="42" cy="116" r="84">
          <stop offset="0" stopColor="#ff7a55" stopOpacity=".95" />
          <stop offset=".42" stopColor="#e0553c" stopOpacity=".55" />
          <stop offset="1" stopColor="#7a2a2a" stopOpacity="0" />
        </radialGradient>
        <linearGradient
          id="ice-cool"
          gradientUnits="userSpaceOnUse"
          x1="84"
          y1="20"
          x2="52"
          y2="34"
        >
          <stop offset="0" stopColor="#6fb4ff" stopOpacity=".8" />
          <stop offset="1" stopColor="#6fb4ff" stopOpacity="0" />
        </linearGradient>
        <radialGradient id="ice-pool" gradientUnits="userSpaceOnUse" cx="1000" cy="960" r="900">
          <stop offset="0" stopColor="#ff6a48" stopOpacity=".34" />
          <stop offset="1" stopColor="#ff6a48" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="ice-hair" x2="0" y2="1">
          <stop offset="0" stopColor="#4d3020" />
          <stop offset="1" stopColor="#2a180f" />
        </linearGradient>
        <filter id="ice-soft" x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="26" />
        </filter>
        <filter id="ice-wax">
          <feTurbulence type="fractalNoise" baseFrequency=".5" numOctaves="2" result="grain" />
          <feColorMatrix
            in="grain"
            type="matrix"
            values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 -5 0 3.700"
            result="holes"
          />
          <feComposite in="SourceGraphic" in2="holes" operator="in" />
        </filter>
        <clipPath id="ice-her">
          <path d={COAT} />
          <path d={HAIR} />
          <path d={NECK} />
          <path d={FACE} />
          <path d="M23.5 42h6.5v14h-6.5zM70 42h6.5v14h-6.5z" />
        </clipPath>
      </defs>
      <path d="M0 0h1600v900H0z" fill="url(#ice-room)" />
      {/* The screens and lamps of the room, far out of focus. */}
      <g filter="url(#ice-soft)" opacity=".7">
        <path d="M1210 110h330v190h-330z" fill="#1d5796" />
        <path d="M700 60h250v130H700z" fill="#163f70" />
        <circle cx="1290" cy="430" r="24" fill="#ffb25a" />
        <circle cx="1480" cy="470" r="18" fill="#43d692" />
        <circle cx="690" cy="330" r="17" fill="#ffb25a" />
      </g>
      <Fish />
      <path d="M0 0h1600v900H0z" fill="#0a1426" opacity=".36" />
      <path d="M0 0h1600v900H0z" fill="url(#ice-pool)" />
      <g className="ice-mina-breath">
        <g transform="translate(610 92) scale(8.100)" strokeLinecap="round" strokeLinejoin="round">
          <path d={HAIR} fill="url(#ice-hair)" />
          <path d={COAT} fill="#f2b632" />
          <path
            d="M50 88v16M22 84q-3 10-3 20M78 84q3 10 3 20"
            stroke="#c98d1c"
            {...line}
            strokeWidth="1"
          />
          <path d={NECK} fill="#b87a57" />
          <path d="M41 69q9 9 18 0v5q-9 8-18 0z" fill="#8c5437" opacity=".55" />
          <path d="M41 69l9 16-10 11-13-22zM59 69l-9 16 10 11 13-22z" fill="#d99a20" />
          <path d={FACE} fill="#d79c76" />
          <path d="M62 30q5 12 1 28-3 9-9 14 10-3 14-16 4-17-1-26z" fill="#b97b57" opacity=".4" />
          {/* Her hair falls to both sides. Single strands have come loose. */}
          <path
            d="M29 47q-1-27 21-28 22 1 21 28-2-3-3-9-10-3-16-13-7 11-20 14-1 5-3 8z"
            fill="#3f2618"
          />
          <g stroke="#6b4630" {...line} strokeWidth=".5" opacity=".55">
            <path d="M52 20q-8 11-20 15M53 19q-10 8-20 11M54 20q5 10 14 14M55 19q7 7 13 9M25 46q-1 18-3 28M28 52q0 14-3 25M75 46q1 18 3 28M72 52q0 14 3 25" />
          </g>
          <path d="M33 41q-2 8 1 15M67 41q2 9-1 16" stroke="#3f2618" {...line} strokeWidth=".8" />
          {/* She looks down at the button. */}
          <g stroke="#3b2416" {...line} strokeWidth="1.700">
            <path d="M36.800 42.600q3.500-3 8.800-3M54.400 39.600q5.300 0 8.800 3" />
          </g>
          <g className="ice-mina-eyes">
            <path
              d="M36.600 48.200q4.700 2 9.300.2-1.800 4-4.800 4-3 0-4.500-4.200zM54.100 48.400q4.600 1.800 9.300-.2-1.500 4.200-4.500 4.200-3 0-4.800-4z"
              fill="#f3e6dc"
            />
            <path
              d="M39 49q2.600.7 4.800.3-.3 3.100-2.500 3.100T39 49zM56.200 49.300q2.200.4 4.800-.3-.1 3.400-2.300 3.400t-2.500-3.100z"
              fill="#2a1a12"
            />
            <circle cx="40.700" cy="51" r=".5" fill="#ff9d84" />
            <circle cx="57.900" cy="51" r=".5" fill="#ff9d84" />
          </g>
          <path
            d="M36 47.700q5 2.600 10 .5M54 48.200q5 2.100 10-.5M36 47.700l-1.400-.3M64 47.700l1.400-.3"
            stroke="#24140c"
            {...line}
            strokeWidth="1.200"
          />
          <path
            d="M37.300 45.800q4-1.700 8 .4M54.700 46.200q4-2.100 8-.4"
            stroke="#a9694a"
            {...line}
            strokeWidth=".7"
          />
          <path
            d="M49.600 51q-1.800 4.600-1.200 6 1.600 1 3.200.1"
            stroke="#a9694a"
            {...line}
            strokeWidth="1"
          />
          <path
            d="M45.600 63.300q4.400 1.500 8.800-.1"
            stroke="#8a4034"
            {...line}
            strokeWidth="1.400"
          />
          <path d="M48 66q2.200.8 4.400 0" stroke="#b47650" {...line} strokeWidth=".8" />
          <g fill="#b06f4c">
            <circle cx="38" cy="55" r=".6" />
            <circle cx="40.500" cy="56.500" r=".7" />
            <circle cx="43" cy="55.300" r=".5" />
            <circle cx="57" cy="55.300" r=".5" />
            <circle cx="59.500" cy="56.500" r=".7" />
            <circle cx="62" cy="55" r=".6" />
          </g>
          {/* The headset that somebody has lent her years ago. */}
          <path d="M27 46q-3-33 23-33t23 33" stroke="#2f6fb0" {...line} strokeWidth="2.600" />
          <rect x="23.500" y="42" width="6.500" height="14" rx="3" fill="#2f6fb0" />
          <rect x="70" y="42" width="6.500" height="14" rx="3" fill="#2f6fb0" />
          <path d="M27 56q1 11 15 11.500" stroke="#2f6fb0" {...line} strokeWidth="1.300" />
          <rect x="40.500" y="66" width="4.600" height="2.600" rx="1.300" fill="#1c3f66" />
          {/* The room is dark. The button shines from below, and a screen from behind. */}
          <g clipPath="url(#ice-her)">
            <path
              d="M0 0h100v110H0z"
              fill="#1b2a4a"
              style={{ mixBlendMode: 'multiply' }}
              opacity=".56"
            />
            <g className="ice-mina-light">
              <path
                d="M0 0h100v110H0z"
                fill="url(#ice-red)"
                style={{ mixBlendMode: 'color-dodge' }}
                opacity=".5"
              />
              <path
                d="M0 0h100v110H0z"
                fill="url(#ice-red)"
                style={{ mixBlendMode: 'soft-light' }}
              />
            </g>
            <path
              d="M0 0h100v110H0z"
              fill="url(#ice-cool)"
              style={{ mixBlendMode: 'screen' }}
              opacity=".22"
            />
          </g>
        </g>
      </g>
    </svg>
  );
}
