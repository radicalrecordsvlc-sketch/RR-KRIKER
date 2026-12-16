#!/usr/bin/env bash
# 4K vertical promo (2160x3840) at 120 fps, with exact 60 fps copies, from the real plugin UI plus the radical-video skill shots.
# Timeline (160 BPM, 1 bar = 1.5 s, 42 s = 5040 frames at 120 fps):
#   0-3 s     ignition of the RR emblem (skill)            frames    0- 359
#   3-13.5    real UI, recaptured natively in 4K             frames  360-1619
#   13.5-15   wave tunnel on the 1st drum fill (skill)       frames 1620-1799
#   15-25.5   real UI                                        frames 1800-3059
#   25.5-27   tunnel, 2nd fill                               frames 3060-3239
#   27-37.5   real UI                                        frames 3240-4499
#   37.5-39   tunnel, 3rd fill                               frames 4500-4679
#   39-42     end card with the verified offer (skill)       frames 4680-5039
# One continuous audio track: build/audio.wav (render-audio, unchanged) cut to 42 s with the same loudnorm as build.sh.
# Needs: node + playwright, g++, ffmpeg, and a Python with numpy scipy opencv-python-headless moderngl pillow (PY=...).
# Usage: ./build-4k.sh [audio logo capture shots encode assemble copies verify]   (no argument = all stages, in order)
# The UI capture is the slow stage (~5 s per 4K frame per worker on CPU): ~1.5 h for 3780 frames with 4 workers.
# The circuit-board interior (~27 s) takes ~50 s per 4K frame: PROMO_SHOT_TIMEOUT raises the 30 s screenshot timeout.
set -euo pipefail
cd "$(dirname "$0")"; HERE=$(pwd); SKILL=$(cd ../../.claude/skills/radical-video/scripts && pwd)
PY=${PY:-python3}; W=${W:-build/4k}; FPS=120; SIZE=2160x3840
mkdir -p "$W"
TITLE=/usr/share/fonts/opentype/inter/InterDisplay-BlackItalic.otf; BODY=/usr/share/fonts/opentype/inter/Inter-Regular.otf
stage_audio(){
  [ -f build/timeline.txt ] || node export-timeline.cjs
  g++ -std=c++17 -O2 render-audio.cpp -o "$W/render-audio"
  mkdir -p "$W/a"; cp build/timeline.txt "$W/a/"; METER_FPS=$FPS "$W/render-audio" "$W/a"   # audio identical, meters at 120 Hz
  ffmpeg -y -v error -i "$W/a/audio.wav" -af "loudnorm=I=-14:TP=-1.5:LRA=11" -ar 48000 -t 42 -c:a pcm_s24le "$W/master-audio.wav"
}
stage_logo(){  # the emblem is 447 px: upscale x4 with smoothed alpha edges so it holds at 4K
  "$PY" - "$HERE/../../Web/logo_emblem.png" "$W/logo_emblem_x4.png" <<'E'
import sys,cv2,numpy as np
im=cv2.imread(sys.argv[1],cv2.IMREAD_UNCHANGED).astype(np.float32)/255;k=4;h,w=im.shape[:2]
up=cv2.resize(cv2.copyMakeBorder(im,8,8,8,8,cv2.BORDER_CONSTANT,value=0),((w+16)*k,(h+16)*k),interpolation=cv2.INTER_CUBIC)
a=cv2.GaussianBlur(np.clip(up[...,3],0,1),(0,0),1.6);a=np.clip((a-.5)*2.2+.5,0,1);a=a*a*(3-2*a)
cv2.imwrite(sys.argv[2],(np.dstack([np.clip(cv2.GaussianBlur(up[...,:3],(0,0),1.0),0,1),a])*255+.5).astype(np.uint8))
E
}
stage_capture(){  # 4 workers over the three UI segments
  export PROMO_SHOT_TIMEOUT=600000 PROMO_FPS=$FPS PROMO_SCALE=2 METERS=$W/a/meters.json METERS_FPS=$FPS FRAMES_DIR=$W/frames
  run(){ for r in "$@"; do node capture.cjs "${r%-*}" "${r#*-}"; done; }
  run 360-1305 & run 1305-1620 1800-2430 & run 2430-3060 3240-3555 & run 3555-4500 & wait
}
stage_shots(){
  "$PY" "$SKILL/ignicion/ignicion.py" "$W/logo_emblem_x4.png" "$W/s0-ignicion.mp4" --size $SIZE --fps $FPS --bpm 160
  for t in 13.5:1 25.5:2 37.5:3; do
    "$PY" "$SKILL/tunel/tunel.py" "$W/master-audio.wav" "$W/s-tunel${t#*:}.mp4" --start "${t%:*}" --duration 1.5 --bpm 160 --fps $FPS --size $SIZE --samples 49
  done
  "$PY" "$SKILL/cierre/cierre.py" "$W/logo_emblem_x4.png" "$W/s9-cierre.mp4" --font "$TITLE" --body-font "$BODY" \
    --top "RADICAL" --bottom "KRICKER" --platform "VST3 · WINDOWS · MACOS" --cta "DEMO GRATIS 7 DÍAS" --url "payhip.com/b/RfxtX" \
    --duration 3 --fps $FPS --size $SIZE
}
stage_encode(){  # UI frame ranges -> near-lossless intermediates
  for r in 1:360:1620 2:1800:3060 3:3240:4500; do IFS=: read -r n a b <<<"$r"
    ffmpeg -y -v error -framerate $FPS -start_number "$a" -i "$W/frames/%05d.jpg" -frames:v $((b-a)) \
      -c:v libx264 -preset medium -crf 10 -pix_fmt yuv420p -colorspace bt709 -color_primaries bt709 -color_trc bt709 "$W/s-ui$n.mp4"
  done
}
stage_assemble(){
  rm -f "$W/RADICAL-KRICKER-Promo-4K-120fps.mp4"
  "$PY" "$SKILL/montar.py" "$W/s0-ignicion.mp4" "$W/s-ui1.mp4" "$W/s-tunel1.mp4" "$W/s-ui2.mp4" "$W/s-tunel2.mp4" "$W/s-ui3.mp4" "$W/s-tunel3.mp4" "$W/s9-cierre.mp4" \
    --audio "$W/master-audio.wav" --fps $FPS --size $SIZE --out "$W/RADICAL-KRICKER-Promo-4K-120fps.mp4"
}
stage_copies(){  # 120 -> 60 keeps every other frame exactly (fps filter on an integer ratio)
  M="$W/RADICAL-KRICKER-Promo-4K-120fps.mp4"
  ffmpeg -y -v error -i "$M" -vf fps=60 -c:v libx264 -preset slow -crf 16 -maxrate 40M -bufsize 80M -g 120 -pix_fmt yuv420p -profile:v high \
    -colorspace bt709 -color_primaries bt709 -color_trc bt709 -c:a copy -movflags +faststart "$W/RADICAL-KRICKER-Promo-4K-60fps.mp4"
  ffmpeg -y -v error -i "$M" -vf "fps=60,scale=1080:1920:flags=lanczos" -c:v libx264 -preset slow -crf 17 -maxrate 14M -bufsize 28M -g 120 -pix_fmt yuv420p \
    -profile:v high -colorspace bt709 -color_primaries bt709 -color_trc bt709 -c:a copy -movflags +faststart "$W/RADICAL-KRICKER-Promo-1080p-60fps.mp4"
}
stage_verify(){
  "$PY" "$SKILL/verificar.py" "$W/RADICAL-KRICKER-Promo-4K-120fps.mp4" --fps 120 --size $SIZE --duration 42
  "$PY" "$SKILL/verificar.py" "$W/RADICAL-KRICKER-Promo-4K-60fps.mp4" --fps 60 --size $SIZE --duration 42
  "$PY" "$SKILL/verificar.py" "$W/RADICAL-KRICKER-Promo-1080p-60fps.mp4" --fps 60 --size 1080x1920 --duration 42
}
stages=${*:-audio logo capture shots encode assemble copies verify}
for s in $stages; do echo "== $s"; "stage_$s"; done
