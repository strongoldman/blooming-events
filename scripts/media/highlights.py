"""Build short highlight clips (one per album chapter) from the client's full event videos.

Each chapter is a montage of the strongest shots (cut on the video's own scene changes),
silent, 540px wide H.264 with fast start, plus a poster frame.

Usage:  python scripts/media/highlights.py
Needs ffmpeg (set FFMPEG or have it on PATH).
"""
import os, subprocess

FFMPEG = os.environ.get("FFMPEG", r"C:\ffmpeg\ffmpeg-8.0-essentials_build\bin\ffmpeg.exe")
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
SRC = os.path.join(ROOT, "design", "media-source", "video")
OUT = os.path.join(ROOT, "public", "media")

# (source video, output folder, [(clip name, [(start, end), ...], poster time within the clip)])
ALBUMS = [
    ("IMG_7741.MOV", "tributes", [
        ("arrival", [(0.0, 1.5), (2.45, 4.4), (9.25, 10.6), (12.35, 13.4)], 2.0),
        ("tributes", [(13.95, 16.9), (18.15, 19.1), (20.35, 21.7), (24.45, 25.15), (26.3, 27.25)], 1.5),
        ("reception", [(38.3, 39.2), (40.15, 41.0), (42.4, 43.1), (44.8, 45.65), (46.6, 47.35), (49.25, 50.7), (51.55, 52.7), (53.6, 54.5)], 4.0),
    ]),
    ("IMG_9233.MOV", "birthdays", [
        ("made-for-her", [(0.0, 1.2), (2.58, 3.6), (3.65, 4.85), (4.88, 6.45), (6.48, 7.5)], 3.2),
        ("the-table", [(12.4, 13.3), (14.08, 15.0), (16.88, 17.8), (20.48, 21.3), (24.08, 24.9), (27.45, 30.6)], 5.5),
        ("the-details", [(41.4, 42.5), (45.05, 46.3), (48.15, 48.7), (49.35, 50.25), (52.05, 53.1), (55.3, 57.2)], 1.8),
    ]),
]


def build(src, folder, name, segments, poster_t):
    os.makedirs(os.path.join(OUT, folder), exist_ok=True)
    parts, labels = [], []
    for i, (a, b) in enumerate(segments):
        parts.append(f"[0:v]trim=start={a}:end={b},setpts=PTS-STARTPTS,scale=540:-2:flags=lanczos,format=yuv420p,fps=30[v{i}]")
        labels.append(f"[v{i}]")
    graph = ";".join(parts) + ";" + "".join(labels) + f"concat=n={len(segments)}:v=1:a=0[out]"
    mp4 = os.path.join(OUT, folder, f"{name}.mp4")
    subprocess.run([FFMPEG, "-v", "error", "-y", "-i", os.path.join(SRC, src), "-filter_complex", graph, "-map", "[out]",
                    "-c:v", "libx264", "-preset", "slower", "-crf", "25", "-maxrate", "1400k", "-bufsize", "2800k",
                    "-g", "30", "-profile:v", "high", "-movflags", "+faststart", mp4], check=True)
    subprocess.run([FFMPEG, "-v", "error", "-y", "-ss", str(poster_t), "-i", mp4, "-frames:v", "1", "-q:v", "3",
                    os.path.join(OUT, folder, f"{name}.jpg")], check=True)
    secs = sum(b - a for a, b in segments)
    print(f"{folder}/{name}.mp4  {secs:.1f}s  {os.path.getsize(mp4) // 1024} KB")


if __name__ == "__main__":
    for src, folder, chapters in ALBUMS:
        for name, segs, pt in chapters:
            build(src, folder, name, segs, pt)
