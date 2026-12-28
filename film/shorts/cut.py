"""Cuts the short videos together: python3 film/shorts/cut.py <video> <work folder> <out.mp4>

The work folder holds what shoot.mjs, captions.mjs and the cards made: full/, cap/ and ui/.
`--still 3.2,7` saves single pictures instead, and `--voice file.mp3` puts a recorded voice in.
"""
import argparse
import subprocess
from pathlib import Path

from PIL import Image, ImageEnhance

from sound import Mix

FPS = 30
WIDE, HIGH = 1080, 1920


def ease(s: float) -> float:
    s = min(1, max(0, s))
    return s * s * (3 - 2 * s)


class Video:
    def __init__(self, work: Path):
        self.work = work
        self.pictures: list[tuple[Path, float]] = []
        self.over: list[tuple[str, float, float, float, float, str]] = []
        self.dark: tuple[float, float] = (1e9, 1e9)
        self.kept: dict[str, Image.Image] = {}
        self.voice: Path | None = None

    @property
    def end(self) -> float:
        return len(self.pictures) / FPS

    def scene(self, name: str, start: float = 0, seconds: float | None = None, left=lambda s: 0.5) -> None:
        """Pictures of a scene. `left` says where the upright frame stands in a square one, 0 to 1."""
        folder = next(self.work.glob(f"full/*/{name}"))
        files = sorted(folder.glob("*.jpg"))[round(start * FPS) :]
        if seconds:
            files = files[: round(seconds * FPS)]
        self.pictures += [(file, left(i / FPS)) for i, file in enumerate(files)]

    def show(self, name: str, start: float, end: float, y: float, width: float = 0, how: str = "pop") -> None:
        """Lays a picture over the film, with its middle at `y`. Width 0 keeps its size."""
        self.over.append((name, start, end, y, width, how))

    def card(self, name: str, width: float) -> Image.Image:
        key = f"{name}{width}"
        if key not in self.kept:
            image = Image.open(self.work / f"{name}.png").convert("RGBA")
            image = image.crop(image.getbbox())
            if width:
                image = image.resize((round(width), round(image.height * width / image.width)), Image.LANCZOS)
            self.kept[key] = image
        return self.kept[key]

    def picture(self, number: int) -> Image.Image:
        file, left = self.pictures[number]
        now = number / FPS
        image = Image.open(file).convert("RGB")
        if image.width > WIDE:
            x = round((image.width - WIDE) * left)
            image = image.crop((x, 0, x + WIDE, HIGH))
        at, full = self.dark
        if now >= at:
            image = ImageEnhance.Brightness(image).enhance(1 - 0.55 * ease((now - at) / (full - at)))
        for name, start, end, y, width, how in self.over:
            if not start <= now < end - 1e-6:
                continue
            card = self.card(name, width)
            middle = y
            if how == "pop":
                size = 0.9 + 0.1 * ease((now - start + 1 / FPS) / 0.13)
                if size < 0.999:
                    card = card.resize((round(card.width * size), round(card.height * size)), Image.BILINEAR)
            elif how == "rise":
                middle += (HIGH - y + card.height / 2) * (1 - ease((now - start) / 0.4)) ** 2
            image.paste(card, (round((WIDE - card.width) / 2), round(middle - card.height / 2)), card)
        return image


def goldfish(video: Video) -> Mix:
    video.scene("fish-pad")
    video.scene("fish-engines")
    video.scene("fish-rise")
    video.scene("fish-high")
    video.scene("fish-loss")
    fire, rise, high, loss = 4.1, 6.3, 8.7, 11.1
    video.show("cap/fish-1", 0, fire, 330)
    video.show("ui/job", 0.6, fire, 1130, 900)
    video.show("cap/fish-2", fire + 0.1, rise, 330)
    video.show("cap/fish-3", rise + 0.2, high - 0.1, 330)
    video.show("cap/fish-4", high + 0.3, loss - 0.05, 190)
    video.show("ui/paper", loss + 2.8, loss + 6.6, 900, 960, "rise")
    video.dark = (loss + 6.6, loss + 6.9)
    video.show("cap/end", loss + 6.7, 99, 800)
    mix = Mix(video.end)

    def flight(now: float):
        if now < rise:
            return -2.4 + now - fire, 60.4, 1
        if now < high:
            return 3.6 + now - rise, 60.4, 1
        return 56.2 + (now - high) * 1.75, 60.4, 0.27

    mix.engines(fire, loss, flight)
    mix.music("still", 0, loss + 0.05, 1.0, fade=0.05)
    mix.shot("tap", 0.6, 0.8)
    mix.shot("ignite", fire)
    mix.shot("blast", loss + 0.02, 1)
    mix.shot("ooh", loss + 1.2, 0.6)
    mix.shot("paper", loss + 2.8, 1.3)
    mix.music("loss", loss + 3, video.end, 0.8, fade=0.8)
    if video.voice:
        mix.say(video.voice, 0, 4.15, 0.02)
        mix.say(video.voice, 4.3, 6.45, fire + 0.12)
    return mix


def dummy(video: Video) -> Mix:
    video.scene("dummy-window", 0, 4.2, lambda t: ease((t - 2.4) / 1.2))
    video.scene("dummy-fire", 0, 1.8, lambda t: 0.87)
    video.scene("dummy-blue", 0, 2)
    video.scene("dummy-bang", 0, 2.6)
    video.scene("dummy-stuck")
    fire, blue, bang, asked = 4.2, 6, 8, 10.7
    video.show("cap/dummy-1", 0, 2.9, 1300)
    video.show("ui/window", 3, fire, 1300, 820)
    video.show("cap/dummy-2", fire + 0.1, blue - 0.1, 330)
    video.show("ui/blue", blue + 0.2, bang, 380, 860)
    video.show("cap/dummy-3", bang + 0.8, asked - 0.1, 1230)
    for i in range(5):
        video.show(f"ui/ask-{26 - i}", asked + i, asked + i + 1, 940, 980, "pop" if i == 0 else "stay")
    video.show("cap/dummy-4", asked + 0.9, asked + 5, 1385)
    video.dark = (asked + 5, asked + 5.3)
    video.show("cap/end", asked + 5.05, 99, 900)
    mix = Mix(video.end)
    mix.loop("flame", lambda t: 0.7 if t < fire else 0.75 if t < blue else 0, lambda t: 900 if t < fire else 2600)
    mix.loop("deep", lambda t: 0.6 if t < blue else 0)
    mix.loop("surf", lambda t: 0.5 if t > blue else 0, lambda _: 9000)
    mix.shot("tap", 3, 0.9)
    mix.shot("radio", blue + 0.1, 0.8)
    mix.shot("tap", blue + 0.2, 0.9)
    mix.shot("parting", bang + 0.1, 2.5)
    mix.music("trouble", asked, asked + 5.2, 0.9, fade=0.25)
    mix.shot("alarm", asked, 0.8)
    for i in range(1, 5):
        mix.shot("tick", asked + i, 1.2, i % 3)
    mix.shot("confirm", asked + 5.05, 0.7)
    if video.voice:
        mix.say(video.voice, 0, 3.2, 0.02)
        mix.say(video.voice, 4, 7.5, asked + 0.7)
    return mix


def rescue(video: Video) -> Mix:
    video.scene("dummy-stuck", 0, 1.5)
    video.scene("dummy-knife")
    video.scene("dummy-splash")
    video.scene("dummy-cheer", left=lambda t: 0.45)
    knife, splash, cheer = 1.5, 6.7, 10.1
    video.show("cap/dummy-5", 0.1, 2.2, 1230)
    video.show("cap/dummy-6", 2.5, 4.3, 1230)
    video.show("cap/dummy-7", cheer + 0.2, cheer + 1.8, 330)
    video.show("ui/cheer", cheer + 1.9, cheer + 4, 380, 860)
    video.dark = (cheer + 4, cheer + 4.3)
    video.show("cap/end", cheer + 4.05, 99, 800)
    mix = Mix(video.end)
    mix.music("trouble", 0, knife + 0.1, 0.9, fade=0.05)
    mix.loop("surf", lambda t: 0.5, lambda _: 9000)
    mix.shot("snap-metal", knife, 1.2)
    mix.shot("parting", knife + 1.9, 2.5)
    mix.shot("splash", splash + SPLASH, 2.2)
    mix.shot("cheer", cheer, 0.9)
    mix.shot("tap", cheer + 1.9, 0.9)
    mix.music("win", cheer + 0.4, video.end, 0.6)
    return mix


SPLASH = 1.2
HEARD = 11.6


def silence(video: Video) -> Mix:
    video.scene("silence")
    video.scene("silence-again")
    video.show("cap/silence-1", 0.1, 2.2, 1010)
    for tenth in range(95):
        start = 2.2 + tenth / 10
        video.show(f"cap/clock-{tenth}", start, start + (0.1 if tenth < 94 else 1.6), 1200, 0, "stay")
    video.show("cap/silence-2", 4, 6.6, 1010)
    video.show("cap/silence-4", 10, HEARD, 1010)
    video.show("cap/silence-3", 14.3, 15.7, 330)
    video.dark = (17.4, 17.7)
    video.show("cap/end", 17.45, 99, 800)
    mix = Mix(video.end)
    # Far away the engines go on being heard until the blast itself arrives.
    mix.engines(0, HEARD, lambda now: (15.2 + now, 17.4 + 0.4, 1), gain=0.35)
    mix.loop("surf", lambda t: 0.12 if t < 14.2 else 0)
    mix.shot("blast-far", HEARD, 1.9)
    # Small phone speakers can't play the deep part, so a dull copy of the near blast goes with it.
    mix.shot("blast", HEARD, 0.8, tone=1500)
    mix.shot("gasp", HEARD + 0.7, 0.55)
    mix.shot("blast-slow", 14.2 + 1.54, 0.9)
    if video.voice:
        mix.say(video.voice, 0, 1.95, 0.25)
        mix.say(video.voice, 2.05, 4.45, 4)
        mix.say(video.voice, 4.55, 5.5, 10.05)
    return mix


VIDEOS = {"goldfish": goldfish, "dummy": dummy, "rescue": rescue, "silence": silence}


def main() -> None:
    ask = argparse.ArgumentParser()
    ask.add_argument("video", choices=VIDEOS)
    ask.add_argument("work", type=Path)
    ask.add_argument("out", type=Path)
    ask.add_argument("--still", default="")
    ask.add_argument("--voice", type=Path)
    want = ask.parse_args()
    video = Video(want.work)
    video.voice = want.voice
    mix = VIDEOS[want.video](video)
    if want.still:
        for second in want.still.split(","):
            video.picture(round(float(second) * FPS)).save(want.out.with_suffix(f".{second}.jpg"), quality=90)
        return
    sound = want.out.with_suffix(".wav")
    mix.save(str(sound))
    ffmpeg = subprocess.Popen(
        ["ffmpeg", "-y", "-v", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{WIDE}x{HIGH}",
         "-r", str(FPS), "-i", "-", "-i", str(sound), "-vf", "scale=out_color_matrix=bt709:out_range=tv",
         "-c:v", "libx264", "-crf", "16", "-preset", "medium", "-pix_fmt", "yuv420p", "-colorspace", "bt709",
         "-color_primaries", "bt709", "-color_trc", "bt709", "-c:a", "aac", "-b:a", "256k", "-ar", "48000",
         "-shortest", "-movflags", "+faststart", str(want.out)], stdin=subprocess.PIPE)
    for number in range(len(video.pictures)):
        ffmpeg.stdin.write(video.picture(number).tobytes())
    ffmpeg.stdin.close()
    if ffmpeg.wait():
        raise SystemExit("ffmpeg failed")


if __name__ == "__main__":
    main()
