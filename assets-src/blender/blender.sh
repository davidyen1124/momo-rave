#!/bin/zsh
# One Blender on this Mac at a time, at full speed (-t 0, normal priority, Cycles on the Metal GPU in the scripts):
#   ./blender.sh -P scene.py -- cloth=cache
# Waits for /tmp/blender.lock (shared with other projects' runners) so two Blenders never run together.
B=/Applications/Blender.app/Contents/MacOS/Blender
cd "$(dirname "$0")"
until mkdir /tmp/blender.lock 2>/dev/null; do
  if [ -f /tmp/blender.lock/pid ] && ! kill -0 "$(cat /tmp/blender.lock/pid)" 2>/dev/null; then rm -rf /tmp/blender.lock; continue; fi
  sleep 5
done
echo $$ > /tmp/blender.lock/pid; echo "Momo Rave 3D $$" > /tmp/blender.lock/owner
trap 'rm -rf /tmp/blender.lock' EXIT INT TERM
$B -b -t 0 --factory-startup --python-exit-code 1 "$@"
st=$?
rm -rf /tmp/blender.lock; trap - EXIT INT TERM
exit $st
