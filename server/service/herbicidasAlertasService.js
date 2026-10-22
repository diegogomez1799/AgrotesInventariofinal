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

export async function listarNotificaciones(filtros = {}) {
  const where = {};

  if (filtros.soloNoLeidas === "true") {
    where.leida = false;
  }

  return prisma.notificacionHerbicida.findMany({
    where,
    include: {
      irregularidad: {
        include: {
          movimiento: {
            include: {
              herbicida: {
                select: {
                  id: true,
                  nombre: true,
                  codigo: true,
                },
              },
              finca: {
                select: {
                  id: true,
                  nombre: true,
                },
              },
              lote: {
                select: {
                  id: true,
                  nombre: true,
                },
              },
              registradoPor: {
                select: {
                  id: true,
                  nombre: true,
                  usuario: true,
                },
              },
            },
          },
        },
      },
    },
    orderBy: [{ leida: "asc" }, { fechaCreacion: "desc" }],
  });
}

export async function marcarNotificacionLeida(id) {
  const notificacionId = validarId(id, "Notificación");

  const notificacion = await prisma.notificacionHerbicida.findUnique({
    where: {
      id: notificacionId,
    },
  });

  if (!notificacion) {
    throw crearError("La notificación no existe.", 404);
  }

  if (notificacion.leida) {
    return notificacion;
  }

  return prisma.notificacionHerbicida.update({
    where: {
      id: notificacionId,
    },
    data: {
      leida: true,
      fechaLectura: new Date(),
    },
  });
}

export async function listarIrregularidades(filtros = {}) {
  const where = {};

  if (filtros.estado) {
    const estadosPermitidos = ["PENDIENTE", "REVISADA"];

    if (!estadosPermitidos.includes(filtros.estado)) {
      throw crearError("El estado debe ser PENDIENTE o REVISADA.");
    }

    where.estado = filtros.estado;
  }

  if (filtros.tipo) {
    const tiposPermitidos = ["SUPERFICIE", "CONSUMO"];

    if (!tiposPermitidos.includes(filtros.tipo)) {
      throw crearError("El tipo debe ser SUPERFICIE o CONSUMO.");
    }

    where.tipo = filtros.tipo;
  }

  return prisma.irregularidadHerbicida.findMany({
    where,
    include: {
      movimiento: {
        include: {
          herbicida: {
            select: {
              id: true,
              nombre: true,
              codigo: true,
            },
          },
          finca: {
            select: {
              id: true,
              nombre: true,
            },
          },
          lote: {
            select: {
              id: true,
              nombre: true,
            },
          },
          registradoPor: {
            select: {
              id: true,
              nombre: true,
              usuario: true,
            },
          },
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
    orderBy: [{ estado: "asc" }, { fechaCreacion: "desc" }],
  });
}

export async function marcarIrregularidadRevisada(id, usuarioId) {
  const irregularidadId = validarId(id, "Irregularidad");

  const revisorId = validarId(usuarioId, "Usuario revisor");

  const irregularidad = await prisma.irregularidadHerbicida.findUnique({
    where: {
      id: irregularidadId,
    },
  });

  if (!irregularidad) {
    throw crearError("La irregularidad no existe.", 404);
  }

  if (irregularidad.estado === "REVISADA") {
    return irregularidad;
  }

  return prisma.irregularidadHerbicida.update({
    where: {
      id: irregularidadId,
    },
    data: {
      estado: "REVISADA",
      revisadaPorId: revisorId,
      fechaRevision: new Date(),
    },
  });
}
