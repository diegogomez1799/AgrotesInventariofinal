import { verificarPeriodoERP } from "../service/erpImportacionService.js";

// ============================================================
// VERIFICAR PERÍODO ERP
// ============================================================
//
// SOLO CONSULTA.
//
// NO MODIFICA POSTGRESQL.
//
// ============================================================

export async function verificarPeriodoERPController(req, res, next) {
  try {
    const { organizacion, anio, mes } = req.query;

    if (!organizacion) {
      return res.status(400).json({
        ok: false,
        mensaje: "La organización es obligatoria.",
      });
    }

    const anioNumero = Number(anio);

    const mesNumero = Number(mes);

    if (!Number.isInteger(anioNumero) || !Number.isInteger(mesNumero)) {
      return res.status(400).json({
        ok: false,
        mensaje: "El año y el mes deben ser valores numéricos válidos.",
      });
    }

    if (mesNumero < 1 || mesNumero > 12) {
      return res.status(400).json({
        ok: false,
        mensaje: "El mes debe estar entre 1 y 12.",
      });
    }

    const importacion = await verificarPeriodoERP({
      organizacion: organizacion.trim(),

      anio: anioNumero,

      mes: mesNumero,
    });

    // --------------------------------------------------------
    // NO EXISTE
    // --------------------------------------------------------

    if (!importacion) {
      return res.json({
        ok: true,

        existe: false,

        mensaje: "No existe una importación ERP para este período.",

        datos: null,
      });
    }

    // --------------------------------------------------------
    // EXISTE
    // --------------------------------------------------------

    return res.json({
      ok: true,

      existe: true,

      mensaje: "Ya existe una importación ERP para este período.",

      datos: {
        id: importacion.id.toString(),

        nombreArchivo: importacion.nombreArchivo,

        organizacion: importacion.organizacion,

        anio: importacion.anio,

        mes: importacion.mes,

        totalFilas: importacion.totalFilas,

        estado: importacion.estado,

        fechaImportacion: importacion.fechaImportacion,
      },
    });
  } catch (error) {
    next(error);
  }
}
