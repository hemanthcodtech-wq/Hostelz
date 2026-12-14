# Hostelzzz Production Deployment Guide (AWS EC2 Ubuntu)

## 1. Architecture Overview

```text
Internet (HTTPS :443 via Let's Encrypt)
   │
   ▼
Nginx Reverse Proxy (Ubuntu EC2)
   ├── /            ──► Static Vite Build (`Client/dist`)
   ├── /api/        ──► Node.js / Express (`127.0.0.1:5000` managed by PM2)
   └── /socket.io/  ──► Socket.IO WebSocket Upgrade (`127.0.0.1:5000`)
                           │
                           ▼
                    MongoDB Replica Set (`127.0.0.1:27017`, `rs0`)
                    (Never exposed on public security group!)
                           │
                           ▼
                    AWS S3 Private Bucket (via EC2 IAM Role)
```

## 2. EC2 & Firewall Hardening
- Open **only** ports `22` (SSH restricted to admin IP), `80` (HTTP redirect), and `443` (HTTPS).
- **Do NOT open port `27017` or `5000` in AWS Security Groups.**
- Enable UFW firewall:
  ```bash
  sudo ufw allow OpenSSH
  sudo ufw allow 'Nginx Full'
  sudo ufw enable
  ```

## 3. MongoDB Replica Set Setup (Required for ACID Transactions)
```bash
# In /etc/mongod.conf:
net:
  port: 27017
  bindIp: 127.0.0.1
replication:
  replSetName: "rs0"
security:
  authorization: enabled
```
Initialize replica set once:
```bash
mongosh --eval 'rs.initiate({_id: "rs0", members: [{ _id: 0, host: "127.0.0.1:27017" }]})'
```

## 4. Production Environment Setup
- `Client/.env.production`:
  ```env
  VITE_API_BASE_URL=/api/v1
  VITE_SOCKET_URL=
  ```
- `Server/.env` (set `NODE_ENV=production`, `USE_IN_MEMORY_DB=false`, `TRUST_PROXY=1`, `COOKIE_SECURE=true`, strong 64+ char JWT secrets, live `MONGO_URI`, Razorpay, S3 bucket & SMTP credentials; prefer EC2 IAM Instance Role over static AWS keys).

## 5. Build & Start with PM2
```bash
cd /var/www/hostelzzz/Client
npm ci
npm run build

cd /var/www/hostelzzz/Server
npm ci --omit=dev
mkdir -p logs
pm2 start ecosystem.config.cjs
pm2 save
pm2 startup
```

## 6. Nginx Configuration Example (`/etc/nginx/sites-available/hostelzzz`)
```nginx
server {
    listen 80;
    server_name hostelzzz.in www.hostelzzz.in;

    root /var/www/hostelzzz/Client/dist;
    index index.html;

    client_max_body_size 12M;

    # SPA fallback
    location / {
        try_files $uri $uri/ /index.html;
    }

    # REST API Reverse Proxy
    location /api/ {
        proxy_pass http://127.0.0.1:5000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }

    # Socket.IO WebSocket Proxy
    location /socket.io/ {
        proxy_pass http://127.0.0.1:5000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
    }
}
```
Enable SSL via Certbot:
```bash
sudo ln -s /etc/nginx/sites-available/hostelzzz /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
sudo certbot --nginx -d hostelzzz.in -d www.hostelzzz.in
```

## 7. Git Update Workflow
```bash
cd /var/www/hostelzzz
git pull origin main
cd Client && npm ci && npm run build
cd ../Server && npm ci --omit=dev && pm2 reload ecosystem.config.cjs
```

## 8. MongoDB Backup & Restore
Automated daily cron backup (`/etc/cron.d/hostelzzz-backup`):
```bash
0 2 * * * root mongodump --uri="mongodb://127.0.0.1:27017/hostelzzz?replicaSet=rs0" --archive=/var/backups/hostelzzz-$(date +\%F).gz --gzip
```
Restore from archive:
```bash
mongorestore --uri="mongodb://127.0.0.1:27017/hostelzzz?replicaSet=rs0" --archive=/var/backups/hostelzzz-2026-12-14.gz --gzip --drop
```

## 9. Health Check Endpoint
- `GET /api/v1/health` returns `200 OK` when Express & MongoDB are connected (`503` otherwise).
- Interactive API docs available at `/api/docs`.
