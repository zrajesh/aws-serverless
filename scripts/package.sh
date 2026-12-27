#!/usr/bin/env bash
# Zips the layer and each function into dist/ for upload in the console.
set -euo pipefail

root="$(cd "$(dirname "$0")/.." && pwd)"
out="$root/dist"
rm -rf "$out" && mkdir -p "$out"

(cd "$root/backend/layer" && npm --prefix nodejs install --omit=dev --silent && zip -qr "$out/layer.zip" nodejs)

for fn in get create update delete; do
  (cd "$root/backend/functions/$fn" && zip -qr "$out/$fn.zip" .)
done

ls -1 "$out"
