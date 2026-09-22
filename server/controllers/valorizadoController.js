// server/controllers/valorizadoController.js

import {
  obtenerValorizados,
  obtenerValorizadoPorId,
  obtenerValorizadoPorPeriodo,
  importarValorizado,
  actualizarValorizado,
} from "../service/valorizadoService.js";

/**
 * GET /api/valorizados
 *
 * Obtiene los valorizados registrados.
 */
export async function listarValorizados(req, res) {
  try {
    const resultado = await obtenerValorizados();

    return res.status(200).json({
      ok: true,
      data: resultado,
    });
  } catch (error) {
    console.error("Error al listar valorizados:", error);

    return res.status(500).json({
      ok: false,
      mensaje: "Error al obtener los valorizados.",
      error: error.message,
    });
  }
}

/**
 * GET /api/valorizados/:id
 *
 * Obtiene un valorizado específico.
 */
export async function obtenerValorizado(req, res) {
  try {
    const { id } = req.params;

    if (!id) {
      return res.status(400).json({
        ok: false,
        mensaje: "El ID del valorizado es obligatorio.",
      });
    }

    const valorizado = await obtenerValorizadoPorId(id);

    if (!valorizado) {
      return res.status(404).json({
        ok: false,
        mensaje: "No se encontró el valorizado solicitado.",
      });
    }

    return res.status(200).json({
      ok: true,
      data: valorizado,
    });
  } catch (error) {
    console.error("Error al obtener valorizado:", error);

    return res.status(500).json({
      ok: false,
      mensaje: "Error al obtener el valorizado.",
      error: error.message,
    });
  }
}

/**
 * GET /api/valorizados/periodo/:anio/:mes
 *
 * Busca un valorizado por año y mes.
 *
 * El servicio se encargará de determinar si existe
 * para la bodega correspondiente.
 */
export async function obtenerPorPeriodo(req, res) {
  try {
    const { anio, mes } = req.params;
    const { bodegaId } = req.query;

    const anioNumero = Number(anio);
    const mesNumero = Number(mes);

    if (!Number.isInteger(anioNumero) || anioNumero < 2000) {
      return res.status(400).json({
        ok: false,
        mensaje: "El año indicado no es válido.",
      });
    }

    if (!Number.isInteger(mesNumero) || mesNumero < 1 || mesNumero > 12) {
      return res.status(400).json({
        ok: false,
        mensaje: "El mes indicado no es válido.",
      });
    }

    const resultado = await obtenerValorizadoPorPeriodo(
      anioNumero,
      mesNumero,
      bodegaId,
    );

    return res.status(200).json({
      ok: true,
      existe: Boolean(resultado),
      data: resultado,
    });
  } catch (error) {
    console.error("Error al consultar valorizado por periodo:", error);

    return res.status(500).json({
      ok: false,
      mensaje: "Error al consultar el valorizado.",
      error: error.message,
    });
  }
}

/**
 * POST /api/valorizados/importar
 *
 * Importa un archivo Excel valorizado.
 *
 * IMPORTANTE:
 * Este endpoint NO debe duplicar información.
 *
 * Si ya existe:
 * - el mismo año
 * - el mismo mes
 * - la misma bodega
 *
 * el servicio deberá determinar si se trata de:
 *
 * 1. un archivo nuevo para ese periodo
 * 2. una actualización solicitada por el usuario
 */
export async function importar(req, res) {
  try {
    if (!req.file) {
      return res.status(400).json({
        ok: false,
        mensaje: "Debe seleccionar un archivo Excel.",
      });
    }

    const { confirmarActualizacion } = req.body;

    const resultado = await importarValorizado({
      archivo: req.file,
      confirmarActualizacion:
        confirmarActualizacion === true || confirmarActualizacion === "true",
    });

    /**
     * El servicio puede determinar que el periodo
     * ya existe y que se necesita confirmación.
     */
    if (resultado.requiereConfirmacion) {
      return res.status(409).json({
        ok: false,
        requiereConfirmacion: true,
        mensaje:
          resultado.mensaje || "Ya existe un valorizado para este periodo.",
        data: resultado.data || null,
      });
    }

    return res.status(200).json({
      ok: true,
      requiereConfirmacion: false,
      mensaje: resultado.mensaje || "Valorizado procesado correctamente.",
      data: resultado.data,
    });
  } catch (error) {
    console.error("Error al importar valorizado:", error);

    return res.status(500).json({
      ok: false,
      mensaje: error.message || "Error al importar el archivo valorizado.",
    });
  }
}

/**
 * PUT /api/valorizados/:id
 *
 * Actualización explícita de un valorizado existente.
 *
 * La comparación de registros NO se realiza aquí.
 * El controller solamente delega al servicio.
 */
export async function actualizar(req, res) {
  try {
    const { id } = req.params;

    if (!id) {
      return res.status(400).json({
        ok: false,
        mensaje: "El ID del valorizado es obligatorio.",
      });
    }

    if (!req.file) {
      return res.status(400).json({
        ok: false,
        mensaje: "Debe seleccionar el archivo Excel.",
      });
    }

    const resultado = await actualizarValorizado({
      valorizadoId: id,
      archivo: req.file,
    });

    return res.status(200).json({
      ok: true,
      mensaje: resultado.mensaje || "Valorizado actualizado correctamente.",
      data: resultado.data,
    });
  } catch (error) {
    console.error("Error al actualizar valorizado:", error);

    return res.status(500).json({
      ok: false,
      mensaje: error.message || "Error al actualizar el valorizado.",
    });
  }
}
