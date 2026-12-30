# Sound

A small agency by the sea, played by real things: a felt piano, a guitar, a harp, wood, metal, coins,
and one very loud rocket. Everything is a recording, with two exceptions: the sounds
that computers make in reality (the beep of the radio, the signal of a satellite, the alarm), and the push of
air pressure under each snap of the engines.

## Direction

- **One tune.** A step up, a second one, a leap, and a soft landing: A D E A, F sharp. It is the melody of
  the day, one riff of the workshop, the count before the launch, the party, and every short sting. The win
  plays all of it, the loss turns it upside down, a new job plays its first three steps.
- **Few players, much room.** Two or three instruments at once, humanised timing, real recorded notes, long
  pauses between two pieces: 45 to 95 seconds on the land, 60 to 120 in the workshop. Day, night and
  workshop have at least two pieces each, and half of them do without the tune, so that nobody tires of it.
- **The launch belongs to the engines.** The count leads into the ignition, then there is no music until the
  engines stop. Where there is no air there is no sound, only music and radio. A launch must crackle: single
  steep snaps over the roar, not noise.
- **Never quite dead.** On the pages after a flight the sea comes through the window and somebody plays a few
  notes on a piano. High up in space the same piano follows the piece for the orbit.
- **The land is quiet.** Surf comes and goes and is hardly there. A gull or a hammer now and then, some
  crickets at night. The guests of a launch talk for 10 to 20 seconds and then look at the sea again.
  Never a carpet of noise.
- **One family of small sounds.** Panels are cards on a table, buttons are the switches of an instrument
  panel, the main button is two notes of the tune on wood, a job is a stamp. All stand in the same small
  room. Parts sound of what they are made of: metal, panel, foil.
- **Honest.** On the land the engines are heard nine seconds late. High tones and crackle go first with
  distance and thin air. Captions are read, not spoken, so the music makes no room for a voice.
- **Good on one speaker.** No sound loses more than 1.5 dB when left and right come together; low tones come
  from the middle.

What we listened to and read about before: the campfire instruments and shared themes of
[Outer Wilds](https://www.gamedeveloper.com/audio/everything-but-lost-exploring-the-mesmerising-musical-legacy-of-outer-wilds),
the tactile and pitched feedback of
[Mini Motorways](https://www.gamedeveloper.com/design/turning-road-noise-into-music-mini-motorways), and
recordings of real launches (Shuttle STS-132 and others): roar, then crackle, then deep rumble.

## How it works

`src/ui/audio` holds everything. Screens only call `play('snap')` from `play.ts`.

| File                                 | What it does                                                                          |
| ------------------------------------ | ------------------------------------------------------------------------------------- |
| `mix.ts`                             | the rules as plain sums: which scene, how loud, how long a pause. Tested              |
| `engine.ts`                          | one audio context, four buses (music, effects, surroundings, radio), limiter, loading |
| `useSound.ts`                        | looks at the state a few times a second and tells the others                          |
| `music.ts`                           | which piece plays, crossfades, pauses. A piece that was interrupted goes on later     |
| `flight.ts`, `bench.ts`, `around.ts` | the launch, the test bench, the land                                                  |
| `sounds.ts`                          | where each sound lies in its file. Written by the script                              |
| `SoundSettings.tsx`                  | the sliders in the settings                                                           |

Sound starts with the first click. `desk.mp3` comes first (about 305 KB), the other groups when they are
needed; launch and stings give their memory back afterwards. Long pieces are streamed. MP3 plays in every
browser. A knock at the start of each file shows how far a browser shifts it.

## Mix targets

At the default volume, measured in the running game. Loudness is momentary (0.4 s) unless noted.

| What                                  | Target                                           |
| ------------------------------------- | ------------------------------------------------ |
| Music on the land, over a whole piece | -28 LUFS, night 1 to 2 lower                     |
| Land without music                    | below -45 LUFS                                   |
| Buttons                               | -36 to -30                                       |
| A part locks in                       | -24 to -20                                       |
| Stings                                | -22 to -17                                       |
| Workshop bench at full lever          | -24 to -20                                       |
| Alarm, once                           | below -30, a sign and not a siren                |
| Launch, close                         | -18 to -15, skewness above 0.3, kurtosis above 2 |
| Pushes over the roar, median fall     | 0.4 ms or more, in every 4 s                     |
| The tune of a piece                   | 1 to 3 dB above the loudest player around it     |
| A click and its sound                 | the body of the sound within 60 ms               |
| Launch, from the land                 | -22 to -17                                       |
| Explosion                             | -14 to -11, the loudest of all                   |
| Result pages                          | -40 to -32, never silent                         |
| Everything                            | true peak below 0 dB, mono loss below 1.5 dB     |

On 30 December 2026 every recording was measured on its own (loudest 0.4 s, share between 2.5 and 6 kHz). What
beeped, hissed or burst too loudly was turned down in `trim` in `mix.ts`: the alarm by 7.5 dB, the bang by 2,
the ignition and the cheers by 3, coins and paper by 2 to 3. The loose parts on the shaking table lost 7 dB and
their hiss above 5 kHz. The crackle of the engines lost 2 dB. Nobody has judged this by ear yet.

## Making the files again

The recordings are not in this repository (about 5 GB). With them under `SAMPLES`:

```
python3 scripts/audio/music.py           # every piece, or name some
python3 scripts/audio/effects.py         # the groups, and src/ui/audio/sounds.ts
python3 scripts/audio/balance.py         # is the tune louder than the players around it?
python3 scripts/audio/measure.py --loop --sheet out.png file.wav
ffmpeg -i day.wav -ar 32000 -c:a libmp3lame -abr 1 -b:a 56k public/audio/music/day.mp3
```

## Mars

`scripts/audio/mars.py` makes `mars.mp3` from the finished files of the game and two recordings that the
rover Perseverance made on Mars. A microphone on board hears everything through metal and thin air, so it is
low and soft. At the end the engines go, and only the real wind of Mars is left.

| Used for            | Recording                                                                                                                                 | By                                           |
| ------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------- |
| wind                | [SuperCam, sol 4, 22 February 2021](https://science.nasa.gov/resource/perseverance-rovers-supercam-records-wind-on-mars)                  | NASA/JPL-Caltech/LANL/CNES/CNRS/ISAE-Supaero |
| ropes and touchdown | [Driving on sol 16, highlights](https://science.nasa.gov/resource/sounds-of-perseverance-mars-rover-driving-sol-16-90-second-highlights/) | NASA/JPL-Caltech                             |

JPL lets its pictures and videos be used for any purpose with this credit. Its page does not name sound, so
somebody should ask JPL before the Mars chapter is sold.

## Where everything comes from

As far as we could check, all of it may be used in a published game. How each licence was checked, on
24 December 2026:

- **Instruments:** we read the licence or readme file inside each library's own GitHub repository.
- **Freesound recordings and packs of game sounds:** they come from a collection,
  [rezsfx](https://github.com/RezAIT00/rezsfx), which lists the author, the source page and CC0 for each one.
  We read that list. We did not open every page on Freesound, OpenGameArt or Kenney.
- **Space Shuttle:** we read a mirror of the file's page on Wikimedia Commons, because Commons itself could not
  be reached from here. It names NASA as the author, a NASA address as the source and Raeky as the uploader, and
  it says public domain (PD-USGov).

Before the game is sold, somebody should open the pages of the second group once.

### Instruments of the music

| Instrument                                                      | Library                                                                                                  | Licence                         |
| --------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- | ------------------------------- |
| Piano, harp, vibraphone, marimba, glockenspiel, timpani, cymbal | [Versilian Community Sample Library](https://github.com/sgossner/VCSL) by Versilian Studios              | CC0                             |
| Strings, horn, clarinet                                         | [VSCO 2 Community Edition](https://github.com/sgossner/VSCO-2-CE) by Versilian Studios                   | CC0                             |
| Double bass, guitar, brushes and cajon                          | [Meatbass, Black and Green Guitars, Swirly Drums](https://sfzinstruments.github.io) by Karoryfer Samples | CC0                             |
| Electric piano                                                  | [jRhodes3d](https://github.com/sfzinstruments/jlearman.jRhodes3d) by Jeffrey Learman                     | CC BY 4.0, credited in the game |

The pieces are written for this game (`scripts/audio/music.py`).

### Rocket

The Space Shuttle, STS-132, 14 May 2010, recorded by NASA (public domain, from
[Wikimedia Commons](https://commons.wikimedia.org/wiki/File:STS-132_Liftoff_Space_Shuttle_Atlantis.ogv)). Only
83.2 to 93.6 s are used: there nobody speaks and the camera was not overdriven. Earlier seconds are clipped, and
the script refuses windows that are flatter than noise. The close roar is a big fire, a furnace, a gas torch and
a jet with the Shuttle on top, all from the lists here. The crackle is made of single snaps, each cut from the
first milliseconds of a real bang (fireworks, explosions, thunder). Under each one lies a calculated push of
pressure that rises in 0.1 to 0.3 ms and falls over 2 to 6 ms, because our recordings of bangs have lost it and
sounded like a bonfire. The push of the Shuttle falls in 0.4 to 0.9 ms (median above the roar), ours in 0.9.

### Recordings from Freesound, all CC0

| Used in          | Recording                             | By                          | Source                            |
| ---------------- | ------------------------------------- | --------------------------- | --------------------------------- |
| launch           | Distant Explosion.wav                 | ecfike                      | <https://freesound.org/s/132861/> |
| land             | fireworkblast.wav                     | nfrae                       | <https://freesound.org/s/167242/> |
| desk             | coins from hand to table.wav          | jankisjes                   | <https://freesound.org/s/187144/> |
| desk             | coins from hand into box.wav          | jankisjes                   | <https://freesound.org/s/187145/> |
| launch           | Fire Crackling                        | AntumDeluge                 | <https://freesound.org/s/188038/> |
| land             | Applause, enthusiastic, short         | peridactyloptrix            | <https://freesound.org/s/196091/> |
| land             | small crowd outside hot weather       | s9ames                      | <https://freesound.org/s/199340/> |
| desk             | cash drawer and receipt.wav           | kalisemorrison              | <https://freesound.org/s/202531/> |
| land             | cricket.wav                           | nicklubimov                 | <https://freesound.org/s/208836/> |
| land, launch     | Firework Explosion 2                  | fridobeck                   | <https://freesound.org/s/212682/> |
| launch           | sudden_thunder.aif                    | Heigh-hoo                   | <https://freesound.org/s/21733/>  |
| launch           | Jet Takeoff 1.WAV                     | bigpickle51                 | <https://freesound.org/s/219466/> |
| land             | Bugs at night Kauai.wav               | tec studios                 | <https://freesound.org/s/222640/> |
| launch           | Thunder clap # 3.wav                  | the_yura                    | <https://freesound.org/s/240228/> |
| launch           | Gas Torch Light                       | OfItAll                     | <https://freesound.org/s/244229/> |
| launch           | Fire Burning Loop                     | midimagician                | <https://freesound.org/s/249418/> |
| launch           | small_applause.wav                    | Sclolex                     | <https://freesound.org/s/261617/> |
| launch           | low mid afar explosion 1.wav          | Veiler                      | <https://freesound.org/s/264031/> |
| land             | small crowd gasp shock surprise       | HowardV                     | <https://freesound.org/s/264376/> |
| land             | small crowd cheering                  | HowardV                     | <https://freesound.org/s/264377/> |
| launch           | oil barrel explosion.wav              | Veiler                      | <https://freesound.org/s/265623/> |
| launch           | Explosion_002.mp3                     | cydon                       | <https://freesound.org/s/268556/> |
| launch           | Explosion_001.mp3                     | cydon                       | <https://freesound.org/s/268557/> |
| land             | sea waves beach Poland Sopot          | blukotek                    | <https://freesound.org/s/276535/> |
| land             | Big Splash.wav                        | Bird_man                    | <https://freesound.org/s/316744/> |
| land             | Seagull                               | Vurca                       | <https://freesound.org/s/318092/> |
| desk             | Typewriter Bell.wav                   | ramsamba                    | <https://freesound.org/s/318687/> |
| land             | Crowd Oooh.wav                        | Adam_N                      | <https://freesound.org/s/324890/> |
| land             | Cheer 1 short.wav                     | jayfrosting                 | <https://freesound.org/s/333405/> |
| land, launch     | Whistle and Explosion Single_Firework | Rudmer_Rotteveel            | <https://freesound.org/s/336008/> |
| launch           | Boom 2                                | greenvwbeetle               | <https://freesound.org/s/343452/> |
| workshop         | Phone vibrate long.wav                | Adam_N                      | <https://freesound.org/s/346711/> |
| launch           | Explosion                             | frolickingdp1               | <https://freesound.org/s/353928/> |
| launch           | Crowd Cheering and Applause           | Ev-Dawg                     | <https://freesound.org/s/360620/> |
| launch           | Explosion with Debris.wav             | FxKid2                      | <https://freesound.org/s/367622/> |
| land, launch     | NYE Loud Booms.wav                    | LOVEBURD                    | <https://freesound.org/s/376662/> |
| land             | rock splash.wav                       | 13GPanska_Kubinova_Karolina | <https://freesound.org/s/378262/> |
| workshop         | washing machine Moderate Spin .wav    | afnan808                    | <https://freesound.org/s/384116/> |
| launch           | Fire -massive no cracking.wav         | Aegersum                    | <https://freesound.org/s/387924/> |
| land             | Spring Birds Forest 04 Amp.wav        | ANARKYA                     | <https://freesound.org/s/391277/> |
| launch           | Explosion principal.wav               | josecruz98                  | <https://freesound.org/s/392997/> |
| land, launch     | Single Firework.wav                   | morganpurkis                | <https://freesound.org/s/394174/> |
| launch           | thunder boomer_raw.wav                | parabolix                   | <https://freesound.org/s/394959/> |
| launch           | Turn crank_Old_Metal_Machine_Loop.wav | AslakHostaker               | <https://freesound.org/s/395042/> |
| land             | Bird-Sing-2.mp3                       | Wakerone                    | <https://freesound.org/s/395831/> |
| launch, workshop | flame in furnace.wav                  | jokallset                   | <https://freesound.org/s/395883/> |
| land             | Crowd Waiting Menin Gate 2016.wav     | Stitlown                    | <https://freesound.org/s/399070/> |
| land             | Medium crowd cheering 01              | misjoc                      | <https://freesound.org/s/400587/> |
| land             | 200 people applause 2.mp3             | jaava73                     | <https://freesound.org/s/40719/>  |
| land             | Morning birds                         | fauzansensei                | <https://freesound.org/s/414710/> |
| land, launch     | single firework.wav                   | johnnyguitar01              | <https://freesound.org/s/422079/> |
| workshop         | Washing Machine [spinning cycle]      | ANARKYA                     | <https://freesound.org/s/423267/> |
| land             | Seagull trill and whine.wav           | nigelcoop                   | <https://freesound.org/s/75195/>  |

### Packs of game sounds, all CC0

| Pack                                               | By          | Source                                                                            | Files used                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| -------------------------------------------------- | ----------- | --------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 75 CC0 breaking / falling / hit sfx                | rubberduck  | <https://opengameart.org/content/75-cc0-breaking-falling-hit-sfx>                 | bfh1_breaking_02.ogg, bfh1_hit_03.ogg, bfh1_metal_falling_01.ogg, bfh1_metal_falling_02.ogg, bfh1_misc_03.ogg                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| Fantasy Sound Effects (Tinysized SFX)              | Vehicle     | <https://opengameart.org/content/fantasy-sound-effects-tinysized-sfx>             | book-page-02.wav, compressed-air-spray-01.wav, compressed-air-spray-02.wav, handcuffs-metal-lock-01.wav, handcuffs-metal-lock-02.wav, handcuffs-metal-open-01.wav                                                                                                                                                                                                                                                                                                                                                                                                                               |
| 80 CC0 RPG SFX                                     | rubberduck  | <https://opengameart.org/content/80-cc0-rpg-sfx>                                  | book_02.ogg                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| 100 CC0 metal and wood SFX                         | rubberduck  | <https://opengameart.org/content/100-cc0-metal-and-wood-sfx>                      | keys_03.ogg, metal_falling_01.ogg, metal_falling_02.ogg, metal_hit_01.ogg, metal_hit_02.ogg, metal_hit_03.ogg, metal_sheet_02.ogg, metal_sheet_03.ogg, metal_sheet_06.ogg, metal_slam_01.ogg, metal_spring_02.ogg, misc_09.ogg, misc_11.ogg, misc_14.ogg, tools_01.ogg, tools_02.ogg, tools_03.ogg, tools_05.ogg, wood_hammer_01.ogg, wood_hit_05.ogg, wood_hit_08.ogg                                                                                                                                                                                                                          |
| 202 More Sound Effects                             | OwlishMedia | <https://opengameart.org/content/202-more-sound-effects>                          | Plastic_01.wav, Plastic_02.wav, Plastic_04.wav, Plastic_05.wav, Plastic_11.wav, Plastic_20.wav, Stationery_04.wav, Stationery_07.wav, Velcro_01.wav, Velcro_02.wav, Velcro_03.wav                                                                                                                                                                                                                                                                                                                                                                                                               |
| 54 Casino sound effects (cards, dice, chips)       | Kenney      | <https://opengameart.org/content/54-casino-sound-effects-cards-dice-chips>        | card-slide-1.ogg, card-slide-3.ogg, card-slide-4.ogg, card-slide-5.ogg, card-slide-6.ogg, card-slide-7.ogg, chips-stack-1.ogg, chips-stack-3.ogg, chips-stack-5.ogg                                                                                                                                                                                                                                                                                                                                                                                                                             |
| Impact Sounds                                      | Kenney      | <https://kenney.nl/assets/impact-sounds>                                          | impactGeneric_light_000.ogg, impactGeneric_light_001.ogg, impactGeneric_light_002.ogg, impactGeneric_light_003.ogg, impactGeneric_light_004.ogg, impactPlank_medium_001.ogg, impactPlank_medium_002.ogg, impactPlank_medium_003.ogg, impactPlate_heavy_001.ogg, impactPlate_heavy_003.ogg, impactPlate_heavy_004.ogg, impactPlate_light_000.ogg, impactPlate_light_002.ogg, impactPlate_light_003.ogg, impactSoft_heavy_000.ogg, impactSoft_heavy_001.ogg, impactSoft_heavy_002.ogg, impactSoft_medium_000.ogg, impactSoft_medium_001.ogg, impactSoft_medium_002.ogg, impactSoft_medium_003.ogg |
| Interface Sounds                                   | Kenney      | <https://opengameart.org/content/interface-sounds>                                | tick_001.ogg, tick_002.ogg                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| 50 RPG sound effects                               | Kenney      | <https://opengameart.org/content/50-rpg-sound-effects>                            | bookFlip1.ogg, bookPlace1.ogg, bookPlace2.ogg, bookPlace3.ogg, handleCoins2.ogg                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| 51 UI sound effects (buttons, switches and clicks) | Kenney      | <https://opengameart.org/content/51-ui-sound-effects-buttons-switches-and-clicks> | switch15.wav, switch16.wav, switch17.wav, switch18.wav, switch21.wav, switch22.wav, switch23.wav, switch25.wav                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| Metal Interactions                                 | qubodup     | <https://opengameart.org/content/metal-interactions>                              | metal_button_press1.wav, metal_button_press2.wav, metal_interaction1.wav, metal_interaction2.wav                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| 100 CC0 SFX                                        | rubberduck  | <https://opengameart.org/content/100-cc0-sfx>                                     | metal_01.ogg, metal_02.ogg, metal_03.ogg, metal_06.ogg, metal_07.ogg                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| 68 Workshop Sounds                                 | bart        | <https://opengameart.org/content/68-workshop-sounds>                              | workshop - clink3.wav, workshop - drill1.wav, workshop - drill3.wav, workshop - dull ping.wav, workshop - metal tapping.wav, workshop - more metal hammering.wav, workshop - ratchet1.wav, workshop - wood hammering.wav                                                                                                                                                                                                                                                                                                                                                                        |
