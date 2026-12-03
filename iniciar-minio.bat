@echo off
title SEV MinIO - Documentos de validacion
setlocal

set "MINIO_DIR=%USERPROFILE%\Desktop\MinIO"
set "MINIO_ROOT_USER=minioadmin"
set "MINIO_ROOT_PASSWORD=minioadmin"

REM Toma las credenciales del .env para que Docker y MinIO local usen las mismas.
if exist "%~dp0.env" (
  for /f "usebackq tokens=1,* delims==" %%A in (`findstr /b "MINIO_ACCESS_KEY=" "%~dp0.env"`) do set "MINIO_ROOT_USER=%%B"
  for /f "usebackq tokens=1,* delims==" %%A in (`findstr /b "MINIO_SECRET_KEY=" "%~dp0.env"`) do set "MINIO_ROOT_PASSWORD=%%B"
)

if not exist "%MINIO_DIR%\minio.exe" (
  echo [ERROR] No se encontro MinIO en:
  echo         %MINIO_DIR%\minio.exe
  echo.
  echo Ajusta la ruta en este archivo o coloca la carpeta MinIO en el Escritorio.
  pause
  exit /b 1
)

cd /d "%MINIO_DIR%"

echo ============================================================
echo   MinIO - Almacenamiento de documentos
echo   API:      http://127.0.0.1:9000
echo   Consola:  http://127.0.0.1:9001
echo   Usuario:  %MINIO_ROOT_USER%
echo ============================================================
echo.
echo Deja esta ventana abierta mientras uses el sistema.
echo.

.\minio.exe server .\datos --console-address ":9001" --license ".\minio.license"
