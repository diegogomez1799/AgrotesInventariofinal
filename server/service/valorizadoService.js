// ============================================================
// valorizadoService.js
// ============================================================
//
// SERVICIO DE CONSULTA DEL VALORIZADO
//
// ARQUITECTURA NUEVA:
// PostgreSQL + Prisma
//
// RESPONSABILIDADES:
//
// - Consultar bodegas valorizado.
// - Consultar períodos disponibles.
// - Consultar resumen general.
// - Consultar resumen de una bodega.
// - Buscar/listar productos.
// - Consultar un producto en todas las bodegas.
// - Obtener rankings de productos.
//
// NO utiliza:
// - pool
// - MariaDB
// - valorizadoDbService.js
// - servicios legacy
//
// ============================================================

import prisma from "../config/prisma.js";

// ============================================================
// OBTENER BODEGAS VALORIZADO
// ============================================================

export async function obtenerBodegasValorizado() {
  const bodegas = await prisma.bodegaValorizado.findMany({
    where: {
      activo: true,
    },

    orderBy: {
      nombre: "asc",
    },

    include: {
      correlaciones: {
        where: {
          activo: true,
        },

        orderBy: {
          id: "asc",
        },

        take: 1,

        include: {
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
  });

  return bodegas.map((bodega) => {
    const correlacion = bodega.correlaciones[0] ?? null;

    return {
      id: bodega.id,
      nombre: bodega.nombre,
      activo: bodega.activo,

      bodegaErp: correlacion
        ? {
            id: correlacion.bodegaErp.id,
            codigo: correlacion.bodegaErp.codigo,
            nombre: correlacion.bodegaErp.nombre,
            activo: correlacion.bodegaErp.activo,
          }
        : null,
    };
  });
}

// ============================================================
// OBTENER PERÍODOS DISPONIBLES
// ============================================================

export async function obtenerPeriodosValorizado() {
  const periodos = await prisma.valorizadoMensual.findMany({
    select: {
      anio: true,
      mes: true,
    },

    distinct: ["anio", "mes"],

    orderBy: [
      {
        anio: "desc",
      },
      {
        mes: "desc",
      },
    ],
  });

  return periodos;
}

// ============================================================
// OBTENER RESUMEN GENERAL
// ============================================================

// ============================================================
// OBTENER RESUMEN GENERAL
// ============================================================

export async function obtenerResumenGeneralValorizado({ anio, mes }) {
  const valorizados = await prisma.valorizadoMensual.findMany({
    where: {
      anio: Number(anio),
      mes: Number(mes),
    },

    select: {
      id: true,

      bodegaValorizadoId: true,

      bodegaValorizado: {
        select: {
          id: true,
          nombre: true,
          activo: true,
        },
      },

      detalles: {
        select: {
          valorTotal: true,
        },
      },
    },

    orderBy: {
      bodegaValorizado: {
        nombre: "asc",
      },
    },
  });

  let valorTotalGeneral = 0;
  let totalRegistros = 0;

  const bodegas = valorizados.map((valorizado) => {
    let valorTotal = 0;

    for (const detalle of valorizado.detalles) {
      valorTotal += Number(detalle.valorTotal.toString());
    }

    totalRegistros += valorizado.detalles.length;

    // IMPORTANTE:
    // Acumular el valor de cada bodega
    // en el total general.
    valorTotalGeneral += valorTotal;

    return {
      bodegaId: valorizado.bodegaValorizado.id,
      bodega: valorizado.bodegaValorizado.nombre,
      activo: valorizado.bodegaValorizado.activo,
      totalProductos: valorizado.detalles.length,
      valorTotal: Number(valorTotal.toFixed(4)),
    };
  });

  return {
    totalBodegas: bodegas.length,
    totalProductos: totalRegistros,
    valorTotal: Number(valorTotalGeneral.toFixed(4)),
    bodegas,
  };
}

// ============================================================
// OBTENER RESUMEN DE UNA BODEGA
// ============================================================

export async function obtenerResumenBodegaValorizado({ bodegaId, anio, mes }) {
  const valorizado = await prisma.valorizadoMensual.findUnique({
    where: {
      bodegaValorizadoId_anio_mes: {
        bodegaValorizadoId: BigInt(bodegaId),
        anio: Number(anio),
        mes: Number(mes),
      },
    },

    select: {
      id: true,
      bodegaValorizadoId: true,
      anio: true,
      mes: true,
      nombreArchivo: true,
      estado: true,
      fechaImportacion: true,
      fechaActualizacion: true,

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
        orderBy: [
          {
            codigoProducto: "asc",
          },
          {
            id: "asc",
          },
        ],

        select: {
          id: true,
          productoId: true,
          codigoProducto: true,
          nombreProducto: true,
          unidadMedida: true,
          cantidad: true,
          valorUnitario: true,
          valorTotal: true,
          filaExcel: true,

          producto: {
            select: {
              id: true,
              codigo: true,
              nombre: true,
              unidadMedida: true,
              activo: true,
            },
          },
        },
      },
    },
  });

  if (!valorizado) {
    return null;
  }

  let valorTotal = 0;

  const productos = valorizado.detalles.map((detalle) => {
    const valorTotalDetalle = Number(detalle.valorTotal.toString());

    valorTotal += valorTotalDetalle;

    return {
      id: detalle.id,
      productoId: detalle.productoId,
      codigoProducto: detalle.codigoProducto,
      nombreProducto: detalle.nombreProducto,
      unidadMedida: detalle.unidadMedida,

      cantidad: Number(detalle.cantidad.toString()),

      valorUnitario: Number(detalle.valorUnitario.toString()),

      valorTotal: Number(valorTotalDetalle.toFixed(4)),

      filaExcel: detalle.filaExcel,

      producto: detalle.producto,
    };
  });

  const correlacion = valorizado.bodegaValorizado.correlaciones[0] ?? null;

  return {
    id: valorizado.id,

    bodega: {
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

    periodo: {
      anio: valorizado.anio,
      mes: valorizado.mes,
    },

    nombreArchivo: valorizado.nombreArchivo,
    estado: valorizado.estado,

    fechaImportacion: valorizado.fechaImportacion,
    fechaActualizacion: valorizado.fechaActualizacion,

    resumen: {
      totalProductos: productos.length,
      valorTotal: Number(valorTotal.toFixed(4)),
    },

    productos,
  };
}

// ============================================================
// LISTAR / BUSCAR PRODUCTOS VALORIZADOS
// ============================================================

export async function obtenerProductosValorizado({
  bodegaId,
  anio,
  mes,
  buscar,
  pagina,
  limite,
}) {
  const paginaNormalizada = Number(pagina);
  const limiteNormalizado = Number(limite);

  const skip = (paginaNormalizada - 1) * limiteNormalizado;

  const textoBusqueda = String(buscar ?? "").trim();

  const valorizado = await prisma.valorizadoMensual.findUnique({
    where: {
      bodegaValorizadoId_anio_mes: {
        bodegaValorizadoId: BigInt(bodegaId),
        anio: Number(anio),
        mes: Number(mes),
      },
    },

    select: {
      id: true,

      bodegaValorizado: {
        select: {
          id: true,
          nombre: true,
          activo: true,
        },
      },
    },
  });

  if (!valorizado) {
    return null;
  }

  const where = {
    valorizadoId: valorizado.id,
  };

  if (textoBusqueda) {
    where.OR = [
      {
        codigoProducto: {
          contains: textoBusqueda,
          mode: "insensitive",
        },
      },
      {
        nombreProducto: {
          contains: textoBusqueda,
          mode: "insensitive",
        },
      },
    ];
  }

  const [total, detalles] = await prisma.$transaction([
    prisma.valorizadoDetalle.count({
      where,
    }),

    prisma.valorizadoDetalle.findMany({
      where,

      orderBy: [
        {
          codigoProducto: "asc",
        },
        {
          id: "asc",
        },
      ],

      skip,

      take: limiteNormalizado,

      select: {
        id: true,
        productoId: true,
        codigoProducto: true,
        nombreProducto: true,
        unidadMedida: true,
        cantidad: true,
        valorUnitario: true,
        valorTotal: true,

        producto: {
          select: {
            id: true,
            codigo: true,
            nombre: true,
            unidadMedida: true,
            activo: true,
          },
        },
      },
    }),
  ]);

  const productos = detalles.map((detalle) => ({
    id: detalle.id,
    productoId: detalle.productoId,
    codigoProducto: detalle.codigoProducto,
    nombreProducto: detalle.nombreProducto,
    unidadMedida: detalle.unidadMedida,

    cantidad: Number(detalle.cantidad.toString()),

    valorUnitario: Number(detalle.valorUnitario.toString()),

    valorTotal: Number(Number(detalle.valorTotal.toString()).toFixed(4)),

    producto: detalle.producto,
  }));

  return {
    bodega: {
      id: valorizado.bodegaValorizado.id,
      nombre: valorizado.bodegaValorizado.nombre,
      activo: valorizado.bodegaValorizado.activo,
    },

    periodo: {
      anio: Number(anio),
      mes: Number(mes),
    },

    busqueda: textoBusqueda || null,

    paginacion: {
      pagina: paginaNormalizada,
      limite: limiteNormalizado,
      total,
      totalPaginas: total === 0 ? 0 : Math.ceil(total / limiteNormalizado),
    },

    productos,
  };
}

// ============================================================
// OBTENER UN PRODUCTO EN TODAS LAS BODEGAS
// ============================================================

export async function obtenerProductoValorizadoPorCodigo({
  codigoProducto,
  anio,
  mes,
}) {
  const codigo = String(codigoProducto ?? "").trim();

  const valorizados = await prisma.valorizadoMensual.findMany({
    where: {
      anio: Number(anio),
      mes: Number(mes),
    },

    orderBy: {
      bodegaValorizado: {
        nombre: "asc",
      },
    },

    select: {
      id: true,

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
        where: {
          codigoProducto: codigo,
        },

        select: {
          id: true,
          productoId: true,
          codigoProducto: true,
          nombreProducto: true,
          unidadMedida: true,
          cantidad: true,
          valorUnitario: true,
          valorTotal: true,
        },

        take: 1,
      },
    },
  });

  const filas = [];

  let cantidadTotal = 0;
  let valorTotalGeneral = 0;

  let producto = null;

  for (const valorizado of valorizados) {
    const detalle = valorizado.detalles[0];

    if (!detalle) {
      continue;
    }

    const cantidad = Number(detalle.cantidad.toString());

    const valorUnitario = Number(detalle.valorUnitario.toString());

    const valorTotal = Number(detalle.valorTotal.toString());

    if (!producto) {
      producto = {
        productoId: detalle.productoId,
        codigoProducto: detalle.codigoProducto,
        nombreProducto: detalle.nombreProducto,
        unidadMedida: detalle.unidadMedida,
      };
    }

    const correlacion = valorizado.bodegaValorizado.correlaciones[0] ?? null;

    filas.push({
      bodega: {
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

      cantidad,

      valorUnitario,

      valorTotal: Number(valorTotal.toFixed(4)),
    });

    cantidadTotal += cantidad;
    valorTotalGeneral += valorTotal;
  }

  if (!producto) {
    return null;
  }

  return {
    periodo: {
      anio: Number(anio),
      mes: Number(mes),
    },

    producto,

    resumen: {
      totalBodegas: filas.length,

      cantidadTotal,

      valorTotal: Number(valorTotalGeneral.toFixed(4)),
    },

    bodegas: filas,
  };
}

// ============================================================
// RANKING DE PRODUCTOS VALORIZADOS
// ============================================================
//
// Tipos:
//
// ordenar=valor
//     → mayor valor total primero
//
// ordenar=cantidad
//     → mayor cantidad primero
//
// ordenar=valorUnitario
//     → mayor valor unitario primero
//
// ============================================================

export async function obtenerRankingProductosValorizado({
  bodegaId,
  anio,
  mes,
  ordenar,
  limite,
}) {
  const valorizado = await prisma.valorizadoMensual.findUnique({
    where: {
      bodegaValorizadoId_anio_mes: {
        bodegaValorizadoId: BigInt(bodegaId),
        anio: Number(anio),
        mes: Number(mes),
      },
    },

    select: {
      id: true,

      bodegaValorizado: {
        select: {
          id: true,
          nombre: true,
          activo: true,
        },
      },
    },
  });

  if (!valorizado) {
    return null;
  }

  let orderBy;

  if (ordenar === "cantidad") {
    orderBy = [
      {
        cantidad: "desc",
      },
      {
        codigoProducto: "asc",
      },
      {
        id: "asc",
      },
    ];
  } else if (ordenar === "valorUnitario") {
    orderBy = [
      {
        valorUnitario: "desc",
      },
      {
        codigoProducto: "asc",
      },
      {
        id: "asc",
      },
    ];
  } else {
    orderBy = [
      {
        valorTotal: "desc",
      },
      {
        codigoProducto: "asc",
      },
      {
        id: "asc",
      },
    ];
  }

  const detalles = await prisma.valorizadoDetalle.findMany({
    where: {
      valorizadoId: valorizado.id,
    },

    orderBy,

    take: Number(limite),

    select: {
      id: true,
      productoId: true,
      codigoProducto: true,
      nombreProducto: true,
      unidadMedida: true,
      cantidad: true,
      valorUnitario: true,
      valorTotal: true,

      producto: {
        select: {
          id: true,
          codigo: true,
          nombre: true,
          unidadMedida: true,
          activo: true,
        },
      },
    },
  });

  const productos = detalles.map((detalle, index) => ({
    posicion: index + 1,

    id: detalle.id,

    productoId: detalle.productoId,

    codigoProducto: detalle.codigoProducto,

    nombreProducto: detalle.nombreProducto,

    unidadMedida: detalle.unidadMedida,

    cantidad: Number(detalle.cantidad.toString()),

    valorUnitario: Number(detalle.valorUnitario.toString()),

    valorTotal: Number(detalle.valorTotal.toString()),

    producto: detalle.producto,
  }));

  return {
    bodega: {
      id: valorizado.bodegaValorizado.id,
      nombre: valorizado.bodegaValorizado.nombre,
      activo: valorizado.bodegaValorizado.activo,
    },

    periodo: {
      anio: Number(anio),
      mes: Number(mes),
    },

    criterio: ordenar,

    limite: Number(limite),

    totalResultados: productos.length,

    productos,
  };
}
