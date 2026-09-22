import crypto from "node:crypto";

// ============================================================
// CALCULAR HASH DEL ARCHIVO
// ============================================================

export function calcularHashArchivo(buffer) {
  if (!buffer) {
    throw new Error("No se recibió el archivo.");
  }

  return crypto.createHash("sha256").update(buffer).digest("hex");
}

// ============================================================
// VALIDAR PERÍODO
// ============================================================
//
// IMPORTANTE:
// El período del Valorizado viene del FRONT.
//
// NO se obtiene del nombre del archivo.
// NO se obtiene de las hojas.
// NO se obtiene de las fechas del Excel.
//
// ============================================================

export function validarPeriodo(anio, mes) {
  const anioNumero = Number(anio);

  const mesNumero = Number(mes);

  if (!Number.isInteger(anioNumero) || anioNumero < 2000 || anioNumero > 2100) {
    throw new Error(`El año del Valorizado no es válido: ${anio}`);
  }

  if (!Number.isInteger(mesNumero) || mesNumero < 1 || mesNumero > 12) {
    throw new Error(`El mes del Valorizado no es válido: ${mes}`);
  }

  return {
    anio: anioNumero,
    mes: mesNumero,
  };
}

// ============================================================
// VALIDAR ARCHIVO
// ============================================================

export function validarArchivo(nombreArchivo) {
  if (nombreArchivo === null || nombreArchivo === undefined) {
    throw new Error("El nombre del archivo Valorizado es obligatorio.");
  }

  const archivo = String(nombreArchivo).trim();

  if (!archivo) {
    throw new Error("El nombre del archivo Valorizado es obligatorio.");
  }

  return archivo;
}

// ============================================================
// VALIDAR RESULTADO DEL EXCEL
// ============================================================

export function validarResultadoExcel(resultadoExcel) {
  if (!resultadoExcel) {
    throw new Error(
      "No se recibió el resultado del análisis del Excel Valorizado.",
    );
  }

  if (
    !Number.isInteger(resultadoExcel.totalHojas) ||
    resultadoExcel.totalHojas <= 0
  ) {
    throw new Error("El Excel Valorizado no contiene hojas válidas.");
  }

  if (
    !Number.isInteger(resultadoExcel.hojasValorizado) ||
    resultadoExcel.hojasValorizado <= 0
  ) {
    throw new Error("El Excel Valorizado no contiene tablas de valorizado.");
  }

  if (!Array.isArray(resultadoExcel.hojas)) {
    throw new Error(
      "El resultado del Excel Valorizado no contiene las hojas analizadas.",
    );
  }

  if (resultadoExcel.hojas.length === 0) {
    throw new Error("No se encontraron hojas para importar.");
  }

  if (!Array.isArray(resultadoExcel.bodegas)) {
    throw new Error(
      "El resultado del Excel Valorizado no contiene las bodegas.",
    );
  }

  return true;
}

// ============================================================
// VALIDAR BODEGAS
// ============================================================

export function validarBodegas(resultadoExcel) {
  const bodegas = resultadoExcel.bodegas;

  if (!Array.isArray(bodegas) || bodegas.length === 0) {
    throw new Error("El Excel Valorizado no contiene bodegas.");
  }

  const nombres = new Set();

  for (const bodega of bodegas) {
    const nombre =
      bodega?.nombre === null || bodega?.nombre === undefined
        ? ""
        : String(bodega.nombre).trim();

    if (!nombre) {
      throw new Error("Se encontró una bodega sin nombre.");
    }

    const clave = nombre.replace(/\s+/g, " ").toUpperCase();

    if (nombres.has(clave)) {
      throw new Error(
        `La bodega "${nombre}" aparece duplicada en el resultado del Excel.`,
      );
    }

    nombres.add(clave);
  }

  return true;
}

// ============================================================
// VALIDAR PRODUCTOS
// ============================================================

export function validarProductos(resultadoExcel) {
  let totalProductos = 0;

  for (const hoja of resultadoExcel.hojas) {
    // --------------------------------------------------------
    // Solo procesamos tablas reales de Valorizado.
    // --------------------------------------------------------

    if (!hoja.esTablaValorizado) {
      continue;
    }

    if (!Array.isArray(hoja.productos)) {
      throw new Error(
        `La hoja "${hoja.nombreHoja}" no contiene productos válidos.`,
      );
    }

    for (const producto of hoja.productos) {
      totalProductos++;

      // ------------------------------------------------------
      // CÓDIGO
      // ------------------------------------------------------

      const codigo =
        producto?.codigoProducto === null ||
        producto?.codigoProducto === undefined
          ? ""
          : String(producto.codigoProducto).trim();

      if (!codigo) {
        throw new Error(
          `La hoja "${hoja.nombreHoja}" contiene un producto sin código.`,
        );
      }

      // ------------------------------------------------------
      // ALMACÉN
      // ------------------------------------------------------
      //
      // Este valor viene del campo "Almacén"
      // del Excel.
      //
      // Nunca usamos nombreHoja.
      //
      // ------------------------------------------------------

      const almacen =
        producto?.almacen === null || producto?.almacen === undefined
          ? ""
          : String(producto.almacen).trim();

      if (!almacen) {
        throw new Error(`El producto ${codigo} no tiene almacén.`);
      }

      // ------------------------------------------------------
      // VALORES NUMÉRICOS
      // ------------------------------------------------------

      const cantidad = Number(producto.cantidad);

      const valorUnitario = Number(producto.valorUnitario);

      const valorTotal = Number(producto.valorTotal);

      if (!Number.isFinite(cantidad)) {
        throw new Error(
          `El producto ${codigo} contiene una cantidad inválida.`,
        );
      }

      if (!Number.isFinite(valorUnitario)) {
        throw new Error(
          `El producto ${codigo} contiene un valor unitario inválido.`,
        );
      }

      if (!Number.isFinite(valorTotal)) {
        throw new Error(
          `El producto ${codigo} contiene un valor total inválido.`,
        );
      }
    }
  }

  if (totalProductos === 0) {
    throw new Error("El Excel Valorizado no contiene productos.");
  }

  return true;
}

// ============================================================
// VALIDAR ERRORES DEL PARSER
// ============================================================

export function validarErroresExcel(resultadoExcel) {
  const totalErrores = Number(resultadoExcel.totalErrores ?? 0);

  if (totalErrores > 0) {
    const errores = [];

    for (const hoja of resultadoExcel.hojas ?? []) {
      if (!Array.isArray(hoja.errores)) {
        continue;
      }

      for (const error of hoja.errores) {
        errores.push({
          hoja: hoja.nombreHoja,

          ...error,
        });

        if (errores.length >= 20) {
          break;
        }
      }

      if (errores.length >= 20) {
        break;
      }
    }

    throw new Error(
      `El Excel Valorizado contiene ${totalErrores} errores. ${JSON.stringify(
        errores,
      )}`,
    );
  }

  return true;
}

// ============================================================
// PREPARAR IMPORTACIÓN VALORIZADO
// ============================================================
//
// Esta función:
// 1. Valida archivo.
// 2. Valida período enviado por Front.
// 3. Valida resultado del parser.
// 4. Valida bodegas.
// 5. Valida productos.
// 6. Valida errores del Excel.
// 7. Calcula hash.
// 8. Devuelve TODOS los datos necesarios para persistencia.
//
// IMPORTANTE:
// Aquí NO se escribe nada en PostgreSQL.
//
// ============================================================

export function prepararImportacionValorizado({
  buffer,
  nombreArchivo,
  anio,
  mes,
  resultadoExcel,
}) {
  // ==========================================================
  // ARCHIVO
  // ==========================================================

  if (!buffer) {
    throw new Error("No se recibió el archivo Valorizado.");
  }

  const archivo = validarArchivo(nombreArchivo);

  // ==========================================================
  // PERÍODO DESDE FRONT
  // ==========================================================

  const periodo = validarPeriodo(anio, mes);

  // ==========================================================
  // VALIDACIONES
  // ==========================================================

  validarResultadoExcel(resultadoExcel);

  validarErroresExcel(resultadoExcel);

  validarBodegas(resultadoExcel);

  validarProductos(resultadoExcel);

  // ==========================================================
  // PRODUCTOS
  // ==========================================================

  const productos = resultadoExcel.hojas
    .filter((hoja) => hoja.esTablaValorizado)
    .flatMap((hoja) => hoja.productos);

  // ==========================================================
  // RESULTADO FINAL
  // ==========================================================

  return {
    archivo,

    hashArchivo: calcularHashArchivo(buffer),

    anio: periodo.anio,

    mes: periodo.mes,

    totalFilas: productos.length,

    totalBodegas: resultadoExcel.bodegas?.length ?? 0,

    totalProductos: productos.length,

    bodegas: resultadoExcel.bodegas,

    hojas: resultadoExcel.hojas,

    productos,
  };
}
