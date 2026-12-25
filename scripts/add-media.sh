#!/usr/bin/env bash
# Usage: scripts/add-media.sh <Stop> <file>
# Stops: Skyline Arrival Lobby Architecture "Sky home" Rooftop Availability Orbit
# Videos are cut into frames (FPS=24 by default) that play as the visitor scrolls.
set -euo pipefail
cd "$(dirname "$0")/.."
stop=$1 src=$2
case "$stop" in Skyline|Arrival|Lobby|Architecture|"Sky home"|Rooftop|Availability|Orbit) ;; *) echo "Unknown stop: $stop" >&2; exit 1 ;; esac
slug=$(echo "$stop" | tr 'A-Z ' 'a-z-')
case "$(echo "$src" | tr 'A-Z' 'a-z')" in
  *.mp4|*.mov|*.webm)
    out="$slug/"
    rm -rf "public/media/$slug"; mkdir -p "public/media/$slug"
    # Cut the clip into stills: the page draws them one by one as the visitor scrolls.
    ffmpeg -y -loglevel error -i "$src" -vf "fps=${FPS:-24},scale='min(1920,iw)':-2" -q:v 3 "public/media/$slug/%04d.jpg"
    frames=$(find "public/media/$slug" -name '*.jpg' | wc -l | tr -d ' ') ;;
  *.jpg|*.jpeg|*.png|*.webp)
    out="$slug.jpg"
    ffmpeg -y -loglevel error -i "$src" -vf "scale='min(2560,iw)':-2" -q:v 2 "public/media/$out" ;;
  *) echo "Unsupported file: $src" >&2; exit 1 ;;
esac
node -e 'const fs=require("fs"),f="public/media/manifest.json",m=JSON.parse(fs.readFileSync(f)),[stop,out,n]=process.argv.slice(1);m[stop]=n?{dir:out,frames:+n}:out;fs.writeFileSync(f,JSON.stringify(m,null,2)+"\n")' "$stop" "$out" ${frames:-}
echo "Added $out to $stop"
