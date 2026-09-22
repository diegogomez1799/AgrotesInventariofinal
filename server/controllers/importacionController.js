import {
  obtenerImportacionesERP,
  obtenerImportacionERP,
} from "../service/importacionService.js";

function convertirBigInt(objeto) {
  return JSON.parse(
    JSON.stringify(objeto, (_, valor) =>
      typeof valor === "bigint" ? valor.toString() : valor,
    ),
  );
}

export async function listarImportacionesERP(req, res, next) {
  try {
    const importaciones = await obtenerImportacionesERP();

    res.json({
      ok: true,
      datos: convertirBigInt(importaciones),
    });
  } catch (error) {
    next(error);
  }
}

export async function consultarImportacionERP(req, res, next) {
  try {
    const { id } = req.params;

    if (!id) {
      return res.status(400).json({
        ok: false,
        mensaje: "El ID de la importación es obligatorio",
      });
    }

    const importacion = await obtenerImportacionERP(id);

    if (!importacion) {
      return res.status(404).json({
        ok: false,
        mensaje: "Importación ERP no encontrada",
      });
    }

    res.json({
      ok: true,
      datos: convertirBigInt(importacion),
    });
  } catch (error) {
    next(error);
  }
}
