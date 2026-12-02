#!/usr/bin/env bash
# Turns the Blender frame renders into the three web sizes the homepage rose uses.
# Usage: bash scripts/media/rose-frames.sh [render_dir]
#   render_dir defaults to design/blender/renders/frames/rose_hd (1600px PNGs from render_rose_frames.py)
# Output: public/rose/lg (1100px), md (720px), sm (540px) as transparent WebP.
set -euo pipefail
SRC="${1:-design/blender/renders/frames/rose_hd}"
FF="${FFMPEG:-/c/ffmpeg/ffmpeg-8.0-essentials_build/bin/ffmpeg}"
for spec in lg:1100:84 md:720:82 sm:540:80; do
  IFS=: read -r name size q <<<"$spec"
  out="public/rose/$name"
  mkdir -p "$out"
  for png in "$SRC"/*.png; do
    base="$(basename "$png" .png)"
    "$FF" -v error -y -i "$png" -vf "scale=${size}:${size}:flags=lanczos" \
      -c:v libwebp -quality "$q" -compression_level 6 -pix_fmt yuva420p "$out/$base.webp"
  done
  echo "$name: $(ls "$out" | wc -l) frames, $(du -sh "$out" | cut -f1)"
done
