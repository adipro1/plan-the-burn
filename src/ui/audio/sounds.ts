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
        [2.832, 0.28479],
      ],
    },
    confirm: {
      loop: false,
      takes: [
        [3.17679, 1.23708],
        [4.47388, 1.23708],
        [5.77096, 1.23708],
      ],
    },
    right: { loop: false, takes: [[7.06804, 1.33208]] },
    wrong: {
      loop: false,
      takes: [
        [8.46012, 0.56796],
        [9.08808, 0.51075],
        [9.65883, 0.51675],
      ],
    },
    open: {
      loop: false,
      takes: [
        [10.23558, 0.49],
        [10.78558, 0.49],
        [11.33558, 0.49],
      ],
    },
    close: {
      loop: false,
      takes: [
        [11.88558, 0.45],
        [12.39558, 0.45],
        [12.90558, 0.45],
      ],
    },
    paper: {
      loop: false,
      takes: [
        [13.41558, 0.84892],
        [14.3245, 0.7906],
        [15.1751, 0.46533],
      ],
    },
    sign: {
      loop: false,
      takes: [
        [15.70044, 0.46671],
        [16.22715, 0.85],
      ],
    },
    stamp: {
      loop: false,
      takes: [
        [17.13715, 1.23146],
        [18.4286, 1.23146],
        [19.72006, 1.23146],
      ],
    },
    coin: {
      loop: false,
      takes: [
        [21.01152, 0.53915],
        [21.61067, 0.92925],
        [22.59992, 0.95],
      ],
    },
    pay: { loop: false, takes: [[23.60992, 1.59731]] },
    spend: {
      loop: false,
      takes: [
        [25.26723, 0.5],
        [25.82723, 0.5],
        [26.38723, 0.44204],
      ],
    },
    note: { loop: false, takes: [[26.88927, 1.26208]] },
    radio: { loop: false, takes: [[28.21135, 0.18]] },
    over: { loop: false, takes: [[28.45135, 0.07]] },
    signal: { loop: false, takes: [[28.58135, 1.5]] },
    weak: { loop: false, takes: [[30.14135, 1.5]] },
    alarm: { loop: false, takes: [[31.70135, 1.16]] },
    hired: { loop: false, takes: [[32.92135, 3.04871]] },
    mission: { loop: false, takes: [[36.03006, 3.90937]] },
    built: { loop: false, takes: [[39.99944, 2.79233]] },
  },
  workshop: {
    'grab-metal': {
      loop: false,
      takes: [
        [0.15, 0.9535],
        [1.1635, 1.0],
        [2.2235, 1.0],
      ],
    },
    'grab-panel': {
      loop: false,
      takes: [
        [3.2835, 1.05],
        [4.3935, 1.01531],
        [5.46881, 1.05],
      ],
    },
    'grab-foil': {
      loop: false,
      takes: [
        [6.57881, 1.2],
        [7.83881, 1.2],
        [9.09881, 1.2],
      ],
    },
    'snap-metal': {
      loop: false,
      takes: [
        [10.35881, 1.23206],
        [11.65088, 1.46504],
        [13.17592, 1.26106],
      ],
    },
    'snap-panel': {
      loop: false,
      takes: [
        [14.49698, 1.24242],
        [15.7994, 1.18881],
        [17.04821, 1.2276],
      ],
    },
    'snap-foil': {
      loop: false,
      takes: [
        [18.33581, 1.70831],
        [20.10413, 1.48075],
        [21.64488, 1.28975],
      ],
    },
    back: {
      loop: false,
      takes: [
        [22.99463, 1.2051],
        [24.25973, 1.27204],
        [25.59177, 1.27231],
      ],
    },
    lever: {
      loop: false,
      takes: [
        [26.92408, 1.03],
        [28.01408, 1.03],
      ],
    },
    release: { loop: false, takes: [[29.10408, 1.14492]] },
    shake: { loop: true, takes: [[30.429, 7.0]] },
    rattle: { loop: true, takes: [[37.669, 5.0]] },
    heat: { loop: true, takes: [[42.909, 9.0]] },
    ping: {
      loop: false,
      takes: [
        [52.029, 1.0],
        [53.089, 1.0],
        [54.149, 1.0],
        [55.209, 1.0],
      ],
    },
    crack: {
      loop: false,
      takes: [
        [56.269, 2.1234],
        [58.4524, 2.01063],
        [60.52302, 1.80167],
        [62.38469, 2.76625],
      ],
    },
    works: {
      loop: false,
      takes: [
        [65.21094, 3.1],
        [68.37094, 3.03158],
        [71.46252, 2.61025],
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
  // Written by scripts/audio/mars.py.
  mars: {
    'mars-wind': { loop: true, takes: [[0.27, 16.0]] },
    'mars-fire': { loop: true, takes: [[16.51, 14.0]] },
    'mars-engine': { loop: true, takes: [[30.75, 13.0]] },
    'mars-creak': { loop: true, takes: [[43.99, 12.0]] },
    'mars-chute': { loop: false, takes: [[56.11, 3.69302]] },
    'mars-lets-go': { loop: false, takes: [[59.86302, 2.46088]] },
    'mars-stands': { loop: false, takes: [[62.3839, 2.34492]] },
    'mars-lost': { loop: false, takes: [[64.78881, 6.0]] },
  },
} as const;
