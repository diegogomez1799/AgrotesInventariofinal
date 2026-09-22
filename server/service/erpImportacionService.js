import crypto from "node:crypto";
import prisma from "../config/prisma.js";

export function calcularHashArchivo(buffer) {
  if (!buffer) {
    throw new Error("No se recibió el archivo.");
  }

  return crypto.createHash("sha256").update(buffer).digest("hex");
}

export function obtenerPeriodoERP(resultadoExcel) {
  const fechaMinima = resultadoExcel?.resumen?.fechaMinima;
  const fechaMaxima = resultadoExcel?.resumen?.fechaMaxima;

  if (!fechaMinima || !fechaMaxima) {
    throw new Error("No fue posible determinar el período del Excel ERP.");
  }

  const inicio = new Date(fechaMinima);
  const fin = new Date(fechaMaxima);

  if (Number.isNaN(inicio.getTime()) || Number.isNaN(fin.getTime())) {
    throw new Error("Las fechas del período ERP no son válidas.");
  }

  const anioInicio = inicio.getUTCFullYear();
  const mesInicio = inicio.getUTCMonth() + 1;

  const anioFin = fin.getUTCFullYear();
  const mesFin = fin.getUTCMonth() + 1;

  if (anioInicio !== anioFin || mesInicio !== mesFin) {
    throw new Error("El Excel ERP contiene movimientos de más de un mes.");
  }

  return {
    anio: anioInicio,
    mes: mesInicio,
    fechaInicio: fechaMinima,
    fechaFin: fechaMaxima,
  };
}

export function validarOrganizacion(resultadoExcel) {
  const organizacion = resultadoExcel?.metadata?.organizacion?.trim();

  if (!organizacion) {
    throw new Error("El Excel ERP no contiene una organización válida.");
  }

  return organizacion;
}

export function validarMovimientos(resultadoExcel) {
  const movimientos = resultadoExcel?.movimientos;

  if (!Array.isArray(movimientos) || movimientos.length === 0) {
    throw new Error("El Excel ERP no contiene movimientos.");
  }

  const errores = [];

  movimientos.forEach((movimiento, indice) => {
    if (!movimiento.bodega) {
      errores.push(`Movimiento ${indice + 1}: falta la bodega.`);
    }

    if (!movimiento.codigoProducto) {
      errores.push(`Movimiento ${indice + 1}: falta el código del producto.`);
    }

    if (!movimiento.fechaMovimiento) {
      errores.push(`Movimiento ${indice + 1}: falta la fecha de movimiento.`);
    }
  });

  if (errores.length > 0) {
    throw new Error(
      `Se encontraron errores en los movimientos:\n${errores
        .slice(0, 20)
        .join("\n")}`,
    );
  }

  return true;
}

export function prepararImportacionERP({
  buffer,
  nombreArchivo,
  resultadoExcel,
}) {
  if (!buffer) {
    throw new Error("No se recibió el archivo ERP.");
  }

  if (!nombreArchivo) {
    throw new Error("El nombre del archivo ERP es obligatorio.");
  }

  validarMovimientos(resultadoExcel);

  const organizacion = validarOrganizacion(resultadoExcel);

  const periodo = obtenerPeriodoERP(resultadoExcel);

  return {
    archivo: nombreArchivo,

    hashArchivo: calcularHashArchivo(buffer),

    organizacion,

    anio: periodo.anio,
    mes: periodo.mes,

    fechaInicio: periodo.fechaInicio,
    fechaFin: periodo.fechaFin,

    totalFilas: resultadoExcel.movimientos.length,

    totalBodegas: resultadoExcel.bodegas?.length ?? 0,

    totalProductos: resultadoExcel.productos?.length ?? 0,

    bodegas: resultadoExcel.bodegas ?? [],

    productos: resultadoExcel.productos ?? [],

    movimientos: resultadoExcel.movimientos,
  };
}
// ============================================================
// VERIFICAR SI EXISTE UN SNAPSHOT ERP
// ============================================================
//
// ESTA FUNCIÓN SOLO LEE LA BD.
//
// NO CREA
// NO ACTUALIZA
// NO ELIMINA
//
// ============================================================

export async function verificarPeriodoERP({ organizacion, anio, mes }) {
  if (!organizacion) {
    throw new Error("La organización es obligatoria.");
  }

  if (!anio || !mes) {
    throw new Error("El año y el mes son obligatorios.");
  }

  const importacion = await prisma.importacionERP.findUnique({
    where: {
      organizacion_anio_mes: {
        organizacion,
        anio,
        mes,
      },
    },

    select: {
      id: true,
      nombreArchivo: true,
      organizacion: true,
      anio: true,
      mes: true,
      totalFilas: true,
      estado: true,
      fechaImportacion: true,
    },
  });

  return importacion;
}
