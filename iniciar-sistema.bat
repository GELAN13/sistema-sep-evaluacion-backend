@echo off
setlocal enabledelayedexpansion
title Sistema SEV Veracruz - Iniciar servicios
cd /d "%~dp0"

echo ============================================================
echo   SISTEMA DE EVALUACION INSTITUCIONAL SEV VERACRUZ
echo ============================================================
echo.
echo Verificando entorno y carpetas...
echo.

REM 1. Localizar la carpeta del frontend (soporta carpetas separadas en Escritorio, clonadas lado a lado o monorepo)
set "FRONTEND_DIR="

if exist "%~dp0..\sistema-sep-evaluacion-frontend" (
  set "FRONTEND_DIR=%~dp0..\sistema-sep-evaluacion-frontend"
) else if exist "%USERPROFILE%\Desktop\sistema-sep-evaluacion-frontend" (
  set "FRONTEND_DIR=%USERPROFILE%\Desktop\sistema-sep-evaluacion-frontend"
) else if exist "%USERPROFILE%\OneDrive\Escritorio\sistema-sep-evaluacion-frontend" (
  set "FRONTEND_DIR=%USERPROFILE%\OneDrive\Escritorio\sistema-sep-evaluacion-frontend"
) else if exist "%~dp0..\frontend" (
  set "FRONTEND_DIR=%~dp0..\frontend"
) else if exist "%~dp0..\..\sistema-sep-evaluacion-frontend" (
  set "FRONTEND_DIR=%~dp0..\..\sistema-sep-evaluacion-frontend"
)

if "%FRONTEND_DIR%"=="" (
  echo [AVISO] No se encontro la carpeta del frontend automaticamente.
  echo Asegurate de que 'sistema-sep-evaluacion-frontend' este junto a 'sistema-sep-evaluacion-backend' o en el Escritorio.
  echo.
  set /p "FRONTEND_DIR=Introduce la ruta de la carpeta frontend (o Enter para omitir): "
)

echo [OK] Backend: %~dp0
if not "%FRONTEND_DIR%"=="" (
  echo [OK] Frontend: %FRONTEND_DIR%
) else (
  echo [INFO] Se iniciara solo el Backend.
)
echo.

REM 2. Verificar dependencias de Node en Backend
if not exist "%~dp0node_modules" (
  echo Instalando dependencias del Backend (npm install)...
  pushd "%~dp0"
  call npm install
  popd
)

REM 3. Verificar dependencias de Node en Frontend
if not "%FRONTEND_DIR%"=="" (
  if not exist "%FRONTEND_DIR%\node_modules" (
    echo Instalando dependencias del Frontend (npm install)...
    pushd "%FRONTEND_DIR%"
    call npm install
    popd
  )
)

echo.
echo ============================================================
echo   Iniciando servicios...
echo   Asegurate de que MySQL / Docker este corriendo.
echo ============================================================
echo.

echo Abriendo Backend en http://localhost:4000 ...
start "SEV API Backend (puerto 4000)" /D "%~dp0" cmd /k npm start

timeout /t 2 /nobreak >nul

if not "%FRONTEND_DIR%"=="" (
  echo Abriendo Frontend en http://localhost:5173 ...
  start "SEV Web Frontend (puerto 5173)" /D "%FRONTEND_DIR%" cmd /k npm run dev

  timeout /t 3 /nobreak >nul
  start "" "http://localhost:5173"
)

echo.
echo Listo. Los servicios estan ejecutandose en segundo plano.
echo Para detener el sistema, simplemente cierra las ventanas de terminal que se abrieron.
echo.
pause
