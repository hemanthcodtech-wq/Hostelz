# Hostelzzz Production Deployment Guide — AWS EC2 + MongoDB Atlas + S3 + SES

This guide walks through deploying the **Hostelzzz** backend (`Server/`) on **AWS EC2 (Ubuntu)** with:
- **MongoDB Atlas** (managed replica set — required for atomic bed-locking ACID transactions)
- **AWS S3** (media storage via EC2 IAM Instance Role, no static AWS keys required)
- **AWS SES (SMTP)** (real Email OTP delivery)
- **Nginx + Let's Encrypt HTTPS + PM2**

---

## Architecture Overview

```text
Internet (HTTPS :443 via Let's Encrypt)
   │
   ▼
Nginx Reverse Proxy (AWS EC2 Ubuntu)
   ├── /            ──► Optional: client/dist (full-stack mode) or Vercel (API-only mode)
   ├── /api/        ──► Node.js / Express (127.0.0.1:5000, managed by PM2)
   └── /socket.io/  ──► Socket.IO WebSocket Upgrade (127.0.0.1:5000)
                           │
                           ├──► MongoDB Atlas (M0/M10+ Replica Set via TLS)
                           ├──► AWS S3 Private Bucket (via EC2 IAM Role)
                           └──► AWS SES SMTP (email-smtp.ap-south-1.amazonaws.com:587)
```

> **Note on directory casing:** On Ubuntu Linux paths are case-sensitive. The repo uses `Server/` (capital `S`) and `client/` (lowercase `c`).

---

## Step 1: Set Up MongoDB Atlas (Replica Set)

1. Sign in to [MongoDB Atlas](https://cloud.mongodb.com/) and create a cluster (Free **M0** works to start; **M10+** recommended for production workloads). Choose **AWS → Mumbai (`ap-south-1`)** to keep latency low with EC2.
2. Under **Database Access**, create a database user (e.g., `hostelzzz_app`) with a strong password and **Read and write to any database** (or scoped to `hostelzzz`).
3. Under **Network Access**, add your EC2 instance's **Elastic IP** (do not leave `0.0.0.0/0` open permanently once your Elastic IP is attached).
4. Click **Connect → Drivers** and copy your SRV URI:
   ```text
   mongodb+srv://<db_user>:<db_password>@<cluster>.mongodb.net/hostelzzz?retryWrites=true&w=majority
   ```
   *(All Atlas clusters are replica sets by default, so MongoDB transactions and `InventoryLock` work out of the box.)*

---

## Step 2: Set Up AWS S3 Media Bucket & IAM Role

1. In **AWS S3** (region `ap-south-1`), create a globally unique bucket (e.g., `hostelzzz-media-prod`).
2. Keep **Block all public access** enabled (private bucket). For public property/room/banner images you can later attach **CloudFront** with Origin Access Control and set `AWS_S3_PUBLIC_BASE_URL` to your CloudFront domain.
3. Open the bucket → **Permissions → Cross-origin resource sharing (CORS)** and paste [deploy/aws/s3-cors.json](../deploy/aws/s3-cors.json) (replace `https://yourdomain.com` with your real frontend origin(s)).
4. In **IAM → Policies → Create policy → JSON**, paste [deploy/aws/iam-s3-policy.json](../deploy/aws/iam-s3-policy.json) and replace `YOUR_BUCKET_NAME` with your bucket name. Name it e.g. `HostelzzzS3MediaPolicy`.
5. In **IAM → Roles → Create role**:
   - Trusted entity: **AWS service → EC2**
   - Attach `HostelzzzS3MediaPolicy`
   - Name it e.g. `HostelzzzEC2Role`
6. When launching (or modifying) your EC2 instance, attach `HostelzzzEC2Role`. This lets the backend leave `AWS_ACCESS_KEY_ID` and `AWS_SECRET_ACCESS_KEY` blank in `Server/.env` and authenticate automatically via temporary IAM role credentials.

---

## Step 3: Set Up AWS SES (SMTP) for Email OTP

1. Open **AWS SES** in `ap-south-1` (Mumbai).
2. Under **Verified identities → Create identity**:
   - Verify your **domain** (recommended — adds DKIM DNS records so OTP emails avoid spam) **or** a single sender email address for initial testing.
3. Under **SMTP settings → Create SMTP credentials**:
   - Download/copy the generated **SMTP Username** and **SMTP Password** (these are different from regular IAM keys).
4. Set in `Server/.env`:
   ```env
   SMTP_HOST=email-smtp.ap-south-1.amazonaws.com
   SMTP_PORT=587
   SMTP_SECURE=false
   SMTP_USER=<ses-smtp-username>
   SMTP_PASS=<ses-smtp-password>
   MAIL_FROM="Hostelzzz <no-reply@yourdomain.com>"
   ```
5. **Important — SES Sandbox:** New AWS SES accounts start in sandbox mode (you can only send to verified recipient emails). Go to **Account dashboard → Request production access** to send OTP emails to any customer email address.

---

## Step 4: Launch AWS EC2 Instance (Ubuntu)

1. In **EC2 → Launch instance**:
   - OS: **Ubuntu Server 24.04 LTS** (or 22.04 LTS)
   - Region: **`ap-south-1`** (same as Atlas, S3, and SES)
   - Instance type: **`t3.small`** recommended (2 vCPU, 2 GB RAM) or `t3.micro` minimum
   - Storage: `20 GB gp3`
   - IAM instance profile: **`HostelzzzEC2Role`**
2. **Security Group inbound rules** (open ONLY these three ports):
   - `22` (SSH) — restrict to **My IP**
   - `80` (HTTP) — `0.0.0.0/0` (for Let's Encrypt & redirect to HTTPS)
   - `443` (HTTPS) — `0.0.0.0/0`
   - **Never expose port `5000` publicly.**
3. Allocate and associate an **Elastic IP** to the instance, then:
   - Add that Elastic IP to **MongoDB Atlas → Network Access**.
   - Create an **A DNS record** (e.g., `api.yourdomain.com` → Elastic IP, and optionally `yourdomain.com` → Elastic IP for full-stack mode).

---

## Step 5: Bootstrap, Configure & Deploy on EC2

SSH into your EC2 instance:

```bash
ssh -i /path/to/your-key.pem ubuntu@<EC2_ELASTIC_IP>
```

1. **Clone the repository** into `/var/www/hostelzzz`:
   ```bash
   sudo mkdir -p /var/www/hostelzzz
   sudo chown -R $USER:$USER /var/www/hostelzzz
   git clone <YOUR_GIT_REPO_URL> /var/www/hostelzzz
   cd /var/www/hostelzzz
   ```

2. **Run one-time server bootstrap** (installs Node.js 22 LTS, PM2, Nginx, Certbot, UFW):
   ```bash
   bash deploy/aws/ec2-bootstrap.sh
   ```

3. **Create production `Server/.env`**:
   ```bash
   cp Server/.env.production.example Server/.env
   nano Server/.env
   ```
   Generate strong JWT secrets on the server:
   ```bash
   openssl rand -hex 32   # paste into JWT_ACCESS_SECRET
   openssl rand -hex 32   # paste into JWT_REFRESH_SECRET
   ```
   Fill in `MONGO_URI`, `FRONTEND_URL`, `CORS_ORIGINS`, `AWS_S3_BUCKET`, `SMTP_*`, `MAIL_FROM`, `SUPER_ADMIN_EMAIL`, and `SUPER_ADMIN_PASSWORD` (min 10 characters). Leave `AWS_ACCESS_KEY_ID` and `AWS_SECRET_ACCESS_KEY` blank when using the EC2 IAM Role.

4. **Install dependencies and run preflight verification**:
   ```bash
   cd /var/www/hostelzzz/Server
   npm ci --omit=dev
   npm run verify:aws
   ```
   Confirm **0 FAIL** across Environment, MongoDB Atlas Replica Set, AWS S3 (`HeadBucket`), and AWS SES SMTP (`verify()`).

5. **Bootstrap production baseline data & initial Super Admin (one-time, idempotent)**:
   ```bash
   npm run seed:prod
   ```
   *(Inserts baseline settings, categories, amenities, locations, subscription plans, and your `SUPER_ADMIN` user. It never inserts demo properties, customers, or bookings.)*

6. **Start backend via PM2**:
   ```bash
   cd /var/www/hostelzzz
   bash deploy/aws/deploy.sh
   # Or if hosting BOTH frontend & backend on this EC2:
   # bash deploy/aws/deploy.sh --with-client
   ```
   Enable auto-start on server reboot:
   ```bash
   pm2 startup
   # Copy and run the sudo command PM2 prints, then:
   pm2 save
   ```

7. **Configure Nginx & HTTPS (Let's Encrypt)**:
   - **API-only mode** (frontend hosted on Vercel):
     ```bash
     sudo cp /var/www/hostelzzz/deploy/aws/nginx-api-only.conf /etc/nginx/sites-available/hostelzzz
     ```
   - **Full-stack mode** (frontend built in `/var/www/hostelzzz/client/dist`):
     ```bash
     sudo cp /var/www/hostelzzz/deploy/aws/nginx-fullstack.conf /etc/nginx/sites-available/hostelzzz
     ```
   Edit the domain name, enable the site, reload Nginx, and run Certbot:
   ```bash
   sudo nano /etc/nginx/sites-available/hostelzzz
   sudo ln -sf /etc/nginx/sites-available/hostelzzz /etc/nginx/sites-enabled/hostelzzz
   sudo rm -f /etc/nginx/sites-enabled/default
   sudo nginx -t && sudo systemctl reload nginx
   sudo certbot --nginx -d api.yourdomain.com
   ```
   *(For full-stack mode, pass `-d yourdomain.com -d www.yourdomain.com`.)*

---

## Step 6: Connect the Frontend (`client/`)

- **If frontend is on Vercel** (API-only EC2):
  Set these environment variables in Vercel Project Settings and redeploy:
  ```env
  VITE_STANDALONE_DEMO=false
  VITE_API_BASE_URL=https://api.yourdomain.com/api/v1
  VITE_SOCKET_URL=https://api.yourdomain.com
  ```
  Also add your Vercel production URL to `FRONTEND_URL` and `CORS_ORIGINS` in `Server/.env` and `AllowedOrigins` in S3 CORS.
- **If frontend is hosted on the same EC2** (full-stack mode):
  Set in `client/.env.production` (or build env):
  ```env
  VITE_STANDALONE_DEMO=false
  VITE_API_BASE_URL=/api/v1
  VITE_SOCKET_URL=
  ```
  Then rebuild with `bash deploy/aws/deploy.sh --with-client`.

---

## Day-2 Operations

- **Deploy updates:**
  ```bash
  cd /var/www/hostelzzz
  bash deploy/aws/deploy.sh
  # Add --with-client if rebuilding frontend on EC2
  ```
- **Logs & process status:**
  ```bash
  pm2 status
  pm2 logs hostelzzz-api --lines 100
  ```
- **Health & API docs:**
  - `GET https://api.yourdomain.com/api/v1/health` → `200 OK` (`database: "connected"`)
  - Interactive Swagger docs: `https://api.yourdomain.com/api/docs`
- **Backups:**
  - Enable automated snapshots in **MongoDB Atlas → Backup**.
  - Optionally enable **S3 Versioning** on your media bucket.
- **Scaling past 1 PM2 instance:**
  - Add Redis (`REDIS_URL`), switch Socket.IO to `@socket.io/redis-adapter`, and move `node-cron` locks from in-memory `Set` to Redis `SET NX EX` before running multiple instances or EC2 nodes behind an ALB.
