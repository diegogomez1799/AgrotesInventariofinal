// ============================================================
// comparacionService.js
// ============================================================
//
// CONTROL Y ANÁLISIS
//
// Compara:
//
//   CORTE VALORIZADO
//          ↕
//   CORTE ERP
//
// La relación entre ambas bodegas se obtiene desde:
//
//   bodegas_correlacion
//
// ============================================================

import pool from "../config/database.js";

// ============================================================
// UTILIDADES
// ============================================================

function normalizarValor(valor) {
  if (typeof valor === "bigint") {
    return Number(valor);
  }

  return valor;
}

function normalizarFila(fila) {
  if (!fila || typeof fila !== "object") {
    return {};
  }

  const resultado = {};

  for (const [clave, valor] of Object.entries(fila)) {
    resultado[clave] = normalizarValor(valor);
  }

  return resultado;
}

/**
 * Normaliza la respuesta de connection.execute().
 *
 * mysql2 normalmente devuelve:
 *
 *   [rows, fields]
 *
 * Pero si el proyecto utiliza un wrapper puede devolver:
 *
 *   rows
 *
 * Esta función soporta ambos casos.
 */
function obtenerFilas(resultado) {
  if (!Array.isArray(resultado)) {
    return [];
  }

  // mysql2:
  // [rows, fields]
  if (
    resultado.length === 2 &&
    Array.isArray(resultado[0]) &&
    Array.isArray(resultado[1])
  ) {
    return resultado[0];
  }

  // Wrapper que devuelve directamente rows
  if (
    resultado.length === 0 ||
    resultado.every(
      (item) =>
        item !== null && typeof item === "object" && !Array.isArray(item),
    )
  ) {
    return resultado;
  }

  // Último respaldo
  if (Array.isArray(resultado[0])) {
    return resultado[0];
  }

  return [];
}

function normalizarFilas(resultado) {
  const filas = obtenerFilas(resultado);

  return filas.map(normalizarFila);
}

function numero(valor) {
  if (valor === null || valor === undefined || valor === "") {
    return 0;
  }

  if (typeof valor === "string") {
    const limpio = valor
      .replace(/\s/g, "")
      .replace(/\$/g, "")
      .replace(/,/g, "");

    const n = Number(limpio);

    return Number.isFinite(n) ? n : 0;
  }

  const n = Number(valor);

  return Number.isFinite(n) ? n : 0;
}

function redondear(valor, decimales = 4) {
  const factor = 10 ** decimales;

  return Math.round((numero(valor) + Number.EPSILON) * factor) / factor;
}

function estadoCorte(corte) {
  return String(corte?.estado ?? "")
    .trim()
    .toUpperCase();
}

/**
 * Selecciona el mejor corte disponible.
 *
 * PRIORIDAD:
 *
 * 1. COMPLETADO
 * 2. Último corte que no sea ERROR
 *
 * No utilizamos PROCESANDO como primera opción si existe
 * otro corte disponible.
 */
function seleccionarCorte(cortes) {
  if (!Array.isArray(cortes) || cortes.length === 0) {
    return null;
  }

  const completado = cortes.find(
    (corte) => estadoCorte(corte) === "COMPLETADO",
  );

  if (completado) {
    return completado;
  }

  const usable = cortes.find((corte) => estadoCorte(corte) !== "ERROR");

  return usable ?? null;
}

// ============================================================
// OBTENER BODEGAS PARA COMPARACIÓN
// ============================================================

export async function obtenerBodegasParaComparacion({
  organizacionId = null,
} = {}) {
  let connection = null;

  try {
    connection = await pool.getConnection();

    let sql = `
      SELECT
        bc.id AS correlacion_id,
        bc.organizacion_id,

        bv.id AS valorizado_id,
        bv.nombre AS nombre_bodega,

        be.id AS erp_id,
        be.nombre AS nombre_bodega_erp

      FROM bodegas_correlacion bc

      INNER JOIN bodegas_valorizado bv
        ON bv.id = bc.bodega_valorizado_id

      INNER JOIN bodegas be
        ON be.id = bc.bodega_erp_id

      WHERE bc.activo = 1
        AND bv.activo = 1
        AND be.activo = 1
    `;

    const parametros = [];

    if (
      organizacionId !== null &&
      organizacionId !== undefined &&
      organizacionId !== ""
    ) {
      sql += `
        AND bc.organizacion_id = ?
      `;

      parametros.push(Number(organizacionId));
    }

    sql += `
      AND UPPER(TRIM(bv.nombre)) NOT IN (
        'TRASLADO SOCIEDADES',
        'ALMACEN AGROTES'
      )

      AND UPPER(TRIM(be.nombre)) NOT IN (
        'TRASLADO SOCIEDADES',
        'ALMACEN AGROTES'
      )

      ORDER BY
        bc.organizacion_id,
        bv.nombre
    `;

    const resultado = await connection.execute(sql, parametros);

    const bodegas = normalizarFilas(resultado);

    console.log("COMPARACIÓN - BODEGAS ENCONTRADAS:", bodegas.length);

    return {
      ok: true,

      total: bodegas.length,

      bodegas: bodegas.map((bodega) => ({
        correlacionId: bodega.correlacion_id,
        organizacionId: bodega.organizacion_id,

        nombre: bodega.nombre_bodega,

        valorizadoId: bodega.valorizado_id,

        erpId: bodega.erp_id,

        nombreERP: bodega.nombre_bodega_erp,
      })),
    };
  } catch (error) {
    console.error("ERROR OBTENIENDO BODEGAS PARA COMPARACIÓN:", error);

    throw error;
  } finally {
    if (connection) {
      connection.release();
    }
  }
}

// ============================================================
// OBTENER UNA BODEGA
// ============================================================

export async function obtenerBodegaParaComparacion(valorizadoId) {
  let connection = null;

  try {
    connection = await pool.getConnection();

    const id = Number(valorizadoId);

    if (!Number.isInteger(id) || id <= 0) {
      throw new Error("El valorizadoId debe ser un número entero positivo.");
    }

    const resultado = await connection.execute(
      `
        SELECT
          bc.id AS correlacion_id,
          bc.organizacion_id,

          bv.id AS valorizado_id,
          bv.nombre AS nombre_bodega,

          be.id AS erp_id,
          be.nombre AS nombre_bodega_erp

        FROM bodegas_correlacion bc

        INNER JOIN bodegas_valorizado bv
          ON bv.id = bc.bodega_valorizado_id

        INNER JOIN bodegas be
          ON be.id = bc.bodega_erp_id

        WHERE bv.id = ?

          AND bc.activo = 1
          AND bv.activo = 1
          AND be.activo = 1

        LIMIT 1
      `,
      [id],
    );

    const filas = normalizarFilas(resultado);

    if (filas.length === 0) {
      return null;
    }

    const bodega = filas[0];

    return {
      correlacionId: bodega.correlacion_id,

      organizacionId: bodega.organizacion_id,

      nombre: bodega.nombre_bodega,

      valorizadoId: bodega.valorizado_id,

      erpId: bodega.erp_id,

      nombreERP: bodega.nombre_bodega_erp,
    };
  } catch (error) {
    console.error("ERROR OBTENIENDO BODEGA PARA COMPARACIÓN:", error);

    throw error;
  } finally {
    if (connection) {
      connection.release();
    }
  }
}

// ============================================================
// OBTENER CORRELACIÓN
// ============================================================

async function obtenerCorrelacion(connection, valorizadoId) {
  const resultado = await connection.execute(
    `
      SELECT
        bc.id AS correlacion_id,
        bc.organizacion_id,

        bv.id AS valorizado_id,
        bv.nombre AS nombre_bodega,

        be.id AS erp_id,
        be.nombre AS nombre_bodega_erp

      FROM bodegas_correlacion bc

      INNER JOIN bodegas_valorizado bv
        ON bv.id = bc.bodega_valorizado_id

      INNER JOIN bodegas be
        ON be.id = bc.bodega_erp_id

      WHERE bv.id = ?

        AND bc.activo = 1
        AND bv.activo = 1
        AND be.activo = 1

      LIMIT 1
    `,
    [valorizadoId],
  );

  const filas = normalizarFilas(resultado);

  if (filas.length === 0) {
    return null;
  }

  return filas[0];
}

// ============================================================
// OBTENER CORTES VALORIZADO
// ============================================================

async function obtenerCortesValorizado(
  connection,
  organizacionId,
  valorizadoBodegaId,
) {
  const resultado = await connection.execute(
    `
      SELECT
        cv.id,
        cv.organizacion_id,
        cv.fecha_inicio,
        cv.fecha_fin,
        cv.nombre_archivo,
        cv.hash_corte,
        cv.total_filas_archivo,
        cv.filas_nuevas,
        cv.filas_duplicadas,
        cv.estado,
        cv.fecha_importacion

      FROM cortes_valorizado cv

      WHERE cv.organizacion_id = ?

        AND EXISTS (
          SELECT 1
          FROM valorizados v
          WHERE v.corte_id = cv.id
            AND v.bodega_valorizado_id = ?
        )

      ORDER BY
        cv.fecha_importacion DESC,
        cv.id DESC
    `,
    [organizacionId, valorizadoBodegaId],
  );

  return normalizarFilas(resultado);
}

// ============================================================
// OBTENER CORTES ERP
// ============================================================

async function obtenerCortesERP(connection, organizacionId, erpBodegaId) {
  const resultado = await connection.execute(
    `
      SELECT
        ce.id,
        ce.organizacion_id,
        ce.fecha_inicio,
        ce.fecha_fin,
        ce.nombre_archivo,
        ce.hash_corte,
        ce.usuario_importacion,
        ce.total_filas_archivo,
        ce.filas_nuevas,
        ce.filas_duplicadas,
        ce.estado,
        ce.fecha_importacion

      FROM cortes_erp ce

      WHERE ce.organizacion_id = ?

        AND EXISTS (
          SELECT 1
          FROM movimientos_erp me
          WHERE me.corte_id = ce.id
            AND me.bodega_id = ?
        )

      ORDER BY
        ce.fecha_importacion DESC,
        ce.id DESC
    `,
    [organizacionId, erpBodegaId],
  );

  return normalizarFilas(resultado);
}

// ============================================================
// OBTENER VALORIZADOS DE UN CORTE
// ============================================================

async function obtenerValorizadosDelCorte(
  connection,
  valorizadoBodegaId,
  corteId,
) {
  const resultado = await connection.execute(
    `
      SELECT
        v.id,
        v.corte_id,
        v.organizacion_id,

        v.almacen_excel,

        v.bodega_valorizado_id,

        v.producto_id,

        v.codigo_producto,
        v.nombre_producto,
        v.unidad_medida,

        v.saldo_stock,

        v.periodo,

        v.cantidad,

        v.valor_unitario,
        v.valor_total,

        v.hoja_excel,
        v.fila_excel,

        v.nombre_archivo,
        v.hash_registro,

        v.usuario_importacion,
        v.fecha_importacion

      FROM valorizados v

      WHERE v.bodega_valorizado_id = ?
        AND v.corte_id = ?

      ORDER BY
        v.codigo_producto,
        v.id
    `,
    [valorizadoBodegaId, corteId],
  );

  return normalizarFilas(resultado);
}

// ============================================================
// OBTENER MOVIMIENTOS ERP DE UN CORTE
// ============================================================
//
// IMPORTANTE:
//
// movimientos_erp NO contiene codigo_producto.
//
// El código se obtiene desde:
//
// productos.codigo
//
// ============================================================

async function obtenerMovimientosERPDelCorte(connection, erpBodegaId, corteId) {
  const resultado = await connection.execute(
    `
      SELECT
        me.id,
        me.corte_id,
        me.organizacion_id,
        me.bodega_id,

        me.producto_id,

        me.fecha_movimiento,

        me.documento,
        me.numero_documento_referencia,

        me.tipo_movimiento,

        me.entrada,
        me.salida,
        me.cantidad,

        me.observacion,

        me.hash_movimiento,

        me.fila_excel,

        me.fecha_registro,

        p.codigo AS codigo_producto,
        p.nombre AS nombre_producto,
        p.unidad_medida AS unidad_medida

      FROM movimientos_erp me

      INNER JOIN productos p
        ON p.id = me.producto_id

      WHERE me.bodega_id = ?
        AND me.corte_id = ?

      ORDER BY
        p.codigo,
        me.fecha_movimiento,
        me.id
    `,
    [erpBodegaId, corteId],
  );

  return normalizarFilas(resultado);
}

// ============================================================
// AGRUPAR VALORIZADOS
// ============================================================

function agruparValorizados(valorizados) {
  const mapa = new Map();

  for (const item of valorizados) {
    const codigo = String(item.codigo_producto ?? "").trim();

    if (!codigo) {
      continue;
    }

    if (!mapa.has(codigo)) {
      mapa.set(codigo, {
        codigoProducto: codigo,

        productoId:
          item.producto_id !== null && item.producto_id !== undefined
            ? numero(item.producto_id)
            : null,

        nombreProducto: item.nombre_producto ?? "",

        unidadMedida: item.unidad_medida ?? "",

        cantidad: 0,

        saldoStock: 0,

        valorUnitario: 0,

        valorTotal: 0,

        registros: 0,
      });
    }

    const producto = mapa.get(codigo);

    producto.cantidad += numero(item.cantidad);

    producto.saldoStock += numero(item.saldo_stock);

    producto.valorTotal += numero(item.valor_total);

    producto.registros += 1;

    if (producto.valorUnitario === 0 && numero(item.valor_unitario) !== 0) {
      producto.valorUnitario = numero(item.valor_unitario);
    }

    if (!producto.nombreProducto && item.nombre_producto) {
      producto.nombreProducto = item.nombre_producto;
    }

    if (!producto.unidadMedida && item.unidad_medida) {
      producto.unidadMedida = item.unidad_medida;
    }

    if (
      producto.productoId === null &&
      item.producto_id !== null &&
      item.producto_id !== undefined
    ) {
      producto.productoId = numero(item.producto_id);
    }
  }

  return mapa;
}

// ============================================================
// AGRUPAR ERP
// ============================================================

function agruparERP(movimientos) {
  const mapa = new Map();

  for (const item of movimientos) {
    const codigo = String(item.codigo_producto ?? "").trim();

    if (!codigo) {
      continue;
    }

    if (!mapa.has(codigo)) {
      mapa.set(codigo, {
        codigoProducto: codigo,

        productoId:
          item.producto_id !== null && item.producto_id !== undefined
            ? numero(item.producto_id)
            : null,

        nombreProducto: item.nombre_producto ?? "",

        unidadMedida: item.unidad_medida ?? "",

        entradas: 0,

        salidas: 0,

        cantidad: 0,

        registros: 0,
      });
    }

    const producto = mapa.get(codigo);

    producto.entradas += numero(item.entrada);

    producto.salidas += numero(item.salida);

    producto.cantidad += numero(item.cantidad);

    producto.registros += 1;

    if (!producto.nombreProducto && item.nombre_producto) {
      producto.nombreProducto = item.nombre_producto;
    }

    if (!producto.unidadMedida && item.unidad_medida) {
      producto.unidadMedida = item.unidad_medida;
    }

    if (
      producto.productoId === null &&
      item.producto_id !== null &&
      item.producto_id !== undefined
    ) {
      producto.productoId = numero(item.producto_id);
    }
  }

  return mapa;
}

// ============================================================
// CONSTRUIR COMPARACIÓN
// ============================================================

function construirComparacion(valorizados, movimientosERP) {
  const mapaValorizado = agruparValorizados(valorizados);

  const mapaERP = agruparERP(movimientosERP);

  const codigos = new Set([...mapaValorizado.keys(), ...mapaERP.keys()]);

  const comparacion = [];

  for (const codigo of codigos) {
    const valorizado = mapaValorizado.get(codigo);

    const erp = mapaERP.get(codigo);

    const cantidadValorizado = valorizado ? numero(valorizado.cantidad) : 0;

    const saldoValorizado = valorizado ? numero(valorizado.saldoStock) : 0;

    const valorUnitarioValorizado = valorizado
      ? numero(valorizado.valorUnitario)
      : 0;

    const valorTotalValorizado = valorizado ? numero(valorizado.valorTotal) : 0;

    const entradasERP = erp ? numero(erp.entradas) : 0;

    const salidasERP = erp ? numero(erp.salidas) : 0;

    const cantidadERP = erp ? numero(erp.cantidad) : 0;

    const diferenciaCantidad = cantidadValorizado - cantidadERP;

    let estado = "COINCIDE";

    if (!valorizado) {
      estado = "SOLO_ERP";
    } else if (!erp) {
      estado = "SOLO_VALORIZADO";
    } else if (Math.abs(diferenciaCantidad) > 0.0001) {
      estado = "DIFERENCIA";
    }

    comparacion.push({
      codigoProducto: codigo,

      productoId: valorizado?.productoId ?? erp?.productoId ?? null,

      nombreProducto: valorizado?.nombreProducto || erp?.nombreProducto || "",

      unidadMedida: valorizado?.unidadMedida || erp?.unidadMedida || "",

      valorizado: {
        cantidad: redondear(cantidadValorizado),

        saldoStock: redondear(saldoValorizado),

        valorUnitario: redondear(valorUnitarioValorizado),

        valorTotal: redondear(valorTotalValorizado),

        registros: valorizado?.registros ?? 0,
      },

      erp: {
        entradas: redondear(entradasERP),

        salidas: redondear(salidasERP),

        cantidad: redondear(cantidadERP),

        registros: erp?.registros ?? 0,
      },

      diferencia: {
        cantidad: redondear(diferenciaCantidad),

        entradas: redondear(entradasERP),

        salidas: redondear(salidasERP),

        valorTotal: redondear(valorTotalValorizado),
      },

      estado,
    });
  }

  comparacion.sort((a, b) =>
    a.codigoProducto.localeCompare(b.codigoProducto, undefined, {
      numeric: true,
      sensitivity: "base",
    }),
  );

  return comparacion;
}

// ============================================================
// CONSTRUIR RESUMEN
// ============================================================

function construirResumen(valorizados, movimientosERP, comparacion) {
  const productosValorizado = new Set();

  const productosERP = new Set();

  let totalCantidadValorizado = 0;

  let totalValorValorizado = 0;

  let totalEntradasERP = 0;

  let totalSalidasERP = 0;

  let totalCantidadERP = 0;

  // ----------------------------------------------------------
  // VALORIZADO
  // ----------------------------------------------------------

  for (const item of valorizados) {
    const codigo = String(item.codigo_producto ?? "").trim();

    if (codigo) {
      productosValorizado.add(codigo);
    }

    totalCantidadValorizado += numero(item.cantidad);

    totalValorValorizado += numero(item.valor_total);
  }

  // ----------------------------------------------------------
  // ERP
  // ----------------------------------------------------------

  for (const item of movimientosERP) {
    const codigo = String(item.codigo_producto ?? "").trim();

    if (codigo) {
      productosERP.add(codigo);
    }

    totalEntradasERP += numero(item.entrada);

    totalSalidasERP += numero(item.salida);

    totalCantidadERP += numero(item.cantidad);
  }

  // ----------------------------------------------------------
  // ESTADOS
  // ----------------------------------------------------------

  let coinciden = 0;

  let diferencias = 0;

  let soloValorizado = 0;

  let soloERP = 0;

  for (const item of comparacion) {
    switch (item.estado) {
      case "COINCIDE":
        coinciden++;
        break;

      case "DIFERENCIA":
        diferencias++;
        break;

      case "SOLO_VALORIZADO":
        soloValorizado++;
        break;

      case "SOLO_ERP":
        soloERP++;
        break;

      default:
        break;
    }
  }

  return {
    totalValorizados: valorizados.length,

    totalMovimientosERP: movimientosERP.length,

    totalProductosValorizado: productosValorizado.size,

    totalProductosERP: productosERP.size,

    totalProductosComparacion: comparacion.length,

    productosCoincidentes: coinciden,

    productosConDiferencia: diferencias,

    productosValorizadoSinERP: soloValorizado,

    productosERPSinValorizado: soloERP,

    totalEntradasERP: redondear(totalEntradasERP),

    totalSalidasERP: redondear(totalSalidasERP),

    totalCantidadERP: redondear(totalCantidadERP),

    totalCantidadValorizado: redondear(totalCantidadValorizado),

    totalValorValorizado: redondear(totalValorValorizado),
  };
}

// ============================================================
// CONSTRUIR DATOS PARA GRÁFICAS
// ============================================================

function construirGraficas(comparacion, resumen) {
  const estados = {
    coinciden: resumen.productosCoincidentes,

    diferencias: resumen.productosConDiferencia,

    soloValorizado: resumen.productosValorizadoSinERP,

    soloERP: resumen.productosERPSinValorizado,
  };

  const cantidades = comparacion.map((item) => ({
    codigoProducto: item.codigoProducto,

    nombreProducto: item.nombreProducto,

    valorizado: item.valorizado.cantidad,

    erp: item.erp.cantidad,

    diferencia: item.diferencia.cantidad,

    estado: item.estado,
  }));

  const movimientos = {
    entradas: resumen.totalEntradasERP,

    salidas: resumen.totalSalidasERP,

    cantidad: resumen.totalCantidadERP,
  };

  const valores = {
    valorizado: resumen.totalValorValorizado,
  };

  return {
    estados,

    movimientos,

    valores,

    cantidades,
  };
}

// ============================================================
// OBTENER DATOS COMPLETOS DE COMPARACIÓN
// ============================================================

export async function obtenerDatosComparacionBodega(valorizadoId) {
  let connection = null;

  try {
    connection = await pool.getConnection();

    const id = Number(valorizadoId);

    if (!Number.isInteger(id) || id <= 0) {
      throw new Error("El valorizadoId debe ser un número entero positivo.");
    }

    console.log("");
    console.log("============================================================");
    console.log("CONTROLLER - DATOS COMPARACIÓN:", id);
    console.log("============================================================");

    // ========================================================
    // 1. CORRELACIÓN
    // ========================================================

    console.log("BUSCANDO CORRELACIÓN PARA BODEGA:", id);

    const bodega = await obtenerCorrelacion(connection, id);

    if (!bodega) {
      throw new Error(
        `No existe una correlación activa para la bodega valorizado ${id}.`,
      );
    }

    const organizacionId = Number(bodega.organizacion_id);

    const valorizadoBodegaId = Number(bodega.valorizado_id);

    const erpBodegaId = Number(bodega.erp_id);

    console.log("CORRELACIÓN ENCONTRADA:", {
      correlacionId: bodega.correlacion_id,

      organizacionId,

      valorizadoId: valorizadoBodegaId,

      valorizado: bodega.nombre_bodega,

      erpId: erpBodegaId,

      erp: bodega.nombre_bodega_erp,
    });

    // ========================================================
    // 2. CORTES
    // ========================================================

    const cortesValorizado = await obtenerCortesValorizado(
      connection,
      organizacionId,
      valorizadoBodegaId,
    );

    const cortesERP = await obtenerCortesERP(
      connection,
      organizacionId,
      erpBodegaId,
    );

    // ========================================================
    // 3. MOSTRAR ESTADOS EN CONSOLA
    // ========================================================

    console.log("------------------------------------------------------------");

    console.log("CORTES VALORIZADO ENCONTRADOS:", cortesValorizado.length);

    console.table(
      cortesValorizado.map((corte) => ({
        id: corte.id,

        estado: corte.estado,

        fechaInicio: corte.fecha_inicio,

        fechaFin: corte.fecha_fin,

        archivo: corte.nombre_archivo,

        fechaImportacion: corte.fecha_importacion,
      })),
    );

    console.log("CORTES ERP ENCONTRADOS:", cortesERP.length);

    console.table(
      cortesERP.map((corte) => ({
        id: corte.id,

        estado: corte.estado,

        fechaInicio: corte.fecha_inicio,

        fechaFin: corte.fecha_fin,

        archivo: corte.nombre_archivo,

        fechaImportacion: corte.fecha_importacion,
      })),
    );

    // ========================================================
    // 4. SELECCIONAR CORTES
    // ========================================================

    const corteValorizado = seleccionarCorte(cortesValorizado);

    const corteERP = seleccionarCorte(cortesERP);

    if (!corteValorizado) {
      throw new Error(
        `No existen datos utilizables de valorización para la bodega ${valorizadoBodegaId}.`,
      );
    }

    if (!corteERP) {
      throw new Error(
        `No existen datos utilizables del ERP para la bodega ${erpBodegaId}.`,
      );
    }

    console.log("------------------------------------------------------------");

    console.log(
      "CORTE VALORIZADO SELECCIONADO:",
      corteValorizado.id,
      "| ESTADO:",
      corteValorizado.estado,
    );

    console.log(
      "CORTE ERP SELECCIONADO:",
      corteERP.id,
      "| ESTADO:",
      corteERP.estado,
    );

    // ========================================================
    // 5. OBTENER REGISTROS
    // ========================================================

    const valorizados = await obtenerValorizadosDelCorte(
      connection,
      valorizadoBodegaId,
      Number(corteValorizado.id),
    );

    const movimientosERP = await obtenerMovimientosERPDelCorte(
      connection,
      erpBodegaId,
      Number(corteERP.id),
    );

    console.log("------------------------------------------------------------");

    console.log("REGISTROS VALORIZADO:", valorizados.length);

    console.log("REGISTROS ERP:", movimientosERP.length);

    // ========================================================
    // 6. COMPARACIÓN
    // ========================================================

    const comparacion = construirComparacion(valorizados, movimientosERP);

    console.log("PRODUCTOS EN COMPARACIÓN:", comparacion.length);

    // ========================================================
    // 7. RESUMEN
    // ========================================================

    const resumen = construirResumen(valorizados, movimientosERP, comparacion);

    console.log("RESUMEN COMPARACIÓN:", resumen);

    // ========================================================
    // 8. GRÁFICAS
    // ========================================================

    const graficas = construirGraficas(comparacion, resumen);

    // ========================================================
    // 9. RESPUESTA FINAL
    // ========================================================

    const respuesta = {
      ok: true,

      bodega: {
        correlacionId: bodega.correlacion_id,

        organizacionId,

        nombre: bodega.nombre_bodega,

        valorizadoId: valorizadoBodegaId,

        erpId: erpBodegaId,

        nombreERP: bodega.nombre_bodega_erp,
      },

      cortes: {
        seleccionado: {
          valorizado: corteValorizado,

          erp: corteERP,
        },

        disponibles: {
          valorizado: cortesValorizado,

          erp: cortesERP,
        },
      },

      resumen: {
        ...resumen,

        totalCortesValorizado: cortesValorizado.length,

        totalCortesERP: cortesERP.length,
      },

      graficas,

      comparacion,

      valorizado: valorizados,

      erp: movimientosERP,
    };

    console.log("============================================================");

    console.log("COMPARACIÓN GENERADA CORRECTAMENTE");

    console.log("BODEGA:", bodega.nombre_bodega);

    console.log("CORTE VALORIZADO:", corteValorizado.id);

    console.log("CORTE ERP:", corteERP.id);

    console.log("PRODUCTOS:", comparacion.length);

    console.log("============================================================");

    return respuesta;
  } catch (error) {
    console.error(
      "============================================================",
    );

    console.error("ERROR OBTENIENDO DATOS DE COMPARACIÓN");

    console.error(error);

    console.error(
      "============================================================",
    );

    throw error;
  } finally {
    if (connection) {
      connection.release();
    }
  }
}
