@echo off
rem Starts the local database and the website (Windows). Double-click to run.
rem Website: http://localhost:3001   Admin: http://localhost:3001/admin
cd /d "%~dp0"
set "PATH=%~dp0.tools\node;%PATH%"
start "Rentobots Global DB" cmd /k npm run db
timeout /t 5 /nobreak >nul
start "Rentobots Global site" cmd /k npm run dev
timeout /t 8 /nobreak >nul
start "" http://localhost:3001/admin
