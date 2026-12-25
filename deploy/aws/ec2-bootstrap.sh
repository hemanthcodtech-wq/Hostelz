#!/usr/bin/env bash
set -euo pipefail

# Hostelzzz — One-time Ubuntu EC2 Server Bootstrap (22.04 / 24.04 LTS)
# Installs Node.js 22 LTS, PM2, Nginx, Certbot, Git, curl, and configures UFW.
# Usage: bash deploy/aws/ec2-bootstrap.sh

APP_DIR="/var/www/hostelzzz"
APP_USER="${SUDO_USER:-$USER}"

echo "==> Updating apt packages and installing base tools..."
sudo apt-get update -y
sudo DEBIAN_FRONTEND=noninteractive apt-get upgrade -y
sudo DEBIAN_FRONTEND=noninteractive apt-get install -y \
  curl \
  git \
  nginx \
  certbot \
  python3-certbot-nginx \
  ufw

echo "==> Installing Node.js 22 LTS..."
if ! command -v node >/dev/null 2>&1 || [ "$(node -p "process.versions.node.split('.')[0]")" -lt 22 ]; then
  curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
  sudo DEBIAN_FRONTEND=noninteractive apt-get install -y nodejs
fi

echo "==> Installing PM2 globally..."
sudo npm install -g pm2

echo "==> Configuring UFW firewall (OpenSSH + Nginx Full only)..."
sudo ufw allow OpenSSH
sudo ufw allow 'Nginx Full'
sudo ufw --force enable

echo "==> Preparing application directory at ${APP_DIR}..."
sudo mkdir -p "${APP_DIR}"
sudo chown -R "${APP_USER}:${APP_USER}" "${APP_DIR}"

echo "==> Ensuring Nginx is enabled and started..."
sudo systemctl enable nginx
sudo systemctl start nginx

cat <<'EOF'

Bootstrap complete! Installed versions:
EOF
echo "  Node.js: $(node -v)"
echo "  npm:     $(npm -v)"
echo "  PM2:     $(pm2 -v)"
echo "  Nginx:   $(nginx -v 2>&1)"

cat <<EOF

Next steps:
  1. Clone your repository into ${APP_DIR} (if not already present):
       git clone <YOUR_GIT_REPO_URL> ${APP_DIR}
  2. Create production environment file:
       cp ${APP_DIR}/Server/.env.production.example ${APP_DIR}/Server/.env
       nano ${APP_DIR}/Server/.env
  3. Install backend dependencies & run preflight checks:
       cd ${APP_DIR}/Server
       npm ci --omit=dev
       npm run verify:aws
  4. Bootstrap baseline production data & initial Super Admin (one-time):
       npm run seed:prod
  5. Deploy backend with PM2:
       bash ${APP_DIR}/deploy/aws/deploy.sh
       # Or include frontend build on the same EC2:
       # bash ${APP_DIR}/deploy/aws/deploy.sh --with-client
  6. Enable PM2 startup on reboot:
       pm2 startup
       # (Run the printed sudo command, then run: pm2 save)
  7. Install Nginx config (api-only or fullstack) & issue HTTPS cert:
       sudo cp ${APP_DIR}/deploy/aws/nginx-api-only.conf /etc/nginx/sites-available/hostelzzz
       sudo nano /etc/nginx/sites-available/hostelzzz
       sudo ln -sf /etc/nginx/sites-available/hostelzzz /etc/nginx/sites-enabled/hostelzzz
       sudo rm -f /etc/nginx/sites-enabled/default
       sudo nginx -t && sudo systemctl reload nginx
       sudo certbot --nginx -d api.yourdomain.com
EOF
