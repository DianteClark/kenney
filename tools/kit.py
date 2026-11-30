"""Asset copy helpers: copy Kenney files into the repo, converting audio to mp3."""
import os, shutil, subprocess, sys

A = "/home/claude/assets"
R = "/home/claude/kenney"


def cp(src, dst):
    src = os.path.join(A, src)
    dst = os.path.join(R, dst)
    os.makedirs(os.path.dirname(dst), exist_ok=True)
    if os.path.isdir(src):
        shutil.copytree(src, dst, dirs_exist_ok=True)
    else:
        shutil.copy2(src, dst)


def sfx(src, dst, vol=1.0):
    """Convert an ogg/wav to mp3 (plays on every browser incl. iOS Safari)."""
    src = os.path.join(A, src)
    dst = os.path.join(R, dst)
    os.makedirs(os.path.dirname(dst), exist_ok=True)
    af = ["-af", f"volume={vol}"] if vol != 1.0 else []
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", src, *af,
                    "-codec:a", "libmp3lame", "-q:a", "5", dst], check=True)


def music(src, dst):
    src = os.path.join(A, src)
    dst = os.path.join(R, dst)
    os.makedirs(os.path.dirname(dst), exist_ok=True)
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", src,
                    "-codec:a", "libmp3lame", "-b:a", "96k", dst], check=True)
