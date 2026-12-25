import './smallEarth.css';

/** The radius of the ground in the units of this drawing. */
export const SMALL_EARTH = 58;

/** The Earth from the side as a small drawing, for every picture of a way around it. */
export function SmallEarth() {
  return (
    <>
      <circle r="63" className="earth-air" />
      <circle r="60" className="earth-air" />
      <circle r={SMALL_EARTH} className="earth-ocean" />
      {/* The island with the pad is at the top. */}
      <path
        className="earth-lands"
        d="M-9-56.500c5-1.800 13-1.800 18 0 1 3-3 5-7 4.500s-11-1-11-4.500zM24-40c8-3 17 2 20 9s-3 9-9 8-6 6-11 5-9-7-8-12 3-8 8-10zM36 6c7-2 14 3 13 11s-7 17-14 18-8-7-6-13 1-14 7-16zM-42-24c8-5 18-3 20 4s-5 9-7 15-8 9-14 6-9-9-8-14 4-8 9-11zM-22 14c9-3 20 1 21 9s-6 11-9 17-11 9-17 4-10-12-7-19 6-9 12-11zM6 38c6-2 11 2 10 7s-8 6-12 4-3-9 2-11z"
      />
      <path
        className="earth-night"
        d="M0-58A58 58 0 010 58 74 74 0 000-58z"
        transform="rotate(38)"
      />
    </>
  );
}
