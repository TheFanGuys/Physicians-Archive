#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
mkdir -p collection/king-1858
cd collection/king-1858
url=https://archive.org/download/americanfamilyph00king
if [ ! -f original.pdf ] && [ -f ../../dist/collection/king-1858/original.pdf ]; then
  cp ../../dist/collection/king-1858/original.pdf original.pdf
fi
if [ ! -f original.pdf ]; then
  touch original.pdf.part
  curl --fail --location --retry 3 --continue-at - "$url/americanfamilyph00king.pdf" -o original.pdf.part
  printf '%s\n' '783167ba03ed3acf92bb1765ea53c5adb07b2938150b33e52723309bd21a95a4  original.pdf.part' | sha256sum -c -
  mv original.pdf.part original.pdf
fi
if [ ! -f scandata.xml ];then curl -fsSL --retry 3 "$url/americanfamilyph00king_scandata.xml" -o scandata.xml;fi
