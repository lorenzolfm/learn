#!/usr/bin/env bash
# Runs after `mdbook build`. Browsers keep the site's files for hours, and a
# drawing needs the kit.js it was written with: an old one leaves it blank. So
# the drawings are served from a folder named after their contents. They import
# each other by relative path, so a page gets all of them from one version.
set -euo pipefail
# The order of *.js is part of the name, and it depends on the locale.
export LC_ALL=C
cd "$(dirname "$0")"

[ -d book/scenes ] || { echo "no book/scenes; run mdbook build first" >&2; exit 1; }
version=$(cd book/scenes && sha256sum -- *.js | sha256sum | cut -c1-12)
now="scenes-$version"
mv book/scenes "book/$now"
find book -name '*.html' -exec sed -i -E "s#(src|href)=\"([^\"]*)scenes/(kit|stage)\.js\"#\1=\"\2$now/\3.js\"#g" {} +

pages=$(grep -rl --include='*.html' "$now/stage.js" book | wc -l)
[ "$pages" -gt 0 ] || { echo "no page loads $now/stage.js" >&2; exit 1; }
if grep -rlE --include='*.html' '"[^"]*scenes/(kit|stage)\.js"' book; then echo "the pages above still load scenes/" >&2; exit 1; fi

# A page kept from an earlier build asks for a folder that is gone. Send it to
# this one. A redirect isn't kept, so it can't tie an old name to new files.
cat > scenes.conf <<CONF
location ^~ /$now/ {
    try_files \$uri =404;
}
location ~ ^/scenes(-[0-9a-f]+)?/(?<drawing>[a-z0-9-]+\.js)\$ {
    return 302 /$now/\$drawing;
}
CONF
echo "$pages pages load $now"
