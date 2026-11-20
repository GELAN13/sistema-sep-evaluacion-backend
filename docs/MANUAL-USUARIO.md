# Manual de usuario

## Sistema de Evaluación Institucional SEP

**Versión:** 1.0  
**Fecha:** noviembre de 2026  
**Audiencia:** autoridades educativas, personal de universidades y responsables de facultades o planteles.

---

## Contenido

1. [Presentación](#1-presentación)
2. [Roles y permisos](#2-roles-y-permisos)
3. [Requisitos y acceso](#3-requisitos-y-acceso)
4. [Ingreso al sistema](#4-ingreso-al-sistema)
5. [Registro de universidades e instituciones](#5-registro-de-universidades-e-instituciones)
6. [Guía del rol SEP / SEV](#6-guía-del-rol-sep--sev)
7. [Guía del rol Universidad](#7-guía-del-rol-universidad)
8. [Guía del rol Institución](#8-guía-del-rol-institución)
9. [Interpretación de resultados](#9-interpretación-de-resultados)
10. [Seguridad y sesión](#10-seguridad-y-sesión)
11. [Preguntas frecuentes](#11-preguntas-frecuentes)
12. [Glosario](#12-glosario)
13. [Anexo: cuentas y datos de demostración](#13-anexo-cuentas-y-datos-de-demostración)

---

## 1. Presentación

El **Sistema de Evaluación Institucional SEP** es una plataforma web para capturar, concentrar y
consultar indicadores de calidad educativa en tres niveles:

- **Autoridad educativa (SEP / SEV):** visión global por estado, región, municipio, universidad y
  facultad.
- **Universidad / Subsistema:** seguimiento de las facultades y planteles adscritos.
- **Institución / Facultad:** respuesta del cuestionario de autoevaluación y consulta de sus propios
  resultados.

La evaluación se organiza en **6 ejes estratégicos** con **5 reactivos** cada uno, para un total de
**30 preguntas** por institución:

| # | Eje | Qué evalúa |
|---|---|---|
| 1 | Gobernanza | Transparencia, normatividad y toma de decisiones. |
| 2 | Inversión | Asignación y eficiencia del gasto educativo. |
| 3 | Deuda educativa y financiera | Sostenibilidad financiera, pasivos y rezago educativo. |
| 4 | Inclusión | Equidad, becas y atención a grupos vulnerables. |
| 5 | Evaluación | Calidad, acreditación y mejora continua. |
| 6 | Infraestructura | Aulas, equipamiento, conectividad y mantenimiento. |

Cada reactivo se responde con una escala de **1 (muy deficiente) a 5 (óptimo)**.

![Pantalla de acceso](img/01-acceso.png)

---

## 2. Roles y permisos

El sistema aplica el principio de **mínimo privilegio**: cada cuenta solo ve y modifica la
información que le corresponde. El alcance se valida en el servidor, no solo en la pantalla.

| Capacidad | SEP / SEV | Universidad | Institución |
|---|:---:|:---:|:---:|
| Consultar indicadores de todo el país | Sí | No | No |
| Filtrar por estado, región, municipio, universidad y facultad | Sí | No | No |
| Consultar su propia universidad | Sí | Sí | No |
| Filtrar por facultad dentro de su universidad | Sí | Sí | No |
| Responder el cuestionario | No | No | Sí |
| Consultar resultados de su institución | Sí | Sí | Sí |
| Exportar resultados a CSV | Sí | Sí | No |
| Administrar cuentas y accesos | Sí | No | No |
| Registrar universidades o instituciones | No | Público | Público |

> Una cuenta de universidad **no puede** consultar otra universidad aunque modifique la dirección
> del navegador. Una cuenta de institución **no puede** abrir paneles de universidad ni de SEP.

### Roles en la pantalla de acceso

| Tarjeta del login | Rol técnico | Ventana inicial |
|---|---|---|
| SEP / SEV | `ROL_PRINCIPAL` | `/sep/dashboard` |
| Universidad | `SUBSISTEMA` | `/subsistema/dashboard` |
| Institución | `INSTITUCION` | `/institucion/evaluacion` |

El rol seleccionado debe coincidir con el rol real de la cuenta. Si no coincide, el acceso se
rechaza con un mensaje de credenciales o nivel de acceso incorrecto.

---

## 3. Requisitos y acceso

**Equipo y navegador**

- Computadora con Windows, macOS o Linux, o dispositivo móvil.
- Navegador actualizado: Chrome, Edge, Firefox o Safari.
- Resolución recomendada: 1366 × 768 o superior. La interfaz es responsiva y funciona en móvil.

**Dirección del sistema**

- Uso local: `http://localhost:5173`
- En un despliegue institucional, utilice la dirección proporcionada por el área de sistemas.

![Vista móvil del panel](img/09-movil.png)

**Requisitos técnicos para el administrador**

- Node.js 20 o superior.
- MySQL 8 o superior.
- Los servicios de API y web deben estar en ejecución. Consulte el archivo `../LEEME.md` para la
  instalación y el arranque.

---

## 4. Ingreso al sistema

1. Abra la dirección del sistema en el navegador.
2. En la tarjeta **Nivel de acceso**, seleccione el rol que corresponde a su cuenta.
3. Escriba su **correo institucional**.
4. Escriba su **contraseña**. Puede usar el botón **Mostrar** para verificarla antes de enviar.
5. Presione **Ingresar como…**.

![Acceso al sistema](img/01-acceso.png)

**Buenas prácticas**

- Verifique que el rol seleccionado sea el correcto antes de ingresar.
- No comparta su contraseña ni deje la sesión abierta en equipos compartidos.
- Al terminar, use **Salir** en la barra superior.

### Cuentas de demostración

La pantalla de acceso incluye el panel **Credenciales de demostración**. Al desplegarlo puede usar
el botón **Usar cuenta** para completar el correo y el rol automáticamente. La contraseña de todas
las cuentas de prueba es `123456`.

> Estas cuentas son exclusivamente para demostración. En producción deben eliminarse o cambiarse
> sus contraseñas.

### Cierre de sesión

El botón **Salir** se encuentra en la esquina superior derecha. Al cerrar sesión se elimina el
token del navegador y se redirige a la pantalla de acceso. Si la sesión expira (8 horas por
defecto), el sistema muestra el aviso **“Su sesión expiró o fue cerrada”** y solicita ingresar de
nuevo.

---

## 5. Registro de universidades e instituciones

En la pantalla de acceso, use el enlace **Registrar universidad o institución**. El registro
público permite crear únicamente cuentas de tipo **Universidad** o **Institución**. Las cuentas de
autoridad SEP son creadas y administradas exclusivamente por la SEP.

### Pasos

1. Elija el **tipo de cuenta**:
   - **Universidad / Subsistema:** para rectorías o direcciones de subsistema.
   - **Institución / Facultad:** para facultades, planteles o departamentos.
2. Complete la **adscripción institucional**:
   - Universidad: seleccione el subsistema al que pertenece.
   - Institución: seleccione la universidad y luego la facultad o plantel.
3. Capture el **nombre del responsable o entidad**, el **correo institucional** y una
   **contraseña** de al menos 8 caracteres.
4. Confirme la contraseña y envíe el formulario.
5. Si el registro es exitoso, el sistema muestra la confirmación y habilita el acceso.

**Consideraciones**

- El correo debe ser único; no puede repetirse en otra cuenta.
- La contraseña debe tener al menos 8 caracteres.
- La adscripción debe corresponder a la estructura registrada por la SEP. Si su universidad o
  facultad no aparece, solicite su alta al área correspondiente.
- El registro no crea automáticamente datos de evaluación; la institución deberá responder su
  cuestionario.

---

## 6. Guía del rol SEP / SEV

Al ingresar, la autoridad educativa llega a **Indicadores globales de evaluación**. El menú
superior contiene dos secciones:

- **Indicadores globales**
- **Usuarios**

![Panel de la autoridad educativa](img/02-panel-sep.png)

### 6.1 Filtros de consulta

La tarjeta **Filtros de consulta** permite acotar la información en cascada:

| Filtro | Uso |
|---|---|
| **Estado** | Limita a una entidad federativa. |
| **Región** | Limita a una región dentro del estado seleccionado. |
| **Universidad / Subsistema** | Limita a una universidad o subsistema. |
| **Municipio** | Limita a un municipio. |
| **Facultad / Institución** | Limita a una facultad o plantel específico. |

- Las opciones se ajustan automáticamente al nivel superior: al elegir un estado, solo aparecen sus
  regiones, universidades y municipios.
- Los indicadores, gráficas y tabla se recalculan al seleccionar un filtro.
- El botón **Limpiar (n)** elimina todos los filtros activos y restaura la vista nacional.
- Si no hay resultados para la combinación elegida, la tabla muestra el estado vacío
  **“Sin instituciones en el filtro”**.

![Panel filtrado por estado](img/03-panel-sep-filtro.png)

### 6.2 Indicadores principales

| Indicador | Significado |
|---|---|
| **Promedio global** | Promedio de todas las respuestas capturadas en el alcance seleccionado, en escala de 1 a 5. |
| **Instituciones evaluadas** | Entidades con al menos una respuesta registrada, respecto del total del alcance. |
| **Respuestas registradas** | Número total de reactivos respondidos. Cada institución completa aporta 30. |
| **Avance global** | Porcentaje de captura del cuestionario en el alcance seleccionado. |

La etiqueta bajo el promedio global resume el resultado: **Excelente**, **Bueno**, **En proceso** o
**Área de mejora**.

### 6.3 Gráficas

- **Promedio por eje estratégico:** barras comparativas de los seis módulos. La línea punteada marca
  el umbral institucional de **3.0**; los valores por debajo deben considerarse prioritarios.
- **Perfil de desempeño:** gráfica de radar con la misma información, útil para identificar
  fortalezas y áreas de oportunidad de un vistazo.

En pantallas pequeñas, la gráfica de barras cambia a orientación horizontal para facilitar la
lectura de los nombres de los ejes.

### 6.4 Desglose por subsistema e institución

La tabla muestra, por cada facultad o plantel:

- Universidad o subsistema al que pertenece.
- Municipio, estado y región.
- Avance de captura (respuestas registradas de 30).
- Índice general.
- Acción **Ver**.

La tabla se ordena de mayor a menor índice. Las instituciones sin captura aparecen al final con
índice **—** y estado **Pendiente**.

**Detalle de una entidad**

1. Presione **Ver** en la fila de interés.
2. El modal muestra el índice general, el avance, la adscripción y el desglose por los seis ejes.
3. Si la institución no ha respondido, se indica que los indicadores se habilitarán cuando guarde
   avances.
4. Cierre con **Cerrar** o con la tecla `Esc`.

![Detalle de una entidad](img/04-detalle-entidad.png)

### 6.5 Exportación a CSV

El botón **Exportar CSV** descarga la información del alcance actual. El archivo incluye los datos
de las entidades y sus promedios por eje, y puede abrirse en Excel o en cualquier hoja de cálculo.
La exportación respeta los filtros activos.

### 6.6 Administración de usuarios

En **Usuarios** se concentra el directorio de cuentas registradas.

![Administración de usuarios](img/05-usuarios.png)

**Elementos de la pantalla**

- Indicadores de **cuentas activas**, **universitarias** e **institucionales**.
- Buscador por nombre, correo o entidad.
- Filtro por rol.
- Tabla con usuario, rol, adscripción, último acceso, estado y acción.

**Activar o desactivar una cuenta**

1. Localice la cuenta con el buscador o el filtro de rol.
2. Presione **Desactivar** o **Activar**.
3. Confirme la acción en el modal.
4. El cambio surte efecto de inmediato: una cuenta desactivada pierde el acceso aunque tenga una
   sesión abierta.

**Restricciones**

- No es posible desactivar la propia cuenta desde este panel.
- Las cuentas de autoridad educativa solo son creadas y administradas por la SEP.
- La desactivación no elimina información histórica ni respuestas; solo bloquea el acceso.

---

## 7. Guía del rol Universidad

La cuenta de universidad llega al **Panel universitario**. Su alcance está limitado a las facultades
y planteles adscritos a su propia universidad; no puede consultar otras instituciones.

![Panel universitario](img/06-panel-universidad.png)

### 7.1 Consulta global o por facultad

- Por defecto se muestran **todas las facultades adscritas**.
- Para revisar una entidad específica, seleccione **Facultad / Institución**.
- El botón **Ver toda la universidad** restaura la vista global.
- El encabezado indica el estado y la región de la universidad, así como el número de facultades en
  el alcance.

### 7.2 Indicadores

| Indicador | Significado |
|---|---|
| **Promedio de la universidad** | Índice general del alcance seleccionado. |
| **Facultades adscritas** | Total de entidades y cuántas tienen respuestas. |
| **Respuestas recibidas** | Reactivos capturados por las facultades. |
| **Avance de captura** | Porcentaje global de cumplimiento del cuestionario. |

### 7.3 Gráficas y comparativo

- **Promedio por eje estratégico:** barras por módulo, con el umbral de 3.0.
- **Perfil institucional:** radar de los seis módulos.
- **Comparativo por facultad y eje:** matriz con el índice de cada facultad y el promedio de cada
  eje. Las celdas sin captura muestran **—**.
- **Resultados individuales por facultad:** tabla con municipio, avance, índice general, estatus y
  acceso al detalle.

### 7.4 Detalle y exportación

1. Presione **Ver** en la tabla de resultados individuales.
2. Revise el índice general, el avance, la adscripción y el desglose por eje.
3. Cierre el modal con **Cerrar**.
4. Use **Exportar CSV** para descargar el comparativo del alcance actual.

> El índice de una facultad con avance parcial se calcula únicamente con las respuestas
> registradas. Por eso una entidad con 22 de 30 reactivos puede mostrar un índice alto y, aun así,
> requerir completar su captura.

---

## 8. Guía del rol Institución

La cuenta de institución llega directamente a la **Autoevaluación institucional**. Esta es la única
vista donde se capturan respuestas.

![Autoevaluación institucional](img/07-autoevaluacion.png)

### 8.1 Estructura de la pantalla

- **Encabezado:** nombre de la facultad, universidad, municipio y estado; avance total y última
  actualización.
- **Pestañas de módulos:** los seis ejes, con indicador de avance por módulo. Una paloma indica que
  las cinco preguntas están respondidas.
- **Área de preguntas:** texto del reactivo, escala de 1 a 5 y etiqueta de la opción seleccionada.
- **Barra lateral:** avance general, índice general, resultados por módulo y escala de valoración.

### 8.2 Responder el cuestionario

1. Seleccione un módulo en las pestañas superiores.
2. Lea cada reactivo y elija un valor del **1 al 5**.
   - 1 = Muy deficiente
   - 2 = Deficiente
   - 3 = Regular
   - 4 = Bueno
   - 5 = Óptimo
3. La etiqueta a la derecha de la escala confirma el valor elegido.
4. Use **Siguiente módulo** o **Módulo anterior** para navegar.
5. Al terminar, presione **Guardar avance** o **Guardar respuestas**.

**Importante**

- Las respuestas **no se guardan automáticamente** al cambiar de módulo.
- Si hay cambios en pantalla, la barra lateral muestra el aviso **“respuestas en pantalla sin
  guardar”**. Guarde antes de cerrar el navegador o de salir del sistema.
- El guardado es por lote y actualiza las respuestas existentes sin duplicarlas.
- Puede guardar avances parciales y continuar después.
- Al guardar, el sistema confirma cuántas respuestas se conservaron y el avance actual.

### 8.3 Avance y resultados

- **Avance de la autoevaluación:** porcentaje y número de reactivos respondidos de 30.
- **Índice general:** promedio de las respuestas capturadas, en escala de 1 a 5.
- **Resultados por módulo:** promedio de cada eje; seleccione un módulo para ir a sus preguntas.
- **Escala de valoración:** recordatorio de los cinco niveles.

![Guardado de avance](img/08-guardado.png)

### 8.4 Recomendaciones de captura

- Responda con evidencia verificable y, de ser posible, con el consenso del área responsable.
- Complete los seis módulos antes de la fecha límite institucional.
- Guarde después de cada bloque de preguntas para evitar pérdida de información.
- Revise el índice y los promedios por módulo: los valores menores a 3.0 son áreas prioritarias.
- Si detecta un error, puede modificar la respuesta y volver a guardar.

---

## 9. Interpretación de resultados

### Escala de respuesta

| Valor | Etiqueta | Lectura |
|:---:|---|---|
| 1 | Muy deficiente | La práctica no existe o es incipiente. |
| 2 | Deficiente | Existen acciones aisladas sin resultados sostenidos. |
| 3 | Regular | Hay una base instalada, pero con brechas importantes. |
| 4 | Bueno | La práctica está consolidada con oportunidades de mejora. |
| 5 | Óptimo | La práctica es completa, sistemática y verificable. |

### Clasificación del índice general

| Índice | Clasificación | Interpretación sugerida |
|:---:|---|---|
| 4.50 – 5.00 | **Excelente** | Desempeño sobresaliente; mantener y documentar buenas prácticas. |
| 4.00 – 4.49 | **Bueno** | Práctica consolidada; atender brechas puntuales. |
| 3.00 – 3.99 | **En proceso** | Base instalada; requiere plan de mejora. |
| 1.00 – 2.99 | **Área de mejora** | Prioridad de intervención institucional. |
| Sin datos | **Pendiente** | La institución aún no ha registrado respuestas. |

**Umbral institucional:** 3.0. Los promedios por eje por debajo de este valor se identifican como
áreas prioritarias en las gráficas y en el detalle de la entidad.

**Sobre el avance**

- El índice se calcula con las respuestas existentes; no se penaliza con ceros las preguntas sin
  responder.
- Por eso es indispensable leer el índice junto con el avance. Un índice alto con avance bajo no
  representa una evaluación completa.
- La cobertura distingue entre instituciones registradas e instituciones con al menos una
  respuesta.

---

## 10. Seguridad y sesión

- El acceso requiere correo, contraseña y rol correcto.
- Las contraseñas se almacenan con **bcrypt**; nunca se muestran ni se devuelven al navegador.
- La sesión usa un **JWT** con expiración de 8 horas.
- En cada petición el servidor recarga la cuenta: si fue desactivada, el acceso se bloquea de
  inmediato.
- El alcance de datos se impone en el servidor. Cambiar la URL o los parámetros de una consulta no
  permite ver información de otra entidad.
- La API aplica límites de solicitudes y un tiempo de espera para intentos de acceso fallidos.
- No comparta su token ni su contraseña. Si sospecha un uso indebido, cierre sesión y solicite el
  cambio de contraseña al administrador.

**Recomendaciones**

- Use contraseñas largas y exclusivas del sistema.
- Cierre sesión al terminar, especialmente en equipos compartidos.
- No capture información en redes públicas sin protección.
- Reporte cualquier comportamiento anómalo al área de sistemas.

---

## 11. Preguntas frecuentes

**No puedo ingresar y mi contraseña es correcta.**  
Verifique que el rol seleccionado coincida con su cuenta: SEP / SEV, Universidad o Institución. El
sistema rechaza el acceso si el rol no corresponde.

**El sistema dice que mi sesión expiró.**  
La sesión dura 8 horas. Vuelva a ingresar con sus credenciales. Los cambios que no haya guardado se
pierden.

**No veo mi universidad o facultad en el registro.**  
La estructura debe estar dada de alta por la SEP. Solicite el alta al área correspondiente e
indique el nombre oficial y la clave de la entidad.

**Mi institución aparece como “Pendiente”.**  
Aún no se han guardado respuestas. Ingrese con la cuenta de institución y presione **Guardar
avance** después de responder.

**¿Por qué mi índice es alto si no he terminado?**  
Porque el índice promedia solo las respuestas capturadas. Revise siempre el porcentaje de avance.

**¿Puedo modificar una respuesta ya guardada?**  
Sí. Seleccione otro valor y guarde nuevamente. El sistema actualiza la respuesta existente.

**¿Se guardan mis respuestas al cambiar de módulo?**  
No. Debe presionar **Guardar avance** o **Guardar respuestas**.

**El archivo CSV muestra acentos incorrectos en Excel.**  
El archivo se genera en UTF-8 con BOM. Si su versión de Excel no lo detecta, importe el archivo
como UTF-8 o ábralo con una herramienta actualizada.

**La tabla se corta en el teléfono.**  
En pantallas pequeñas la tabla permite desplazamiento horizontal. Gire el dispositivo o use un
equipo de escritorio para una lectura completa.

**No puedo desactivar una cuenta.**  
No es posible desactivar la propia cuenta. Además, solo las cuentas de autoridad SEP pueden
administrar usuarios.

---

## 12. Glosario

| Término | Definición |
|---|---|
| **SEP / SEV** | Secretaría de Educación Pública / Secretaría de Educación de Veracruz. Autoridad que supervisa el sistema. |
| **Subsistema** | Universidad o sistema educativo que agrupa instituciones. |
| **Institución** | Facultad, plantel, departamento o unidad académica evaluada. |
| **Eje estratégico** | Módulo temático de la evaluación; son seis. |
| **Reactivo** | Pregunta del cuestionario; hay cinco por eje y 30 por institución. |
| **Índice general** | Promedio de las respuestas capturadas en escala de 1 a 5. |
| **Avance** | Porcentaje de reactivos respondidos respecto de los 30 posibles. |
| **Cobertura** | Instituciones con al menos una respuesta respecto del total registrado. |
| **Umbral institucional** | Valor de referencia 3.0; por debajo se considera área prioritaria. |
| **CSV** | Archivo de valores separados por comas, compatible con hojas de cálculo. |

---

## 13. Anexo: cuentas y datos de demostración

### Cuentas de prueba

Contraseña para todas las cuentas: **`123456`**

| Rol en el login | Correo | Entidad |
|---|---|---|
| SEP / SEV | `admin@sep.gob.mx` | Dirección General de Evaluación SEP |
| Universidad | `rectoria@uv.mx` | Universidad Veracruzana |
| Universidad | `rectoria@buap.mx` | Benemérita Universidad Autónoma de Puebla |
| Institución | `fca@uv.mx` | Facultad de Contaduría y Administración (UV) |
| Institución | `ingenieria@uv.mx` | Facultad de Ingeniería (UV, avance parcial) |
| Institución | `sistemas@xalapa.tecnm.mx` | Depto. de Sistemas Computacionales (TecNM) |

### Datos precargados

- 4 subsistemas y 9 instituciones en Veracruz y Puebla.
- 6 módulos y 30 preguntas.
- 184 respuestas de ejemplo.
- Instituciones con avance completo, parcial y pendiente para demostrar todos los estados.
- Dos instituciones sin respuestas para mostrar el estado **Pendiente**.

### Recursos técnicos

- `../LEEME.md`: instalación, ejecución, contraseñas y restauración de la base.
- `../database.sql`: estructura y datos de demostración.
- `../iniciar-sistema.bat`: arranque rápido en Windows.
- Salud del servicio: `http://localhost:4000/api/health`.

---

**Fin del manual.**
