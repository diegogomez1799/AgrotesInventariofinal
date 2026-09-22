// ============================================================
// comparacionBodegasController.js
// ============================================================

import {
  obtenerBodegasCorrelacionadas,
  obtenerCorrelacionPorValorizado,
  obtenerCorrelacionPorERP,
} from "../service/comparacionBodegasService.js";

// ============================================================
// LISTAR CORRELACIONES
// ============================================================

export async function obtenerCorrelaciones(req, res) {
  try {
    const organizacionId =
      req.query.organizacionId !== undefined
        ? Number(req.query.organizacionId)
        : null;

    const resultado = await obtenerBodegasCorrelacionadas({
      organizacionId,
    });

    return res.json(resultado);
  } catch (error) {
    console.error("ERROR OBTENIENDO CORRELACIONES:", error);

    return res.status(500).json({
      ok: false,
      mensaje: "Error obteniendo las correlaciones.",
      error: error.message,
    });
  }
}

// ============================================================
// CORRELACIÓN POR VALORIZADO
// ============================================================

export async function obtenerCorrelacionValorizado(req, res) {
  try {
    const { valorizadoId } = req.params;

    const resultado = await obtenerCorrelacionPorValorizado(valorizadoId);

    if (!resultado) {
      return res.status(404).json({
        ok: false,
        mensaje: "No existe una correlación para esta bodega valorizado.",
      });
    }

    return res.json({
      ok: true,
      correlacion: resultado,
    });
  } catch (error) {
    console.error("ERROR OBTENIENDO CORRELACIÓN VALORIZADO:", error);

    return res.status(500).json({
      ok: false,
      mensaje: "Error obteniendo la correlación.",
      error: error.message,
    });
  }
}

// ============================================================
// CORRELACIÓN POR ERP
// ============================================================

export async function obtenerCorrelacionERP(req, res) {
  try {
    const { erpId } = req.params;

    const resultado = await obtenerCorrelacionPorERP(erpId);

    if (!resultado) {
      return res.status(404).json({
        ok: false,
        mensaje: "No existe una correlación para esta bodega ERP.",
      });
    }

    return res.json({
      ok: true,
      correlacion: resultado,
    });
  } catch (error) {
    console.error("ERROR OBTENIENDO CORRELACIÓN ERP:", error);

    return res.status(500).json({
      ok: false,
      mensaje: "Error obteniendo la correlación.",
      error: error.message,
    });
  }
}
