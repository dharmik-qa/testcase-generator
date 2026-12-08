#!/usr/bin/env bash
set -e
cd "$(dirname "$0")"
node demo-app.mjs & APP=$!
trap 'kill $APP' EXIT
sleep 2
npx --no-install tsx cli.ts http://127.0.0.1:4599 --session member=demo-session.json --product "Demo Shop"
