export interface Credit {
  readonly what: string;
  readonly who: string;
  readonly links: readonly { readonly label: string; readonly url: string }[];
}

export const CREDITS: readonly Credit[] = [
  {
    what: 'Earth by day and its clouds',
    who: 'NASA, Blue Marble. Cloud image by Reto Stöckli, NASA Goddard Space Flight Center. Made smaller for the game.',
    links: [
      {
        label: 'Day',
        url: 'https://science.nasa.gov/earth/earth-observatory/blue-marble-next-generation/base-topography-bathymetry',
      },
      {
        label: 'Clouds',
        url: 'https://science.nasa.gov/earth/earth-observatory/the-blue-marble-true-color-global-imagery-at-1km-resolution/',
      },
    ],
  },
  {
    what: 'Clouds off Ireland, in the launch film and the first view of the flight',
    who: 'Image courtesy Jeff Schmaltz, MODIS Land Rapid Response Team at NASA GSFC. Bent to fit the map.',
    links: [
      {
        label: 'Source',
        url: 'https://science.nasa.gov/earth/earth-observatory/complex-clouds-off-ireland-8333',
      },
    ],
  },
  {
    what: 'The storm below the engine burn',
    who: 'Image courtesy Jesse Allen, NASA’s Earth Observatory, based on data from the MODIS Rapid Response Team. The real storm was off Iceland on 5 June 2004; the game shows it over eastern Europe.',
    links: [
      {
        label: 'Source',
        url: 'https://science.nasa.gov/earth/earth-observatory/low-pressure-system-off-iceland-13292/',
      },
    ],
  },
  {
    what: 'Stars',
    who: 'The Hipparcos catalogue by ESA, as prepared by Olaf Frohn for d3-celestial, under the BSD License.',
    links: [{ label: 'Source', url: 'https://github.com/ofrohn/d3-celestial' }],
  },
  {
    what: 'City lights',
    who: 'NASA Earth Observatory, Black Marble 2016. Made smaller and brighter for the game.',
    links: [
      {
        label: 'Source',
        url: 'https://science.nasa.gov/earth/earth-observatory/earth-at-night/maps',
      },
    ],
  },
  {
    what: 'Fonts',
    who: 'IBM Plex by IBM, under the SIL Open Font License. Made smaller for the game, and renamed as the licence asks.',
    links: [{ label: 'Source', url: 'https://github.com/IBM/plex' }],
  },
  {
    what: 'Font of the agency',
    who: 'Archivo by Omnibus-Type, under the SIL Open Font License.',
    links: [{ label: 'Source', url: 'https://github.com/Omnibus-Type/Archivo' }],
  },
  {
    what: 'Fonts of the newspaper',
    who: 'Old Standard by Alexey Kryukov, and UnifrakturMaguntia by j. ‘mach’ wust, under the SIL Open Font License. Made smaller for the game, and the second one renamed as the licence asks.',
    links: [
      { label: 'Old Standard', url: 'https://github.com/akryukov/oldstand' },
      { label: 'UnifrakturMaguntia', url: 'https://unifraktur.sourceforge.net/maguntia.html' },
    ],
  },
  {
    what: 'Tools',
    who: 'React, Three.js, React Three Fiber, Zustand and Tailwind CSS, all under the MIT License.',
    links: [],
  },
];
