@echo off
title Shaadi Studio - public link
cd /d "%~dp0"
color 0B
echo.
echo  ==========================================
echo    PUBLIC LINK (doston ko bhejne ke liye)
echo  ==========================================
echo.
echo  ZAROORI:
echo   1. Pehle START-WINDOWS.bat chalao (server chalu ho)
echo   2. Ye window khuli rakho jab tak log invite dekh rahe hain
echo   3. Internet chahiye
echo.
echo  Ye ek https://....loca.lt link banayega jo kisi bhi
echo  phone me khulega. Neeche "your url is:" ke aage
echo  jo link aaye wahi copy karke bhejo.
echo.
pause
npx -y localtunnel --port 3000
pause
