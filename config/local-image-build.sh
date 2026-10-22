#!/bin/sh
# Runs inside the Node 24 build container (see local-image.js): installs workspace
# dependencies when package-lock.json changed since the last local build, then compiles
# the packages Dockerfile.local copies into the API image. The install is skipped on
# repeat runs because a full workspace install costs minutes on a small host.
set -e

STAMP=node_modules/.librechat-local-lock-hash
LOCK_HASH=$(sha256sum package-lock.json | cut -d' ' -f1)

if [ ! -d node_modules ] || [ "$(cat "$STAMP" 2>/dev/null)" != "$LOCK_HASH" ]; then
  echo "package-lock.json changed (or node_modules is missing) - installing dependencies"
  npm ci --no-audit --no-fund
  echo "$LOCK_HASH" > "$STAMP"
fi

npm run build:data-provider
npm run build:data-schemas
npm run build:api
npm run build:client-package
npm run build:chat
npm run build:client
