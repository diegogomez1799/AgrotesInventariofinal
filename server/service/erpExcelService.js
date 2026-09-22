import * as XLSX from "xlsx";

/**
 * Convierte cualquier valor a texto.
 * Los códigos de producto SIEMPRE se conservan como string.
 */
function convertirTexto(valor) {
  if (valor === null || valor === undefined) {
    return "";
  }

  return String(valor).trim();
}

/**
 * Convierte valores numéricos del Excel.
 */
function convertirNumero(valor) {
  if (valor === null || valor === undefined || valor === "") {
    return 0;
  }

  if (typeof valor === "number") {
    return Number.isFinite(valor) ? valor : 0;
  }

  const texto = String(valor).trim().replace(/\s/g, "").replace(",", ".");

  const numero = Number(texto);

  return Number.isFinite(numero) ? numero : 0;
}

/**
 * Convierte fechas de Excel.
 */
function convertirFecha(valor) {
  if (!valor) {
    return null;
  }

  if (valor instanceof Date && !Number.isNaN(valor.getTime())) {
    return valor;
  }

  if (typeof valor === "number") {
    const fecha = XLSX.SSF.parse_date_code(valor);

    if (!fecha) {
      return null;
    }

    return new Date(
      Date.UTC(
        fecha.y,
        fecha.m - 1,
        fecha.d,
        fecha.H || 0,
        fecha.M || 0,
        fecha.S || 0,
      ),
    );
  }

  const texto = String(valor).trim();

  if (!texto) {
    return null;
  }

  /*
   * Formato DD/MM/YYYY
   */
  const coincidencia = texto.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);

  if (coincidencia) {
    const [, dia, mes, anio] = coincidencia;

    return new Date(Date.UTC(Number(anio), Number(mes) - 1, Number(dia)));
  }

  const fechaDirecta = new Date(texto);

  if (!Number.isNaN(fechaDirecta.getTime())) {
    return fechaDirecta;
  }

  return null;
}

/**
 * Normaliza textos para poder compararlos
 * sin depender de mayúsculas/minúsculas
 * ni acentos.
 */
function normalizarTexto(valor) {
  return convertirTexto(valor)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

/**
 * Busca una etiqueta de metadata en TODAS
 * las celdas de las primeras filas.
 *
 * No depende de:
 * - fila exacta
 * - columna exacta
 *
 * Ejemplo:
 *
 * B2 = Organización
 * C2 = =
 * D2 = AGROPECUARIA EL TESORO S.A.S.
 *
 * Si mañana pasa a:
 *
 * A4 = Organización
 * B4 = =
 * C4 = AGROPECUARIA EL TESORO S.A.S.
 *
 * seguirá funcionando.
 */
function obtenerMetadata(matriz, etiquetas) {
  const etiquetasNormalizadas = etiquetas.map(normalizarTexto);

  /*
   * La metadata está en la zona superior
   * del reporte, antes de los encabezados.
   *
   * No necesitamos recorrer miles de filas.
   */
  const limite = Math.min(matriz.length, 30);

  for (let filaIndex = 0; filaIndex < limite; filaIndex++) {
    const fila = matriz[filaIndex] || [];

    for (let columnaIndex = 0; columnaIndex < fila.length; columnaIndex++) {
      const celda = normalizarTexto(fila[columnaIndex]);

      if (!etiquetasNormalizadas.includes(celda)) {
        continue;
      }

      /*
       * Encontramos la etiqueta.
       *
       * Ahora buscamos el siguiente valor
       * útil de la misma fila.
       *
       * Se ignoran operadores como:
       * =
       * between
       * :
       */
      for (
        let siguiente = columnaIndex + 1;
        siguiente < fila.length;
        siguiente++
      ) {
        const valor = convertirTexto(fila[siguiente]);

        if (!valor) {
          continue;
        }

        const valorNormalizado = normalizarTexto(valor);

        if (
          valorNormalizado === "=" ||
          valorNormalizado === "between" ||
          valorNormalizado === ":"
        ) {
          continue;
        }

        return valor;
      }
    }
  }

  return "";
}

/**
 * Busca una columna por nombre.
 *
 * No importa en qué posición esté.
 */
function buscarColumna(encabezados, nombresPosibles) {
  const nombres = Array.isArray(nombresPosibles)
    ? nombresPosibles
    : [nombresPosibles];

  const objetivos = nombres.map(normalizarTexto);

  const indice = encabezados.findIndex((encabezado) =>
    objetivos.includes(normalizarTexto(encabezado)),
  );

  return indice;
}

/**
 * Encuentra dinámicamente la fila de encabezados.
 *
 * No depende de que sea la fila 6.
 */
function encontrarFilaEncabezados(matriz) {
  const columnasNecesarias = [
    ["Bodega"],
    ["Fecha Movimiento"],
    ["Código Producto", "Codigo Producto"],
    ["Nombre"],
    ["Cantidad Acumulada"],
  ];

  for (let filaIndex = 0; filaIndex < matriz.length; filaIndex++) {
    const fila = matriz[filaIndex] || [];

    let coincidencias = 0;

    for (const nombres of columnasNecesarias) {
      const existe = fila.some((celda) =>
        nombres.some(
          (nombre) => normalizarTexto(celda) === normalizarTexto(nombre),
        ),
      );

      if (existe) {
        coincidencias++;
      }
    }

    /*
     * Necesitamos encontrar todas
     * las columnas fundamentales.
     */
    if (coincidencias === columnasNecesarias.length) {
      return filaIndex;
    }
  }

  return -1;
}

/**
 * Lee el Excel ERP.
 *
 * IMPORTANTE:
 * Esta función NO modifica PostgreSQL.
 */
export function leerExcelERP(buffer, nombreArchivo = "") {
  if (!buffer) {
    throw new Error("No se recibió el archivo Excel.");
  }

  const workbook = XLSX.read(buffer, {
    type: "buffer",

    /*
     * Necesitamos fechas como Date
     * cuando Excel realmente las almacena
     * como fecha.
     */
    cellDates: true,

    raw: true,
  });

  if (!workbook.SheetNames.length) {
    throw new Error("El archivo Excel no contiene hojas.");
  }

  /*
   * Para este reporte ERP utilizamos
   * la primera hoja.
   */
  const nombreHoja = workbook.SheetNames[0];

  const worksheet = workbook.Sheets[nombreHoja];

  if (!worksheet) {
    throw new Error(`No se pudo leer la hoja "${nombreHoja}".`);
  }

  const matriz = XLSX.utils.sheet_to_json(worksheet, {
    header: 1,
    defval: "",
    raw: true,
  });

  if (!matriz.length) {
    throw new Error("La hoja Excel está vacía.");
  }

  /*
   * ========================================
   * METADATA
   * ========================================
   *
   * Se busca por nombre, no por posición.
   */

  const grupoEmpresarial = obtenerMetadata(matriz, ["Grupo Empresarial"]);

  const organizacion = obtenerMetadata(matriz, [
    "Organización",
    "Organizacion",
  ]);

  const fechaMovimiento = obtenerMetadata(matriz, ["Fecha Movimiento"]);

  const estadoStock = obtenerMetadata(matriz, [
    "Estado de Stock",
    "Estado Stock",
  ]);

  const usuario = obtenerMetadata(matriz, ["Usuario"]);

  /*
   * ========================================
   * FILA DE ENCABEZADOS
   * ========================================
   */

  const indiceEncabezado = encontrarFilaEncabezados(matriz);

  if (indiceEncabezado === -1) {
    throw new Error("No se encontró la fila de encabezados del reporte ERP.");
  }

  const encabezados = matriz[indiceEncabezado].map(convertirTexto);

  /*
   * ========================================
   * COLUMNAS DINÁMICAS
   * ========================================
   *
   * Nunca asumimos:
   * Código Producto = columna F
   * Bodega = columna B
   * etc.
   *
   * Las buscamos por nombre.
   */

  const indiceSocio = buscarColumna(encabezados, ["Socio de Negocio"]);

  const indiceBodega = buscarColumna(encabezados, ["Bodega"]);

  const indiceFecha = buscarColumna(encabezados, ["Fecha Movimiento"]);

  const indiceReferencia = buscarColumna(encabezados, [
    "Número Documento Referencia",
    "Numero Documento Referencia",
  ]);

  const indiceDocumento = buscarColumna(encabezados, ["Documento"]);

  const indiceCodigo = buscarColumna(encabezados, [
    "Código Producto",
    "Codigo Producto",
  ]);

  const indiceNombre = buscarColumna(encabezados, ["Nombre"]);

  const indiceInicial = buscarColumna(encabezados, ["Cantidad Inicial"]);

  const indiceEntrada = buscarColumna(encabezados, ["Cantidad Entrada"]);

  const indiceSalida = buscarColumna(encabezados, ["Cantidad Salida"]);

  const indiceAcumulada = buscarColumna(encabezados, ["Cantidad Acumulada"]);

  const indiceEstado = buscarColumna(encabezados, [
    "Estado de Stock",
    "Estado Stock",
  ]);

  /*
   * ========================================
   * VALIDACIÓN
   * ========================================
   */

  const columnasFaltantes = [];

  if (indiceBodega === -1) {
    columnasFaltantes.push("Bodega");
  }

  if (indiceFecha === -1) {
    columnasFaltantes.push("Fecha Movimiento");
  }

  if (indiceCodigo === -1) {
    columnasFaltantes.push("Código Producto");
  }

  if (indiceNombre === -1) {
    columnasFaltantes.push("Nombre");
  }

  if (indiceInicial === -1) {
    columnasFaltantes.push("Cantidad Inicial");
  }

  if (indiceEntrada === -1) {
    columnasFaltantes.push("Cantidad Entrada");
  }

  if (indiceSalida === -1) {
    columnasFaltantes.push("Cantidad Salida");
  }

  if (indiceAcumulada === -1) {
    columnasFaltantes.push("Cantidad Acumulada");
  }

  if (columnasFaltantes.length) {
    throw new Error(
      `Faltan columnas requeridas: ${columnasFaltantes.join(", ")}`,
    );
  }

  /*
   * ========================================
   * LECTURA DE MOVIMIENTOS
   * ========================================
   */

  const movimientos = [];

  const bodegas = new Set();

  const productos = new Set();

  let filasVacias = 0;

  let filasInvalidas = 0;

  for (let i = indiceEncabezado + 1; i < matriz.length; i++) {
    const fila = matriz[i] || [];

    const filaTexto = fila.map(convertirTexto);

    const estaVacia = filaTexto.every((valor) => valor === "");

    if (estaVacia) {
      filasVacias++;
      continue;
    }

    const bodega = convertirTexto(fila[indiceBodega]);

    const codigoProducto = convertirTexto(fila[indiceCodigo]);

    const nombreProducto = convertirTexto(fila[indiceNombre]);

    const fecha = convertirFecha(fila[indiceFecha]);

    /*
     * Una fila sin bodega o código
     * no puede convertirse en movimiento.
     */
    if (!bodega || !codigoProducto) {
      filasInvalidas++;
      continue;
    }

    bodegas.add(bodega);

    productos.add(codigoProducto);

    movimientos.push({
      filaExcel: i + 1,

      socioNegocio: indiceSocio >= 0 ? convertirTexto(fila[indiceSocio]) : null,

      bodega,

      fechaMovimiento: fecha,

      numeroDocumentoReferencia:
        indiceReferencia >= 0 ? convertirTexto(fila[indiceReferencia]) : null,

      documento:
        indiceDocumento >= 0 ? convertirTexto(fila[indiceDocumento]) : null,

      codigoProducto,

      nombreProducto,

      cantidadInicial: convertirNumero(fila[indiceInicial]),

      cantidadEntrada: convertirNumero(fila[indiceEntrada]),

      cantidadSalida: convertirNumero(fila[indiceSalida]),

      cantidadAcumulada: convertirNumero(fila[indiceAcumulada]),

      estadoStock:
        indiceEstado >= 0 ? convertirTexto(fila[indiceEstado]) : estadoStock,
    });
  }

  /*
   * ========================================
   * FECHAS DEL MOVIMIENTO
   * ========================================
   */

  const fechas = movimientos
    .map((movimiento) => movimiento.fechaMovimiento)
    .filter(Boolean)
    .sort((a, b) => a - b);

  /*
   * ========================================
   * RESULTADO
   * ========================================
   */

  return {
    archivo: nombreArchivo,

    hoja: nombreHoja,

    metadata: {
      grupoEmpresarial,

      organizacion,

      fechaMovimiento,

      estadoStock,

      usuario,
    },

    resumen: {
      totalFilasExcel: matriz.length,

      filaEncabezado: indiceEncabezado + 1,

      totalMovimientos: movimientos.length,

      filasVacias,

      filasInvalidas,

      totalBodegas: bodegas.size,

      totalProductos: productos.size,

      fechaMinima: fechas.length ? fechas[0] : null,

      fechaMaxima: fechas.length ? fechas[fechas.length - 1] : null,
    },

    bodegas: [...bodegas].sort(),

    productos: [...productos].sort(),

    /*
     * Los movimientos quedan disponibles
     * para el proceso de importación posterior.
     */
    movimientos,
  };
}
