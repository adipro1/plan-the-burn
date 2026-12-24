/** Where each sound lies in its file, s. Written by scripts/audio/effects.py. */
export const SOUNDS = {
  desk: {
    tap: {
      loop: false,
      takes: [
        [0.15, 0.34],
        [0.55, 0.34],
        [0.95, 0.34],
        [1.35, 0.34],
        [1.75, 0.34],
      ],
    },
    tick: {
      loop: false,
      takes: [
        [2.15, 0.281],
        [2.491, 0.281],
        [2.832, 0.29256],
      ],
    },
    confirm: {
      loop: false,
      takes: [
        [3.18456, 1.23708],
        [4.48165, 1.23708],
        [5.77873, 1.23708],
      ],
    },
    right: { loop: false, takes: [[7.07581, 1.33208]] },
    wrong: {
      loop: false,
      takes: [
        [8.4679, 0.56796],
        [9.09585, 0.51075],
        [9.6666, 0.51675],
      ],
    },
    open: {
      loop: false,
      takes: [
        [10.24335, 0.49],
        [10.79335, 0.49],
        [11.34335, 0.49],
      ],
    },
    close: {
      loop: false,
      takes: [
        [11.89335, 0.45],
        [12.40335, 0.45],
        [12.91335, 0.45],
      ],
    },
    paper: {
      loop: false,
      takes: [
        [13.42335, 0.87892],
        [14.36227, 1.05],
        [15.47227, 0.71533],
      ],
    },
    sign: {
      loop: false,
      takes: [
        [16.2476, 0.85],
        [17.1576, 0.85],
      ],
    },
    stamp: {
      loop: false,
      takes: [
        [18.0676, 1.23146],
        [19.35906, 1.23146],
        [20.65052, 1.23146],
      ],
    },
    coin: {
      loop: false,
      takes: [
        [21.94198, 0.95],
        [22.95198, 0.95],
        [23.96198, 0.95],
      ],
    },
    pay: { loop: false, takes: [[24.97198, 1.59731]] },
    spend: {
      loop: false,
      takes: [
        [26.62929, 0.5],
        [27.18929, 0.5],
        [27.74929, 0.44204],
      ],
    },
    note: { loop: false, takes: [[28.25133, 1.26208]] },
    radio: { loop: false, takes: [[29.57342, 0.18]] },
    over: { loop: false, takes: [[29.81342, 0.07]] },
    signal: { loop: false, takes: [[29.94342, 1.5]] },
    weak: { loop: false, takes: [[31.50342, 1.5]] },
    alarm: { loop: false, takes: [[33.06342, 1.16]] },
    hired: { loop: false, takes: [[34.28342, 3.04871]] },
    mission: { loop: false, takes: [[37.39213, 3.90937]] },
    built: { loop: false, takes: [[41.3615, 2.79233]] },
  },
  workshop: {
    'grab-metal': {
      loop: false,
      takes: [
        [0.15, 1.0],
        [1.21, 1.0],
        [2.27, 1.0],
      ],
    },
    'grab-panel': {
      loop: false,
      takes: [
        [3.33, 1.05],
        [4.44, 1.05],
        [5.55, 1.05],
      ],
    },
    'grab-foil': {
      loop: false,
      takes: [
        [6.66, 1.2],
        [7.92, 1.2],
        [9.18, 1.2],
      ],
    },
    'snap-metal': {
      loop: false,
      takes: [
        [10.44, 1.23206],
        [11.73206, 1.46504],
        [13.2571, 1.26106],
      ],
    },
    'snap-panel': {
      loop: false,
      takes: [
        [14.57817, 1.24242],
        [15.88058, 1.18881],
        [17.1294, 1.2276],
      ],
    },
    'snap-foil': {
      loop: false,
      takes: [
        [18.417, 1.70831],
        [20.18531, 1.48075],
        [21.72606, 1.28975],
      ],
    },
    back: {
      loop: false,
      takes: [
        [23.07581, 1.2051],
        [24.34092, 1.27204],
        [25.67296, 1.27231],
      ],
    },
    lever: {
      loop: false,
      takes: [
        [27.00527, 1.03],
        [28.09527, 1.03],
      ],
    },
    release: { loop: false, takes: [[29.18527, 1.14492]] },
    shake: { loop: true, takes: [[30.51019, 7.0]] },
    rattle: { loop: true, takes: [[37.75019, 5.0]] },
    heat: { loop: true, takes: [[42.99019, 9.0]] },
    ping: {
      loop: false,
      takes: [
        [52.11019, 1.0],
        [53.17019, 1.0],
        [54.23019, 1.0],
        [55.29019, 1.0],
      ],
    },
    crack: {
      loop: false,
      takes: [
        [56.35019, 2.1234],
        [58.53358, 2.01063],
        [60.60421, 1.80167],
        [62.46588, 2.76625],
      ],
    },
    works: {
      loop: false,
      takes: [
        [65.29213, 3.1],
        [68.45213, 3.03158],
        [71.54371, 2.61025],
      ],
    },
  },
  land: {
    surf: { loop: true, takes: [[0.27, 24.0]] },
    crickets: { loop: true, takes: [[24.51, 12.0]] },
    gull: {
      loop: false,
      takes: [
        [36.63, 2.851],
        [39.541, 2.9],
        [42.501, 2.36952],
        [44.93052, 4.19998],
      ],
    },
    bird: {
      loop: false,
      takes: [
        [49.1905, 2.45377],
        [51.70427, 2.18873],
        [53.953, 3.16475],
        [57.17775, 3.59317],
      ],
    },
    murmur: { loop: true, takes: [[60.95092, 22.0]] },
    applause: {
      loop: false,
      takes: [
        [83.07092, 8.5],
        [91.63092, 7.5],
      ],
    },
    cheer: {
      loop: false,
      takes: [
        [99.19092, 8.0],
        [107.25092, 7.2],
      ],
    },
    gasp: { loop: false, takes: [[114.51092, 4.55069]] },
    ooh: {
      loop: false,
      takes: [
        [119.1216, 5.80533],
        [124.98694, 5.61671],
        [130.66365, 5.15092],
      ],
    },
    firework: {
      loop: false,
      takes: [
        [135.87456, 3.72373],
        [139.65829, 4.50325],
        [144.22154, 3.84258],
        [148.12412, 3.93575],
        [152.11987, 3.09285],
        [155.27273, 4.6],
      ],
    },
    building: {
      loop: false,
      takes: [
        [159.93273, 3.56771],
        [163.56044, 3.41023],
        [167.03067, 3.55577],
      ],
    },
    splash: { loop: false, takes: [[170.64644, 4.58517]] },
  },
  launch: {
    roar: { loop: true, takes: [[0.27, 15.8]] },
    crackle: { loop: true, takes: [[16.31, 13.3]] },
    flame: { loop: true, takes: [[29.85, 11.3]] },
    deep: { loop: true, takes: [[41.39, 13.1]] },
    far: { loop: true, takes: [[54.73, 8.6]] },
    valves: { loop: false, takes: [[63.45, 3.53077]] },
    ignite: { loop: false, takes: [[67.04077, 3.05296]] },
    blast: {
      loop: false,
      takes: [
        [70.15373, 7.29427],
        [77.508, 8.62815],
      ],
    },
    'blast-slow': { loop: false, takes: [[86.19615, 12.74921]] },
    'blast-far': { loop: false, takes: [[99.00535, 12.94402]] },
    parting: { loop: false, takes: [[112.00938, 1.04902]] },
    control: { loop: false, takes: [[113.1184, 5.8]] },
  },
  film: {
    win: { loop: false, takes: [[0.15, 11.2271]] },
    half: { loop: false, takes: [[11.4371, 8.1671]] },
    loss: { loop: false, takes: [[19.66421, 10.954]] },
    count: { loop: false, takes: [[30.67821, 6.97163]] },
    hold: { loop: true, takes: [[37.82983, 32.0]] },
    trouble: { loop: true, takes: [[70.06983, 16.0]] },
  },
} as const;
