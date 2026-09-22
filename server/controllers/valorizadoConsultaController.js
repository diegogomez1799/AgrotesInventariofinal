// ============================================================
// valorizadoConsultaController.js
// ============================================================
//
// CONTROLLER DE CONSULTA DEL VALORIZADO
//
// ============================================================

import {
  obtenerBodegasValorizado,
  obtenerPeriodosValorizado,
  obtenerResumenGeneralValorizado,
  obtenerResumenBodegaValorizado,
  obtenerProductosValorizado,
  obtenerProductoValorizadoPorCodigo,
  obtenerRankingProductosValorizado,
} from "../service/valorizadoService.js";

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
    return "codigoProducto es obligatorio.";
  }

  if (codigo.length > 100) {
    return "codigoProducto no puede superar 100 caracteres.";
  }

  return null;
}

// ============================================================
// VALIDAR PAGINACIÓN
// ============================================================

function validarPaginacion(pagina, limite) {
  if (pagina === undefined || pagina === null || pagina === "") {
    pagina = 1;
  }

  if (limite === undefined || limite === null || limite === "") {
    limite = 50;
  }

  if (!/^\d+$/.test(String(pagina))) {
    return {
      error: "pagina debe ser un número entero positivo.",
    };
  }

  if (!/^\d+$/.test(String(limite))) {
    return {
      error: "limite debe ser un número entero positivo.",
    };
  }

  const paginaNumero = Number(pagina);
  const limiteNumero = Number(limite);

  if (paginaNumero <= 0) {
    return {
      error: "pagina debe ser mayor que cero.",
    };
  }

  if (limiteNumero <= 0) {
    return {
      error: "limite debe ser mayor que cero.",
    };
  }

  if (limiteNumero > 200) {
    return {
      error: "limite no puede ser mayor que 200.",
    };
  }

  return {
    pagina: paginaNumero,
    limite: limiteNumero,
  };
}

// ============================================================
// VALIDAR RANKING
// ============================================================

function validarRanking(ordenar, limite) {
  const criteriosPermitidos = ["valor", "cantidad", "valorUnitario"];

  const criterio = String(ordenar ?? "valor").trim();

  if (!criteriosPermitidos.includes(criterio)) {
    return {
      error: 'ordenar debe ser "valor", "cantidad" o "valorUnitario".',
    };
  }

  const limiteNormalizado =
    limite === undefined || limite === null || limite === ""
      ? 10
      : Number(limite);

  if (!Number.isInteger(limiteNormalizado) || limiteNormalizado <= 0) {
    return {
      error: "limite debe ser un número entero positivo.",
    };
  }

  if (limiteNormalizado > 100) {
    return {
      error: "limite no puede ser mayor que 100.",
    };
  }

  return {
    ordenar: criterio,
    limite: limiteNormalizado,
  };
}

// ============================================================
// LISTAR BODEGAS
// ============================================================

export async function listarBodegasValorizado(req, res, next) {
  try {
    const bodegas = await obtenerBodegasValorizado();

    return res.json({
      ok: true,
      total: bodegas.length,
      datos: convertirParaJson(bodegas),
    });
  } catch (error) {
    next(error);
  }
}

// ============================================================
// LISTAR PERÍODOS
// ============================================================

export async function listarPeriodosValorizado(req, res, next) {
  try {
    const periodos = await obtenerPeriodosValorizado();

    return res.json({
      ok: true,
      total: periodos.length,
      datos: convertirParaJson(periodos),
    });
  } catch (error) {
    next(error);
  }
}

// ============================================================
// RESUMEN GENERAL / BODEGA
// ============================================================

export async function consultarResumenValorizado(req, res, next) {
  try {
    const { bodegaId, anio, mes } = req.query;

    const errorAnio = validarAnio(anio);

    if (errorAnio) {
      return res.status(400).json({
        ok: false,
        mensaje: errorAnio,
      });
    }

    const errorMes = validarMes(mes);

    if (errorMes) {
      return res.status(400).json({
        ok: false,
        mensaje: errorMes,
      });
    }

    if (bodegaId !== undefined && bodegaId !== null && bodegaId !== "") {
      const errorBodega = validarEnteroPositivo(bodegaId, "bodegaId");

      if (errorBodega) {
        return res.status(400).json({
          ok: false,
          mensaje: errorBodega,
        });
      }

      const resultado = await obtenerResumenBodegaValorizado({
        bodegaId,
        anio: Number(anio),
        mes: Number(mes),
      });

      if (!resultado) {
        return res.status(404).json({
          ok: false,
          mensaje:
            "No existe un valorizado para la bodega y período solicitados.",
        });
      }

      return res.json({
        ok: true,
        tipo: "bodega",
        datos: convertirParaJson(resultado),
      });
    }

    const resumen = await obtenerResumenGeneralValorizado({
      anio: Number(anio),
      mes: Number(mes),
    });

    return res.json({
      ok: true,
      tipo: "general",

      periodo: {
        anio: Number(anio),
        mes: Number(mes),
      },

      resumen: convertirParaJson(resumen),
    });
  } catch (error) {
    next(error);
  }
}

// ============================================================
// LISTAR / BUSCAR PRODUCTOS
// ============================================================

export async function listarProductosValorizado(req, res, next) {
  try {
    const { bodegaId, anio, mes, buscar, pagina, limite } = req.query;

    const errorBodega = validarEnteroPositivo(bodegaId, "bodegaId");

    if (errorBodega) {
      return res.status(400).json({
        ok: false,
        mensaje: errorBodega,
      });
    }

    const errorAnio = validarAnio(anio);

    if (errorAnio) {
      return res.status(400).json({
        ok: false,
        mensaje: errorAnio,
      });
    }

    const errorMes = validarMes(mes);

    if (errorMes) {
      return res.status(400).json({
        ok: false,
        mensaje: errorMes,
      });
    }

    const resultadoPaginacion = validarPaginacion(pagina, limite);

    if (resultadoPaginacion.error) {
      return res.status(400).json({
        ok: false,
        mensaje: resultadoPaginacion.error,
      });
    }

    const resultado = await obtenerProductosValorizado({
      bodegaId,
      anio: Number(anio),
      mes: Number(mes),
      buscar,
      pagina: resultadoPaginacion.pagina,
      limite: resultadoPaginacion.limite,
    });

    if (!resultado) {
      return res.status(404).json({
        ok: false,
        mensaje:
          "No existe un valorizado para la bodega y período solicitados.",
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
// CONSULTAR PRODUCTO EN TODAS LAS BODEGAS
// ============================================================

export async function consultarProductoValorizado(req, res, next) {
  try {
    const { codigoProducto, anio, mes } = req.query;

    const errorCodigo = validarCodigoProducto(codigoProducto);

    if (errorCodigo) {
      return res.status(400).json({
        ok: false,
        mensaje: errorCodigo,
      });
    }

    const errorAnio = validarAnio(anio);

    if (errorAnio) {
      return res.status(400).json({
        ok: false,
        mensaje: errorAnio,
      });
    }

    const errorMes = validarMes(mes);

    if (errorMes) {
      return res.status(400).json({
        ok: false,
        mensaje: errorMes,
      });
    }

    const resultado = await obtenerProductoValorizadoPorCodigo({
      codigoProducto,
      anio: Number(anio),
      mes: Number(mes),
    });

    if (!resultado) {
      return res.status(404).json({
        ok: false,
        mensaje: "No existe el producto solicitado en el período indicado.",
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
// RANKING DE PRODUCTOS
// ============================================================
//
// GET /api/valorizado/ranking
//
// Ejemplo:
//
// /api/valorizado/ranking
//   ?bodegaId=9
//   &anio=2026
//   &mes=7
//   &ordenar=valor
//   &limite=10
//
// ============================================================

export async function consultarRankingValorizado(req, res, next) {
  try {
    const { bodegaId, anio, mes, ordenar, limite } = req.query;

    // ----------------------------------------------------------
    // VALIDAR BODEGA
    // ----------------------------------------------------------

    const errorBodega = validarEnteroPositivo(bodegaId, "bodegaId");

    if (errorBodega) {
      return res.status(400).json({
        ok: false,
        mensaje: errorBodega,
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
    // VALIDAR RANKING
    // ----------------------------------------------------------

    const resultadoRanking = validarRanking(ordenar, limite);

    if (resultadoRanking.error) {
      return res.status(400).json({
        ok: false,
        mensaje: resultadoRanking.error,
      });
    }

    // ----------------------------------------------------------
    // CONSULTAR
    // ----------------------------------------------------------

    const resultado = await obtenerRankingProductosValorizado({
      bodegaId,
      anio: Number(anio),
      mes: Number(mes),
      ordenar: resultadoRanking.ordenar,
      limite: resultadoRanking.limite,
    });

    // ----------------------------------------------------------
    // VALORIZADO NO EXISTE
    // ----------------------------------------------------------

    if (!resultado) {
      return res.status(404).json({
        ok: false,
        mensaje:
          "No existe un valorizado para la bodega y período solicitados.",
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
