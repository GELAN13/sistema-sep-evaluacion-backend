# Sistema de Evaluación Institucional · Backend (SEV Veracruz)

API REST del Sistema de Evaluación Diagnóstica para Instituciones de Educación Superior de la
Secretaría de Educación de Veracruz. Construida con **Node.js, Express, MySQL** y documentos de
validación en **MinIO**.

> Para instalar en producción (servidor de la SEV, Railway o Vercel) siga
> **[../sistema-sep-produccion/README-DESPLIEGUE.md](../sistema-sep-produccion/README-DESPLIEGUE.md)**.
> Esta guía es solo para desarrollo local.

---

## Desarrollo local

### Requisitos

- Node.js 20 o superior
- MySQL 8 (local en `3306` o contenedor Docker publicado en `32768`)
- MinIO (contenedor o binario local en `9000`)
- npm

### Arranque

```powershell
npm.cmd install
copy .env.example .env      # ajuste credenciales locales
npm.cmd run db:setup        # estructura + catálogos + datos de demostración
npm.cmd run minio:setup     # crea el bucket privado
npm.cmd run dev
```

La API queda en <http://localhost:4000> y la salud en <http://localhost:4000/api/health>.

`db:setup` es **solo para desarrollo**: carga usuarios y cuestionarios de demostración con la
contraseña `123456`. Nunca lo ejecute sobre una base de producción.

### Pruebas

```powershell
npm.cmd test                 # 253 pruebas unitarias
npm.cmd run test:coverage
npm.cmd run test:seguridad   # requiere la API y la base de demostración activas
```

---

## Producción

```bash
npm run db:prod
```

Crea la base con `database/01-schema.sql`, carga `database/02-catalogos.sql`, registra el primer
administrador con `ADMIN_EMAIL` / `ADMIN_PASSWORD` e instala los jobs de mantenimiento y las
protecciones de integridad. No carga datos de demostración y se detiene si la base ya tiene usuarios
(protección contra pérdida de datos; `FORCE_DB_INIT=true` solo en pruebas).

### Bases existentes

Actualice una base ya operativa sin borrar información:

```bash
npm run db:migrate:externa   # rubro 8, reactivos 47-51, tipos de respuesta y valor_texto
npm run db:jobs              # cierre automático de periodos, purgas y triggers de protección
npm run db:migrate           # contexto de dimensiones y significados de la escala
```

Los jobs requieren el planificador de eventos de MySQL activo
(`SET GLOBAL event_scheduler = ON;`). Las protecciones (triggers) se instalan aunque el planificador
esté apagado.

Variables, Docker, HTTPS, respaldos y listas de entrega: consulte
`../sistema-sep-produccion/README-DESPLIEGUE.md`.

### Estructura

```
src/
├── app.js              Express, CORS, Helmet, rate limit, /api/health
├── server.js           Arranque y cierre ordenado
├── config/             env, MySQL, MinIO, constantes
├── middlewares/        auth, uploads, errores, rate limiters
├── routes/             auth, catálogos, solicitudes, evaluación, admin, tablero
├── controllers/        Validación de entrada y respuesta HTTP
├── services/           Reglas de negocio y auditoría
├── queries/            SQL parametrizado
└── utils/              Validadores, códigos, errores
database/
├── 01-schema.sql       Estructura para instalación nueva
├── 02-catalogos.sql    Catálogos, instrumento y aviso de privacidad
├── schema.sql          Esquema base usado por db:setup (desarrollo)
└── migrations/         Cambios para bases existentes
```

### Variables principales

| Variable | Uso |
|---|---|
| `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME` | MySQL |
| `JWT_SECRET` | Firma de sesiones (32+ caracteres; 64+ recomendado) |
| `CORS_ORIGIN`, `APP_URL` | Dominio del frontend y URL pública |
| `MINIO_ENDPOINT`, `MINIO_PORT`, `MINIO_ACCESS_KEY`, `MINIO_SECRET_KEY` | Documentos |
| `MAIL_MODE`, `SMTP_*` | Correo (`smtp` en producción) |
| `TRUST_PROXY` | `1` detrás de Caddy/Nginx/Railway |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | Solo para `npm run db:prod` |

En producción la API se niega a arrancar si detecta secretos de ejemplo, CORS con `localhost`,
`APP_URL` sin HTTPS o credenciales MinIO por defecto.
