// ============================================================
// valorizadoCorrelacionController.js
// ============================================================
//
// CONTROLLER:
// Recibe la solicitud HTTP para correlacionar las bodegas
// del valorizado y llama al service.
//
// NO contiene la lógica de correlación.
// Esa lógica está en:
// valorizadoCorrelacionService.js
// ============================================================

import { correlacionarBodegasValorizado } from "../service/valorizadoCorrelacionService.js";

// ============================================================
// POST /api/valorizado/correlacionar-bodegas
// ============================================================

export async function correlacionarBodegas(req, res) {
  try {
    console.log("");
    console.log("=================================");
    console.log(" SOLICITUD CORRELACIÓN BODEGAS");
    console.log("=================================");

    // ========================================================
    // RECIBIR DATOS
    // ========================================================

    const { corteId, organizacionId } = req.body ?? {};

    console.log("Corte:", corteId ?? null);
    console.log("Organización:", organizacionId ?? null);

    // ========================================================
    // NORMALIZAR
    // ========================================================

    const corteIdNormalizado =
      corteId === undefined || corteId === null || corteId === ""
        ? null
        : Number(corteId);

    const organizacionIdNormalizado =
      organizacionId === undefined ||
      organizacionId === null ||
      organizacionId === ""
        ? null
        : Number(organizacionId);

    // ========================================================
    // VALIDAR IDs
    // ========================================================

    if (
      corteIdNormalizado !== null &&
      (!Number.isInteger(corteIdNormalizado) || corteIdNormalizado <= 0)
    ) {
      return res.status(400).json({
        ok: false,
        mensaje: "corteId debe ser un número entero válido.",
      });
    }

    if (
      organizacionIdNormalizado !== null &&
      (!Number.isInteger(organizacionIdNormalizado) ||
        organizacionIdNormalizado <= 0)
    ) {
      return res.status(400).json({
        ok: false,
        mensaje: "organizacionId debe ser un número entero válido.",
      });
    }

    // ========================================================
    // EJECUTAR CORRELACIÓN
    // ========================================================

    const resultado = await correlacionarBodegasValorizado({
      corteId: corteIdNormalizado,
      organizacionId: organizacionIdNormalizado,
    });

    // ========================================================
    // RESPUESTA
    // ========================================================

    return res.status(200).json(resultado);
  } catch (error) {
    console.error("");
    console.error("=================================");
    console.error(" ERROR EN CONTROLLER CORRELACIÓN");
    console.error("=================================");
    console.error(error);

    return res.status(500).json({
      ok: false,
      mensaje: "Error correlacionando las bodegas del valorizado.",
      error: error.message,
    });
  }
}
