import db from "../../../database/db";

/**
 * Obtiene todos los productos guardados
 * para una sesión de inventario.
 */
export async function obtenerInventarioTemporal(
  sesionId,
) {
  return await db.inventarioTemporal
    .where("sesionId")
    .equals(sesionId)
    .toArray();
}

/**
 * Obtiene un producto específico
 * dentro de una sesión.
 */
export async function obtenerProductoTemporal(
  sesionId,
  productoId,
) {
  return await db.inventarioTemporal
    .where({
      sesionId,
      productoId,
    })
    .first();
}

/**
 * Guarda o actualiza un producto
 * dentro de una sesión.
 */
export async function guardarProductoTemporal({
  sesionId,
  productoId,
  cantidad,
  observacion,
  obsoletos,
}) {

  const existente =
    await obtenerProductoTemporal(
      sesionId,
      productoId,
    );

  if (existente) {

    await db.inventarioTemporal.update(
      existente.id,
      {
        cantidad,
        observacion,
        obsoletos,
        updatedAt: new Date(),
      },
    );

    return existente.id;
  }

  return await db.inventarioTemporal.add({
    sesionId,
    productoId,
    cantidad,
    observacion,
    obsoletos,
    createdAt: new Date(),
    updatedAt: new Date(),
  });
}

/**
 * Elimina todos los datos
 * pertenecientes a una sesión.
 */
export async function eliminarInventarioTemporal(
  sesionId,
) {

  const registros =
    await db.inventarioTemporal
      .where("sesionId")
      .equals(sesionId)
      .toArray();

  for (const registro of registros) {

    await db.inventarioTemporal.delete(
      registro.id,
    );

  }
}