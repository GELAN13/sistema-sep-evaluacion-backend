/** Constantes compartidas de roles y reglas del sistema. */
const ROLES = {
  PRINCIPAL: 'ROL_PRINCIPAL',
  ADMIN_ACCESOS: 'ADMIN_ACCESOS',
  CONSULTA: 'CONSULTA',
  SUBSISTEMA: 'SUBSISTEMA',
  INSTITUCION: 'INSTITUCION'
};

const ROLES_ADMIN = [ROLES.PRINCIPAL, ROLES.ADMIN_ACCESOS];
const ROLES_VALIDOS = Object.values(ROLES);

const ESTADOS_SOLICITUD = {
  PENDIENTE: 'PENDIENTE',
  APROBADA: 'APROBADA',
  RECHAZADA: 'RECHAZADA'
};

const ESTADOS_PERIODO = {
  PLANEADO: 'PLANEADO',
  ABIERTO: 'ABIERTO',
  CERRADO: 'CERRADO'
};

const ESTADOS_CUESTIONARIO = {
  EN_CAPTURA: 'EN_CAPTURA',
  ABIERTO: 'ABIERTO',
  CERRADO: 'CERRADO',
  REABIERTO: 'REABIERTO'
};

/**
 * Escala de madurez institucional (1 a 5).
 * `descripcion` es la etiqueta corta que se muestra en los botones y
 * `significado` es el texto completo que se presenta como subtítulo legible.
 */
const ESCALA = [
  {
    valor: 1,
    descripcion: 'Inexistente o no documentado',
    significado:
      'La IES no cuenta con normatividad, lineamientos, procesos o prácticas institucionales (formales o informales) relacionadas con el indicador.'
  },
  {
    valor: 2,
    descripcion: 'Existe parcialmente',
    significado:
      'La IES cuenta con documentos (normatividad, lineamientos, programas) en proceso de elaboración; o bien, en cuanto al proceso existen iniciativas aisladas o esfuerzos informales.'
  },
  {
    valor: 3,
    descripcion: 'Diseñado y existe formalmente',
    significado:
      'La IES cuenta con normatividad, políticas o programas aprobados de manera oficial (reglamentos, manuales, planes, protocolos), y su aplicación operativa se encuentra en una primera etapa no sistemática; o bien, se encuentra en fase de planeación o pilotaje.'
  },
  {
    valor: 4,
    descripcion: 'Implementado y opera sistemáticamente',
    significado:
      'Los procesos se ejecutan de forma regular, coordinada y con asignación de recursos. Existe evidencia operativa (actas, padrones, reportes, bitácoras, registros continuos) que comprueba que el lineamiento o proceso funciona en la cotidianidad de la IES.'
  },
  {
    valor: 5,
    descripcion: 'Evaluado y en mejora continua',
    significado:
      'Además de operar sistemáticamente, el proceso opera en su totalidad y cuenta con mecanismos de seguimiento. La institución cuenta con evidencia documental de que el proceso se mide con indicadores, es evaluado periódicamente y sus hallazgos generan planes de acción, actualización o mejora continua.'
  }
];

/**
 * Las siete dimensiones del instrumento. `descripcion` es la síntesis que se
 * usa en listados y `contexto` es la explicación amplia que se muestra al
 * responder el cuestionario (y que puede editarse desde el módulo Instrumento).
 */
const RUBROS_BASE = [
  {
    numero: 1,
    nombre: 'Gobernanza y Gestión Institucional',
    descripcion:
      'Transparencia, normatividad, órganos colegiados y toma de decisiones institucionales.',
    contexto:
      'Esta dimensión valida, mediante soportes documentales y marcos normativos, la estructura organizacional y los procesos de toma de decisiones. Su propósito es verificar formalmente que el liderazgo, la planeación estratégica y la gestión administrativa se ejecuten mediante mecanismos comprobables de participación democrática, ética, transparencia y rendición de cuentas, articulados para sustentar la operación de las funciones sustantivas institucionales: docencia, investigación y vinculación.',
    preguntas: [
      {
        numero: 2,
        texto:
          'La institución cuenta con normatividad, lineamientos o documentos que garantizan la participación equitativa y democrática de la comunidad académica en los procesos de planeación.'
      },
      {
        numero: 3,
        texto:
          'El Plan de Desarrollo Institucional (o documento estratégico equivalente) evidencia la integración formal de las propuestas derivadas de los órganos colegiados institucionales.'
      },
      {
        numero: 4,
        texto:
          'Las actas y resoluciones de los órganos colegiados documentan la aplicación de criterios orientados a elevar la calidad de la formación integral.'
      },
      {
        numero: 5,
        texto:
          'Los manuales de procedimientos y gestión institucional (o documentos equivalentes) establecen lineamientos explícitos para respaldar y agilizar el desarrollo de las funciones sustantivas (docencia, investigación o vinculación).'
      },
      {
        numero: 6,
        texto:
          'La institución dispone de informes oficiales que comprueban la aplicación de criterios de eficiencia, honestidad y austeridad en su gestión administrativa.'
      },
      {
        numero: 7,
        texto:
          'Existen actas documentales que avalan que el 100% del presupuesto institucional es asignado y autorizado mediante votación directa y unánime del estudiantado.'
      },
      {
        numero: 8,
        texto:
          'La institución publica y actualiza reportes formales de rendición de cuentas que evidencian el ejercicio y destino de los recursos financieros ante la sociedad y las autoridades competentes.'
      }
    ]
  },
  {
    numero: 2,
    nombre: 'Desarrollo Académico y Formación Profesional',
    descripcion:
      'Pertinencia de los programas educativos, trayectorias escolares y formación del estudiantado.',
    contexto:
      'Esta dimensión verifica documentalmente la pertinencia del modelo educativo, la arquitectura de los planes de estudio y las trayectorias curriculares. Evalúa la existencia y sistematización de metodologías didácticas formales, diagnósticos de necesidades regionales y estudios de congruencia del perfil de egreso que garanticen, con base en evidencias, el desarrollo humano integral, el fomento del pensamiento crítico y el máximo logro de aprendizajes del estudiantado.',
    preguntas: [
      {
        numero: 9,
        texto:
          'El modelo educativo o los programas de estudio documentan métodos de enseñanza orientados al desarrollo del pensamiento crítico y reflexivo en el estudiantado.'
      },
      {
        numero: 10,
        texto:
          'Los planes o programas de estudio evidencian la incorporación formal de estrategias curriculares o extracurriculares dirigidas al desarrollo humano integral del estudiantado.'
      },
      {
        numero: 11,
        texto:
          'Las planeaciones académicas o secuencias didácticas registran la integración operativa de herramientas tecnológicas diseñadas para facilitar los procesos de aprendizaje.'
      },
      {
        numero: 12,
        texto:
          'Los documentos institucionales de diseño y actualización curricular anexan diagnósticos formales sobre las necesidades sociales, culturales y productivas del estado de Veracruz.'
      },
      {
        numero: 13,
        texto:
          'La malla curricular integra asignaturas o ejes transversales verificables que promueven los valores del humanismo mexicano, el compromiso social y la cultura de paz.'
      },
      {
        numero: 14,
        texto:
          'La institución dispone de instrumentos aplicados y sistematizados (como estudios de seguimiento de egresados) que evalúan la congruencia entre el perfil de egreso y el desempeño profesional.'
      },
      {
        numero: 15,
        texto:
          'Los estudios de factibilidad o documentos de pertinencia que sustentan la oferta educativa, comprueban explícitamente su alineación con el Plan Veracruzano de Desarrollo (PVD 20252030).'
      }
    ]
  },
  {
    numero: 3,
    nombre: 'Investigación y Generación de Conocimiento',
    descripcion:
      'Producción científica, cuerpos académicos, financiamiento y divulgación del conocimiento.',
    contexto:
      'Esta dimensión acredita la formalización y operatividad de las políticas, el financiamiento y la infraestructura institucional dispuestos para impulsar la investigación científica y el desarrollo tecnológico. Comprueba documentalmente la integración del criterio de «Innovación Social» (PNEAES) a través de registros de incentivos académicos, proyectos interdisciplinarios, publicaciones y transferencia de conocimiento que generen soluciones objetivas en beneficio de las comunidades.',
    preguntas: [
      {
        numero: 16,
        texto:
          'Los registros de proyectos de los cuerpos académicos (o grupos de investigación) documentan que sus Líneas de Generación y Aplicación del Conocimiento (LGAC) abordan prioritariamente problemáticas locales o regionales.'
      },
      {
        numero: 17,
        texto:
          'La normatividad institucional cuenta con lineamientos o políticas vigentes que regulan y evidencian los incentivos otorgados para la publicación científica, la divulgación y la transferencia del conocimiento.'
      },
      {
        numero: 18,
        texto:
          'La institución mantiene un padrón, registro o expediente de proyectos interdisciplinarios de innovación social operados conjuntamente por la plantilla docente, el estudiantado y actores externos.'
      },
      {
        numero: 19,
        texto:
          'La institución cuenta con informes técnicos o resultados de las investigaciones concluidas que evidencian aportes concretos orientados a la reducción de brechas de desigualdad socioeconómica en su área de influencia.'
      },
      {
        numero: 20,
        texto:
          'Existen documentos oficiales que avalan que el diseño o rediseño de los planes y programas de estudio cumple rigurosamente con los estándares de calidad del Tratado Académico de Copenhague.'
      },
      {
        numero: 21,
        texto:
          'La institución dispone de convenios, actas o minutas formales que acreditan su integración y participación en redes de investigación orientadas a la generación de datos para la mejora continua.'
      }
    ]
  },
  {
    numero: 4,
    nombre: 'Vinculación y Compromiso con la Responsabilidad Social',
    descripcion:
      'Relación con el entorno, sector productivo, servicio social y compromiso comunitario.',
    contexto:
      'Esta dimensión documenta la vigencia, operatividad y sistematización de las redes de colaboración (convenios) que la IES establece con los sectores público, productivo y social. Constata mediante registros e informes institucionales que el Servicio Social, las prácticas profesionales y los programas de extensión cultural operen efectivamente como mecanismos medibles de retribución, emprendimiento solidario y atención a necesidades comunitarias.',
    preguntas: [
      {
        numero: 22,
        texto:
          'El padrón institucional (o documento equivalente) indica la vigencia y operatividad de convenios o redes de colaboración orientados al desarrollo de proyectos con los sectores público, productivo y social.'
      },
      {
        numero: 23,
        texto:
          'Las guías didácticas, planeaciones, manuales de prácticas o documentos equivalentes registran actividades académicas orientadas a la inserción o intervención directa del estudiantado en su entorno social.'
      },
      {
        numero: 24,
        texto:
          'Los informes técnicos o bitácoras institucionales evidencian la participación conjunta de docentes y estudiantes en proyectos estructurados con impacto comprobable en el bienestar social y la diversidad.'
      },
      {
        numero: 25,
        texto:
          'Los reglamentos, lineamientos o reportes de resultados del Servicio Social y Prácticas Profesionales acreditan formalmente su operación como mecanismos de retribución y solución a necesidades comunitarias.'
      },
      {
        numero: 26,
        texto:
          'Las memorias, documentos, reportes institucionales o portafolios de evidencias constatan la ejecución de programas de extensión, arte y cultura orientados a la difusión del conocimiento y la vinculación social.'
      },
      {
        numero: 27,
        texto:
          'La institución cuenta con convocatorias, registros o programas formativos vigentes que comprueban el fomento institucional al emprendimiento social, la economía solidaria y la sustentabilidad ambiental.'
      }
    ]
  },
  {
    numero: 5,
    nombre: 'Inclusión, Equidad e Interculturalidad',
    descripcion:
      'Acceso equitativo, atención a grupos vulnerables, perspectiva de género e interculturalidad.',
    contexto:
      'Esta dimensión evalúa la madurez normativa y operativa con la que la IES desmantela las barreras estructurales de discriminación. Verifica la existencia, aplicación sistemática y evaluación continua de acciones afirmativas, adaptaciones de accesibilidad, proyectos de diálogo intercultural y protocolos oficiales diseñados para prevenir, sancionar y erradicar la violencia de género, el hostigamiento o cualquier barrera de aprendizaje.',
    preguntas: [
      {
        numero: 28,
        texto:
          'Los registros institucionales o normativas evidencian la implementación formal de acciones (becas, cuotas, tutorías) orientadas al acceso, permanencia y egreso oportuno de estudiantes pertenecientes a grupos históricamente vulnerados.'
      },
      {
        numero: 29,
        texto:
          'Los documentos de infraestructura, manuales operativos o valoraciones tecnológicas documentan el cumplimiento de las adaptaciones de accesibilidad universal (física, digital y de materiales) para personas con discapacidad.'
      },
      {
        numero: 30,
        texto:
          'La normatividad institucional cuenta con protocolos formalmente publicados y estructuras operativas (ej. unidades o comités) vigentes para la prevención, atención, sanción y erradicación de la violencia de género, hostigamiento y discriminación.'
      },
      {
        numero: 31,
        texto:
          'Para fines de control documental en la validación de este instrumento, por favor seleccione la opción «Inexistente».'
      },
      {
        numero: 32,
        texto:
          'Las planeaciones didácticas, catálogos de proyectos o planes de trabajo evidencian la ejecución de acciones estructuradas para el diálogo intercultural y la incorporación de saberes de pueblos originarios y afrodescendientes en la academia.'
      },
      {
        numero: 33,
        texto:
          'Los documentos institucionales, actas de participación o registros de actividades extracurriculares comprueban mecanismos específicos que aseguran la integración y el reconocimiento de estudiantes de pueblos indígenas y comunidades afrodescendientes.'
      },
      {
        numero: 34,
        texto:
          'La institución dispone de portafolios de evidencias, memorias de vinculación o planes de estudio que acreditan proyectos activos enfocados en la preservación, uso y valoración de las lenguas originarias de la región.'
      },
      {
        numero: 35,
        texto:
          'Los programas (o proyectos) curriculares, perfiles de egreso y programas de estudio evidencian documentalmente la transversalización de la perspectiva de género y la promoción de la igualdad sustantiva.'
      }
    ]
  },
  {
    numero: 6,
    nombre: 'Evaluación Institucional, Gestión de Datos y Mejora Continua',
    descripcion:
      'Sistemas de información, evaluación del desempeño, acreditación y mejora continua.',
    contexto:
      'Esta dimensión valora el nivel de consolidación de los sistemas articulados de autoevaluación institucional. Verifica mediante registros, informes y dictámenes la existencia de sistemas de información analítica, la toma de decisiones directivas fundamentada en datos empíricos y la elaboración oficial de Planes de Mejora Continua que sistematicen metas, indicadores y aseguren la participación comprobable de la comunidad educativa.',
    preguntas: [
      {
        numero: 36,
        texto:
          'Los manuales operativos, plataformas de gestión o reportes oficiales documentan el funcionamiento de un sistema articulado de autoevaluación que monitorea los indicadores cualitativos y cuantitativos de los procesos académicos.'
      },
      {
        numero: 37,
        texto:
          'Las actas de los órganos colegiados o los dictámenes de planeación y asignación presupuestal evidencian que las decisiones estratégicas se fundamentan explícitamente en el análisis de datos de desempeño institucional.'
      },
      {
        numero: 38,
        texto:
          'Los informes de evaluación interna integran los registros documentales (encuestas aplicadas, minutas de grupos focales, actas de asambleas) que comprueban la captura y sistematización formal de la retroalimentación de la comunidad institucional.'
      },
      {
        numero: 39,
        texto:
          'La institución dispone de Planes de Mejora Continua, debidamente autorizados, que derivan de los diagnósticos previos y establecen documentalmente metas, indicadores de evaluación y responsables directos.'
      },
      {
        numero: 40,
        texto:
          'Los acervos institucionales (repositorios, gacetas, portafolios de evidencias) constatan la ejecución de procesos estandarizados para documentar, sistematizar y difundir las buenas prácticas educativas y de gestión.'
      }
    ]
  },
  {
    numero: 7,
    nombre: 'Vanguardia, Innovación Social y Desarrollo Tecnológico',
    descripcion:
      'Innovación educativa, transformación digital, transferencia tecnológica y emprendimiento social.',
    contexto:
      'Esta dimensión acredita, mediante inventarios técnicos, normatividad y registros operativos, la capacidad instalada de la institución para integrar ecosistemas digitales, modalidades no escolarizadas y entornos híbridos. Comprueba formalmente la apropiación sociotécnica, la digitalización de procesos administrativos, el uso ético de tecnologías emergentes (como la Inteligencia Artificial) y la ejecución sistemática de programas de formación en competencias digitales para el cuerpo académico.',
    preguntas: [
      {
        numero: 41,
        texto:
          'Los inventarios de licenciamiento, bitácoras técnicas o reportes de infraestructura documentan la operatividad de las plataformas digitales y tecnológicas necesarias para soportar entornos de aprendizaje virtuales, híbridos o multimodales.'
      },
      {
        numero: 42,
        texto:
          'Existe normatividad institucional formal que prohíbe de manera estricta y definitiva el uso de cualquier ecosistema digital, plataforma virtual o tecnología de la información en todos los procesos de enseñanza.'
      },
      {
        numero: 43,
        texto:
          'Los registros de capacitación, constancias emitidas o catálogos formativos acreditan la ejecución de programas continuos dirigidos a la plantilla docente para el desarrollo de competencias o saberes digitales e innovación educativa.'
      },
      {
        numero: 44,
        texto:
          'La normatividad interna dispone de lineamientos, acuerdos o protocolos oficiales que regulan y promueven el uso ético, crítico y pedagógico de herramientas de Inteligencia Artificial (IA) y tecnologías emergentes.'
      },
      {
        numero: 45,
        texto:
          'Los manuales de procedimientos, reportes de calidad o portales oficiales comprueban la digitalización operativa de los trámites escolares y servicios administrativos clave orientados a optimizar la atención comunitaria.'
      },
      {
        numero: 46,
        texto:
          'La institución cuenta con tableros de control, anuarios estadísticos o reportes de indicadores de desempeño generados por un sistema de monitoreo interno, los cuales evidencian la medición del impacto de las políticas educativas sobre la eficiencia terminal.'
      }
    ]
  },
  {
    numero: 8,
    nombre: 'Historial de Evaluación Externa (Datos Complementarios)',
    descripcion:
      'Participación en el SEAES, evaluaciones de otros organismos y comentarios complementarios.',
    contexto:
      'Este apartado recopila información complementaria sobre la participación de la institución en procesos de evaluación externa. Sus respuestas no forman parte del índice de madurez institucional; se utilizan para integrar el historial institucional y orientar acciones de acompañamiento de la SEV.',
    es_complementario: true,
    preguntas: [
      {
        numero: 47,
        texto:
          '¿La institución ha participado en el Sistema de Evaluación y Acreditación de la Educación Superior (SEAES)?',
        tipo_respuesta: 'opcion',
        opciones: ['Sí', 'No', 'En proceso de integración'],
        obligatoria: true,
        ayuda: 'Seleccione una opción.'
      },
      {
        numero: 48,
        texto:
          'Indique el año más reciente en que la institución participó en el SEAES.',
        tipo_respuesta: 'anio',
        opciones: ['2022', '2023', '2024', '2025', '2026'],
        obligatoria: true,
        ayuda: 'Seleccione el año más reciente (2022–2026).'
      },
      {
        numero: 49,
        texto: '¿La institución ha sido evaluada o acreditada por otros organismos externos?',
        tipo_respuesta: 'opcion',
        opciones: ['Sí', 'No'],
        obligatoria: true,
        ayuda: 'Seleccione una opción.'
      },
      {
        numero: 50,
        texto:
          'Especifique el organismo evaluador o acreditador, el año y el nivel o estatus obtenido.',
        tipo_respuesta: 'texto',
        obligatoria: true,
        ayuda: 'Incluya organismo, año y nivel o estatus.'
      },
      {
        numero: 51,
        texto: 'Comentarios adicionales sobre el historial de evaluación externa (opcional).',
        tipo_respuesta: 'texto',
        obligatoria: false,
        ayuda: 'Campo opcional.'
      }
    ]
  }
];

/**
 * Aviso de privacidad vigente (versión 2.0). Se guarda en la tabla
 * avisos_privacidad y puede publicarse una nueva versión desde el panel.
 */
const AVISO_PRIVACIDAD = `AVISO DE PRIVACIDAD INTEGRAL DEL SISTEMA DE EVALUACIÓN DIAGNÓSTICA DE INSTITUCIONES DE EDUCACIÓN SUPERIOR

La Secretaría de Educación de Veracruz (SEV), a través de la Dirección General de Evaluación, con domicilio en la ciudad de Xalapa, Veracruz, es responsable del tratamiento de los datos personales que usted proporcione al registrar su cuenta institucional y al responder el instrumento de evaluación diagnóstica.

I. Datos personales que se recaban
Se recaban los siguientes datos de identificación y contacto: nombre completo, título, cargo, número de empleado o matrícula, correo electrónico institucional, teléfono, institución de educación superior a la que pertenece y documento de validación institucional. También se recaban las respuestas del cuestionario y la información complementaria de evaluación externa.

II. Finalidades del tratamiento
1. Verificar la identidad y el carácter de responsable de la institución de educación superior.
2. Administrar el acceso al Portal IES y dar seguimiento a la participación institucional.
3. Integrar, resguardar y analizar las respuestas de cada periodo de evaluación.
4. Generar indicadores, reportes y comparativas para la toma de decisiones educativas.
5. Atender solicitudes de acceso, reaperturas, aclaraciones y notificaciones relacionadas con el proceso de evaluación.

III. Fundamento legal
El tratamiento se realiza con fundamento en la Ley General de Protección de Datos Personales en Posesión de Sujetos Obligados, la Ley de Protección de Datos Personales en Posesión de Sujetos Obligados para el Estado de Veracruz de Ignacio de la Llave, la Ley General de Transparencia y Acceso a la Información Pública y demás normativa aplicable.

IV. Transferencias
La información agregada podrá compartirse con las áreas competentes de la SEV y, en su caso, con autoridades educativas federales, únicamente para fines estadísticos, de evaluación y de planeación educativa. No se comercializan datos personales ni se transfieren para finalidades distintas a las señaladas.

V. Conservación y seguridad
Los datos se conservan durante el tiempo necesario para cumplir con las finalidades descritas y con las obligaciones legales aplicables. Se protegen mediante controles de acceso, cifrado de contraseñas, registros de auditoría y respaldos periódicos de la información.

VI. Derechos ARCO
Usted puede solicitar el acceso, rectificación, cancelación u oposición al tratamiento de sus datos personales, así como revocar el consentimiento otorgado, a través de la unidad de transparencia de la Secretaría de Educación de Veracruz, presentando la solicitud correspondiente con los requisitos que establece la normativa aplicable.

VII. Consentimiento y cambios
Al marcar la opción de aceptación, usted manifiesta que ha leído y comprendido este aviso y otorga su consentimiento para el tratamiento de sus datos personales en los términos descritos. Cualquier modificación a este aviso se publicará en el Portal IES con su nueva versión y fecha de actualización.

Última actualización: versión 2.0.`;

module.exports = {
  ROLES,
  ROLES_ADMIN,
  ROLES_VALIDOS,
  ESTADOS_SOLICITUD,
  ESTADOS_PERIODO,
  ESTADOS_CUESTIONARIO,
  ESCALA,
  RUBROS_BASE,
  AVISO_PRIVACIDAD
};
