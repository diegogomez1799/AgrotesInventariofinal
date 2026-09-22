import prisma from "../config/prisma.js";

// ============================================================
// CREAR IMPORTACIÓN ERP
// ============================================================

export async function crearImportacionERP({
  nombreArchivo,
  hashArchivo = null,
}) {
  return await prisma.importacionERP.create({
    data: {
      nombreArchivo,
      hashArchivo,
      estado: "PROCESANDO",
    },
  });
}

// ============================================================
// ACTUALIZAR IMPORTACIÓN ERP
// ============================================================

export async function actualizarImportacionERP(
  id,
  {
    totalFilas = 0,
    filasNuevas = 0,
    filasActualizadas = 0,
    filasSinCambios = 0,
    filasError = 0,
    estado = "COMPLETADO",
    mensajeError = null,
  },
) {
  return await prisma.importacionERP.update({
    where: {
      id: BigInt(id),
    },
    data: {
      totalFilas,
      filasNuevas,
      filasActualizadas,
      filasSinCambios,
      filasError,
      estado,
      mensajeError,
    },
  });
}

// ============================================================
// OBTENER IMPORTACIONES ERP
// ============================================================

export async function obtenerImportacionesERP() {
  return await prisma.importacionERP.findMany({
    orderBy: {
      fechaImportacion: "desc",
    },
  });
}

// ============================================================
// OBTENER UNA IMPORTACIÓN ERP
// ============================================================

export async function obtenerImportacionERP(id) {
  return await prisma.importacionERP.findUnique({
    where: {
      id: BigInt(id),
    },
  });
}
