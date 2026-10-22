// ============================================================
// trazabilidadProductoService.js
// ============================================================
//
// TRAZABILIDAD DE PRODUCTO
//
// Permite consultar:
//
// - Situación actual ERP vs Valorizado
// - Evolución mensual
// - Situación por bodega
// - Entradas y salidas mensuales
// - Movimientos ERP detallados
//
// REGLAS:
//
// 1. ERP utiliza únicamente movimientos APROBADOS.
// 2. EN TRÁNSITO queda completamente excluido.
// 3. El stock ERP se obtiene mediante la última
//    cantidad_acumulada aprobada disponible al corte.
// 4. Nunca se suma saldo anterior + movimientos nuevos.
// 5. El valor ERP utiliza la cantidad acumulada ERP
//    multiplicada por el valor unitario del Valorizado.
//
// ============================================================

import prisma from "../config/prisma.js";

// ============================================================
// CONSTANTES
// ============================================================

const LIMITE_MOVIMIENTOS_POR_DEFECTO = 50;
const LIMITE_MOVIMIENTOS_MAXIMO = 500;

// ============================================================
// PERIODOS
// ============================================================

function obtenerLimitesPeriodo(anio, mes) {
  const inicio = new Date(Date.UTC(Number(anio), Number(mes) - 1, 1));

  const fin = new Date(Date.UTC(Number(anio), Number(mes), 1));

  return {
    inicio,
    fin,
  };
}

function obtenerClavePeriodo(anio, mes) {
  return `${Number(anio)}-${String(Number(mes)).padStart(2, "0")}`;
}

function obtenerNombrePeriodo(anio, mes) {
  const fecha = new Date(Date.UTC(Number(anio), Number(mes) - 1, 1));

  return fecha.toLocaleDateString("es-CO", {
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}

// ============================================================
// VALIDACIONES
// ============================================================

function validarAnio(anio) {
  const valor = Number(anio);

  if (!Number.isInteger(valor) || valor < 2000 || valor > 2100) {
    throw new Error(`El año no es válido: ${anio}`);
  }

  return valor;
}

function validarMes(mes) {
  const valor = Number(mes);

  if (!Number.isInteger(valor) || valor < 1 || valor > 12) {
    throw new Error(`El mes no es válido: ${mes}`);
  }

  return valor;
}

function validarCodigoProducto(codigoProducto) {
  const codigo = String(codigoProducto ?? "").trim();

  if (!codigo) {
    throw new Error("El código del producto es obligatorio.");
  }

  return codigo;
}

function validarBodegaId(bodegaId) {
  if (bodegaId === undefined || bodegaId === null || bodegaId === "") {
    return null;
  }

  const numero = Number(bodegaId);

  if (!Number.isSafeInteger(numero) || numero <= 0) {
    throw new Error("El bodegaId no es válido.");
  }

  return BigInt(numero);
}

function validarPaginacion(pagina, limite) {
  const paginaNumero =
    pagina === undefined || pagina === null || pagina === ""
      ? 1
      : Number(pagina);

  const limiteNumero =
    limite === undefined || limite === null || limite === ""
      ? LIMITE_MOVIMIENTOS_POR_DEFECTO
      : Number(limite);

  if (!Number.isInteger(paginaNumero) || paginaNumero < 1) {
    throw new Error("La página no es válida.");
  }

  if (!Number.isInteger(limiteNumero) || limiteNumero < 1) {
    throw new Error("El límite no es válido.");
  }

  return {
    pagina: paginaNumero,
    limite: Math.min(limiteNumero, LIMITE_MOVIMIENTOS_MAXIMO),
  };
}

// ============================================================
// CONVERSIONES
// ============================================================

function numero(valor) {
  if (valor === null || valor === undefined || valor === "") {
    return 0;
  }

  const resultado = Number(valor);

  return Number.isFinite(resultado) ? resultado : 0;
}

function redondear(valor, decimales = 4) {
  return Number(Number(valor || 0).toFixed(decimales));
}

function porcentaje(diferencia, base) {
  const numeroBase = Number(base || 0);

  if (numeroBase === 0) {
    return null;
  }

  return redondear((Number(diferencia || 0) / numeroBase) * 100, 4);
}

function convertirFecha(fecha) {
  if (!fecha) {
    return null;
  }

  return new Date(fecha).toISOString();
}

// ============================================================
// OBTENER PRODUCTO
// ============================================================

// ============================================================
// OBTENER PRODUCTO POR CÓDIGO O NOMBRE
// ============================================================

// ============================================================
// BUSCAR PRODUCTOS PARA TRAZABILIDAD
// ============================================================
//
// Busca coincidencias por código o nombre.
//
// Esta función solamente busca productos.
// NO consulta la trazabilidad.
//
// ============================================================

export async function buscarProductosTrazabilidad(busqueda) {
  const termino = String(busqueda ?? "").trim();

  if (!termino) {
    return [];
  }

  const productos = await prisma.producto.findMany({
    where: {
      OR: [
        {
          codigo: {
            contains: termino,
            mode: "insensitive",
          },
        },
        {
          nombre: {
            contains: termino,
            mode: "insensitive",
          },
        },
      ],
    },

    select: {
      id: true,
      codigo: true,
      nombre: true,
      unidadMedida: true,
      activo: true,
    },

    orderBy: {
      nombre: "asc",
    },

    take: 10,
  });

  return productos;
}

// ============================================================
// OBTENER PRODUCTO
// ============================================================
//
// Una vez que el usuario selecciona una coincidencia,
// la trazabilidad trabaja con el código exacto.
//
// ============================================================

async function obtenerProducto(codigoProducto) {
  const codigo = String(codigoProducto ?? "").trim();

  if (!codigo) {
    throw new Error("El código del producto es obligatorio.");
  }

  const producto = await prisma.producto.findUnique({
    where: {
      codigo,
    },

    select: {
      id: true,
      codigo: true,
      nombre: true,
      unidadMedida: true,
      activo: true,
    },
  });

  if (!producto) {
    throw new Error(`No se encontró el producto con código "${codigo}".`);
  }

  return producto;
}

// ============================================================
// OBTENER CORRELACIONES
// ============================================================
//
// Se utilizan las correlaciones activas existentes.
//
// bodegaId corresponde a la bodega VALORIZADO.
//
// ============================================================

async function obtenerCorrelaciones(bodegaId) {
  const where = {
    activo: true,

    bodegaValorizado: {
      activo: true,
    },

    bodegaErp: {
      activo: true,
    },
  };

  if (bodegaId !== null) {
    where.bodegaValorizadoId = bodegaId;
  }

  const correlaciones = await prisma.bodegaCorrelacion.findMany({
    where,

    orderBy: {
      bodegaValorizado: {
        nombre: "asc",
      },
    },

    select: {
      id: true,

      bodegaErpId: true,

      bodegaValorizadoId: true,

      bodegaErp: {
        select: {
          id: true,
          codigo: true,
          nombre: true,
          activo: true,
        },
      },

      bodegaValorizado: {
        select: {
          id: true,
          nombre: true,
          activo: true,
        },
      },
    },
  });

  return correlaciones;
}

// ============================================================
// OBTENER PERIODOS DISPONIBLES
// ============================================================
//
// Todos los valorizados existentes hasta el período consultado.
//
// ============================================================

async function obtenerPeriodosDisponibles({ anio, mes, bodegaId, productoId }) {
  const valorizados = await prisma.valorizadoMensual.findMany({
    where: {
      ...(bodegaId !== null
        ? {
            bodegaValorizadoId: bodegaId,
          }
        : {}),

      OR: [
        {
          anio: {
            lt: anio,
          },
        },

        {
          anio,

          mes: {
            lte: mes,
          },
        },
      ],
    },

    orderBy: [
      {
        anio: "asc",
      },
      {
        mes: "asc",
      },
      {
        bodegaValorizadoId: "asc",
      },
    ],

    select: {
      id: true,

      bodegaValorizadoId: true,

      anio: true,

      mes: true,

      detalles: {
        where: {
          productoId,
        },

        select: {
          productoId: true,

          codigoProducto: true,

          nombreProducto: true,

          unidadMedida: true,

          cantidad: true,

          valorUnitario: true,

          valorTotal: true,
        },
      },
    },
  });

  return valorizados;
}

// ============================================================
// CONSTRUIR PERIODOS ÚNICOS
// ============================================================

function construirPeriodos(valorizados) {
  const mapa = new Map();

  for (const valorizado of valorizados) {
    const clave = obtenerClavePeriodo(valorizado.anio, valorizado.mes);

    if (!mapa.has(clave)) {
      mapa.set(clave, {
        anio: valorizado.anio,
        mes: valorizado.mes,
        clave,
        nombre: obtenerNombrePeriodo(valorizado.anio, valorizado.mes),
      });
    }
  }

  return Array.from(mapa.values()).sort((a, b) => {
    if (a.anio !== b.anio) {
      return a.anio - b.anio;
    }

    return a.mes - b.mes;
  });
}

// ============================================================
// MAPEAR DETALLES VALORIZADO
// ============================================================

function construirMapaValorizado(valorizados) {
  const mapa = new Map();

  for (const valorizado of valorizados) {
    const detalle = valorizado.detalles[0] ?? null;

    const clave = [
      obtenerClavePeriodo(valorizado.anio, valorizado.mes),

      valorizado.bodegaValorizadoId.toString(),
    ].join("|");

    mapa.set(clave, {
      valorizadoId: valorizado.id,

      bodegaValorizadoId: valorizado.bodegaValorizadoId,

      anio: valorizado.anio,

      mes: valorizado.mes,

      detalle,
    });
  }

  return mapa;
}

// ============================================================
// OBTENER MOVIMIENTOS ERP APROBADOS
// ============================================================
//
// IMPORTANTE:
//
// En ningún punto se consultan movimientos EN TRÁNSITO.
//
// ============================================================

async function obtenerMovimientosErp({ productoId, bodegaErpIds, fin }) {
  if (bodegaErpIds.length === 0) {
    return [];
  }

  const movimientos = await prisma.movimientoERP.findMany({
    where: {
      productoId,

      bodegaErpId: {
        in: bodegaErpIds,
      },

      fechaMovimiento: {
        lt: fin,
      },

      estadoStock: {
        equals: "Aprobado",
        mode: "insensitive",
      },
    },

    orderBy: [
      {
        bodegaErpId: "asc",
      },

      {
        fechaMovimiento: "asc",
      },

      {
        id: "asc",
      },
    ],

    select: {
      id: true,

      bodegaErpId: true,

      productoId: true,

      fechaMovimiento: true,

      socioNegocio: true,

      documento: true,

      numeroDocumentoReferencia: true,

      tipoMovimiento: true,

      cantidadInicial: true,

      entrada: true,

      salida: true,

      cantidadAcumulada: true,

      estadoStock: true,

      observacion: true,

      filaExcel: true,

      bodega: {
        select: {
          id: true,
          codigo: true,
          nombre: true,
        },
      },
    },
  });

  return movimientos;
}

// ============================================================
// AGRUPAR MOVIMIENTOS POR BODEGA ERP
// ============================================================

function construirMapaMovimientosPorBodega(movimientos) {
  const mapa = new Map();

  for (const movimiento of movimientos) {
    const clave = movimiento.bodegaErpId.toString();

    if (!mapa.has(clave)) {
      mapa.set(clave, []);
    }

    mapa.get(clave).push(movimiento);
  }

  return mapa;
}

// ============================================================
// CONSTRUIR RESUMEN DE FLUJO MENSUAL
// ============================================================

function construirMapaFlujosMensuales(movimientos) {
  const mapa = new Map();

  for (const movimiento of movimientos) {
    const fecha = new Date(movimiento.fechaMovimiento);

    const anio = fecha.getUTCFullYear();

    const mes = fecha.getUTCMonth() + 1;

    const clave = obtenerClavePeriodo(anio, mes);

    if (!mapa.has(clave)) {
      mapa.set(clave, {
        entradas: 0,
        salidas: 0,
        movimientos: 0,
      });
    }

    const item = mapa.get(clave);

    item.entradas += numero(movimiento.entrada);

    item.salidas += numero(movimiento.salida);

    item.movimientos += 1;
  }

  return mapa;
}

// ============================================================
// CONSTRUIR FLUJOS POR BODEGA Y MES
// ============================================================

function construirMapaFlujosBodega(movimientos) {
  const mapa = new Map();

  for (const movimiento of movimientos) {
    const fecha = new Date(movimiento.fechaMovimiento);

    const anio = fecha.getUTCFullYear();

    const mes = fecha.getUTCMonth() + 1;

    const clavePeriodo = obtenerClavePeriodo(anio, mes);

    const clave = [clavePeriodo, movimiento.bodegaErpId.toString()].join("|");

    if (!mapa.has(clave)) {
      mapa.set(clave, {
        entradas: 0,
        salidas: 0,
        movimientos: 0,
      });
    }

    const item = mapa.get(clave);

    item.entradas += numero(movimiento.entrada);

    item.salidas += numero(movimiento.salida);

    item.movimientos += 1;
  }

  return mapa;
}

// ============================================================
// OBTENER ÚLTIMO MOVIMIENTO APROBADO
// AL CIERRE DE CADA PERÍODO
// ============================================================
//
// Se procesa cronológicamente.
//
// No se suman movimientos para construir stock.
//
// Solamente se toma la última cantidadAcumulada.
//
// ============================================================

function construirEvolucion({
  periodos,
  correlaciones,
  mapaValorizado,
  mapaMovimientosPorBodega,
  mapaFlujosMensuales,
}) {
  const indicesPorBodega = new Map();

  const ultimoMovimientoPorBodega = new Map();

  for (const correlacion of correlaciones) {
    indicesPorBodega.set(correlacion.bodegaErpId.toString(), 0);

    ultimoMovimientoPorBodega.set(correlacion.bodegaErpId.toString(), null);
  }

  const evolucion = [];

  for (const periodo of periodos) {
    const { fin } = obtenerLimitesPeriodo(periodo.anio, periodo.mes);

    let cantidadErp = 0;
    let cantidadValorizado = 0;

    let valorErp = 0;
    let valorValorizado = 0;

    let bodegasConDatos = 0;

    for (const correlacion of correlaciones) {
      const bodegaErpKey = correlacion.bodegaErpId.toString();

      const movimientos = mapaMovimientosPorBodega.get(bodegaErpKey) ?? [];

      let indice = indicesPorBodega.get(bodegaErpKey) ?? 0;

      while (
        indice < movimientos.length &&
        new Date(movimientos[indice].fechaMovimiento) < fin
      ) {
        ultimoMovimientoPorBodega.set(bodegaErpKey, movimientos[indice]);

        indice += 1;
      }

      indicesPorBodega.set(bodegaErpKey, indice);

      const ultimoMovimiento = ultimoMovimientoPorBodega.get(bodegaErpKey);

      const cantidadErpBodega = ultimoMovimiento
        ? numero(ultimoMovimiento.cantidadAcumulada)
        : 0;

      const claveValorizado = [
        periodo.clave,
        correlacion.bodegaValorizadoId.toString(),
      ].join("|");

      const registroValorizado = mapaValorizado.get(claveValorizado);

      const detalle = registroValorizado?.detalle ?? null;

      const cantidadValorizadoBodega = detalle ? numero(detalle.cantidad) : 0;

      const valorUnitario = detalle ? numero(detalle.valorUnitario) : 0;

      const valorValorizadoBodega = detalle ? numero(detalle.valorTotal) : 0;

      const valorErpBodega = cantidadErpBodega * valorUnitario;

      if (detalle || ultimoMovimiento) {
        bodegasConDatos += 1;
      }

      cantidadErp += cantidadErpBodega;

      cantidadValorizado += cantidadValorizadoBodega;

      valorErp += valorErpBodega;

      valorValorizado += valorValorizadoBodega;
    }

    const flujo = mapaFlujosMensuales.get(periodo.clave) ?? {
      entradas: 0,
      salidas: 0,
      movimientos: 0,
    };

    const diferencia = valorErp - valorValorizado;

    evolucion.push({
      periodo: periodo.clave,

      etiqueta: periodo.nombre,

      anio: periodo.anio,

      mes: periodo.mes,

      cantidadErp: redondear(cantidadErp),

      cantidadValorizado: redondear(cantidadValorizado),

      valorErp: redondear(valorErp),

      valorValorizado: redondear(valorValorizado),

      diferencia: redondear(diferencia),

      diferenciaPorcentaje: porcentaje(diferencia, valorValorizado),

      entradas: redondear(flujo.entradas),

      salidas: redondear(flujo.salidas),

      neto: redondear(flujo.entradas - flujo.salidas),

      movimientosAprobados: flujo.movimientos,

      bodegasConDatos,
    });
  }

  return evolucion;
}

// ============================================================
// CONSTRUIR SITUACIÓN POR BODEGA
// ============================================================

function construirResumenBodegas({
  anio,
  mes,
  correlaciones,
  mapaValorizado,
  mapaMovimientosPorBodega,
  mapaFlujosBodega,
}) {
  const { fin } = obtenerLimitesPeriodo(anio, mes);

  return correlaciones.map((correlacion) => {
    const bodegaErpKey = correlacion.bodegaErpId.toString();

    const movimientos = mapaMovimientosPorBodega.get(bodegaErpKey) ?? [];

    // ------------------------------------------------------
    // Último aprobado hasta el período seleccionado
    // ------------------------------------------------------

    let ultimoMovimiento = null;

    for (const movimiento of movimientos) {
      if (new Date(movimiento.fechaMovimiento) < fin) {
        ultimoMovimiento = movimiento;
      } else {
        break;
      }
    }

    const cantidadErp = ultimoMovimiento
      ? numero(ultimoMovimiento.cantidadAcumulada)
      : 0;

    // ------------------------------------------------------
    // Valorizado actual
    // ------------------------------------------------------

    const claveValorizado = [
      obtenerClavePeriodo(anio, mes),
      correlacion.bodegaValorizadoId.toString(),
    ].join("|");

    const registroValorizado = mapaValorizado.get(claveValorizado);

    const detalle = registroValorizado?.detalle ?? null;

    const cantidadValorizado = detalle ? numero(detalle.cantidad) : 0;

    const valorUnitario = detalle ? numero(detalle.valorUnitario) : 0;

    const valorValorizado = detalle ? numero(detalle.valorTotal) : 0;

    const valorErp = cantidadErp * valorUnitario;

    const diferencia = valorErp - valorValorizado;

    // ------------------------------------------------------
    // Flujo del período actual
    // ------------------------------------------------------

    const claveFlujo = [
      obtenerClavePeriodo(anio, mes),
      correlacion.bodegaErpId.toString(),
    ].join("|");

    const flujo = mapaFlujosBodega.get(claveFlujo) ?? {
      entradas: 0,
      salidas: 0,
      movimientos: 0,
    };

    return {
      bodegaValorizado: {
        id: correlacion.bodegaValorizado.id.toString(),

        nombre: correlacion.bodegaValorizado.nombre,
      },

      bodegaErp: {
        id: correlacion.bodegaErp.id.toString(),

        codigo: correlacion.bodegaErp.codigo,

        nombre: correlacion.bodegaErp.nombre,
      },

      cantidadValorizado: redondear(cantidadValorizado),

      cantidadErp: redondear(cantidadErp),

      valorValorizado: redondear(valorValorizado),

      valorErp: redondear(valorErp),

      diferencia: redondear(diferencia),

      diferenciaPorcentaje: porcentaje(diferencia, valorValorizado),

      entradas: redondear(flujo.entradas),

      salidas: redondear(flujo.salidas),

      neto: redondear(flujo.entradas - flujo.salidas),

      movimientosAprobados: flujo.movimientos,

      ultimoMovimientoErp: ultimoMovimiento
        ? {
            id: ultimoMovimiento.id.toString(),

            fecha: convertirFecha(ultimoMovimiento.fechaMovimiento),

            cantidadAcumulada: redondear(
              numero(ultimoMovimiento.cantidadAcumulada),
            ),

            documento: ultimoMovimiento.documento,

            numeroDocumentoReferencia:
              ultimoMovimiento.numeroDocumentoReferencia,
          }
        : null,
    };
  });
}

// ============================================================
// CONSTRUIR MOVIMIENTOS DETALLADOS
// ============================================================

function construirMovimientoRespuesta(movimiento) {
  return {
    id: movimiento.id.toString(),

    fecha: convertirFecha(movimiento.fechaMovimiento),

    bodega: movimiento.bodega
      ? {
          id: movimiento.bodega.id.toString(),

          codigo: movimiento.bodega.codigo,

          nombre: movimiento.bodega.nombre,
        }
      : null,

    socioNegocio: movimiento.socioNegocio,

    documento: movimiento.documento,

    numeroDocumentoReferencia: movimiento.numeroDocumentoReferencia,

    tipoMovimiento: movimiento.tipoMovimiento,

    cantidadInicial: redondear(numero(movimiento.cantidadInicial)),

    entrada: redondear(numero(movimiento.entrada)),

    salida: redondear(numero(movimiento.salida)),

    cantidadAcumulada: redondear(numero(movimiento.cantidadAcumulada)),

    estadoStock: movimiento.estadoStock,

    observacion: movimiento.observacion,

    filaExcel: movimiento.filaExcel,
  };
}

// ============================================================
// TRAZABILIDAD DE PRODUCTO
// ============================================================
//
// Parámetros:
//
// codigoProducto
// anio
// mes
// bodegaId opcional
// pagina opcional
// limite opcional
//
// ============================================================

export async function obtenerTrazabilidadProducto({
  codigoProducto,
  anio,
  mes,
  bodegaId,
  pagina,
  limite,
}) {
  // ==========================================================
  // 1. VALIDAR ENTRADA
  // ==========================================================

  const codigo = validarCodigoProducto(codigoProducto);

  const anioNumero = validarAnio(anio);

  const mesNumero = validarMes(mes);

  const bodegaIdNumero = validarBodegaId(bodegaId);

  const paginacion = validarPaginacion(pagina, limite);

  const { fin } = obtenerLimitesPeriodo(anioNumero, mesNumero);

  // ==========================================================
  // 2. OBTENER PRODUCTO
  // ==========================================================

  const producto = await obtenerProducto(codigo);

  // ==========================================================
  // 3. OBTENER CORRELACIONES
  // ==========================================================

  const correlaciones = await obtenerCorrelaciones(bodegaIdNumero);

  if (correlaciones.length === 0) {
    throw new Error(
      "No existen bodegas correlacionadas disponibles para la trazabilidad.",
    );
  }

  // ==========================================================
  // 4. OBTENER VALORIZADOS HISTÓRICOS
  // ==========================================================

  const valorizados = await obtenerPeriodosDisponibles({
    anio: anioNumero,
    mes: mesNumero,
    bodegaId: bodegaIdNumero,
    productoId: producto.id,
  });

  const periodos = construirPeriodos(valorizados);

  if (periodos.length === 0) {
    throw new Error(
      "No existen períodos Valorizado disponibles para este producto.",
    );
  }

  // ==========================================================
  // 5. MAPA VALORIZADO
  // ==========================================================

  const mapaValorizado = construirMapaValorizado(valorizados);

  // ==========================================================
  // 6. IDS ERP CORRELACIONADOS
  // ==========================================================

  const bodegaErpIds = correlaciones.map(
    (correlacion) => correlacion.bodegaErpId,
  );

  // ==========================================================
  // 7. MOVIMIENTOS ERP
  // ==========================================================

  const movimientosErp = await obtenerMovimientosErp({
    productoId: producto.id,

    bodegaErpIds,

    fin,
  });

  // ==========================================================
  // 8. MAPAS DE MOVIMIENTOS
  // ==========================================================

  const mapaMovimientosPorBodega =
    construirMapaMovimientosPorBodega(movimientosErp);

  const mapaFlujosMensuales = construirMapaFlujosMensuales(movimientosErp);

  const mapaFlujosBodega = construirMapaFlujosBodega(movimientosErp);

  // ==========================================================
  // 9. EVOLUCIÓN MENSUAL
  // ==========================================================

  const evolucion = construirEvolucion({
    periodos,

    correlaciones,

    mapaValorizado,

    mapaMovimientosPorBodega,

    mapaFlujosMensuales,
  });

  // ==========================================================
  // 10. SITUACIÓN POR BODEGA
  // ==========================================================

  const bodegas = construirResumenBodegas({
    anio: anioNumero,

    mes: mesNumero,

    correlaciones,

    mapaValorizado,

    mapaMovimientosPorBodega,

    mapaFlujosBodega,
  });

  // ==========================================================
  // 11. RESUMEN ACTUAL
  // ==========================================================

  const periodoActual =
    evolucion.find(
      (item) => item.anio === anioNumero && item.mes === mesNumero,
    ) ?? null;

  const resumen = {
    cantidadErp: periodoActual?.cantidadErp ?? 0,

    cantidadValorizado: periodoActual?.cantidadValorizado ?? 0,

    valorErp: periodoActual?.valorErp ?? 0,

    valorValorizado: periodoActual?.valorValorizado ?? 0,

    diferencia: periodoActual?.diferencia ?? 0,

    diferenciaPorcentaje: periodoActual?.diferenciaPorcentaje ?? null,

    entradas: periodoActual?.entradas ?? 0,

    salidas: periodoActual?.salidas ?? 0,

    neto: periodoActual?.neto ?? 0,

    movimientosAprobados: periodoActual?.movimientosAprobados ?? 0,

    bodegas: bodegas.length,
  };

  // ==========================================================
  // 12. MOVIMIENTOS DEL PERÍODO ACTUAL
  // ==========================================================

  const { inicio } = obtenerLimitesPeriodo(anioNumero, mesNumero);

  const totalMovimientos = await prisma.movimientoERP.count({
    where: {
      productoId: producto.id,

      bodegaErpId: {
        in: bodegaErpIds,
      },

      fechaMovimiento: {
        gte: inicio,
        lt: fin,
      },

      estadoStock: {
        equals: "Aprobado",
        mode: "insensitive",
      },
    },
  });

  const movimientosActuales = await prisma.movimientoERP.findMany({
    where: {
      productoId: producto.id,

      bodegaErpId: {
        in: bodegaErpIds,
      },

      fechaMovimiento: {
        gte: inicio,
        lt: fin,
      },

      estadoStock: {
        equals: "Aprobado",
        mode: "insensitive",
      },
    },

    orderBy: [
      {
        fechaMovimiento: "desc",
      },

      {
        id: "desc",
      },
    ],

    skip: (paginacion.pagina - 1) * paginacion.limite,

    take: paginacion.limite,

    select: {
      id: true,

      bodegaErpId: true,

      productoId: true,

      fechaMovimiento: true,

      socioNegocio: true,

      documento: true,

      numeroDocumentoReferencia: true,

      tipoMovimiento: true,

      cantidadInicial: true,

      entrada: true,

      salida: true,

      cantidadAcumulada: true,

      estadoStock: true,

      observacion: true,

      filaExcel: true,

      bodega: {
        select: {
          id: true,
          codigo: true,
          nombre: true,
        },
      },
    },
  });

  // ==========================================================
  // 13. RESPUESTA
  // ==========================================================

  return {
    producto: {
      id: producto.id.toString(),

      codigo: producto.codigo,

      nombre: producto.nombre,

      unidadMedida: producto.unidadMedida,

      activo: producto.activo,
    },

    periodo: {
      anio: anioNumero,

      mes: mesNumero,

      etiqueta: obtenerNombrePeriodo(anioNumero, mesNumero),
    },

    filtros: {
      bodegaId: bodegaIdNumero !== null ? bodegaIdNumero.toString() : null,
    },

    resumen,

    evolucion,

    bodegas,

    movimientos: {
      items: movimientosActuales.map(construirMovimientoRespuesta),

      paginacion: {
        pagina: paginacion.pagina,

        limite: paginacion.limite,

        total: totalMovimientos,

        totalPaginas: Math.ceil(totalMovimientos / paginacion.limite),
      },
    },

    reglas: {
      estadoIncluido: "APROBADO",

      estadosExcluidos: ["EN TRÁNSITO"],

      calculoStockErp:
        "Última cantidad acumulada aprobada disponible al cierre del período",

      calculoValorErp: "Cantidad acumulada ERP × valor unitario del Valorizado",

      acumulacionMensual: false,
    },
  };
}
