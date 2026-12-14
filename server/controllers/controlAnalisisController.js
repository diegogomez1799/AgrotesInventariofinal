// ============================================================
// controlAnalisisController.js
// ============================================================
//
// CONTROLLER DE CONTROL Y ANÁLISIS
//
// ============================================================

import {
  obtenerComparacionErpValorizado,
  obtenerDashboardGeneral,
  obtenerEvolucionHistorica,
} from "../service/controlAnalisisService.js";

import {
  buscarProductosTrazabilidad,
  obtenerTrazabilidadProducto,
} from "../service/trazabilidadProductoService.js";

// ============================================================
// CONVERTIR DATOS PARA JSON
// ============================================================

function convertirParaJson(valor) {
  if (typeof valor === "bigint") {
    return valor.toString();
  }

  if (valor instanceof Date) {
    return valor.toISOString();
  }

  if (Array.isArray(valor)) {
    return valor.map(convertirParaJson);
  }

  if (valor !== null && typeof valor === "object") {
    const resultado = {};

    for (const [clave, dato] of Object.entries(valor)) {
      resultado[clave] = convertirParaJson(dato);
    }

    return resultado;
  }

  return valor;
}

// ============================================================
// VALIDAR ENTERO POSITIVO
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

// ============================================================
// VALIDAR AÑO
// ============================================================

function validarAnio(valor) {
  if (
    valor === undefined ||
    valor === null ||
    valor === "" ||
    !/^\d{4}$/.test(String(valor))
  ) {
    return "El año debe tener exactamente 4 dígitos.";
  }

  const anio = Number(valor);

  if (anio < 2000 || anio > 2100) {
    return "El año está fuera del rango permitido.";
  }

  return null;
}

// ============================================================
// VALIDAR MES
// ============================================================

function validarMes(valor) {
  if (
    valor === undefined ||
    valor === null ||
    valor === "" ||
    !/^\d+$/.test(String(valor))
  ) {
    return "El mes debe ser un número entero.";
  }

  const mes = Number(valor);

  if (mes < 1 || mes > 12) {
    return "El mes debe estar entre 1 y 12.";
  }

  return null;
}

// ============================================================
// VALIDAR CÓDIGO DE PRODUCTO
// ============================================================

function validarCodigoProducto(valor) {
  const codigo = String(valor ?? "").trim();

  if (!codigo) {
    return "El código del producto es obligatorio.";
  }

  if (codigo.length > 100) {
    return "El código del producto no puede superar los 100 caracteres.";
  }

  return null;
}

// ============================================================
// COMPARAR ERP VS VALORIZADO
// ============================================================
//
// GET /api/control-analisis/comparacion
//
// Ejemplo:
//
// /api/control-analisis/comparacion?anio=2026&mes=7
//
// Opcional:
//
// &bodegaId=9
//
// ============================================================

export async function consultarComparacionErpValorizado(req, res, next) {
  try {
    const { anio, mes, bodegaId } = req.query;

    // ----------------------------------------------------------
    // VALIDAR AÑO
    // ----------------------------------------------------------

    const errorAnio = validarAnio(anio);

    if (errorAnio) {
      return res.status(400).json({
        ok: false,
        mensaje: errorAnio,
      });
    }

    // ----------------------------------------------------------
    // VALIDAR MES
    // ----------------------------------------------------------

    const errorMes = validarMes(mes);

    if (errorMes) {
      return res.status(400).json({
        ok: false,
        mensaje: errorMes,
      });
    }

    // ----------------------------------------------------------
    // VALIDAR BODEGA
    // ----------------------------------------------------------

    if (bodegaId !== undefined && bodegaId !== null && bodegaId !== "") {
      const errorBodega = validarEnteroPositivo(bodegaId, "bodegaId");

      if (errorBodega) {
        return res.status(400).json({
          ok: false,
          mensaje: errorBodega,
        });
      }
    }

    // ----------------------------------------------------------
    // CONSULTAR
    // ----------------------------------------------------------

    const resultado = await obtenerComparacionErpValorizado({
      anio: Number(anio),
      mes: Number(mes),
      bodegaId,
    });

    if (!resultado) {
      return res.status(404).json({
        ok: false,
        mensaje: "No existe información valorizada para el período solicitado.",
      });
    }

    return res.json({
      ok: true,
      datos: convertirParaJson(resultado),
    });
  } catch (error) {
    next(error);
  }
}


// ============================================================
// EVOLUCIÓN HISTÓRICA ERP VS VALORIZADO
// ============================================================
//
// GET /api/control-analisis/evolucion-historica
//
// Ejemplo:
// /api/control-analisis/evolucion-historica?anios=2026,2027
//
// Opcional:
// &bodegaId=9
//
// ============================================================

export async function consultarEvolucionHistorica(req, res, next) {
  try {
    const { anios, bodegaId } = req.query;

    // ----------------------------------------------------------
    // VALIDAR AÑOS
    // ----------------------------------------------------------

    const listaAnios = Array.isArray(anios)
      ? anios.flatMap((valor) => String(valor).split(","))
      : String(anios ?? "").split(",");

    const aniosLimpios = listaAnios
      .map((valor) => valor.trim())
      .filter(Boolean);

    if (aniosLimpios.length === 0) {
      return res.status(400).json({
        ok: false,
        mensaje: "Debe proporcionar al menos un año para consultar la evolución histórica.",
      });
    }

    for (const anio of aniosLimpios) {
      const errorAnio = validarAnio(anio);

      if (errorAnio) {
        return res.status(400).json({
          ok: false,
          mensaje: errorAnio,
        });
      }
    }

    const aniosUnicos = [...new Set(aniosLimpios.map(Number))];

    // ----------------------------------------------------------
    // VALIDAR BODEGA
    // ----------------------------------------------------------

    if (bodegaId !== undefined && bodegaId !== null && bodegaId !== "") {
      const errorBodega = validarEnteroPositivo(bodegaId, "bodegaId");

      if (errorBodega) {
        return res.status(400).json({
          ok: false,
          mensaje: errorBodega,
        });
      }
    }

    // ----------------------------------------------------------
    // CONSULTAR EVOLUCIÓN HISTÓRICA
    // ----------------------------------------------------------

    const resultado = await obtenerEvolucionHistorica({
      anios: aniosUnicos,
      bodegaId,
    });

    return res.json({
      ok: true,
      datos: convertirParaJson(resultado),
    });
  } catch (error) {
    next(error);
  }
}

// ============================================================
// DASHBOARD GENERAL
// ============================================================
//
// GET /api/control-analisis/general
//
// Ejemplo:
//
// /api/control-analisis/general?anio=2026&mes=7
//
// ============================================================

export async function consultarDashboardGeneral(req, res, next) {
  try {
    const { anio, mes } = req.query;

    // ----------------------------------------------------------
    // VALIDAR AÑO
    // ----------------------------------------------------------

    const errorAnio = validarAnio(anio);

    if (errorAnio) {
      return res.status(400).json({
        ok: false,
        mensaje: errorAnio,
      });
    }

    // ----------------------------------------------------------
    // VALIDAR MES
    // ----------------------------------------------------------

    const errorMes = validarMes(mes);

    if (errorMes) {
      return res.status(400).json({
        ok: false,
        mensaje: errorMes,
      });
    }

    // ----------------------------------------------------------
    // CONSULTAR DASHBOARD
    // ----------------------------------------------------------

    const resultado = await obtenerDashboardGeneral({
      anio: Number(anio),
      mes: Number(mes),
    });

    if (!resultado) {
      return res.status(404).json({
        ok: false,
        mensaje:
          "No existe información suficiente para construir el dashboard general del período solicitado.",
      });
    }

    return res.json({
      ok: true,
      datos: convertirParaJson(resultado),
    });
  } catch (error) {
    next(error);
  }
}

// ============================================================
// TRAZABILIDAD DE PRODUCTO
// ============================================================
//
// GET /api/control-analisis/trazabilidad-producto
//
// Ejemplo:
//
// /api/control-analisis/trazabilidad-producto
// ?codigoProducto=816
// &anio=2026
// &mes=8
//
// Opcional:
//
// &bodegaId=9
// &pagina=1
// &limite=50
//
// ============================================================

// ============================================================
// BUSCAR PRODUCTOS PARA TRAZABILIDAD
// ============================================================
//
// GET /api/control-analisis/buscar-productos-trazabilidad
//
// Busca por código o nombre.
//
// ============================================================

export async function buscarProductosParaTrazabilidad(req, res, next) {
  try {
    const { busqueda } = req.query;

    const termino = String(busqueda ?? "").trim();

    if (!termino) {
      return res.json({
        ok: true,
        datos: [],
      });
    }

    if (termino.length < 2) {
      return res.json({
        ok: true,
        datos: [],
      });
    }

    const productos = await buscarProductosTrazabilidad(termino);

    return res.json({
      ok: true,
      datos: productos,
    });
  } catch (error) {
    next(error);
  }
}

export async function consultarTrazabilidadProducto(req, res, next) {
  try {
    const { codigoProducto, anio, mes, bodegaId, pagina, limite } = req.query;

    // ----------------------------------------------------------
    // VALIDAR CÓDIGO PRODUCTO
    // ----------------------------------------------------------

    const errorCodigoProducto = validarCodigoProducto(codigoProducto);

    if (errorCodigoProducto) {
      return res.status(400).json({
        ok: false,
        mensaje: errorCodigoProducto,
      });
    }

    // ----------------------------------------------------------
    // VALIDAR AÑO
    // ----------------------------------------------------------

    const errorAnio = validarAnio(anio);

    if (errorAnio) {
      return res.status(400).json({
        ok: false,
        mensaje: errorAnio,
      });
    }

    // ----------------------------------------------------------
    // VALIDAR MES
    // ----------------------------------------------------------

    const errorMes = validarMes(mes);

    if (errorMes) {
      return res.status(400).json({
        ok: false,
        mensaje: errorMes,
      });
    }

    // ----------------------------------------------------------
    // VALIDAR BODEGA
    // ----------------------------------------------------------

    if (bodegaId !== undefined && bodegaId !== null && bodegaId !== "") {
      const errorBodega = validarEnteroPositivo(bodegaId, "bodegaId");

      if (errorBodega) {
        return res.status(400).json({
          ok: false,
          mensaje: errorBodega,
        });
      }
    }

    // ----------------------------------------------------------
    // VALIDAR PÁGINA
    // ----------------------------------------------------------

    if (pagina !== undefined && pagina !== null && pagina !== "") {
      const errorPagina = validarEnteroPositivo(pagina, "pagina");

      if (errorPagina) {
        return res.status(400).json({
          ok: false,
          mensaje: errorPagina,
        });
      }
    }

    // ----------------------------------------------------------
    // VALIDAR LÍMITE
    // ----------------------------------------------------------

    if (limite !== undefined && limite !== null && limite !== "") {
      const errorLimite = validarEnteroPositivo(limite, "limite");

      if (errorLimite) {
        return res.status(400).json({
          ok: false,
          mensaje: errorLimite,
        });
      }
    }

    // ----------------------------------------------------------
    // CONSULTAR TRAZABILIDAD
    // ----------------------------------------------------------

    const resultado = await obtenerTrazabilidadProducto({
      codigoProducto: String(codigoProducto).trim(),

      anio: Number(anio),

      mes: Number(mes),

      bodegaId,

      pagina,

      limite,
    });

    // ----------------------------------------------------------
    // RESPUESTA
    // ----------------------------------------------------------

    return res.json({
      ok: true,
      datos: convertirParaJson(resultado),
    });
  } catch (error) {
    next(error);
  }
}
