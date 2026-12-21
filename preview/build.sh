#!/bin/sh
# Builds the review preview against the preview Worker (small daily caps), then adds a
# header that keeps search engines from listing it. Never touches dist/ or GitHub Pages.
set -e
cd "$(dirname "$0")/.."
API=https://sillage-memory-preview.sillage-perfume.workers.dev
SITE_URL=https://sillage-preview.sillage-perfume.workers.dev VITE_MEMORY_API_URL="$API/api/analyze-memory" VITE_MUSIC_API_URL="$API/api/music" \
  npx vite build --outDir dist-preview --emptyOutDir
printf '/*\n  X-Robots-Tag: noindex, nofollow\n' > dist-preview/_headers
printf 'User-agent: *\nDisallow: /\n' > dist-preview/robots.txt
# The on-device backup reader's engine (about 26 MB) is over Cloudflare's 25 MB file limit,
# so the preview leaves it out. If Claude can't answer, the page shows its "try again" message.
printf '_headers\nbundle/ort-wasm-*.wasm\n' > dist-preview/.assetsignore
