// ============================================================
// comparacionBodegasService.js
// ============================================================
//
// OBJETIVO:
//
// Unir información ERP + VALORIZADO mediante:
//
// bodegas_correlacion
//
// Ejemplo:
//
// ERP:
//   VERDE01
//
// VALORIZADO:
//   BODEGA CASA VERDE GAIRA
//
// Ambos representan la misma bodega.
//
// ============================================================

import pool from "../config/database.js";

// ============================================================
// CONVERTIR BIGINT A NUMBER
// ============================================================

function convertirBigInt(valor) {
  if (typeof valor === "bigint") {
    return Number(valor);
  }

  return valor;
}

// ============================================================
// NORMALIZAR FILA
// ============================================================

function normalizarFila(fila) {
  const resultado = {};

  for (const [clave, valor] of Object.entries(fila)) {
    resultado[clave] = convertirBigInt(valor);
  }

  return resultado;
}

// ============================================================
// NORMALIZAR RESULTADOS
// ============================================================

function normalizarResultados(filas) {
  return filas.map(normalizarFila);
}

// ============================================================
// OBTENER BODEGAS CORRELACIONADAS
// ============================================================

export async function obtenerBodegasCorrelacionadas({
  organizacionId = null,
} = {}) {
  let connection = null;

  try {
    connection = await pool.getConnection();

    let sql = `
      SELECT
        bc.id AS correlacion_id,

        bc.organizacion_id,

        be.id AS erp_id,
        be.nombre AS bodega_erp,

        bv.id AS valorizado_id,
        bv.nombre AS bodega_valorizado

      FROM bodegas_correlacion bc

      INNER JOIN bodegas be
        ON be.id = bc.bodega_erp_id

      INNER JOIN bodegas_valorizado bv
        ON bv.id = bc.bodega_valorizado_id

      WHERE be.activo = 1
        AND bv.activo = 1
    `;

    const parametros = [];

    if (organizacionId !== null) {
      sql += `
        AND bc.organizacion_id = ?
      `;

      parametros.push(Number(organizacionId));
    }

    sql += `
      ORDER BY
        bc.organizacion_id,
        bv.nombre
    `;

    const resultado = await connection.execute(sql, parametros);

    const bodegas = normalizarResultados(resultado);

    return {
      ok: true,
      total: bodegas.length,
      bodegas,
    };
  } catch (error) {
    console.error("ERROR OBTENIENDO CORRELACIONES:", error);
    throw error;
  } finally {
    if (connection) {
      connection.release();
    }
  }
}

// ============================================================
// OBTENER UNA CORRELACIÓN POR BODEGA VALORIZADO
// ============================================================

export async function obtenerCorrelacionPorValorizado(valorizadoId) {
  let connection = null;

  try {
    connection = await pool.getConnection();

    const resultado = await connection.execute(
      `
        SELECT
          bc.id AS correlacion_id,

          bc.organizacion_id,

          be.id AS erp_id,
          be.nombre AS bodega_erp,

          bv.id AS valorizado_id,
          bv.nombre AS bodega_valorizado

        FROM bodegas_correlacion bc

        INNER JOIN bodegas be
          ON be.id = bc.bodega_erp_id

        INNER JOIN bodegas_valorizado bv
          ON bv.id = bc.bodega_valorizado_id

        WHERE bv.id = ?
          AND be.activo = 1
          AND bv.activo = 1

        LIMIT 1
      `,
      [Number(valorizadoId)],
    );

    if (resultado.length === 0) {
      return null;
    }

    return normalizarFila(resultado[0]);
  } catch (error) {
    console.error("ERROR OBTENIENDO CORRELACIÓN VALORIZADO:", error);
    throw error;
  } finally {
    if (connection) {
      connection.release();
    }
  }
}

// ============================================================
// OBTENER UNA CORRELACIÓN POR BODEGA ERP
// ============================================================

export async function obtenerCorrelacionPorERP(erpId) {
  let connection = null;

  try {
    connection = await pool.getConnection();

    const resultado = await connection.execute(
      `
        SELECT
          bc.id AS correlacion_id,

          bc.organizacion_id,

          be.id AS erp_id,
          be.nombre AS bodega_erp,

          bv.id AS valorizado_id,
          bv.nombre AS bodega_valorizado

        FROM bodegas_correlacion bc

        INNER JOIN bodegas be
          ON be.id = bc.bodega_erp_id

        INNER JOIN bodegas_valorizado bv
          ON bv.id = bc.bodega_valorizado_id

        WHERE be.id = ?
          AND be.activo = 1
          AND bv.activo = 1

        LIMIT 1
      `,
      [Number(erpId)],
    );

    if (resultado.length === 0) {
      return null;
    }

    return normalizarFila(resultado[0]);
  } catch (error) {
    console.error("ERROR OBTENIENDO CORRELACIÓN ERP:", error);
    throw error;
  } finally {
    if (connection) {
      connection.release();
    }
  }
}
