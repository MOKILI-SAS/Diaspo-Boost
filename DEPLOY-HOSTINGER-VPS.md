# Mise à jour en production — VPS Hostinger (`www.diaspoboost.com` & `dash.diaspoboost.com`)

Votre site public est déjà en ligne sur votre VPS Hostinger (`www.diaspoboost.com`). Ce guide couvre la mise à jour directe vers la nouvelle version avec **Référencement SEO/AEO/LLM**, **Dashboard CMS complet (images, descriptions, sommets, bilans PDF)** et le sous-domaine dédié **`dash.diaspoboost.com`**.

---

## 1. Pré-requis DNS pour `dash.diaspoboost.com`

Dans la zone DNS de `diaspoboost.com` (Hostinger hPanel ou votre registrar) :
- Ajoutez un enregistrement **`A`** :
  - **Nom / Host :** `dash`
  - **Pointe vers :** l’adresse IPv4 de votre VPS Hostinger (la même IP que `www.diaspoboost.com`)
  - **TTL :** `300` (ou défaut)

---

## 2. Configuration `.env` sur le VPS

Connectez-vous en SSH à votre VPS Hostinger :
```bash
ssh root@VOTRE_IP_HOSTINGER
```

Vérifiez / mettez à jour `backend/.env` dans le dossier du projet sur votre VPS (ex: `/var/www/diaspo-boost/backend/.env`) :
```env
NODE_ENV=production
PORT=4080
DB_DRIVER=file
# Ou MySQL 8 si déjà actif :
# DB_DRIVER=mysql
# DATABASE_URL=mysql://diaspoboost:MOT_DE_PASSE@127.0.0.1:3306/diaspoboost

FRONTEND_ORIGIN=https://www.diaspoboost.com,https://diaspoboost.com,https://dash.diaspoboost.com
ADMIN_API_KEY=remplacer-par-une-cle-secrete-longue
ADMIN_EMAIL=contact@diaspoboost.com
ADMIN_PASSWORD=DiaspoBoost2026!
SMTP_FROM=DiaspoBoost <contact@diaspoboost.com>
```

> **Note importante :** `frontend/.env.production` utilise désormais un chemin relatif `/api/v1` et `/uploads/`, ce qui permet à `www.diaspoboost.com` ET `dash.diaspoboost.com` de partager la même API et la même médiathèque sans erreur CORS !

---

## 3. Mettre à jour Nginx (support `www.diaspoboost.com` + `dash.diaspoboost.com` + Upload 35 Mo)

Le fichier modèle [`backend/nginx-sample.conf`](backend/nginx-sample.conf) inclut :
- Le bloc serveur `www.diaspoboost.com` / `diaspoboost.com` (avec `llms.txt`, `robots.txt`, `sitemap.xml`, proxy `/api/` et `/uploads/`)
- Le bloc serveur `dash.diaspoboost.com` (avec `X-Robots-Tag: noindex, nofollow`, proxy `/api/` et `/uploads/`)
- `client_max_body_size 35M;` pour permettre le téléversement de bilans PDF volumineux et d'images haute définition depuis le dashboard.

Appliquer la configuration et générer le certificat SSL pour `dash.diaspoboost.com` :
```bash
sudo cp /var/www/diaspo-boost/backend/nginx-sample.conf /etc/nginx/sites-available/diaspoboost
sudo ln -sf /etc/nginx/sites-available/diaspoboost /etc/nginx/sites-enabled/diaspoboost
sudo nginx -t && sudo systemctl reload nginx

# Certificat HTTPS SSL pour le domaine principal et le dashboard :
sudo certbot --nginx -d www.diaspoboost.com -d diaspoboost.com -d dash.diaspoboost.com
```

---

## 4. Pousser la mise à jour sur le VPS en 1 commande

Depuis votre VPS (ou via SSH en adaptant `APP_DIR` si votre projet est dans un autre dossier que `/var/www/diaspo-boost`) :

```bash
cd /var/www/diaspo-boost
git pull origin master
chmod +x deploy/hostinger-vps-deploy.sh
./deploy/hostinger-vps-deploy.sh
```

Le script automatise :
1. `git pull origin master`
2. `npm ci && npx prisma generate && npm run build` (Backend + dossier `uploads/` conservé)
3. `npm ci && npm run build` (Frontend + SEO `robots.txt`, `sitemap.xml`, `llms.txt`)
4. Redémarrage de `diaspo-boost-api` sous **PM2** (`pm2 restart diaspo-boost-api --update-env`)
5. Rechargement de **Nginx**
6. Vérification automatique de `http://127.0.0.1:4080/api/v1/health`

---

## 5. Accès Production après mise à jour

- **Site Public :** `https://www.diaspoboost.com/`
- **Dashboard CMS :** `https://dash.diaspoboost.com/` *(et aussi `https://www.diaspoboost.com/admin`)*
- **Identifiant :** `contact@diaspoboost.com`
- **Mot de passe :** `DiaspoBoost2026!`
