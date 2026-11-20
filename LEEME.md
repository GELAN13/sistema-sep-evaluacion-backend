# Sistema de Evaluación Institucional SEP

Guía corta para instalar, correr y restaurar el sistema.

## Estructura

```text
sistema-sep-evaluacion/
├── backend/
│   ├── src/                         Código de la API
│   ├── docs/
│   │   ├── MANUAL-USUARIO.md        Manual por rol
│   │   └── img/                     Capturas
│   ├── database/
│   │   └── sistema_sep_evaluacion.dump
│   ├── database.sql
│   ├── iniciar-sistema.bat          Arranca backend y frontend
│   ├── .env
│   └── package.json
│
└── frontend/
    ├── src/                         Código de la interfaz
    ├── package.json
    └── vite.config.js
```

El backend y el frontend son carpetas independientes. Los documentos, la base de datos y el
arranque automático están dentro de `backend`.

## Qué necesitas

- Node.js 20 o superior.
- Docker Desktop con MySQL, o MySQL 8 instalado.
- Un navegador.

## 1. Instalar Node.js

Descarga la versión LTS desde:

```text
https://nodejs.org/
```

Instala con las opciones por defecto y abre PowerShell. Comprueba:

```powershell
node -v
npm.cmd -v
```

Si PowerShell bloquea `npm`, usa siempre `npm.cmd`.

## 2. Instalar o encender MySQL

Opción Docker, recomendada:

1. Instala Docker Desktop desde `https://www.docker.com/products/docker-desktop/`.
2. Abre Docker Desktop y espera a que diga Engine running.
3. Crea el contenedor la primera vez:

```powershell
docker run --name sep-equipo -e MYSQL_ROOT_PASSWORD=secret -p 32768:3306 -d mysql:8.4
```

4. Si el contenedor ya existe, solo enciéndelo:

```powershell
docker start sep-equipo
```

5. Comprueba que está activo:

```powershell
docker ps
```

Opción MySQL local:

1. Instala MySQL Community Server 8 desde `https://dev.mysql.com/downloads/mysql/`.
2. Usa el puerto 3306 y define la contraseña de root como `secret`.
3. En el archivo `.env` del backend usa `DB_PORT=3306`.

## 3. Configurar el backend

Entra a la carpeta del backend:

```powershell
cd C:\Users\angel\sistema-sep-evaluacion\backend
```

Si no existe el archivo `.env`, créalo:

```powershell
copy .env.example .env
notepad .env
```

Valores principales:

```env
DB_HOST=127.0.0.1
DB_PORT=32768
DB_USER=root
DB_PASSWORD=secret
DB_NAME=sistema_sep_evaluacion
```

Deja `DB_PORT=32768` si usas Docker. Cámbialo a `3306` si usas MySQL local.

El archivo `.env` es privado. No lo compartas ni lo subas a internet.

## 4. Instalar dependencias

Solo se hace la primera vez:

```powershell
cd C:\Users\angel\sistema-sep-evaluacion\backend
npm.cmd install

cd C:\Users\angel\sistema-sep-evaluacion\frontend
npm.cmd install
```

## 5. Importar la base de datos

El respaldo está en:

```text
backend\database\sistema_sep_evaluacion.dump
```

Con Docker, desde la carpeta backend:

```powershell
cd C:\Users\angel\sistema-sep-evaluacion\backend
cmd /c "docker exec -i sep-equipo mysql -uroot -psecret --default-character-set=utf8mb4 < database\sistema_sep_evaluacion.dump"
```

Con MySQL local:

```powershell
cd C:\Users\angel\sistema-sep-evaluacion\backend
cmd /c "mysql -h 127.0.0.1 -P 3306 -u root -psecret --default-character-set=utf8mb4 < database\sistema_sep_evaluacion.dump"
```

Importante: al importar se borra la base actual y se vuelve a crear con los datos de demostración.

Para comprobar que quedó bien:

```powershell
npm.cmd run db:check
```

Debe mostrar 4 subsistemas, 9 instituciones, 6 usuarios, 6 módulos, 30 preguntas y 184 respuestas.

## 6. Correr el sistema

Abre dos terminales.

Terminal 1, backend:

```powershell
cd C:\Users\angel\sistema-sep-evaluacion\backend
npm.cmd run dev
```

Terminal 2, frontend:

```powershell
cd C:\Users\angel\sistema-sep-evaluacion\frontend
npm.cmd run dev
```

Después abre:

```text
http://localhost:5173
```

El backend queda en `http://localhost:4000`.
La base de datos debe estar encendida antes de arrancar el backend.

## 7. Arranque automático

Haz doble clic en:

```text
C:\Users\angel\sistema-sep-evaluacion\backend\iniciar-sistema.bat
```

El archivo abre el backend, el frontend y el navegador.
Para detenerlo, cierra las dos ventanas que se abren.

## 8. Contraseñas

Todas las cuentas usan la contraseña:

```text
123456
```

| Rol en el login | Correo |
|---|---|
| SEP / SEV | admin@sep.gob.mx |
| Universidad | rectoria@uv.mx |
| Universidad | rectoria@buap.mx |
| Institución | fca@uv.mx |
| Institución | ingenieria@uv.mx |
| Institución | sistemas@xalapa.tecnm.mx |

El rol seleccionado en el login debe coincidir con la cuenta.

Si vas a usar el sistema con información real, cambia la contraseña `123456`.

## 9. Detener el sistema

En cada terminal presiona `Ctrl + C`.
Si usaste `iniciar-sistema.bat`, cierra las dos ventanas.

MySQL puede quedarse encendido. Si quieres apagarlo:

```powershell
docker stop sep-equipo
```

Para volver a encenderlo:

```powershell
docker start sep-equipo
```

## 10. Problemas comunes

| Problema | Solución |
|---|---|
| `npm no se reconoce` | Instala Node.js y vuelve a abrir PowerShell. |
| `npm.ps1 no se puede cargar` | Usa `npm.cmd` en lugar de `npm`. |
| `docker no se reconoce` | Instala Docker Desktop y reinicia la computadora. |
| No conecta con MySQL | Enciende Docker o MySQL y revisa `DB_PORT` en `.env`. |
| `ER_ACCESS_DENIED_ERROR` | Revisa `DB_USER` y `DB_PASSWORD` en `.env`. |
| `EADDRINUSE` en 4000 o 5173 | Ya hay otro servidor corriendo; cierra esa ventana. |
| La página no carga datos | Revisa que el backend esté corriendo en el puerto 4000. |
| Acentos incorrectos al importar | Usa el comando con `cmd /c` y `--default-character-set=utf8mb4`. |

## 11. Manual de usuario

El manual completo por rol está en:

```text
backend\docs\MANUAL-USUARIO.md
```
