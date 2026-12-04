# Sistema de Evaluación Institucional SEP · SEV Veracruz

API y base de datos del sistema de evaluación diagnóstica para Instituciones de Educación
Superior. El frontend es un proyecto independiente en `sistema-sep-evaluacion-frontend`.

## Inicio rápido

1. Enciende **MySQL** (instalado localmente o en el contenedor Docker `sep-equipo`) y **MinIO**.
2. Primera vez:

   ```powershell
   cd C:\Users\serviciosg3\sistema-sep-evaluacion-backend
   npm.cmd install
   npm.cmd run db:setup
   npm.cmd run minio:setup
   ```

3. Arranque diario: doble clic en `iniciar-sistema.bat`.
4. Abre <http://localhost:5173>.

La guía completa, con configuración, cuentas, correo, MinIO, respaldos y solución de
problemas, está en **[GUIA-ARRANQUE.md](GUIA-ARRANQUE.md)**.

## Puertos

| Servicio | URL |
|---|---|
| Frontend | <http://localhost:5173> |
| API | <http://localhost:4000> |
| Salud de la API | <http://localhost:4000/api/health> |
| MinIO API | <http://127.0.0.1:9000> |
| Consola MinIO | <http://127.0.0.1:9001> |

## Cuentas de demostración

Contraseña: `123456`

| Rol | Correo |
|---|---|
| Administrador principal | `admin@sev.gob.mx` |
| Administrador de accesos | `accesos@sev.gob.mx` |
| Consulta gerencial | `consulta@sev.gob.mx` |
| Universidad / subsistema | `rectoria@uv.mx` |
| Institución / facultad | `fca@uv.mx` |

## Estructura

```text
backend/
├── src/                          API por capas: routes, controllers, services, queries
├── database/schema.sql           Esquema MySQL
├── scripts/setup-db.js           Creación de base y carga inicial
├── scripts/seed.js               Datos de demostración
├── scripts/setup-minio.js        Bucket privado de documentos
├── scripts/prueba-integracion.js Prueba de extremo a extremo
├── docs/MANUAL-USUARIO.md        Manual por rol
├── GUIA-ARRANQUE.md              Guía detallada de instalación y arranque
├── iniciar-sistema.bat           Arranque diario
└── instalar-sistema.bat          Instalación inicial
```

## Documentos de validación

Los documentos se guardan en el bucket privado `sistema-sep-documentos` de MinIO, no en el
disco local. La API los entrega mediante un endpoint autenticado para los administradores y la
interfaz los abre en una pestaña nueva para previsualización (PDF o imagen).

## Prueba rápida

Con todo encendido:

```powershell
node scripts\prueba-integracion.js
```

Debe finalizar con `TODO CORRECTO`.

## Manual de usuario

```text
backend\docs\MANUAL-USUARIO.md
```
