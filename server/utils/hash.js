import crypto from "crypto";

/**
 * Normaliza un valor para que pequeñas diferencias
 * de formato no produzcan hashes diferentes.
 */
function normalizarValor(valor) {
  if (valor === null || valor === undefined) {
    return "";
  }

  return String(valor).trim().replace(/\s+/g, " ").toUpperCase();
}

/**
 * Convierte una cantidad a una representación estable.
 */
function normalizarCantidad(valor) {
  if (valor === null || valor === undefined || valor === "") {
    return "0";
  }

  const numero = Number(valor);

  if (Number.isNaN(numero)) {
    return normalizarValor(valor);
  }

  return numero.toString();
}

/**
 * Construye la información que identifica un movimiento.
 *
 * IMPORTANTE:
 * El número de documento por sí solo NO identifica
 * necesariamente un movimiento porque un documento
 * puede contener varios productos.
 */
function construirClaveMovimiento(movimiento) {
  const datos = [
    normalizarValor(movimiento.organizacion),

    normalizarValor(movimiento.bodega),

    normalizarValor(movimiento.fechaMovimiento),

    normalizarValor(movimiento.numeroDocumentoReferencia),

    normalizarValor(movimiento.documento),

    normalizarValor(movimiento.codigoProducto),

    normalizarValor(movimiento.nombreProducto),

    normalizarCantidad(movimiento.cantidadInicial),

    normalizarCantidad(movimiento.cantidadEntrada),

    normalizarCantidad(movimiento.cantidadSalida),

    normalizarCantidad(movimiento.cantidadAcumulada),

    normalizarValor(movimiento.estadoStock),
  ];

  return datos.join("|");
}

/**
 * Genera un SHA-256 para un movimiento del ERP.
 */
export function generarHashMovimiento(movimiento) {
  const clave = construirClaveMovimiento(movimiento);

  return crypto.createHash("sha256").update(clave, "utf8").digest("hex");
}

/**
 * Devuelve también la clave utilizada para generar
 * el hash. Es útil durante las pruebas.
 */
export function prepararMovimientoParaHash(movimiento) {
  const clave = construirClaveMovimiento(movimiento);

  const hash = crypto.createHash("sha256").update(clave, "utf8").digest("hex");

  return {
    clave,
    hash,
  };
}
