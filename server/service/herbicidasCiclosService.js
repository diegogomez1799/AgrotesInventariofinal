import prisma from "../config/prisma.js";

function crearError(mensaje, status = 400) {
  const error = new Error(mensaje);
  error.status = status;
  return error;
}

function validarId(id, campo = "Identificador") {
  if (!/^[1-9]\d*$/.test(String(id ?? ""))) {
    throw crearError(`${campo} no es válido.`);
  }

  return BigInt(id);
}

function validarSemanas(valor) {
  const semanas = Number(valor);

  if (!Number.isInteger(semanas) || semanas <= 0) {
    throw crearError(
      "Las semanas del ciclo deben ser un número entero mayor que cero.",
    );
  }

  return semanas;
}

function validarFecha(valor, campo = "La fecha") {
  const fecha = valor instanceof Date ? new Date(valor) : new Date(valor);

  if (Number.isNaN(fecha.getTime())) {
    throw crearError(`${campo} no es válida.`);
  }

  return fecha;
}

function calcularFechaFin(fechaInicio, semanas) {
  const fechaFin = new Date(fechaInicio);
  fechaFin.setDate(fechaFin.getDate() + semanas * 7);
  return fechaFin;
}

function obtenerEstadoCiclo(fechaInicio, fechaFin) {
  if (!fechaInicio) {
    return "SIN_INICIAR";
  }

  const ahora = new Date();

  if (ahora < fechaInicio) {
    return "PENDIENTE";
  }

  if (ahora <= fechaFin) {
    return "EN_CURSO";
  }

  return "FINALIZADO";
}

// ============================================================
// CONFIGURACIÓN GLOBAL
// ============================================================

export async function obtenerConfiguracionCiclo() {
  const configuracion = await prisma.configuracionCicloHerbicida.findFirst({
    where: {
      activo: true,
    },
    orderBy: {
      id: "desc",
    },
  });

  return configuracion;
}

export async function actualizarConfiguracionCiclo(datos) {
  const semanas = validarSemanas(datos.semanasPorDefecto);

  const actual = await prisma.configuracionCicloHerbicida.findFirst({
    where: {
      activo: true,
    },
    orderBy: {
      id: "desc",
    },
  });

  if (!actual) {
    return prisma.configuracionCicloHerbicida.create({
      data: {
        semanasPorDefecto: semanas,
      },
    });
  }

  return prisma.configuracionCicloHerbicida.update({
    where: {
      id: actual.id,
    },
    data: {
      semanasPorDefecto: semanas,
      fechaActualizacion: new Date(),
    },
  });
}

// ============================================================
// INICIO AUTOMÁTICO DEL CICLO
// ============================================================

/**
 * Se ejecuta ÚNICAMENTE cuando se registra una SALIDA.
 *
 * Si el lote todavía no tiene ciclo:
 *   - toma la configuración vigente;
 *   - inicia el ciclo con la fecha de la primera salida;
 *   - crea el registro histórico.
 *
 * Si ya tiene ciclo:
 *   - no hace absolutamente nada.
 *
 * IMPORTANTE:
 * Esta función recibe la transacción `tx` para que el inicio
 * del ciclo y el movimiento formen parte de la misma operación.
 */
export async function iniciarCicloSiNecesarioTx(
  tx,
  loteId,
  fechaInicio,
  usuarioId,
) {
  const lote = await tx.loteHerbicida.findUnique({
    where: {
      id: loteId,
    },
    select: {
      id: true,
      fechaInicioCiclo: true,
      fechaFinCiclo: true,
      semanasCiclo: true,
    },
  });

  if (!lote) {
    throw crearError("El lote no existe.", 404);
  }

  // Ya tiene ciclo: no se reinicia.
  if (lote.fechaInicioCiclo) {
    return {
      iniciado: false,
      lote,
    };
  }

  const configuracion = await tx.configuracionCicloHerbicida.findFirst({
    where: {
      activo: true,
    },
    orderBy: {
      id: "desc",
    },
  });

  if (!configuracion) {
    throw crearError(
      "No existe una configuración activa para iniciar el ciclo del lote.",
      500,
    );
  }

  const semanas = validarSemanas(configuracion.semanasPorDefecto);
  const inicio = validarFecha(fechaInicio, "La fecha de inicio del ciclo");
  const fin = calcularFechaFin(inicio, semanas);

  /*
   * Usamos updateMany con la condición fechaInicioCiclo = null.
   *
   * Esto evita que dos SALIDAS simultáneas puedan crear dos ciclos
   * iniciales para el mismo lote.
   */
  const actualizado = await tx.loteHerbicida.updateMany({
    where: {
      id: loteId,
      fechaInicioCiclo: null,
    },
    data: {
      fechaInicioCiclo: inicio,
      semanasCiclo: semanas,
      fechaFinCiclo: fin,
    },
  });

  if (actualizado.count === 0) {
    const loteActualizado = await tx.loteHerbicida.findUnique({
      where: {
        id: loteId,
      },
      select: {
        id: true,
        fechaInicioCiclo: true,
        fechaFinCiclo: true,
        semanasCiclo: true,
      },
    });

    return {
      iniciado: false,
      lote: loteActualizado,
    };
  }

  const historial = await tx.historialCicloLoteHerbicida.create({
    data: {
      loteId,

      fechaInicioAnterior: null,
      fechaFinAnterior: null,
      semanasAnterior: null,

      fechaInicioNuevo: inicio,
      fechaFinNuevo: fin,
      semanasNuevo: semanas,

      motivo: "Inicio automático del ciclo por primera salida de herbicida.",

      realizadoPorId: validarId(usuarioId, "Usuario que inicia el ciclo"),
    },
  });

  return {
    iniciado: true,
    lote: {
      id: loteId,
      fechaInicioCiclo: inicio,
      fechaFinCiclo: fin,
      semanasCiclo: semanas,
    },
    historial,
  };
}

// ============================================================
// CONSULTA DE CICLOS
// ============================================================

export async function obtenerCicloLote(loteId) {
  const id = validarId(loteId, "Lote");

  const lote = await prisma.loteHerbicida.findUnique({
    where: {
      id,
    },
    include: {
      finca: {
        select: {
          id: true,
          nombre: true,
          codigo: true,
        },
      },
    },
  });

  if (!lote) {
    throw crearError("El lote no existe.", 404);
  }

  return {
    lote,
    ciclo: {
      estado: obtenerEstadoCiclo(lote.fechaInicioCiclo, lote.fechaFinCiclo),
      fechaInicio: lote.fechaInicioCiclo,
      fechaFin: lote.fechaFinCiclo,
      semanas: lote.semanasCiclo,
    },
  };
}

export async function listarCiclosLotes(fincaId) {
  const where = {
    activo: true,
  };

  if (fincaId !== undefined && fincaId !== "") {
    where.fincaId = validarId(fincaId, "Finca");
  }

  const lotes = await prisma.loteHerbicida.findMany({
    where,
    include: {
      finca: {
        select: {
          id: true,
          nombre: true,
          codigo: true,
        },
      },
    },
    orderBy: [
      {
        fincaId: "asc",
      },
      {
        nombre: "asc",
      },
    ],
  });

  return lotes.map((lote) => ({
    id: lote.id,
    nombre: lote.nombre,
    areaNeta: lote.areaNeta,
    finca: lote.finca,

    ciclo: {
      estado: obtenerEstadoCiclo(lote.fechaInicioCiclo, lote.fechaFinCiclo),
      fechaInicio: lote.fechaInicioCiclo,
      fechaFin: lote.fechaFinCiclo,
      semanas: lote.semanasCiclo,
    },
  }));
}

// ============================================================
// HISTORIAL
// ============================================================

export async function obtenerHistorialCiclo(loteId) {
  const id = validarId(loteId, "Lote");

  const lote = await prisma.loteHerbicida.findUnique({
    where: {
      id,
    },
    select: {
      id: true,
      nombre: true,
    },
  });

  if (!lote) {
    throw crearError("El lote no existe.", 404);
  }

  return prisma.historialCicloLoteHerbicida.findMany({
    where: {
      loteId: id,
    },
    include: {
      realizadoPor: {
        select: {
          id: true,
          nombre: true,
          usuario: true,
          rol: true,
        },
      },
    },
    orderBy: [
      {
        fechaInicioNuevo: "desc",
      },
      {
        id: "desc",
      },
    ],
  });
}

// ============================================================
// ADMINISTRACIÓN MANUAL — SUPERADMIN
// ============================================================

export async function administrarCiclo(loteId, usuarioId, datos) {
  const id = validarId(loteId, "Lote");
  const realizadoPorId = validarId(
    usuarioId,
    "Usuario que administra el ciclo",
  );

  const motivo = typeof datos.motivo === "string" ? datos.motivo.trim() : "";

  if (!motivo) {
    throw crearError("El motivo del cambio de ciclo es obligatorio.");
  }

  if (motivo.length > 500) {
    throw crearError("El motivo no puede superar 500 caracteres.");
  }

  const semanas = validarSemanas(datos.semanas);

  return prisma.$transaction(async (tx) => {
    const lote = await tx.loteHerbicida.findUnique({
      where: {
        id,
      },
    });

    if (!lote) {
      throw crearError("El lote no existe.", 404);
    }

    /*
     * No permitimos crear manualmente el primer ciclo.
     * El primer ciclo SIEMPRE nace con la primera SALIDA.
     */
    if (!lote.fechaInicioCiclo) {
      throw crearError(
        "Este lote todavía no ha iniciado su ciclo. El ciclo comenzará automáticamente con la primera salida de herbicida.",
        409,
      );
    }

    const fechaInicio = datos.fechaInicio
      ? validarFecha(datos.fechaInicio, "La fecha de inicio")
      : lote.fechaInicioCiclo;

    const fechaFin = calcularFechaFin(fechaInicio, semanas);

    const actualizado = await tx.loteHerbicida.update({
      where: {
        id: id,
      },
      data: {
        fechaInicioCiclo: fechaInicio,
        semanasCiclo: semanas,
        fechaFinCiclo: fechaFin,
      },
    });

    const historial = await tx.historialCicloLoteHerbicida.create({
      data: {
        loteId: id,

        fechaInicioAnterior: lote.fechaInicioCiclo,
        fechaFinAnterior: lote.fechaFinCiclo,
        semanasAnterior: lote.semanasCiclo,

        fechaInicioNuevo: fechaInicio,
        fechaFinNuevo: fechaFin,
        semanasNuevo: semanas,

        motivo,
        realizadoPorId,
      },
    });

    return {
      lote: actualizado,
      historial,
      estado: obtenerEstadoCiclo(fechaInicio, fechaFin),
    };
  });
}

// ============================================================
// REINICIO MANUAL DEL CICLO — EXCLUSIVO SUPERADMIN
// ============================================================

export async function reiniciarCiclo(loteId, usuarioId, datos = {}) {
  const id = validarId(loteId, "Lote");
  const realizadoPorId = validarId(usuarioId, "Usuario que reinicia el ciclo");

  const motivo = typeof datos.motivo === "string" ? datos.motivo.trim() : "";

  if (!motivo) {
    throw crearError("El motivo del reinicio es obligatorio.");
  }

  if (motivo.length > 500) {
    throw crearError("El motivo no puede superar 500 caracteres.");
  }

  return prisma.$transaction(async (tx) => {
    const lote = await tx.loteHerbicida.findUnique({
      where: { id },
    });

    if (!lote) {
      throw crearError("El lote no existe.", 404);
    }

    if (!lote.fechaInicioCiclo) {
      throw crearError("Este lote todavía no ha iniciado su ciclo.", 409);
    }

    // 1. Conservar el comportamiento actual:
    // eliminar las solicitudes de ampliación de este lote.
    const ampliacionesEliminadas =
      await tx.solicitudAmpliacionLoteHerbicida.deleteMany({
        where: { loteId: id },
      });

    // 2. Reiniciar el ciclo sin modificar el área neta,
    // los movimientos ni el stock.
    const actualizado = await tx.loteHerbicida.update({
      where: { id },
      data: {
        fechaInicioCiclo: null,
        fechaFinCiclo: null,
        semanasCiclo: null,
      },
    });

    // 3. Registrar el ciclo anterior y dejar vacío el nuevo.
    const historial = await tx.historialCicloLoteHerbicida.create({
      data: {
        loteId: id,

        fechaInicioAnterior: lote.fechaInicioCiclo,
        fechaFinAnterior: lote.fechaFinCiclo,
        semanasAnterior: lote.semanasCiclo,

        fechaInicioNuevo: null,
        fechaFinNuevo: null,
        semanasNuevo: null,

        motivo: `REINICIO DE CICLO: ${motivo}`,
        realizadoPorId,
      },
    });

    return {
      lote: actualizado,
      historial,
      ampliacionesEliminadas: ampliacionesEliminadas.count,
      ciclo: {
        estado: "SIN_INICIAR",
        fechaInicio: null,
        fechaFin: null,
        semanas: null,
      },
    };
  });
}
