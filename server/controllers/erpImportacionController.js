import { leerExcelERP } from "../service/erpExcelService.js";

import { prepararImportacionERP } from "../service/erpImportacionService.js";

import {
  guardarImportacionERP,
  ImportacionERPExistenteError,
} from "../service/erpPersistenciaService.js";

// ============================================================
// PREPARAR IMPORTACIÓN ERP
// ============================================================
//
// ESTE ENDPOINT NO ESCRIBE EN POSTGRESQL.
//
// Excel
//   ↓
// lectura
//   ↓
// validación
//   ↓
// preparación
//   ↓
// respuesta de análisis
//
// ============================================================

export async function prepararExcelERP(req, res, next) {
  try {
    // ----------------------------------------------------------
    // 1. VALIDAR ARCHIVO
    // ----------------------------------------------------------

    if (!req.file) {
      return res.status(400).json({
        ok: false,
        mensaje: "No se recibió ningún archivo Excel.",
      });
    }

    // ----------------------------------------------------------
    // 2. LEER EXCEL
    // ----------------------------------------------------------

    const resultadoExcel = leerExcelERP(req.file.buffer, req.file.originalname);

    // ----------------------------------------------------------
    // 3. PREPARAR IMPORTACIÓN
    // ----------------------------------------------------------

    const datos = prepararImportacionERP({
      buffer: req.file.buffer,

      nombreArchivo: req.file.originalname,

      resultadoExcel,
    });

    // ----------------------------------------------------------
    // 4. RESPUESTA
    // ----------------------------------------------------------

    return res.json({
      ok: true,

      mensaje: "Excel ERP preparado correctamente.",

      datos: {
        archivo: datos.archivo,

        hashArchivo: datos.hashArchivo,

        organizacion: datos.organizacion,

        periodo: {
          anio: datos.anio,

          mes: datos.mes,

          fechaInicio: datos.fechaInicio,

          fechaFin: datos.fechaFin,
        },

        totalFilas: datos.totalFilas,

        totalBodegas: datos.totalBodegas,

        totalProductos: datos.totalProductos,

        bodegas: datos.bodegas,

        productos: datos.productos,

        // Solo muestra
        muestraMovimientos: datos.movimientos.slice(0, 5),

        // Verificación
        movimientosPreparados: datos.movimientos.length,
      },
    });
  } catch (error) {
    next(error);
  }
}

// ============================================================
// IMPORTAR ERP
// ============================================================
//
// ESTE ES EL ENDPOINT QUE SÍ ESCRIBE EN POSTGRESQL.
//
// Excel
//   ↓
// lectura
//   ↓
// validación
//   ↓
// preparación
//   ↓
// PostgreSQL
//
// ============================================================
//
// REGLA:
//
// Si NO existe el período:
//      guarda.
//
// Si existe y reemplazar=false:
//      responde 409.
//
// Si existe y reemplazar=true:
//      reemplaza snapshot.
//
// Si es exactamente el mismo archivo:
//      no vuelve a insertar.
//
// ============================================================

export async function importarExcelERP(req, res, next) {
  try {
    // ----------------------------------------------------------
    // 1. VALIDAR ARCHIVO
    // ----------------------------------------------------------

    if (!req.file) {
      return res.status(400).json({
        ok: false,
        mensaje: "No se recibió ningún archivo Excel.",
      });
    }

    // ----------------------------------------------------------
    // 2. LEER EXCEL
    // ----------------------------------------------------------

    const resultadoExcel = leerExcelERP(req.file.buffer, req.file.originalname);

    // ----------------------------------------------------------
    // 3. PREPARAR DATOS
    // ----------------------------------------------------------

    const datos = prepararImportacionERP({
      buffer: req.file.buffer,

      nombreArchivo: req.file.originalname,

      resultadoExcel,
    });

    // ----------------------------------------------------------
    // 4. LEER OPCIÓN DE REEMPLAZO
    // ----------------------------------------------------------
    //
    // Como el endpoint utiliza multipart/form-data,
    // req.body.reemplazar llegará normalmente como string.
    //
    // Ejemplos:
    //
    // "true"
    // "false"
    //
    // ----------------------------------------------------------

    const reemplazar =
      String(req.body?.reemplazar ?? "false").toLowerCase() === "true";

    // ----------------------------------------------------------
    // 5. GUARDAR
    // ----------------------------------------------------------

    const resultado = await guardarImportacionERP(datos, {
      reemplazar,
    });

    // ----------------------------------------------------------
    // 6. MISMO ARCHIVO YA EXISTENTE
    // ----------------------------------------------------------

    if (resultado.yaExistia && resultado.mismoArchivo) {
      return res.status(200).json({
        ok: true,

        yaExistia: true,

        mismoArchivo: true,

        reemplazo: false,

        mensaje:
          "Este mismo archivo ERP ya fue importado para este período. No se realizaron cambios.",

        datos: {
          // IMPORTANTE:
          // Prisma devuelve BigInt.
          // JSON no puede serializar BigInt.
          //
          // Lo convertimos únicamente al enviar
          // la respuesta HTTP.

          id: resultado.id?.toString(),

          organizacion: resultado.organizacion,

          periodo: {
            anio: resultado.anio,

            mes: resultado.mes,
          },

          archivo: resultado.nombreArchivo,

          totalMovimientos: resultado.totalMovimientos,

          estado: resultado.estado,
        },
      });
    }

    // ----------------------------------------------------------
    // 7. IMPORTACIÓN CORRECTA
    // ----------------------------------------------------------

    return res.status(resultado.reemplazo ? 200 : 201).json({
      ok: true,

      yaExistia: resultado.yaExistia,

      mismoArchivo: false,

      reemplazo: resultado.reemplazo,

      mensaje: resultado.reemplazo
        ? "La importación ERP anterior fue reemplazada correctamente."
        : "La importación ERP fue guardada correctamente.",

      datos: {
        // IMPORTANTE:
        // Convertir BigInt → String solamente
        // para la respuesta JSON.

        id: resultado.id?.toString(),

        organizacion: resultado.organizacion,

        periodo: {
          anio: resultado.anio,

          mes: resultado.mes,
        },

        archivo: resultado.nombreArchivo,

        totalMovimientos: resultado.totalMovimientos,

        totalProductos: resultado.totalProductos,

        totalBodegas: resultado.totalBodegas,

        estado: resultado.estado,
      },
    });
  } catch (error) {
    // ----------------------------------------------------------
    // IMPORTACIÓN EXISTENTE
    // ----------------------------------------------------------

    if (error instanceof ImportacionERPExistenteError) {
      return res.status(409).json({
        ok: false,

        codigo: "IMPORTACION_ERP_EXISTENTE",

        mensaje: "Ya existe una importación ERP para este período.",

        datos: {
          ...error.detalle,

          // IMPORTANTE:
          // error.detalle.id también es BigInt.

          id: error.detalle.id?.toString(),
        },
      });
    }

    next(error);
  }
}
