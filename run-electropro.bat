@echo off
REM ===========================================================================
REM  ElectroPro - Gestion de magasin d'electromenager
REM  Lance l'application et ouvre le navigateur.
REM  Les donnees sont synchronisees avec Supabase (voir electropro_supabase.sql).
REM ===========================================================================
title ElectroPro - Lancement

SET "SCRIPT_DIR=%~dp0"
cd /d "%SCRIPT_DIR%"

REM --- Premiere execution : installation des dependances ---------------------
if not exist "node_modules" (
  echo.
  echo [ElectroPro] Premiere installation des dependances, merci de patienter...
  echo.
  call npm install
  if errorlevel 1 (
    echo.
    echo [ElectroPro] ERREUR : l'installation a echoue. Node.js est-il installe ?
    pause
    exit /b 1
  )
)

REM --- Demarrage du serveur applicatif (Vite) --------------------------------
echo [ElectroPro] Demarrage de l'application...
start "ElectroPro - Serveur" /D "%SCRIPT_DIR%" cmd /k npm run dev

REM --- Attente du demarrage puis ouverture du navigateur --------------------
timeout /t 7 /nobreak >nul
start "" http://localhost:5173

exit /b 0
