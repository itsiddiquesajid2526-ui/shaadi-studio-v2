@echo off
title Shaadi Studio - apna mobile link set karo
cd /d "%~dp0"
color 0B
echo.
echo  Apna Render / public link paste karo.
echo  Example:  https://shaadi-studio-41sg.onrender.com
echo.
set /p LINK=Link: 
if "%LINK%"=="" (
  echo  Kuch nahi likha - band.
  timeout /t 3 >nul & exit /b
)
> "public-url.txt" echo %LINK%
echo.
echo  Save ho gaya: public-url.txt
echo  Ab START-WINDOWS.bat chalao - Share tab me yahi link aayega.
echo.
timeout /t 4 >nul
