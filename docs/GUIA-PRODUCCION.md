# Guía de paso a producción · Sistema de Evaluación Institucional SEV

Esta guía concentra los cambios y comandos necesarios para publicar el sistema en un
servidor de producción **sin reinstalar la base de datos** y conservando la información
existente. Aplica al backend (`sistema-sep-evaluacion-backend`) y al frontend
(`sistema-sep-evaluacion-frontend`).

> **Regla de oro:** en producción **nunca** ejecute `npm run db:setup` ni
> `npm run db:reset`. Ambos comandos reinician el esquema y cargan datos de demostración.
> Para actualizar estructura use únicamente migraciones incrementales.

---

## 1. Resumen de lo que se publica

| Componente | Comando / artefacto | Notas |
|---|---|---|
| Base de datos | `npm run db:migrate:recuperacion` | Crea solo la tabla `solicitudes_recuperacion`. No borra datos. |
| Backend | `npm start` (Node 20+) | Servicio en el puerto `4000` detrás de un proxy. |
| Frontend | `npm run build` → carpeta `dist/` | Archivos estáticos servidos por Nginx/IIS. |
| Correo | `MAIL_MODE=smtp` | Obligatorio para entregar contraseñas temporales reales. |

El flujo nuevo de recuperación de contraseña incluye:

- Solicitud pública en `/recuperar-password` con correo y motivo.
- Folio de seguimiento con formato `REC-<año>-<consecutivo>`.
- Consulta pública en `/consulta-recuperacion`.
- Bandeja administrativa en `/sep/recuperaciones` (roles `ROL_PRINCIPAL` y `ADMIN_ACCESOS`).
- Contraseña temporal enviada por correo y **cambio obligatorio** en el primer ingreso.

---

## 2. Antes de empezar

1. **Respalde la base de datos** (obligatorio antes de cualquier migración):

   ```powershell
   # MySQL local
   mysqldump -h127.0.0.1 -P3306 -u root -p --single-transaction --routines --triggers `
     --databases sistema_sep_evaluacion > C:\respaldos\sep_antes_produccion.sql
   ```

   ```bash
   # MySQL en Linux
   mysqldump -h127.0.0.1 -P3306 -u root -p --single-transaction --routines --triggers \
     --databases sistema_sep_evaluacion > /var/backups/sep_antes_produccion.sql
   ```

2. **Respalde los documentos de MinIO** (opcional pero recomendado):

   ```bash
   mc mirror --overwrite minio/sistema-sep-documentos /var/backups/minio-documentos
   ```

3. Confirme versiones:

   ```powershell
   node -v      # 20 o superior
   npm.cmd -v
   mysql --version
   ```

---

## 3. Actualizar el backend

### 3.1 Instalar dependencias de producción

```powershell
cd C:\ruta\al\sistema-sep-evaluacion-backend
npm.cmd ci --omit=dev
```

> Si el servidor no tiene `package-lock.json` actualizado, use `npm.cmd install --omit=dev`.
> No instale `nodemon`, `jest` ni `supertest` en producción.

### 3.2 Configurar `backend/.env`

Cree o ajuste el archivo `.env` **en el servidor** (nunca lo suba al repositorio). Plantilla
mínima:

```env
NODE_ENV=production
PORT=4000

# Base de datos
DB_HOST=127.0.0.1
DB_PORT=3306
DB_USER=sep_app
DB_PASSWORD=CAMBIE_ESTA_CLAVE
DB_NAME=sistema_sep_evaluacion
DB_CONNECTION_LIMIT=20

# Seguridad: genere una clave nueva y larga
JWT_SECRET=REEMPLACE_POR_CLAVE_ALEATORIA_DE_48_O_MAS_CARACTERES
JWT_EXPIRES_IN=8h

# Dominio público del frontend (se usa en los enlaces de los correos)
APP_URL=https://evaluacion.sev.gob.mx
CORS_ORIGIN=https://evaluacion.sev.gob.mx

# 1 si está detrás de Nginx, IIS ARR o balanceador; 0 si el backend recibe Internet directo
TRUST_PROXY=1

# Documentos
UPLOAD_DIR=uploads/validaciones
MAX_UPLOAD_MB=8
MINIO_ENDPOINT=127.0.0.1
MINIO_PORT=9000
MINIO_USE_SSL=false
MINIO_ACCESS_KEY=CAMBIE_ESTA_CLAVE
MINIO_SECRET_KEY=CAMBIE_ESTA_CLAVE
MINIO_BUCKET=sistema-sep-documentos
MINIO_REGION=us-east-1

# Correo real
MAIL_MODE=smtp
MAIL_FROM="Sistema de Evaluación SEV <no-responder@sev.gob.mx>"
SMTP_HOST=smtp.sev.gob.mx
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=no-responder@sev.gob.mx
SMTP_PASS=CAMBIE_ESTA_CLAVE
```

Genere `JWT_SECRET` con Node:

```powershell
node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
```

Notas importantes:

- `APP_URL` debe ser el dominio **público** del frontend, sin barra final. Si queda en
  `localhost`, los enlaces de los correos serán incorrectos.
- `CORS_ORIGIN` debe coincidir exactamente con el origen del frontend
  (`https://...`, sin ruta final). Para varios orígenes, sepárelos con coma.
- Con `TRUST_PROXY=1` los límites de intentos usan la IP real del cliente enviada por el
  proxy. Si el backend está expuesto directamente, deje `TRUST_PROXY=0`.
- Si el proveedor SMTP usa el puerto `465`, configure `SMTP_SECURE=true`.
- `MAIL_FROM` debe estar autorizado por el servidor SMTP institucional.

### 3.3 Crear la tabla de recuperaciones

Con el archivo `.env` ya configurado:

```powershell
npm.cmd run db:migrate:recuperacion
```

Salida esperada:

```text
[Migración] Verificando la tabla solicitudes_recuperacion…
[Migración] Tabla solicitudes_recuperacion creada correctamente.
[Migración] Flujo de recuperación de contraseña listo.
```

Si la tabla ya existe, el script lo indica y no modifica nada. Es seguro ejecutarlo varias
veces.

### 3.4 Probar el correo antes de publicar

```powershell
npm.cmd run mail:test -- correo-de-prueba@sev.gob.mx
```

Debe responder `ENVIADO`. Si responde `ERROR`, revise host, puerto, TLS, usuario y
contraseña antes de continuar: sin correo no se pueden entregar contraseñas temporales.

### 3.5 Validar sintaxis y arrancar el servicio

```powershell
node --check src/server.js
npm.cmd start
```

En otra terminal:

```powershell
Invoke-RestMethod http://127.0.0.1:4000/api/health
```

Debe devolver `estado: ok`, `base_datos: conectada` y `almacenamiento: conectado`.

Para dejarlo como servicio persistente use el administrador de procesos de su preferencia:

```bash
# Opción PM2 en Linux/macOS
npm install -g pm2
pm2 start src/server.js --name sep-api
pm2 save
pm2 startup
```

> En **Windows Server** use **NSSM** o el **Programador de tareas** con la acción
> `node C:\ruta\backend\src\server.js` y como directorio de trabajo la carpeta del backend.

---

## 4. Publicar el frontend

```powershell
cd C:\ruta\al\sistema-sep-evaluacion-frontend
npm.cmd ci
npm.cmd run build
```

El resultado queda en `dist/`. Sírvalo con Nginx, IIS o el servidor web institucional.

### 4.1 Variables del frontend

Por defecto el frontend llama a `/api` en el mismo dominio. **Recomendado:** publicar
frontend y API bajo el mismo dominio y dejar que el proxy resuelva `/api`.

Si usa un dominio distinto para la API, cree `.env.production` **antes** de compilar:

```env
VITE_API_URL=https://api.evaluacion.sev.gob.mx/api
```

En ese caso agregue el origen del frontend a `CORS_ORIGIN` en el backend.

### 4.2 Nginx (ejemplo)

```nginx
server {
    listen 443 ssl;
    server_name evaluacion.sev.gob.mx;

    root /var/www/sep-evaluacion/dist;
    index index.html;

    # SPA: cualquier ruta del frontend regresa index.html
    location / {
        try_files $uri $uri/ /index.html;
    }

    # API detrás del mismo dominio
    location /api/ {
        proxy_pass http://127.0.0.1:4000/api/;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        client_max_body_size 10m;
    }
}
```

No publique la carpeta `src/` ni archivos `.env`. Solo `dist/`.

---

## 5. Cuentas de demostración: acción obligatoria

El repositorio incluye cuentas de demostración con contraseña `123456`
(`admin@sev.gob.mx`, `accesos@sev.gob.mx`, etc.). **No deben quedar activas en producción.**

Elija una de estas opciones:

1. **Desactivar** las cuentas que no se usarán, desde **Usuarios** (rol principal).
2. **Restablecer** la contraseña de cada cuenta desde **Usuarios → Restablecer**. El sistema
   genera una contraseña temporal, la envía al correo de la cuenta y obliga a cambiarla al
   primer ingreso.
3. Si la base se cargó con `seed`, verifique también las cuentas institucionales de ejemplo
   (`rectoria@uv.mx`, `fca@uv.mx`, etc.) y cámbielas o desactívelas.

Comprobación rápida en MySQL:

```sql
SELECT id, email, rol, activo, debe_cambiar_password
FROM usuarios
ORDER BY id;
```

---

## 6. Verificación funcional del flujo de recuperación

Realice esta prueba en producción después del despliegue:

1. Abra `https://<dominio>/recuperar-password`.
2. Solicite la recuperación con una cuenta real y un motivo de al menos 10 caracteres.
3. Confirme que:
   - Se muestra un folio `REC-<año>-0001`.
   - Llega el correo de "Solicitud de recuperación recibida".
4. Consulte el folio en `https://<dominio>/consulta-recuperacion`.
5. Ingrese como administrador y abra **Recuperaciones** (`/sep/recuperaciones`).
6. Apruebe la solicitud y confirme que llega el correo con la contraseña temporal.
7. Inicie sesión con esa contraseña temporal. El sistema debe redirigir a `/cambiar-password`
   y **no permitir** usar el resto del sistema hasta cambiarla.
8. Cambie la contraseña e ingrese normalmente.
9. Repita una solicitud con un correo inexistente: debe responder con folio y estado
   "en revisión", sin revelar si la cuenta existe. En la bandeja administrativa aparecerá
   como **Cuenta no localizada** y solo podrá rechazarse (no aprobarse).

Si el correo falla al aprobar, la pantalla administrativa muestra la contraseña temporal una
sola vez para compartirla por un canal seguro. Corrija el SMTP cuanto antes.

---

## 7. Lista de verificación de seguridad

- [ ] `NODE_ENV=production`.
- [ ] `JWT_SECRET` nuevo, aleatorio y de al menos 32 caracteres (ideal 48+).
- [ ] `CORS_ORIGIN` solo con dominios reales (sin `localhost`).
- [ ] `APP_URL` con el dominio público y HTTPS.
- [ ] `TRUST_PROXY` configurado según la infraestructura.
- [ ] `MAIL_MODE=smtp` y correo de prueba recibido.
- [ ] HTTPS activo y certificado vigente.
- [ ] Cuentas de demostración desactivadas o con contraseña restablecida.
- [ ] Usuario MySQL de la aplicación con permisos mínimos (no `root`).
- [ ] Respaldos automáticos de MySQL y MinIO programados.
- [ ] Acceso al puerto `4000` restringido al proxy (no expuesto a Internet).
- [ ] Panel de MinIO (`9001`) no expuesto públicamente.
- [ ] `uploads/`, logs y `.env` fuera del directorio público del servidor web.
- [ ] Monitoreo de `/api/health` y revisión periódica de la bitácora.

---

## 8. Actualizaciones futuras

Para desplegar una nueva versión sin perder datos:

```powershell
# 1. Respaldo
mysqldump ... > C:\respaldos\sep_$(Get-Date -Format yyyyMMdd_HHmm).sql

# 2. Backend
cd C:\ruta\backend
npm.cmd ci --omit=dev
npm.cmd run db:migrate:recuperacion   # solo si hay migraciones nuevas
pm2 restart sep-api                    # o reinicie el servicio

# 3. Frontend
cd C:\ruta\frontend
npm.cmd ci
npm.cmd run build
# recargue la configuración del servidor web si cambió
```

**Nunca** ejecute `db:setup` en este paso.

---

## 9. Reversión (rollback)

Si algo falla después del despliegue:

1. Restaure el respaldo de la base de datos tomado en el paso 2.
2. Vuelva a la versión anterior del backend (`pm2` conserva el proceso anterior; si no,
   restaure la carpeta o el artefacto previo).
3. Publique de nuevo el `dist/` anterior del frontend.
4. La tabla `solicitudes_recuperacion` es aditiva: puede conservarse sin afectar al resto
   del sistema aunque se revierta el código.

---

## 10. Problemas comunes en producción

| Síntoma | Causa probable | Solución |
|---|---|---|
| El navegador muestra 404 al recargar una ruta | Falta el `try_files` de SPA | Configure `try_files $uri $uri/ /index.html;` |
| `CORS_NO_PERMITIDO` | `CORS_ORIGIN` no coincide con el dominio | Corrija el origen exacto y reinicie el backend |
| Las solicitudes se bloquean tras varios intentos | `TRUST_PROXY` mal configurado | Use `1` detrás de proxy y reinicie |
| No llega el correo de recuperación | `MAIL_MODE` o SMTP incorrectos | Ejecute `npm run mail:test -- correo@dominio` |
| El enlace del correo apunta a `localhost` | `APP_URL` sin actualizar | Corrija `APP_URL` y reinicie |
| El usuario entra pero no puede usar el sistema | Contraseña temporal pendiente | Es el comportamiento esperado: debe ir a `/cambiar-password` |
| `Table 'solicitudes_recuperacion' doesn't exist` | Migración no ejecutada | Ejecute `npm run db:migrate:recuperacion` |
| El frontend llama a `localhost:4000` | `VITE_API_URL` compilada en el build | Recompile con la URL correcta o use proxy `/api` |

---

## 11. Avisos de dependencias (`npm audit`)

Al momento de esta guía, `npm audit --omit=dev` reporta avisos transitivos en `minio`
(`decode-uri-component` y `stream-json`) y en `exceljs` (`glob`, `unzipper` y `uuid`).
`nodemailer` ya se actualizó a la rama 10.x, que corrige los avisos de inyección SMTP.

Recomendaciones:

- **No ejecute `npm audit fix --force`** en producción: las "soluciones" que propone
  implican bajar de versión `minio` o `exceljs` y pueden romper el sistema.
- El cliente de MinIO solo se conecta al servidor interno de MinIO con credenciales
  controladas; no procesa URLs ni archivos de usuarios externos.
- ExcelJS se usa únicamente para **generar** reportes XLSX con datos propios; no se abren
  archivos ZIP/XLSX subidos por usuarios.
- Revise `npm audit --omit=dev` en cada actualización y aplique parches cuando los
  mantenedores publiquen versiones compatibles.
- Ejecute las pruebas (`npm test`) en un entorno de integración antes de desplegar.

### Nota sobre límites de peticiones

Los límites de intentos usan memoria del proceso. Funcionan correctamente con **una sola
instancia** del backend. Si va a ejecutar varias instancias detrás de un balanceador,
configure un almacén compartido (por ejemplo Redis) para `express-rate-limit` o mantenga
una sola instancia.

---

## 12. Archivos clave del cambio

| Archivo | Función |
|---|---|
| `database/schema.sql` | Esquema completo, incluye `solicitudes_recuperacion` |
| `scripts/migrar-recuperacion.js` | Migración incremental de la tabla |
| `src/services/recuperacionService.js` | Reglas del flujo de recuperación |
| `src/services/mailService.js` | Plantillas de correo (con escape HTML) |
| `src/middlewares/authMiddleware.js` | Bloqueo por contraseña temporal |
| `src/routes/adminRoutes.js` | Endpoints administrativos y protección |
| `frontend/src/modules/auth/*` | Solicitud, consulta y cambio de contraseña |
| `frontend/src/modules/sep/RecuperacionesPage.jsx` | Bandeja administrativa |
