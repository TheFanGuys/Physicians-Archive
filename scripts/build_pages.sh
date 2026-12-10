#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
PAGES_BASE=/Physicians-Archive/ ASTRO_TELEMETRY_DISABLED=1 npm run build -- --outDir "$PWD/docs"
sed -i.bak 's@/Physicians-Archive/_astro/@./_astro/@g;s@/Physicians-Archive/assets/@./assets/@g' docs/index.html
rm docs/index.html.bak
touch docs/.nojekyll
python3 tests/check_batch.py
