#!/usr/bin/env bash
set -euo pipefail

# Script de mise à jour DiaspoBoost sur VPS Hostinger (Ubuntu/Debian + PM2 + Nginx)
APP_DIR="${APP_DIR:-/var/www/diaspo-boost}"
BRANCH="${BRANCH:-master}"

echo "=== [1/6] Récupération des dernières mises à jour Git ($BRANCH) ==="
cd "$APP_DIR"
git fetch origin
git checkout "$BRANCH"
git pull origin "$BRANCH"

echo "=== [2/6] Installation & Build Backend ==="
cd "$APP_DIR/backend"
npm ci
npx prisma generate
npm run build

echo "=== [3/6] Installation & Build Frontend ==="
cd "$APP_DIR/frontend"
npm ci
npm run build

echo "=== [4/6] Redémarrage API PM2 ==="
cd "$APP_DIR/backend"
if pm2 describe diaspo-boost-api >/dev/null 2>&1; then
  pm2 restart diaspo-boost-api --update-env
else
  pm2 start ecosystem.config.cjs --env production
fi
pm2 save

echo "=== [5/6] Rechargement Nginx ==="
if command -v nginx >/dev/null 2>&1; then
  sudo nginx -t && sudo systemctl reload nginx
fi

echo "=== [6/6] Vérification Santé API ==="
sleep 2
curl -fsS http://127.0.0.1:4080/api/v1/health
echo ""
echo "Déploiement terminé avec succès."
