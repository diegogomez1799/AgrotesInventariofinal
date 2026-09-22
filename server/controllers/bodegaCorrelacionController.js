// ============================================================
// bodegaCorrelacionController.js
// ============================================================

import {
  obtenerCorrelaciones,
  buscarCorrelacionBodegaValorizado,
  crearCorrelacion,
  actualizarCorrelacion,
  desactivarCorrelacion,
  generarCorrelacionesIniciales,
} from "../service/bodegaCorrelacionService.js";

// ============================================================
// LISTAR CORRELACIONES
// ============================================================

export async function listarCorrelaciones(req, res, next) {
  try {
    const datos = await obtenerCorrelaciones();

    return res.json({
      ok: true,
      total: datos.length,
      datos,
    });
  } catch (error) {
    next(error);
  }
}

// ============================================================
// BUSCAR CORRELACIÓN POR BODEGA VALORIZADO
// ============================================================

export async function obtenerCorrelacionPorValorizado(req, res, next) {
  try {
    const { bodegaValorizadoId } = req.params;

    const datos = await buscarCorrelacionBodegaValorizado(bodegaValorizadoId);

    if (!datos) {
      return res.status(404).json({
        ok: false,
        mensaje:
          "No existe una correlación activa para esta bodega valorizada.",
      });
    }

    return res.json({
      ok: true,
      datos,
    });
  } catch (error) {
    next(error);
  }
}

// ============================================================
// CREAR CORRELACIÓN
// ============================================================

export async function crearNuevaCorrelacion(req, res, next) {
  try {
    const datos = await crearCorrelacion(req.body);

    return res.status(201).json({
      ok: true,
      mensaje: "Correlación creada correctamente.",
      datos,
    });
  } catch (error) {
    next(error);
  }
}

// ============================================================
// ACTUALIZAR CORRELACIÓN
// ============================================================

export async function actualizarUnaCorrelacion(req, res, next) {
  try {
    const { id } = req.params;

    const datos = await actualizarCorrelacion(id, req.body);

    return res.json({
      ok: true,
      mensaje: "Correlación actualizada correctamente.",
      datos,
    });
  } catch (error) {
    next(error);
  }
}

// ============================================================
// DESACTIVAR CORRELACIÓN
// ============================================================

export async function desactivarUnaCorrelacion(req, res, next) {
  try {
    const { id } = req.params;

    const datos = await desactivarCorrelacion(id);

    return res.json({
      ok: true,
      mensaje: datos.mensaje,
      datos,
    });
  } catch (error) {
    next(error);
  }
}

// ============================================================
// GENERAR CORRELACIONES INICIALES
// ============================================================

export async function generarCorrelacionesInicialesController(req, res, next) {
  try {
    const datos = await generarCorrelacionesIniciales();

    return res.json({
      ok: true,
      mensaje: "Generación de correlaciones iniciales finalizada.",
      datos,
    });
  } catch (error) {
    next(error);
  }
}
