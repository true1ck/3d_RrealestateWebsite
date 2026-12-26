#!/usr/bin/env bash
# Usage: scripts/add-media.sh <Stop> <file> [still]
# still: the image a video was made from. It is shown, much sharper, while the clip is at its start.
# Stops: Skyline Arrival Lobby Architecture "Sky home" Rooftop Orbit (Availability shows the Orbit frames)
# Videos are cut into frames (FPS=24 by default) that play as the visitor scrolls.
set -euo pipefail
cd "$(dirname "$0")/.."
stop=$1 src=$2 still=${3:-}
case "$stop" in Skyline|Arrival|Lobby|Architecture|"Sky home"|Rooftop|Orbit) ;; *) echo "Unknown stop: $stop" >&2; exit 1 ;; esac
slug=$(echo "$stop" | tr 'A-Z ' 'a-z-')
case "$(echo "$src" | tr 'A-Z' 'a-z')" in
  *.mp4|*.mov|*.webm)
    out="$slug/"
    rm -rf "public/media/$slug"; mkdir -p "public/media/$slug"
    # Cut the clip into stills: the page draws them one by one as the visitor scrolls.
    work=$(mktemp -d); trap 'rm -rf "$work"' EXIT
    ffmpeg -y -loglevel error -i "$src" -vf "fps=${FPS:-24},scale='min(1920,iw)':-2" "$work/%04d.png"
    from=$work
    if command -v swiftc >/dev/null && swiftc -O scripts/upscale.swift -o "$work/upscale" 2>/dev/null &&
      "$work/upscale" "$work" "$work/sharp"; then from=$work/sharp; fi
    # WebP (needs cwebp) keeps more detail than JPEG at the same size.
    if command -v cwebp >/dev/null; then
      ext=webp
      find "$from" -maxdepth 1 -name '*.png' -print0 | Q=${QUALITY:-68} OUT="public/media/$slug" xargs -0 -P 8 -n 1 \
        sh -c 'cwebp -quiet -q "$Q" -m 6 -sharp_yuv "$1" -o "$OUT/$(basename "$1" .png).webp"' _
    else
      ext=jpg
      ffmpeg -y -loglevel error -i "$from/%04d.png" -q:v 3 "public/media/$slug/%04d.jpg"
    fi
    frames=$(find "public/media/$slug" -name "*.$ext" | wc -l | tr -d ' ')
    if [ -n "$still" ]; then cwebp -quiet -q 80 -m 6 -sharp_yuv "$still" -o "public/media/$slug/still.webp"; fi ;;
  *.jpg|*.jpeg|*.png|*.webp)
    out="$slug.jpg"
    ffmpeg -y -loglevel error -i "$src" -vf "scale='min(2560,iw)':-2" -q:v 2 "public/media/$out" ;;
  *) echo "Unsupported file: $src" >&2; exit 1 ;;
esac
node -e 'const fs=require("fs"),f="public/media/manifest.json",m=JSON.parse(fs.readFileSync(f)),[stop,out,n,ext,still]=process.argv.slice(1);m[stop]=n?{dir:out,frames:+n,ext,...(still&&{still:"still.webp"})}:out;fs.writeFileSync(f,JSON.stringify(m,null,2)+"\n")' "$stop" "$out" ${frames:-} ${ext:-} ${frames:+${still:-}}
echo "Added $out to $stop"
