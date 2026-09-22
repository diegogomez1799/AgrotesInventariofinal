// ============================================================
// trazabilidadProductoService.js
// ============================================================
//
// SERVICIO FRONTEND DE TRAZABILIDAD DE PRODUCTO
//
// Consume:
//
// GET /api/control-analisis/trazabilidad-producto
//
// ============================================================

export async function obtenerTrazabilidadProducto({
  codigoProducto,
  anio,
  mes,
  bodegaId = "",
  pagina = 1,
  limite = 20,
}) {
  const codigo = String(codigoProducto ?? "").trim();

  if (!codigo) {
    throw new Error("Debes indicar un código de producto.");
  }

  if (!anio) {
    throw new Error("Debes indicar el año.");
  }

  if (!mes) {
    throw new Error("Debes indicar el mes.");
  }

  const parametros = new URLSearchParams();

  parametros.set("codigoProducto", codigo);
  parametros.set("anio", String(anio));
  parametros.set("mes", String(mes));
  parametros.set("pagina", String(pagina));
  parametros.set("limite", String(limite));

  if (
    bodegaId !== undefined &&
    bodegaId !== null &&
    String(bodegaId).trim() !== ""
  ) {
    parametros.set("bodegaId", String(bodegaId));
  }

  const respuesta = await fetch(
    `/api/control-analisis/trazabilidad-producto?${parametros.toString()}`,
  );

  let datos;

  try {
    datos = await respuesta.json();
  } catch {
    throw new Error(
      "El servidor devolvió una respuesta que no pudo ser interpretada.",
    );
  }

  if (!respuesta.ok || !datos.ok) {
    throw new Error(
      datos.mensaje || "No fue posible obtener la trazabilidad del producto.",
    );
  }

  return datos.datos ?? datos;
}
