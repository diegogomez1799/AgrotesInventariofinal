import prisma from "../config/prisma.js";

function crearError(mensaje, status = 400) {
  const error = new Error(mensaje);
  error.status = status;
  return error;
}

function validarId(id) {
  const valor = String(id ?? "").trim();

  if (!/^[1-9]\d*$/.test(valor)) {
    throw crearError("El identificador no es válido.");
  }

  return BigInt(valor);
}

function validarNombre(nombre) {
  if (typeof nombre !== "string" || !nombre.trim()) {
    throw crearError("El nombre es obligatorio.");
  }

  return nombre.trim();
}

function validarDecimal(valor, campo, { obligatorio = true, minimo = 0 } = {}) {
  if (valor === undefined || valor === null || valor === "") {
    if (!obligatorio) return null;

    throw crearError(`${campo} es obligatorio.`);
  }

  const texto = String(valor).trim();

  // Evitar notación exponencial y formatos ambiguos.
  if (!/^\d+(\.\d+)?$/.test(texto)) {
    throw crearError(`${campo} debe ser un número decimal válido.`);
  }

  const numero = Number(texto);

  if (!Number.isFinite(numero) || numero < minimo) {
    throw crearError(`${campo} debe ser mayor o igual a ${minimo}.`);
  }

  return texto;
}

function validarCodigo(codigo) {
  if (codigo === undefined || codigo === null || codigo === "") {
    return null;
  }

  if (typeof codigo !== "string") {
    throw crearError("El código debe ser texto.");
  }

  return codigo.trim() || null;
}

// ------------------------------------------------------------
// CONTROL DE ACCESO POR FINCA
// ------------------------------------------------------------

function obtenerAccesoFincas(usuario) {
  if (!usuario) {
    throw crearError(
      "No se recibió el usuario autenticado para validar la finca.",
      401,
    );
  }

  if (usuario.rol === "SUPERADMIN") {
    return {
      rol: usuario.rol,
      fincaId: null,
      fincaIds: null,
    };
  }

  if (usuario.rol === "ADMINISTRADOR") {
    const idsRecibidos = Array.isArray(usuario.fincaIdsPermitidos)
      ? usuario.fincaIdsPermitidos
      : Array.isArray(usuario.fincasAsignadas)
        ? usuario.fincasAsignadas.map((finca) => finca.id)
        : [];

    const fincasUnicas = new Map();

    for (const id of idsRecibidos) {
      const fincaId = validarId(id);
      fincasUnicas.set(fincaId.toString(), fincaId);
    }

    const fincaIds = [...fincasUnicas.values()];

    if (fincaIds.length === 0) {
      throw crearError("Tu usuario no tiene fincas asignadas.", 403);
    }

    return {
      rol: usuario.rol,
      fincaId: null,
      fincaIds,
    };
  }

  if (usuario.rol === "ALMACENISTA") {
    if (
      usuario.fincaId === null ||
      usuario.fincaId === undefined ||
      String(usuario.fincaId).trim() === ""
    ) {
      throw crearError("Tu usuario no tiene una finca asignada.", 403);
    }

    const fincaId = validarId(usuario.fincaId);

    return {
      rol: usuario.rol,
      fincaId,
      fincaIds: null,
    };
  }

  throw crearError("No tienes permisos para consultar estos datos.", 403);
}

function validarFincaSolicitada(fincaIdSolicitada, fincaIdUsuario) {
  if (
    fincaIdSolicitada !== undefined &&
    fincaIdSolicitada !== null &&
    String(fincaIdSolicitada).trim() !== ""
  ) {
    const fincaId = validarId(fincaIdSolicitada);

    if (fincaId !== fincaIdUsuario) {
      throw crearError("No tienes permisos para consultar otra finca.", 403);
    }
  }

  return fincaIdUsuario;
}

function validarFincaAdministrador(fincaIdSolicitada, fincaIdsPermitidos) {
  if (
    fincaIdSolicitada === undefined ||
    fincaIdSolicitada === null ||
    String(fincaIdSolicitada).trim() === ""
  ) {
    return fincaIdsPermitidos;
  }

  const fincaId = validarId(fincaIdSolicitada);

  if (!fincaIdsPermitidos.some((id) => id === fincaId)) {
    throw crearError("No tienes permisos para consultar esta finca.", 403);
  }

  return [fincaId];
}

// ------------------------------------------------------------
// FINCAS
// ------------------------------------------------------------

export async function listarFincas(usuario) {
  const acceso = obtenerAccesoFincas(usuario);

  const where = {
    activo: true,
  };

  if (acceso.rol === "ALMACENISTA") {
    where.id = acceso.fincaId;
  } else if (acceso.rol === "ADMINISTRADOR") {
    where.id = {
      in: acceso.fincaIds,
    };
  }

  return prisma.fincaHerbicida.findMany({
    where,
    orderBy: {
      nombre: "asc",
    },
  });
}

export async function crearFinca(datos) {
  return prisma.fincaHerbicida.create({
    data: {
      nombre: validarNombre(datos.nombre),
      codigo: validarCodigo(datos.codigo),
    },
  });
}

export async function actualizarFinca(id, datos) {
  const data = {};

  if (datos.nombre !== undefined) {
    data.nombre = validarNombre(datos.nombre);
  }

  if (datos.codigo !== undefined) {
    data.codigo = validarCodigo(datos.codigo);
  }

  if (typeof datos.activo === "boolean") {
    data.activo = datos.activo;
  }

  if (Object.keys(data).length === 0) {
    throw crearError("No hay campos válidos para actualizar.");
  }

  return prisma.fincaHerbicida.update({
    where: {
      id: validarId(id),
    },
    data,
  });
}

// ------------------------------------------------------------
// LOTES
// ------------------------------------------------------------

export async function listarLotes(fincaIdSolicitada, usuario) {
  const acceso = obtenerAccesoFincas(usuario);
  const where = { activo: true };

  if (acceso.rol === "ALMACENISTA") {
    where.fincaId = validarFincaSolicitada(fincaIdSolicitada, acceso.fincaId);
  } else if (acceso.rol === "ADMINISTRADOR") {
    where.fincaId = {
      in: validarFincaAdministrador(fincaIdSolicitada, acceso.fincaIds),
    };
  } else if (
    fincaIdSolicitada !== undefined &&
    fincaIdSolicitada !== null &&
    String(fincaIdSolicitada).trim() !== ""
  ) {
    where.fincaId = validarId(fincaIdSolicitada);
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
    orderBy: [{ fincaId: "asc" }, { nombre: "asc" }],
  });

  if (lotes.length === 0) return [];

  const lotesConCiclo = lotes.filter((lote) => lote.fechaInicioCiclo !== null);

  const movimientos = lotesConCiclo.length
    ? await prisma.movimientoHerbicida.groupBy({
        by: ["loteId"],
        where: {
          tipoMovimiento: "SALIDA",
          OR: lotesConCiclo.map((lote) => ({
            loteId: lote.id,
            fechaMovimiento: {
              gte: lote.fechaInicioCiclo,
              ...(lote.fechaFinCiclo ? { lte: lote.fechaFinCiclo } : {}),
            },
            OR: [{ aplicacionId: null }, { rolEnAplicacion: "PRINCIPAL" }],
          })),
        },
        _sum: {
          hectareasRegistradas: true,
        },
      })
    : [];

  const aplicadasPorLote = new Map();

  for (const movimiento of movimientos) {
    if (movimiento.loteId === null) continue;

    aplicadasPorLote.set(
      String(movimiento.loteId),
      Number(movimiento._sum.hectareasRegistradas?.toString() ?? "0"),
    );
  }

  const ampliaciones = lotesConCiclo.length
    ? await prisma.solicitudAmpliacionLoteHerbicida.groupBy({
        by: ["loteId"],
        where: {
          estado: "APROBADA",
          OR: lotesConCiclo.map((lote) => ({
            loteId: lote.id,
            fechaInicioCiclo: lote.fechaInicioCiclo,
          })),
        },
        _sum: {
          hectareasAutorizadas: true,
        },
      })
    : [];

  const ampliadasPorLote = new Map();

  for (const ampliacion of ampliaciones) {
    ampliadasPorLote.set(
      String(ampliacion.loteId),
      Number(ampliacion._sum.hectareasAutorizadas?.toString() ?? "0"),
    );
  }

  return lotes.map((lote) => {
    const loteId = String(lote.id);
    const areaNeta = Number(lote.areaNeta.toString());

    const hectareasAplicadas = lote.fechaInicioCiclo
      ? (aplicadasPorLote.get(loteId) ?? 0)
      : 0;

    const hectareasAmpliadas = ampliadasPorLote.get(loteId) ?? 0;
    const capacidadTotal = areaNeta + hectareasAmpliadas;

    const hectareasDisponibles = Math.max(
      0,
      capacidadTotal - hectareasAplicadas,
    );

    const porcentajeAplicado =
      capacidadTotal > 0
        ? Math.min(100, (hectareasAplicadas / capacidadTotal) * 100)
        : 0;

    const bloqueado = hectareasDisponibles <= 0;

    return {
      ...lote,
      resumenSuperficie: {
        areaNeta: areaNeta.toFixed(4),
        hectareasAmpliadas: hectareasAmpliadas.toFixed(4),
        capacidadTotal: capacidadTotal.toFixed(4),
        hectareasAplicadas: hectareasAplicadas.toFixed(4),
        hectareasDisponibles: hectareasDisponibles.toFixed(4),
        porcentajeAplicado: porcentajeAplicado.toFixed(2),
        bloqueado,
        estado: bloqueado ? "BLOQUEADO" : "DISPONIBLE",
      },
    };
  });
}

export async function crearLote(datos) {
  const fincaId = validarId(datos.fincaId);

  const areaNeta = validarDecimal(datos.areaNeta, "El área neta");

  const areaBruta = validarDecimal(datos.areaBruta, "El área bruta", {
    obligatorio: false,
  });

  const finca = await prisma.fincaHerbicida.findFirst({
    where: {
      id: fincaId,
      activo: true,
    },
  });

  if (!finca) {
    throw crearError("La finca no existe o está inactiva.", 404);
  }

  return prisma.loteHerbicida.create({
    data: {
      fincaId,
      nombre: validarNombre(datos.nombre),
      areaNeta,
      areaBruta,
    },
    include: {
      finca: {
        select: {
          id: true,
          nombre: true,
        },
      },
    },
  });
}

export async function actualizarLote(id, datos) {
  const loteId = validarId(id);
  const data = {};

  if (datos.nombre !== undefined) {
    data.nombre = validarNombre(datos.nombre);
  }

  if (datos.areaBruta !== undefined) {
    data.areaBruta = validarDecimal(datos.areaBruta, "El área bruta", {
      obligatorio: false,
    });
  }

  if (datos.fincaId !== undefined) {
    const fincaId = validarId(datos.fincaId);

    const finca = await prisma.fincaHerbicida.findFirst({
      where: {
        id: fincaId,
        activo: true,
      },
    });

    if (!finca) {
      throw crearError("La finca no existe o está inactiva.", 404);
    }

    data.fincaId = fincaId;
  }

  if (typeof datos.activo === "boolean") {
    data.activo = datos.activo;
  }

  if (Object.keys(data).length === 0) {
    throw crearError("No hay campos válidos para actualizar.");
  }

  return prisma.loteHerbicida.update({
    where: {
      id: loteId,
    },
    data,
    include: {
      finca: {
        select: {
          id: true,
          nombre: true,
        },
      },
    },
  });
}

// ------------------------------------------------------------
// HERBICIDAS
// ------------------------------------------------------------

export async function listarHerbicidas() {
  return prisma.herbicida.findMany({
    where: {
      activo: true,
    },
    orderBy: {
      nombre: "asc",
    },
  });
}

export async function crearHerbicida(datos) {
  const dosis = validarDecimal(
    datos.ccPorHectarea,
    "La dosis en CC por hectárea",
    {
      minimo: 0.000001,
    },
  );

  return prisma.herbicida.create({
    data: {
      nombre: validarNombre(datos.nombre),
      codigo: validarCodigo(datos.codigo),
      unidadMedida: "CC",
      ccPorHectarea: dosis,
    },
  });
}

export async function actualizarHerbicida(id, datos) {
  const data = {};

  if (datos.nombre !== undefined) {
    data.nombre = validarNombre(datos.nombre);
  }

  if (datos.codigo !== undefined) {
    data.codigo = validarCodigo(datos.codigo);
  }

  if (datos.ccPorHectarea !== undefined) {
    data.ccPorHectarea = validarDecimal(
      datos.ccPorHectarea,
      "La dosis en CC por hectárea",
      {
        minimo: 0.000001,
      },
    );
  }

  if (typeof datos.activo === "boolean") {
    data.activo = datos.activo;
  }

  if (Object.keys(data).length === 0) {
    throw crearError("No hay campos válidos para actualizar.");
  }

  return prisma.herbicida.update({
    where: {
      id: validarId(id),
    },
    data,
  });
}
