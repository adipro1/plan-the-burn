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
    what: 'Europa and the way to it, in chapter 5',
    who: 'Facts from NASA, names of places from the USGS and the International Astronomical Union. The pictures of Europa are worked out by the game. All planets move in one flat plane here. What the radar sees under the ice is invented, and so is the strange spot on its last picture: nobody knows yet what is down there.',
    links: [
      { label: 'Europa', url: 'https://science.nasa.gov/jupiter/jupiter-moons/europa/' },
      { label: 'Names', url: 'https://planetarynames.wr.usgs.gov/Page/EUROPA/target' },
    ],
  },
  {
    what: 'The map of Mars, in the landing trial',
    who: 'Solar System Scope, based on NASA data, under CC BY 4.0. Packed smaller for the game.',
    links: [
      { label: 'Source', url: 'https://www.solarsystemscope.com/textures/' },
      { label: 'Licence', url: 'https://creativecommons.org/licenses/by/4.0/' },
    ],
  },
  {
    what: 'Wind and wheels on Mars, in the landing trial',
    who: 'Recorded on Mars by the rover Perseverance. Courtesy NASA/JPL-Caltech/LANL/CNES/CNRS/ISAE-Supaero. Cut and filtered for the game.',
    links: [
      {
        label: 'Wind',
        url: 'https://science.nasa.gov/resource/perseverance-rovers-supercam-records-wind-on-mars',
      },
      {
        label: 'Wheels',
        url: 'https://science.nasa.gov/resource/sounds-of-perseverance-mars-rover-driving-sol-16-90-second-highlights/',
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
    what: 'Sound of the launch',
    who: 'NASA, lift-off of Space Shuttle Atlantis on 14 May 2010. Cut and mixed for the game.',
    links: [
      {
        label: 'Source',
        url: 'https://commons.wikimedia.org/wiki/File:STS-132_Liftoff_Space_Shuttle_Atlantis.ogv',
      },
    ],
  },
  {
    what: 'Instruments of the music',
    who: 'Electric piano based on jRhodes3d by Jeffrey Learman, CC BY 4.0. The others by Versilian Studios and Karoryfer Samples, given to everybody (CC0).',
    links: [
      { label: 'jRhodes3d', url: 'https://github.com/sfzinstruments/jlearman.jRhodes3d' },
      { label: 'Versilian', url: 'https://github.com/sgossner/VCSL' },
      { label: 'Karoryfer', url: 'https://sfzinstruments.github.io' },
    ],
  },
  {
    what: 'All other sounds',
    who: 'Kenney, and many recordists on Freesound and OpenGameArt who gave their work to everybody (CC0). The full list is in docs/SOUND.md.',
    links: [
      { label: 'List', url: 'https://github.com/adipro1/mission-horizon/blob/main/docs/SOUND.md' },
      { label: 'Kenney', url: 'https://kenney.nl' },
    ],
  },
  {
    what: 'Tools',
    who: 'React, Three.js, React Three Fiber, Zustand and Tailwind CSS, all under the MIT License.',
    links: [],
  },
];
