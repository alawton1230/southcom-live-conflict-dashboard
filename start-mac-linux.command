#!/bin/bash
cd "$(dirname "$0")" || exit 1
if ! command -v node >/dev/null; then echo "Node.js is missing. Install the LTS version from https://nodejs.org and try again."; read -r -p "Press Return to close."; exit 1; fi
if command -v caffeinate >/dev/null; then exec caffeinate -i node server.js; fi
exec node server.js
