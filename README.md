# Sistema de Evaluación Institucional · Backend (SEV Veracruz)

API REST del Sistema de Evaluación Diagnóstica para Instituciones de Educación Superior de
la Secretaría de Educación de Veracruz. Construida con **Node.js, Express y MySQL**,
con documentos de validación almacenados en **MinIO**.

## Requisitos

- Node.js 20 o superior
- MySQL 8 o superior instalado localmente, o Docker Desktop con el contenedor `sep-equipo` (puerto host `32768`)
- MinIO (contenedor `minio-server` o binario local)
- npm

## Puesta en marcha

La guía completa está en **[GUIA-ARRANQUE.md](GUIA-ARRANQUE.md)**. Resumen:

```powershell
cd C:\Users\serviciosg3\sistema-sep-evaluacion-backend
npm.cmd install
npm.cmd run db:setup      # crea la base y carga datos de demostración
npm.cmd run minio:setup   # crea el bucket privado de documentos
npm.cmd run dev
```

En otra terminal, desde el frontend:

```powershell
cd C:\Users\serviciosg3\sistema-sep-evaluacion-frontend
npm.cmd install
npm.cmd run dev
```

O simplemente ejecuta `iniciar-sistema.bat` (después de la instalación inicial con
`instalar-sistema.bat`).

## Servicios

| Servicio | URL |
|---|---|
| API | <http://localhost:4000> |
| Salud | <http://localhost:4000/api/health> |
| Frontend | <http://localhost:5173> |
| MinIO Consola | <http://127.0.0.1:9001> |

## Arquitectura

```text
src/
├── config/       Entorno, MySQL, MinIO, constantes
├── routes/       Definición de endpoints y permisos
├── controllers/  Entrada/salida HTTP
├── services/     Reglas de negocio, correo, documentos, reportes
├── queries/      SQL parametrizado
├── middlewares/  Autenticación, errores, límites, carga de archivos
└── utils/        Validaciones, códigos y utilidades
```

## Roles

- `ROL_PRINCIPAL`: administración general, periodos, instrumento, usuarios y bitácora.
- `ADMIN_ACCESOS`: aprobación/rechazo de solicitudes y reaperturas.
- `CONSULTA`: consulta de indicadores y exportación XLSX.
- `SUBSISTEMA`: tablero de su universidad o subsistema.
- `INSTITUCION`: panel de autoridad educativa, cuestionario y resultados.

## Prueba de integración

Con MySQL (Docker o local), MinIO y el backend activos:

```powershell
node scripts\prueba-integracion.js
```

## Pruebas de seguridad

Valida JWT, roles, inyección, carga de documentos y previsualización:

```powershell
npm.cmd run test:seguridad
```

## Recuperación de contraseña

Flujo con aprobación administrativa y folio de seguimiento:

1. El usuario solicita la recuperación en `/recuperar-password` indicando correo y motivo.
2. Recibe un folio `REC-<año>-<consecutivo>` y puede consultarlo en `/consulta-recuperacion`.
3. Un administrador (`ROL_PRINCIPAL` o `ADMIN_ACCESOS`) revisa la solicitud en
   `/sep/recuperaciones` y la aprueba o rechaza.
4. Al aprobar, el sistema envía una contraseña temporal al correo registrado.
5. En su primer ingreso, el usuario debe cambiarla en `/cambiar-password`; hasta entonces
   el resto de la API permanece bloqueado.

La tabla `solicitudes_recuperacion` se crea con:

```powershell
npm.cmd run db:migrate:recuperacion
```

En producción, `MAIL_MODE` debe ser `smtp`. Consulte la guía de despliegue.

## Documentación

- [GUIA-ARRANQUE.md](GUIA-ARRANQUE.md): instalación, arranque, correo, MinIO, respaldos.
- [docs/GUIA-PRODUCCION.md](docs/GUIA-PRODUCCION.md): paso a producción, variables de
  entorno, migración, publicación del frontend, verificación y rollback.
- [LEEME.md](LEEME.md): resumen rápido y cuentas de demostración.
- [docs/MANUAL-USUARIO.md](docs/MANUAL-USUARIO.md): manual por rol.
