import prisma from "../config/prisma.js";

// ------------------------------------------------------------
// UTILIDADES
// ------------------------------------------------------------

function crearError(mensaje, status = 400) {
  const error = new Error(mensaje);
  error.status = status;
  return error;
}

function validarId(id, campo = "Identificador") {
  const valor = String(id ?? "").trim();

  if (!/^[1-9]\d*$/.test(valor)) {
    throw crearError(`${campo} no es válido.`);
  }

  return BigInt(valor);
}

function obtenerIdsFincasAdministrador(usuario) {
  const idsSesion = Array.isArray(usuario.fincaIdsPermitidos)
    ? usuario.fincaIdsPermitidos
    : [];

  const idsAsignados = Array.isArray(usuario.fincasAsignadas)
    ? usuario.fincasAsignadas.map((finca) => finca.id)
    : [];

  const ids = idsSesion.length > 0 ? idsSesion : idsAsignados;

  const unicos = new Map();

  for (const id of ids) {
    const fincaId = validarId(id, "Identificador de finca");
    unicos.set(fincaId.toString(), fincaId);
  }

  if (unicos.size === 0) {
    throw crearError("Tu usuario no tiene fincas asignadas.", 403);
  }

  return [...unicos.values()];
}

function obtenerAcceso(usuario) {
  if (!usuario) {
    throw crearError("No hay un usuario autenticado.", 401);
  }

  if (usuario.rol === "SUPERADMIN") {
    return {
      rol: "SUPERADMIN",
      fincaId: null,
      fincaIds: null,
    };
  }

  if (usuario.rol === "ADMINISTRADOR") {
    return {
      rol: "ADMINISTRADOR",
      fincaId: null,
      fincaIds: obtenerIdsFincasAdministrador(usuario),
    };
  }

  if (usuario.rol === "ALMACENISTA") {
    if (!usuario.fincaId) {
      throw crearError("Tu usuario no tiene una finca asignada.", 403);
    }

    return {
      rol: "ALMACENISTA",
      fincaId: validarId(usuario.fincaId, "Finca asignada"),
      fincaIds: null,
    };
  }

  throw crearError("No tienes permisos para gestionar observaciones.", 403);
}

function resolverFincaParaCrear(datos, acceso) {
  const fincaSolicitada =
    datos.fincaId === undefined ||
    datos.fincaId === null ||
    String(datos.fincaId).trim() === ""
      ? null
      : validarId(datos.fincaId, "Finca");

  if (acceso.rol === "SUPERADMIN") {
    if (fincaSolicitada === null) {
      throw crearError("Debes seleccionar la finca de la observación.");
    }

    return fincaSolicitada;
  }

  if (acceso.rol === "ALMACENISTA") {
    if (fincaSolicitada !== null && fincaSolicitada !== acceso.fincaId) {
      throw crearError("No puedes crear observaciones para otra finca.", 403);
    }

    return acceso.fincaId;
  }

  // ADMINISTRADOR: puede seleccionar únicamente una finca asignada.
  if (fincaSolicitada !== null) {
    const autorizado = acceso.fincaIds.some((id) => id === fincaSolicitada);

    if (!autorizado) {
      throw crearError(
        "No tienes permisos para crear observaciones en esta finca.",
        403,
      );
    }

    return fincaSolicitada;
  }

  // Si solo tiene una finca, se puede resolver automáticamente.
  if (acceso.fincaIds.length === 1) {
    return acceso.fincaIds[0];
  }

  throw crearError("Debes seleccionar una de tus fincas asignadas.");
}

function resolverFincaParaConsultar(fincaSolicitada, acceso) {
  if (
    fincaSolicitada === undefined ||
    fincaSolicitada === null ||
    String(fincaSolicitada).trim() === ""
  ) {
    return null;
  }

  const fincaId = validarId(fincaSolicitada, "Finca");

  if (acceso.rol === "SUPERADMIN") {
    return fincaId;
  }

  if (acceso.rol === "ALMACENISTA") {
    if (fincaId !== acceso.fincaId) {
      throw crearError("No tienes permisos para consultar otra finca.", 403);
    }

    return fincaId;
  }

  const autorizado = acceso.fincaIds.some((id) => id === fincaId);

  if (!autorizado) {
    throw crearError("No tienes permisos para consultar esta finca.", 403);
  }

  return fincaId;
}

function validarContenido(contenido) {
  if (typeof contenido !== "string" || !contenido.trim()) {
    throw crearError("El contenido de la observación es obligatorio.");
  }

  const texto = contenido.trim();

  if (texto.length > 10000) {
    throw crearError("La observación no puede superar los 10.000 caracteres.");
  }

  return texto;
}

// ------------------------------------------------------------
// CREAR OBSERVACIÓN
// ------------------------------------------------------------

export async function crearObservacion(datos, usuario) {
  const acceso = obtenerAcceso(usuario);

  const fincaId = resolverFincaParaCrear(datos, acceso);
  const usuarioId = validarId(usuario.id, "Usuario");
  const contenido = validarContenido(datos.contenido);

  // Confirmar que la finca existe y está activa.
  const finca = await prisma.fincaHerbicida.findFirst({
    where: {
      id: fincaId,
      activo: true,
    },
    select: {
      id: true,
    },
  });

  if (!finca) {
    throw crearError("La finca no existe o está inactiva.", 404);
  }

  // El movimiento es opcional.
  let movimientoId = null;

  if (
    datos.movimientoId !== undefined &&
    datos.movimientoId !== null &&
    String(datos.movimientoId).trim() !== ""
  ) {
    movimientoId = validarId(datos.movimientoId, "Movimiento");

    // Evita asociar una observación a un movimiento de otra finca.
    const movimiento = await prisma.movimientoHerbicida.findFirst({
      where: {
        id: movimientoId,
        fincaId,
      },
      select: {
        id: true,
      },
    });

    if (!movimiento) {
      throw crearError(
        "El movimiento no existe o no pertenece a la finca seleccionada.",
        403,
      );
    }
  }

  return prisma.observacionHerbicida.create({
    data: {
      fincaId,
      usuarioId,
      movimientoId,
      contenido,
    },
    include: {
      finca: {
        select: {
          id: true,
          nombre: true,
        },
      },
      usuario: {
        select: {
          id: true,
          nombre: true,
          usuario: true,
          rol: true,
        },
      },
      movimiento: {
        select: {
          id: true,
          tipoMovimiento: true,
          nombreOperativo: true,
          fincaId: true,
          loteId: true,
        },
      },
    },
  });
}

// ------------------------------------------------------------
// CONSULTAR ÚLTIMAS OBSERVACIONES
// ------------------------------------------------------------

export async function listarObservaciones(filtros = {}, usuario) {
  const acceso = obtenerAcceso(usuario);

  const limiteSolicitado = Number(filtros.limite ?? 20);

  if (!Number.isInteger(limiteSolicitado) || limiteSolicitado < 1) {
    throw crearError("El límite de observaciones debe ser un entero positivo.");
  }

  const limite = Math.min(limiteSolicitado, 100);

  const fincaId = resolverFincaParaConsultar(filtros.fincaId, acceso);

  const where = {};

  if (acceso.rol === "ADMINISTRADOR") {
    where.fincaId = fincaId ?? {
      in: acceso.fincaIds,
    };
  } else if (acceso.rol === "ALMACENISTA") {
    where.fincaId = acceso.fincaId;
  } else if (fincaId !== null) {
    where.fincaId = fincaId;
  }

  return prisma.observacionHerbicida.findMany({
    where,
    take: limite,
    orderBy: [
      {
        fechaCreacion: "desc",
      },
      {
        id: "desc",
      },
    ],
    include: {
      finca: {
        select: {
          id: true,
          nombre: true,
        },
      },
      usuario: {
        select: {
          id: true,
          nombre: true,
          usuario: true,
          rol: true,
        },
      },
      movimiento: {
        select: {
          id: true,
          tipoMovimiento: true,
          nombreOperativo: true,
          fincaId: true,
          loteId: true,
        },
      },
    },
  });
}
