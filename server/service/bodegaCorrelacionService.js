// ============================================================
// bodegaCorrelacionService.js
// ============================================================
//
// CORRELACIÓN:
//
// BodegaERP
//     ↓
// BodegaCorrelacion
//     ↓
// BodegaValorizado
//
// La correlación se guarda por IDs reales de PostgreSQL.
// Los nombres solamente se utilizan para resolver la
// correlación inicial.
//
// ============================================================

import prisma from "../config/prisma.js";

// ============================================================
// CONFIGURACIÓN DE CORRELACIÓN INICIAL
// ============================================================
//
// IZQUIERDA:
//    nombre que viene del VALORIZADO
//
// DERECHA:
//    nombre que debe existir en ERP
//
// Estos nombres provienen de la correlación validada
// del proyecto anterior.
//
// ============================================================

const CORRELACION_BODEGAS = {
  GAIRA: "GAIRA",

  TAIWAN: "TAIWAN",

  "EXPORTACION PLATANO GAIRA": "EXPORTACION PLATANO GAIRA",

  "EXPORTACIONES GAIRA": "EXPORTACIONES GAIRA",

  "EXPORTACIONES SANTA MARTA": "EXPORTACIONES SANTA MARTA",

  "BODEGA CASA VERDE GAIRA": "VERDE01",

  "PALMA AGROGAIRA": "PALMA AGROGAIRA",

  "CULTIVO DE COCO AGROGAIRA": "CULTIVO DE COCO AGROGAIRA",

  VENECIA: "VENECIA",

  TABANO: "TABANO",

  "EXPORTACIONES AGROTES": "EXPORTACIONES AGROTES",

  "EXPORTACION PLATANO AGROTES": "PLATANO AGROTES",

  "SANTA MARTA AGROTES": "EXPORTACIONES SANTA MARTA - AGROTES",
};

// ============================================================
// NORMALIZAR TEXTO
// ============================================================

function normalizarTexto(valor) {
  return String(valor ?? "")
    .trim()
    .replace(/\s+/g, " ")
    .toUpperCase();
}

// ============================================================
// VALIDAR ID
// ============================================================

function convertirId(valor, nombreCampo) {
  const id = Number(valor);

  if (!Number.isSafeInteger(id) || id <= 0) {
    throw new Error(`${nombreCampo} no es válido.`);
  }

  return BigInt(id);
}

// ============================================================
// OBTENER TODAS LAS CORRELACIONES
// ============================================================

export async function obtenerCorrelaciones() {
  const correlaciones = await prisma.bodegaCorrelacion.findMany({
    where: {
      activo: true,
    },
    orderBy: [
      {
        bodegaValorizado: {
          nombre: "asc",
        },
      },
    ],
    include: {
      bodegaErp: {
        select: {
          id: true,
          codigo: true,
          nombre: true,
          activo: true,
        },
      },
      bodegaValorizado: {
        select: {
          id: true,
          nombre: true,
          activo: true,
        },
      },
    },
  });

  return correlaciones.map((correlacion) => ({
    id: correlacion.id.toString(),

    bodegaErpId: correlacion.bodegaErpId.toString(),
    bodegaErp: correlacion.bodegaErp.nombre,

    bodegaValorizadoId: correlacion.bodegaValorizadoId.toString(),
    bodegaValorizado: correlacion.bodegaValorizado.nombre,

    nombreMostrar: correlacion.nombreMostrar,

    activo: correlacion.activo,
  }));
}

// ============================================================
// BUSCAR CORRELACIÓN POR BODEGA VALORIZADO
// ============================================================

export async function buscarCorrelacionBodegaValorizado(bodegaValorizadoId) {
  const id = convertirId(bodegaValorizadoId, "bodegaValorizadoId");

  const correlacion = await prisma.bodegaCorrelacion.findFirst({
    where: {
      bodegaValorizadoId: id,
      activo: true,
    },
    include: {
      bodegaErp: {
        select: {
          id: true,
          codigo: true,
          nombre: true,
          activo: true,
        },
      },
      bodegaValorizado: {
        select: {
          id: true,
          nombre: true,
          activo: true,
        },
      },
    },
  });

  if (!correlacion) {
    return null;
  }

  return {
    id: correlacion.id.toString(),

    bodegaErpId: correlacion.bodegaErpId.toString(),
    bodegaErp: correlacion.bodegaErp.nombre,

    bodegaValorizadoId: correlacion.bodegaValorizadoId.toString(),
    bodegaValorizado: correlacion.bodegaValorizado.nombre,

    nombreMostrar: correlacion.nombreMostrar,

    activo: correlacion.activo,
  };
}

// ============================================================
// CREAR CORRELACIÓN MANUAL
// ============================================================

export async function crearCorrelacion({
  bodegaErpId,
  bodegaValorizadoId,
  nombreMostrar,
}) {
  const erpId = convertirId(bodegaErpId, "bodegaErpId");

  const valorizadoId = convertirId(bodegaValorizadoId, "bodegaValorizadoId");

  const nombre = String(nombreMostrar ?? "").trim();

  if (!nombre) {
    throw new Error("El nombreMostrar es obligatorio.");
  }

  const [bodegaErp, bodegaValorizado] = await Promise.all([
    prisma.bodegaERP.findUnique({
      where: {
        id: erpId,
      },
    }),

    prisma.bodegaValorizado.findUnique({
      where: {
        id: valorizadoId,
      },
    }),
  ]);

  if (!bodegaErp) {
    throw new Error(`No existe la bodega ERP con ID ${erpId}.`);
  }

  if (!bodegaErp.activo) {
    throw new Error(`La bodega ERP "${bodegaErp.nombre}" está inactiva.`);
  }

  if (!bodegaValorizado) {
    throw new Error(`No existe la bodega Valorizado con ID ${valorizadoId}.`);
  }

  if (!bodegaValorizado.activo) {
    throw new Error(
      `La bodega Valorizado "${bodegaValorizado.nombre}" está inactiva.`,
    );
  }

  const existente = await prisma.bodegaCorrelacion.findUnique({
    where: {
      bodegaErpId_bodegaValorizadoId: {
        bodegaErpId: erpId,
        bodegaValorizadoId: valorizadoId,
      },
    },
  });

  if (existente) {
    throw new Error("La correlación entre estas dos bodegas ya existe.");
  }

  const correlacion = await prisma.bodegaCorrelacion.create({
    data: {
      bodegaErpId: erpId,
      bodegaValorizadoId: valorizadoId,
      nombreMostrar: nombre,
      activo: true,
    },
    include: {
      bodegaErp: {
        select: {
          id: true,
          nombre: true,
        },
      },
      bodegaValorizado: {
        select: {
          id: true,
          nombre: true,
        },
      },
    },
  });

  return {
    id: correlacion.id.toString(),

    bodegaErpId: correlacion.bodegaErpId.toString(),

    bodegaErp: correlacion.bodegaErp.nombre,

    bodegaValorizadoId: correlacion.bodegaValorizadoId.toString(),

    bodegaValorizado: correlacion.bodegaValorizado.nombre,

    nombreMostrar: correlacion.nombreMostrar,

    activo: correlacion.activo,
  };
}

// ============================================================
// ACTUALIZAR CORRELACIÓN
// ============================================================

export async function actualizarCorrelacion(
  correlacionId,
  { bodegaErpId, bodegaValorizadoId, nombreMostrar },
) {
  const id = convertirId(correlacionId, "correlacionId");

  const actual = await prisma.bodegaCorrelacion.findUnique({
    where: {
      id,
    },
  });

  if (!actual) {
    throw new Error(`No existe la correlación con ID ${id}.`);
  }

  const data = {};

  if (bodegaErpId !== undefined && bodegaErpId !== null) {
    const nuevoErpId = convertirId(bodegaErpId, "bodegaErpId");

    const bodegaErp = await prisma.bodegaERP.findUnique({
      where: {
        id: nuevoErpId,
      },
    });

    if (!bodegaErp) {
      throw new Error(`No existe la bodega ERP con ID ${nuevoErpId}.`);
    }

    if (!bodegaErp.activo) {
      throw new Error(`La bodega ERP "${bodegaErp.nombre}" está inactiva.`);
    }

    data.bodegaErpId = nuevoErpId;
  }

  if (bodegaValorizadoId !== undefined && bodegaValorizadoId !== null) {
    const nuevoValorizadoId = convertirId(
      bodegaValorizadoId,
      "bodegaValorizadoId",
    );

    const bodegaValorizado = await prisma.bodegaValorizado.findUnique({
      where: {
        id: nuevoValorizadoId,
      },
    });

    if (!bodegaValorizado) {
      throw new Error(
        `No existe la bodega Valorizado con ID ${nuevoValorizadoId}.`,
      );
    }

    if (!bodegaValorizado.activo) {
      throw new Error(
        `La bodega Valorizado "${bodegaValorizado.nombre}" está inactiva.`,
      );
    }

    data.bodegaValorizadoId = nuevoValorizadoId;
  }

  if (nombreMostrar !== undefined) {
    const nombre = String(nombreMostrar ?? "").trim();

    if (!nombre) {
      throw new Error("El nombreMostrar no puede estar vacío.");
    }

    data.nombreMostrar = nombre;
  }

  const nuevoErpId = data.bodegaErpId ?? actual.bodegaErpId;

  const nuevoValorizadoId =
    data.bodegaValorizadoId ?? actual.bodegaValorizadoId;

  const duplicada = await prisma.bodegaCorrelacion.findFirst({
    where: {
      id: {
        not: id,
      },
      bodegaErpId: nuevoErpId,
      bodegaValorizadoId: nuevoValorizadoId,
    },
  });

  if (duplicada) {
    throw new Error("Ya existe otra correlación con estas dos bodegas.");
  }

  const actualizada = await prisma.bodegaCorrelacion.update({
    where: {
      id,
    },
    data,
    include: {
      bodegaErp: {
        select: {
          id: true,
          nombre: true,
        },
      },
      bodegaValorizado: {
        select: {
          id: true,
          nombre: true,
        },
      },
    },
  });

  return {
    id: actualizada.id.toString(),

    bodegaErpId: actualizada.bodegaErpId.toString(),

    bodegaErp: actualizada.bodegaErp.nombre,

    bodegaValorizadoId: actualizada.bodegaValorizadoId.toString(),

    bodegaValorizado: actualizada.bodegaValorizado.nombre,

    nombreMostrar: actualizada.nombreMostrar,

    activo: actualizada.activo,
  };
}

// ============================================================
// DESACTIVAR CORRELACIÓN
// ============================================================

export async function desactivarCorrelacion(correlacionId) {
  const id = convertirId(correlacionId, "correlacionId");

  const actual = await prisma.bodegaCorrelacion.findUnique({
    where: {
      id,
    },
  });

  if (!actual) {
    throw new Error(`No existe la correlación con ID ${id}.`);
  }

  if (!actual.activo) {
    return {
      id: actual.id.toString(),
      activo: false,
      mensaje: "La correlación ya estaba inactiva.",
    };
  }

  const correlacion = await prisma.bodegaCorrelacion.update({
    where: {
      id,
    },
    data: {
      activo: false,
    },
  });

  return {
    id: correlacion.id.toString(),
    activo: correlacion.activo,
    mensaje: "La correlación fue desactivada correctamente.",
  };
}

// ============================================================
// GENERAR CORRELACIONES INICIALES
// ============================================================
//
// Utiliza la configuración heredada del proyecto anterior,
// pero resuelve los IDs actuales de PostgreSQL.
//
// NO modifica bodegas.
// NO modifica productos.
// NO modifica importaciones.
//
// Solamente crea las relaciones que correspondan.
// ============================================================

export async function generarCorrelacionesIniciales() {
  const resultados = [];
  const noEncontrados = [];

  const bodegasValorizado = await prisma.bodegaValorizado.findMany({
    where: {
      activo: true,
    },
    select: {
      id: true,
      nombre: true,
    },
    orderBy: {
      nombre: "asc",
    },
  });

  const bodegasErp = await prisma.bodegaERP.findMany({
    where: {
      activo: true,
    },
    select: {
      id: true,
      nombre: true,
      codigo: true,
    },
    orderBy: {
      nombre: "asc",
    },
  });

  const mapaValorizado = new Map();

  for (const bodega of bodegasValorizado) {
    mapaValorizado.set(normalizarTexto(bodega.nombre), bodega);
  }

  const mapaErp = new Map();

  for (const bodega of bodegasErp) {
    mapaErp.set(normalizarTexto(bodega.nombre), bodega);
  }

  for (const [nombreValorizado, nombreErp] of Object.entries(
    CORRELACION_BODEGAS,
  )) {
    const claveValorizado = normalizarTexto(nombreValorizado);

    const claveErp = normalizarTexto(nombreErp);

    const bodegaValorizado = mapaValorizado.get(claveValorizado);

    if (!bodegaValorizado) {
      noEncontrados.push({
        bodegaValorizado: nombreValorizado,
        bodegaErp: nombreErp,
        motivo: "No existe la bodega Valorizado.",
      });

      continue;
    }

    const bodegaErp = mapaErp.get(claveErp);

    if (!bodegaErp) {
      noEncontrados.push({
        bodegaValorizado: nombreValorizado,
        bodegaErp: nombreErp,
        motivo: "No existe la bodega ERP.",
      });

      continue;
    }

    const existente = await prisma.bodegaCorrelacion.findUnique({
      where: {
        bodegaErpId_bodegaValorizadoId: {
          bodegaErpId: bodegaErp.id,
          bodegaValorizadoId: bodegaValorizado.id,
        },
      },
    });

    if (existente) {
      if (!existente.activo) {
        await prisma.bodegaCorrelacion.update({
          where: {
            id: existente.id,
          },
          data: {
            activo: true,
          },
        });
      }

      resultados.push({
        id: existente.id.toString(),
        bodegaErpId: bodegaErp.id.toString(),
        bodegaErp: bodegaErp.nombre,
        bodegaValorizadoId: bodegaValorizado.id.toString(),
        bodegaValorizado: bodegaValorizado.nombre,
        nombreMostrar: existente.nombreMostrar,
        existente: true,
      });

      continue;
    }

    const correlacion = await prisma.bodegaCorrelacion.create({
      data: {
        bodegaErpId: bodegaErp.id,
        bodegaValorizadoId: bodegaValorizado.id,
        nombreMostrar: bodegaValorizado.nombre,
        activo: true,
      },
    });

    resultados.push({
      id: correlacion.id.toString(),
      bodegaErpId: bodegaErp.id.toString(),
      bodegaErp: bodegaErp.nombre,
      bodegaValorizadoId: bodegaValorizado.id.toString(),
      bodegaValorizado: bodegaValorizado.nombre,
      nombreMostrar: correlacion.nombreMostrar,
      existente: false,
    });
  }

  return {
    totalConfiguradas: Object.keys(CORRELACION_BODEGAS).length,

    correlacionesProcesadas: resultados.length,

    noEncontrados: noEncontrados.length,

    detalle: resultados,

    detalleNoEncontrados: noEncontrados,
  };
}
