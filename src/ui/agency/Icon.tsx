/** Solid signs in two tones: the second one is lighter, so the shapes stay clear when small. */
const ICONS = {
  jobs: (
    <>
      <path d="M6 5h20v23l-5-3-5 3-5-3-5 3z" opacity="0.45" />
      <path d="M16 8.5l2.2 4.5 5 .7-3.600 3.500.85 4.950L16 19.800l-4.450 2.350.85-4.950-3.600-3.500 5-.7z" />
    </>
  ),
  craft: (
    <>
      <path d="M2 13h7v8H2zM23 13h7v8h-7z" opacity="0.45" />
      <path d="M9 16.200h2v1.600H9zM21 16.200h2v1.600h-2zM11 11h10v12H11zM15.200 7h1.600v4h-1.600zM10 4.500c1.500 2.600 10.500 2.600 12 0-1 5-11 5-12 0zM14 23h4l1.500 4h-7z" />
    </>
  ),
  rocket: (
    <>
      <path d="M11 13l-6 7v7l6-4zM21 13l6 7v7l-6-4z" opacity="0.45" />
      <path d="M16 1.500c4 3.500 6 8 6 13.500 0 3-.5 6-1.300 8.500h-9.400C10.500 21 10 18 10 15c0-5.500 2-10 6-13.500zM16 10a3 3 0 10.1 0zM12.800 25h6.400L16 31z" />
    </>
  ),
  build: (
    <>
      <path d="M3 15l13-9 13 9v13H3z" opacity="0.45" />
      <path d="M10 17h12v11h-2.500v-2.500h-7V28H10zm2.500 2.200v1.300h7v-1.300zm0 3v1.300h7v-1.300zM16 3l15 10.400-1.600 2.300L16 6.400 2.600 15.700 1 13.400z" />
    </>
  ),
  people: (
    <>
      <path
        d="M21 9a4.500 4.500 0 11-.1 0zM22 19c5 0 8 3.500 8 9h-7c0-4-1-6.500-3-8.300z"
        opacity="0.45"
      />
      <path d="M5.500 11a6.500 6.500 0 0113 0h1.500v2h-1.700a6.300 6.300 0 01-12.600 0H4v-2zM12 20.500c6 0 9 3 9 7.500H3c0-4.500 3-7.500 9-7.500z" />
    </>
  ),
  research: (
    <>
      <path d="M9.500 18.500h13L27 26c1 1.800 0 3-1.800 3H6.800C5 29 4 27.800 5 26z" />
      <path
        d="M10 3h12v2.500h-2V12l7 14c1 1.800 0 3-1.800 3H6.800C5 29 4 27.800 5 26l7-14V5.500h-2z"
        opacity="0.45"
      />
      <circle cx="18" cy="12.500" r="1.500" />
      <circle cx="14.800" cy="9" r="1" />
    </>
  ),
  store: (
    <>
      <path d="M16 3l12 6v14l-12 6-12-6V9z" opacity="0.45" />
      <path d="M16 13.500l12-6 0 2.500-10.800 5.500V29L16 29.500l-1.200-.6V15.500L4 10V7.500zM9 5.500l12 6v4l-2.500 1.300v-4L6.500 6.800z" />
    </>
  ),
  extras: (
    <>
      <path d="M5 14h22v15H5z" opacity="0.45" />
      <path d="M3 9h26v6H3zM14 9h4v20h-4zM16 9c-3-7-11-7-9-1.500C7.500 9 12 9 16 9zM16 9c3-7 11-7 9-1.500-.5 1.500-5 1.500-9 1.500z" />
    </>
  ),
  wall: (
    <>
      <path d="M3 5h26v22H3z" opacity="0.45" />
      <path d="M10 8a5 5 0 11-.1 0zM18 8h8v9h-8zM7 20h7l3 5H4zM22 19.500l1.300 2.200 2.500.5-1.700 1.900.3 2.500-2.400-1-2.400 1 .3-2.500-1.700-1.900 2.500-.5z" />
    </>
  ),
  astronauts: (
    <>
      <path d="M4 30c0-6 4-9 12-9s12 3 12 9z" opacity="0.45" />
      <path
        fillRule="evenodd"
        d="M16 2a11 11 0 110 22 11 11 0 010-22zM10.500 8.500h11a2.500 2.500 0 012.500 2.500v3.500a5.500 5.500 0 01-5.500 5.500h-5A5.500 5.500 0 018 14.500V11a2.500 2.500 0 012.500-2.500z"
      />
    </>
  ),
  station: (
    <>
      <path d="M1 9h7v14H1zM24 9h7v14h-7z" opacity="0.45" />
      <path d="M8 14.500h3v3H8zM21 14.500h3v3h-3zM12.500 7h7l2 3v12l-2 3h-7l-2-3V10zM14.500 2h3v4h-3zM14.500 26h3v4h-3z" />
    </>
  ),
  money: (
    <>
      <circle cx="16" cy="16" r="13" />
      <path
        d="M11 22V10h3l2 4.500 2-4.500h3v12h-2.800v-6.500L16.800 19h-1.600l-1.400-3.500V22z"
        fill="#241500"
      />
    </>
  ),
} as const;

export type IconName = keyof typeof ICONS;

export function Icon({ name, className = 'size-8' }: { name: IconName; className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} fill="currentColor" aria-hidden="true">
      {ICONS[name]}
    </svg>
  );
}
