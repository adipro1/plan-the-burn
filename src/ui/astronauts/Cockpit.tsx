import type { Situation } from '../../data/company/astronauts.ts';
import { astronautText } from '../../text/astronauts.ts';

const line = { fill: 'none', strokeLinecap: 'round', strokeLinejoin: 'round' } as const;

/** What the round window shows. The simulator can do everything. */
function View({ trouble }: { trouble: Situation | null }) {
  const down = trouble === 'return';
  const wet = trouble === 'splash';
  return (
    <>
      <path d="M-20-40h400v340H-20Z" fill={down ? '#ff8a3d' : wet ? '#1f8fc4' : '#0a1322'} />
      {down && (
        <g className="view-fire">
          <path
            d="M0 240C40 120 80 200 120 90 150 190 190 120 220 60 250 170 300 110 360 240Z"
            fill="#ffcf5a"
          />
          <path
            d="M40 240c40-80 60-20 100-110 30 90 60 20 90-20 30 90 60 50 90 130Z"
            fill="#fff3c4"
          />
        </g>
      )}
      {wet && (
        <g className="view-sea">
          <path d="M-40 90q30-20 60 0t60 0 60 0 60 0 60 0 60 0 60 0v170H-40Z" fill="#14618f" />
          <path
            d="M-40 90q30-20 60 0t60 0 60 0 60 0 60 0 60 0 60 0"
            stroke="#cdeeff"
            strokeWidth="6"
            {...line}
          />
        </g>
      )}
      {!down && !wet && (
        <g className="view-stars">
          <g fill="#f4f7fb">
            {STARS.map(([x, y, r]) => (
              <circle key={`${String(x)} ${String(y)}`} cx={x} cy={y} r={r} />
            ))}
          </g>
          <circle cx="180" cy="420" r="270" fill="#2f7fc4" />
          <path
            d="M60 190c50-26 110-32 170-28M150 214c40-10 90-10 140 6"
            stroke="#fff"
            strokeOpacity=".75"
            strokeWidth="9"
            {...line}
          />
          <path d="M90 230c20-30 60-30 74-12l-20 40H90Z" fill="#5f8b3e" />
          {trouble === 'dock' && (
            <g className="view-ship">
              <path d="M150 70h60v64h-60Z" fill="#dfe7ef" />
              <path d="M190 70h20v64h-20Z" fill="#b3c2d2" />
              <circle cx="180" cy="102" r="16" fill="#16253d" />
              <path d="M180 90v24M168 102h24" stroke="#ffb71b" strokeWidth="3" />
              <path d="M84 88h60v26H84ZM216 88h60v26h-60Z" fill="#2f5fa8" />
              <path d="M104 88v26M124 88v26M236 88v26M256 88v26" stroke="#5cc0ff" strokeWidth="2" />
            </g>
          )}
        </g>
      )}
    </>
  );
}
const STARS = [
  [30, 40, 1.8],
  [70, 90, 1.2],
  [110, 30, 1.5],
  [150, 60, 1.1],
  [200, 26, 1.9],
  [240, 80, 1.3],
  [290, 40, 1.6],
  [330, 96, 1.4],
  [60, 140, 1.4],
  [310, 150, 1.2],
] as const;

/** The inside of the simulator: a window, a wall full of lamps, and a clock that runs out. */
export function Cockpit({
  trouble,
  left,
  aim,
}: {
  trouble: Situation | null;
  /** Shares of the whole time: what is left, and what the offer under the hand would take. */
  left: number;
  aim: number;
}) {
  return (
    <>
      <svg
        className="cockpit"
        viewBox="0 0 1280 712"
        preserveAspectRatio="xMidYMin slice"
        aria-hidden="true"
      >
        <path d="M0 0h1280v712H0Z" fill="#22344f" />
        <path d="M0 0h1280v60C900 20 380 20 0 60Z" fill="#1a2a42" />
        <path d="M0 430C300 380 980 380 1280 430v282H0Z" fill="#16253d" />
        {[0, 1].map((side) => (
          <g key={side} transform={side ? 'translate(1280 0) scale(-1 1)' : undefined}>
            <path d="M0 90L330 120v230L0 400Z" fill="#2c4263" />
            <path d="M0 90L330 120v8L0 99ZM0 392l330-49v7L0 401Z" fill="#3d5a85" />
            <path d="M40 130l96 8v80l-96 4Z" fill="#0f1c30" />
            <path
              className="cockpit-graph"
              d="M50 196l14-18 14 10 16-34 14 26 18-12"
              stroke="#43d692"
              strokeWidth="4"
              {...line}
            />
            <path d="M160 142l140 11v52l-140 3Z" fill="#1b2d49" />
            {[0, 1, 2, 3, 4].map((x) => (
              <circle
                key={x}
                className="cockpit-lamp"
                style={{ animationDelay: `${String(((x * 7 + side * 3) % 5) * 0.23)}s` }}
                cx={180 + x * 25}
                cy={170 + x * 1.5}
                r="7"
                fill="#ff6251"
              />
            ))}
            <g stroke="#8fa2b8" strokeWidth="5" {...line}>
              <path d="M50 262v26M76 260v26M102 258v26M128 256v26M154 254v26M180 252v24M206 250v24M232 248v24M258 246v24M284 244v22" />
            </g>
            <path d="M46 318l250-24v26L46 350Z" fill="#1b2d49" />
            <path
              d="M58 330l60-6M136 322l60-6M214 314l66-7"
              stroke="#5cc0ff"
              strokeWidth="6"
              {...line}
            />
          </g>
        ))}
        <circle cx="640" cy="138" r="132" fill="#3d5a85" />
        <circle cx="640" cy="138" r="117" fill="#dfe7ef" />
        {[0, 45, 90, 135, 180, 225, 270, 315].map((turn) => (
          <circle
            key={turn}
            cx={640 + 124.5 * Math.cos((turn * Math.PI) / 180)}
            cy={138 + 124.5 * Math.sin((turn * Math.PI) / 180)}
            r="4"
            fill="#16253d"
          />
        ))}
        <clipPath id="cockpit-pane">
          <circle cx="640" cy="138" r="104" />
        </clipPath>
        <g clipPath="url(#cockpit-pane)">
          <g transform="translate(478 30) scale(0.9)">
            <View trouble={trouble} />
          </g>
          <path
            d="M556 92c20-36 58-50 92-46"
            stroke="#fff"
            strokeOpacity=".3"
            strokeWidth="10"
            {...line}
          />
        </g>
      </svg>
      <div className="exam-air" data-low={left < 0.3 || undefined}>
        <span>{astronautText.exam.left}</span>
        <i>
          <b style={{ transform: `scaleX(${String(left)})` }} />
          {aim > 0 && (
            <u
              style={{
                left: `${String(Math.max(0, left - aim) * 100)}%`,
                width: `${String(Math.min(aim, left) * 100)}%`,
              }}
            />
          )}
        </i>
      </div>
      {trouble === 'smoke' && (
        <div className="exam-smoke" aria-hidden="true">
          {Array.from({ length: 9 }, (_, i) => (
            <i
              key={i}
              style={{ left: `${String((i * 37) % 100)}%`, animationDelay: `${String(-i * 1.3)}s` }}
            />
          ))}
        </div>
      )}
      {trouble === 'dark' && <div className="exam-dark" aria-hidden="true" />}
      {trouble === 'leak' && (
        <div className="exam-leak" aria-hidden="true">
          {Array.from({ length: 12 }, (_, i) => (
            <i
              key={i}
              style={{ top: `${String((i * 29) % 90)}%`, animationDelay: `${String(-i * 0.17)}s` }}
            />
          ))}
        </div>
      )}
    </>
  );
}
