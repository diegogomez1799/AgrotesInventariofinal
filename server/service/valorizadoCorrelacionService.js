// ============================================================
// valorizadoCorrelacionService.js
// ============================================================
//
// CORRELACIÓN:
//
// ERP
//     bodegas.id
//          ↓
//          ↕
// bodegas_correlacion
//          ↕
//     bodegas_valorizado.id
//          ↓
// VALORIZADO
//
// Ejemplo:
//
// ERP:
//   VERDE01 → ID 37
//
// VALORIZADO:
//   BODEGA CASA VERDE GAIRA → ID 8
//
// CORRELACIÓN:
//
//   organización 4
//   ERP ID 37
//   VALORIZADO ID 8
//
// ============================================================

import pool from "../config/database.js";

// ============================================================
// CORRELACIÓN DE NOMBRES
// ============================================================
//
// IMPORTANTE:
//
// El nombre de la izquierda es el que viene del VALORIZADO.
// El nombre de la derecha es el nombre que existe en ERP.
// ============================================================

const CORRELACION_ALMACENES = {
  GAIRA: {
    organizacionId: 4,
    almacenERP: "GAIRA",
  },

  TAIWAN: {
    organizacionId: 4,
    almacenERP: "TAIWAN",
  },

  "EXPORTACION PLATANO GAIRA": {
    organizacionId: 4,
    almacenERP: "EXPORTACION PLATANO GAIRA",
  },

  "EXPORTACIONES GAIRA": {
    organizacionId: 4,
    almacenERP: "EXPORTACIONES GAIRA",
  },

  "EXPORTACIONES SANTA MARTA": {
    organizacionId: 4,
    almacenERP: "EXPORTACIONES SANTA MARTA",
  },

  "BODEGA CASA VERDE GAIRA": {
    organizacionId: 4,
    almacenERP: "VERDE01",
  },

  "PALMA AGROGAIRA": {
    organizacionId: 4,
    almacenERP: "PALMA AGROGAIRA",
  },

  "CULTIVO DE COCO AGROGAIRA": {
    organizacionId: 4,
    almacenERP: "CULTIVO DE COCO AGROGAIRA",
  },

  VENECIA: {
    organizacionId: 4,
    almacenERP: "VENECIA",
  },

  TABANO: {
    organizacionId: 4,
    almacenERP: "TABANO",
  },

  "EXPORTACIONES AGROTES": {
    organizacionId: 3,
    almacenERP: "EXPORTACIONES AGROTES",
  },

  "EXPORTACION PLATANO AGROTES": {
    organizacionId: 3,
    almacenERP: "PLATANO AGROTES",
  },

  "SANTA MARTA AGROTES": {
    organizacionId: 3,
    almacenERP: "EXPORTACIONES SANTA MARTA - AGROTES",
  },
};

// ============================================================
// NORMALIZAR
// ============================================================

function normalizarTexto(valor) {
  return String(valor ?? "")
    .trim()
    .replace(/\s+/g, " ")
    .toUpperCase();
}

// ============================================================
// OBTENER CONFIGURACIÓN POR ALMACÉN VALORIZADO
// ============================================================

function obtenerCorrelacion(almacenExcel) {
  const buscado = normalizarTexto(almacenExcel);

  for (const [nombre, informacion] of Object.entries(CORRELACION_ALMACENES)) {
    if (normalizarTexto(nombre) === buscado) {
      return informacion;
    }
  }

  return null;
}

// ============================================================
// CORRELACIONAR BODEGAS
// ============================================================

export async function correlacionarBodegasValorizado() {
  let connection = null;

  try {
    console.log("");
    console.log("=================================");
    console.log(" CORRELACIÓN BODEGAS");
    console.log("=================================");

    connection = await pool.getConnection();

    // ========================================================
    // 1. OBTENER SOLAMENTE LOS ALMACENES DISTINTOS
    // ========================================================

    const almacenes = await connection.query(`
      SELECT DISTINCT
        organizacion_id,
        almacen_excel
      FROM valorizados
      WHERE almacen_excel IS NOT NULL
        AND TRIM(almacen_excel) <> ''
      ORDER BY organizacion_id, almacen_excel
    `);

    console.log("Almacenes valorizado encontrados:", almacenes.length);

    // ========================================================
    // 2. OBTENER TODAS LAS BODEGAS ERP DE UNA SOLA VEZ
    // ========================================================

    const bodegasERP = await connection.query(`
      SELECT
        id,
        organizacion_id,
        nombre,
        activo
      FROM bodegas
      WHERE activo = 1
      ORDER BY organizacion_id, id
    `);

    // ========================================================
    // 3. OBTENER TODAS LAS BODEGAS VALORIZADO DE UNA VEZ
    // ========================================================

    const bodegasValorizado = await connection.query(`
      SELECT
        id,
        organizacion_id,
        nombre,
        activo
      FROM bodegas_valorizado
      WHERE activo = 1
      ORDER BY organizacion_id, id
    `);

    // ========================================================
    // 4. CREAR MAPA ERP
    // ========================================================

    const mapaERP = new Map();

    for (const bodega of bodegasERP) {
      const clave = `${Number(bodega.organizacion_id)}|${normalizarTexto(
        bodega.nombre,
      )}`;

      mapaERP.set(clave, bodega);
    }

    // ========================================================
    // 5. CREAR MAPA VALORIZADO
    // ========================================================

    const mapaValorizado = new Map();

    for (const bodega of bodegasValorizado) {
      const clave = `${Number(bodega.organizacion_id)}|${normalizarTexto(
        bodega.nombre,
      )}`;

      mapaValorizado.set(clave, bodega);
    }

    // ========================================================
    // RESULTADOS
    // ========================================================

    const correlaciones = [];
    const noEncontrados = [];

    // ========================================================
    // 6. RESOLVER LAS 13 BODEGAS
    // ========================================================

    for (const almacen of almacenes) {
      const almacenExcel = String(almacen.almacen_excel ?? "").trim();

      const organizacionId = Number(almacen.organizacion_id);

      const configuracion = obtenerCorrelacion(almacenExcel);

      if (!configuracion) {
        noEncontrados.push({
          almacenExcel,
          organizacionId,
          motivo: "No existe configuración de correlación.",
        });

        continue;
      }

      // ------------------------------------------------------
      // Validar organización
      // ------------------------------------------------------

      if (Number(configuracion.organizacionId) !== organizacionId) {
        noEncontrados.push({
          almacenExcel,
          organizacionId,
          motivo: "La organización no coincide.",
        });

        continue;
      }

      // ------------------------------------------------------
      // Buscar bodega valorizado
      // ------------------------------------------------------

      const claveValorizado = `${organizacionId}|${normalizarTexto(
        almacenExcel,
      )}`;

      const bodegaValorizado = mapaValorizado.get(claveValorizado);

      if (!bodegaValorizado) {
        noEncontrados.push({
          almacenExcel,
          organizacionId,
          motivo: "No existe la bodega en bodegas_valorizado.",
        });

        continue;
      }

      // ------------------------------------------------------
      // Buscar bodega ERP
      // ------------------------------------------------------

      const claveERP = `${organizacionId}|${normalizarTexto(
        configuracion.almacenERP,
      )}`;

      const bodegaERP = mapaERP.get(claveERP);

      if (!bodegaERP) {
        noEncontrados.push({
          almacenExcel,
          almacenERP: configuracion.almacenERP,
          organizacionId,
          motivo: "No existe la bodega en ERP.",
        });

        continue;
      }

      // ------------------------------------------------------
      // Agregar correlación
      // ------------------------------------------------------

      correlaciones.push({
        organizacionId,

        bodegaERPId: Number(bodegaERP.id),

        bodegaERP: bodegaERP.nombre,

        bodegaValorizadoId: Number(bodegaValorizado.id),

        bodegaValorizado: bodegaValorizado.nombre,
      });
    }

    // ========================================================
    // 7. GUARDAR CORRELACIONES
    //
    // UNA INSERCIÓN POR BODEGA.
    //
    // NO POR REGISTRO VALORIZADO.
    // ========================================================

    await connection.beginTransaction();

    for (const correlacion of correlaciones) {
      await connection.query(
        `
          INSERT INTO bodegas_correlacion (
            organizacion_id,
            bodega_erp_id,
            bodega_valorizado_id,
            activo
          )
          VALUES (?, ?, ?, 1)

          ON DUPLICATE KEY UPDATE
            activo = 1
        `,
        [
          correlacion.organizacionId,
          correlacion.bodegaERPId,
          correlacion.bodegaValorizadoId,
        ],
      );
    }

    await connection.commit();

    // ========================================================
    // RESULTADO
    // ========================================================

    console.log("");
    console.log("========== CORRELACIONES ==========");

    for (const item of correlaciones) {
      console.log(
        `${item.bodegaValorizado} → ${item.bodegaERP} | ` +
          `ERP ID ${item.bodegaERPId} | ` +
          `VALORIZADO ID ${item.bodegaValorizadoId}`,
      );
    }

    console.log("");
    console.log("Correlaciones creadas:", correlaciones.length);
    console.log("No encontradas:", noEncontrados.length);

    console.log("");
    console.log("=================================");
    console.log(" CORRELACIÓN FINALIZADA");
    console.log("=================================");

    return {
      ok: true,

      totalAlmacenes: almacenes.length,

      correlaciones: correlaciones.length,

      noEncontrados: noEncontrados.length,

      detalle: correlaciones,

      detalleNoEncontrados: noEncontrados,
    };
  } catch (error) {
    if (connection) {
      try {
        await connection.rollback();
      } catch (rollbackError) {
        console.error("Error haciendo rollback:", rollbackError);
      }
    }

    console.error("ERROR CORRELACIONANDO BODEGAS:", error);

    throw error;
  } finally {
    if (connection) {
      connection.release();
    }
  }
}

// ============================================================
// OBTENER CORRELACIÓN DE UNA BODEGA VALORIZADO
// ============================================================
//
// ESTA FUNCIÓN ES LA QUE DESPUÉS USAREMOS PARA LAS GRÁFICAS.
//
// Ejemplo:
//
// buscarCorrelacionBodegaValorizado(8)
//
// devuelve:
//
// {
//   bodegaValorizadoId: 8,
//   bodegaValorizado: "BODEGA CASA VERDE GAIRA",
//   bodegaERPId: 37,
//   bodegaERP: "VERDE01"
// }
//
// ============================================================

export async function buscarCorrelacionBodegaValorizado(bodegaValorizadoId) {
  let connection = null;

  try {
    connection = await pool.getConnection();

    const filas = await connection.query(
      `
        SELECT
          bc.id AS correlacion_id,

          bc.organizacion_id,

          bv.id AS bodega_valorizado_id,
          bv.nombre AS bodega_valorizado,

          be.id AS bodega_erp_id,
          be.nombre AS bodega_erp

        FROM bodegas_correlacion bc

        INNER JOIN bodegas_valorizado bv
          ON bv.id = bc.bodega_valorizado_id

        INNER JOIN bodegas be
          ON be.id = bc.bodega_erp_id

        WHERE bc.bodega_valorizado_id = ?
          AND bc.activo = 1

        LIMIT 1
      `,
      [Number(bodegaValorizadoId)],
    );

    return filas[0] ?? null;
  } finally {
    if (connection) {
      connection.release();
    }
  }
}
