import XLSX from "xlsx";

// ============================================================
// NORMALIZAR TEXTO
// ============================================================

function normalizarTexto(valor) {
  if (valor === null || valor === undefined) {
    return "";
  }

  return String(valor).trim().replace(/\s+/g, " ").toUpperCase();
}

// ============================================================
// CONVERTIR VALORES NUMÉRICOS
// ============================================================

function convertirNumero(valor) {
  if (valor === null || valor === undefined || valor === "") {
    return 0;
  }

  if (typeof valor === "number") {
    return Number.isFinite(valor) ? valor : 0;
  }

  const texto = String(valor).trim().replace(/\s/g, "");

  if (!texto) {
    return 0;
  }

  if (texto.includes(",") && texto.includes(".")) {
    const ultimaComa = texto.lastIndexOf(",");
    const ultimoPunto = texto.lastIndexOf(".");

    if (ultimaComa > ultimoPunto) {
      return Number(texto.replace(/\./g, "").replace(",", ".")) || 0;
    }

    return Number(texto.replace(/,/g, "")) || 0;
  }

  if (texto.includes(",")) {
    return Number(texto.replace(",", ".")) || 0;
  }

  return Number(texto) || 0;
}

// ============================================================
// BUSCAR COLUMNA POR NOMBRE
// ============================================================

function buscarColumna(encabezados, nombres) {
  const nombresNormalizados = nombres.map(normalizarTexto);

  return encabezados.findIndex((encabezado) =>
    nombresNormalizados.includes(normalizarTexto(encabezado)),
  );
}

// ============================================================
// DETERMINAR SI UNA FILA TIENE INFORMACIÓN
// ============================================================

function filaTieneDatos(fila) {
  return fila.some(
    (valor) =>
      valor !== null && valor !== undefined && String(valor).trim() !== "",
  );
}

// ============================================================
// DETECTAR ENCABEZADO
// ============================================================

function detectarEncabezado(filas) {
  const columnasRequeridas = [
    "Familia de Producto",
    "Almacén",
    "Código Producto",
    "Producto",
    "Unidad de Medida",
    "Saldo Stock",
    "VALOR UNITARIO",
    "VALOR TOTAL",
  ];

  for (let indice = 0; indice < filas.length; indice++) {
    const fila = filas[indice];

    if (!filaTieneDatos(fila)) {
      continue;
    }

    const encabezados = fila.map(normalizarTexto);

    const cantidadEncontrada = columnasRequeridas.filter((columna) =>
      encabezados.includes(normalizarTexto(columna)),
    ).length;

    if (cantidadEncontrada >= 6) {
      return {
        indice,
        encabezados: fila,
      };
    }
  }

  return null;
}

// ============================================================
// LEER PRODUCTOS DE UNA HOJA
// ============================================================

function leerProductos({ filas, filaEncabezado, indices }) {
  const productos = [];
  const errores = [];

  for (let indice = filaEncabezado + 1; indice < filas.length; indice++) {
    const fila = filas[indice];

    if (!filaTieneDatos(fila)) {
      continue;
    }

    const codigo = fila[indices.codigoProducto];
    const nombre = fila[indices.producto];
    const almacen = fila[indices.almacen];

    const codigoTexto =
      codigo === null || codigo === undefined ? "" : String(codigo).trim();

    const nombreTexto =
      nombre === null || nombre === undefined ? "" : String(nombre).trim();

    const almacenTexto =
      almacen === null || almacen === undefined ? "" : String(almacen).trim();

    // --------------------------------------------------------
    // IGNORAR FILAS DE TOTALES
    // --------------------------------------------------------

    const codigoNormalizado = normalizarTexto(codigoTexto);

    const nombreNormalizado = normalizarTexto(nombreTexto);

    if (
      codigoNormalizado === "TOTAL" ||
      codigoNormalizado === "TOTALES" ||
      nombreNormalizado === "TOTAL INVENTARIO"
    ) {
      continue;
    }

    // --------------------------------------------------------
    // FILAS SIN INFORMACIÓN DE PRODUCTO
    // --------------------------------------------------------

    if (!codigoTexto && !nombreTexto && !almacenTexto) {
      continue;
    }

    // --------------------------------------------------------
    // VALIDACIONES
    // --------------------------------------------------------

    if (!codigoTexto) {
      errores.push({
        filaExcel: indice + 1,
        error: "Producto sin código.",
      });

      continue;
    }

    if (!almacenTexto) {
      errores.push({
        filaExcel: indice + 1,
        codigoProducto: codigoTexto,
        error: "Producto sin almacén.",
      });

      continue;
    }

    const familia = fila[indices.familiaProducto];

    const unidadMedida = fila[indices.unidadMedida];

    productos.push({
      filaExcel: indice + 1,

      almacen: almacenTexto,

      familiaProducto:
        familia === null || familia === undefined
          ? null
          : String(familia).trim(),

      codigoProducto: codigoTexto,

      nombreProducto: nombreTexto || null,

      unidadMedida:
        unidadMedida === null || unidadMedida === undefined
          ? null
          : String(unidadMedida).trim(),

      cantidad: convertirNumero(fila[indices.saldoStock]),

      valorUnitario: convertirNumero(fila[indices.valorUnitario]),

      valorTotal: convertirNumero(fila[indices.valorTotal]),
    });
  }

  return {
    productos,
    errores,
  };
}

// ============================================================
// ANALIZAR UNA HOJA
// ============================================================

function analizarHoja(nombreHoja, worksheet) {
  const filas = XLSX.utils.sheet_to_json(worksheet, {
    header: 1,
    defval: null,
    raw: true,
  });

  const filasNoVacias = filas.filter(filaTieneDatos);

  // ----------------------------------------------------------
  // HOJA VACÍA
  // ----------------------------------------------------------

  if (filasNoVacias.length === 0) {
    return {
      esTablaValorizado: false,
      motivo: "Hoja vacía.",
    };
  }

  // ----------------------------------------------------------
  // BUSCAR ENCABEZADO
  // ----------------------------------------------------------

  const encabezado = detectarEncabezado(filas);

  if (!encabezado) {
    return {
      esTablaValorizado: false,
      motivo: "No se encontró una tabla de valorizado.",
    };
  }

  const { indice: filaEncabezado, encabezados } = encabezado;

  // ----------------------------------------------------------
  // LOCALIZAR COLUMNAS
  // ----------------------------------------------------------

  const indices = {
    familiaProducto: buscarColumna(encabezados, ["Familia de Producto"]),

    almacen: buscarColumna(encabezados, ["Almacén", "Almacen"]),

    codigoProducto: buscarColumna(encabezados, [
      "Código Producto",
      "Codigo Producto",
    ]),

    producto: buscarColumna(encabezados, ["Producto"]),

    unidadMedida: buscarColumna(encabezados, [
      "Unidad de Medida",
      "Unidad Medida",
    ]),

    saldoStock: buscarColumna(encabezados, ["Saldo Stock", "Saldo de Stock"]),

    valorUnitario: buscarColumna(encabezados, [
      "VALOR UNITARIO",
      "Valor Unitario",
    ]),

    valorTotal: buscarColumna(encabezados, ["VALOR TOTAL", "Valor Total"]),
  };

  // ----------------------------------------------------------
  // VALIDAR COLUMNAS
  // ----------------------------------------------------------

  const columnasFaltantes = Object.entries(indices)
    .filter(([, indice]) => indice === -1)
    .map(([nombre]) => nombre);

  if (columnasFaltantes.length > 0) {
    return {
      esTablaValorizado: false,
      motivo: "La tabla no contiene todas las columnas requeridas.",
      filaEncabezado: filaEncabezado + 1,
      columnasFaltantes,
    };
  }

  // ----------------------------------------------------------
  // LEER PRODUCTOS
  // ----------------------------------------------------------

  const resultadoProductos = leerProductos({
    filas,
    filaEncabezado,
    indices,
  });

  const productos = resultadoProductos.productos;

  // ----------------------------------------------------------
  // AGRUPAR POR ALMACÉN
  //
  // IMPORTANTE:
  // El nombre de la hoja NO se utiliza para determinar
  // la bodega.
  // ----------------------------------------------------------

  const bodegasMap = new Map();

  for (const producto of productos) {
    const clave = normalizarTexto(producto.almacen);

    if (!bodegasMap.has(clave)) {
      bodegasMap.set(clave, {
        nombre: producto.almacen,
        productos: [],
      });
    }

    bodegasMap.get(clave).productos.push(producto);
  }

  // ----------------------------------------------------------
  // RESUMEN DE BODEGAS
  // ----------------------------------------------------------

  const bodegas = Array.from(bodegasMap.values()).map((bodega) => {
    const valorTotal = bodega.productos.reduce(
      (total, producto) => total + producto.valorTotal,
      0,
    );

    return {
      nombre: bodega.nombre,

      totalProductos: bodega.productos.length,

      valorTotal,
    };
  });

  // ----------------------------------------------------------
  // RESULTADO DE LA HOJA
  // ----------------------------------------------------------

  return {
    esTablaValorizado: true,

    nombreHoja,

    filaEncabezado: filaEncabezado + 1,

    columnas: {
      familiaProducto: indices.familiaProducto + 1,

      almacen: indices.almacen + 1,

      codigoProducto: indices.codigoProducto + 1,

      producto: indices.producto + 1,

      unidadMedida: indices.unidadMedida + 1,

      saldoStock: indices.saldoStock + 1,

      valorUnitario: indices.valorUnitario + 1,

      valorTotal: indices.valorTotal + 1,
    },

    totalProductos: productos.length,

    totalBodegas: bodegas.length,

    bodegas,

    errores: resultadoProductos.errores,

    productos,
  };
}

// ============================================================
// LEER EXCEL COMPLETO
// ============================================================

export function leerExcelValorizado(buffer, nombreArchivo = "") {
  if (!buffer) {
    throw new Error("No se recibió el archivo Excel Valorizado.");
  }

  const workbook = XLSX.read(buffer, {
    type: "buffer",
    cellDates: true,
    raw: true,
  });

  const hojas = [];

  const bodegasMap = new Map();

  let totalProductos = 0;
  let totalErrores = 0;

  // ==========================================================
  // RECORRER TODAS LAS HOJAS
  // ==========================================================

  for (const nombreHoja of workbook.SheetNames) {
    const worksheet = workbook.Sheets[nombreHoja];

    const resultado = analizarHoja(nombreHoja, worksheet);

    // --------------------------------------------------------
    // HOJA NO OPERATIVA
    // --------------------------------------------------------

    if (!resultado.esTablaValorizado) {
      hojas.push({
        nombreHoja,
        esTablaValorizado: false,
        motivo: resultado.motivo,
      });

      continue;
    }

    // --------------------------------------------------------
    // HOJA OPERATIVA
    // --------------------------------------------------------

    hojas.push(resultado);

    totalProductos += resultado.totalProductos;

    totalErrores += resultado.errores.length;

    // --------------------------------------------------------
    // ACUMULAR BODEGAS GLOBALES
    // --------------------------------------------------------

    for (const bodega of resultado.bodegas) {
      const clave = normalizarTexto(bodega.nombre);

      if (!bodegasMap.has(clave)) {
        bodegasMap.set(clave, {
          nombre: bodega.nombre,
          totalProductos: 0,
          valorTotal: 0,
          hojas: [],
        });
      }

      const bodegaGlobal = bodegasMap.get(clave);

      bodegaGlobal.totalProductos += bodega.totalProductos;

      bodegaGlobal.valorTotal += bodega.valorTotal;

      bodegaGlobal.hojas.push(nombreHoja);
    }
  }

  // ==========================================================
  // RESULTADO FINAL
  // ==========================================================

  return {
    archivo: nombreArchivo,

    totalHojas: workbook.SheetNames.length,

    hojasProcesadas: hojas.length,

    hojasValorizado: hojas.filter((hoja) => hoja.esTablaValorizado).length,

    hojasIgnoradas: hojas.filter((hoja) => !hoja.esTablaValorizado).length,

    totalProductos,

    totalBodegas: bodegasMap.size,

    totalErrores,

    bodegas: Array.from(bodegasMap.values()),

    hojas,
  };
}
