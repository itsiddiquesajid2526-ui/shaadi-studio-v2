@echo off
title Shaadi Studio - design ko Render par bhejo
cd /d "%~dp0"
color 0A
echo.
echo  ============================================
echo   Apna design internet wale link par bhejna
echo  ============================================
echo.
where node >nul 2>nul
if errorlevel 1 (
  echo  NODE.JS NAHI MILA. Pehle Node.js install karo: https://nodejs.org
  echo.
  pause
  exit /b
)
node push-to-render.js
echo.
echo  Upar jo link aaya hai - wahi WhatsApp par bhejna hai.
echo.
pause
