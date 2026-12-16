#!/usr/bin/env bash
# Builds the vertical promo (1080x1920, 60 fps, 42 s) from the real plugin UI and the real synth engine.
# Needs: g++, node + playwright (Chromium), ffmpeg.
set -euo pipefail
cd "$(dirname "$0")"; mkdir -p build
node export-timeline.cjs
g++ -std=c++17 -O2 render-audio.cpp -o build/render-audio && ./build/render-audio build
rm -rf build/frames
TOTAL=$(node -e "const c=require('./choreo.cjs');console.log(Math.round(c.DURATION*c.FPS))"); Q=$(( (TOTAL+3)/4 ))
pids=(); for i in 0 1 2 3; do node capture.cjs $((i*Q)) $(( (i+1)*Q<TOTAL ? (i+1)*Q : TOTAL )) & pids+=($!); done
for p in "${pids[@]}"; do wait "$p"; done
FPS=$(node -p "require('./choreo.cjs').FPS")
ffmpeg -y -hide_banner -loglevel error -framerate "$FPS" -i build/frames/%05d.jpg -i build/audio.wav \
  -c:v libx264 -preset veryfast -crf 18 -maxrate 16M -bufsize 18M -pix_fmt yuv420p -profile:v high -movflags +faststart \
  -af "loudnorm=I=-14:TP=-1.5:LRA=11" -ar 48000 -c:a aac -b:a 256k -shortest RADICAL-KRICKER-Promo-9x16.mp4
echo "wrote $(pwd)/RADICAL-KRICKER-Promo-9x16.mp4"
