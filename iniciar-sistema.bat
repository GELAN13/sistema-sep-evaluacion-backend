@echo off
setlocal enabledelayedexpansion
title Sistema SEV Veracruz - Iniciar servicios
cd /d "%~dp0"

set "MINIO_DIR=%USERPROFILE%\Desktop\MinIO"

echo ============================================================
echo   SISTEMA DE EVALUACION INSTITUCIONAL SEV VERACRUZ
echo ============================================================
echo.

REM ------------------------------------------------------------------
REM 1. Localizar el frontend
REM ------------------------------------------------------------------
set "FRONTEND_DIR="
if exist "%~dp0..\sistema-sep-evaluacion-frontend" (
  set "FRONTEND_DIR=%~dp0..\sistema-sep-evaluacion-frontend"
) else if exist "%USERPROFILE%\Desktop\sistema-sep-evaluacion-frontend" (
  set "FRONTEND_DIR=%USERPROFILE%\Desktop\sistema-sep-evaluacion-frontend"
) else if exist "%USERPROFILE%\OneDrive\Escritorio\sistema-sep-evaluacion-frontend" (
  set "FRONTEND_DIR=%USERPROFILE%\OneDrive\Escritorio\sistema-sep-evaluacion-frontend"
) else if exist "%~dp0..\frontend" (
  set "FRONTEND_DIR=%~dp0..\frontend"
)

if "%FRONTEND_DIR%"=="" (
  echo [AVISO] No se encontro automaticamente la carpeta del frontend.
  echo         Se esperaba: sistema-sep-evaluacion-frontend
  echo.
  echo [INFO] Se iniciara solo el Backend.
)

echo [OK] Backend:  %~dp0
if not "%FRONTEND_DIR%"=="" echo [OK] Frontend: %FRONTEND_DIR%
echo.

REM ------------------------------------------------------------------
REM 2. MySQL (contenedor Docker sep-equipo)
REM ------------------------------------------------------------------
call "%~dp0iniciar-mysql.bat"
if errorlevel 1 (
  echo.
  pause
  exit /b 1
)
echo.

REM ------------------------------------------------------------------
REM 3. MinIO (contenedor, instalacion local o ya activo en 9000)
REM ------------------------------------------------------------------
call :minio_activo
if not errorlevel 1 (
  echo [OK] MinIO activo en 127.0.0.1:9000.
) else (
  set "MINIO_INICIADO=0"
  docker --version >nul 2>&1
  if not errorlevel 1 (
    docker inspect minio-server >nul 2>&1
    if not errorlevel 1 (
      echo [MinIO] Iniciando contenedor minio-server...
      docker start minio-server >nul 2>&1
      call :esperar_minio
      if not errorlevel 1 set "MINIO_INICIADO=1"
    )
  )
  if "!MINIO_INICIADO!"=="0" (
    if exist "%MINIO_DIR%\minio.exe" (
      echo [MinIO] Iniciando almacenamiento local...
      start "SEV MinIO (9000/9001)" "%~dp0iniciar-minio.bat"
      call :esperar_minio
      if not errorlevel 1 set "MINIO_INICIADO=1"
    )
  )
  if "!MINIO_INICIADO!"=="1" (
    echo [OK] MinIO activo en 127.0.0.1:9000.
  ) else (
    echo [AVISO] No se encontro MinIO en Docker ni en %MINIO_DIR%.
    echo         Los documentos de validacion no podran subirse.
  )
)
echo.

REM ------------------------------------------------------------------
REM 4. Dependencias de Node
REM ------------------------------------------------------------------
if not exist "%~dp0node_modules" (
  echo [NPM] Instalando dependencias del Backend...
  call npm.cmd install
  if errorlevel 1 (
    echo [ERROR] Fallo npm install del Backend.
    pause
    exit /b 1
  )
)

if not "%FRONTEND_DIR%"=="" (
  if not exist "%FRONTEND_DIR%\node_modules" (
    echo [NPM] Instalando dependencias del Frontend...
    pushd "%FRONTEND_DIR%"
    call npm.cmd install
    popd
    if errorlevel 1 (
      echo [ERROR] Fallo npm install del Frontend.
      pause
      exit /b 1
    )
  )
)

REM ------------------------------------------------------------------
REM 5. Iniciar backend y frontend
REM ------------------------------------------------------------------
echo ============================================================
echo   Iniciando servicios...
echo ============================================================
echo.

echo [API] Backend en http://localhost:4000
start "SEV API Backend (4000)" /D "%~dp0" cmd /k npm.cmd run dev

timeout /t 3 /nobreak >nul

if not "%FRONTEND_DIR%"=="" (
  echo [WEB] Frontend en http://localhost:5173
  start "SEV Web Frontend (5173)" /D "%FRONTEND_DIR%" cmd /k npm.cmd run dev
  timeout /t 4 /nobreak >nul
  start "" "http://localhost:5173"
)

echo.
echo Listo. Ventanas abiertas:
echo   - SEV MinIO (si estaba detenido)
echo   - SEV API Backend
echo   - SEV Web Frontend
echo.
echo Para detener el sistema cierra esas ventanas.
echo Si es la primera vez, ejecuta antes: instalar-sistema.bat
echo.
pause
exit /b 0

:minio_activo
powershell -NoProfile -Command "if (Get-NetTCPConnection -LocalPort 9000 -State Listen -ErrorAction SilentlyContinue) { exit 0 } else { exit 1 }"
exit /b %errorlevel%

:esperar_minio
for /L %%i in (1,1,20) do (
  call :minio_activo
  if not errorlevel 1 exit /b 0
  timeout /t 1 /nobreak >nul
)
exit /b 1
