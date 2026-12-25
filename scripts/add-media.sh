#!/usr/bin/env bash
# Usage: scripts/add-media.sh <Stop> <file>
# Stops: Skyline Arrival Lobby Architecture "Sky home" Rooftop Availability
# Videos are re-encoded with frequent keyframes so scrolling through them is smooth.
set -euo pipefail
cd "$(dirname "$0")/.."
stop=$1 src=$2
case "$stop" in Skyline|Arrival|Lobby|Architecture|"Sky home"|Rooftop|Availability) ;; *) echo "Unknown stop: $stop" >&2; exit 1 ;; esac
slug=$(echo "$stop" | tr 'A-Z ' 'a-z-')
case "$(echo "$src" | tr 'A-Z' 'a-z')" in
  *.mp4|*.mov|*.webm)
    out="$slug.mp4"
    ffmpeg -y -loglevel error -i "$src" -an -vf "scale='min(1920,iw)':-2" \
      -c:v libx264 -crf 20 -preset slow -g 4 -pix_fmt yuv420p -movflags +faststart "public/media/$out" ;;
  *.jpg|*.jpeg|*.png|*.webp)
    out="$slug.jpg"
    ffmpeg -y -loglevel error -i "$src" -vf "scale='min(2560,iw)':-2" -q:v 2 "public/media/$out" ;;
  *) echo "Unsupported file: $src" >&2; exit 1 ;;
esac
node -e 'const fs=require("fs"),f="public/media/manifest.json",m=JSON.parse(fs.readFileSync(f));m[process.argv[1]]=process.argv[2];fs.writeFileSync(f,JSON.stringify(m,null,2)+"\n")' "$stop" "$out"
echo "Added $out to $stop"
