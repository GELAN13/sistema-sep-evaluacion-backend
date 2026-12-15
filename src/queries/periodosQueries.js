/** Consultas SQL de periodos e instrumento. */
module.exports = {
  LISTAR: `
    SELECT p.*,
      (SELECT CAST(COUNT(*) AS SIGNED) FROM cuestionarios c WHERE c.periodo_id = p.id) AS cuestionarios,
      (SELECT CAST(COUNT(*) AS SIGNED) FROM cuestionarios c WHERE c.periodo_id = p.id AND c.estado = 'CERRADO') AS cerrados
    FROM periodos p
    ORDER BY p.anio DESC, p.numero DESC
  `,

  POR_ID: `SELECT * FROM periodos WHERE id = ?`,

  ACTIVO: `
    SELECT * FROM periodos WHERE estado = 'ABIERTO' ORDER BY fecha_apertura DESC LIMIT 1
  `,

  CREAR: `
    INSERT INTO periodos (anio, numero, nombre, estado, creado_por)
    VALUES (?,?,?,'PLANEADO',?)
  `,

  CERRAR_ABIERTOS: `
    UPDATE periodos
    SET estado = 'CERRADO', fecha_cierre = COALESCE(fecha_cierre, UTC_TIMESTAMP())
    WHERE estado = 'ABIERTO' AND id <> ?
  `,

  CAMBIAR_ESTADO: `
    UPDATE periodos
    SET estado = ?,
        fecha_apertura = CASE WHEN ? = 'ABIERTO' THEN COALESCE(fecha_apertura, UTC_TIMESTAMP()) ELSE fecha_apertura END,
        fecha_cierre = CASE WHEN ? = 'CERRADO' THEN UTC_TIMESTAMP() ELSE NULL END
    WHERE id = ?
  `,

  AVISO_ACTIVO: `
    SELECT id, titulo, contenido, version, activo, actualizado_en
    FROM avisos_privacidad
    WHERE activo = TRUE
    ORDER BY actualizado_en DESC
    LIMIT 1
  `,

  DESACTIVAR_AVISOS: `UPDATE avisos_privacidad SET activo = FALSE WHERE activo = TRUE`,

  INSERTAR_AVISO: `
    INSERT INTO avisos_privacidad (titulo, contenido, version, activo, actualizado_por)
    VALUES (?,?,?,TRUE,?)
  `,

  INSTRUMENTO: `
    SELECT
      r.id AS rubro_id, r.numero AS rubro_numero, r.nombre AS rubro_nombre,
      r.descripcion AS rubro_descripcion, r.contexto AS rubro_contexto,
      r.orden, r.activo AS rubro_activo, r.es_complementario,
      p.id AS pregunta_id, p.numero, p.texto, p.version, p.activo AS pregunta_activa,
      p.tipo_respuesta, p.opciones, p.obligatoria, p.ayuda
    FROM rubros r
    LEFT JOIN preguntas p ON p.rubro_id = r.id
    ORDER BY r.orden ASC, p.numero ASC
  `,

  RUBRO_POR_ID: `SELECT * FROM rubros WHERE id = ?`,

  ESCALA: `
    SELECT valor, descripcion, significado
    FROM niveles_madurez
    ORDER BY valor ASC
  `,

  ACTUALIZAR_NIVEL: `
    UPDATE niveles_madurez
    SET descripcion = COALESCE(?, descripcion),
        significado = COALESCE(?, significado)
    WHERE valor = ?
  `,

  INSERTAR_PREGUNTA: `
    INSERT INTO preguntas
      (rubro_id, numero, texto, tipo_respuesta, opciones, obligatoria, ayuda, version, activo)
    VALUES (?,?,?,?,?,?,?,?,?)
  `,

  SIGUIENTE_NUMERO_PREGUNTA: `
    SELECT COALESCE(MAX(numero), 0) + 1 AS siguiente FROM preguntas WHERE rubro_id = ?
  `,

  ACTUALIZAR_PREGUNTA: `
    UPDATE preguntas
    SET texto = COALESCE(?, texto),
        tipo_respuesta = COALESCE(?, tipo_respuesta),
        opciones = COALESCE(?, opciones),
        obligatoria = COALESCE(?, obligatoria),
        ayuda = COALESCE(?, ayuda),
        activo = COALESCE(?, activo)
    WHERE id = ?
  `,

  REAPERTURAS_PENDIENTES: `
    SELECT
      c.id AS cuestionario_id, c.institucion_id, c.periodo_id, c.motivo_reapertura,
      c.reapertura_solicitada_en, c.fecha_cierre, c.veces_reaperturado,
      c.persona_responsable, c.cargo_responsable,
      i.nombre AS institucion_nombre, i.clave_cct, i.municipio,
      s.nombre AS subsistema_nombre, s.control_detalle,
      p.nombre AS periodo_nombre,
      u.nombre_completo AS usuario_nombre, u.email AS usuario_email
    FROM cuestionarios c
    JOIN instituciones i ON i.id = c.institucion_id
    JOIN subsistemas s ON s.id = i.subsistema_id
    JOIN periodos p ON p.id = c.periodo_id
    LEFT JOIN usuarios u ON u.id = c.usuario_id
    WHERE c.reapertura_solicitada_en IS NOT NULL
      AND c.reapertura_autorizada_en IS NULL
      AND c.estado = 'CERRADO'
    ORDER BY c.reapertura_solicitada_en ASC
  `,

  AUTORIZAR_REAPERTURA: `
    UPDATE cuestionarios
    SET estado = 'REABIERTO', reapertura_autorizada_por = ?,
        reapertura_autorizada_en = UTC_TIMESTAMP(), veces_reaperturado = veces_reaperturado + 1,
        actualizado_en = UTC_TIMESTAMP()
    WHERE id = ? AND estado = 'CERRADO'
  `,

  LIMPIAR_REAPERTURA: `
    UPDATE cuestionarios
    SET motivo_reapertura = NULL, reapertura_solicitada_en = NULL,
        reapertura_autorizada_en = UTC_TIMESTAMP(), actualizado_en = UTC_TIMESTAMP()
    WHERE id = ?
  `
};
