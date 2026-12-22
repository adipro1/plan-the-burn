#!/bin/bash
# Makes the two video files of one version: encode.sh <finished frames> <sound.wav> <out without ending> <kbit/s webm> <crf mp4>
set -e
common=(-y -loglevel error -framerate 24 -start_number 1 -i "$1/%03d.png" -i "$2" -shortest -pix_fmt yuv420p -colorspace bt709 -color_primaries bt709 -color_trc bt709 -vf "scale=in_range=full:out_range=tv:out_color_matrix=bt709")
log=$(mktemp -d)
ffmpeg "${common[@]}" -c:v libvpx-vp9 -b:v "$4k" -row-mt 1 -g 240 -pass 1 -passlogfile "$log/p" -an -f null /dev/null
ffmpeg "${common[@]}" -c:v libvpx-vp9 -b:v "$4k" -row-mt 1 -g 240 -deadline good -cpu-used 1 -auto-alt-ref 0 -lag-in-frames 25 -pass 2 -passlogfile "$log/p" -c:a libopus -b:a 112k "$3.webm" &
ffmpeg "${common[@]}" -c:v libx264 -preset slow -crf "$5" -tune film -movflags +faststart -c:a aac -b:a 128k "$3.mp4" &
wait
ls -la "$3".*
