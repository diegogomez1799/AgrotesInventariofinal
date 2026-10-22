import { Prisma } from "@prisma/client";
import prisma from "../config/prisma.js";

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

async function obtenerEstadoSuperficieLote(loteId, areaNeta) {
  const [movimientos, ampliaciones] = await Promise.all([
    prisma.movimientoHerbicida.aggregate({
      where: {
        loteId,
        tipoMovimiento: "SALIDA",
      },
      _sum: {
        hectareasRegistradas: true,
      },
    }),

    prisma.solicitudAmpliacionLoteHerbicida.aggregate({
      where: {
        loteId,
        estado: "APROBADA",
      },
      _sum: {
        hectareasAutorizadas: true,
      },
    }),
  ]);

  const hectareasHistoricas = new Decimal(
    movimientos._sum.hectareasRegistradas?.toString() ?? "0",
  );

  const hectareasAmpliadas = new Decimal(
    ampliaciones._sum.hectareasAutorizadas?.toString() ?? "0",
  );

  const hectareasAplicadasActualmente = Decimal.max(
    new Decimal(0),
    hectareasHistoricas.minus(hectareasAmpliadas),
  );

  const hectareasDisponibles = Decimal.max(
    new Decimal(0),
    new Decimal(areaNeta).minus(hectareasAplicadasActualmente),
  );

  return {
    hectareasHistoricas,
    hectareasAmpliadas,
    hectareasAplicadasActualmente,
    hectareasDisponibles,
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

  const superficie = await obtenerEstadoSuperficieLote(loteId, areaNeta);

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

  const lote = await prisma.loteHerbicida.findFirst({
    where: {
      id: idLote,
      activo: true,
    },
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

  const superficie = await obtenerEstadoSuperficieLote(idLote, areaNeta);

  if (superficie.hectareasDisponibles.gt(0)) {
    throw crearError(
      `El lote "${lote.nombre}" todavía tiene ` +
        `${superficie.hectareasDisponibles.toFixed(4)} ha disponibles. ` +
        "La ampliación solo puede autorizarse cuando el lote esté al 100%.",
      409,
    );
  }

  return prisma.solicitudAmpliacionLoteHerbicida.create({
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
      revisadaPor: {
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
// LISTAR SOLICITUDES
// SUPERADMIN: todas las fincas.
// OTROS ROLES: únicamente su finca.
// ============================================================

export async function listarSolicitudes(filtros = {}, usuario) {
  const sesion = validarUsuario(usuario);
  const where = {};

  if (filtros.estado) {
    const estados = ["PENDIENTE", "APROBADA", "RECHAZADA"];

    if (!estados.includes(filtros.estado)) {
      throw crearError("El estado de solicitud no es válido.");
    }

    where.estado = filtros.estado;
  }

  if (filtros.loteId) {
    where.loteId = validarId(filtros.loteId, "Lote");
  }

  if (sesion.rol !== "SUPERADMIN") {
    where.lote = {
      fincaId: sesion.fincaId,
    };
  } else if (
    filtros.fincaId !== undefined &&
    filtros.fincaId !== null &&
    String(filtros.fincaId).trim() !== ""
  ) {
    where.lote = {
      fincaId: validarId(filtros.fincaId, "Finca"),
    };
  }

  return prisma.solicitudAmpliacionLoteHerbicida.findMany({
    where,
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
      revisadaPor: {
        select: {
          id: true,
          nombre: true,
          usuario: true,
          rol: true,
        },
      },
    },
    orderBy: [{ estado: "asc" }, { fechaCreacion: "desc" }],
  });
}

// ============================================================
// REVISAR SOLICITUD — SOLO SUPERADMIN
// ============================================================

export async function revisarSolicitud(solicitudId, usuarioId, datos, usuario) {
  exigirSuperadmin(usuario);

  const id = validarId(solicitudId, "Solicitud");

  const solicitud = await prisma.solicitudAmpliacionLoteHerbicida.findUnique({
    where: { id },
  });

  if (!solicitud) {
    throw crearError("La solicitud no existe.", 404);
  }

  if (solicitud.estado !== "PENDIENTE") {
    throw crearError("Esta solicitud ya fue revisada.", 409);
  }

  const estado = String(datos.estado || "")
    .trim()
    .toUpperCase();

  if (!["APROBADA", "RECHAZADA"].includes(estado)) {
    throw crearError("El estado debe ser APROBADA o RECHAZADA.");
  }

  const observacionRevision =
    typeof datos.observacionRevision === "string"
      ? datos.observacionRevision.trim() || null
      : null;

  const revisadaPorId = validarId(usuarioId, "Usuario revisor");

  let hectareasAutorizadas = null;

  if (estado === "APROBADA") {
    const lote = await prisma.loteHerbicida.findFirst({
      where: {
        id: solicitud.loteId,
        activo: true,
      },
    });

    if (!lote) {
      throw crearError("El lote no existe o está inactivo.", 404);
    }

    const areaNeta = new Decimal(lote.areaNeta.toString());

    const superficie = await obtenerEstadoSuperficieLote(
      solicitud.loteId,
      areaNeta,
    );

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
  }

  return prisma.solicitudAmpliacionLoteHerbicida.update({
    where: { id },
    data: {
      estado,
      hectareasAutorizadas: hectareasAutorizadas?.toString() ?? null,
      revisadaPorId,
      observacionRevision,
      fechaRevision: new Date(),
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
        },
      },
      revisadaPor: {
        select: {
          id: true,
          nombre: true,
          usuario: true,
        },
      },
    },
  });
}
