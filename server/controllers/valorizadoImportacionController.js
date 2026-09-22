import { leerExcelValorizado } from "../service/valorizadoExcelService.js";

import { prepararImportacionValorizado } from "../service/valorizadoImportacionService.js";

import {
  guardarImportacionValorizado,
  ImportacionValorizadoExistenteError,
} from "../service/valorizadoPersistenciaService.js";

// ============================================================
// PREPARAR IMPORTACIÓN VALORIZADO
// ============================================================

export async function prepararExcelValorizado(req, res, next) {
  try {
    // ========================================================
    // VALIDAR ARCHIVO
    // ========================================================

    if (!req.file) {
      return res.status(400).json({
        ok: false,
        mensaje: "No se recibió ningún archivo Excel.",
      });
    }

    // ========================================================
    // EL PERÍODO VIENE DEL FRONT
    // ========================================================

    const { anio, mes } = req.body;

    if (anio === undefined || anio === null || anio === "") {
      return res.status(400).json({
        ok: false,
        mensaje: "El año es obligatorio.",
      });
    }

    if (mes === undefined || mes === null || mes === "") {
      return res.status(400).json({
        ok: false,
        mensaje: "El mes es obligatorio.",
      });
    }

    // ========================================================
    // LEER EXCEL
    // ========================================================

    const resultadoExcel = leerExcelValorizado(
      req.file.buffer,
      req.file.originalname,
    );

    // ========================================================
    // PREPARAR DATOS
    // ========================================================

    const datos = prepararImportacionValorizado({
      buffer: req.file.buffer,

      nombreArchivo: req.file.originalname,

      anio,

      mes,

      resultadoExcel,
    });

    // ========================================================
    // RESPUESTA
    // ========================================================

    return res.status(200).json({
      ok: true,

      mensaje: "Excel Valorizado preparado correctamente.",

      datos: {
        archivo: datos.archivo,

        hashArchivo: datos.hashArchivo,

        periodo: {
          anio: datos.anio,

          mes: datos.mes,
        },

        totalFilas: datos.totalFilas,

        totalBodegas: datos.totalBodegas,

        totalProductos: datos.totalProductos,

        bodegas: datos.bodegas,

        hojas: datos.hojas.map((hoja) => ({
          nombreHoja: hoja.nombreHoja,

          esTablaValorizado: hoja.esTablaValorizado,

          filaEncabezado: hoja.filaEncabezado ?? null,

          totalProductos: hoja.totalProductos ?? 0,

          totalBodegas: hoja.totalBodegas ?? 0,

          errores: hoja.errores?.length ?? 0,
        })),

        muestraProductos: datos.productos.slice(0, 10),
      },
    });
  } catch (error) {
    next(error);
  }
}

// ============================================================
// IMPORTAR VALORIZADO
// ============================================================

export async function importarExcelValorizado(req, res, next) {
  try {
    // ========================================================
    // VALIDAR ARCHIVO
    // ========================================================

    if (!req.file) {
      return res.status(400).json({
        ok: false,
        mensaje: "No se recibió ningún archivo Excel.",
      });
    }

    // ========================================================
    // EL PERÍODO VIENE DEL FRONT
    // ========================================================

    const { anio, mes } = req.body;

    if (anio === undefined || anio === null || anio === "") {
      return res.status(400).json({
        ok: false,
        mensaje: "El año es obligatorio.",
      });
    }

    if (mes === undefined || mes === null || mes === "") {
      return res.status(400).json({
        ok: false,
        mensaje: "El mes es obligatorio.",
      });
    }

    // ========================================================
    // LEER EXCEL
    // ========================================================

    const resultadoExcel = leerExcelValorizado(
      req.file.buffer,
      req.file.originalname,
    );

    // ========================================================
    // PREPARAR IMPORTACIÓN
    // ========================================================

    const datos = prepararImportacionValorizado({
      buffer: req.file.buffer,

      nombreArchivo: req.file.originalname,

      anio,

      mes,

      resultadoExcel,
    });

    // ========================================================
    // DETERMINAR SI SE AUTORIZÓ REEMPLAZAR
    // ========================================================

    const reemplazar =
      String(req.body?.reemplazar ?? "false").toLowerCase() === "true";

    // ========================================================
    // GUARDAR
    // ========================================================

    const resultado = await guardarImportacionValorizado(datos, {
      reemplazar,
    });

    // ========================================================
    // MISMO ARCHIVO
    // ========================================================

    if (resultado.yaExistia && resultado.mismoArchivo) {
      return res.status(200).json({
        ok: true,

        yaExistia: true,

        mismoArchivo: true,

        reemplazo: false,

        mensaje:
          "Este mismo archivo Valorizado ya fue importado para este período. No se realizaron cambios.",

        datos: {
          id: resultado.id?.toString(),

          periodo: {
            anio: resultado.anio,

            mes: resultado.mes,
          },

          archivo: resultado.nombreArchivo,

          totalFilas: resultado.totalFilas,

          estado: resultado.estado,
        },
      });
    }

    // ========================================================
    // IMPORTACIÓN NUEVA / REEMPLAZO
    // ========================================================

    return res.status(resultado.reemplazo ? 200 : 201).json({
      ok: true,

      yaExistia: resultado.yaExistia,

      mismoArchivo: false,

      reemplazo: resultado.reemplazo,

      mensaje: resultado.reemplazo
        ? "La importación Valorizado anterior fue reemplazada correctamente."
        : "La importación Valorizado fue guardada correctamente.",

      datos: {
        id: resultado.id?.toString(),

        periodo: {
          anio: resultado.anio,

          mes: resultado.mes,
        },

        archivo: resultado.nombreArchivo,

        totalFilas: resultado.totalFilas,

        totalBodegas: resultado.totalBodegas,

        totalProductos: resultado.totalProductos,

        estado: resultado.estado,
      },
    });
  } catch (error) {
    // ========================================================
    // IMPORTACIÓN EXISTENTE
    // ========================================================

    if (error instanceof ImportacionValorizadoExistenteError) {
      return res.status(409).json({
        ok: false,

        codigo: "IMPORTACION_VALORIZADO_EXISTENTE",

        mensaje: "Ya existe una importación Valorizado para este período.",

        datos: {
          ...error.detalle,

          id: error.detalle.id?.toString(),
        },
      });
    }

    // ========================================================
    // ERROR NO CONTROLADO
    // ========================================================

    next(error);
  }
}
