const db = require('../src/config/db');

async function migrate() {
  console.log('Iniciando actualización a SEV Veracruz...');
  const conn = await db.getConnection();

  try {
    await conn.beginTransaction();

    // 1. Columnas tipo_control y control_detalle en subsistemas
    const [cols] = await conn.query("SHOW COLUMNS FROM subsistemas LIKE 'tipo_control'");
    if (cols.length === 0) {
      await conn.query("ALTER TABLE subsistemas ADD COLUMN tipo_control VARCHAR(30) NOT NULL DEFAULT 'PUBLICA'");
      await conn.query("ALTER TABLE subsistemas ADD COLUMN control_detalle VARCHAR(60) NOT NULL DEFAULT 'Pública Estatal'");
      console.log('✓ Columnas tipo_control y control_detalle agregadas a subsistemas');
    } else {
      console.log('• Columnas de control ya existen en subsistemas');
    }

    // 2. Actualizar subsistemas existentes para que sean 100% Veracruz
    await conn.query(`
      UPDATE subsistemas SET
        nombre = 'Universidad Veracruzana',
        clave_oficial = '30MSU0940B',
        estado = 'Veracruz',
        region = 'Capital',
        tipo_control = 'PUBLICA',
        control_detalle = 'Pública Estatal'
      WHERE id = 1
    `);

    await conn.query(`
      UPDATE subsistemas SET
        nombre = 'TecNM - Instituto Tecnológico Superior de Xalapa',
        clave_oficial = '30EIT0001Z',
        estado = 'Veracruz',
        region = 'Capital',
        tipo_control = 'PUBLICA',
        control_detalle = 'Pública Estatal'
      WHERE id = 2
    `);

    // El ID 3 era BUAP Puebla -> Cambiar a Universidad Cristóbal Colón (Privada RVOE SEV)
    await conn.query(`
      UPDATE subsistemas SET
        nombre = 'Universidad Cristóbal Colón (UCC)',
        clave_oficial = '30MSU0001U',
        estado = 'Veracruz',
        region = 'Sotavento',
        tipo_control = 'PRIVADA',
        control_detalle = 'Privada con RVOE Estatal (SEV)'
      WHERE id = 3
    `);

    await conn.query(`
      UPDATE subsistemas SET
        nombre = 'Universidad Tecnológica del Centro de Veracruz',
        clave_oficial = '30MSU1200C',
        estado = 'Veracruz',
        region = 'Las Montañas',
        tipo_control = 'PUBLICA',
        control_detalle = 'Pública Estatal'
      WHERE id = 4
    `);

    // Agregar subsistemas adicionales para tener públicas federales y privadas RVOE SEP si no existen
    const [subs5] = await conn.query('SELECT id FROM subsistemas WHERE id = 5');
    if (subs5.length === 0) {
      await conn.query(`
        INSERT INTO subsistemas (id, nombre, clave_oficial, estado, region, tipo_control, control_detalle)
        VALUES (5, 'TecNM - Instituto Tecnológico de Veracruz', '30DIT0001F', 'Veracruz', 'Sotavento', 'PUBLICA', 'Pública Federal')
      `);
    } else {
      await conn.query(`
        UPDATE subsistemas SET
          nombre = 'TecNM - Instituto Tecnológico de Veracruz',
          clave_oficial = '30DIT0001F',
          estado = 'Veracruz',
          region = 'Sotavento',
          tipo_control = 'PUBLICA',
          control_detalle = 'Pública Federal'
        WHERE id = 5
      `);
    }

    const [subs6] = await conn.query('SELECT id FROM subsistemas WHERE id = 6');
    if (subs6.length === 0) {
      await conn.query(`
        INSERT INTO subsistemas (id, nombre, clave_oficial, estado, region, tipo_control, control_detalle)
        VALUES (6, 'Universidad Anáhuac Veracruz - Campus Xalapa', '30MSU0025A', 'Veracruz', 'Capital', 'PRIVADA', 'Privada con RVOE Federal (SEP)')
      `);
    } else {
      await conn.query(`
        UPDATE subsistemas SET
          nombre = 'Universidad Anáhuac Veracruz - Campus Xalapa',
          clave_oficial = '30MSU0025A',
          estado = 'Veracruz',
          region = 'Capital',
          tipo_control = 'PRIVADA',
          control_detalle = 'Privada con RVOE Federal (SEP)'
        WHERE id = 6
      `);
    }

    const [subs7] = await conn.query('SELECT id FROM subsistemas WHERE id = 7');
    if (subs7.length === 0) {
      await conn.query(`
        INSERT INTO subsistemas (id, nombre, clave_oficial, estado, region, tipo_control, control_detalle)
        VALUES (7, 'Universidad de Xalapa (UX)', '30MSU0018X', 'Veracruz', 'Capital', 'PRIVADA', 'Privada con RVOE Estatal (SEV)')
      `);
    } else {
      await conn.query(`
        UPDATE subsistemas SET
          nombre = 'Universidad de Xalapa (UX)',
          clave_oficial = '30MSU0018X',
          estado = 'Veracruz',
          region = 'Capital',
          tipo_control = 'PRIVADA',
          control_detalle = 'Privada con RVOE Estatal (SEV)'
        WHERE id = 7
      `);
    }

    console.log('✓ Subsistemas actualizados en Veracruz con Públicas y Privadas RVOE');

    // 3. Actualizar instituciones para que todas sean en Veracruz
    // Institución 7 y 8 (antes en Puebla) pasan a UCC en Veracruz y Boca del Río
    await conn.query(`
      UPDATE instituciones SET
        subsistema_id = 3,
        nombre = 'Campus Calasanz - División de Negocios',
        clave_cct = '30USU0070A',
        municipio = 'Veracruz'
      WHERE id = 7
    `);

    await conn.query(`
      UPDATE instituciones SET
        subsistema_id = 3,
        nombre = 'Campus Torrente Viver - División de Ingenierías',
        clave_cct = '30USU0071B',
        municipio = 'Boca del Río'
      WHERE id = 8
    `);

    // Institución 9 (UTCV)
    await conn.query(`
      UPDATE instituciones SET
        municipio = 'Cuitláhuac'
      WHERE id = 9
    `);

    // Agregar instituciones para TecNM Veracruz (Federal) y Anáhuac (Privada RVOE SEP)
    const [inst10] = await conn.query('SELECT id FROM instituciones WHERE id = 10');
    if (inst10.length === 0) {
      await conn.query(`
        INSERT INTO instituciones (id, subsistema_id, nombre, clave_cct, municipio)
        VALUES (10, 5, 'División de Ingeniería Mecatrónica y Química', '30DIT0010M', 'Veracruz')
      `);
    }

    const [inst11] = await conn.query('SELECT id FROM instituciones WHERE id = 11');
    if (inst11.length === 0) {
      await conn.query(`
        INSERT INTO instituciones (id, subsistema_id, nombre, clave_cct, municipio)
        VALUES (11, 6, 'Escuela de Medicina y Ciencias de la Salud', '30MSU0025M', 'Xalapa')
      `);
    }

    const [inst12] = await conn.query('SELECT id FROM instituciones WHERE id = 12');
    if (inst12.length === 0) {
      await conn.query(`
        INSERT INTO instituciones (id, subsistema_id, nombre, clave_cct, municipio)
        VALUES (12, 7, 'Escuela de Derecho y Ciencias Sociales', '30MSU0018D', 'Xalapa')
      `);
    }

    // Copiar algunas respuestas representativas para inst 10, 11 y 12 si no tienen respuestas
    const [resp10] = await conn.query('SELECT COUNT(*) AS total FROM respuestas WHERE institucion_id = 10');
    if (resp10[0].total === 0) {
      await conn.query(`
        INSERT INTO respuestas (institucion_id, pregunta_id, valor)
        SELECT 10, p.id, LEAST(5, 4 + MOD(p.id + p.modulo_id, 2))
        FROM preguntas p WHERE p.id <= 25
      `);
    }

    const [resp11] = await conn.query('SELECT COUNT(*) AS total FROM respuestas WHERE institucion_id = 11');
    if (resp11[0].total === 0) {
      await conn.query(`
        INSERT INTO respuestas (institucion_id, pregunta_id, valor)
        SELECT 11, p.id, LEAST(5, 3 + MOD(p.id * 2 + p.modulo_id, 3))
        FROM preguntas p WHERE p.id <= 28
      `);
    }

    const [resp12] = await conn.query('SELECT COUNT(*) AS total FROM respuestas WHERE institucion_id = 12');
    if (resp12[0].total === 0) {
      await conn.query(`
        INSERT INTO respuestas (institucion_id, pregunta_id, valor)
        SELECT 12, p.id, LEAST(5, 4 + MOD(p.id, 2))
        FROM preguntas p
      `);
    }

    // 4. Actualizar usuarios para SEV
    await conn.query(`
      UPDATE usuarios SET
        nombre_completo = 'Dirección General de Educación Universitaria - SEV'
      WHERE id = 1
    `);

    // Asegurar que exista usuario admin@sev.gob.mx con id 7 o actualización si no existe
    const [usrSev] = await conn.query("SELECT id FROM usuarios WHERE email = 'admin@sev.gob.mx'");
    if (usrSev.length === 0) {
      const [u1] = await conn.query('SELECT password_hash FROM usuarios WHERE id = 1');
      const hash = u1[0]?.password_hash || '$2b$10$WBfHZZrinl5fMbZtdYv1WuLNe5UaBAv/LbHTW0M0VIDlXm0kuoO4u';
      await conn.query(`
        INSERT INTO usuarios (nombre_completo, email, password_hash, rol, subsistema_id, institucion_id)
        VALUES ('Dirección General de Educación Universitaria - SEV', 'admin@sev.gob.mx', ?, 'ROL_PRINCIPAL', NULL, NULL)
      `, [hash]);
      console.log('✓ Usuario admin@sev.gob.mx creado exitosamente');
    }

    // Usuario para UCC
    await conn.query(`
      UPDATE usuarios SET
        nombre_completo = 'Rectoría Universidad Cristóbal Colón',
        email = 'rectoria@ucc.mx'
      WHERE id = 5
    `);

    await conn.commit();
    console.log('✓ Migración completada exitosamente.');
  } catch (err) {
    await conn.rollback();
    console.error('Error durante la migración:', err);
    throw err;
  } finally {
    conn.release();
    process.exit(0);
  }
}

migrate();
