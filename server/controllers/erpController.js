import {
  obtenerBodegasERP,
  obtenerBodegaERP,
  obtenerProductos,
  obtenerProducto,
  obtenerMovimientosERP,
  obtenerResumenMovimientosERP,
} from "../service/erpService.js";

// ============================================================
// UTILIDAD
// ============================================================

function convertirBigInt(objeto) {
  return JSON.parse(
    JSON.stringify(objeto, (_, valor) =>
      typeof valor === "bigint" ? valor.toString() : valor,
    ),
  );
}

// ============================================================
// VALIDACIONES
// ============================================================

function validarEnteroPositivo(valor, nombre) {
  if (
    valor === undefined ||
    valor === null ||
    valor === "" ||
    !/^\d+$/.test(String(valor))
  ) {
    return `${nombre} debe ser un número entero positivo.`;
  }

  if (Number(valor) <= 0) {
    return `${nombre} debe ser mayor que cero.`;
  }

  return null;
}

function validarAnio(valor) {
  if (!/^\d{4}$/.test(String(valor))) {
    return "El año debe tener exactamente 4 dígitos.";
  }

  const anio = Number(valor);

  if (anio < 2000 || anio > 2100) {
    return "El año está fuera del rango permitido.";
  }

  return null;
}

function validarMes(valor) {
  if (!/^\d+$/.test(String(valor))) {
    return "El mes debe ser un número entero.";
  }

  const mes = Number(valor);

  if (mes < 1 || mes > 12) {
    return "El mes debe estar entre 1 y 12.";
  }

  return null;
}

// ============================================================
// BODEGAS ERP
// ============================================================

export async function listarBodegasERP(req, res, next) {
  try {
    const bodegas = await obtenerBodegasERP();

    res.json({
      ok: true,
      datos: convertirBigInt(bodegas),
    });
  } catch (error) {
    next(error);
  }
}

export async function consultarBodegaERP(req, res, next) {
  try {
    const { id } = req.params;

    if (!id) {
      return res.status(400).json({
        ok: false,
        mensaje: "El ID de la bodega es obligatorio",
      });
    }

    const bodega = await obtenerBodegaERP(id);

    if (!bodega) {
      return res.status(404).json({
        ok: false,
        mensaje: "Bodega ERP no encontrada",
      });
    }

    res.json({
      ok: true,
      datos: convertirBigInt(bodega),
    });
  } catch (error) {
    next(error);
  }
}

// ============================================================
// PRODUCTOS
// ============================================================

export async function listarProductos(req, res, next) {
  try {
    const productos = await obtenerProductos();

    res.json({
      ok: true,
      datos: convertirBigInt(productos),
    });
  } catch (error) {
    next(error);
  }
}

export async function consultarProducto(req, res, next) {
  try {
    const { id } = req.params;

    if (!id) {
      return res.status(400).json({
        ok: false,
        mensaje: "El ID del producto es obligatorio",
      });
    }

    const producto = await obtenerProducto(id);

    if (!producto) {
      return res.status(404).json({
        ok: false,
        mensaje: "Producto no encontrado",
      });
    }

    res.json({
      ok: true,
      datos: convertirBigInt(producto),
    });
  } catch (error) {
    next(error);
  }
}

// ============================================================
// MOVIMIENTOS ERP
// ============================================================

export async function listarMovimientosERP(req, res, next) {
  try {
    const { bodegaId, productoId, fechaInicio, fechaFin } = req.query;

    const movimientos = await obtenerMovimientosERP({
      bodegaId,
      productoId,
      fechaInicio,
      fechaFin,
    });

    res.json({
      ok: true,
      datos: convertirBigInt(movimientos),
    });
  } catch (error) {
    next(error);
  }
}

// ============================================================
// RESUMEN DE MOVIMIENTOS ERP
// ============================================================

export async function listarResumenMovimientosERP(req, res, next) {
  try {
    const { bodegaId, productoId, anio, mes } = req.query;

    // --------------------------------------------------------
    // BODEGA
    // --------------------------------------------------------

    const errorBodega = validarEnteroPositivo(bodegaId, "bodegaId");

    if (errorBodega) {
      return res.status(400).json({
        ok: false,
        mensaje: errorBodega,
      });
    }

    // --------------------------------------------------------
    // PRODUCTO OPCIONAL
    // --------------------------------------------------------

    if (productoId !== undefined && productoId !== null && productoId !== "") {
      const errorProducto = validarEnteroPositivo(productoId, "productoId");

      if (errorProducto) {
        return res.status(400).json({
          ok: false,
          mensaje: errorProducto,
        });
      }
    }

    // --------------------------------------------------------
    // AÑO
    // --------------------------------------------------------

    if (anio === undefined || anio === null || anio === "") {
      return res.status(400).json({
        ok: false,
        mensaje: "El parámetro anio es obligatorio.",
      });
    }

    const errorAnio = validarAnio(anio);

    if (errorAnio) {
      return res.status(400).json({
        ok: false,
        mensaje: errorAnio,
      });
    }

    // --------------------------------------------------------
    // MES
    // --------------------------------------------------------

    if (mes === undefined || mes === null || mes === "") {
      return res.status(400).json({
        ok: false,
        mensaje: "El parámetro mes es obligatorio.",
      });
    }

    const errorMes = validarMes(mes);

    if (errorMes) {
      return res.status(400).json({
        ok: false,
        mensaje: errorMes,
      });
    }

    // --------------------------------------------------------
    // CONSULTA
    // --------------------------------------------------------

    const movimientos = await obtenerResumenMovimientosERP({
      bodegaId,
      productoId,
      anio: Number(anio),
      mes: Number(mes),
    });

    // --------------------------------------------------------
    // RESPUESTA
    // --------------------------------------------------------

    return res.json({
      ok: true,
      filtros: {
        bodegaId: String(bodegaId),
        productoId:
          productoId !== undefined && productoId !== null && productoId !== ""
            ? String(productoId)
            : null,
        anio: Number(anio),
        mes: Number(mes),
      },
      total: movimientos.length,
      datos: convertirBigInt(movimientos),
    });
  } catch (error) {
    next(error);
  }
}
