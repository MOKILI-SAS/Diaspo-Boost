# Guide de déploiement & mise à jour — VPS Hostinger (MOKILI H03 / H04)

Ce guide explique comment pousser et déployer la mise à jour **DiaspoBoost (SEO/AEO + Backend Express + Dashboard CMS + Vitrine React)** sur votre VPS Hostinger.

---

## 1. Pré-requis sur le VPS Hostinger (première installation uniquement)

Connectez-vous en SSH à votre VPS Hostinger :
```bash
ssh root@VOTRE_IP_HOSTINGER
```

Si ce n'est pas encore installé sur le VPS :
```bash
# Node.js 20 LTS + Git + Nginx + PM2
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt-get update && sudo apt-get install -y nodejs git nginx certbot python3-certbot-nginx
sudo npm install -g pm2
```

Cloner le dépôt dans `/var/www/diaspo-boost` :
```bash
sudo mkdir -p /var/www
cd /var/www
git clone https://github.com/MOKILI-SAS/Diaspo-Boost.git diaspo-boost
cd /var/www/diaspo-boost
```

---

## 2. Configuration des variables d'environnement (`.env`)

### Backend (`/var/www/diaspo-boost/backend/.env`)
```env
NODE_ENV=production
PORT=4080
DB_DRIVER=file
# Ou pour MySQL 8 :
# DB_DRIVER=mysql
# DATABASE_URL=mysql://diaspoboost:MOT_DE_PASSE@127.0.0.1:3306/diaspoboost

FRONTEND_ORIGIN=https://diaspoboost.com,https://www.diaspoboost.com,https://diaspoboost.netlify.app
ADMIN_API_KEY=remplacer-par-une-cle-secrete-longue
ADMIN_EMAIL=contact@diaspoboost.com
ADMIN_PASSWORD=DiaspoBoost2026!
SMTP_FROM=DiaspoBoost <contact@diaspoboost.com>
```

### Frontend (`/var/www/diaspo-boost/frontend/.env.production`)
- **Si Frontend + Backend sont sur le même VPS Hostinger (recommandé avec Nginx ci-dessous) :**
  Laissez `VITE_API_URL` pointant vers `https://diaspoboost.com` (ou votre domaine configuré) afin que `/api/v1/...` passe directement par le proxy Nginx `/api/` :
  ```env
  VITE_API_URL=https://diaspoboost.com
  VITE_HERO_VIDEO=/media/hero.mp4
  VITE_SITE_URL=https://diaspoboost.com
  ```
- **Si Frontend est sur Netlify et Backend sur `api.diaspoboost.com` (Hybride H04) :**
  ```env
  VITE_API_URL=https://api.diaspoboost.com
  VITE_HERO_VIDEO=/media/hero.mp4
  VITE_SITE_URL=https://diaspoboost.com
  ```

---

## 3. Configuration Nginx + SSL (HTTPS)

Copiez la configuration modèle fournie dans le repo :
```bash
sudo cp /var/www/diaspo-boost/backend/nginx-sample.conf /etc/nginx/sites-available/diaspoboost
sudo ln -sf /etc/nginx/sites-available/diaspoboost /etc/nginx/sites-enabled/diaspoboost
sudo nginx -t && sudo systemctl reload nginx

# Activer HTTPS gratuit via Let's Encrypt :
sudo certbot --nginx -d diaspoboost.com -d www.diaspoboost.com -d api.diaspoboost.com
```

---

## 4. Pousser une mise à jour en 1 commande (à chaque `git push`)

Une fois le dépôt initialisé sur votre VPS Hostinger, exécutez simplement :

```bash
ssh root@VOTRE_IP_HOSTINGER "bash /var/www/diaspo-boost/deploy/hostinger-vps-deploy.sh"
```

Ou directement connecté sur le VPS :
```bash
cd /var/www/diaspo-boost
git pull origin master
chmod +x deploy/hostinger-vps-deploy.sh
./deploy/hostinger-vps-deploy.sh
```

Ce script effectue automatiquement :
1. `git pull origin master`
2. `npm ci && npx prisma generate && npm run build` (Backend)
3. `npm ci && npm run build` (Frontend + SEO `robots.txt`, `sitemap.xml`, `llms.txt`)
4. Redémarrage sans coupure de `diaspo-boost-api` sous **PM2**
5. Rechargement de **Nginx**
6. Vérification de santé sur `http://127.0.0.1:4080/api/v1/health`
