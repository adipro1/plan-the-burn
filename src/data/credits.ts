export interface Credit {
  readonly what: string;
  readonly who: string;
  readonly links: readonly { readonly label: string; readonly url: string }[];
}

export const CREDITS: readonly Credit[] = [
  {
    what: 'Fonts',
    who: 'IBM Plex by IBM, under the SIL Open Font License.',
    links: [{ label: 'Source', url: 'https://github.com/IBM/plex' }],
  },
  {
    what: 'Tools',
    who: 'React, Three.js, React Three Fiber, Zustand and Tailwind CSS, all under the MIT License.',
    links: [],
  },
];
