#!/usr/bin/env bash
# Splyzo Backend - ek command setup (Mac / Linux)
# Chalao:  bash setup.sh
# Ye karega: npm install -> .env banana -> database ready -> seed -> server start
set -e
cd "$(dirname "$0")"

echo "==============================================="
echo "  Splyzo Backend Setup"
echo "==============================================="

if ! command -v node >/dev/null 2>&1; then
  echo "ERROR: Node.js nahi mila. Pehle https://nodejs.org se Node 20+ install karo."
  exit 1
fi
echo "Node: $(node --version)"

echo ""
echo "[1/4] Packages install ho rahe hain (npm install)..."
npm install

if [ ! -f .env ]; then
  cp .env.example .env
  echo "[2/4] .env ban gaya (.env.example se)"
else
  echo "[2/4] .env pehle se hai, wahi rakha"
fi

# Database mode chuno:
#  - Docker hai to PostgreSQL (asli database) setup hoga
#  - Docker nahi hai to demo mode (bina DB, data RAM mein) chalega
USE_PG=0
if command -v docker >/dev/null 2>&1 && docker info >/dev/null 2>&1; then
  USE_PG=1
fi

if [ "$USE_PG" = "1" ]; then
  echo ""
  echo "[3/4] Docker mila - PostgreSQL database start ho raha hai..."
  docker compose up -d db
  echo "Database ready hone ka wait..."
  for i in $(seq 1 30); do
    if docker compose exec -T db pg_isready -U splyzo >/dev/null 2>&1; then break; fi
    sleep 2
  done
  # .env mein DB_MODE=prisma karo
  if grep -q '^DB_MODE=' .env; then
    sed -i.bak 's/^DB_MODE=.*/DB_MODE=prisma/' .env && rm -f .env.bak
  else
    echo "DB_MODE=prisma" >> .env
  fi
  echo "Tables ban rahe hain + seed data ja raha hai..."
  npx prisma generate
  npx prisma db push
  npm run seed
else
  echo ""
  echo "[3/4] Docker nahi mila - DEMO mode chalega (database ki zaroorat nahi)."
  echo "      Data RAM mein rahega, server restart par seed data wapas aa jayega."
  echo "      Asli PostgreSQL ke liye Docker Desktop install karke setup.sh dobara chalao."
  if grep -q '^DB_MODE=' .env; then
    sed -i.bak 's/^DB_MODE=.*/DB_MODE=memory/' .env && rm -f .env.bak
  fi
fi

echo ""
echo "[4/4] Server start ho raha hai..."
echo "-----------------------------------------------"
echo "  Health check : http://localhost:4000/health"
echo "  API base     : http://localhost:4000/api/v1"
echo "  Demo OTP     : 123456"
echo "  Customer     : 9876543210"
echo "  Supplier     : 9811111111 (Sharma Traders)"
echo "  Admin        : 9999999999"
echo "  Band karne ke liye Ctrl+C dabao"
echo "-----------------------------------------------"
npm start
