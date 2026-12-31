import { Prisma } from "@prisma/client";
import prisma from "../config/prisma.js";
import { bloquearLoteTx } from "./herbicidasCiclosService.js";

const Decimal = Prisma.Decimal;
const ROLES_VALIDOS = ["SUPERADMIN", "ADMINISTRADOR", "ALMACENISTA"];

function crearError(mensaje, status = 400) {
  const error = new Error(mensaje);
  error.status = status;
  return error;
}

function validarId(id, campo = "Identificador") {
  const texto = String(id ?? "").trim();

  if (!/^[1-9]\d*$/.test(texto)) {
    throw crearError(`${campo} no es válido.`);
  }

  return BigInt(texto);
}

function validarDecimal(valor, campo) {
  if (valor === undefined || valor === null || String(valor).trim() === "") {
    throw crearError(`${campo} es obligatorio.`);
  }

  const texto = String(valor).trim();

  if (!/^\d+(?:\.\d+)?$/.test(texto)) {
    throw crearError(`${campo} debe ser un número decimal válido.`);
  }

  const numero = new Decimal(texto);

  if (!numero.isFinite() || numero.lte(0)) {
    throw crearError(`${campo} debe ser mayor que cero.`);
  }

  return numero;
}

function validarUsuario(usuario) {
  if (!usuario) {
    throw crearError("Debes iniciar sesión en Herbicidas.", 401);
  }

  if (!ROLES_VALIDOS.includes(usuario.rol)) {
    throw crearError("El rol del usuario no es válido.", 403);
  }

  if (usuario.rol === "SUPERADMIN") {
    return {
      rol: usuario.rol,
      fincaId: null,
    };
  }

  if (
    usuario.fincaId === undefined ||
    usuario.fincaId === null ||
    String(usuario.fincaId).trim() === ""
  ) {
    throw crearError("Tu usuario no tiene una finca asignada.", 403);
  }

  return {
    rol: usuario.rol,
    fincaId: validarId(usuario.fincaId, "Finca asignada"),
  };
}

function exigirSuperadmin(usuario) {
  const sesion = validarUsuario(usuario);

  if (sesion.rol !== "SUPERADMIN") {
    throw crearError("Esta operación solo está permitida al SUPERADMIN.", 403);
  }

  return sesion;
}

function validarFincaDelLote(lote, sesion) {
  if (sesion.rol !== "SUPERADMIN" && lote.fincaId !== sesion.fincaId) {
    throw crearError("No tienes permisos para operar sobre este lote.", 403);
  }
}

// ============================================================
// ESTADO ACTUAL DE SUPERFICIE
//
// areaNeta = área física real del lote.
// Las SALIDAS históricas no se borran.
// Las ampliaciones aprobadas permiten reutilizar superficie
// previamente aplicada. No aumentan el área física del lote.
// ============================================================

async function obtenerEstadoSuperficieLote(tx, lote) {
  const areaNeta = new Decimal(lote.areaNeta.toString());
  let hectareasAplicadas = new Decimal(0);
  let hectareasAmpliadas = new Decimal(0);

  // Un lote sin ciclo iniciado conserva toda su área disponible y no arrastra
  // ni salidas ni ampliaciones de ciclos anteriores.
  if (lote.fechaInicioCiclo) {
    if (lote.fechaFinCiclo && lote.fechaFinCiclo <= new Date()) {
      throw crearError(
        "El ciclo del lote ya venció. Espera a que se cierre automáticamente antes de gestionar una ampliación.",
        409,
      );
    }

    const [movimientos, ampliaciones] = await Promise.all([
      tx.movimientoHerbicida.aggregate({
        where: {
          loteId: lote.id,
          tipoMovimiento: "SALIDA",
          fechaMovimiento: {
            gte: lote.fechaInicioCiclo,
            ...(lote.fechaFinCiclo ? { lte: lote.fechaFinCiclo } : {}),
          },
          OR: [{ aplicacionId: null }, { rolEnAplicacion: "PRINCIPAL" }],
        },
        _sum: { hectareasRegistradas: true },
      }),
      tx.solicitudAmpliacionLoteHerbicida.aggregate({
        where: {
          loteId: lote.id,
          estado: "APROBADA",
          fechaInicioCiclo: lote.fechaInicioCiclo,
        },
        _sum: { hectareasAutorizadas: true },
      }),
    ]);

    hectareasAplicadas = new Decimal(
      movimientos._sum.hectareasRegistradas?.toString() ?? "0",
    );
    hectareasAmpliadas = new Decimal(
      ampliaciones._sum.hectareasAutorizadas?.toString() ?? "0",
    );
  }

  const capacidadTotal = areaNeta.plus(hectareasAmpliadas);
  const hectareasDisponibles = Decimal.max(
    new Decimal(0),
    capacidadTotal.minus(hectareasAplicadas),
  );

  return {
    hectareasHistoricas: hectareasAplicadas,
    hectareasAmpliadas,
    hectareasAplicadasActualmente: hectareasAplicadas,
    hectareasDisponibles,
    capacidadTotal,
  };
}

// ============================================================
// SOLICITAR AMPLIACIÓN
// ALMACENISTA / ADMINISTRADOR
// ============================================================

export async function solicitarAmpliacion(datos, usuarioId, usuario) {
  const sesion = validarUsuario(usuario);

  if (!["ALMACENISTA", "ADMINISTRADOR"].includes(sesion.rol)) {
    throw crearError(
      "Solo ALMACENISTA o ADMINISTRADOR pueden solicitar ampliaciones.",
      403,
    );
  }

  const loteId = validarId(datos.loteId, "Lote");

  const hectareasSolicitadas = validarDecimal(
    datos.hectareasSolicitadas,
    "Las hectáreas solicitadas",
  );

  const motivo = typeof datos.motivo === "string" ? datos.motivo.trim() : "";

  if (!motivo) {
    throw crearError("El motivo de la solicitud es obligatorio.");
  }

  if (motivo.length > 2000) {
    throw crearError("El motivo no puede superar 2000 caracteres.");
  }

  const solicitadaPorId = validarId(usuarioId, "Usuario solicitante");

  const lote = await prisma.loteHerbicida.findFirst({
    where: {
      id: loteId,
      activo: true,
    },
  });

  if (!lote) {
    throw crearError("El lote no existe o está inactivo.", 404);
  }

  validarFincaDelLote(lote, sesion);

  const areaNeta = new Decimal(lote.areaNeta.toString());

  if (hectareasSolicitadas.gt(areaNeta)) {
    throw crearError(
      `No puedes solicitar más de ${areaNeta.toFixed(4)} ha para este lote.`,
      409,
    );
  }

  const superficie = await obtenerEstadoSuperficieLote(prisma, lote);

  if (superficie.hectareasDisponibles.gt(0)) {
    throw crearError(
      `El lote "${lote.nombre}" todavía tiene ` +
        `${superficie.hectareasDisponibles.toFixed(4)} ha disponibles. ` +
        "La ampliación solo puede solicitarse cuando el lote esté al 100%.",
      409,
    );
  }

  const pendiente = await prisma.solicitudAmpliacionLoteHerbicida.findFirst({
    where: {
      loteId,
      estado: "PENDIENTE",
    },
  });

  if (pendiente) {
    throw crearError(
      "Este lote ya tiene una solicitud de ampliación pendiente.",
      409,
    );
  }

  return prisma.solicitudAmpliacionLoteHerbicida.create({
    data: {
      loteId,
      hectareasSolicitadas: hectareasSolicitadas.toString(),
      motivo,
      solicitadaPorId,
    },
    include: {
      lote: {
        select: {
          id: true,
          nombre: true,
          areaNeta: true,
          finca: {
            select: {
              id: true,
              nombre: true,
            },
          },
        },
      },
      solicitadaPor: {
        select: {
          id: true,
          nombre: true,
          usuario: true,
          rol: true,
        },
      },
    },
  });
}

// ============================================================
// AMPLIACIÓN DIRECTA — SOLO SUPERADMIN
// ============================================================

export async function ampliarDirectamente(loteId, usuarioId, datos, usuario) {
  exigirSuperadmin(usuario);

  const idLote = validarId(loteId, "Lote");
  const hectareas = validarDecimal(datos.hectareas, "Las hectáreas a ampliar");
  const motivo = typeof datos.motivo === "string" ? datos.motivo.trim() : "";

  if (!motivo) {
    throw crearError("El motivo de la ampliación es obligatorio.");
  }

  if (motivo.length > 2000) {
    throw crearError("El motivo no puede superar 2000 caracteres.");
  }

  const superadminId = validarId(usuarioId, "Usuario administrador");

  return prisma.$transaction(async (tx) => {
    await bloquearLoteTx(tx, idLote);

    const lote = await tx.loteHerbicida.findFirst({
      where: { id: idLote, activo: true },
    });

    if (!lote) {
      throw crearError("El lote no existe o está inactivo.", 404);
    }

    const areaNeta = new Decimal(lote.areaNeta.toString());

    if (hectareas.gt(areaNeta)) {
      throw crearError(
        `No puedes autorizar más de ${areaNeta.toFixed(4)} ha para este lote.`,
        409,
      );
    }

    if (!lote.fechaInicioCiclo) {
      throw crearError(
        "El lote no tiene un ciclo activo. La ampliación solo puede autorizarse dentro de un ciclo iniciado.",
        409,
      );
    }

    const superficie = await obtenerEstadoSuperficieLote(tx, lote);

    if (superficie.hectareasDisponibles.gt(0)) {
      throw crearError(
        `El lote "${lote.nombre}" todavía tiene ` +
          `${superficie.hectareasDisponibles.toFixed(4)} ha disponibles. ` +
          "La ampliación solo puede autorizarse cuando el lote esté al 100%.",
        409,
      );
    }

    return tx.solicitudAmpliacionLoteHerbicida.create({
      data: {
        loteId: idLote,
        hectareasSolicitadas: hectareas.toString(),
        hectareasAutorizadas: hectareas.toString(),
        motivo,
        solicitadaPorId: superadminId,
        estado: "APROBADA",
        revisadaPorId: superadminId,
        observacionRevision: "Ampliación realizada directamente por SUPERADMIN.",
        fechaRevision: new Date(),
        fechaInicioCiclo: lote.fechaInicioCiclo,
      },
      include: {
        lote: {
          select: {
            id: true,
            nombre: true,
            areaNeta: true,
            finca: { select: { id: true, nombre: true } },
          },
        },
        solicitadaPor: {
          select: { id: true, nombre: true, usuario: true, rol: true },
        },
        revisadaPor: {
          select: { id: true, nombre: true, usuario: true, rol: true },
        },
      },
    });
  }, {
    isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
    maxWait: 10000,
    timeout: 20000,
  });
}

// ============================================================
// REVISAR SOLICITUD — SOLO SUPERADMIN
// ============================================================

export async function revisarSolicitud(solicitudId, usuarioId, datos, usuario) {
  exigirSuperadmin(usuario);

  const id = validarId(solicitudId, "Solicitud");
  const estado = String(datos.estado || "").trim().toUpperCase();

  if (!["APROBADA", "RECHAZADA"].includes(estado)) {
    throw crearError("El estado debe ser APROBADA o RECHAZADA.");
  }

  const observacionRevision =
    typeof datos.observacionRevision === "string"
      ? datos.observacionRevision.trim() || null
      : null;
  const revisadaPorId = validarId(usuarioId, "Usuario revisor");

  return prisma.$transaction(async (tx) => {
    let solicitud = await tx.solicitudAmpliacionLoteHerbicida.findUnique({
      where: { id },
    });

    if (!solicitud) {
      throw crearError("La solicitud no existe.", 404);
    }

    await bloquearLoteTx(tx, solicitud.loteId);
    solicitud = await tx.solicitudAmpliacionLoteHerbicida.findUnique({
      where: { id },
    });

    if (!solicitud) {
      throw crearError("La solicitud no existe.", 404);
    }

    if (solicitud.estado !== "PENDIENTE") {
      throw crearError("Esta solicitud ya fue revisada.", 409);
    }

    let hectareasAutorizadas = null;
    let fechaInicioCiclo = null;

    if (estado === "APROBADA") {
      const lote = await tx.loteHerbicida.findFirst({
        where: { id: solicitud.loteId, activo: true },
      });

      if (!lote) {
        throw crearError("El lote no existe o está inactivo.", 404);
      }

      if (!lote.fechaInicioCiclo) {
        throw crearError(
          "El lote no tiene un ciclo activo. La solicitud no puede aprobarse fuera de un ciclo.",
          409,
        );
      }

      const areaNeta = new Decimal(lote.areaNeta.toString());
      const superficie = await obtenerEstadoSuperficieLote(tx, lote);

      if (superficie.hectareasDisponibles.gt(0)) {
        throw crearError(
          `El lote "${lote.nombre}" todavía tiene ` +
            `${superficie.hectareasDisponibles.toFixed(4)} ha disponibles. ` +
            "La ampliación solo puede aprobarse cuando el lote esté al 100%.",
          409,
        );
      }

      const solicitadas = new Decimal(solicitud.hectareasSolicitadas.toString());

      if (
        datos.hectareasAutorizadas !== undefined &&
        datos.hectareasAutorizadas !== null &&
        String(datos.hectareasAutorizadas).trim() !== ""
      ) {
        hectareasAutorizadas = validarDecimal(
          datos.hectareasAutorizadas,
          "Las hectáreas autorizadas",
        );

        if (hectareasAutorizadas.gt(solicitadas)) {
          throw crearError(
            "Las hectáreas autorizadas no pueden ser mayores que las solicitadas.",
          );
        }

        if (hectareasAutorizadas.gt(areaNeta)) {
          throw crearError(
            `Las hectáreas autorizadas no pueden superar el área del lote (${areaNeta.toFixed(4)} ha).`,
          );
        }
      } else {
        hectareasAutorizadas = solicitadas;
      }

      fechaInicioCiclo = lote.fechaInicioCiclo;
    }

    return tx.solicitudAmpliacionLoteHerbicida.update({
      where: { id },
      data: {
        estado,
        hectareasAutorizadas: hectareasAutorizadas?.toString() ?? null,
        revisadaPorId,
        observacionRevision,
        fechaRevision: new Date(),
        fechaInicioCiclo,
      },
      include: {
        lote: {
          select: {
            id: true,
            nombre: true,
            areaNeta: true,
            finca: { select: { id: true, nombre: true } },
          },
        },
        solicitadaPor: {
          select: { id: true, nombre: true, usuario: true },
        },
        revisadaPor: {
          select: { id: true, nombre: true, usuario: true },
        },
      },
    });
  }, {
    isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
    maxWait: 10000,
    timeout: 20000,
  });
}
