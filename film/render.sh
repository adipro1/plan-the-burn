#!/bin/bash
# Renders all missing frames. Every 4th frame first, so the motion can be judged early.
# render.sh <fine smoke> <close smoke> <out folder> <width> <samples>   (TALL=1 for the phone version)
here=$(dirname "$(readlink -f "$0")")
mkdir -p "$3"
missing() { # shot first last step
  for f in $(seq "$2" "$4" "$3"); do [ -s "$OUT/s$1_$(printf %03d "$f").png" ] || echo "$f"; done
}
OUT=$3
for step in 4 1; do
  for shot in "2 34 101" "4 149 216" "3 102 148" "1 1 34"; do
    set -- "$1" "$2" "$3" "$4" "$5"
    read -r n a b <<<"$shot"
    list=$(missing "$n" "$a" "$b" $step)
    [ -z "$list" ] && continue
    case $n in 1) smoke=$2 ;; 2) smoke=$1 ;; *) smoke= ;; esac
    nice -n 15 python3 "$here/shot$n.py" $smoke "$OUT" "$5" "$4" $list 2>&1 | grep -E '^frame|Error'
  done
done
