#!/usr/bin/env bash
set -euo pipefail

# Hostelzzz — Idempotent Deploy / Update Script for AWS EC2
# Usage:
#   bash deploy/aws/deploy.sh                  # Backend only (e.g. client on Vercel)
#   bash deploy/aws/deploy.sh --with-client    # Backend + Vite frontend build on EC2
#   bash deploy/aws/deploy.sh --skip-verify    # Skip AWS/Mongo/SES preflight check

WITH_CLIENT=false
SKIP_VERIFY=false

for arg in "$@"; do
  case "$arg" in
    --with-client) WITH_CLIENT=true ;;
    --skip-verify) SKIP_VERIFY=true ;;
    *)
      echo "Unknown option: $arg" >&2
      echo "Usage: bash deploy/aws/deploy.sh [--with-client] [--skip-verify]" >&2
      exit 1
      ;;
  esac
done

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "${SCRIPT_DIR}/../.." && pwd)"

echo "==> Repo root: ${REPO_ROOT}"
cd "${REPO_ROOT}"

echo "==> Pulling latest code (fast-forward only)..."
git pull --ff-only

if [ ! -f "${REPO_ROOT}/Server/.env" ]; then
  echo "ERROR: ${REPO_ROOT}/Server/.env is missing!" >&2
  echo "Copy Server/.env.production.example to Server/.env and fill in production values." >&2
  exit 1
fi

echo "==> Installing backend production dependencies..."
cd "${REPO_ROOT}/Server"
npm ci --omit=dev
mkdir -p logs

if [ "${SKIP_VERIFY}" = false ]; then
  echo "==> Running AWS / MongoDB Atlas / S3 / SES preflight check..."
  npm run verify:aws
else
  echo "==> Skipping preflight check (--skip-verify)"
fi

if [ "${WITH_CLIENT}" = true ]; then
  echo "==> Installing and building frontend (client/)..."
  cd "${REPO_ROOT}/client"
  npm ci
  npm run build
fi

echo "==> Starting / reloading backend via PM2..."
cd "${REPO_ROOT}/Server"
pm2 startOrReload ecosystem.config.cjs --env production
pm2 save

echo "==> Waiting for API health check..."
sleep 3
curl -fsS http://127.0.0.1:5000/api/v1/health
echo ""
echo "==> Deploy completed successfully!"
