import { leerExcelERP } from "../service/erpExcelService.js";

import { prepararImportacionERP } from "../service/erpImportacionService.js";

// ============================================================
// ANALIZAR EXCEL ERP
// ============================================================

export async function analizarExcelERP(req, res, next) {
  try {
    // ----------------------------------------------------------
    // VALIDAR ARCHIVO
    // ----------------------------------------------------------

    if (!req.file) {
      return res.status(400).json({
        ok: false,
        mensaje: "No se recibió ningún archivo Excel.",
      });
    }

    // ----------------------------------------------------------
    // LEER EXCEL
    // ----------------------------------------------------------

    const resultadoExcel = leerExcelERP(req.file.buffer, req.file.originalname);

    // ----------------------------------------------------------
    // PREPARAR IMPORTACIÓN
    //
    // IMPORTANTE:
    // Esta función NO escribe en PostgreSQL.
    // Solamente valida y prepara los datos.
    // ----------------------------------------------------------

    const datosPreparados = prepararImportacionERP({
      buffer: req.file.buffer,
      nombreArchivo: req.file.originalname,
      resultadoExcel,
    });

    // ----------------------------------------------------------
    // RESPUESTA DE PRUEBA
    //
    // NO devolvemos los 6.269 movimientos completos porque
    // esto haría innecesariamente enorme la respuesta HTTP.
    //
    // Los movimientos sí fueron procesados y permanecen
    // disponibles internamente dentro de datosPreparados.
    // ----------------------------------------------------------

    return res.json({
      ok: true,

      mensaje: "Excel ERP analizado, validado y preparado correctamente.",

      datos: {
        archivo: datosPreparados.archivo,

        hashArchivo: datosPreparados.hashArchivo,

        organizacion: datosPreparados.organizacion,

        periodo: {
          anio: datosPreparados.anio,

          mes: datosPreparados.mes,

          fechaInicio: datosPreparados.fechaInicio,

          fechaFin: datosPreparados.fechaFin,
        },

        metadata: resultadoExcel.metadata,

        resumen: {
          totalFilasExcel: resultadoExcel.resumen.totalFilasExcel,

          filaEncabezado: resultadoExcel.resumen.filaEncabezado,

          totalMovimientos: datosPreparados.totalFilas,

          filasVacias: resultadoExcel.resumen.filasVacias,

          filasInvalidas: resultadoExcel.resumen.filasInvalidas,

          totalBodegas: datosPreparados.totalBodegas,

          totalProductos: datosPreparados.totalProductos,
        },

        bodegas: datosPreparados.bodegas,

        productos: datosPreparados.productos,

        /*
         * Muestra de movimientos solamente para comprobar
         * que la preparación conserva la estructura correcta.
         */
        muestraMovimientos: datosPreparados.movimientos.slice(0, 5),

        /*
         * Control interno:
         * cantidad total de movimientos preparados.
         */
        movimientosPreparados: datosPreparados.movimientos.length,
      },
    });
  } catch (error) {
    next(error);
  }
}
