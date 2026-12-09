#!/usr/bin/env bash
# Pull main, rebuild the site, restart the server. Run as root on the VPS.
# Installed once as /usr/local/bin/chesster-deploy (root-owned copy, so a push can't change what sudo runs).
# The GitHub Actions deploy key can only run this script (forced command in authorized_keys).
set -euo pipefail
cd /opt/chesster
git pull --ff-only --quiet origin main
npm ci --no-audit --no-fund --loglevel=error
npm run build --silent
rsync -a --delete dist/ /var/www/chesster/
npm prune --omit=dev --no-audit --no-fund --loglevel=error
systemctl restart chesster
sleep 3
systemctl is-active --quiet chesster || { journalctl -u chesster -n 30 --no-pager; exit 1; }
echo "deployed $(git rev-parse --short HEAD)"
