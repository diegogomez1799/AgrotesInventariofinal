import { Prisma } from "@prisma/client";
import prisma from "../config/prisma.js";

const Decimal = Prisma.Decimal;
const CERO = new Decimal(0);

// ------------------------------------------------------------
// UTILIDADES
// ------------------------------------------------------------

function crearError(mensaje, status = 400) {
  const error = new Error(mensaje);
  error.status = status;
  return error;
}

function validarId(valor, campo) {
  const texto = String(valor ?? "").trim();

  if (!/^[1-9]\d*$/.test(texto)) {
    throw crearError(`${campo} no es válido.`);
  }

  return BigInt(texto);
}

function decimal(valor) {
  return new Decimal(valor?.toString?.() ?? valor ?? 0);
}

function formatoDecimal(valor, decimales = 6) {
  return valor === null ? null : valor.toFixed(decimales);
}

function porcentaje(diferencia, recomendado) {
  if (recomendado === null || recomendado.lte(0)) {
    return null;
  }

  return diferencia.div(recomendado).times(100).toFixed(2);
}

function agruparPor(elementos, obtenerClave) {
  const grupos = new Map();

  for (const elemento of elementos) {
    const clave = obtenerClave(elemento);

    if (!grupos.has(clave)) {
      grupos.set(clave, []);
    }

    grupos.get(clave).push(elemento);
  }

  return grupos;
}

// ------------------------------------------------------------
// VALIDAR PERMISOS DE FINCAS
// ------------------------------------------------------------

function obtenerAccesoFincas(usuario, fincaSolicitada) {
  if (!usuario) {
    throw crearError("Usuario no autenticado.", 401);
  }

  if (usuario.rol === "SUPERADMIN") {
    return {
      rol: usuario.rol,
      fincaIds: null,
      fincaSolicitada: fincaSolicitada
        ? validarId(fincaSolicitada, "Finca")
        : null,
    };
  }

  let fincaIds = [];

  if (usuario.rol === "ALMACENISTA") {
    if (!usuario.fincaId) {
      throw crearError("Tu usuario no tiene una finca asignada.", 403);
    }

    fincaIds = [validarId(usuario.fincaId, "Finca asignada")];
  } else if (usuario.rol === "ADMINISTRADOR") {
    const asignadas = Array.isArray(usuario.fincaIdsPermitidos)
      ? usuario.fincaIdsPermitidos
      : (usuario.fincasAsignadas ?? []).map((finca) => finca.id);

    fincaIds = [
      ...new Map(
        asignadas.map((id) => {
          const valor = validarId(id, "Finca asignada");
          return [valor.toString(), valor];
        }),
      ).values(),
    ];

    if (fincaIds.length === 0) {
      throw crearError("Tu usuario no tiene fincas asignadas.", 403);
    }
  } else {
    throw crearError("No tienes permisos para consultar el análisis.", 403);
  }

  let fincaSeleccionada = null;

  if (fincaSolicitada) {
    fincaSeleccionada = validarId(fincaSolicitada, "Finca");

    const permitida = fincaIds.some((id) => id === fincaSeleccionada);

    if (!permitida) {
      throw crearError("No tienes permisos para consultar esta finca.", 403);
    }
  }

  return {
    rol: usuario.rol,
    fincaIds: fincaSeleccionada ? [fincaSeleccionada] : fincaIds,
    fincaSolicitada: fincaSeleccionada,
  };
}

// ------------------------------------------------------------
// VALIDAR FECHAS
// ------------------------------------------------------------

function obtenerRangoFechas(fechaDesde, fechaHasta) {
  const rango = {};

  function convertirFecha(valor, campo, esFinal = false) {
    const texto = String(valor ?? "").trim();

    if (!texto) return null;

    const soloFecha = /^\d{4}-\d{2}-\d{2}$/.test(texto);

    // Comprobar que la fecha del calendario realmente existe.
    if (soloFecha) {
      const [anio, mes, dia] = texto.split("-").map(Number);

      const comprobacion = new Date(Date.UTC(anio, mes - 1, dia));

      const fechaValida =
        comprobacion.getUTCFullYear() === anio &&
        comprobacion.getUTCMonth() === mes - 1 &&
        comprobacion.getUTCDate() === dia;

      if (!fechaValida) {
        throw crearError(`${campo} no es una fecha válida.`);
      }
    }

    const fecha = new Date(soloFecha ? `${texto}T00:00:00.000-05:00` : texto);

    if (Number.isNaN(fecha.getTime())) {
      throw crearError(`${campo} no es una fecha válida.`);
    }

    if (soloFecha && esFinal) {
      fecha.setTime(fecha.getTime() + 86400000);
    }

    return {
      fecha,
      soloFecha,
    };
  }

  const desde = convertirFecha(fechaDesde, "La fecha inicial");

  const hasta = convertirFecha(fechaHasta, "La fecha final", true);

  if (desde && hasta && desde.fecha >= hasta.fecha) {
    throw crearError("La fecha inicial debe ser anterior a la fecha final.");
  }

  if (desde) {
    rango.gte = desde.fecha;
  }

  if (hasta) {
    rango[hasta.soloFecha ? "lt" : "lte"] = hasta.fecha;
  }

  return rango;
}

// ------------------------------------------------------------
// NORMALIZAR MOVIMIENTOS DE CONSUMO
// ------------------------------------------------------------

function normalizarMovimiento(movimiento) {
  const aplicacion = movimiento.aplicacion;

  // La superficie total de la aplicación sirve para calcular la dosis
  // recomendada de cada producto que participó en ella.
  const hectareasAplicacion = aplicacion
    ? decimal(aplicacion.hectareasRegistradas)
    : movimiento.hectareasRegistradas !== null
      ? decimal(movimiento.hectareasRegistradas)
      : null;

  // Las hectáreas atribuidas al producto se toman del movimiento.
  // En aplicaciones nuevas, los complementarios tienen 0 y el principal
  // conserva la superficie. El fallback mantiene compatibilidad con
  // registros anteriores que no tengan rol o hectáreas en el movimiento.
  let hectareas =
    movimiento.hectareasRegistradas !== null
      ? decimal(movimiento.hectareasRegistradas)
      : null;

  if (aplicacion && movimiento.rolEnAplicacion === "COMPLEMENTARIO") {
    hectareas = CERO;
  } else if (aplicacion && hectareas === null) {
    hectareas = hectareasAplicacion;
  }

  const cantidadReal = decimal(
    movimiento.cantidadUtilizada ?? movimiento.cantidad,
  );

  let cantidadRecomendada = null;

  if (movimiento.cantidadRecomendada !== null) {
    cantidadRecomendada = decimal(movimiento.cantidadRecomendada);
  } else if (
    hectareasAplicacion !== null &&
    movimiento.dosisRecomendada !== null
  ) {
    // Recuperación de registros antiguos: se utiliza la dosis histórica
    // guardada en el movimiento y la superficie total de la aplicación.
    cantidadRecomendada = hectareasAplicacion.times(
      decimal(movimiento.dosisRecomendada),
    );
  }

  let cantidadExceso = null;

  if (movimiento.cantidadExceso !== null) {
    cantidadExceso = decimal(movimiento.cantidadExceso);
  } else if (cantidadRecomendada !== null) {
    cantidadExceso = Decimal.max(CERO, cantidadReal.minus(cantidadRecomendada));
  }

  const finca = aplicacion?.finca ?? movimiento.finca;
  const lote = aplicacion?.lote ?? movimiento.lote;

  const fecha = aplicacion?.fechaAplicacion ?? movimiento.fechaMovimiento;

  const nombreOperativo =
    aplicacion?.nombreOperativo ?? movimiento.nombreOperativo;

  const observacion = aplicacion?.observacion ?? movimiento.observacion;

  return {
    movimientoId: movimiento.id.toString(),

    aplicacionId: aplicacion?.id?.toString() ?? null,

    claveAplicacion: aplicacion ? `A-${aplicacion.id}` : `M-${movimiento.id}`,

    fecha,

    herbicida: movimiento.herbicida,

    finca: finca
      ? {
          id: finca.id.toString(),
          nombre: finca.nombre,
        }
      : null,

    lote: lote
      ? {
          id: lote.id.toString(),
          nombre: lote.nombre,
        }
      : null,

    nombreOperativo,

    hectareas,
    hectareasAplicacion,

    cantidadReal,
    cantidadRecomendada,
    cantidadExceso,

    observacion,

    irregularidades: movimiento.irregularidades ?? [],
  };
}

// ------------------------------------------------------------
// CALCULAR INDICADORES DE UN GRUPO
// ------------------------------------------------------------

function calcularResumen(movimientos) {
  let consumoReal = CERO;
  let consumoRecomendado = CERO;
  let consumoExceso = CERO;

  let registrosSinRecomendacion = 0;

  const aplicaciones = new Map();

  for (const movimiento of movimientos) {
    consumoReal = consumoReal.plus(movimiento.cantidadReal);

    if (movimiento.cantidadRecomendada === null) {
      registrosSinRecomendacion++;
    } else {
      consumoRecomendado = consumoRecomendado.plus(
        movimiento.cantidadRecomendada,
      );
    }

    if (movimiento.cantidadExceso !== null) {
      consumoExceso = consumoExceso.plus(movimiento.cantidadExceso);
    }

    if (!aplicaciones.has(movimiento.claveAplicacion)) {
      aplicaciones.set(movimiento.claveAplicacion, {
        real: CERO,
        recomendado: CERO,
        hectareas: movimiento.hectareas,
        comparacionCompleta: true,
      });
    }

    const aplicacion = aplicaciones.get(movimiento.claveAplicacion);

    aplicacion.real = aplicacion.real.plus(movimiento.cantidadReal);

    if (movimiento.cantidadRecomendada === null) {
      aplicacion.comparacionCompleta = false;
    } else {
      aplicacion.recomendado = aplicacion.recomendado.plus(
        movimiento.cantidadRecomendada,
      );
    }
  }

  let hectareasAplicadas = CERO;
  let aplicacionesConExceso = 0;
  let aplicacionesSinRecomendacion = 0;

  for (const aplicacion of aplicaciones.values()) {
    // Cada aplicación cuenta una sola vez,
    // aunque tenga varios movimientos de herbicidas.
    if (aplicacion.hectareas !== null) {
      hectareasAplicadas = hectareasAplicadas.plus(aplicacion.hectareas);
    }

    if (!aplicacion.comparacionCompleta) {
      aplicacionesSinRecomendacion++;
      continue;
    }

    if (aplicacion.real.gt(aplicacion.recomendado)) {
      aplicacionesConExceso++;
    }
  }

  const tieneMovimientos = movimientos.length > 0;
  const comparacionCompleta =
    tieneMovimientos && registrosSinRecomendacion === 0;

  const diferencia = comparacionCompleta
    ? consumoReal.minus(consumoRecomendado)
    : null;

  const exceso = comparacionCompleta ? consumoExceso : null;

  const desviacion = comparacionCompleta
    ? porcentaje(diferencia, consumoRecomendado)
    : null;

  const consumoPorHectarea = hectareasAplicadas.gt(0)
    ? consumoReal.div(hectareasAplicadas)
    : null;

  return {
    consumoReal: formatoDecimal(consumoReal),

    consumoRecomendado: comparacionCompleta
      ? formatoDecimal(consumoRecomendado)
      : null,

    diferencia: diferencia !== null ? formatoDecimal(diferencia) : null,

    exceso: formatoDecimal(exceso),

    consumoPorHectarea: formatoDecimal(consumoPorHectarea),

    hectareasAplicadas: formatoDecimal(hectareasAplicadas, 4),

    desviacionPorcentual: desviacion,

    aplicaciones: aplicaciones.size,

    tieneMovimientos,

    aplicacionesConExceso,

    aplicacionesSinRecomendacion,

    registrosSinRecomendacion,

    comparacionCompleta,
  };
}

// TENDENCIA MENSUAL
function obtenerPeriodoBogota(fechaValor) {
  const partes = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Bogota",
    year: "numeric",
    month: "2-digit",
  }).formatToParts(new Date(fechaValor));

  const anio = partes.find((parte) => parte.type === "year").value;
  const mes = partes.find((parte) => parte.type === "month").value;

  return `${anio}-${mes}`;
}

function construirTendenciaMensual(movimientos) {
  const grupos = agruparPor(movimientos, (movimiento) =>
    obtenerPeriodoBogota(movimiento.fecha),
  );

  const tendencia = [];

  for (const [periodo, registros] of grupos.entries()) {
    let consumoReal = CERO;
    let consumoRecomendado = CERO;
    let consumoExceso = CERO;
    let hectareasAplicadas = CERO;

    let comparacionCompleta = true;

    const aplicaciones = new Map();

    for (const registro of registros) {
      consumoReal = consumoReal.plus(registro.cantidadReal);

      if (registro.cantidadRecomendada === null) {
        comparacionCompleta = false;
      } else {
        consumoRecomendado = consumoRecomendado.plus(
          registro.cantidadRecomendada,
        );
      }

      if (registro.cantidadExceso !== null) {
        consumoExceso = consumoExceso.plus(registro.cantidadExceso);
      }

      if (!aplicaciones.has(registro.claveAplicacion)) {
        aplicaciones.set(registro.claveAplicacion, {
          hectareas: registro.hectareas,
          real: CERO,
          recomendado: CERO,
          comparacionCompleta: true,
        });
      }

      const aplicacion = aplicaciones.get(registro.claveAplicacion);

      aplicacion.real = aplicacion.real.plus(registro.cantidadReal);

      if (registro.cantidadRecomendada === null) {
        aplicacion.comparacionCompleta = false;
      } else {
        aplicacion.recomendado = aplicacion.recomendado.plus(
          registro.cantidadRecomendada,
        );
      }
    }

    let aplicacionesConExceso = 0;

    for (const aplicacion of aplicaciones.values()) {
      if (aplicacion.hectareas !== null) {
        hectareasAplicadas = hectareasAplicadas.plus(aplicacion.hectareas);
      }

      if (
        aplicacion.comparacionCompleta &&
        aplicacion.real.gt(aplicacion.recomendado)
      ) {
        aplicacionesConExceso++;
      }
    }

    tendencia.push({
      periodo,
      consumoReal: formatoDecimal(consumoReal),

      consumoRecomendado: comparacionCompleta
        ? formatoDecimal(consumoRecomendado)
        : null,

      exceso: comparacionCompleta ? formatoDecimal(consumoExceso) : null,

      hectareasAplicadas: formatoDecimal(hectareasAplicadas, 4),

      aplicaciones: aplicaciones.size,
      aplicacionesConExceso,
      comparacionCompleta,
    });
  }

  return tendencia.sort((a, b) => a.periodo.localeCompare(b.periodo));
}

// ------------------------------------------------------------
// DETALLE DE APLICACIONES
// ------------------------------------------------------------

function construirDetalleAplicaciones(movimientos) {
  const grupos = agruparPor(
    movimientos,
    (movimiento) => movimiento.claveAplicacion,
  );

  const resultado = [];

  for (const registros of grupos.values()) {
    const primero = registros[0];

    let real = CERO;
    let recomendado = CERO;
    let exceso = CERO;

    let comparacionCompleta = true;

    const observaciones = new Set();
    const irregularidades = [];

    for (const registro of registros) {
      real = real.plus(registro.cantidadReal);

      if (registro.cantidadRecomendada === null) {
        comparacionCompleta = false;
      } else {
        recomendado = recomendado.plus(registro.cantidadRecomendada);
      }

      if (registro.cantidadExceso !== null) {
        exceso = exceso.plus(registro.cantidadExceso);
      }

      if (registro.observacion) {
        observaciones.add(registro.observacion);
      }

      for (const irregularidad of registro.irregularidades) {
        irregularidades.push({
          tipo: irregularidad.tipo,
          estado: irregularidad.estado,
          descripcion: irregularidad.descripcion,
        });
      }
    }

    const diferencia = comparacionCompleta ? real.minus(recomendado) : null;

    resultado.push({
      aplicacionId: primero.aplicacionId,

      movimientoId: primero.aplicacionId === null ? primero.movimientoId : null,

      fecha: primero.fecha,

      finca: primero.finca,
      lote: primero.lote,

      nombreOperativo: primero.nombreOperativo,

      herbicida: primero.herbicida.nombre,

      unidadMedida: primero.herbicida.unidadMedida,

      hectareas: formatoDecimal(primero.hectareas, 4),

      consumoReal: formatoDecimal(real),

      consumoRecomendado: comparacionCompleta
        ? formatoDecimal(recomendado)
        : null,

      diferencia: diferencia !== null ? formatoDecimal(diferencia) : null,

      exceso: comparacionCompleta ? formatoDecimal(exceso) : null,

      desviacionPorcentual: comparacionCompleta
        ? porcentaje(diferencia, recomendado)
        : null,

      observaciones: [...observaciones],

      irregularidades,
    });
  }

  return resultado.sort((a, b) => new Date(b.fecha) - new Date(a.fecha));
}

// ------------------------------------------------------------
// DESGLOSE POR FINCA Y LOTE
// ------------------------------------------------------------

function construirDesglose(movimientos) {
  const gruposFincas = agruparPor(
    movimientos,
    (movimiento) => movimiento.finca?.id ?? "sin-finca",
  );

  const fincas = [];

  for (const registrosFinca of gruposFincas.values()) {
    const primera = registrosFinca[0];

    const gruposLotes = agruparPor(
      registrosFinca,
      (movimiento) => movimiento.lote?.id ?? "sin-lote",
    );

    const lotes = [];

    for (const registrosLote of gruposLotes.values()) {
      const primerLote = registrosLote[0];

      lotes.push({
        lote: primerLote.lote,
        ...calcularResumen(registrosLote),
        detalleAplicaciones: construirDetalleAplicaciones(registrosLote),
      });
    }

    lotes.sort((a, b) =>
      (a.lote?.nombre ?? "").localeCompare(b.lote?.nombre ?? ""),
    );

    fincas.push({
      finca: primera.finca,

      ...calcularResumen(registrosFinca),

      lotes,
    });
  }

  fincas.sort((a, b) =>
    (a.finca?.nombre ?? "").localeCompare(b.finca?.nombre ?? ""),
  );

  return fincas;
}

// ------------------------------------------------------------
// CONSULTA PRINCIPAL
// ------------------------------------------------------------

export async function obtenerAnalisisConsumo(filtros = {}, usuario) {
  const acceso = obtenerAccesoFincas(usuario, filtros.fincaId);

  const herbicidaId = filtros.herbicidaId
    ? validarId(filtros.herbicidaId, "Herbicida")
    : null;

  const loteId = filtros.loteId ? validarId(filtros.loteId, "Lote") : null;

  const rangoFechas = obtenerRangoFechas(
    filtros.fechaDesde,
    filtros.fechaHasta,
  );

  // ----------------------------------------------------------
  // VALIDAR LOTE Y SU FINCA
  // ----------------------------------------------------------

  if (loteId) {
    const whereLote = {
      id: loteId,
    };

    if (acceso.fincaIds !== null) {
      whereLote.fincaId = {
        in: acceso.fincaIds,
      };
    } else if (acceso.fincaSolicitada) {
      whereLote.fincaId = acceso.fincaSolicitada;
    }

    const lote = await prisma.loteHerbicida.findFirst({
      where: whereLote,
      select: {
        id: true,
        fincaId: true,
      },
    });

    if (!lote) {
      throw crearError(
        "El lote no existe o no tienes permisos para consultarlo.",
        403,
      );
    }

    if (acceso.fincaSolicitada && lote.fincaId !== acceso.fincaSolicitada) {
      throw crearError("El lote no pertenece a la finca seleccionada.");
    }
  }

  // ----------------------------------------------------------
  // CONSULTAR CATÁLOGO DE HERBICIDAS
  // ----------------------------------------------------------

  const whereHerbicida = herbicidaId ? { id: herbicidaId } : {};

  const herbicidas = await prisma.herbicida.findMany({
    where: whereHerbicida,
    select: {
      id: true,
      nombre: true,
      codigo: true,
      unidadMedida: true,
      activo: true,
    },
    orderBy: {
      nombre: "asc",
    },
  });

  if (herbicidaId && herbicidas.length === 0) {
    throw crearError("El herbicida no existe.", 404);
  }

  // ----------------------------------------------------------
  // CONSTRUIR FILTROS DE MOVIMIENTOS
  // ----------------------------------------------------------

  const whereMovimientos = {
    tipoMovimiento: "SALIDA",
  };

  if (herbicidaId) {
    whereMovimientos.herbicidaId = herbicidaId;
  }

  if (acceso.fincaIds !== null) {
    whereMovimientos.fincaId = {
      in: acceso.fincaIds,
    };
  } else if (acceso.fincaSolicitada) {
    whereMovimientos.fincaId = acceso.fincaSolicitada;
  }

  if (loteId) {
    whereMovimientos.loteId = loteId;
  }

  // Las aplicaciones asociadas se filtran por fechaAplicacion;
  // los movimientos independientes, por fechaMovimiento. Esto mantiene
  // el filtro alineado con la fecha que se muestra en el análisis.
  if (Object.keys(rangoFechas).length > 0) {
    whereMovimientos.OR = [
      {
        aplicacionId: null,
        fechaMovimiento: rangoFechas,
      },
      {
        aplicacion: {
          is: {
            fechaAplicacion: rangoFechas,
          },
        },
      },
    ];
  }

  // ----------------------------------------------------------
  // CONSULTAR MOVIMIENTOS ACTUALES
  // ----------------------------------------------------------

  const movimientosBD = await prisma.movimientoHerbicida.findMany({
    where: whereMovimientos,

    select: {
      id: true,
      tipoMovimiento: true,

      herbicidaId: true,
      fincaId: true,
      loteId: true,
      rolEnAplicacion: true,

      nombreOperativo: true,

      cantidad: true,
      hectareasRegistradas: true,

      dosisRecomendada: true,
      cantidadRecomendada: true,
      cantidadUtilizada: true,
      cantidadExceso: true,

      observacion: true,
      fechaMovimiento: true,

      herbicida: {
        select: {
          id: true,
          nombre: true,
          codigo: true,
          unidadMedida: true,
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

      aplicacion: {
        select: {
          id: true,
          nombreOperativo: true,
          hectareasRegistradas: true,
          fechaAplicacion: true,
          observacion: true,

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
        },
      },

      irregularidades: {
        select: {
          tipo: true,
          estado: true,
          descripcion: true,
        },
      },
    },

    orderBy: {
      fechaMovimiento: "desc",
    },
  });

  // ----------------------------------------------------------
  // NORMALIZAR Y AGRUPAR
  // ----------------------------------------------------------

  const movimientos = movimientosBD.map(normalizarMovimiento);

  const gruposHerbicidas = agruparPor(movimientos, (movimiento) =>
    movimiento.herbicida.id.toString(),
  );

  const resultados = herbicidas.map((herbicida) => {
    const registros = gruposHerbicidas.get(herbicida.id.toString()) ?? [];

    const resumen = calcularResumen(registros);

    return {
      herbicida: {
        id: herbicida.id.toString(),
        nombre: herbicida.nombre,
        codigo: herbicida.codigo,
        unidadMedida: herbicida.unidadMedida,
        activo: herbicida.activo,
      },

      ...resumen,

      tendenciaMensual: construirTendenciaMensual(registros),

      ...(herbicidaId
        ? {
            fincas: construirDesglose(registros),
          }
        : {}),
    };
  });
  // ----------------------------------------------------------
  // RESPUESTA
  // ----------------------------------------------------------

  const aplicacionesUnicas = new Set(
    movimientos.map((movimiento) => movimiento.claveAplicacion),
  );

  return {
    filtrosAplicados: {
      fechaDesde: filtros.fechaDesde ?? null,
      fechaHasta: filtros.fechaHasta ?? null,
      herbicidaId: herbicidaId?.toString() ?? null,
      fincaId: acceso.fincaSolicitada?.toString() ?? null,
      loteId: loteId?.toString() ?? null,
    },

    modo: herbicidaId ? "DETALLE" : "RESUMEN",

    resumenGeneral: {
      herbicidasAnalizados: resultados.length,

      aplicacionesUnicas: aplicacionesUnicas.size,

      registrosConsumo: movimientos.length,
    },

    herbicidas: resultados,
  };
}
