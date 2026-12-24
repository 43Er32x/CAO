#!/bin/sh
# Construit, vérifie et publie sur le serveur (cao-site sur 127.0.0.1:3021, derrière nginx :3020 et le tunnel Cloudflare).
# Les tests d'accès sont bloquants : au moindre échec, rien n'est publié.
set -e
export PATH=/opt/node-24/bin:$PATH
cd "$(dirname "$0")/.."
pnpm install --frozen-lockfile
# Référence technique régénérée ; refus si une brique n'est pas documentée
node scripts/generer-doc.mjs
pnpm build
node scripts/test-acces.mjs
sudo rsync -a --delete --exclude .git --exclude data --exclude .astro ./ /srv/cao/app/
sudo chown -R root:root /srv/cao/app
sudo systemctl restart cao-site
for i in 1 2 3 4 5 6 7 8 9 10; do
  sleep 1
  if curl -fs -o /dev/null -H "Host: cao.getyourunicorn.com" http://127.0.0.1:3020/; then echo "En ligne."; exit 0; fi
done
echo "ATTENTION : le site ne répond pas après la mise en ligne (journalctl -u cao-site)." >&2
exit 1
