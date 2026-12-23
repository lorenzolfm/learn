# Every drawing parses, and every drawing a page asks for exists.
set -euo pipefail
src="$1"
status=0
for file in "$src"/scenes/*.js; do
  # Node reads an .mjs file as the module it is in the browser.
  cat "$file" >drawing.mjs
  node --check drawing.mjs || { echo "$file does not parse" >&2; status=1; }
done
names="$(grep -rhoP --include='*.md' '<div class="scene"[^>]*data-scene="\K[^"]+' "$src" | sort -u)"
for name in $names; do
  [ -f "$src/scenes/$name.js" ] || { echo "no drawing named $name" >&2; status=1; }
done
echo "$(wc -w <<<"$names") drawings in use"
exit "$status"
