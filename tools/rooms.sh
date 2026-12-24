#!/bin/zsh
# tools/rooms.sh: runs the room server on this computer, for the game on localhost. Nothing goes online.
cd "${0:h}/../rooms"; W=$(ls -t ~/.npm/_npx/*/node_modules/.bin/wrangler(N) | head -1); export WRANGLER_SEND_METRICS=false
exec ${=W:-npx wrangler} dev --port ${PORT:-5340} --var LOCAL:1 --show-interactive-dev-session=false
