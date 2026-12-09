# Guía de arranque · Sistema de Evaluación Institucional SEP

Esta guía explica cómo instalar y ejecutar el sistema completo:

- **MySQL** (Docker en `32768` o instalación local en `3306`) para la base de datos.
- **MinIO** (Docker o instalación local, puerto `9000`) para guardar los documentos de validación institucional.
- **Backend Node.js/Express** en el puerto `4000`.
- **Frontend React/Vite** en el puerto `5173`.

> Rutas usadas en esta instalación:
>
> - Backend: `C:\Users\serviciosg3\sistema-sep-evaluacion-backend`
> - Frontend: `C:\Users\serviciosg3\sistema-sep-evaluacion-frontend`
> - MinIO: `C:\Users\serviciosg3\Desktop\MinIO`

---

## 1. Requisitos

| Componente | Versión / ubicación |
|---|---|
| Node.js | 20 o superior (`node -v`) |
| MySQL | Docker (`sep-equipo`, puerto `32768`) **o** instalación local (puerto `3306`) |
| MinIO | Docker (`minio-server`) **o** `C:\Users\serviciosg3\Desktop\MinIO\minio.exe`, puerto `9000` |
| Docker Desktop | Opcional: solo si usarás MySQL o MinIO en contenedor |
| Navegador | Chrome, Edge o Firefox |

Comprueba Node y, según el modo, MySQL:

```powershell
node -v
docker --version
# MySQL en Docker
docker exec sep-equipo mysqladmin ping -h 127.0.0.1 -uroot -psecret --silent
# MySQL local
mysqladmin ping -h 127.0.0.1 -P3306 -uroot -p
```

La comprobación de MySQL debe terminar sin errores (`mysqld is alive`).

---

## 2. Primera instalación

### 2.1 Instalar dependencias

```powershell
cd C:\Users\serviciosg3\sistema-sep-evaluacion-backend
npm.cmd install

cd C:\Users\serviciosg3\sistema-sep-evaluacion-frontend
npm.cmd install
```

### 2.2 Revisar la configuración del backend

El archivo `backend\.env` ya contiene los valores de esta instalación. Si no existe:

```powershell
cd C:\Users\serviciosg3\sistema-sep-evaluacion-backend
copy .env.example .env
```

Valores principales:

```env
DB_HOST=127.0.0.1
DB_PORT=32768
DB_USER=root
DB_PASSWORD=secret
DB_NAME=sistema_sep_evaluacion
DB_CONNECTION_LIMIT=10

MINIO_ENDPOINT=127.0.0.1
MINIO_PORT=9000
MINIO_ACCESS_KEY=minioadmin
MINIO_SECRET_KEY=minioadmin
MINIO_BUCKET=sistema-sep-documentos
```

**MySQL local (sin Docker):** deja `DB_PORT=3306` y escribe el usuario y la contraseña de tu instalación. Si prefieres no tocar el puerto, la API también prueba `3306` cuando `32768` no responde.

```env
DB_PORT=3306
DB_USER=root
DB_PASSWORD=tu_contrasena_local
```

**MinIO local o en Docker:** las credenciales deben coincidir con `MINIO_ACCESS_KEY` y `MINIO_SECRET_KEY`. `iniciar-minio.bat` toma esos valores del `.env` y arranca MinIO local con ellos.

### 2.3 Iniciar MinIO

MinIO debe estar encendido **antes** de registrar solicitudes, porque ahí se guardan los documentos de validación.

```powershell
cd C:\Users\serviciosg3\Desktop\MinIO
$env:MINIO_ROOT_USER='minioadmin'
$env:MINIO_ROOT_PASSWORD='minioadmin'
.\minio.exe server .\datos --console-address ":9001" --license ".\minio.license"
```

Deja esa ventana abierta. Comprueba:

- API de MinIO: <http://127.0.0.1:9000>
- Consola web: <http://127.0.0.1:9001> (usuario `minioadmin`, contraseña `minioadmin`)

### 2.4 Crear la base de datos y cargar los datos

Con MySQL encendido (Docker o instalación local):

```powershell
cd C:\Users\serviciosg3\sistema-sep-evaluacion-backend
npm.cmd run db:setup
```

Este comando:

1. Crea la base `sistema_sep_evaluacion` si no existe.
2. Aplica el esquema MySQL.
3. Carga catálogos, los 7 rubros con 35 reactivos, periodos, aviso de privacidad, usuarios y datos de demostración.

> **Importante:** `db:setup` reinicia el esquema. Úsalo en la instalación inicial o cuando quieras volver a los datos de demostración. Para conservar información real usa respaldos `mysqldump`.
>
> **En producción nunca ejecute `db:setup`.** Para actualizar una base existente use
> `npm run db:migrate:recuperacion` y siga [docs/GUIA-PRODUCCION.md](docs/GUIA-PRODUCCION.md).

Verifica la carga:

```powershell
npm.cmd run db:check
```

### 2.5 Preparar el bucket de MinIO

```powershell
cd C:\Users\serviciosg3\sistema-sep-evaluacion-backend
npm.cmd run minio:setup
```

Debe responder:

```text
[MinIO] Conexión correcta.
        Bucket: sistema-sep-documentos
```

El bucket es privado. Los documentos solo se consultan mediante el endpoint autenticado de la API.

---

## 3. Arranque diario

### Opción rápida (recomendada)

Haz doble clic en:

```text
C:\Users\serviciosg3\sistema-sep-evaluacion-backend\iniciar-sistema.bat
```

El script:

1. Verifica el contenedor MySQL `sep-equipo` y lo inicia si está detenido.
2. Verifica MinIO (contenedor o binario local) y lo inicia si es necesario.
3. Abre el backend en una ventana.
4. Abre el frontend en otra ventana.
5. Abre el navegador en <http://localhost:5173>.

Para detener el sistema cierra las ventanas del backend, del frontend y de MinIO.

### Opción manual

Tres terminales:

**Terminal 1 · MinIO**

```powershell
cd C:\Users\serviciosg3\Desktop\MinIO
$env:MINIO_ROOT_USER='minioadmin'
$env:MINIO_ROOT_PASSWORD='minioadmin'
.\minio.exe server .\datos --console-address ":9001" --license ".\minio.license"
```

**Terminal 2 · Backend**

```powershell
cd C:\Users\serviciosg3\sistema-sep-evaluacion-backend
npm.cmd run dev
```

**Terminal 3 · Frontend**

```powershell
cd C:\Users\serviciosg3\sistema-sep-evaluacion-frontend
npm.cmd run dev
```

Abre <http://localhost:5173>.

Comprueba la salud de la API en <http://localhost:4000/api/health>. Debe mostrar:

```json
{
  "estado": "ok",
  "base_datos": "conectada",
  "almacenamiento": "conectado"
}
```

---

## 4. Cuentas de demostración

Contraseña para todas: `123456`.

| Rol | Correo | Qué puede hacer |
|---|---|---|
| Administrador principal | `admin@sev.gob.mx` | Tablero, solicitudes, periodos, instrumento, usuarios y bitácora |
| Administrador de accesos | `accesos@sev.gob.mx` | Bandeja de solicitudes y reaperturas |
| Consulta gerencial | `consulta@sev.gob.mx` | Consulta de indicadores y exportación XLSX |
| Universidad / subsistema | `rectoria@uv.mx` | Tablero de su subsistema |
| Institución / facultad | `fca@uv.mx` | Panel de autoridad educativa, cuestionario y resultados |

La Facultad de Contaduría y Administración (`fca@uv.mx`) se deja **sin cuestionario** en el periodo vigente para demostrar el flujo completo: aviso de privacidad → captura de los 7 rubros → apartado 8 → cierre → resultados → reapertura.

También existen cuentas de demostración con datos ya cerrados: `ingenieria@uv.mx` y `sistemas@xalapa.tecnm.mx`.

---

## 5. Correo de confirmación

El sistema envía correos en estos momentos:

- Al registrar una solicitud: confirmación al solicitante y aviso a los administradores.
- Al aprobar: correo con correo de acceso y contraseña temporal.
- Al rechazar: motivo del rechazo.
- Al restablecer contraseña: nueva contraseña temporal.
- Al solicitar una recuperación: confirmación con folio al usuario y aviso a los administradores.
- Al aprobar una recuperación: contraseña temporal para el usuario.
- Al rechazar una recuperación: motivo del rechazo.
- Al autorizar una reapertura: aviso al responsable institucional.

El flujo de recuperación se documenta en [docs/GUIA-PRODUCCION.md](docs/GUIA-PRODUCCION.md) y en
el [README.md](README.md).

El comportamiento depende de `MAIL_MODE` en `backend/.env`.

### 5.1 Modo `console` (actual, gratis y sin configuración)

```env
MAIL_MODE=console
```

- **No envía a un buzón real.**
- Imprime el mensaje completo en la ventana del backend.
- Guarda el registro en la tabla `correos` con estado `SIMULADO`.
- Es el modo recomendado para demostraciones y pruebas locales.

Al aprobar una solicitud, la contraseña temporal aparece en la consola del backend. Si el
administrador no la ve, también puede restablecer la contraseña desde **Usuarios** y compartirla
manualmente.

### 5.2 Modo `ethereal` (prueba gratuita, sin buzón real)

```env
MAIL_MODE=ethereal
```

- Crea una cuenta temporal de Nodemailer.
- Imprime una URL de vista previa del correo.
- No entrega el mensaje a un buzón real y la cuenta caduca.
- En algunas redes institucionales el puerto SMTP puede estar bloqueado. Si aparece
  `Greeting never received` o `ETIMEDOUT`, usa `console` o un proveedor con API/HTTPS.

### 5.3 Modo `smtp` (envío real)

```env
MAIL_MODE=smtp
MAIL_FROM="Sistema de Evaluación SEV <no-responder@sev.gob.mx>"
SMTP_HOST=smtp.tu-servidor.mx
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=usuario
SMTP_PASS=contraseña
```

Notas:

- Puerto `587` normalmente usa `SMTP_SECURE=false` (STARTTLS).
- Puerto `465` normalmente usa `SMTP_SECURE=true` (TLS directo).
- `MAIL_FROM` debe estar autorizado por el servidor SMTP.
- Después de editar `.env`, **reinicia el backend**.

### 5.4 Probar el correo

Con el backend detenido o activo (el script usa la misma configuración):

```powershell
cd C:\Users\serviciosg3\sistema-sep-evaluacion-backend
npm.cmd run mail:test -- tu-correo@dominio.mx
```

El resultado indica `SIMULADO`, `ENVIADO` o `ERROR`. En modo Ethereal también muestra la URL
de vista previa.

### 5.5 Opciones gratuitas o de bajo costo

| Proveedor | Uso | Consideración |
|---|---|---|
| `console` | Demostración local | No entrega correos reales |
| Ethereal | Prueba de plantillas | No entrega a buzones reales |
| Gmail | Pruebas con una cuenta real | Requiere verificación en 2 pasos y contraseña de aplicación |
| Brevo | Envío transaccional | Plan gratuito con límite diario; requiere remitente verificado |
| Resend | Envío transaccional | Plan gratuito limitado; requiere dominio o remitente verificado |
| Mailtrap | Pruebas de correo | Su bandeja de pruebas no entrega a usuarios reales |
| SMTP institucional | Producción | Solicita host, puerto, TLS y credenciales al área de TI |

Ejemplo con Gmail (solo pruebas):

```env
MAIL_MODE=smtp
MAIL_FROM="Sistema de Evaluación SEV <tucuenta@gmail.com>"
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=tucuenta@gmail.com
SMTP_PASS=contraseña_de_aplicacion_de_16_caracteres
```

No uses la contraseña normal de Gmail. Google puede bloquear el envío si la cuenta no tiene
verificación en dos pasos o si detecta un inicio de sesión no habitual.

### 5.6 Revisar los correos registrados

```powershell
docker exec sep-equipo mysql -uroot -psecret `
  -e "USE sistema_sep_evaluacion; SELECT id, destinatario, asunto, modo, estado, error, creado_en FROM correos ORDER BY id DESC LIMIT 20;"
```

Estados posibles:

- `SIMULADO`: modo `console`; no salió a Internet.
- `ENVIADO`: el servidor SMTP aceptó el mensaje.
- `ERROR`: falló el envío; la columna `error` indica la causa.

---

## 6. Documentos en MinIO

- Bucket privado: `sistema-sep-documentos`.
- Ruta de los objetos: `solicitudes/<año>/<folio>-<aleatorio>.<ext>`.
- Formatos permitidos: PDF, JPG, PNG y WEBP.
- Tamaño máximo: 8 MB (`MAX_UPLOAD_MB`).
- La base de datos guarda la clave del objeto en `solicitudes_acceso.documento_archivo`.
- La previsualización se hace por `GET /api/admin/solicitudes/:id/documento` con token de administrador. El documento se muestra en una pestaña nueva (PDF o imagen), sin forzar su descarga.

Puedes ver los objetos desde la consola de MinIO en <http://127.0.0.1:9001>.

Si MinIO está apagado:

- El registro de solicitudes responde con un error claro y no crea registros incompletos.
- El backend sigue funcionando para las demás funciones.

---

## 7. Prueba automática de integración

Con MySQL (Docker), MinIO y el backend encendidos:

```powershell
cd C:\Users\serviciosg3\sistema-sep-evaluacion-backend
node scripts\prueba-integracion.js
```

La prueba verifica:

- Salud de MySQL y MinIO.
- Login de los cinco roles.
- Registro público con carga real a MinIO.
- Lectura y previsualización del documento desde MinIO.
- Aprobación con correo simulado y acceso con la contraseña temporal.
- Aviso de privacidad, 35 reactivos, apartado 8, cierre inmutable y reapertura.
- Tableros principal, consulta y subsistema.
- Exportación XLSX.

Resultado esperado: `TODO CORRECTO`.

---

## 8. Respaldos y restauración

### Crear un respaldo

```powershell
# MySQL en Docker
docker exec sep-equipo mysqldump -uroot -psecret --databases sistema_sep_evaluacion `
  > "$env:USERPROFILE\Desktop\sistema_sep_evaluacion.sql"

# MySQL local
mysqldump -h127.0.0.1 -P3306 -uroot -p --databases sistema_sep_evaluacion `
  > "$env:USERPROFILE\Desktop\sistema_sep_evaluacion.sql"
```

### Restaurar un respaldo

```powershell
# MySQL en Docker
Get-Content "$env:USERPROFILE\Desktop\sistema_sep_evaluacion.sql" | docker exec -i sep-equipo mysql -uroot -psecret

# MySQL local
mysql -h127.0.0.1 -P3306 -uroot -p < "$env:USERPROFILE\Desktop\sistema_sep_evaluacion.sql"
```

Los documentos de MinIO no van dentro del respaldo de MySQL. Para respaldarlos, copia el volumen `minio_data` o usa `mc mirror`.

---

## 9. Problemas comunes

| Problema | Solución |
|---|---|
| `ECONNREFUSED 32768` | Inicia el contenedor MySQL: `docker start sep-equipo` (o ejecuta `iniciar-mysql.bat`) |
| `password authentication failed` | Revisa `DB_USER` y `DB_PASSWORD` en `backend\.env` |
| `El puerto 4000 ya está en uso` | Cierra el proceso anterior o cambia `PORT` en `.env` |
| `El puerto 5173 ya está en uso` | Cierra la otra instancia de Vite |
| `[MinIO] Almacenamiento no disponible` | Inicia MinIO y ejecuta `npm run minio:setup` |
| La página no carga datos | Verifica `http://localhost:4000/api/health` |
| Solicitud sin documento | Confirma que MinIO estaba encendido al registrar |
| `npm.ps1 no se puede cargar` | Usa `npm.cmd` |
| Acentos incorrectos en consola | Es solo la codificación de la terminal; la base y la web usan UTF-8 |

---

## 10. Estructura relevante

```text
backend/
├── database/schema.sql              Esquema MySQL
├── scripts/setup-db.js              Crea la base y carga datos
├── scripts/seed.js                  Datos iniciales y de demostración
├── scripts/setup-minio.js           Crea/verifica el bucket
├── scripts/prueba-integracion.js    Prueba de extremo a extremo
├── src/config/minio.js              Cliente MinIO
├── src/services/documentosService.js Subida, descarga y borrado de documentos
├── src/services/evaluacionService.js Cuestionario, cierre, reapertura y resultados
├── src/services/reportesService.js  Exportación XLSX
├── iniciar-mysql.bat                Inicia/crea el contenedor MySQL
├── iniciar-sistema.bat              Arranque diario
└── instalar-sistema.bat             Instalación inicial
```
