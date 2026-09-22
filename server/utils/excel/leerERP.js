import XLSX from "xlsx";

// ============================================================
// CONFIGURACIÓN
// ============================================================

const ENCABEZADOS_REQUERIDOS = [
  "Socio de Negocio",
  "Bodega",
  "Fecha Movimiento",
  "Número Documento Referencia",
  "Documento",
  "Código Producto",
  "Nombre",
  "Cantidad Inicial",
  "Cantidad Entrada",
  "Cantidad Salida",
  "Cantidad Acumulada",
  "Estado de Stock",
];

// ============================================================
// NORMALIZAR TEXTO
// ============================================================

function normalizarTexto(valor) {
  if (valor === null || valor === undefined) {
    return "";
  }

  return String(valor).trim().replace(/\s+/g, " ");
}

// ============================================================
// NORMALIZAR NÚMERO
// ============================================================

function normalizarNumero(valor) {
  if (valor === null || valor === undefined || valor === "") {
    return 0;
  }

  if (typeof valor === "number") {
    return valor;
  }

  const texto = String(valor).trim().replace(/\./g, "").replace(",", ".");

  const numero = Number(texto);

  return Number.isFinite(numero) ? numero : 0;
}

// ============================================================
// NORMALIZAR FECHA
// ============================================================

function normalizarFecha(valor) {
  if (!valor) {
    return null;
  }

  // ----------------------------------------------------------
  // Si XLSX ya entregó un objeto Date
  // ----------------------------------------------------------

  if (valor instanceof Date && !Number.isNaN(valor.getTime())) {
    return valor;
  }

  // ----------------------------------------------------------
  // Si viene como número serial de Excel
  // ----------------------------------------------------------

  if (typeof valor === "number") {
    const fecha = XLSX.SSF.parse_date_code(valor);

    if (fecha) {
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
  }

  // ----------------------------------------------------------
  // Si viene como texto
  // ----------------------------------------------------------

  const texto = normalizarTexto(valor);

  if (!texto) {
    return null;
  }

  // dd/mm/yyyy
  const match = texto.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);

  if (match) {
    const dia = Number(match[1]);
    const mes = Number(match[2]);
    const año = Number(match[3]);

    return new Date(Date.UTC(año, mes - 1, dia));
  }

  const fecha = new Date(texto);

  if (!Number.isNaN(fecha.getTime())) {
    return fecha;
  }

  return null;
}

// ============================================================
// FECHA YYYY-MM-DD
// ============================================================

function fechaISO(fecha) {
  if (!(fecha instanceof Date) || Number.isNaN(fecha.getTime())) {
    return null;
  }

  return fecha.toISOString().slice(0, 10);
}

// ============================================================
// NORMALIZAR ENCABEZADO
// ============================================================

function normalizarEncabezado(valor) {
  return normalizarTexto(valor)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

// ============================================================
// ENCONTRAR FILA DE ENCABEZADOS
// ============================================================

function encontrarEncabezados(filas) {
  const requeridos = ENCABEZADOS_REQUERIDOS.map(normalizarEncabezado);

  for (let i = 0; i < filas.length; i++) {
    const fila = filas[i];

    if (!Array.isArray(fila)) {
      continue;
    }

    const encabezados = fila.map(normalizarEncabezado);

    const encontrados = requeridos.filter((requerido) =>
      encabezados.includes(requerido),
    );

    // Necesitamos todos los encabezados
    if (encontrados.length === requeridos.length) {
      return {
        indice: i,
        fila: fila,
      };
    }
  }

  return null;
}

// ============================================================
// CREAR MAPA DE COLUMNAS
// ============================================================

function crearMapaColumnas(encabezados) {
  const mapa = {};

  encabezados.forEach((encabezado, indice) => {
    const normalizado = normalizarEncabezado(encabezado);

    mapa[normalizado] = indice;
  });

  return mapa;
}

// ============================================================
// BUSCAR COLUMNA
// ============================================================

function columna(mapa, nombre) {
  const clave = normalizarEncabezado(nombre);

  return mapa[clave];
}

// ============================================================
// LEER PARÁMETROS DEL ERP
// ============================================================

function leerParametros(filas) {
  const parametros = {
    grupoEmpresarial: null,
    organizacion: null,
    fechaInicio: null,
    fechaFin: null,
    usuario: null,
  };

  for (const fila of filas) {
    if (!Array.isArray(fila)) {
      continue;
    }

    const etiqueta = normalizarTexto(fila[1]);
    const valor = normalizarTexto(fila[3]);

    if (!etiqueta) {
      continue;
    }

    switch (normalizarEncabezado(etiqueta)) {
      case "grupo empresarial":
        parametros.grupoEmpresarial = valor;
        break;

      case "organizacion":
        parametros.organizacion = valor;
        break;

      case "fecha movimiento": {
        const partes = valor.split("-");

        if (partes.length === 2) {
          parametros.fechaInicio = partes[0].trim();
          parametros.fechaFin = partes[1].trim();
        }

        break;
      }

      case "usuario":
        parametros.usuario = valor;
        break;
    }
  }

  return parametros;
}

// ============================================================
// NORMALIZAR MOVIMIENTO
// ============================================================

function normalizarMovimiento(fila, mapa, numeroFilaERP) {
  const get = (nombre) => {
    const indice = columna(mapa, nombre);

    if (indice === undefined) {
      return null;
    }

    return fila[indice];
  };

  const fecha = normalizarFecha(get("Fecha Movimiento"));

  const movimiento = {
    socioNegocio: normalizarTexto(get("Socio de Negocio")),

    bodega: normalizarTexto(get("Bodega")),

    fechaMovimiento: fecha,

    fecha: fechaISO(fecha),

    numeroDocumentoReferencia: normalizarTexto(
      get("Número Documento Referencia"),
    ),

    documento: normalizarTexto(get("Documento")),

    codigoProducto: normalizarTexto(get("Código Producto")),

    nombreProducto: normalizarTexto(get("Nombre")),

    cantidadInicial: normalizarNumero(get("Cantidad Inicial")),

    cantidadEntrada: normalizarNumero(get("Cantidad Entrada")),

    cantidadSalida: normalizarNumero(get("Cantidad Salida")),

    cantidadAcumulada: normalizarNumero(get("Cantidad Acumulada")),

    estadoStock: normalizarTexto(get("Estado de Stock")),

    // --------------------------------------------------------
    // Fila original del ERP
    // --------------------------------------------------------

    _filaERP: numeroFilaERP,
  };

  return movimiento;
}

// ============================================================
// VALIDAR MOVIMIENTO
// ============================================================

function movimientoValido(movimiento) {
  // Una fila completamente vacía no es movimiento
  if (
    !movimiento.bodega &&
    !movimiento.codigoProducto &&
    !movimiento.documento &&
    !movimiento.numeroDocumentoReferencia
  ) {
    return false;
  }

  return true;
}

// ============================================================
// LEER UNA HOJA
// ============================================================

function leerHoja(nombreHoja, hoja) {
  const filas = XLSX.utils.sheet_to_json(hoja, {
    header: 1,
    defval: "",
    raw: true,
    blankrows: true,
  });

  const encabezadosEncontrados = encontrarEncabezados(filas);

  if (!encabezadosEncontrados) {
    return {
      nombre: nombreHoja,
      filasOriginales: filas.length,

      encabezadosEncontrados: false,

      filaEncabezados: null,

      encabezados: [],

      parametros: leerParametros(filas),

      movimientos: [],

      totalMovimientos: 0,

      error: "No se encontraron todos los encabezados requeridos.",
    };
  }

  const indiceEncabezado = encabezadosEncontrados.indice;

  const encabezados = encabezadosEncontrados.fila;

  const mapa = crearMapaColumnas(encabezados);

  const parametros = leerParametros(filas);

  const movimientos = [];

  // ----------------------------------------------------------
  // Las filas de movimientos comienzan después
  // del encabezado
  // ----------------------------------------------------------

  for (let i = indiceEncabezado + 1; i < filas.length; i++) {
    const fila = filas[i];

    if (!Array.isArray(fila)) {
      continue;
    }

    const movimiento = normalizarMovimiento(fila, mapa, i + 1);

    if (!movimientoValido(movimiento)) {
      continue;
    }

    movimientos.push(movimiento);
  }

  return {
    nombre: nombreHoja,

    filasOriginales: filas.length,

    encabezadosEncontrados: true,

    // Excel usa índice humano: fila 5
    filaEncabezados: indiceEncabezado + 1,

    encabezados,

    parametros,

    movimientos,

    totalMovimientos: movimientos.length,
  };
}

// ============================================================
// LEER ERP COMPLETO
// ============================================================

export function leerExcelERP(buffer) {
  if (!buffer) {
    throw new Error("No se recibió el contenido del archivo Excel.");
  }

  // ----------------------------------------------------------
  // Leer workbook
  // ----------------------------------------------------------

  const workbook = XLSX.read(buffer, {
    type: "buffer",

    cellDates: true,

    raw: true,
  });

  const hojas = workbook.SheetNames;

  const datos = [];

  // ----------------------------------------------------------
  // Leer todas las hojas
  // ----------------------------------------------------------

  for (const nombreHoja of hojas) {
    const hoja = workbook.Sheets[nombreHoja];

    if (!hoja) {
      continue;
    }

    const resultado = leerHoja(nombreHoja, hoja);

    datos.push(resultado);
  }

  // ----------------------------------------------------------
  // Totales
  // ----------------------------------------------------------

  const totalMovimientos = datos.reduce(
    (total, hoja) => total + hoja.totalMovimientos,
    0,
  );

  return {
    hojas,

    totalHojas: hojas.length,

    totalMovimientos,

    datos,
  };
}
