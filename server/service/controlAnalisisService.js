// ============================================================
// controlAnalisisService.js
// ============================================================
//
// SERVICIO DE CONTROL Y ANÁLISIS
//
// Cruza:
//
// ERP
// +
// VALORIZADO
// +
// CORRELACIÓN DE BODEGAS
//
// ============================================================

import prisma from "../config/prisma.js";

// ============================================================
// CALCULAR LÍMITES DEL PERÍODO
// ============================================================

function obtenerLimitesPeriodo(anio, mes) {
  const inicio = new Date(Date.UTC(Number(anio), Number(mes) - 1, 1));

  const fin = new Date(Date.UTC(Number(anio), Number(mes), 1));

  return {
    inicio,
    fin,
  };
}

// ============================================================
// COMPARACIÓN ERP VS VALORIZADO
// ============================================================
//
// Puede trabajar:
//
// - todas las bodegas
// - una bodega específica
//
// ============================================================

export async function obtenerComparacionErpValorizado({ anio, mes, bodegaId }) {
  const { fin } = obtenerLimitesPeriodo(anio, mes);

  // ==========================================================
  // 1. OBTENER VALORIZADOS DEL PERÍODO
  // ==========================================================

  const whereValorizados = {
    anio: Number(anio),
    mes: Number(mes),
  };

  if (bodegaId !== undefined && bodegaId !== null && bodegaId !== "") {
    whereValorizados.bodegaValorizadoId = BigInt(bodegaId);
  }

  const valorizados = await prisma.valorizadoMensual.findMany({
    where: whereValorizados,

    orderBy: {
      bodegaValorizado: {
        nombre: "asc",
      },
    },

    select: {
      id: true,

      bodegaValorizadoId: true,

      bodegaValorizado: {
        select: {
          id: true,

          nombre: true,

          activo: true,

          correlaciones: {
            where: {
              activo: true,
            },

            orderBy: {
              id: "asc",
            },

            take: 1,

            select: {
              id: true,

              bodegaErp: {
                select: {
                  id: true,

                  codigo: true,

                  nombre: true,

                  activo: true,
                },
              },
            },
          },
        },
      },

      detalles: {
        select: {
          productoId: true,

          codigoProducto: true,

          nombreProducto: true,

          cantidad: true,

          valorUnitario: true,

          valorTotal: true,
        },
      },
    },
  });

  if (valorizados.length === 0) {
    return null;
  }

  // ==========================================================
  // 2. OBTENER BODEGAS ERP CORRELACIONADAS
  // ==========================================================

  const relaciones = [];

  for (const valorizado of valorizados) {
    const correlacion = valorizado.bodegaValorizado.correlaciones[0] ?? null;

    if (!correlacion) {
      relaciones.push({
        valorizado,

        correlacion: null,
      });

      continue;
    }

    relaciones.push({
      valorizado,

      correlacion,
    });
  }

  const bodegaErpIds = relaciones
    .map(({ correlacion }) => correlacion?.bodegaErp?.id ?? null)
    .filter((id) => id !== null && id !== undefined);

  // ==========================================================
  // 3. OBTENER ÚLTIMO STOCK ERP APROBADO
  // ==========================================================
  //
  // REGLA:
  //
  // - Solo se consideran movimientos APROBADOS.
  // - EN TRÁNSITO queda completamente excluido.
  // - Se toma el último estado aprobado disponible
  //   hasta el cierre del período.
  // - No se suma saldo anterior + movimientos nuevos.
  //
  // ==========================================================

  let movimientosErp = [];

  if (bodegaErpIds.length > 0) {
    movimientosErp = await prisma.movimientoERP.findMany({
      where: {
        bodegaErpId: {
          in: bodegaErpIds,
        },

        estadoStock: {
          equals: "APROBADO",

          mode: "insensitive",
        },

        fechaMovimiento: {
          lt: fin,
        },
      },

      orderBy: [
        {
          bodegaErpId: "asc",
        },

        {
          productoId: "asc",
        },

        {
          fechaMovimiento: "desc",
        },

        {
          id: "desc",
        },
      ],

      select: {
        id: true,

        bodegaErpId: true,

        productoId: true,

        fechaMovimiento: true,

        cantidadAcumulada: true,

        estadoStock: true,
      },
    });
  }

  // ==========================================================
  // 4. CONSTRUIR MAPA DEL ÚLTIMO STOCK ERP
  // ==========================================================

  const mapaStockErp = new Map();

  for (const movimiento of movimientosErp) {
    const clave =
      `${movimiento.bodegaErpId.toString()}|` +
      `${movimiento.productoId.toString()}`;

    if (!mapaStockErp.has(clave)) {
      mapaStockErp.set(clave, movimiento);
    }
  }

  // ==========================================================
  // 5. MAPA GLOBAL DE PRODUCTOS
  // ==========================================================

  const mapaProductos = new Map();

  // ==========================================================
  // 6. COMPARAR CADA BODEGA
  // ==========================================================

  const bodegas = relaciones.map(({ valorizado, correlacion }) => {
    let valorValorizado = 0;

    let valorErp = 0;

    let cantidadValorizado = 0;

    let cantidadErp = 0;

    let productosComparados = 0;

    let productosSinErp = 0;

    // ------------------------------------------------------
    // DETALLES DEL VALORIZADO
    // ------------------------------------------------------

    for (const detalle of valorizado.detalles) {
      const productoId = detalle.productoId.toString();

      const cantidadValorizadoDetalle = Number(detalle.cantidad.toString());

      const valorUnitario = Number(detalle.valorUnitario.toString());

      const valorTotalValorizado = Number(detalle.valorTotal.toString());

      // ----------------------------------------------------
      // INICIALIZAR PRODUCTO GLOBAL
      // ----------------------------------------------------

      if (!mapaProductos.has(productoId)) {
        mapaProductos.set(productoId, {
          productoId,

          codigo: detalle.codigoProducto,

          nombre: detalle.nombreProducto,

          cantidadValorizado: 0,

          cantidadErp: 0,

          valorValorizado: 0,

          valorErp: 0,

          productosComparados: 0,

          productosSinErp: 0,

          bodegas: new Set(),
        });
      }

      const producto = mapaProductos.get(productoId);

      producto.bodegas.add(valorizado.bodegaValorizadoId.toString());

      // ----------------------------------------------------
      // VALORIZADO DE LA BODEGA
      // ----------------------------------------------------

      cantidadValorizado += cantidadValorizadoDetalle;

      valorValorizado += valorTotalValorizado;

      // ----------------------------------------------------
      // ACUMULACIÓN GLOBAL
      // ----------------------------------------------------

      producto.cantidadValorizado += cantidadValorizadoDetalle;

      producto.valorValorizado += valorTotalValorizado;

      // ----------------------------------------------------
      // SIN CORRELACIÓN ERP
      // ----------------------------------------------------

      if (!correlacion?.bodegaErp?.id) {
        productosSinErp += 1;

        producto.productosSinErp += 1;

        continue;
      }

      // ----------------------------------------------------
      // BUSCAR STOCK ERP
      // ----------------------------------------------------

      const clave = `${correlacion.bodegaErp.id.toString()}|` + `${productoId}`;

      const movimiento = mapaStockErp.get(clave);

      if (!movimiento) {
        productosSinErp += 1;

        producto.productosSinErp += 1;

        continue;
      }

      // ----------------------------------------------------
      // ÚLTIMA CANTIDAD ACUMULADA APROBADA
      // ----------------------------------------------------

      const cantidadErpDetalle = Number(
        movimiento.cantidadAcumulada.toString(),
      );

      const valorErpDetalle = cantidadErpDetalle * valorUnitario;

      // ----------------------------------------------------
      // ERP DE LA BODEGA
      // ----------------------------------------------------

      cantidadErp += cantidadErpDetalle;

      valorErp += valorErpDetalle;

      productosComparados += 1;

      // ----------------------------------------------------
      // ERP GLOBAL DEL PRODUCTO
      // ----------------------------------------------------

      producto.cantidadErp += cantidadErpDetalle;

      producto.valorErp += valorErpDetalle;

      producto.productosComparados += 1;
    }

    // ------------------------------------------------------
    // REDONDEAR
    // ------------------------------------------------------

    valorValorizado = Number(valorValorizado.toFixed(4));

    valorErp = Number(valorErp.toFixed(4));

    cantidadValorizado = Number(cantidadValorizado.toFixed(4));

    cantidadErp = Number(cantidadErp.toFixed(4));

    // ------------------------------------------------------
    // DIFERENCIA
    // ------------------------------------------------------

    const diferencia = Number((valorErp - valorValorizado).toFixed(4));

    const diferenciaAbsoluta = Number(Math.abs(diferencia).toFixed(4));

    const diferenciaPorcentaje =
      valorValorizado === 0
        ? null
        : Number(((diferencia / valorValorizado) * 100).toFixed(4));

    // ------------------------------------------------------
    // TOTAL PRODUCTOS
    // ------------------------------------------------------

    const totalProductos = valorizado.detalles.length;

    const coberturaErp =
      totalProductos === 0
        ? 0
        : Number(((productosComparados / totalProductos) * 100).toFixed(2));

    return {
      bodegaValorizado: {
        id: valorizado.bodegaValorizado.id,

        nombre: valorizado.bodegaValorizado.nombre,

        activo: valorizado.bodegaValorizado.activo,
      },

      bodegaErp: correlacion
        ? {
            correlacionId: correlacion.id,

            id: correlacion.bodegaErp.id,

            codigo: correlacion.bodegaErp.codigo,

            nombre: correlacion.bodegaErp.nombre,

            activo: correlacion.bodegaErp.activo,
          }
        : null,

      resumen: {
        totalProductos,

        productosComparados,

        productosSinErp,

        coberturaErp,

        cantidadValorizado,

        cantidadErp,

        valorValorizado,

        valorErp,

        diferencia,

        diferenciaAbsoluta,

        diferenciaPorcentaje,
      },
    };
  });

  // ==========================================================
  // 7. RESUMEN GENERAL
  // ==========================================================

  let valorValorizadoGeneral = 0;

  let valorErpGeneral = 0;

  let cantidadValorizadoGeneral = 0;

  let cantidadErpGeneral = 0;

  let productosComparadosGeneral = 0;

  let productosSinErpGeneral = 0;

  for (const bodega of bodegas) {
    valorValorizadoGeneral += bodega.resumen.valorValorizado;

    valorErpGeneral += bodega.resumen.valorErp;

    cantidadValorizadoGeneral += bodega.resumen.cantidadValorizado;

    cantidadErpGeneral += bodega.resumen.cantidadErp;

    productosComparadosGeneral += bodega.resumen.productosComparados;

    productosSinErpGeneral += bodega.resumen.productosSinErp;
  }

  valorValorizadoGeneral = Number(valorValorizadoGeneral.toFixed(4));

  valorErpGeneral = Number(valorErpGeneral.toFixed(4));

  cantidadValorizadoGeneral = Number(cantidadValorizadoGeneral.toFixed(4));

  cantidadErpGeneral = Number(cantidadErpGeneral.toFixed(4));

  const diferenciaGeneral = Number(
    (valorErpGeneral - valorValorizadoGeneral).toFixed(4),
  );

  const diferenciaAbsolutaGeneral = Number(
    Math.abs(diferenciaGeneral).toFixed(4),
  );

  const diferenciaPorcentajeGeneral =
    valorValorizadoGeneral === 0
      ? null
      : Number(((diferenciaGeneral / valorValorizadoGeneral) * 100).toFixed(4));

  // ==========================================================
  // 8. PRECISIÓN DEL INVENTARIO
  // ==========================================================
  //
  // Mide qué tan cerca está ERP del valorizado.
  //
  // 100% = igualdad exacta.
  //
  // ==========================================================

  const precisionInventario =
    valorValorizadoGeneral === 0
      ? valorErpGeneral === 0
        ? 100
        : 0
      : Number(
          Math.max(
            0,
            100 - (Math.abs(diferenciaGeneral) / valorValorizadoGeneral) * 100,
          ).toFixed(2),
        );

  // ==========================================================
  // 9. PREPARAR RANKING GLOBAL DE PRODUCTOS
  // ==========================================================

  const productosAnalisis = Array.from(mapaProductos.values()).map(
    (producto) => {
      const cantidadValorizado = Number(producto.cantidadValorizado.toFixed(4));

      const cantidadErp = Number(producto.cantidadErp.toFixed(4));

      const valorValorizado = Number(producto.valorValorizado.toFixed(4));

      const valorErp = Number(producto.valorErp.toFixed(4));

      const diferencia = Number((valorErp - valorValorizado).toFixed(4));

      const diferenciaAbsoluta = Number(Math.abs(diferencia).toFixed(4));

      const diferenciaPorcentaje =
        valorValorizado === 0
          ? null
          : Number(((diferencia / valorValorizado) * 100).toFixed(4));

      return {
        codigo: producto.codigo,

        nombre: producto.nombre,

        cantidadValorizado,

        cantidadErp,

        valorValorizado,

        valorErp,

        diferencia,

        diferenciaAbsoluta,

        diferenciaPorcentaje,

        numeroBodegas: producto.bodegas.size,

        productosComparados: producto.productosComparados,

        productosSinErp: producto.productosSinErp,
      };
    },
  );

  // ==========================================================
  // TOP PRODUCTOS POR VALORIZADO
  // ==========================================================

  const productosValorizado = [...productosAnalisis]
    .sort((a, b) => b.valorValorizado - a.valorValorizado)
    .map((producto, indice) => ({
      posicion: indice + 1,
      ...producto,
    }));

  // ==========================================================
  // TOP PRODUCTOS POR ERP
  // ==========================================================

  const productosErp = [...productosAnalisis]
    .sort((a, b) => b.valorErp - a.valorErp)
    .slice(0, 10)
    .map((producto, indice) => ({
      posicion: indice + 1,

      ...producto,
    }));

  // ==========================================================
  // TOP PRODUCTOS POR DIFERENCIA
  // ==========================================================

  const productosDiferencias = [...productosAnalisis]
    .sort((a, b) => b.diferenciaAbsoluta - a.diferenciaAbsoluta)
    .slice(0, 10)
    .map((producto, indice) => ({
      posicion: indice + 1,

      ...producto,
    }));

  // ==========================================================
  // CONTADORES DE CONTROL
  // ==========================================================

  const productosConDiferencia = productosAnalisis.filter(
    (producto) => producto.diferenciaAbsoluta > 0.0001,
  ).length;

  const productosCoincidentes = productosAnalisis.filter(
    (producto) => producto.diferenciaAbsoluta <= 0.0001,
  ).length;

  const bodegasConDiferencia = bodegas.filter(
    (bodega) => bodega.resumen.diferenciaAbsoluta > 0.0001,
  ).length;

  // ==========================================================
  // PRODUCTOS QUE MÁS EXPLICAN LA DESVIACIÓN
  // ==========================================================
  //
  // Se prepara desde ahora porque será utilizado por
  // el nuevo componente visual.
  //
  // Su porcentaje representa cuánto de la suma de
  // diferencias absolutas está concentrado en cada producto.
  //
  // ==========================================================

  const sumaDiferenciasAbsolutas = productosAnalisis.reduce(
    (total, producto) => total + producto.diferenciaAbsoluta,
    0,
  );

  const productosExplicanDiferencia = [...productosAnalisis]
    .filter((producto) => producto.diferenciaAbsoluta > 0.0001)
    .sort((a, b) => b.diferenciaAbsoluta - a.diferenciaAbsoluta)
    .slice(0, 7)
    .map((producto, indice) => ({
      posicion: indice + 1,

      codigo: producto.codigo,

      nombre: producto.nombre,

      diferencia: producto.diferencia,

      diferenciaAbsoluta: producto.diferenciaAbsoluta,

      diferenciaPorcentaje: producto.diferenciaPorcentaje,

      participacionDesviacion:
        sumaDiferenciasAbsolutas === 0
          ? 0
          : Number(
              (
                (producto.diferenciaAbsoluta / sumaDiferenciasAbsolutas) *
                100
              ).toFixed(2),
            ),
    }));

  // ==========================================================
  // RESTO DE PRODUCTOS QUE EXPLICAN LA DESVIACIÓN
  // ==========================================================

  const valorDiferenciasTop = productosExplicanDiferencia.reduce(
    (total, producto) => total + producto.diferenciaAbsoluta,
    0,
  );

  const participacionOtrosDesviacion =
    sumaDiferenciasAbsolutas === 0
      ? 0
      : Number(
          (
            (sumaDiferenciasAbsolutas - valorDiferenciasTop) /
            sumaDiferenciasAbsolutas
          ).toFixed(4) * 100,
        );

  // ==========================================================
  // 10. DEVOLVER RESULTADO
  // ==========================================================

  return {
    periodo: {
      anio: Number(anio),

      mes: Number(mes),
    },

    resumen: {
      totalBodegas: bodegas.length,

      valorValorizado: valorValorizadoGeneral,

      valorErp: valorErpGeneral,

      diferencia: diferenciaGeneral,

      diferenciaAbsoluta: diferenciaAbsolutaGeneral,

      diferenciaPorcentaje: diferenciaPorcentajeGeneral,

      precisionInventario,

      cantidadValorizado: cantidadValorizadoGeneral,

      cantidadErp: cantidadErpGeneral,

      productosComparados: productosComparadosGeneral,

      productosSinErp: productosSinErpGeneral,

      productosAnalizados: productosAnalisis.length,

      productosConDiferencia,

      productosCoincidentes,

      bodegasConDiferencia,

      coberturaErp:
        productosComparadosGeneral + productosSinErpGeneral === 0
          ? 0
          : Number(
              (
                (productosComparadosGeneral /
                  (productosComparadosGeneral + productosSinErpGeneral)) *
                100
              ).toFixed(2),
            ),
    },

    bodegas,

    productos: {
      valorizado: productosValorizado,

      erp: productosErp,

      diferencias: productosDiferencias,

      explicanDiferencia: productosExplicanDiferencia,

      participacionOtrosDesviacion,
    },
  };
}

// ============================================================
// EVOLUCIÓN HISTÓRICA ERP VS VALORIZADO
// ============================================================
//
// Consulta los períodos de varios años sin ejecutar los cálculos
// completos de comparación, rankings ni diferencias.
//
// Conserva las reglas de la comparación actual:
// - Solo movimientos ERP APROBADOS.
// - Se toma el último movimiento hasta el cierre de cada mes.
// - El valor ERP usa cantidadAcumulada * valorUnitario.
// - Se respeta la primera correlación activa por ID.
//
// ============================================================

export async function obtenerEvolucionHistorica({ anios, bodegaId }) {
  const aniosNumericos = [...new Set(anios.map(Number))].sort(
    (a, b) => a - b,
  );

  if (aniosNumericos.length === 0) {
    return [];
  }

  const whereValorizados = {
    anio: {
      in: aniosNumericos,
    },
  };

  if (bodegaId !== undefined && bodegaId !== null && bodegaId !== '') {
    whereValorizados.bodegaValorizadoId = BigInt(bodegaId);
  }

  // ==========================================================
  // 1. OBTENER VALORIZADOS Y SUS DETALLES
  // ==========================================================

  const valorizados = await prisma.valorizadoMensual.findMany({
    where: whereValorizados,

    orderBy: [
      { anio: 'asc' },
      { mes: 'asc' },
    ],

    select: {
      anio: true,
      mes: true,
      bodegaValorizadoId: true,

      bodegaValorizado: {
        select: {
          correlaciones: {
            where: {
              activo: true,
            },

            orderBy: {
              id: 'asc',
            },

            take: 1,

            select: {
              bodegaErp: {
                select: {
                  id: true,
                },
              },
            },
          },
        },
      },

      detalles: {
        select: {
          productoId: true,
          valorUnitario: true,
          valorTotal: true,
        },
      },
    },
  });

  if (valorizados.length === 0) {
    return [];
  }

  // ==========================================================
  // 2. IDENTIFICAR BODEGAS ERP Y PRODUCTOS NECESARIOS
  // ==========================================================

  const bodegaErpIds = new Map();
  const productoIds = new Map();

  for (const valorizado of valorizados) {
    const correlacion =
      valorizado.bodegaValorizado.correlaciones[0] ?? null;

    const bodegaErpId = correlacion?.bodegaErp?.id ?? null;

    if (bodegaErpId !== null) {
      bodegaErpIds.set(bodegaErpId.toString(), bodegaErpId);
    }

    for (const detalle of valorizado.detalles) {
      productoIds.set(detalle.productoId.toString(), detalle.productoId);
    }
  }

  // ==========================================================
  // 3. OBTENER MOVIMIENTOS ERP APROBADOS EN UNA SOLA CONSULTA
  // ==========================================================

  const ultimoAnio = aniosNumericos[aniosNumericos.length - 1];
  const limiteHistorico = new Date(Date.UTC(ultimoAnio + 1, 0, 1));

  let movimientosErp = [];

  if (bodegaErpIds.size > 0 && productoIds.size > 0) {
    movimientosErp = await prisma.movimientoERP.findMany({
      where: {
        bodegaErpId: {
          in: [...bodegaErpIds.values()],
        },

        productoId: {
          in: [...productoIds.values()],
        },

        estadoStock: {
          equals: 'APROBADO',
          mode: 'insensitive',
        },

        fechaMovimiento: {
          lt: limiteHistorico,
        },
      },

      // Orden cronológico ascendente para mantener en memoria
      // el último movimiento de cada combinación bodega/producto.
      // El ID ascendente conserva el desempate por ID descendente
      // que utiliza la consulta de comparación original.
      orderBy: [
        { fechaMovimiento: 'asc' },
        { id: 'asc' },
      ],

      select: {
        id: true,
        bodegaErpId: true,
        productoId: true,
        fechaMovimiento: true,
        cantidadAcumulada: true,
      },
    });
  }

  // ==========================================================
  // 4. AGRUPAR VALORIZADOS POR AÑO Y MES
  // ==========================================================

  const periodos = new Map();

  for (const valorizado of valorizados) {
    const clavePeriodo = `${valorizado.anio}-${valorizado.mes}`;

    if (!periodos.has(clavePeriodo)) {
      periodos.set(clavePeriodo, {
        anio: valorizado.anio,
        mes: valorizado.mes,
        valorizados: [],
      });
    }

    const correlacion =
      valorizado.bodegaValorizado.correlaciones[0] ?? null;

    periodos.get(clavePeriodo).valorizados.push({
      bodegaErpId: correlacion?.bodegaErp?.id ?? null,
      detalles: valorizado.detalles,
    });
  }

  // ==========================================================
  // 5. CALCULAR VALORES POR MES
  // ==========================================================

  const periodosOrdenados = [...periodos.values()].sort((a, b) => {
    if (a.anio !== b.anio) {
      return a.anio - b.anio;
    }

    return a.mes - b.mes;
  });

  const ultimoStockErp = new Map();
  const resultados = [];
  let indiceMovimiento = 0;

  for (const periodo of periodosOrdenados) {
    const finPeriodo = new Date(
      Date.UTC(Number(periodo.anio), Number(periodo.mes), 1),
    );

    // Incorporar todos los movimientos aprobados anteriores al
    // inicio del mes siguiente: equivale al cierre del período.
    while (
      indiceMovimiento < movimientosErp.length &&
      movimientosErp[indiceMovimiento].fechaMovimiento < finPeriodo
    ) {
      const movimiento = movimientosErp[indiceMovimiento];

      const clave =
        `${movimiento.bodegaErpId.toString()}|` +
        `${movimiento.productoId.toString()}`;

      ultimoStockErp.set(clave, movimiento);
      indiceMovimiento += 1;
    }

    let valorValorizado = 0;
    let valorErp = 0;

    for (const valorizado of periodo.valorizados) {
      for (const detalle of valorizado.detalles) {
        const valorUnitario = Number(detalle.valorUnitario.toString());
        const valorTotal = Number(detalle.valorTotal.toString());

        valorValorizado += valorTotal;

        if (valorizado.bodegaErpId === null) {
          continue;
        }

        const clave =
          `${valorizado.bodegaErpId.toString()}|` +
          `${detalle.productoId.toString()}`;

        const movimiento = ultimoStockErp.get(clave);

        if (!movimiento) {
          continue;
        }

        const cantidadErp = Number(
          movimiento.cantidadAcumulada.toString(),
        );

        valorErp += cantidadErp * valorUnitario;
      }
    }

    resultados.push({
      anio: Number(periodo.anio),
      mes: Number(periodo.mes),
      valorValorizado: Number(valorValorizado.toFixed(4)),
      valorErp: Number(valorErp.toFixed(4)),
    });
  }

  return resultados;
}

// ============================================================
// DASHBOARD GENERAL
// ============================================================
//
// GET /api/control-analisis/general
//
// Construye los datos base del dashboard general.
//
// ============================================================

export async function obtenerDashboardGeneral({ anio, mes }) {
  const anioNumero = Number(anio);

  const mesNumero = Number(mes);

  const { inicio, fin } = obtenerLimitesPeriodo(anioNumero, mesNumero);

  // ==========================================================
  // 1. COMPARACIÓN ERP VS VALORIZADO
  // ==========================================================

  const comparacion = await obtenerComparacionErpValorizado({
    anio: anioNumero,

    mes: mesNumero,
  });

  if (!comparacion) {
    return null;
  }

  // ==========================================================
  // 2. RANKING DE BODEGAS
  // ==========================================================

  const rankingBodegas = [...comparacion.bodegas]
    .sort((a, b) => b.resumen.valorValorizado - a.resumen.valorValorizado)
    .map((item, indice) => ({
      posicion: indice + 1,

      bodegaValorizado: item.bodegaValorizado,

      bodegaErp: item.bodegaErp,

      valorValorizado: item.resumen.valorValorizado,

      valorErp: item.resumen.valorErp,

      diferencia: item.resumen.diferencia,

      diferenciaAbsoluta: item.resumen.diferenciaAbsoluta,

      diferenciaPorcentaje: item.resumen.diferenciaPorcentaje,
    }));

  // ==========================================================
  // 3. TOP PRODUCTOS
  // ==========================================================

  const rankingProductos = comparacion.productos;

  // ==========================================================
  // 4. ACTIVIDAD ERP POR TIPO DE MOVIMIENTO
  // ==========================================================

  const correlaciones = await prisma.bodegaCorrelacion.findMany({
    where: {
      activo: true,

      bodegaValorizado: {
        activo: true,
      },

      bodegaErp: {
        activo: true,
      },
    },

    select: {
      bodegaErpId: true,
    },

    distinct: ["bodegaErpId"],
  });

  const bodegaErpIds = correlaciones.map((item) => item.bodegaErpId);

  let actividadErp = [];

  if (bodegaErpIds.length > 0) {
    const movimientosAgrupados = await prisma.movimientoERP.groupBy({
      by: ["documento"],

      where: {
        bodegaErpId: {
          in: bodegaErpIds,
        },

        fechaMovimiento: {
          gte: inicio,

          lt: fin,
        },
      },

      _count: {
        _all: true,
      },

      orderBy: {
        _count: {
          documento: "desc",
        },
      },
    });

    actividadErp = movimientosAgrupados.map((item) => ({
      documento: item.documento ?? "SIN DOCUMENTO",

      movimientos: item._count._all,
    }));
  }

  // ==========================================================
  // 5. PRODUCTOS COMPARADOS / COBERTURA
  // ==========================================================

  const totalProductosComparados = comparacion.resumen.productosComparados;

  const totalProductosSinErp = comparacion.resumen.productosSinErp;

  const totalProductosAnalizados =
    totalProductosComparados + totalProductosSinErp;

  const coberturaGeneral =
    totalProductosAnalizados === 0
      ? 0
      : Number(
          ((totalProductosComparados / totalProductosAnalizados) * 100).toFixed(
            2,
          ),
        );

  // ==========================================================
  // 6. RESPUESTA
  // ==========================================================

  return {
    periodo: comparacion.periodo,

    resumen: {
      ...comparacion.resumen,

      coberturaErp: coberturaGeneral,
    },

    bodegas: rankingBodegas,

    productos: rankingProductos,

    actividadErp,

    metadatos: {
      fuenteValorErp:
        "Última cantidad acumulada APROBADA ERP × valor unitario valorizado",

      estadoErpIncluido: "APROBADO",

      estadoErpExcluido: "En Tránsito",

      cantidadBodegasAnalizadas: comparacion.bodegas.length,

      totalProductosAnalizados,

      productosConDiferencia: comparacion.resumen.productosConDiferencia,

      bodegasConDiferencia: comparacion.resumen.bodegasConDiferencia,
    },
  };
}

// ============================================================
// PREPARAR IMPORTACIÓN ERP
// ============================================================
//
// POST /api/erp/importacion/preparar
//
// ============================================================

export async function prepararImportacionErp({ archivo }) {
  const formData = new FormData();

  formData.append("archivo", archivo);

  const respuesta = await fetch("/api/erp/importacion/preparar", {
    method: "POST",

    body: formData,
  });

  const datos = await respuesta.json();

  if (!respuesta.ok || !datos.ok) {
    throw new Error(datos.mensaje || "No fue posible preparar el archivo ERP.");
  }

  return datos;
}

// ============================================================
// IMPORTAR ERP
// ============================================================
//
// POST /api/erp/importacion/importar
//
// ============================================================

export async function importarErp({ archivo, reemplazar = false }) {
  const formData = new FormData();

  formData.append("archivo", archivo);

  formData.append("reemplazar", String(reemplazar));

  const respuesta = await fetch("/api/erp/importacion/importar", {
    method: "POST",

    body: formData,
  });

  const datos = await respuesta.json();

  // ==========================================================
  // IMPORTACIÓN EXISTENTE
  // ==========================================================

  if (
    respuesta.status === 409 &&
    datos.codigo === "IMPORTACION_ERP_EXISTENTE"
  ) {
    const error = new Error(
      datos.mensaje || "Ya existe una importación ERP para este período.",
    );

    error.codigo = datos.codigo;

    error.detalle = datos.datos;

    throw error;
  }

  // ==========================================================
  // OTROS ERRORES
  // ==========================================================

  if (!respuesta.ok || !datos.ok) {
    throw new Error(datos.mensaje || "No fue posible importar el archivo ERP.");
  }

  return datos;
}
