@echo off
setlocal enabledelayedexpansion
title Shaadi Studio
cd /d "%~dp0"
color 0E

echo.
echo  ==========================================
echo    SHAADI STUDIO  -  start
echo  ==========================================
echo.
echo  [1/3] Node.js check kar raha hoon...
where node >nul 2>nul
if errorlevel 1 goto nonode
for /f "delims=" %%v in ('node -v 2^>nul') do echo        OK - Node.js %%v
echo.
echo  [2/3] Server start ho raha hai...
echo        IS WINDOW KO BAND MAT KARO.
echo        Band karne se app ruk jayega.
echo.
start "" powershell -NoProfile -WindowStyle Hidden -Command "Start-Sleep -Seconds 3; Start-Process 'http://localhost:3000'"
echo  [3/3] 3 second me browser khud khul jayega:
echo        http://localhost:3000
echo.
echo  ------------------------------------------
echo   Kuch kaam karna ho to isi window me
echo   likh kar Enter nahi dabana - bas chhod do.
echo   Band karna hai to window band kar do
echo   ya Ctrl + C dabao.
echo  ------------------------------------------
echo.
node server.js
echo.
echo  Server band ho gaya.
echo  Agar upar koi ERROR line dikhi, uska screenshot bhej do.
pause
exit /b

:nonode
color 0C
echo.
echo  ==========================================
echo    NODE.JS INSTALL NAHI HAI
echo  ==========================================
echo.
echo  1. Browser me kholo: https://nodejs.org
echo  2. Bada green button "LTS" wala dabao (Download Node.js LTS)
echo  3. Download hone par usko double-click karke Next-Next-Finish
echo  4. PC RESTART karo
echo  5. Phir ye file dobara double-click karo
echo.
pause
exit /b
