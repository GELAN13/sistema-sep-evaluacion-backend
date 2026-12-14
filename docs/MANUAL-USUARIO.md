# Manual de usuario

## Sistema de Evaluación Institucional SEP · SEV Veracruz

Este manual describe el uso del sistema por rol. Para instalar y arrancar los servicios consulta
[`GUIA-ARRANQUE.md`](../GUIA-ARRANQUE.md).

---

## Contenido

1. [Presentación](#1-presentación)
2. [Roles y permisos](#2-roles-y-permisos)
3. [Acceso y registro](#3-acceso-y-registro)
4. [Administrador principal](#4-administrador-principal)
5. [Administrador de accesos](#5-administrador-de-accesos)
6. [Consulta gerencial](#6-consulta-gerencial)
7. [Universidad o subsistema](#7-universidad-o-subsistema)
8. [Institución o facultad](#8-institución-o-facultad)
9. [Escala e interpretación](#9-escala-e-interpretación)
10. [Seguridad y sesión](#10-seguridad-y-sesión)
11. [Preguntas frecuentes](#11-preguntas-frecuentes)
12. [Cuentas y roles](#12-cuentas-y-roles)

---

## 1. Presentación

El sistema permite evaluar la madurez institucional de las Instituciones de Educación Superior
(IES) del estado de Veracruz mediante:

- **Siete rubros estratégicos** con cinco reactivos cada uno (35 reactivos).
- Un **apartado 8** de evaluación externa y acreditaciones.
- Escala de madurez de **1 a 5**.
- Aviso de privacidad con consentimiento.
- Cierre inmutable y reaperturas autorizadas.
- Resultados individuales, tableros comparativos, histórico y exportación XLSX.
- Auditoría de las acciones relevantes.

---

## 2. Roles y permisos

| Rol | Alcance |
|---|---|
| **Administrador principal** (`ROL_PRINCIPAL`) | Tablero global, solicitudes, periodos, instrumento, aviso, usuarios y bitácora |
| **Administrador de accesos** (`ADMIN_ACCESOS`) | Bandeja de solicitudes, aprobación/rechazo y reaperturas |
| **Consulta gerencial** (`CONSULTA`) | Consulta de indicadores y exportación XLSX |
| **Universidad / subsistema** (`SUBSISTEMA`) | Tablero de su universidad o subsistema |
| **Institución / facultad** (`INSTITUCION`) | Panel de autoridad educativa, cuestionario, cierre y resultados |

Los permisos se validan en el servidor en cada petición; no basta con ocultar opciones en la
interfaz.

---

## 3. Acceso y registro

### 3.1 Iniciar sesión

1. Abre <http://localhost:5173>.
2. Captura correo y contraseña.
3. El sistema redirige al inicio correspondiente al rol.

### 3.2 Solicitar acceso como responsable institucional

1. En el login selecciona **Solicitar acceso**.
2. Captura nombre completo, título académico (Lic., Ing., Mtro., Mtra., Dr., Dra.), cargo,
   número de empleado o matrícula, correo, teléfono, universidad/subsistema e institución.
3. Adjunta el **documento de validación institucional** (PDF, JPG, PNG o WEBP, máximo 8 MB).
4. Envía la solicitud. El sistema genera un **folio** (por ejemplo `SOL-2026-0001`).
5. Consulta el estado en **Consultar solicitud** con el folio.

El documento se guarda en MinIO, en el bucket privado `sistema-sep-documentos`.

### 3.3 Aprobación

El administrador de accesos revisa la solicitud y el documento. Al aprobar:

- Se crea la cuenta con rol **Institución**.
- Se genera una contraseña temporal.
- Se envía un correo con las credenciales.

En modo `console` (`MAIL_MODE=console`) el correo aparece en la consola del backend y queda
registrado en la tabla `correos`; en producción se usa `smtp`.

---

## 4. Administrador principal

Menú: **Tablero**, **Solicitudes**, **Periodos**, **Instrumento**, **Usuarios**, **Bitácora**.

### 4.1 Tablero

- Filtra por periodo, universidad/subsistema, institución, región, municipio y tipo de control.
- Consulta el índice general, el avance, la distribución por nivel de madurez y el comparativo
  entre entidades.
- Revisa el histórico por periodo.
- Descarga la información en **XLSX**.

### 4.2 Solicitudes

- Revisa solicitudes pendientes, aprobadas y rechazadas.
- Filtra por institución y universidad/subsistema.
- Abre el documento de validación.
- Aprueba y envía credenciales, o rechaza indicando el motivo.

### 4.3 Periodos

- Crea ciclos de evaluación en estado **Planeado**.
- Abre un periodo para habilitar la captura. Solo puede existir un periodo abierto.
- Al abrir uno nuevo, el anterior se cierra automáticamente.
- Cierra un periodo cuando termine el ciclo.

### 4.4 Instrumento

- Consulta y edita los siete rubros.
- Agrega o actualiza reactivos.
- Activa o desactiva rubros y preguntas.
- Publica nuevas versiones del aviso de privacidad.

Los cambios aplican a los cuestionarios que se abran a partir de ese momento.

### 4.5 Usuarios

- Crea cuentas con cualquiera de los cinco roles.
- Filtra por rol, estado y texto.
- Activa o desactiva cuentas.
- Restablece contraseñas (se envía una contraseña temporal por correo).
- Consulta el resumen de cuentas.

### 4.6 Bitácora

Registro cronológico e inmutable de solicitudes, aprobaciones, accesos, periodos, cambios al
instrumento, captura, cierres y reaperturas.

---

## 5. Administrador de accesos

Puede entrar a **Solicitudes** con dos pestañas:

- **Solicitudes de acceso:** revisión de documentos, aprobación y rechazo.
- **Reaperturas de cuestionario:** autorización o rechazo de solicitudes de edición de
  cuestionarios cerrados.

Al autorizar una reapertura, el responsable recibe un correo y puede corregir sus respuestas.
Al cerrar de nuevo, el cuestionario vuelve a ser inmutable.

---

## 6. Consulta gerencial

Acceso al tablero global en modo lectura:

- Indicadores y comparativos.
- Filtros por periodo y entidad.
- Histórico.
- Exportación XLSX.

No puede administrar usuarios, periodos ni el instrumento.

---

## 7. Universidad o subsistema

El tablero muestra únicamente las instituciones de su universidad o subsistema:

- Índice general y avance.
- Comparativo entre facultades.
- Distribución por nivel de madurez.
- Histórico por periodo.
- Exportación XLSX.

---

## 8. Institución o facultad

### 8.1 Panel de autoridad educativa

Pantalla de inicio con el mensaje:

> **PANEL DE AUTORIDAD EDUCATIVA**
>
> Indicadores globales de evaluación
>
> Dirección General de Evaluación SEP, consulte el desempeño institucional por estado, región,
> municipio, universidad y facultad.

Incluye el saludo al responsable y el nombre de su institución, indicadores resumidos y accesos
al cuestionario y a los resultados.

### 8.2 Aviso de privacidad

Antes de capturar, el sistema muestra el aviso vigente. Para continuar es obligatorio marcar la
casilla de consentimiento.

### 8.3 Captura del cuestionario

- Siete pestañas de rubros y una pestaña de **Evaluación externa**.
- Cada reactivo se responde con un valor de **1 a 5**.
- Solo se permite una opción por reactivo.
- El avance se guarda por bloques.
- La navegación es progresiva y muestra el porcentaje completado.
- El apartado 8 solicita participación previa en evaluaciones externas, año y acreditaciones.

### 8.4 Cierre

El cierre solo se habilita cuando los 35 reactivos están respondidos y el aviso fue aceptado.
Después del cierre:

- El cuestionario es **inmutable**.
- Cualquier cambio requiere una **reapertura** autorizada por la SEV.

### 8.5 Resultados

- Índice general y por rubro.
- Nivel de madurez.
- Detalle de respuestas.
- Información de evaluación externa.
- Comparación histórica por periodo.

### 8.6 Solicitar reapertura

Si detecta un error después del cierre:

1. En el cuestionario selecciona **Solicitar reapertura**.
2. Explica el motivo (mínimo 15 caracteres).
3. La SEV revisa la solicitud.
4. Si se autoriza, el cuestionario vuelve a estado editable.
5. Corrige y cierra nuevamente.

---

## 9. Escala e interpretación

| Valor | Nivel | Descripción |
|---|---|---|
| 1 | Inicial | Prácticas incipientes o no documentadas |
| 2 | En desarrollo | Acciones aisladas, sin sistematización |
| 3 | Definido | Procesos documentados y aplicados |
| 4 | Gestionado | Procesos medidos y con mejora continua |
| 5 | Optimizado | Prácticas consolidadas y referentes |

El índice general es el promedio de los reactivos respondidos. Los niveles se usan para
clasificar el resultado institucional y alimentar los tableros.

---

## 10. Seguridad y sesión

- La sesión usa un token JWT con vigencia configurable (8 horas por defecto).
- Las contraseñas se almacenan con bcrypt.
- El cierre de sesión elimina el token del navegador.
- Los documentos se sirven solo a administradores autenticados.
- Las acciones relevantes quedan en la bitácora.
- Si la sesión expira, el sistema regresa al login.

---

## 11. Preguntas frecuentes

| Situación | Solución |
|---|---|
| No puedo iniciar sesión | Verifica correo y contraseña; si olvidaste la contraseña, solicita restablecimiento al administrador |
| Mi solicitud sigue pendiente | Consulta el folio; la SEV debe revisar el documento y aprobar |
| No aparece el cuestionario | Verifica que exista un periodo abierto y que tu cuenta esté vinculada a una institución |
| No puedo cerrar | Faltan reactivos por responder o no has aceptado el aviso de privacidad |
| El cuestionario está cerrado | Solicita una reapertura con motivo justificado |
| No se ve el documento | Verifica que MinIO esté activo y que tengas rol administrativo |
| No llega el correo | Revise con el administrador el estado en la tabla `correos` y la configuración SMTP |
| La página no carga datos | Confirme que el servicio esté activo en `/api/health` |

---

## 12. Cuentas y roles

Las cuentas se crean de forma nominal; no existen cuentas genéricas ni contraseñas compartidas.

| Rol | Alcance |
|---|---|
| Administrador principal | Configura periodos, instrumento y usuarios; consulta toda la información y la bitácora |
| Administrador de accesos | Revisa solicitudes de registro y administra cuentas |
| Consulta gerencial | Consulta tableros y reportes sin modificar información |
| Universidad / subsistema | Consulta los indicadores de las instituciones de su subsistema |
| Institución / facultad | Responde el cuestionario y consulta sus propios resultados |

El primer administrador se crea durante la instalación con las variables `ADMIN_EMAIL` y
`ADMIN_PASSWORD`, y el sistema solicita cambiar la contraseña en el primer acceso. Las cuentas
de las instituciones se generan al aprobar su solicitud de registro y reciben una contraseña
temporal por correo.
