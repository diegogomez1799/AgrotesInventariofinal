// ============================================================
// comparacionController.js
// ============================================================

import {
  obtenerBodegasParaComparacion,
  obtenerBodegaParaComparacion,
  obtenerDatosComparacionBodega,
} from "../service/comparacionService.js";

// ============================================================
// LISTAR BODEGAS PARA EL FRONTEND
// ============================================================
//
// GET /api/comparacion/bodegas
//
// Opcional:
//
// GET /api/comparacion/bodegas?organizacionId=4
//
// ============================================================

export async function obtenerBodegasComparacion(req, res) {
  try {
    const organizacionId =
      req.query.organizacionId !== undefined
        ? Number(req.query.organizacionId)
        : null;

    const resultado = await obtenerBodegasParaComparacion({
      organizacionId,
    });

    return res.json(resultado);
  } catch (error) {
    console.error("ERROR OBTENIENDO BODEGAS DE COMPARACIÓN:", error);

    return res.status(500).json({
      ok: false,
      mensaje: "Error obteniendo las bodegas para comparación.",
      error: error.message,
    });
  }
}

// ============================================================
// OBTENER UNA BODEGA
// ============================================================
//
// GET /api/comparacion/bodega/:valorizadoId
//
// ============================================================

export async function obtenerBodegaComparacion(req, res) {
  try {
    const id = Number(req.params.valorizadoId);

    console.log("============================================================");
    console.log("CONTROLLER - BÚSQUEDA BODEGA VALORIZADO:", id);
    console.log("============================================================");

    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({
        ok: false,
        mensaje: "El valorizadoId no es válido.",
      });
    }

    const resultado = await obtenerBodegaParaComparacion(id);

    console.log("CONTROLLER - RESULTADO SERVICE:", resultado);

    // ----------------------------------------------------------
    // IMPORTANTE:
    //
    // No confundimos una correlación inexistente con un
    // resultado vacío.
    // ----------------------------------------------------------

    if (resultado === null || resultado === undefined) {
      console.log("CONTROLLER - NO SE ENCONTRÓ CORRELACIÓN PARA:", id);

      return res.status(404).json({
        ok: false,
        mensaje: "No existe una correlación para esta bodega.",
      });
    }

    console.log("CONTROLLER - CORRELACIÓN ENCONTRADA:", resultado);

    return res.json({
      ok: true,
      bodega: resultado,
    });
  } catch (error) {
    console.error("ERROR OBTENIENDO BODEGA DE COMPARACIÓN:", error);

    return res.status(500).json({
      ok: false,
      mensaje: "Error obteniendo la bodega.",
      error: error.message,
    });
  }
}

// ============================================================
// OBTENER DATOS COMPLETOS DE COMPARACIÓN
// ============================================================
//
// GET /api/comparacion/bodega/:valorizadoId/datos
//
// Devuelve:
//
// - Información de la correlación
// - Registros de valorizados
// - Movimientos ERP
//
// ============================================================

export async function obtenerDatosComparacionBodegaController(req, res) {
  try {
    const id = Number(req.params.valorizadoId);

    console.log("============================================================");
    console.log("CONTROLLER - DATOS COMPARACIÓN:", id);
    console.log("============================================================");

    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({
        ok: false,
        mensaje: "El valorizadoId no es válido.",
      });
    }

    const resultado = await obtenerDatosComparacionBodega(id);

    if (resultado === null || resultado === undefined) {
      return res.status(404).json({
        ok: false,
        mensaje: "No existe una correlación para esta bodega.",
      });
    }

    return res.json(resultado);
  } catch (error) {
    console.error("ERROR OBTENIENDO DATOS DE COMPARACIÓN:", error);

    return res.status(500).json({
      ok: false,
      mensaje: "Error obteniendo los datos de comparación.",
      error: error.message,
    });
  }
}
