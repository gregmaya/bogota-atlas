#!/bin/zsh -il
# Double-click to open the private preview on this Mac. Close the window to stop it.
cd "${0:A:h}" || exit 1
url=http://localhost:4400/bogota-atlas/
if curl -s -o /dev/null "$url"; then
  open "$url"
elif [[ ! -f build/preview/index.html ]]; then
  echo "No preview built yet. Run: npm run preview:build"
else
  echo "Atlas preview: $url  (keep this window open)"
  npm run --silent preview:open
fi
