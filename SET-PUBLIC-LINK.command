#!/bin/bash
cd "$(dirname "$0")"
echo ""
echo " Apna Render / public link paste karo"
echo " Example: https://shaadi-studio-41sg.onrender.com"
echo ""
read -p "Link: " LINK
if [ -n "$LINK" ]; then
  printf "%s\n" "$LINK" > public-url.txt
  echo " Save ho gaya: public-url.txt"
else
  echo " Kuch nahi likha."
fi
sleep 2
