#!/bin/zsh
# Builds the package and puts it with its page on threert.dev/bike-nyc/. DRY=1 only assembles and checks.
set -e; cd "$(dirname $0)/.."
node tools/build.ts
o=.threert/site/bike-nyc; rm -rf .threert/site; mkdir -p $o
cp -Rc .threert/package $o/package
credits=$(cd $o/package/files; ls credits__index-*.html)
sed "s|files/CREDITS|files/$credits|" site/index.html > $o/index.html; cp site/ride.jpg $o/
find $o -size +25M | grep . && { echo "over 25 MiB"; exit 1; }
# The account that holds the threert.dev zone: CLOUDFLARE_ACCOUNT_ID, or the one in the ThreeRT checkout next door.
export CLOUDFLARE_ACCOUNT_ID=${CLOUDFLARE_ACCOUNT_ID:-$(sed -nE 's/.*"account_id": "([^"]+)".*/\1/p' ../ThreeRT-bike/site/wrangler.jsonc)}
bunx wrangler@4 deploy --config site/wrangler.jsonc ${DRY:+--dry-run}
