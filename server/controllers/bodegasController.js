import {
  obtenerBodegasErp,
  obtenerBodegasValorizado,
  obtenerCorrelaciones,
  obtenerCorrelacionPorId,
  obtenerCorrelacionPorBodegaErp,
  obtenerCorrelacionPorBodegaValorizado,
  crearBodegaErp,
  crearBodegaValorizado,
  crearCorrelacion,
  actualizarNombreCorrelacion,
  cambiarEstadoCorrelacion,
  serializarBodega,
} from "../service/bodegasService.js";

/**
 * GET /api/bodegas/erp
 *
 * Devuelve todas las bodegas ERP activas.
 */
export async function listarBodegasErp(req, res) {
  try {
    const bodegas = await obtenerBodegasErp();

    return res.json({
      ok: true,
      data: serializarBodega(bodegas),
    });
  } catch (error) {
    console.error("Error al obtener bodegas ERP:", error);

    return res.status(500).json({
      ok: false,
      mensaje: "Error al obtener las bodegas ERP.",
    });
  }
}

/**
 * GET /api/bodegas/valorizado
 *
 * Devuelve todas las bodegas de valorizado activas.
 */
export async function listarBodegasValorizado(req, res) {
  try {
    const bodegas = await obtenerBodegasValorizado();

    return res.json({
      ok: true,
      data: serializarBodega(bodegas),
    });
  } catch (error) {
    console.error("Error al obtener bodegas valorizado:", error);

    return res.status(500).json({
      ok: false,
      mensaje: "Error al obtener las bodegas de valorizado.",
    });
  }
}

/**
 * GET /api/bodegas/correlaciones
 *
 * Devuelve las correlaciones activas entre ERP y valorizado.
 */
export async function listarCorrelaciones(req, res) {
  try {
    const correlaciones = await obtenerCorrelaciones();

    return res.json({
      ok: true,
      data: serializarBodega(correlaciones),
    });
  } catch (error) {
    console.error("Error al obtener correlaciones:", error);

    return res.status(500).json({
      ok: false,
      mensaje: "Error al obtener las correlaciones de bodegas.",
    });
  }
}

/**
 * GET /api/bodegas/correlaciones/:id
 *
 * Devuelve una correlación específica.
 */
export async function obtenerCorrelacion(req, res) {
  try {
    const { id } = req.params;

    if (!id) {
      return res.status(400).json({
        ok: false,
        mensaje: "El ID de la correlación es obligatorio.",
      });
    }

    const correlacion = await obtenerCorrelacionPorId(id);

    if (!correlacion) {
      return res.status(404).json({
        ok: false,
        mensaje: "No se encontró la correlación.",
      });
    }

    return res.json({
      ok: true,
      data: serializarBodega(correlacion),
    });
  } catch (error) {
    console.error("Error al obtener correlación:", error);

    return res.status(500).json({
      ok: false,
      mensaje: "Error al obtener la correlación.",
    });
  }
}

/**
 * GET /api/bodegas/correlaciones/erp/:id
 *
 * Busca la correlación correspondiente a una bodega ERP.
 */
export async function obtenerCorrelacionErp(req, res) {
  try {
    const { id } = req.params;

    if (!id) {
      return res.status(400).json({
        ok: false,
        mensaje: "El ID de la bodega ERP es obligatorio.",
      });
    }

    const correlacion = await obtenerCorrelacionPorBodegaErp(id);

    if (!correlacion) {
      return res.status(404).json({
        ok: false,
        mensaje: "No se encontró una correlación para esta bodega ERP.",
      });
    }

    return res.json({
      ok: true,
      data: serializarBodega(correlacion),
    });
  } catch (error) {
    console.error("Error al obtener correlación ERP:", error);

    return res.status(500).json({
      ok: false,
      mensaje: "Error al obtener la correlación de la bodega ERP.",
    });
  }
}

/**
 * GET /api/bodegas/correlaciones/valorizado/:id
 *
 * Busca la correlación correspondiente a una bodega valorizado.
 */
export async function obtenerCorrelacionValorizado(req, res) {
  try {
    const { id } = req.params;

    if (!id) {
      return res.status(400).json({
        ok: false,
        mensaje: "El ID de la bodega valorizado es obligatorio.",
      });
    }

    const correlacion = await obtenerCorrelacionPorBodegaValorizado(id);

    if (!correlacion) {
      return res.status(404).json({
        ok: false,
        mensaje: "No se encontró una correlación para esta bodega valorizado.",
      });
    }

    return res.json({
      ok: true,
      data: serializarBodega(correlacion),
    });
  } catch (error) {
    console.error("Error al obtener correlación valorizado:", error);

    return res.status(500).json({
      ok: false,
      mensaje: "Error al obtener la correlación de la bodega valorizado.",
    });
  }
}

/**
 * POST /api/bodegas/erp
 *
 * Crea una bodega ERP.
 */
export async function crearBodegaErpController(req, res) {
  try {
    const { codigo, nombre } = req.body;

    if (!nombre || !String(nombre).trim()) {
      return res.status(400).json({
        ok: false,
        mensaje: "El nombre de la bodega ERP es obligatorio.",
      });
    }

    const bodega = await crearBodegaErp({
      codigo: codigo ? String(codigo).trim() : null,
      nombre: String(nombre).trim(),
    });

    return res.status(201).json({
      ok: true,
      mensaje: "Bodega ERP creada correctamente.",
      data: serializarBodega(bodega),
    });
  } catch (error) {
    console.error("Error al crear bodega ERP:", error);

    if (error.code === "P2002") {
      return res.status(409).json({
        ok: false,
        mensaje: "Ya existe una bodega ERP con ese código o nombre.",
      });
    }

    return res.status(500).json({
      ok: false,
      mensaje: "Error al crear la bodega ERP.",
    });
  }
}

/**
 * POST /api/bodegas/valorizado
 *
 * Crea una bodega valorizado.
 */
export async function crearBodegaValorizadoController(req, res) {
  try {
    const { nombre } = req.body;

    if (!nombre || !String(nombre).trim()) {
      return res.status(400).json({
        ok: false,
        mensaje: "El nombre de la bodega valorizado es obligatorio.",
      });
    }

    const bodega = await crearBodegaValorizado({
      nombre: String(nombre).trim(),
    });

    return res.status(201).json({
      ok: true,
      mensaje: "Bodega valorizado creada correctamente.",
      data: serializarBodega(bodega),
    });
  } catch (error) {
    console.error("Error al crear bodega valorizado:", error);

    if (error.code === "P2002") {
      return res.status(409).json({
        ok: false,
        mensaje: "Ya existe una bodega valorizado con ese nombre.",
      });
    }

    return res.status(500).json({
      ok: false,
      mensaje: "Error al crear la bodega valorizado.",
    });
  }
}

/**
 * POST /api/bodegas/correlaciones
 *
 * Crea una relación entre una bodega ERP
 * y una bodega valorizado.
 */
export async function crearCorrelacionController(req, res) {
  try {
    const { bodegaErpId, bodegaValorizadoId, nombreMostrar } = req.body;

    if (!bodegaErpId || !bodegaValorizadoId) {
      return res.status(400).json({
        ok: false,
        mensaje: "bodegaErpId y bodegaValorizadoId son obligatorios.",
      });
    }

    if (!nombreMostrar || !String(nombreMostrar).trim()) {
      return res.status(400).json({
        ok: false,
        mensaje: "nombreMostrar es obligatorio.",
      });
    }

    const correlacion = await crearCorrelacion({
      bodegaErpId,
      bodegaValorizadoId,
      nombreMostrar: String(nombreMostrar).trim(),
    });

    return res.status(201).json({
      ok: true,
      mensaje: "Correlación creada correctamente.",
      data: serializarBodega(correlacion),
    });
  } catch (error) {
    console.error("Error al crear correlación:", error);

    if (error.code === "P2002") {
      return res.status(409).json({
        ok: false,
        mensaje:
          "La combinación de bodegas ERP y valorizado ya está correlacionada.",
      });
    }

    if (error.code === "P2003") {
      return res.status(400).json({
        ok: false,
        mensaje: "Una de las bodegas indicadas no existe.",
      });
    }

    return res.status(500).json({
      ok: false,
      mensaje: "Error al crear la correlación.",
    });
  }
}

/**
 * PATCH /api/bodegas/correlaciones/:id/nombre
 *
 * Cambia el nombre que se mostrará en el sistema.
 */
export async function actualizarNombreCorrelacionController(req, res) {
  try {
    const { id } = req.params;
    const { nombreMostrar } = req.body;

    if (!id) {
      return res.status(400).json({
        ok: false,
        mensaje: "El ID de la correlación es obligatorio.",
      });
    }

    if (!nombreMostrar || !String(nombreMostrar).trim()) {
      return res.status(400).json({
        ok: false,
        mensaje: "El nombre mostrado es obligatorio.",
      });
    }

    const correlacion = await actualizarNombreCorrelacion(
      id,
      String(nombreMostrar).trim(),
    );

    return res.json({
      ok: true,
      mensaje: "Nombre de la correlación actualizado correctamente.",
      data: serializarBodega(correlacion),
    });
  } catch (error) {
    console.error("Error al actualizar nombre de correlación:", error);

    if (error.code === "P2025") {
      return res.status(404).json({
        ok: false,
        mensaje: "No se encontró la correlación.",
      });
    }

    return res.status(500).json({
      ok: false,
      mensaje: "Error al actualizar el nombre de la correlación.",
    });
  }
}

/**
 * PATCH /api/bodegas/correlaciones/:id/estado
 *
 * Activa o desactiva una correlación.
 */
export async function cambiarEstadoCorrelacionController(req, res) {
  try {
    const { id } = req.params;
    const { activo } = req.body;

    if (!id) {
      return res.status(400).json({
        ok: false,
        mensaje: "El ID de la correlación es obligatorio.",
      });
    }

    if (typeof activo !== "boolean") {
      return res.status(400).json({
        ok: false,
        mensaje: "El campo activo debe ser true o false.",
      });
    }

    const correlacion = await cambiarEstadoCorrelacion(id, activo);

    return res.json({
      ok: true,
      mensaje: activo
        ? "Correlación activada correctamente."
        : "Correlación desactivada correctamente.",
      data: serializarBodega(correlacion),
    });
  } catch (error) {
    console.error("Error al cambiar estado de correlación:", error);

    if (error.code === "P2025") {
      return res.status(404).json({
        ok: false,
        mensaje: "No se encontró la correlación.",
      });
    }

    return res.status(500).json({
      ok: false,
      mensaje: "Error al cambiar el estado de la correlación.",
    });
  }
}
