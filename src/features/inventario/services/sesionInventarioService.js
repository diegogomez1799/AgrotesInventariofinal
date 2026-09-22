import db from "../../../database/db";

export async function obtenerSesionActiva(almacen) {

  console.log("BUSCANDO ALMACEN:", almacen);
  console.log("TIPO:", typeof almacen);
  return await db.sesionesInventario
    .where("almacen")
    .equals(almacen)
    .and((sesion) => sesion.activa === true)
    .first();
}

export async function crearSesion(
  almacen,
  horaInicio,
) {
  return await db.sesionesInventario.add({
    almacen,
    horaInicio,
    activa: true,

    createdAt: new Date(),
    updatedAt: new Date(),
  });
}

export async function eliminarSesion(
  almacen,
) {
  const sesiones =
    await db.sesionesInventario
      .where("almacen")
      .equals(almacen)
      .toArray();

  for (const sesion of sesiones) {
    await db.sesionesInventario.delete(
      sesion.id,
    );
  }
}

export async function actualizarHoraFinal(
  almacen,
  horaFinal,
) {
  const sesion =
    await obtenerSesionActiva(
      almacen,
    );

  if (!sesion) return;

  await db.sesionesInventario.update(
    sesion.id,
    {
      horaFinal,
      activa: false,
      updatedAt: new Date(),
    },
  );
}

export async function obtenerSesionActivaPorId(
  almacen,
) {
  const sesion =
    await obtenerSesionActiva(
      almacen,
    );

  if (!sesion) return null;

  return sesion.id;
}