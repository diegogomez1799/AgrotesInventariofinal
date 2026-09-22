// ============================================================
// valorizadoDbService.js
// ============================================================
//
// SERVICIO DE BASE DE DATOS DEL VALORIZADO
//
// RESPONSABILIDADES:
//
// - Obtener organización
// - Crear corte valorizado
// - Resolver bodega valorizado
// - Insertar registros valorizados
// - Completar corte
// - Marcar corte con error
//
// ============================================================

import crypto from "crypto";

// ============================================================
// HASH DEL ARCHIVO
// ============================================================

export function generarHashCorte(buffer) {
  return crypto.createHash("sha256").update(buffer).digest("hex");
}

// ============================================================
// BUSCAR ORGANIZACIÓN POR ID
// ============================================================

export async function obtenerOrganizacion(connection, organizacionId) {
  const filas = await connection.execute(
    `
      SELECT
        id,
        nombre,
        codigo,
        activo
      FROM organizaciones
      WHERE id = ?
        AND activo = 1
      LIMIT 1
    `,
    [Number(organizacionId)],
  );

  if (!Array.isArray(filas) || filas.length === 0) {
    throw new Error(
      `La organización con ID "${organizacionId}" no existe o está inactiva.`,
    );
  }

  return filas[0];
}

// ============================================================
// BUSCAR BODEGA VALORIZADO
// ============================================================
//
// Relación:
//
// valorizados.almacen_excel
//          ↓
// bodegas_valorizado.nombre
//
// Además validamos organización.
//
// ============================================================

export async function obtenerBodegaValorizado(
  connection,
  organizacionId,
  almacenExcel,
) {
  const nombre = String(almacenExcel ?? "").trim();

  if (!nombre) {
    throw new Error(
      "No se puede buscar una bodega valorizado sin almacen_excel.",
    );
  }

  const filas = await connection.execute(
    `
      SELECT
        id,
        organizacion_id,
        nombre,
        activo
      FROM bodegas_valorizado
      WHERE organizacion_id = ?
        AND activo = 1
        AND UPPER(TRIM(nombre)) = UPPER(TRIM(?))
      LIMIT 1
    `,
    [Number(organizacionId), nombre],
  );

  if (!Array.isArray(filas) || filas.length === 0) {
    throw new Error(
      `No existe una bodega valorizado activa para el almacén "${nombre}" en la organización ${Number(
        organizacionId,
      )}.`,
    );
  }

  return filas[0];
}

// ============================================================
// CREAR CORTE VALORIZADO
// ============================================================

export async function crearCorteValorizado(
  connection,
  {
    organizacionId,
    fechaInicio,
    fechaFin,
    nombreArchivo,
    hashCorte,
    totalFilas,
  },
) {
  const filas = await connection.execute(
    `
      SELECT
        id,
        estado
      FROM cortes_valorizado
      WHERE organizacion_id = ?
        AND fecha_inicio = ?
        AND fecha_fin = ?
        AND hash_corte = ?
      LIMIT 1
    `,
    [Number(organizacionId), fechaInicio, fechaFin, hashCorte],
  );

  if (filas.length > 0) {
    const corte = filas[0];

    console.log("");
    console.log("========== CORTE VALORIZADO EXISTENTE ==========");
    console.log("ID:", Number(corte.id));
    console.log("Estado:", corte.estado);
    console.log("Organización:", Number(organizacionId));
    console.log("Fecha inicio:", fechaInicio);
    console.log("Fecha fin:", fechaFin);
    console.log("===============================================");

    // ----------------------------------------------------------
    // COMPLETADO
    // ----------------------------------------------------------

    if (
      String(corte.estado ?? "")
        .trim()
        .toUpperCase() === "COMPLETADO"
    ) {
      throw new Error(
        `Este valorizado ya fue importado para esta organización y período. ID del corte: ${Number(
          corte.id,
        )}`,
      );
    }

    // ----------------------------------------------------------
    // PROCESANDO
    // ----------------------------------------------------------

    if (
      String(corte.estado ?? "")
        .trim()
        .toUpperCase() === "PROCESANDO"
    ) {
      return {
        id: Number(corte.id),
        existente: true,
        estado: "PROCESANDO",
      };
    }

    // ----------------------------------------------------------
    // ERROR
    // ----------------------------------------------------------

    if (
      String(corte.estado ?? "")
        .trim()
        .toUpperCase() === "ERROR"
    ) {
      console.log(
        `El corte ${Number(corte.id)} estaba en ERROR. Se reintentará.`,
      );

      await connection.execute(
        `
          UPDATE cortes_valorizado
          SET
            estado = 'PROCESANDO',
            filas_nuevas = 0,
            filas_duplicadas = 0,
            total_filas_archivo = ?,
            fecha_inicio = ?,
            fecha_fin = ?
          WHERE id = ?
        `,
        [Number(totalFilas), fechaInicio, fechaFin, Number(corte.id)],
      );

      return {
        id: Number(corte.id),
        existente: true,
        estado: "ERROR",
      };
    }

    throw new Error(
      `El corte valorizado ${Number(
        corte.id,
      )} tiene un estado no reconocido: "${corte.estado}".`,
    );
  }

  // ==========================================================
  // CREAR NUEVO CORTE
  // ==========================================================

  const resultado = await connection.execute(
    `
      INSERT INTO cortes_valorizado (
        organizacion_id,
        fecha_inicio,
        fecha_fin,
        nombre_archivo,
        hash_corte,
        total_filas_archivo,
        filas_nuevas,
        filas_duplicadas,
        estado
      )
      VALUES (?, ?, ?, ?, ?, ?, 0, 0, 'PROCESANDO')
    `,
    [
      Number(organizacionId),
      fechaInicio,
      fechaFin,
      nombreArchivo,
      hashCorte,
      Number(totalFilas),
    ],
  );

  return {
    id: Number(resultado.insertId),
    existente: false,
    estado: "PROCESANDO",
  };
}

// ============================================================
// INSERTAR VALORIZADO
// ============================================================
//
// IMPORTANTE:
//
// AHORA SÍ GUARDAMOS:
//
//   bodega_valorizado_id
//
// Esto es fundamental para Control y Análisis.
//
// ============================================================

export async function insertarValorizado(
  connection,
  {
    corteId,
    organizacionId,
    almacenExcel,
    bodegaValorizadoId,
    codigoProducto,
    nombreProducto,
    unidadMedida,
    saldoStock,
    valorUnitario,
    valorTotal,
    hojaExcel,
    filaExcel,
  },
) {
  if (!organizacionId) {
    throw new Error(
      `No se puede insertar el valorizado "${almacenExcel}" sin organizacion_id.`,
    );
  }

  if (!almacenExcel) {
    throw new Error("No se puede insertar un valorizado sin almacen_excel.");
  }

  if (!bodegaValorizadoId) {
    throw new Error(
      `No se puede insertar el valorizado "${almacenExcel}" sin bodega_valorizado_id.`,
    );
  }

  const resultado = await connection.execute(
    `
      INSERT INTO valorizados (
        corte_id,
        organizacion_id,
        almacen_excel,
        bodega_valorizado_id,
        producto_id,
        codigo_producto,
        nombre_producto,
        unidad_medida,
        saldo_stock,
        valor_unitario,
        valor_total,
        hoja_excel,
        fila_excel
      )
      VALUES (?, ?, ?, ?, NULL, ?, ?, ?, ?, ?, ?, ?, ?)
    `,
    [
      Number(corteId),
      Number(organizacionId),
      almacenExcel,
      Number(bodegaValorizadoId),
      codigoProducto,
      nombreProducto,
      unidadMedida,
      saldoStock,
      valorUnitario,
      valorTotal,
      hojaExcel,
      filaExcel,
    ],
  );

  return Number(resultado.insertId);
}

// ============================================================
// FINALIZAR CORTE
// ============================================================

export async function completarCorteValorizado(
  connection,
  corteId,
  filasNuevas,
  filasDuplicadas,
) {
  await connection.execute(
    `
      UPDATE cortes_valorizado
      SET
        estado = 'COMPLETADO',
        filas_nuevas = ?,
        filas_duplicadas = ?
      WHERE id = ?
    `,
    [Number(filasNuevas), Number(filasDuplicadas), Number(corteId)],
  );
}

// ============================================================
// MARCAR ERROR
// ============================================================

export async function marcarCorteValorizadoError(connection, corteId) {
  await connection.execute(
    `
      UPDATE cortes_valorizado
      SET
        estado = 'ERROR'
      WHERE id = ?
    `,
    [Number(corteId)],
  );
}
