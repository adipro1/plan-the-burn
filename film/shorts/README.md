# The short videos

Upright videos for TikTok, Instagram and YouTube Shorts, 1080 × 1920. Every picture, card and sound comes from the game itself.

1. `npx vite --port 5199` starts the game
2. `node film/shorts/shoot.mjs silence,silence-again work/full/a` films scenes picture by picture. The names are in the file. A second of film takes about a minute, so run several at once, each into its own folder below `full`
3. `node film/shorts/captions.mjs work/cap` draws the texts
4. `node film/shorts/cards.mjs work/ui <photo>` takes the job, the newspaper, Norman's lines and the question
5. `python3 film/shorts/cut.py silence work silence.mp4` puts it together. The other videos are `goldfish`, `dummy` and `rescue`. It needs numpy, scipy, Pillow and ffmpeg
6. `--still 3.2,7` saves single pictures only, `--voice line.mp3` adds a voice and turns the rest down. The times in the recording are in `cut.py`

While it films, change no file that the page loads: the page would start again and the filming stops. `FIRST=147` in front of step 2 goes on from that picture.
