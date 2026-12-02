@echo off
title SEV MinIO - Documentos de validacion
setlocal

set "MINIO_DIR=%USERPROFILE%\Desktop\MinIO"
if not exist "%MINIO_DIR%\minio.exe" (
  echo [ERROR] No se encontro MinIO en:
  echo         %MINIO_DIR%\minio.exe
  echo.
  echo Ajusta la ruta en este archivo o coloca la carpeta MinIO en el Escritorio.
  pause
  exit /b 1
)

cd /d "%MINIO_DIR%"
set "MINIO_ROOT_USER=minioadmin"
set "MINIO_ROOT_PASSWORD=minioadmin"

echo ============================================================
echo   MinIO - Almacenamiento de documentos
echo   API:      http://127.0.0.1:9000
echo   Consola:  http://127.0.0.1:9001
echo   Usuario:  minioadmin
echo   Clave:    minioadmin
echo ============================================================
echo.
echo Deja esta ventana abierta mientras uses el sistema.
echo.

.\minio.exe server .\datos --console-address ":9001" --license ".\minio.license"
