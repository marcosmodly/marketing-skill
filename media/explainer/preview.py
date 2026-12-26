#!/usr/bin/env python3
"""Makes a silent moving picture of a video, which GitHub plays inside a README.

GitHub won't play an .mp4 that's committed to a repository, whatever its size:
it only offers the file. An animated WebP shows like any other image.

Usage: python3 preview.py video.mp4 preview.webp [--width 640] [--fps 10] [--quality 65]
Needs ffmpeg, and Pillow (pip install pillow). Keep the result under 10 MB.
"""
import argparse
import subprocess

from PIL import Image

ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
ap.add_argument("video")
ap.add_argument("out")
ap.add_argument("--width", type=int, default=640)
ap.add_argument("--fps", type=int, default=10)
ap.add_argument("--quality", type=int, default=65)
a = ap.parse_args()

size = subprocess.run(["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height",
                       "-of", "csv=p=0:s=x", a.video], capture_output=True, text=True, check=True).stdout.strip()
w, h = map(int, size.split("x")[:2])
height = round(a.width * h / w / 2) * 2
raw = subprocess.run(["ffmpeg", "-v", "error", "-i", a.video, "-an", "-vf",
                      f"fps={a.fps},scale={a.width}:{height}:flags=lanczos,format=rgb24", "-f", "rawvideo", "-"],
                     stdout=subprocess.PIPE, check=True).stdout
n = a.width * height * 3
frames = [Image.frombytes("RGB", (a.width, height), raw[i:i + n]) for i in range(0, len(raw) - n + 1, n)]
times = [round(1000 * i / a.fps) for i in range(len(frames) + 1)]
# a whole frame about once a second (kmax): without it, old shots leave smears behind in the dark ones
frames[0].save(a.out, save_all=True, append_images=frames[1:], duration=[b - c for c, b in zip(times, times[1:])],
               loop=0, quality=a.quality, method=4, kmin=max(1, a.fps // 2), kmax=a.fps)
print(f"{a.out}: {len(frames)} frames, {times[-1] / 1000:.1f}s")
