#!/bin/sh
# Construit et publie sur le serveur (cao-site sur 127.0.0.1:3021, derrière nginx :3020 et le tunnel Cloudflare).
set -e
cd "$(dirname "$0")/.."
pnpm install --frozen-lockfile
pnpm build
sudo rsync -a --delete --exclude .git --exclude data --exclude .astro ./ /srv/cao/app/
sudo chown -R root:root /srv/cao/app
sudo systemctl restart cao-site
