#!/bin/bash
cd "$(dirname "$0")"
clear
echo ""
echo "  =========================================="
echo "    SHAADI STUDIO - start"
echo "  =========================================="
echo ""
echo "  [1/3] Node.js check..."
if ! command -v node >/dev/null 2>&1; then
  echo ""
  echo "  NODE.JS INSTALL NAHI HAI"
  echo "  1. https://nodejs.org  ->  LTS download  ->  install"
  echo "  2. Terminal band karke ye file dobara chalao"
  echo ""
  read -n 1 -s -r -p "  Band karne ke liye koi key dabao..."
  exit 1
fi
echo "        OK - Node.js $(node -v)"
echo ""
echo "  [2/3] Server start ho raha hai..."
echo "        IS WINDOW KO BAND MAT KARO."
echo ""
( sleep 3; open "http://localhost:3000" ) &
echo "  [3/3] Browser khud khulega: http://localhost:3000"
echo ""
node server.js
echo ""
echo "  Server band ho gaya."
read -n 1 -s -r -p "  Koi key dabao..."
