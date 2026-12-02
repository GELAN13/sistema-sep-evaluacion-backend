@echo off
setlocal enabledelayedexpansion
title Sistema SEV Veracruz - Instalacion inicial
cd /d "%~dp0"

set "PG_BIN=C:\Program Files\PostgreSQL\17\bin"
set "MINIO_DIR=%USERPROFILE%\Desktop\MinIO"

echo ============================================================
echo   INSTALACION INICIAL - SISTEMA DE EVALUACION SEV
echo ============================================================
echo.
echo Este proceso:
echo   1. Instala dependencias de Backend y Frontend.
echo   2. Inicia PostgreSQL y MinIO si estan detenidos.
echo   3. CREA/REINICIA la base de datos con datos de demostracion.
echo   4. Crea el bucket privado de documentos en MinIO.
echo.
echo ADVERTENCIA: la base de datos actual se reiniciara.
echo Si tienes informacion real, cancela y genera un respaldo primero.
echo.
pause

REM ------------------------------------------------------------------
REM Frontend
REM ------------------------------------------------------------------
set "FRONTEND_DIR="
if exist "%~dp0..\sistema-sep-evaluacion-frontend" (
  set "FRONTEND_DIR=%~dp0..\sistema-sep-evaluacion-frontend"
) else if exist "%USERPROFILE%\Desktop\sistema-sep-evaluacion-frontend" (
  set "FRONTEND_DIR=%USERPROFILE%\Desktop\sistema-sep-evaluacion-frontend"
) else if exist "%USERPROFILE%\OneDrive\Escritorio\sistema-sep-evaluacion-frontend" (
  set "FRONTEND_DIR=%USERPROFILE%\OneDrive\Escritorio\sistema-sep-evaluacion-frontend"
)

if "%FRONTEND_DIR%"=="" (
  echo [AVISO] No se encontro la carpeta del frontend.
  echo         Instala solo el backend o coloca el frontend junto al backend.
)

REM ------------------------------------------------------------------
REM PostgreSQL
REM ------------------------------------------------------------------
set "PG_ISREADY=%PG_BIN%\pg_isready.exe"
if not exist "%PG_ISREADY%" set "PG_ISREADY=pg_isready"

"%PG_ISREADY%" -h 127.0.0.1 -p 5432 >nul 2>&1
if errorlevel 1 (
  echo [BD] Iniciando PostgreSQL...
  net start postgresql-x64-17 >nul 2>&1
  for /L %%i in (1,1,15) do (
    "%PG_ISREADY%" -h 127.0.0.1 -p 5432 >nul 2>&1
    if not errorlevel 1 goto :pg_listo
    timeout /t 1 /nobreak >nul
  )
  echo [ERROR] PostgreSQL no esta activo. Inicia el servicio postgresql-x64-17.
  pause
  exit /b 1
)
:pg_listo
echo [OK] PostgreSQL activo.
echo.

REM ------------------------------------------------------------------
REM MinIO
REM ------------------------------------------------------------------
powershell -NoProfile -Command "if (Get-NetTCPConnection -LocalPort 9000 -State Listen -ErrorAction SilentlyContinue) { exit 0 } else { exit 1 }"
if errorlevel 1 (
  if exist "%MINIO_DIR%\minio.exe" (
    echo [MinIO] Iniciando almacenamiento de documentos...
    start "SEV MinIO (9000/9001)" "%~dp0iniciar-minio.bat"
    timeout /t 7 /nobreak >nul
  ) else (
    echo [ERROR] No se encontro MinIO en %MINIO_DIR%.
    echo         Instala MinIO o ajusta la ruta en iniciar-minio.bat.
    pause
    exit /b 1
  )
)
echo [OK] MinIO activo.
echo.

REM ------------------------------------------------------------------
REM Archivo .env
REM ------------------------------------------------------------------
if not exist "%~dp0.env" (
  echo [CONF] Creando .env a partir de .env.example...
  copy "%~dp0.env.example" "%~dp0.env" >nul
)

REM ------------------------------------------------------------------
REM Dependencias
REM ------------------------------------------------------------------
echo [NPM] Instalando dependencias del Backend...
call npm.cmd install
if errorlevel 1 (
  echo [ERROR] Fallo npm install del Backend.
  pause
  exit /b 1
)

if not "%FRONTEND_DIR%"=="" (
  echo.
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
echo.

REM ------------------------------------------------------------------
REM Base de datos y bucket
REM ------------------------------------------------------------------
echo [BD] Creando esquema y cargando datos de demostracion...
call npm.cmd run db:setup
if errorlevel 1 (
  echo [ERROR] No fue posible preparar la base de datos.
  pause
  exit /b 1
)
echo.

echo [MinIO] Verificando bucket de documentos...
call npm.cmd run minio:setup
if errorlevel 1 (
  echo [AVISO] El bucket no pudo prepararse. Revisa que MinIO este activo.
)

echo.
echo ============================================================
echo   INSTALACION TERMINADA
echo ============================================================
echo.
echo Cuentas de demostracion (contrasena 123456):
echo   admin@sev.gob.mx      Administrador principal
echo   accesos@sev.gob.mx    Administrador de accesos
echo   consulta@sev.gob.mx   Consulta gerencial
echo   rectoria@uv.mx        Universidad / subsistema
echo   fca@uv.mx             Institucion / facultad
echo.
echo Siguiente paso: ejecuta iniciar-sistema.bat
echo.
pause
