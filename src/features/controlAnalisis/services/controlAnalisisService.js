// ============================================================
// controlAnalisisService.js
// ============================================================
//
// SERVICIO HTTP DEL MÓDULO CONTROL Y ANÁLISIS
//
// RESPONSABILIDADES:
//
// - Consumir endpoints del backend.
// - No contiene lógica visual.
// - No contiene cálculos de negocio.
//
// ============================================================

const API_BASE_URL = "/api";

// ============================================================
// MANEJAR RESPUESTA
// ============================================================

async function manejarRespuesta(response) {
  let data = null;

  try {
    data = await response.json();
  } catch {
    throw new Error("El servidor devolvió una respuesta que no es JSON.");
  }

  if (!response.ok || data?.ok === false) {
    throw new Error(
      data?.mensaje || "Ocurrió un error al consultar el servidor.",
    );
  }

  return data;
}

// ============================================================
// OBTENER BODEGAS VALORIZADO
// ============================================================

export async function obtenerBodegasValorizado() {
  const response = await fetch(`${API_BASE_URL}/valorizado/bodegas`, {
    method: "GET",
    headers: {
      Accept: "application/json",
    },
  });

  const data = await manejarRespuesta(response);

  return data.datos ?? [];
}

// ============================================================
// OBTENER PERÍODOS VALORIZADO
// ============================================================

export async function obtenerPeriodosValorizado() {
  const response = await fetch(`${API_BASE_URL}/valorizado/periodos`, {
    method: "GET",
    headers: {
      Accept: "application/json",
    },
  });

  const data = await manejarRespuesta(response);

  return data.datos ?? [];
}

// ============================================================
// OBTENER RESUMEN VALORIZADO
// ============================================================
//
// Sin bodega:
//
// /api/valorizado/resumen?anio=2026&mes=7
//
// Con bodega:
//
// /api/valorizado/resumen?bodegaId=9&anio=2026&mes=7
//
// ============================================================

export async function obtenerResumenValorizado({ anio, mes, bodegaId }) {
  const parametros = new URLSearchParams();

  parametros.set("anio", String(anio));
  parametros.set("mes", String(mes));

  if (bodegaId !== undefined && bodegaId !== null && bodegaId !== "") {
    parametros.set("bodegaId", String(bodegaId));
  }

  const response = await fetch(
    `${API_BASE_URL}/valorizado/resumen?${parametros.toString()}`,
    {
      method: "GET",
      headers: {
        Accept: "application/json",
      },
    },
  );

  return manejarRespuesta(response);
}

// ============================================================
// OBTENER RANKING VALORIZADO
// ============================================================

export async function obtenerRankingValorizado({
  bodegaId,
  anio,
  mes,
  ordenar = "valor",
  limite = 10,
}) {
  const parametros = new URLSearchParams();

  parametros.set("bodegaId", String(bodegaId));

  parametros.set("anio", String(anio));

  parametros.set("mes", String(mes));

  parametros.set("ordenar", String(ordenar));

  parametros.set("limite", String(limite));

  const response = await fetch(
    `${API_BASE_URL}/valorizado/ranking?${parametros.toString()}`,
    {
      method: "GET",
      headers: {
        Accept: "application/json",
      },
    },
  );

  return manejarRespuesta(response);
}

// ============================================================
// OBTENER COMPARACIÓN ERP VS VALORIZADO
// ============================================================
//
// Sin bodega:
//
// /api/control-analisis/comparacion?anio=2026&mes=7
//
// Con bodega:
//
// /api/control-analisis/comparacion?bodegaId=9&anio=2026&mes=7
//
// ============================================================

export async function obtenerComparacionErpValorizado({ anio, mes, bodegaId }) {
  const parametros = new URLSearchParams();

  parametros.set("anio", String(anio));

  parametros.set("mes", String(mes));

  if (bodegaId !== undefined && bodegaId !== null && bodegaId !== "") {
    parametros.set("bodegaId", String(bodegaId));
  }

  const response = await fetch(
    `${API_BASE_URL}/control-analisis/comparacion?${parametros.toString()}`,
    {
      method: "GET",
      headers: {
        Accept: "application/json",
      },
    },
  );

  return manejarRespuesta(response);
}
// ============================================================
// OBTENER EVOLUCIÓN HISTÓRICA ERP VS VALORIZADO
// ============================================================
//
// GET /api/control-analisis/evolucion-historica
//
// Ejemplo:
// /api/control-analisis/evolucion-historica?anios=2026,2027&bodegaId=9
//
// ============================================================

export async function obtenerEvolucionHistorica({ anios, bodegaId }) {
  const parametros = new URLSearchParams();

  parametros.set(
    "anios",
    (Array.isArray(anios) ? anios : [anios]).map(String).join(","),
  );

  if (bodegaId !== undefined && bodegaId !== null && bodegaId !== "") {
    parametros.set("bodegaId", String(bodegaId));
  }

  const response = await fetch(
    `${API_BASE_URL}/control-analisis/evolucion-historica?${parametros.toString()}`,
    {
      method: "GET",
      headers: {
        Accept: "application/json",
      },
    },
  );

  return manejarRespuesta(response);
}

// ============================================================
// PREPARAR IMPORTACIÓN VALORIZADO
// ============================================================
//
// POST /api/valorizado/importacion/preparar
//
// ============================================================

export async function prepararImportacionValorizado({ archivo, anio, mes }) {
  const formData = new FormData();

  formData.append("archivo", archivo);
  formData.append("anio", anio);
  formData.append("mes", mes);

  const respuesta = await fetch("/api/valorizado/importacion/preparar", {
    method: "POST",
    body: formData,
  });

  const datos = await respuesta.json();

  if (!respuesta.ok || !datos.ok) {
    throw new Error(
      datos.mensaje || "No fue posible preparar el archivo Valorizado.",
    );
  }

  return datos;
}

// ============================================================
// IMPORTAR VALORIZADO
// ============================================================
//
// POST /api/valorizado/importacion/importar
//
// ============================================================

export async function importarValorizado({
  archivo,
  anio,
  mes,
  reemplazar = false,
}) {
  const formData = new FormData();

  formData.append("archivo", archivo);
  formData.append("anio", anio);
  formData.append("mes", mes);
  formData.append("reemplazar", String(reemplazar));

  const respuesta = await fetch("/api/valorizado/importacion/importar", {
    method: "POST",
    body: formData,
  });

  const datos = await respuesta.json();

  // ==========================================================
  // IMPORTACIÓN EXISTENTE
  // ==========================================================

  if (
    respuesta.status === 409 &&
    datos.codigo === "IMPORTACION_VALORIZADO_EXISTENTE"
  ) {
    const error = new Error(
      datos.mensaje || "Ya existe una importación para este período.",
    );

    error.codigo = datos.codigo;
    error.detalle = datos.datos;

    throw error;
  }

  // ==========================================================
  // OTROS ERRORES
  // ==========================================================

  if (!respuesta.ok || !datos.ok) {
    throw new Error(
      datos.mensaje || "No fue posible importar el archivo Valorizado.",
    );
  }

  return datos;
}
// ============================================================
// PREPARAR IMPORTACIÓN ERP
// ============================================================
//
// POST /api/erp/importacion/preparar
//
// ============================================================

export async function prepararImportacionErp({ archivo }) {
  const formData = new FormData();

  formData.append("archivo", archivo);

  const respuesta = await fetch("/api/erp/importacion/preparar", {
    method: "POST",
    body: formData,
  });

  const datos = await respuesta.json();

  if (!respuesta.ok || !datos.ok) {
    throw new Error(datos.mensaje || "No fue posible preparar el archivo ERP.");
  }

  return datos;
}

// ============================================================
// IMPORTAR ERP
// ============================================================
//
// POST /api/erp/importacion/importar
//
// ============================================================

export async function importarErp({ archivo, reemplazar = false }) {
  const formData = new FormData();

  formData.append("archivo", archivo);

  formData.append("reemplazar", String(reemplazar));

  const respuesta = await fetch("/api/erp/importacion/importar", {
    method: "POST",
    body: formData,
  });

  const datos = await respuesta.json();

  // ==========================================================
  // IMPORTACIÓN EXISTENTE
  // ==========================================================

  if (
    respuesta.status === 409 &&
    datos.codigo === "IMPORTACION_ERP_EXISTENTE"
  ) {
    const error = new Error(
      datos.mensaje || "Ya existe una importación ERP para este período.",
    );

    error.codigo = datos.codigo;
    error.detalle = datos.datos;

    throw error;
  }

  // ==========================================================
  // OTROS ERRORES
  // ==========================================================

  if (!respuesta.ok || !datos.ok) {
    throw new Error(datos.mensaje || "No fue posible importar el archivo ERP.");
  }

  return datos;
}
