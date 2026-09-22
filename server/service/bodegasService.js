import prisma from "../config/prisma.js";

/**
 * Obtener todas las bodegas ERP activas.
 */
export async function obtenerBodegasErp() {
  return await prisma.bodegasErp.findMany({
    where: {
      activo: true,
    },
    orderBy: {
      nombre: "asc",
    },
  });
}

/**
 * Obtener todas las bodegas valorizado activas.
 */
export async function obtenerBodegasValorizado() {
  return await prisma.bodegasValorizado.findMany({
    where: {
      activo: true,
    },
    orderBy: {
      nombre: "asc",
    },
  });
}

/**
 * Obtener las correlaciones entre bodegas ERP
 * y bodegas de valorizado.
 */
export async function obtenerCorrelaciones() {
  return await prisma.bodegasCorrelacion.findMany({
    where: {
      activo: true,
    },
    include: {
      bodegaErp: true,
      bodegaValorizado: true,
    },
    orderBy: {
      nombreMostrar: "asc",
    },
  });
}

/**
 * Obtener una correlación por ID.
 */
export async function obtenerCorrelacionPorId(id) {
  return await prisma.bodegasCorrelacion.findUnique({
    where: {
      id: BigInt(id),
    },
    include: {
      bodegaErp: true,
      bodegaValorizado: true,
    },
  });
}

/**
 * Buscar una bodega ERP por nombre.
 */
export async function obtenerBodegaErpPorNombre(nombre) {
  return await prisma.bodegasErp.findUnique({
    where: {
      nombre,
    },
  });
}

/**
 * Buscar una bodega valorizado por nombre.
 */
export async function obtenerBodegaValorizadoPorNombre(nombre) {
  return await prisma.bodegasValorizado.findUnique({
    where: {
      nombre,
    },
  });
}

/**
 * Buscar una correlación utilizando la bodega ERP.
 */
export async function obtenerCorrelacionPorBodegaErp(bodegaErpId) {
  return await prisma.bodegasCorrelacion.findFirst({
    where: {
      bodegaErpId: BigInt(bodegaErpId),
      activo: true,
    },
    include: {
      bodegaErp: true,
      bodegaValorizado: true,
    },
  });
}

/**
 * Buscar una correlación utilizando la bodega valorizado.
 */
export async function obtenerCorrelacionPorBodegaValorizado(
  bodegaValorizadoId,
) {
  return await prisma.bodegasCorrelacion.findFirst({
    where: {
      bodegaValorizadoId: BigInt(bodegaValorizadoId),
      activo: true,
    },
    include: {
      bodegaErp: true,
      bodegaValorizado: true,
    },
  });
}

/**
 * Crear una bodega ERP.
 */
export async function crearBodegaErp({ codigo, nombre }) {
  return await prisma.bodegasErp.create({
    data: {
      codigo: codigo ?? null,
      nombre,
      activo: true,
    },
  });
}

/**
 * Crear una bodega valorizado.
 */
export async function crearBodegaValorizado({ nombre }) {
  return await prisma.bodegasValorizado.create({
    data: {
      nombre,
      activo: true,
    },
  });
}

/**
 * Crear una correlación entre ERP y valorizado.
 */
export async function crearCorrelacion({
  bodegaErpId,
  bodegaValorizadoId,
  nombreMostrar,
}) {
  return await prisma.bodegasCorrelacion.create({
    data: {
      bodegaErpId: BigInt(bodegaErpId),
      bodegaValorizadoId: BigInt(bodegaValorizadoId),
      nombreMostrar,
      activo: true,
    },
    include: {
      bodegaErp: true,
      bodegaValorizado: true,
    },
  });
}

/**
 * Actualizar el nombre mostrado de una correlación.
 */
export async function actualizarNombreCorrelacion(
  correlacionId,
  nombreMostrar,
) {
  return await prisma.bodegasCorrelacion.update({
    where: {
      id: BigInt(correlacionId),
    },
    data: {
      nombreMostrar,
      fechaActualizacion: new Date(),
    },
    include: {
      bodegaErp: true,
      bodegaValorizado: true,
    },
  });
}

/**
 * Activar o desactivar una correlación.
 */
export async function cambiarEstadoCorrelacion(correlacionId, activo) {
  return await prisma.bodegasCorrelacion.update({
    where: {
      id: BigInt(correlacionId),
    },
    data: {
      activo: Boolean(activo),
      fechaActualizacion: new Date(),
    },
    include: {
      bodegaErp: true,
      bodegaValorizado: true,
    },
  });
}

/**
 * Convertir BigInt a número/string para poder
 * enviar las respuestas mediante JSON.
 */
export function serializarBodega(bodega) {
  if (!bodega) {
    return bodega;
  }

  return JSON.parse(
    JSON.stringify(bodega, (_, value) =>
      typeof value === "bigint" ? Number(value) : value,
    ),
  );
}
