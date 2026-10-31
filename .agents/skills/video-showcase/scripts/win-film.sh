#!/usr/bin/env bash
# Films in Windows Edge (headed, on the GPU: ~60 fps against ~24 in WSL headless) with Windows Node, then encodes
# the frames here, reading them straight from the Windows folder.
# Usage (from the repo root):
#   bash .tmp-claude/showcase/win-film.sh nav [old new]      chapter 2's walk (nav2.mjs)
#   bash .tmp-claude/showcase/win-film.sh scenes [name ...]  the other chapters (record.mjs; no names = all of them)
set -euo pipefail
SHOW=.tmp-claude/showcase
WIN='C:\Users\sinat\AppData\Local\Temp\hut-rec'
W=/mnt/c/Users/sinat/AppData/Local/Temp/hut-rec
what=${1:?nav or scenes}; shift
case "$what" in
  nav) script=nav2.mjs ;;
  scenes) script=record.mjs ;;
  *) echo "nav or scenes" >&2; exit 1 ;;
esac
mkdir -p "$W"
cp "$SHOW/rec-lib.mjs" "$SHOW/nav2.mjs" "$SHOW/record.mjs" "$W/"
[ -f "$W/package.json" ] || echo '{"private":true,"type":"module"}' > "$W/package.json"
if [ ! -d "$W/node_modules/@playwright/test" ]; then
  (cd /mnt/c && cmd.exe /c "cd /d $WIN && npm install --no-audit --no-fund @playwright/test@1.64.1" | tr -d '\r')
fi
rm -rf "$W/clips"; mkdir -p "$W/clips"
(cd /mnt/c && cmd.exe /c "cd /d $WIN && set CLIPS_DIR=clips&& node $script $*" | tr -d '\r')

# ---- Encode each filmed clip into clips/ ----
shopt -s nullglob
for d in "$W"/clips/*.mp4.frames; do
  name=$(basename "$d" .frames)
  cp "$W/clips/$name.times.json" "$SHOW/clips/" 2>/dev/null || true
  [ -f "$W/clips/${name%.mp4}.json" ] && cp "$W/clips/${name%.mp4}.json" "$SHOW/clips/"
  node -e "import('./$SHOW/rec-lib.mjs').then((m) => m.encodeFrames('$SHOW/clips/$name', process.argv[1])).then(() => console.log('encoded $name'))" "$d" &
  # A few encodes at a time.
  while [ "$(jobs -rp | wc -l)" -ge 4 ]; do wait -n; done
done
wait
