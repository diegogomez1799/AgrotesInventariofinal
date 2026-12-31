import prisma from "../config/prisma.js";

// ============================================================
// UTILIDADES
// ============================================================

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

  if (!fechaFin) {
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

function validarMotivo(motivo, accion = "El cambio") {
  const texto = typeof motivo === "string" ? motivo.trim() : "";

  if (!texto) {
    throw crearError(`El motivo de ${accion} es obligatorio.`);
  }

  if (texto.length > 500) {
    throw crearError("El motivo no puede superar 500 caracteres.");
  }

  return texto;
}

// ============================================================
// BLOQUEO DEL LOTE
// ============================================================

/**
 * Bloquea la fila del lote durante la transacción.
 *
 * Esto evita que dos procesos simultáneos modifiquen
 * el ciclo del mismo lote al mismo tiempo.
 *
 * Debe utilizarse antes de consultar y modificar
 * las fechas del ciclo.
 */
export async function bloquearLoteTx(tx, loteId) {
  const resultado = await tx.$queryRaw`
    SELECT "id"
    FROM "lotes_herbicidas"
    WHERE "id" = ${loteId}
    FOR UPDATE
  `;

  if (!resultado || resultado.length === 0) {
    throw crearError("El lote no existe.", 404);
  }
}

// ============================================================
// CIERRE AUTOMÁTICO DE UN CICLO VENCIDO
// ============================================================

/**
 * Esta función trabaja dentro de una transacción.
 *
 * IMPORTANTE:
 * La fila del lote debe estar bloqueada previamente
 * mediante bloquearLoteTx().
 *
 * No elimina movimientos.
 * No elimina solicitudes de ampliación.
 * No modifica areaNeta.
 */
async function cerrarCicloVencidoBloqueadoTx(tx, lote, ahora) {
  if (!lote.fechaInicioCiclo || !lote.fechaFinCiclo) {
    return {
      cerrado: false,
      lote,
      historial: null,
    };
  }

  if (lote.fechaFinCiclo > ahora) {
    return {
      cerrado: false,
      lote,
      historial: null,
    };
  }

  const fechaInicioAnterior = lote.fechaInicioCiclo;
  const fechaFinAnterior = lote.fechaFinCiclo;
  const semanasAnterior = lote.semanasCiclo;

  // Dejar el lote sin ciclo activo.
  const actualizado = await tx.loteHerbicida.update({
    where: {
      id: lote.id,
    },
    data: {
      fechaInicioCiclo: null,
      fechaFinCiclo: null,
      semanasCiclo: null,
    },
  });

  // Registrar el cierre automático.
  const historial = await tx.historialCicloLoteHerbicida.create({
    data: {
      loteId: lote.id,

      fechaInicioAnterior,
      fechaFinAnterior,
      semanasAnterior,

      fechaInicioNuevo: null,
      fechaFinNuevo: null,
      semanasNuevo: null,

      tipoEvento: "CIERRE_AUTOMATICO",

      motivo:
        "Cierre automático del ciclo por vencimiento de la fecha de finalización.",

      realizadoPorId: null,
      realizadoPorSistema: true,
    },
  });

  return {
    cerrado: true,
    lote: actualizado,
    historial,
  };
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
 * Se ejecuta cuando se registra una SALIDA.
 *
 * Comportamiento:
 *
 * 1. Bloquea el lote.
 * 2. Comprueba si el ciclo actual venció.
 * 3. Si venció, registra su cierre automático.
 * 4. Si no hay ciclo activo, inicia uno nuevo.
 * 5. Registra el inicio automático en el historial.
 *
 * El inicio del ciclo y el movimiento deben pertenecer
 * a la misma transacción.
 */
export async function iniciarCicloSiNecesarioTx(
  tx,
  loteId,
  fechaInicio,
  usuarioId,
) {
  await bloquearLoteTx(tx, loteId);

  let lote = await tx.loteHerbicida.findUnique({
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

  const ahora = new Date();

  // Primero cerrar el ciclo anterior si ya venció.
  const cierre = await cerrarCicloVencidoBloqueadoTx(tx, lote, ahora);

  if (cierre.cerrado) {
    lote = {
      id: lote.id,
      fechaInicioCiclo: null,
      fechaFinCiclo: null,
      semanasCiclo: null,
    };
  }

  // Si todavía existe un ciclo activo, la salida debe pertenecer a sus
  // límites temporales. Las fechas históricas se corrigen desde SUPERADMIN.
  if (lote.fechaInicioCiclo) {
    const fechaMovimiento = validarFecha(
      fechaInicio,
      "La fecha del movimiento",
    );

    if (
      fechaMovimiento < lote.fechaInicioCiclo ||
      (lote.fechaFinCiclo && fechaMovimiento > lote.fechaFinCiclo)
    ) {
      throw crearError(
        "La fecha de la salida no pertenece al ciclo activo del lote. Las salidas históricas deben corregirse mediante rectificación.",
        409,
      );
    }

    return {
      iniciado: false,
      cierreAutomatico: cierre.cerrado,
      lote,
      historial: null,
      historialCierre: cierre.historial,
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

  // Evitar que una salida fechada dentro del ciclo que acaba de cerrarse
  // vuelva a abrir capacidad sobre ese mismo periodo histórico.
  if (cierre.cerrado && cierre.historial?.fechaFinAnterior) {
    if (inicio <= cierre.historial.fechaFinAnterior) {
      throw crearError(
        "La fecha de esta salida pertenece al ciclo que acaba de vencer. Si necesitas corregir ese movimiento histórico, utiliza la rectificación de SUPERADMIN.",
        409,
      );
    }
  } else if (!cierre.cerrado) {
    const ultimoCierre = await tx.historialCicloLoteHerbicida.findFirst({
      where: {
        loteId,
        tipoEvento: { in: ["CIERRE_AUTOMATICO", "REINICIO_MANUAL"] },
      },
      orderBy: [{ fechaCreacion: "desc" }, { id: "desc" }],
      select: {
        tipoEvento: true,
        fechaCreacion: true,
        fechaFinAnterior: true,
      },
    });

    if (
      ultimoCierre?.tipoEvento === "CIERRE_AUTOMATICO" &&
      ultimoCierre.fechaFinAnterior &&
      inicio <= ultimoCierre.fechaFinAnterior
    ) {
      throw crearError(
        "La fecha de esta salida pertenece a un ciclo ya vencido. Los movimientos de ciclos anteriores deben corregirse mediante rectificación.",
        409,
      );
    }

    if (
      ultimoCierre?.tipoEvento === "REINICIO_MANUAL" &&
      inicio <= ultimoCierre.fechaCreacion
    ) {
      throw crearError(
        "La fecha de esta salida es anterior al último reinicio manual del lote. Registra la salida en el nuevo ciclo o corrige el movimiento histórico mediante rectificación.",
        409,
      );
    }
  }

  const fin = calcularFechaFin(inicio, semanas);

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
      cierreAutomatico: cierre.cerrado,
      lote: loteActualizado,
      historialCierre: cierre.historial,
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

      tipoEvento: "INICIO_AUTOMATICO",

      motivo: "Inicio automático del ciclo por primera salida de herbicida.",

      realizadoPorId: validarId(usuarioId, "Usuario que inicia el ciclo"),

      realizadoPorSistema: false,
    },
  });

  return {
    iniciado: true,
    cierreAutomatico: cierre.cerrado,
    lote: {
      id: loteId,
      fechaInicioCiclo: inicio,
      fechaFinCiclo: fin,
      semanasCiclo: semanas,
    },
    historial,
    historialCierre: cierre.historial,
  };
}

// ============================================================
// PROCESAMIENTO PERIÓDICO DE CICLOS VENCIDOS
// ============================================================

/**
 * Debe ejecutarse periódicamente desde el servidor.
 *
 * Busca ciclos vencidos y procesa cada lote dentro
 * de una transacción independiente.
 *
 * Si el servidor estuvo apagado, al volver a ejecutarse
 * encontrará los ciclos vencidos y los cerrará.
 */
export async function procesarCiclosVencidos() {
  const ahora = new Date();

  const lotesVencidos = await prisma.loteHerbicida.findMany({
    where: {
      fechaInicioCiclo: {
        not: null,
      },
      fechaFinCiclo: {
        lte: ahora,
      },
    },
    select: {
      id: true,
    },
    orderBy: {
      fechaFinCiclo: "asc",
    },
  });

  let ciclosCerrados = 0;
  let ciclosOmitidos = 0;

  const errores = [];

  for (const item of lotesVencidos) {
    try {
      const resultado = await prisma.$transaction(async (tx) => {
        await bloquearLoteTx(tx, item.id);

        const lote = await tx.loteHerbicida.findUnique({
          where: {
            id: item.id,
          },
        });

        if (!lote) {
          return {
            cerrado: false,
          };
        }

        return cerrarCicloVencidoBloqueadoTx(tx, lote, ahora);
      });

      if (resultado.cerrado) {
        ciclosCerrados++;
      } else {
        ciclosOmitidos++;
      }
    } catch (error) {
      errores.push({
        loteId: item.id.toString(),
        mensaje: error.message,
      });
    }
  }

  return {
    fechaProceso: ahora,
    lotesDetectados: lotesVencidos.length,
    ciclosCerrados,
    ciclosOmitidos,
    errores,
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
        fechaCreacion: "desc",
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

  const motivo = validarMotivo(datos.motivo, "la modificación del ciclo");

  const semanas = validarSemanas(datos.semanas);

  return prisma.$transaction(async (tx) => {
    await bloquearLoteTx(tx, id);

    const lote = await tx.loteHerbicida.findUnique({
      where: {
        id,
      },
    });

    if (!lote) {
      throw crearError("El lote no existe.", 404);
    }

    // No se permite crear manualmente el primer ciclo.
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
        id,
      },
      data: {
        fechaInicioCiclo: fechaInicio,
        semanasCiclo: semanas,
        fechaFinCiclo: fechaFin,
      },
    });

    // Mantener las ampliaciones aprobadas vinculadas al mismo ciclo aunque
    // SUPERADMIN cambie manualmente su fecha de inicio.
    if (lote.fechaInicioCiclo.getTime() !== fechaInicio.getTime()) {
      await tx.solicitudAmpliacionLoteHerbicida.updateMany({
        where: {
          loteId: id,
          estado: "APROBADA",
          fechaInicioCiclo: lote.fechaInicioCiclo,
        },
        data: {
          fechaInicioCiclo: fechaInicio,
        },
      });
    }

    const historial = await tx.historialCicloLoteHerbicida.create({
      data: {
        loteId: id,

        fechaInicioAnterior: lote.fechaInicioCiclo,
        fechaFinAnterior: lote.fechaFinCiclo,
        semanasAnterior: lote.semanasCiclo,

        fechaInicioNuevo: fechaInicio,
        fechaFinNuevo: fechaFin,
        semanasNuevo: semanas,

        tipoEvento: "MODIFICACION_MANUAL",

        motivo,

        realizadoPorId,
        realizadoPorSistema: false,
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

/**
 * Reinicia el ciclo y deja el lote SIN_INICIAR.
 *
 * CONSERVA:
 * - Movimientos históricos.
 * - Solicitudes de ampliación.
 * - Ampliaciones aprobadas.
 * - Historial de ciclos.
 *
 * No modifica areaNeta ni el stock.
 */
export async function reiniciarCiclo(loteId, usuarioId, datos = {}) {
  const id = validarId(loteId, "Lote");

  const realizadoPorId = validarId(usuarioId, "Usuario que reinicia el ciclo");

  const motivo = validarMotivo(datos.motivo, "el reinicio del ciclo");

  return prisma.$transaction(async (tx) => {
    await bloquearLoteTx(tx, id);

    const lote = await tx.loteHerbicida.findUnique({
      where: {
        id,
      },
    });

    if (!lote) {
      throw crearError("El lote no existe.", 404);
    }

    if (!lote.fechaInicioCiclo) {
      throw crearError("Este lote todavía no ha iniciado su ciclo.", 409);
    }

    // Reiniciar las fechas del ciclo.
    // No se eliminan solicitudes de ampliación.
    const actualizado = await tx.loteHerbicida.update({
      where: {
        id,
      },
      data: {
        fechaInicioCiclo: null,
        fechaFinCiclo: null,
        semanasCiclo: null,
      },
    });

    // Registrar el reinicio manual.
    const historial = await tx.historialCicloLoteHerbicida.create({
      data: {
        loteId: id,

        fechaInicioAnterior: lote.fechaInicioCiclo,
        fechaFinAnterior: lote.fechaFinCiclo,
        semanasAnterior: lote.semanasCiclo,

        fechaInicioNuevo: null,
        fechaFinNuevo: null,
        semanasNuevo: null,

        tipoEvento: "REINICIO_MANUAL",

        motivo: `Reinicio manual del ciclo: ${motivo}`,

        realizadoPorId,
        realizadoPorSistema: false,
      },
    });

    return {
      lote: actualizado,
      historial,

      // Se conserva esta propiedad para no romper
      // consumidores que esperen la respuesta anterior.
      ampliacionesEliminadas: 0,

      ciclo: {
        estado: "SIN_INICIAR",
        fechaInicio: null,
        fechaFin: null,
        semanas: null,
      },
    };
  });
}
