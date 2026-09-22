import prisma from "../config/prisma.js";

// ============================================================
// BODEGAS ERP
// ============================================================

export async function obtenerBodegasERP() {
  return await prisma.bodegaERP.findMany({
    where: {
      activo: true,
    },
    orderBy: {
      nombre: "asc",
    },
  });
}

export async function obtenerBodegaERP(id) {
  return await prisma.bodegaERP.findUnique({
    where: {
      id: BigInt(id),
    },
  });
}

// ============================================================
// PRODUCTOS
// ============================================================

export async function obtenerProductos() {
  return await prisma.producto.findMany({
    where: {
      activo: true,
    },
    orderBy: {
      nombre: "asc",
    },
  });
}

export async function obtenerProducto(id) {
  return await prisma.producto.findUnique({
    where: {
      id: BigInt(id),
    },
  });
}

// ============================================================
// MOVIMIENTOS ERP
// ============================================================

export async function obtenerMovimientosERP({
  bodegaId,
  productoId,
  fechaInicio,
  fechaFin,
} = {}) {
  const where = {};

  if (bodegaId !== undefined && bodegaId !== null && bodegaId !== "") {
    where.bodegaErpId = BigInt(bodegaId);
  }

  if (productoId !== undefined && productoId !== null && productoId !== "") {
    where.productoId = BigInt(productoId);
  }

  if (fechaInicio || fechaFin) {
    where.fechaMovimiento = {};

    if (fechaInicio) {
      where.fechaMovimiento.gte = new Date(fechaInicio);
    }

    if (fechaFin) {
      where.fechaMovimiento.lte = new Date(fechaFin);
    }
  }

  return await prisma.movimientoERP.findMany({
    where,
    orderBy: [
      {
        fechaMovimiento: "asc",
      },
      {
        id: "asc",
      },
    ],
  });
}

// ============================================================
// RESUMEN DE MOVIMIENTOS ERP
// ============================================================

export async function obtenerResumenMovimientosERP({
  bodegaId,
  productoId,
  anio,
  mes,
}) {
  const where = {
    bodegaErpId: BigInt(bodegaId),
    fechaMovimiento: {
      gte: new Date(Date.UTC(anio, mes - 1, 1)),
      lt: new Date(Date.UTC(anio, mes, 1)),
    },
  };

  if (productoId !== undefined && productoId !== null && productoId !== "") {
    where.productoId = BigInt(productoId);
  }

  return await prisma.movimientoERP.findMany({
    where,
    orderBy: [
      {
        productoId: "asc",
      },
      {
        fechaMovimiento: "asc",
      },
      {
        id: "asc",
      },
    ],
    include: {
      producto: {
        select: {
          id: true,
          codigo: true,
          nombre: true,
          unidadMedida: true,
        },
      },
      bodega: {
        select: {
          id: true,
          codigo: true,
          nombre: true,
        },
      },
    },
  });
}
