@echo off
setlocal
title SEV MySQL - Base de datos

set "MYSQL_CONTAINER=sep-equipo"
set "MYSQL_ROOT_PASSWORD=secret"
set "MYSQL_IMAGE=mysql:latest"
set "MYSQL_VOLUME=sep-mysql-data"
set "MYSQL_DOCKER_PORT=32768"
set "MYSQL_LOCAL_PORT=3306"

REM 1. Contenedor ya publicado en el puerto de Docker.
call :puerto_activo %MYSQL_DOCKER_PORT%
if not errorlevel 1 (
  echo [OK] MySQL activo en 127.0.0.1:%MYSQL_DOCKER_PORT%.
  exit /b 0
)

docker --version >nul 2>&1
set "DOCKER_OK=0"
if not errorlevel 1 set "DOCKER_OK=1"

REM 2. Contenedor existente (aunque este detenido).
if "%DOCKER_OK%"=="1" (
  docker inspect "%MYSQL_CONTAINER%" >nul 2>&1
  if not errorlevel 1 (
    echo [BD] Iniciando contenedor MySQL "%MYSQL_CONTAINER%"...
    docker start "%MYSQL_CONTAINER%" >nul 2>&1
    call :esperar_puerto %MYSQL_DOCKER_PORT%
    if not errorlevel 1 (
      echo [OK] MySQL activo en 127.0.0.1:%MYSQL_DOCKER_PORT%.
      exit /b 0
    )
    echo [AVISO] El contenedor "%MYSQL_CONTAINER%" no publica el puerto %MYSQL_DOCKER_PORT%.
    echo         Eliminalo con: docker rm -f %MYSQL_CONTAINER%
  )
)

REM 3. MySQL instalado en el equipo (sin Docker).
call :puerto_activo %MYSQL_LOCAL_PORT%
if not errorlevel 1 (
  echo [OK] MySQL local detectado en 127.0.0.1:%MYSQL_LOCAL_PORT%.
  exit /b 0
)

REM 4. Crear el contenedor por primera vez.
if "%DOCKER_OK%"=="1" (
  echo [BD] Creando contenedor MySQL "%MYSQL_CONTAINER%"...
  docker run -d --name "%MYSQL_CONTAINER%" ^
    -p %MYSQL_DOCKER_PORT%:3306 ^
    -e MYSQL_ROOT_PASSWORD=%MYSQL_ROOT_PASSWORD% ^
    -v %MYSQL_VOLUME%:/var/lib/mysql ^
    %MYSQL_IMAGE% >nul
  if errorlevel 1 (
    echo [ERROR] No fue posible crear el contenedor MySQL.
    exit /b 1
  )
  call :esperar_puerto %MYSQL_DOCKER_PORT%
  if not errorlevel 1 (
    echo [OK] MySQL activo en 127.0.0.1:%MYSQL_DOCKER_PORT%.
    exit /b 0
  )
  echo [ERROR] El contenedor no respondio en el tiempo esperado.
  echo         Revisa los registros con: docker logs %MYSQL_CONTAINER%
  exit /b 1
)

echo [ERROR] No se encontro MySQL.
echo         Instala MySQL local en el puerto %MYSQL_LOCAL_PORT%
echo         o Docker Desktop para usar el contenedor del sistema.
echo         Ajusta DB_USER y DB_PASSWORD en el archivo .env.
exit /b 1

:esperar_puerto
for /L %%i in (1,1,60) do (
  call :puerto_activo %1
  if not errorlevel 1 exit /b 0
  timeout /t 1 /nobreak >nul
)
exit /b 1

:puerto_activo
powershell -NoProfile -Command "if (Get-NetTCPConnection -LocalPort %1 -State Listen -ErrorAction SilentlyContinue) { exit 0 } else { exit 1 }"
exit /b %errorlevel%
