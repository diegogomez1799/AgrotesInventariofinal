import { Prisma } from "@prisma/client";
import prisma from "../config/prisma.js";
import {
  bloquearLoteTx,
  iniciarCicloSiNecesarioTx,
} from "./herbicidasCiclosService.js";

const Decimal = Prisma.Decimal;

const ROLES_VALIDOS = ["SUPERADMIN", "ADMINISTRADOR", "ALMACENISTA"];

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

function validarDecimal(
  valor,
  campo,
  { minimo = 0, permitirNegativo = false } = {},
) {
  if (valor === undefined || valor === null || String(valor).trim() === "") {
    throw crearError(`${campo} es obligatorio.`);
  }

  const texto = String(valor).trim();
  const patron = permitirNegativo ? /^-?\d+(?:\.\d+)?$/ : /^\d+(?:\.\d+)?$/;

  if (!patron.test(texto)) {
    throw crearError(
      `${campo} debe ser un decimal válido. Usa punto para los decimales.`,
    );
  }

  const numero = new Decimal(texto);

  if (!numero.isFinite() || (!permitirNegativo && numero.lt(minimo))) {
    throw crearError(
      `${campo} debe ser ${
        permitirNegativo
          ? "un número decimal válido"
          : `mayor o igual a ${minimo}`
      }.`,
    );
  }

  if (permitirNegativo && numero.isZero()) {
    throw crearError(`${campo} no puede ser cero.`);
  }

  return numero;
}

function validarFecha(valor) {
  if (!valor) {
    return new Date();
  }

  const fecha = new Date(valor);

  if (Number.isNaN(fecha.getTime())) {
    throw crearError("La fecha del movimiento no es válida.");
  }

  return fecha;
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
      fincaIds: null,
    };
  }

  if (usuario.rol === "ADMINISTRADOR") {
    const idsRecibidos = Array.isArray(usuario.fincaIdsPermitidos)
      ? usuario.fincaIdsPermitidos
      : (usuario.fincasAsignadas ?? []).map((finca) => finca.id);

    const fincasUnicas = new Map();

    for (const id of idsRecibidos) {
      const fincaId = validarId(id, "Finca asignada");
      fincasUnicas.set(fincaId.toString(), fincaId);
    }

    const fincaIds = [...fincasUnicas.values()];

    if (fincaIds.length === 0) {
      throw crearError(
        "El administrador no tiene fincas activas asignadas.",
        403,
      );
    }

    return {
      rol: usuario.rol,
      fincaId: null,
      fincaIds,
    };
  }

  if (
    usuario.fincaId === null ||
    usuario.fincaId === undefined ||
    String(usuario.fincaId).trim() === ""
  ) {
    throw crearError("El almacenista no tiene una finca asignada.", 403);
  }

  return {
    rol: usuario.rol,
    fincaId: validarId(usuario.fincaId, "Finca asignada"),
    fincaIds: null,
  };
}

function validarFincaSolicitada(fincaSolicitada, fincaUsuario) {
  if (
    fincaSolicitada !== undefined &&
    fincaSolicitada !== null &&
    String(fincaSolicitada).trim() !== ""
  ) {
    const fincaId = validarId(fincaSolicitada, "Finca");

    if (fincaId !== fincaUsuario) {
      throw crearError("No tienes permisos para consultar otra finca.", 403);
    }
  }

  return fincaUsuario;
}

function calcularStock(movimientos) {
  let stock = new Decimal(0);

  for (const movimiento of movimientos) {
    const cantidad = new Decimal(movimiento.cantidad.toString());

    if (movimiento.tipoMovimiento === "ENTRADA") {
      stock = stock.plus(cantidad);
    } else if (movimiento.tipoMovimiento === "SALIDA") {
      stock = stock.minus(cantidad);
    } else if (movimiento.tipoMovimiento === "AJUSTE") {
      stock = stock.plus(cantidad);
    }
  }

  return stock;
}

/**
 * Calcula el stock mediante una sola consulta agrupada.
 * Para los usuarios operativos, el stock se limita a su finca.
 * Para SUPERADMIN, se conserva el cálculo global existente.
 */
async function obtenerStockTx(tx, herbicidaId, fincaId = null) {
  const where = {
    herbicidaId,
  };

  if (fincaId !== null) {
    where.fincaId = fincaId;
  }

  const resumen = await tx.movimientoHerbicida.groupBy({
    by: ["tipoMovimiento"],
    where,
    _sum: {
      cantidad: true,
    },
  });

  let totalEntradas = new Decimal(0);
  let totalSalidas = new Decimal(0);
  let totalAjustes = new Decimal(0);

  for (const fila of resumen) {
    const cantidad = new Decimal(fila._sum.cantidad?.toString() ?? "0");

    if (fila.tipoMovimiento === "ENTRADA") {
      totalEntradas = cantidad;
    } else if (fila.tipoMovimiento === "SALIDA") {
      totalSalidas = cantidad;
    } else if (fila.tipoMovimiento === "AJUSTE") {
      totalAjustes = cantidad;
    }
  }

  return totalEntradas.minus(totalSalidas).plus(totalAjustes);
}

/**
 * Recupera el ciclo histórico al que pertenece una fecha de movimiento.
 * La reconstrucción se basa en el historial de eventos del lote; nunca
 * modifica el ciclo vigente ni crea/cierra ciclos durante una rectificación.
 */
async function obtenerCicloHistoricoPorFechaTx(tx, loteId, fechaReferencia) {
  const fecha = new Date(fechaReferencia);
  if (Number.isNaN(fecha.getTime())) {
    throw crearError("La fecha de la rectificación no es válida.");
  }

  const [eventos, loteActual] = await Promise.all([
    tx.historialCicloLoteHerbicida.findMany({
      where: { loteId },
      orderBy: [{ fechaCreacion: "asc" }, { id: "asc" }],
      select: {
        fechaInicioAnterior: true,
        fechaFinAnterior: true,
        fechaInicioNuevo: true,
        fechaFinNuevo: true,
        tipoEvento: true,
      },
    }),
    tx.loteHerbicida.findUnique({
      where: { id: loteId },
      select: { fechaInicioCiclo: true, fechaFinCiclo: true },
    }),
  ]);

  if (!loteActual) throw crearError("El lote no existe.", 404);

  const ciclos = [];

  const agregarRango = (ciclo, inicio, fin) => {
    if (!inicio) return;
    const fechaInicio = new Date(inicio);
    const fechaFin = fin ? new Date(fin) : null;
    const existe = ciclo.rangos.some(
      (rango) =>
        rango.fechaInicio.getTime() === fechaInicio.getTime() &&
        (rango.fechaFin?.getTime() ?? null) === (fechaFin?.getTime() ?? null),
    );
    if (!existe) ciclo.rangos.push({ fechaInicio, fechaFin });
  };

  const crearCiclo = (inicio, fin, cerrado = false) => {
    const ciclo = {
      fechaInicio: new Date(inicio),
      fechaFin: fin ? new Date(fin) : null,
      rangos: [],
      cerrado,
    };
    agregarRango(ciclo, inicio, fin);
    ciclos.push(ciclo);
    return ciclo;
  };

  const buscarAbiertosPorInicio = (inicio) => {
    if (!inicio) return [];
    const ms = new Date(inicio).getTime();
    return ciclos.filter(
      (ciclo) => !ciclo.cerrado && ciclo.fechaInicio.getTime() === ms,
    );
  };

  const procesarModificacion = (evento) => {
    const anteriores = buscarAbiertosPorInicio(evento.fechaInicioAnterior);
    let ciclo = anteriores.length === 1 ? anteriores[0] : null;

    if (!ciclo && evento.fechaInicioAnterior && evento.fechaInicioNuevo) {
      // Historial previo a la clasificación de eventos: reconstruir el ciclo
      // con ambos estados conocidos, sin descartar su intervalo anterior.
      ciclo = crearCiclo(
        evento.fechaInicioAnterior,
        evento.fechaFinAnterior,
        false,
      );
    }

    if (!ciclo) return;

    agregarRango(ciclo, evento.fechaInicioAnterior, evento.fechaFinAnterior);
    agregarRango(ciclo, evento.fechaInicioNuevo, evento.fechaFinNuevo);
    if (evento.fechaInicioNuevo) ciclo.fechaInicio = new Date(evento.fechaInicioNuevo);
    ciclo.fechaFin = evento.fechaFinNuevo ? new Date(evento.fechaFinNuevo) : null;
  };

  for (const evento of eventos) {
    const tipo = evento.tipoEvento;

    if (tipo === "INICIO_AUTOMATICO") {
      if (evento.fechaInicioNuevo) {
        crearCiclo(evento.fechaInicioNuevo, evento.fechaFinNuevo, false);
      }
      continue;
    }

    if (tipo === "MODIFICACION_MANUAL") {
      procesarModificacion(evento);
      continue;
    }

    if (tipo === "CIERRE_AUTOMATICO" || tipo === "REINICIO_MANUAL") {
      const abiertos = buscarAbiertosPorInicio(evento.fechaInicioAnterior);
      let ciclo = abiertos.length === 1 ? abiertos[0] : null;

      if (!ciclo && evento.fechaInicioAnterior) {
        ciclo = crearCiclo(
          evento.fechaInicioAnterior,
          evento.fechaFinAnterior,
          false,
        );
      }

      if (ciclo) {
        agregarRango(ciclo, evento.fechaInicioAnterior, evento.fechaFinAnterior);
        ciclo.fechaFin = evento.fechaFinAnterior
          ? new Date(evento.fechaFinAnterior)
          : ciclo.fechaFin;
        ciclo.cerrado = true;
      }
      continue;
    }

    // LEGADO: antes de la migración todos los eventos tenían este valor.
    // Se infiere el tipo usando las columnas anterior/nueva.
    if (tipo === "LEGADO") {
      if (evento.fechaInicioAnterior && evento.fechaInicioNuevo) {
        procesarModificacion(evento);
      } else if (!evento.fechaInicioAnterior && evento.fechaInicioNuevo) {
        crearCiclo(evento.fechaInicioNuevo, evento.fechaFinNuevo, false);
      } else if (evento.fechaInicioAnterior && !evento.fechaInicioNuevo) {
        const abiertos = buscarAbiertosPorInicio(evento.fechaInicioAnterior);
        let ciclo = abiertos.length === 1 ? abiertos[0] : null;
        if (!ciclo) {
          ciclo = crearCiclo(
            evento.fechaInicioAnterior,
            evento.fechaFinAnterior,
            false,
          );
        }
        agregarRango(ciclo, evento.fechaInicioAnterior, evento.fechaFinAnterior);
        ciclo.cerrado = true;
      }
    }
  }

  // El ciclo vigente puede no tener evento reconstruible en datos migrados.
  if (loteActual.fechaInicioCiclo) {
    const inicioActual = new Date(loteActual.fechaInicioCiclo);
    const abiertos = buscarAbiertosPorInicio(inicioActual);
    if (abiertos.length === 0) {
      crearCiclo(inicioActual, loteActual.fechaFinCiclo, false);
    } else if (abiertos.length === 1) {
      agregarRango(abiertos[0], inicioActual, loteActual.fechaFinCiclo);
      abiertos[0].fechaInicio = inicioActual;
      abiertos[0].fechaFin = loteActual.fechaFinCiclo
        ? new Date(loteActual.fechaFinCiclo)
        : null;
    }
  }

  const contiene = (ciclo) =>
    ciclo.rangos.some(
      (rango) =>
        fecha >= rango.fechaInicio &&
        (!rango.fechaFin || fecha <= rango.fechaFin),
    );

  const coincidencias = ciclos.filter(contiene);

  if (coincidencias.length > 1) {
    throw crearError(
      "La fecha coincide con más de un ciclo histórico. La rectificación se bloqueó para evitar modificar un ciclo incorrecto.",
      409,
    );
  }

  if (coincidencias.length === 0) {
    throw crearError(
      "No se pudo identificar el ciclo histórico de esta rectificación. No se modificó ningún movimiento.",
      409,
    );
  }

  const ciclo = coincidencias[0];
  return {
    fechaInicio: ciclo.fechaInicio,
    fechaFin: ciclo.fechaFin,
    rangos: ciclo.rangos,
  };
}

function crearFiltroFechasCiclo(ciclo) {
  return {
    OR: ciclo.rangos.map((rango) => ({
      fechaMovimiento: {
        gte: rango.fechaInicio,
        ...(rango.fechaFin ? { lte: rango.fechaFin } : {}),
      },
    })),
  };
}

async function obtenerResumenSuperficieLoteTx(
  tx,
  loteId,
  areaNetaLote,
  fechaInicioCiclo = null,
  fechaFinCiclo = null,
) {
  // 1. Calcular las hectáreas aplicadas en el ciclo actual.
  // Si el ciclo no ha iniciado, las salidas históricas no cuentan.
  let hectareasAplicadasHistoricas = new Decimal(0);

  if (fechaInicioCiclo) {
    const movimientosSuperficie = await tx.movimientoHerbicida.aggregate({
      where: {
        loteId,
        tipoMovimiento: "SALIDA",
        fechaMovimiento: {
          gte: fechaInicioCiclo,
          ...(fechaFinCiclo ? { lte: fechaFinCiclo } : {}),
        },
        OR: [
          { aplicacionId: null },
          { rolEnAplicacion: "PRINCIPAL" },
        ],
      },
      _sum: {
        hectareasRegistradas: true,
      },
    });

    hectareasAplicadasHistoricas = new Decimal(
      movimientosSuperficie._sum.hectareasRegistradas?.toString() ?? "0",
    );
  }

  // 2. Consultar únicamente las ampliaciones aprobadas del ciclo actual.
  // Si todavía no existe fecha de inicio, no se arrastran ampliaciones anteriores.
  let hectareasAmpliadas = new Decimal(0);

  if (fechaInicioCiclo) {
    const ampliacionesAprobadas =
      await tx.solicitudAmpliacionLoteHerbicida.aggregate({
        where: {
          loteId,
          estado: "APROBADA",
          fechaInicioCiclo,
        },
        _sum: {
          hectareasAutorizadas: true,
        },
      });

    hectareasAmpliadas = new Decimal(
      ampliacionesAprobadas._sum.hectareasAutorizadas?.toString() ?? "0",
    );
  }

  // 3. Determinar las hectáreas aplicadas en el ciclo actual.
  const hectareasAplicadas = fechaInicioCiclo
    ? hectareasAplicadasHistoricas
    : new Decimal(0);

  // 4. Calcular la capacidad total del lote.
  const capacidadTotal = areaNetaLote.plus(hectareasAmpliadas);

  // 5. Calcular las hectáreas disponibles.
  const hectareasDisponibles = Decimal.max(
    new Decimal(0),
    capacidadTotal.minus(hectareasAplicadas),
  );

  // 6. Calcular el porcentaje de superficie aplicada.
  const porcentajeAplicado = capacidadTotal.gt(0)
    ? hectareasAplicadas.div(capacidadTotal).times(100)
    : new Decimal(0);

  // 7. Devolver el resumen.
  return {
    areaNeta: areaNetaLote,
    hectareasAplicadas,
    hectareasAplicadasHistoricas,
    hectareasAmpliadas,
    capacidadTotal,
    hectareasDisponibles,
    porcentajeAplicado,
    bloqueado: hectareasDisponibles.lte(0),
  };
}

function prepararRespuesta(movimiento, stock) {
  return {
    ...movimiento,
    stockResultante: stock.toFixed(6),
  };
}

// ------------------------------------------------------------
// LISTAR MOVIMIENTOS
// ------------------------------------------------------------

export async function listarMovimientos(filtros = {}, usuario) {
  const sesion = validarUsuario(usuario);
  const where = {};

  if (sesion.rol === "ALMACENISTA") {
    where.fincaId = validarFincaSolicitada(filtros.fincaId, sesion.fincaId);
  } else if (sesion.rol === "ADMINISTRADOR") {
    if (filtros.fincaId) {
      const fincaId = validarId(filtros.fincaId, "Finca");

      if (!sesion.fincaIds.some((id) => id === fincaId)) {
        throw crearError("No tienes permisos para consultar otra finca.", 403);
      }

      where.fincaId = fincaId;
    } else {
      where.fincaId = {
        in: sesion.fincaIds,
      };
    }
  } else if (filtros.fincaId) {
    where.fincaId = validarId(filtros.fincaId, "Finca");
  }

  if (filtros.herbicidaId) {
    where.herbicidaId = validarId(filtros.herbicidaId, "Herbicida");
  }

  if (filtros.aplicacionId) {
    where.aplicacionId = validarId(filtros.aplicacionId, "Aplicación");
  }

  if (filtros.loteId) {
    where.loteId = validarId(filtros.loteId, "Lote");
  }

  if (filtros.registradoPorId) {
    where.registradoPorId = validarId(
      filtros.registradoPorId,
      "Usuario que registra",
    );
  }

  if (filtros.tipoMovimiento) {
    const tipos = ["ENTRADA", "SALIDA", "AJUSTE"];

    if (!tipos.includes(filtros.tipoMovimiento)) {
      throw crearError("El tipo de movimiento no es válido.");
    }

    where.tipoMovimiento = filtros.tipoMovimiento;
  }

  if (filtros.desde || filtros.hasta) {
    where.fechaMovimiento = {};

    if (filtros.desde) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(String(filtros.desde))) {
        throw crearError("La fecha inicial no es válida.");
      }

      where.fechaMovimiento.gte = new Date(`${filtros.desde}T00:00:00-05:00`);
    }

    if (filtros.hasta) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(String(filtros.hasta))) {
        throw crearError("La fecha final no es válida.");
      }

      where.fechaMovimiento.lte = new Date(
        `${filtros.hasta}T23:59:59.999-05:00`,
      );
    }

    if (
      where.fechaMovimiento.gte &&
      where.fechaMovimiento.lte &&
      where.fechaMovimiento.gte > where.fechaMovimiento.lte
    ) {
      throw crearError(
        "La fecha inicial no puede ser posterior a la fecha final.",
      );
    }
  }

  const pagina = Math.max(1, Number.parseInt(filtros.pagina || "1", 10) || 1);

  const limiteSolicitado = Number.parseInt(filtros.limite || "25", 10);
  const limite = Math.min(
    25,
    Math.max(1, Number.isFinite(limiteSolicitado) ? limiteSolicitado : 25),
  );

  const skip = (pagina - 1) * limite;

  const [total, movimientos] = await Promise.all([
    prisma.movimientoHerbicida.count({ where }),

    prisma.movimientoHerbicida.findMany({
      where,
      skip,
      take: limite,
      select: {
        id: true,
        aplicacionId: true,
        rolEnAplicacion: true,
        tipoMovimiento: true,
        nombreOperativo: true,
        cantidad: true,
        hectareasRegistradas: true,
        cantidadUtilizada: true,
        cantidadRecomendada: true,
        cantidadExceso: true,
        observacion: true,
        fechaMovimiento: true,
        herbicida: {
          select: {
            id: true,
            nombre: true,
            codigo: true,
            unidadMedida: true,
            ccPorHectarea: true,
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
            areaNeta: true,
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
      orderBy: [{ fechaMovimiento: "desc" }, { id: "desc" }],
    }),
  ]);

  return {
    movimientos,
    paginacion: {
      pagina,
      limite,
      total,
      totalPaginas: Math.max(1, Math.ceil(total / limite)),
    },
  };
}

// ------------------------------------------------------------
// OPCIONES PARA MOVIMIENTOS
// ------------------------------------------------------------

export async function obtenerOpcionesMovimientos(usuario) {
  const sesion = validarUsuario(usuario);

  const whereFinca = { activo: true };
  const whereLote = { activo: true };
  const whereUsuario = { activo: true };

  if (sesion.rol === "ALMACENISTA") {
    whereFinca.id = sesion.fincaId;
    whereLote.fincaId = sesion.fincaId;
    whereUsuario.fincaId = sesion.fincaId;
  } else if (sesion.rol === "ADMINISTRADOR") {
    whereFinca.id = { in: sesion.fincaIds };
    whereLote.fincaId = { in: sesion.fincaIds };

    whereUsuario.OR = [
      { fincaId: { in: sesion.fincaIds } },
      {
        fincasAsignadas: {
          some: {
            id: { in: sesion.fincaIds },
          },
        },
      },
    ];
  }

  const [herbicidas, fincas, lotes, usuarios] = await Promise.all([
    prisma.herbicida.findMany({
      where: { activo: true },
      orderBy: { nombre: "asc" },
      select: {
        id: true,
        nombre: true,
        codigo: true,
      },
    }),

    prisma.fincaHerbicida.findMany({
      where: whereFinca,
      orderBy: { nombre: "asc" },
      select: {
        id: true,
        nombre: true,
      },
    }),

    prisma.loteHerbicida.findMany({
      where: whereLote,
      orderBy: { nombre: "asc" },
      select: {
        id: true,
        nombre: true,
        fincaId: true,
      },
    }),

    prisma.usuarioHerbicida.findMany({
      where: whereUsuario,
      orderBy: { nombre: "asc" },
      select: {
        id: true,
        nombre: true,
        usuario: true,
      },
    }),
  ]);

  return {
    herbicidas,
    fincas,
    lotes,
    usuarios,
  };
}

// ------------------------------------------------------------
// EXISTENCIAS
// ------------------------------------------------------------

export async function obtenerExistencias(usuario) {
  const sesion = validarUsuario(usuario);

  const whereFinca = { activo: true };

  if (sesion.rol === "ALMACENISTA") {
    whereFinca.id = sesion.fincaId;
  } else if (sesion.rol === "ADMINISTRADOR") {
    whereFinca.id = { in: sesion.fincaIds };
  }

  const [herbicidas, fincas] = await Promise.all([
    prisma.herbicida.findMany({
      where: { activo: true },
      orderBy: { nombre: "asc" },
      select: {
        id: true,
        codigo: true,
        nombre: true,
        unidadMedida: true,
      },
    }),

    prisma.fincaHerbicida.findMany({
      where: whereFinca,
      orderBy: { nombre: "asc" },
      select: {
        id: true,
        nombre: true,
      },
    }),
  ]);

  const resultado = [];

  for (const herbicida of herbicidas) {
    const whereMovimientos = {
      herbicidaId: herbicida.id,
    };

    if (sesion.rol === "ALMACENISTA") {
      whereMovimientos.fincaId = sesion.fincaId;
    } else if (sesion.rol === "ADMINISTRADOR") {
      whereMovimientos.fincaId = {
        in: sesion.fincaIds,
      };
    }

    const movimientos = await prisma.movimientoHerbicida.findMany({
      where: whereMovimientos,
      select: {
        tipoMovimiento: true,
        cantidad: true,
        fincaId: true,
      },
    });

    const stockTotal = calcularStock(movimientos);

    const existenciasPorFinca = fincas.map((finca) => {
      const movimientosFinca = movimientos.filter(
        (movimiento) => String(movimiento.fincaId) === String(finca.id),
      );

      const stock = calcularStock(movimientosFinca);

      return {
        id: finca.id.toString(),
        nombre: finca.nombre,
        stock: stock.toFixed(6),
      };
    });

    resultado.push({
      ...herbicida,
      stock: stockTotal.toFixed(6),
      fincas: existenciasPorFinca,
    });
  }

  return resultado;
}

// ------------------------------------------------------------
// REGISTRAR MOVIMIENTO
// ------------------------------------------------------------

export async function registrarMovimiento(datos, usuarioId, usuario) {
  const sesion = validarUsuario(usuario);

  const registradoPorId = validarId(usuarioId, "Usuario que registra");

  const tipo = String(datos.tipoMovimiento || "")
    .trim()
    .toUpperCase();

  const tiposPermitidos = ["ENTRADA", "SALIDA", "AJUSTE"];

  if (!tiposPermitidos.includes(tipo)) {
    throw crearError("El tipo debe ser ENTRADA, SALIDA o AJUSTE.");
  }

  if (sesion.rol === "ADMINISTRADOR") {
    throw crearError(
      "El rol ADMINISTRADOR no puede registrar movimientos.",
      403,
    );
  }

  if (sesion.rol === "ALMACENISTA" && tipo === "AJUSTE") {
    throw crearError(
      "El ALMACENISTA no tiene permiso para registrar ajustes.",
      403,
    );
  }

  const herbicidaId = validarId(datos.herbicidaId, "Herbicida");

  const cantidad = validarDecimal(datos.cantidad, "La cantidad", {
    minimo: 0,
    permitirNegativo: tipo === "AJUSTE",
  });

  const fechaMovimiento = validarFecha(datos.fechaMovimiento);

  const observacion =
    typeof datos.observacion === "string"
      ? datos.observacion.trim() || null
      : null;

  let fincaId = null;
  let loteId = null;
  let nombreOperativo = null;
  let hectareas = null;
  let cantidadUtilizada = null;

  if (tipo === "SALIDA") {
    fincaId = validarId(datos.fincaId, "Finca");
    loteId = validarId(datos.loteId, "Lote");

    nombreOperativo =
      typeof datos.nombreOperativo === "string"
        ? datos.nombreOperativo.trim()
        : "";

    if (!nombreOperativo) {
      throw crearError(
        "El nombre del operativo es obligatorio para una salida.",
      );
    }

    if (nombreOperativo.length > 255) {
      throw crearError(
        "El nombre del operativo no puede superar 255 caracteres.",
      );
    }

    hectareas = validarDecimal(
      datos.hectareasRegistradas,
      "Las hectáreas registradas",
      {
        minimo: 0.0001,
      },
    );

    cantidadUtilizada = cantidad;

    if (cantidad.lte(0)) {
      throw crearError("La cantidad utilizada debe ser mayor que cero.");
    }
  }

  if (tipo === "ENTRADA") {
    if (cantidad.lte(0)) {
      throw crearError("La cantidad de entrada debe ser mayor que cero.");
    }

    fincaId = validarId(datos.fincaId, "Finca");
  }

  // Los usuarios operativos no pueden elegir otra finca.
  // Se comprueba el dato recibido y después se usa el de la sesión.
  if (sesion.rol !== "SUPERADMIN") {
    if (tipo === "ENTRADA" || tipo === "SALIDA") {
      validarFincaSolicitada(datos.fincaId, sesion.fincaId);
      fincaId = sesion.fincaId;
    }
  }

  const resultado = await prisma.$transaction(
    async (tx) => {
      const herbicida = await tx.herbicida.findFirst({
        where: {
          id: herbicidaId,
          activo: true,
        },
      });

      if (!herbicida) {
        throw crearError("El herbicida no existe o está inactivo.", 404);
      }

      // El stock del usuario operativo se calcula dentro de su finca.
      // SUPERADMIN conserva el cálculo global del servicio original.
      const fincaParaStock =
        sesion.rol === "SUPERADMIN" ? null : sesion.fincaId;

      const stockAntesMovimiento = await obtenerStockTx(
        tx,
        herbicidaId,
        fincaParaStock,
      );

      if (tipo === "ENTRADA") {
        const fincaEntrada = await tx.fincaHerbicida.findFirst({
          where: {
            id: fincaId,
            activo: true,
          },
        });

        if (!fincaEntrada) {
          throw crearError("La finca no existe o está inactiva.", 404);
        }
      }

      if (tipo === "AJUSTE") {
        const stockResultante = stockAntesMovimiento.plus(cantidad);

        if (stockResultante.lt(0)) {
          throw crearError(
            `El ajuste dejaría existencias negativas. Stock actual: ${stockAntesMovimiento.toFixed(6)} CC.`,
            409,
          );
        }
      }

      let finca = null;
      let lote = null;
      let dosisRecomendada = null;
      let cantidadRecomendada = null;
      let cantidadExceso = null;
      let areaNetaLote = null;

      if (tipo === "SALIDA") {
        finca = await tx.fincaHerbicida.findFirst({
          where: {
            id: fincaId,
            activo: true,
          },
        });

        if (!finca) {
          throw crearError("La finca no existe o está inactiva.", 404);
        }

        lote = await tx.loteHerbicida.findFirst({
          where: {
            id: loteId,
            fincaId,
            activo: true,
          },
        });

        if (!lote) {
          throw crearError(
            "El lote no existe, está inactivo o no pertenece a la finca seleccionada.",
            404,
          );
        }

        areaNetaLote = new Decimal(lote.areaNeta.toString());

        // Iniciar el ciclo (o cerrar el vencido e iniciar uno nuevo) antes
        // de calcular la superficie disponible para esta salida.
        const resultadoCiclo = await iniciarCicloSiNecesarioTx(
          tx,
          loteId,
          fechaMovimiento,
          registradoPorId,
        );

        const fechaInicioCiclo = resultadoCiclo.lote?.fechaInicioCiclo ?? null;

        const resumenSuperficie = await obtenerResumenSuperficieLoteTx(
          tx,
          lote.id,
          areaNetaLote,
          fechaInicioCiclo,
          resultadoCiclo.lote?.fechaFinCiclo ?? null,
        );

        if (hectareas.gt(resumenSuperficie.hectareasDisponibles)) {
          throw crearError(
            `No hay suficiente superficie disponible en el lote "${lote.nombre}". ` +
              `Área del lote: ${resumenSuperficie.areaNeta.toFixed(4)} ha. ` +
              `Hectáreas aplicadas actualmente: ${resumenSuperficie.hectareasAplicadas.toFixed(4)} ha. ` +
              `Hectáreas ampliadas autorizadas: ${resumenSuperficie.hectareasAmpliadas.toFixed(4)} ha. ` +
              `Hectáreas disponibles: ${resumenSuperficie.hectareasDisponibles.toFixed(4)} ha.`,
            409,
          );
        }

        dosisRecomendada = new Decimal(herbicida.ccPorHectarea.toString());

        cantidadRecomendada = hectareas.times(dosisRecomendada);

        cantidadExceso = Decimal.max(
          new Decimal(0),
          cantidadUtilizada.minus(cantidadRecomendada),
        );

        if (stockAntesMovimiento.lt(cantidadUtilizada)) {
          throw crearError(
            `Existencias insuficientes. Stock disponible: ${stockAntesMovimiento.toFixed(6)} CC.`,
            409,
          );
        }
      }

      const movimiento = await tx.movimientoHerbicida.create({
        data: {
          tipoMovimiento: tipo,
          herbicidaId,
          fincaId,
          loteId,
          nombreOperativo,
          registradoPorId,
          cantidad: cantidad.toString(),
          hectareasRegistradas: hectareas?.toString() ?? null,
          areaNetaLote: areaNetaLote?.toString() ?? null,
          dosisRecomendada: dosisRecomendada?.toString() ?? null,
          cantidadRecomendada: cantidadRecomendada?.toString() ?? null,
          cantidadUtilizada: cantidadUtilizada?.toString() ?? null,
          cantidadExceso: cantidadExceso?.toString() ?? null,
          observacion,
          fechaMovimiento,
        },
        include: {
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
              areaNeta: true,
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
      });

      const irregularidades = [];

      if (tipo === "SALIDA" && hectareas.gt(areaNetaLote)) {
        irregularidades.push({
          tipo: "SUPERFICIE",
          valorReferencia: areaNetaLote,
          valorRegistrado: hectareas,
          diferencia: hectareas.minus(areaNetaLote),
          descripcion:
            `Se registraron ${hectareas.toString()} ha, ` +
            `pero el área neta del lote es ${areaNetaLote.toString()} ha.`,
        });
      }

      if (tipo === "SALIDA" && cantidadUtilizada.gt(cantidadRecomendada)) {
        irregularidades.push({
          tipo: "CONSUMO",
          valorReferencia: cantidadRecomendada,
          valorRegistrado: cantidadUtilizada,
          diferencia: cantidadUtilizada.minus(cantidadRecomendada),
          descripcion:
            "Consumo superior a la dosis recomendada. " +
            `Recomendado: ${cantidadRecomendada.toFixed(6)} CC; ` +
            `utilizado: ${cantidadUtilizada.toFixed(6)} CC.`,
        });
      }

      for (const irregularidad of irregularidades) {
        const creada = await tx.irregularidadHerbicida.create({
          data: {
            movimientoId: movimiento.id,
            tipo: irregularidad.tipo,
            valorReferencia: irregularidad.valorReferencia.toString(),
            valorRegistrado: irregularidad.valorRegistrado.toString(),
            diferencia: irregularidad.diferencia.toString(),
            descripcion: irregularidad.descripcion,
          },
        });

        await tx.notificacionHerbicida.create({
          data: {
            irregularidadId: creada.id,
            titulo:
              irregularidad.tipo === "CONSUMO"
                ? "Consumo de herbicida superior al recomendado"
                : "Área aplicada superior al área neta del lote",
            mensaje:
              `${irregularidad.descripcion} ` +
              `Herbicida: ${herbicida.nombre}. ` +
              `Finca: ${finca.nombre}. ` +
              `Lote: ${lote.nombre}. ` +
              `Operativo: ${nombreOperativo}.`,
          },
        });
      }

      const stockFinal =
        tipo === "SALIDA"
          ? stockAntesMovimiento.minus(cantidadUtilizada)
          : stockAntesMovimiento.plus(cantidad);

      return {
        movimiento,
        irregularidades,
        stockFinal,
      };
    },
    {
      isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
      maxWait: 10000,
      timeout: 15000,
    },
  );

  return {
    ...prepararRespuesta(resultado.movimiento, resultado.stockFinal),
    irregularidades: resultado.irregularidades.map((item) => ({
      tipo: item.tipo,
      descripcion: item.descripcion,
    })),
  };
}

// ------------------------------------------------------------
// REGISTRAR APLICACIÓN CON VARIOS HERBICIDAS
// ------------------------------------------------------------

export async function registrarAplicacionHerbicidas(datos, usuarioId, usuario) {
  const sesion = validarUsuario(usuario);
  const registradoPorId = validarId(usuarioId, "Usuario que registra");

  // ----------------------------------------------------------
  // 1. VALIDAR PERMISOS
  // ----------------------------------------------------------

  if (sesion.rol === "ADMINISTRADOR") {
    throw crearError(
      "El rol ADMINISTRADOR no puede registrar aplicaciones.",
      403,
    );
  }

  if (!["SUPERADMIN", "ALMACENISTA"].includes(sesion.rol)) {
    throw crearError("No tienes permisos para registrar aplicaciones.", 403);
  }

  // ----------------------------------------------------------
  // 2. VALIDAR DATOS GENERALES DE LA APLICACIÓN
  // ----------------------------------------------------------

  const fincaIdSolicitada = validarId(datos.fincaId, "Finca");
  const loteId = validarId(datos.loteId, "Lote");

  let fincaId = fincaIdSolicitada;

  if (sesion.rol === "ALMACENISTA") {
    validarFincaSolicitada(datos.fincaId, sesion.fincaId);
    fincaId = sesion.fincaId;
  }

  const nombreOperativo =
    typeof datos.nombreOperativo === "string"
      ? datos.nombreOperativo.trim()
      : "";

  if (!nombreOperativo) {
    throw crearError("El nombre del operativo es obligatorio.");
  }

  if (nombreOperativo.length > 255) {
    throw crearError(
      "El nombre del operativo no puede superar 255 caracteres.",
    );
  }

  const hectareas = validarDecimal(
    datos.hectareasRegistradas,
    "Las hectáreas registradas",
    { minimo: 0.0001 },
  );

  const fechaMovimiento = validarFecha(datos.fechaMovimiento);

  const observacion =
    typeof datos.observacion === "string"
      ? datos.observacion.trim() || null
      : null;

  // ----------------------------------------------------------
  // 3. VALIDAR HERBICIDA PRINCIPAL Y COMPLEMENTARIOS
  // ----------------------------------------------------------

  if (
    !datos.herbicidaPrincipal ||
    typeof datos.herbicidaPrincipal !== "object"
  ) {
    throw crearError("Debes seleccionar un herbicida principal.");
  }

  const complementarios = datos.herbicidasComplementarios ?? [];

  if (!Array.isArray(complementarios)) {
    throw crearError(
      "Los herbicidas complementarios deben enviarse como una lista.",
    );
  }

  const productosRecibidos = [
    {
      ...datos.herbicidaPrincipal,
      rol: "PRINCIPAL",
    },
    ...complementarios.map((producto) => ({
      ...producto,
      rol: "COMPLEMENTARIO",
    })),
  ];

  if (productosRecibidos.length === 0) {
    throw crearError("La aplicación debe contener al menos un herbicida.");
  }

  const productosValidados = productosRecibidos.map((producto) => {
    const herbicidaId = validarId(producto.herbicidaId, "Herbicida");

    const cantidad = validarDecimal(
      producto.cantidad,
      `La cantidad del herbicida ${herbicidaId}`,
      { minimo: 0 },
    );

    if (cantidad.lte(0)) {
      throw crearError(
        `La cantidad del herbicida ${herbicidaId} debe ser mayor que cero.`,
      );
    }

    return {
      herbicidaId,
      cantidad,
      rol: producto.rol,
    };
  });

  // No permitimos repetir el mismo herbicida dentro de una aplicación.
  const idsHerbicidas = productosValidados.map((p) => p.herbicidaId.toString());

  if (new Set(idsHerbicidas).size !== idsHerbicidas.length) {
    throw crearError(
      "No puedes agregar el mismo herbicida más de una vez en una aplicación.",
    );
  }

  // ----------------------------------------------------------
  // 4. TRANSACCIÓN COMPLETA
  // ----------------------------------------------------------

  const resultado = await prisma.$transaction(
    async (tx) => {
      // 4.1. Verificar finca.
      const finca = await tx.fincaHerbicida.findFirst({
        where: {
          id: fincaId,
          activo: true,
        },
      });

      if (!finca) {
        throw crearError("La finca no existe o está inactiva.", 404);
      }

      // 4.2. Verificar lote.
      const lote = await tx.loteHerbicida.findFirst({
        where: {
          id: loteId,
          fincaId,
          activo: true,
        },
      });

      if (!lote) {
        throw crearError(
          "El lote no existe, está inactivo o no pertenece a la finca seleccionada.",
          404,
        );
      }

      const areaNetaLote = new Decimal(lote.areaNeta.toString());

      // 4.3. Iniciar el ciclo si todavía no existe.
      // 4.3. Iniciar el ciclo si todavía no existe.
      // La función ya devuelve el lote con la fecha del ciclo actualizado.
      const resultadoCiclo = await iniciarCicloSiNecesarioTx(
        tx,
        loteId,
        fechaMovimiento,
        registradoPorId,
      );

      const fechaInicioCiclo = resultadoCiclo.lote.fechaInicioCiclo;

      if (!fechaInicioCiclo) {
        throw crearError(
          "No fue posible obtener la fecha de inicio del ciclo.",
          500,
        );
      }

      // Volvemos a consultar el lote para obtener el ciclo actualizado.
      const loteActualizado = await tx.loteHerbicida.findUnique({
        where: {
          id: loteId,
        },
        select: {
          id: true,
          fechaInicioCiclo: true,
        },
      });

      if (!loteActualizado) {
        throw crearError("No fue posible consultar el ciclo del lote.", 404);
      }

      // 4.4. Validar la superficie una sola vez por aplicación.
      const resumenSuperficie = await obtenerResumenSuperficieLoteTx(
        tx,
        loteId,
        areaNetaLote,
        fechaInicioCiclo,
        resultadoCiclo.lote?.fechaFinCiclo ?? null,
      );

      if (hectareas.gt(resumenSuperficie.hectareasDisponibles)) {
        throw crearError(
          `No hay suficiente superficie disponible en el lote "${lote.nombre}". ` +
            `Área del lote: ${resumenSuperficie.areaNeta.toFixed(4)} ha. ` +
            `Hectáreas aplicadas: ${resumenSuperficie.hectareasAplicadas.toFixed(4)} ha. ` +
            `Hectáreas ampliadas: ${resumenSuperficie.hectareasAmpliadas.toFixed(4)} ha. ` +
            `Hectáreas disponibles: ${resumenSuperficie.hectareasDisponibles.toFixed(4)} ha.`,
          409,
        );
      }

      // --------------------------------------------------------
      // 5. VALIDAR TODOS LOS HERBICIDAS Y SUS EXISTENCIAS
      // --------------------------------------------------------

      const productosPreparados = [];

      for (const producto of productosValidados) {
        const herbicida = await tx.herbicida.findFirst({
          where: {
            id: producto.herbicidaId,
            activo: true,
          },
        });

        if (!herbicida) {
          throw crearError(
            `El herbicida con ID ${producto.herbicidaId} no existe o está inactivo.`,
            404,
          );
        }

        // Se conserva el criterio de stock actual:
        // SUPERADMIN consulta stock global y ALMACENISTA el de su finca.
        const fincaParaStock =
          sesion.rol === "SUPERADMIN" ? null : sesion.fincaId;

        const stockAntes = await obtenerStockTx(
          tx,
          producto.herbicidaId,
          fincaParaStock,
        );

        if (stockAntes.lt(producto.cantidad)) {
          throw crearError(
            `Existencias insuficientes para ${herbicida.nombre}. ` +
              `Stock disponible: ${stockAntes.toFixed(6)} CC. ` +
              `Cantidad solicitada: ${producto.cantidad.toFixed(6)} CC.`,
            409,
          );
        }

        const dosisRecomendada = new Decimal(
          herbicida.ccPorHectarea.toString(),
        );

        const cantidadRecomendada = hectareas.times(dosisRecomendada);

        const cantidadExceso = Decimal.max(
          new Decimal(0),
          producto.cantidad.minus(cantidadRecomendada),
        );

        productosPreparados.push({
          ...producto,
          herbicida,
          stockAntes,
          stockFinal: stockAntes.minus(producto.cantidad),
          dosisRecomendada,
          cantidadRecomendada,
          cantidadExceso,
        });
      }

      // --------------------------------------------------------
      // 6. CREAR EL REGISTRO PRINCIPAL DE LA APLICACIÓN
      // --------------------------------------------------------

      const aplicacion = await tx.aplicacionHerbicida.create({
        data: {
          fincaId,
          loteId,
          nombreOperativo,
          registradoPorId,
          hectareasRegistradas: hectareas.toString(),
          areaNetaLote: areaNetaLote.toString(),
          fechaAplicacion: fechaMovimiento,
          observacion,
        },
      });

      // --------------------------------------------------------
      // 7. CREAR UN MOVIMIENTO POR CADA HERBICIDA
      // --------------------------------------------------------

      const movimientosCreados = [];

      for (const producto of productosPreparados) {
        const hectareasDelMovimiento =
          producto.rol === "PRINCIPAL" ? hectareas.toString() : "0";
        const movimiento = await tx.movimientoHerbicida.create({
          data: {
            tipoMovimiento: "SALIDA",

            herbicidaId: producto.herbicidaId,
            fincaId,
            loteId,

            aplicacionId: aplicacion.id,
            rolEnAplicacion: producto.rol,

            nombreOperativo,
            registradoPorId,

            cantidad: producto.cantidad.toString(),

            // Solo el herbicida principal registra la superficie.
            // Los complementarios guardan cero para no duplicar hectáreas.
            hectareasRegistradas: hectareasDelMovimiento,
            areaNetaLote: areaNetaLote.toString(),

            dosisRecomendada: producto.dosisRecomendada.toString(),
            cantidadRecomendada: producto.cantidadRecomendada.toString(),
            cantidadUtilizada: producto.cantidad.toString(),
            cantidadExceso: producto.cantidadExceso.toString(),

            observacion,
            fechaMovimiento,
          },
          include: {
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
                areaNeta: true,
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
        });

        // ------------------------------------------------------
        // 8. DETECTAR IRREGULARIDADES INDIVIDUALES
        // ------------------------------------------------------

        const irregularidades = [];

        // La superficie se evalúa exclusivamente en el principal.
        if (producto.rol === "PRINCIPAL" && hectareas.gt(areaNetaLote)) {
          irregularidades.push({
            tipo: "SUPERFICIE",
            valorReferencia: areaNetaLote,
            valorRegistrado: hectareas,
            diferencia: hectareas.minus(areaNetaLote),
            descripcion:
              `Se registraron ${hectareas.toString()} ha, ` +
              `pero el área neta del lote es ${areaNetaLote.toString()} ha.`,
          });
        }

        // El consumo se evalúa independientemente para cada herbicida.
        if (producto.cantidad.gt(producto.cantidadRecomendada)) {
          irregularidades.push({
            tipo: "CONSUMO",
            valorReferencia: producto.cantidadRecomendada,
            valorRegistrado: producto.cantidad,
            diferencia: producto.cantidad.minus(producto.cantidadRecomendada),
            descripcion:
              "Consumo superior a la dosis recomendada. " +
              `Recomendado: ${producto.cantidadRecomendada.toFixed(6)} CC; ` +
              `utilizado: ${producto.cantidad.toFixed(6)} CC.`,
          });
        }

        // ------------------------------------------------------
        // 9. GUARDAR IRREGULARIDADES Y NOTIFICACIONES
        // ------------------------------------------------------

        const irregularidadesCreadas = [];

        for (const irregularidad of irregularidades) {
          const creada = await tx.irregularidadHerbicida.create({
            data: {
              movimientoId: movimiento.id,
              tipo: irregularidad.tipo,
              valorReferencia: irregularidad.valorReferencia.toString(),
              valorRegistrado: irregularidad.valorRegistrado.toString(),
              diferencia: irregularidad.diferencia.toString(),
              descripcion: irregularidad.descripcion,
            },
          });

          await tx.notificacionHerbicida.create({
            data: {
              irregularidadId: creada.id,
              titulo:
                irregularidad.tipo === "CONSUMO"
                  ? "Consumo de herbicida superior al recomendado"
                  : "Área aplicada superior al área neta del lote",
              mensaje:
                `${irregularidad.descripcion} ` +
                `Herbicida: ${producto.herbicida.nombre}. ` +
                `Finca: ${finca.nombre}. ` +
                `Lote: ${lote.nombre}. ` +
                `Operativo: ${nombreOperativo}. ` +
                `Aplicación: ${aplicacion.id.toString()}.`,
            },
          });

          irregularidadesCreadas.push({
            tipo: irregularidad.tipo,
            descripcion: irregularidad.descripcion,
          });
        }

        movimientosCreados.push({
          ...prepararRespuesta(movimiento, producto.stockFinal),
          irregularidades: irregularidadesCreadas,
        });
      }

      // --------------------------------------------------------
      // 10. DEVOLVER APLICACIÓN Y MOVIMIENTOS
      // --------------------------------------------------------

      return {
        aplicacion,
        movimientos: movimientosCreados,
      };
    },
    {
      isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
      maxWait: 10000,
      timeout: 30000,
    },
  );

  return resultado;
}

// ------------------------------------------------------------
// RECTIFICAR MOVIMIENTO (SOLO SUPERADMIN)
// ------------------------------------------------------------

export async function editarMovimiento(
  movimientoId,
  datos,
  usuarioId,
  usuario,
) {
  if (usuario?.rol !== "SUPERADMIN") {
    throw crearError("Solo SUPERADMIN puede rectificar movimientos.", 403);
  }

  const id = validarId(movimientoId, "Movimiento");
  const responsableId = validarId(usuarioId, "Usuario");
  const motivo = String(datos.motivo ?? "").trim();

  if (!motivo) {
    throw crearError("El motivo de rectificación es obligatorio.");
  }

  if (motivo.length > 2000) {
    throw crearError("El motivo no puede superar 2000 caracteres.");
  }

  return prisma
    .$transaction(
      async (tx) => {
        let anterior = await tx.movimientoHerbicida.findUnique({
          where: { id },
          include: {
            herbicida: true,
            finca: true,
            lote: true,
          },
        });

        if (!anterior) {
          throw crearError("El movimiento no existe.", 404);
        }

        if (anterior.loteId) {
          await bloquearLoteTx(tx, anterior.loteId);
          anterior = await tx.movimientoHerbicida.findUnique({
            where: { id },
            include: {
              herbicida: true,
              finca: true,
              lote: true,
            },
          });
        }

        if (anterior.aplicacionId) {
          throw crearError(
            "Este movimiento pertenece a una aplicación múltiple. Debe rectificarse desde la aplicación completa.",
            409,
          );
        }

        const tipoMovimiento = String(
          datos.tipoMovimiento ?? anterior.tipoMovimiento,
        )
          .trim()
          .toUpperCase();

        if (!["ENTRADA", "SALIDA", "AJUSTE"].includes(tipoMovimiento)) {
          throw crearError("El tipo de movimiento no es válido.");
        }

        const herbicidaId = validarId(
          datos.herbicidaId ?? anterior.herbicidaId.toString(),
          "Herbicida",
        );

        const cantidad = validarDecimal(
          datos.cantidad ?? anterior.cantidad.toString(),
          "La cantidad",
          { permitirNegativo: tipoMovimiento === "AJUSTE" },
        );

        if (tipoMovimiento !== "AJUSTE" && cantidad.lte(0)) {
          throw crearError("La cantidad debe ser mayor que cero.");
        }

        const herbicida = await tx.herbicida.findUnique({
          where: { id: herbicidaId },
        });

        if (!herbicida || !herbicida.activo) {
          throw crearError("El herbicida no existe o está inactivo.", 404);
        }

        let fincaId = null;
        let loteId = null;
        let nombreOperativo = null;
        let hectareas = null;
        let areaNetaLote = null;
        let dosisRecomendada = null;
        let cantidadRecomendada = null;
        let cantidadUtilizada = null;
        let cantidadExceso = null;
        let finca = null;
        let lote = null;

        const observacion =
          datos.observacion === undefined
            ? anterior.observacion
            : String(datos.observacion ?? "").trim() || null;

        const fechaMovimiento = validarFecha(
          datos.fechaMovimiento ?? anterior.fechaMovimiento,
        );

        if (tipoMovimiento === "ENTRADA" || tipoMovimiento === "SALIDA") {
          fincaId = validarId(
            datos.fincaId ?? anterior.fincaId?.toString(),
            "Finca",
          );

          finca = await tx.fincaHerbicida.findFirst({
            where: { id: fincaId, activo: true },
          });

          if (!finca) {
            throw crearError("La finca no existe o está inactiva.", 404);
          }
        }

        if (tipoMovimiento === "SALIDA") {
          loteId = validarId(
            datos.loteId ?? anterior.loteId?.toString(),
            "Lote",
          );

          lote = await tx.loteHerbicida.findFirst({
            where: { id: loteId, fincaId, activo: true },
          });

          if (!lote) {
            throw crearError(
              "El lote no existe, está inactivo o no pertenece a la finca.",
              404,
            );
          }

          nombreOperativo = String(
            datos.nombreOperativo ?? anterior.nombreOperativo ?? "",
          ).trim();

          if (!nombreOperativo || nombreOperativo.length > 255) {
            throw crearError(
              "El nombre del operativo es obligatorio y no puede superar 255 caracteres.",
            );
          }

          hectareas = validarDecimal(
            datos.hectareasRegistradas ??
              anterior.hectareasRegistradas?.toString(),
            "Las hectáreas registradas",
            { minimo: 0.0001 },
          );

          cantidadUtilizada = cantidad;
          areaNetaLote = new Decimal(lote.areaNeta.toString());

          dosisRecomendada = new Decimal(herbicida.ccPorHectarea.toString());
          cantidadRecomendada = hectareas.times(dosisRecomendada);
          cantidadExceso = Decimal.max(
            new Decimal(0),
            cantidadUtilizada.minus(cantidadRecomendada),
          );
        }

        // Calcular el stock global excluyendo el movimiento que se corrige.
        const movimientosStock = await tx.movimientoHerbicida.findMany({
          where: { herbicidaId },
          select: {
            tipoMovimiento: true,
            cantidad: true,
            id: true,
          },
        });

        let stockBase = new Decimal(0);

        for (const movimiento of movimientosStock) {
          if (movimiento.id === id) continue;

          const valor = new Decimal(movimiento.cantidad.toString());

          if (movimiento.tipoMovimiento === "ENTRADA") {
            stockBase = stockBase.plus(valor);
          } else if (movimiento.tipoMovimiento === "SALIDA") {
            stockBase = stockBase.minus(valor);
          } else {
            stockBase = stockBase.plus(valor);
          }
        }

        // Si el movimiento original pertenecía a otro herbicida,
        // su efecto se revierte en el cálculo de ese herbicida.
        if (anterior.herbicidaId !== herbicidaId) {
          const movimientosOriginales = await tx.movimientoHerbicida.findMany({
            where: { herbicidaId: anterior.herbicidaId },
            select: {
              tipoMovimiento: true,
              cantidad: true,
              id: true,
            },
          });

          let stockOriginal = new Decimal(0);

          for (const movimiento of movimientosOriginales) {
            const valor = new Decimal(movimiento.cantidad.toString());

            if (movimiento.tipoMovimiento === "ENTRADA") {
              stockOriginal = stockOriginal.plus(valor);
            } else if (movimiento.tipoMovimiento === "SALIDA") {
              stockOriginal = stockOriginal.minus(valor);
            } else {
              stockOriginal = stockOriginal.plus(valor);
            }
          }

          // Validar que revertir el movimiento anterior no genere
          // inconsistencias en el stock del herbicida original.
          if (stockOriginal.lt(0)) {
            throw crearError(
              "El stock del herbicida original ya es negativo. Revisa los movimientos antes de rectificar.",
              409,
            );
          }
        }

        const efectoNuevo =
          tipoMovimiento === "SALIDA" ? cantidad.negated() : cantidad;

        const stockFinal = stockBase.plus(efectoNuevo);

        if (stockFinal.lt(0)) {
          throw crearError(
            `La rectificación dejaría el stock negativo: ${stockFinal.toFixed(6)}.`,
            409,
          );
        }

        // Toda rectificación de una salida conserva la trazabilidad del ciclo
        // original, incluso si SUPERADMIN corrige el tipo de movimiento.
        let cicloOriginal = null;
        if (anterior.tipoMovimiento === "SALIDA") {
          if (!anterior.loteId) {
            throw crearError(
              "La salida original no tiene un lote asociado y no se puede identificar su ciclo.",
              409,
            );
          }

          cicloOriginal = await obtenerCicloHistoricoPorFechaTx(
            tx,
            anterior.loteId,
            anterior.fechaMovimiento,
          );

          if (!cicloOriginal.rangos.some((rango) =>
            fechaMovimiento >= rango.fechaInicio &&
            (!rango.fechaFin || fechaMovimiento <= rango.fechaFin)
          )) {
            throw crearError(
              "La fecha rectificada debe permanecer dentro del ciclo original.",
              409,
            );
          }
        }

        // No se permite convertir otro tipo de movimiento en una salida,
        // porque no existe un ciclo original al cual atribuirla.
        if (tipoMovimiento === "SALIDA") {
          if (anterior.tipoMovimiento !== "SALIDA" || !anterior.loteId) {
            throw crearError(
              "No se puede convertir este movimiento en una salida porque no pertenece a un ciclo de aplicación identificado.",
              409,
            );
          }

          if (loteId !== anterior.loteId) {
            throw crearError(
              "La rectificación debe conservar el lote original para no afectar otro ciclo.",
              409,
            );
          }

          const otrasSalidas = await tx.movimientoHerbicida.aggregate({
            where: {
              loteId,
              tipoMovimiento: "SALIDA",
              id: { not: id },
              AND: [
                crearFiltroFechasCiclo(cicloOriginal),
                { OR: [{ aplicacionId: null }, { rolEnAplicacion: "PRINCIPAL" }] },
              ],
            },
            _sum: { hectareasRegistradas: true },
          });

          const ampliaciones = await tx.solicitudAmpliacionLoteHerbicida.aggregate({
            where: {
              loteId,
              estado: "APROBADA",
              fechaInicioCiclo: cicloOriginal.fechaInicio,
            },
            _sum: { hectareasAutorizadas: true },
          });

          const hectareasUsadas = new Decimal(
            otrasSalidas._sum.hectareasRegistradas?.toString() ?? "0",
          );
          const hectareasAmpliadas = new Decimal(
            ampliaciones._sum.hectareasAutorizadas?.toString() ?? "0",
          );
          const disponibles = Decimal.max(
            new Decimal(0),
            areaNetaLote.plus(hectareasAmpliadas).minus(hectareasUsadas),
          );

          if (hectareas.gt(disponibles)) {
            throw crearError(
              `Superficie insuficiente en el ciclo original. Disponibles: ${disponibles.toFixed(4)} ha.`,
              409,
            );
          }
        }

        const valoresAnteriores = {
          tipoMovimiento: anterior.tipoMovimiento,
          herbicidaId: anterior.herbicidaId.toString(),
          fincaId: anterior.fincaId?.toString() ?? null,
          loteId: anterior.loteId?.toString() ?? null,
          cantidad: anterior.cantidad.toString(),
          hectareasRegistradas:
            anterior.hectareasRegistradas?.toString() ?? null,
          nombreOperativo: anterior.nombreOperativo,
          observacion: anterior.observacion,
          fechaMovimiento: anterior.fechaMovimiento.toISOString(),
        };

        const valoresNuevos = {
          tipoMovimiento,
          herbicidaId: herbicidaId.toString(),
          fincaId: fincaId?.toString() ?? null,
          loteId: loteId?.toString() ?? null,
          cantidad: cantidad.toString(),
          hectareasRegistradas: hectareas?.toString() ?? null,
          nombreOperativo,
          observacion,
          fechaMovimiento: fechaMovimiento.toISOString(),
        };

        const movimiento = await tx.movimientoHerbicida.update({
          where: { id },
          data: {
            tipoMovimiento,
            herbicidaId,
            fincaId,
            loteId,
            nombreOperativo,
            cantidad: cantidad.toString(),
            hectareasRegistradas: hectareas?.toString() ?? null,
            areaNetaLote: areaNetaLote?.toString() ?? null,
            dosisRecomendada: dosisRecomendada?.toString() ?? null,
            cantidadRecomendada: cantidadRecomendada?.toString() ?? null,
            cantidadUtilizada: cantidadUtilizada?.toString() ?? null,
            cantidadExceso: cantidadExceso?.toString() ?? null,
            observacion,
            fechaMovimiento,
          },
        });

        // Sincronizar irregularidades con los valores rectificados.
        await tx.notificacionHerbicida.deleteMany({
          where: {
            irregularidad: { movimientoId: id },
          },
        });

        await tx.irregularidadHerbicida.deleteMany({
          where: { movimientoId: id },
        });

        const irregularidades = [];

        if (tipoMovimiento === "SALIDA" && hectareas.gt(areaNetaLote)) {
          irregularidades.push({
            tipo: "SUPERFICIE",
            valorReferencia: areaNetaLote,
            valorRegistrado: hectareas,
            diferencia: hectareas.minus(areaNetaLote),
            descripcion:
              `Se registraron ${hectareas.toString()} ha, ` +
              `pero el área neta del lote es ${areaNetaLote.toString()} ha.`,
          });
        }

        if (
          tipoMovimiento === "SALIDA" &&
          cantidadUtilizada.gt(cantidadRecomendada)
        ) {
          irregularidades.push({
            tipo: "CONSUMO",
            valorReferencia: cantidadRecomendada,
            valorRegistrado: cantidadUtilizada,
            diferencia: cantidadUtilizada.minus(cantidadRecomendada),
            descripcion:
              `Consumo superior a la dosis recomendada. ` +
              `Recomendado: ${cantidadRecomendada.toFixed(6)} CC; ` +
              `utilizado: ${cantidadUtilizada.toFixed(6)} CC.`,
          });
        }

        for (const irregularidad of irregularidades) {
          const creada = await tx.irregularidadHerbicida.create({
            data: {
              movimientoId: id,
              tipo: irregularidad.tipo,
              valorReferencia: irregularidad.valorReferencia.toString(),
              valorRegistrado: irregularidad.valorRegistrado.toString(),
              diferencia: irregularidad.diferencia.toString(),
              descripcion: irregularidad.descripcion,
            },
          });

          await tx.notificacionHerbicida.create({
            data: {
              irregularidadId: creada.id,
              titulo:
                irregularidad.tipo === "CONSUMO"
                  ? "Consumo de herbicida superior al recomendado"
                  : "Área aplicada superior al área neta del lote",
              mensaje:
                `${irregularidad.descripcion} ` +
                `Herbicida: ${herbicida.nombre}. ` +
                `Finca: ${finca?.nombre ?? "No aplica"}. ` +
                `Lote: ${lote?.nombre ?? "No aplica"}. ` +
                `Operativo: ${nombreOperativo ?? "No aplica"}.`,
            },
          });
        }

        await tx.rectificacionMovimientoHerbicida.create({
          data: {
            movimientoId: id,
            usuarioId: responsableId,
            valoresAnteriores,
            valoresNuevos,
            motivo,
          },
        });

        return {
          movimiento,
          stockFinal,
          irregularidades: irregularidades.map((item) => ({
            tipo: item.tipo,
            descripcion: item.descripcion,
          })),
        };
      },
      {
        isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
        maxWait: 10000,
        timeout: 15000,
      },
    )
    .then((resultado) => ({
      ...prepararRespuesta(resultado.movimiento, resultado.stockFinal),
      irregularidades: resultado.irregularidades,
    }));
}
// ------------------------------------------------------------
// RECTIFICAR APLICACIÓN COMPLETA (SOLO SUPERADMIN)
// ------------------------------------------------------------

export async function editarAplicacionHerbicidas(
  aplicacionId,
  datos,
  usuarioId,
  usuario,
) {
  if (usuario?.rol !== "SUPERADMIN") {
    throw crearError("Solo SUPERADMIN puede rectificar aplicaciones.", 403);
  }

  const id = validarId(aplicacionId, "Aplicación");
  const responsableId = validarId(usuarioId, "Usuario");
  const motivo = String(datos.motivo ?? "").trim();

  if (!motivo) {
    throw crearError("El motivo de rectificación es obligatorio.");
  }

  if (motivo.length > 2000) {
    throw crearError("El motivo no puede superar 2000 caracteres.");
  }

  const complementarios = datos.herbicidasComplementarios ?? [];

  if (!Array.isArray(complementarios)) {
    throw crearError("Los herbicidas complementarios deben ser una lista.");
  }

  if (
    !datos.herbicidaPrincipal ||
    typeof datos.herbicidaPrincipal !== "object"
  ) {
    throw crearError("Debes seleccionar un herbicida principal.");
  }

  const productosRecibidos = [
    { ...datos.herbicidaPrincipal, rol: "PRINCIPAL" },
    ...complementarios.map((producto) => ({
      ...producto,
      rol: "COMPLEMENTARIO",
    })),
  ];

  const productos = productosRecibidos.map((producto) => {
    const herbicidaId = validarId(producto.herbicidaId, "Herbicida");
    const cantidad = validarDecimal(
      producto.cantidad,
      "La cantidad del herbicida",
      { minimo: 0.000001 },
    );

    return {
      herbicidaId,
      cantidad,
      rol: producto.rol,
    };
  });

  const idsProductos = productos.map((p) => p.herbicidaId.toString());

  if (new Set(idsProductos).size !== idsProductos.length) {
    throw crearError("No puedes repetir un mismo herbicida en la aplicación.");
  }

  return prisma.$transaction(
    async (tx) => {
      // 1. Consultar la aplicación y todos sus movimientos originales.
      let aplicacion = await tx.aplicacionHerbicida.findUnique({
        where: { id },
        include: {
          movimientos: {
            orderBy: { id: "asc" },
          },
        },
      });

      if (!aplicacion) {
        throw crearError("La aplicación no existe.", 404);
      }

      await bloquearLoteTx(tx, aplicacion.loteId);
      aplicacion = await tx.aplicacionHerbicida.findUnique({
        where: { id },
        include: {
          movimientos: {
            orderBy: { id: "asc" },
          },
        },
      });

      if (!aplicacion) {
        throw crearError("La aplicación no existe.", 404);
      }

      // 2. Validar y recuperar los datos generales.
      const fincaId = validarId(
        datos.fincaId ?? aplicacion.fincaId.toString(),
        "Finca",
      );

      const loteId = validarId(
        datos.loteId ?? aplicacion.loteId.toString(),
        "Lote",
      );

      const nombreOperativo = String(
        datos.nombreOperativo ?? aplicacion.nombreOperativo,
      ).trim();

      if (!nombreOperativo || nombreOperativo.length > 255) {
        throw crearError(
          "El nombre del operativo es obligatorio y no puede superar 255 caracteres.",
        );
      }

      const hectareas = validarDecimal(
        datos.hectareasRegistradas ??
          aplicacion.hectareasRegistradas.toString(),
        "Las hectáreas registradas",
        { minimo: 0.0001 },
      );

      const fechaMovimiento = validarFecha(
        datos.fechaMovimiento ?? aplicacion.fechaAplicacion,
      );

      const observacion =
        datos.observacion === undefined
          ? aplicacion.observacion
          : String(datos.observacion ?? "").trim() || null;

      const finca = await tx.fincaHerbicida.findFirst({
        where: { id: fincaId, activo: true },
      });

      if (!finca) {
        throw crearError("La finca no existe o está inactiva.", 404);
      }

      const lote = await tx.loteHerbicida.findFirst({
        where: {
          id: loteId,
          fincaId,
          activo: true,
        },
      });

      if (!lote) {
        throw crearError(
          "El lote no existe, está inactivo o no pertenece a la finca.",
          404,
        );
      }

      const areaNetaLote = new Decimal(lote.areaNeta.toString());

      // 3. Verificar que todos los herbicidas existan y estén activos.
      const herbicidas = new Map();

      for (const producto of productos) {
        const herbicida = await tx.herbicida.findFirst({
          where: {
            id: producto.herbicidaId,
            activo: true,
          },
        });

        if (!herbicida) {
          throw crearError(
            `El herbicida con ID ${producto.herbicidaId} no existe o está inactivo.`,
            404,
          );
        }

        herbicidas.set(producto.herbicidaId.toString(), herbicida);
      }

      // 4. Identificar el ciclo histórico original de la aplicación.
      // Una rectificación nunca inicia, cierra ni reinicia ciclos.
      if (loteId !== aplicacion.loteId) {
        throw crearError(
          "La rectificación debe conservar el lote original para no afectar otro ciclo.",
          409,
        );
      }

      const cicloOriginal = await obtenerCicloHistoricoPorFechaTx(
        tx,
        aplicacion.loteId,
        aplicacion.fechaAplicacion,
      );

      if (
        !cicloOriginal.rangos.some(
          (rango) =>
            fechaMovimiento >= rango.fechaInicio &&
            (!rango.fechaFin || fechaMovimiento <= rango.fechaFin),
        )
      ) {
        throw crearError(
          "La fecha rectificada debe permanecer dentro del ciclo original de la aplicación.",
          409,
        );
      }

      // 5. Validar superficie dentro del ciclo original, excluyendo
      // todos los movimientos de la aplicación que se está rectificando.
      const otrasSuperficies = await tx.movimientoHerbicida.aggregate({
        where: {
          loteId,
          tipoMovimiento: "SALIDA",
          AND: [
            crearFiltroFechasCiclo(cicloOriginal),
            {
              OR: [
                { aplicacionId: null },
                {
                  aplicacionId: { not: id },
                  rolEnAplicacion: "PRINCIPAL",
                },
              ],
            },
          ],
        },
        _sum: { hectareasRegistradas: true },
      });

      const ampliaciones = await tx.solicitudAmpliacionLoteHerbicida.aggregate({
        where: {
          loteId,
          estado: "APROBADA",
          fechaInicioCiclo: cicloOriginal.fechaInicio,
        },
        _sum: { hectareasAutorizadas: true },
      });

      const hectareasOcupadas = new Decimal(
        otrasSuperficies._sum.hectareasRegistradas?.toString() ?? "0",
      );
      const hectareasAmpliadas = new Decimal(
        ampliaciones._sum.hectareasAutorizadas?.toString() ?? "0",
      );
      const hectareasDisponibles = Decimal.max(
        new Decimal(0),
        areaNetaLote.plus(hectareasAmpliadas).minus(hectareasOcupadas),
      );

      if (hectareas.gt(hectareasDisponibles)) {
        throw crearError(
          `Superficie insuficiente en el ciclo original. Disponibles: ${hectareasDisponibles.toFixed(4)} ha.`,
          409,
        );
      }

      // 6. Calcular el stock real excluyendo todos los movimientos
      // de la aplicación original.
      //
      // Así se devuelve al stock el consumo anterior y se calcula
      // cuánto quedaría con las nuevas cantidades.
      const idsParaStock = [
        ...new Set([
          ...productos.map((p) => p.herbicidaId.toString()),
          ...aplicacion.movimientos.map((m) => m.herbicidaId.toString()),
        ]),
      ].map((valor) => BigInt(valor));

      const movimientosStock = await tx.movimientoHerbicida.findMany({
        where: {
          herbicidaId: { in: idsParaStock },
        },
        select: {
          id: true,
          herbicidaId: true,
          tipoMovimiento: true,
          cantidad: true,
          aplicacionId: true,
        },
      });

      const stockBasePorHerbicida = new Map();

      for (const herbicidaId of idsParaStock) {
        const movimientosBase = movimientosStock.filter(
          (movimiento) =>
            movimiento.herbicidaId === herbicidaId &&
            movimiento.aplicacionId !== id,
        );

        stockBasePorHerbicida.set(
          herbicidaId.toString(),
          calcularStock(movimientosBase),
        );
      }

      const productosPreparados = productos.map((producto) => {
        const herbicida = herbicidas.get(producto.herbicidaId.toString());
        const stockBase =
          stockBasePorHerbicida.get(producto.herbicidaId.toString()) ??
          new Decimal(0);

        const stockFinal = stockBase.minus(producto.cantidad);

        if (stockFinal.lt(0)) {
          throw crearError(
            `Existencias insuficientes para ${herbicida.nombre}. ` +
              `Stock disponible: ${stockBase.toFixed(6)} CC. ` +
              `Cantidad rectificada: ${producto.cantidad.toFixed(6)} CC.`,
            409,
          );
        }

        // 7. Recalcular dosis y consumo con los nuevos datos.
        const dosisRecomendada = new Decimal(
          herbicida.ccPorHectarea.toString(),
        );

        const cantidadRecomendada = hectareas.times(dosisRecomendada);

        const cantidadExceso = Decimal.max(
          new Decimal(0),
          producto.cantidad.minus(cantidadRecomendada),
        );

        return {
          ...producto,
          herbicida,
          stockFinal,
          dosisRecomendada,
          cantidadRecomendada,
          cantidadExceso,
        };
      });

      // 8. Actualizar los datos generales de la aplicación.
      const aplicacionActualizada = await tx.aplicacionHerbicida.update({
        where: { id },
        data: {
          fincaId,
          loteId,
          nombreOperativo,
          hectareasRegistradas: hectareas.toString(),
          areaNetaLote: areaNetaLote.toString(),
          fechaAplicacion: fechaMovimiento,
          observacion,
        },
      });

      // 9. Asociar primero los movimientos existentes al mismo herbicida.
      // Si hay reemplazos, reutilizar los movimientos restantes.
      const movimientosDisponibles = [...aplicacion.movimientos];
      const movimientosAsignados = new Map();
      const movimientosUsados = new Set();

      for (const producto of productosPreparados) {
        const existente = movimientosDisponibles.find(
          (movimiento) =>
            !movimientosUsados.has(movimiento.id.toString()) &&
            movimiento.herbicidaId === producto.herbicidaId,
        );

        if (existente) {
          movimientosAsignados.set(producto, existente);
          movimientosUsados.add(existente.id.toString());
        }
      }

      for (const producto of productosPreparados) {
        if (movimientosAsignados.has(producto)) continue;

        const reutilizable = movimientosDisponibles.find(
          (movimiento) => !movimientosUsados.has(movimiento.id.toString()),
        );

        if (reutilizable) {
          movimientosAsignados.set(producto, reutilizable);
          movimientosUsados.add(reutilizable.id.toString());
        }
      }

      const movimientosResultado = [];

      // 10. Actualizar o crear los movimientos definitivos.
      for (const producto of productosPreparados) {
        const hectareasDelMovimiento =
          producto.rol === "PRINCIPAL" ? hectareas.toString() : "0";
        const anterior = movimientosAsignados.get(producto);

        const valoresNuevos = {
          tipoMovimiento: "SALIDA",
          herbicidaId: producto.herbicidaId.toString(),
          fincaId: fincaId.toString(),
          loteId: loteId.toString(),
          aplicacionId: id.toString(),
          rolEnAplicacion: producto.rol,
          cantidad: producto.cantidad.toString(),
          hectareasRegistradas: hectareasDelMovimiento,
          areaNetaLote: areaNetaLote.toString(),
          nombreOperativo,
          observacion,
          fechaMovimiento: fechaMovimiento.toISOString(),
          dosisRecomendada: producto.dosisRecomendada.toString(),
          cantidadRecomendada: producto.cantidadRecomendada.toString(),
          cantidadUtilizada: producto.cantidad.toString(),
          cantidadExceso: producto.cantidadExceso.toString(),
        };

        let movimiento;

        if (anterior) {
          const valoresAnteriores = {
            tipoMovimiento: anterior.tipoMovimiento,
            herbicidaId: anterior.herbicidaId.toString(),
            fincaId: anterior.fincaId?.toString() ?? null,
            loteId: anterior.loteId?.toString() ?? null,
            aplicacionId: anterior.aplicacionId?.toString() ?? null,
            rolEnAplicacion: anterior.rolEnAplicacion,
            cantidad: anterior.cantidad.toString(),
            hectareasRegistradas:
              anterior.hectareasRegistradas?.toString() ?? null,
            areaNetaLote: anterior.areaNetaLote?.toString() ?? null,
            nombreOperativo: anterior.nombreOperativo,
            observacion: anterior.observacion,
            fechaMovimiento: anterior.fechaMovimiento.toISOString(),
            dosisRecomendada: anterior.dosisRecomendada?.toString() ?? null,
            cantidadRecomendada:
              anterior.cantidadRecomendada?.toString() ?? null,
            cantidadUtilizada: anterior.cantidadUtilizada?.toString() ?? null,
            cantidadExceso: anterior.cantidadExceso?.toString() ?? null,
          };

          movimiento = await tx.movimientoHerbicida.update({
            where: { id: anterior.id },
            data: {
              tipoMovimiento: "SALIDA",
              herbicidaId: producto.herbicidaId,
              fincaId,
              loteId,
              aplicacionId: id,
              rolEnAplicacion: producto.rol,
              nombreOperativo,
              cantidad: producto.cantidad.toString(),
              hectareasRegistradas: hectareasDelMovimiento,
              areaNetaLote: areaNetaLote.toString(),
              dosisRecomendada: producto.dosisRecomendada.toString(),
              cantidadRecomendada: producto.cantidadRecomendada.toString(),
              cantidadUtilizada: producto.cantidad.toString(),
              cantidadExceso: producto.cantidadExceso.toString(),
              observacion,
              fechaMovimiento,
            },
          });

          await tx.rectificacionMovimientoHerbicida.create({
            data: {
              movimientoId: anterior.id,
              usuarioId: responsableId,
              valoresAnteriores,
              valoresNuevos,
              motivo,
            },
          });
        } else {
          movimiento = await tx.movimientoHerbicida.create({
            data: {
              tipoMovimiento: "SALIDA",
              herbicidaId: producto.herbicidaId,
              fincaId,
              loteId,
              aplicacionId: id,
              rolEnAplicacion: producto.rol,
              nombreOperativo,
              registradoPorId: aplicacion.registradoPorId,
              cantidad: producto.cantidad.toString(),
              hectareasRegistradas: hectareasDelMovimiento,
              areaNetaLote: areaNetaLote.toString(),
              dosisRecomendada: producto.dosisRecomendada.toString(),
              cantidadRecomendada: producto.cantidadRecomendada.toString(),
              cantidadUtilizada: producto.cantidad.toString(),
              cantidadExceso: producto.cantidadExceso.toString(),
              observacion,
              fechaMovimiento,
            },
          });

          await tx.rectificacionMovimientoHerbicida.create({
            data: {
              movimientoId: movimiento.id,
              usuarioId: responsableId,
              valoresAnteriores: {},
              valoresNuevos,
              motivo,
            },
          });
        }

        // 11. Sincronizar las irregularidades del movimiento actualizado.
        await tx.notificacionHerbicida.deleteMany({
          where: {
            irregularidad: {
              movimientoId: movimiento.id,
            },
          },
        });

        await tx.irregularidadHerbicida.deleteMany({
          where: { movimientoId: movimiento.id },
        });

        const irregularidades = [];

        if (producto.rol === "PRINCIPAL" && hectareas.gt(areaNetaLote)) {
          irregularidades.push({
            tipo: "SUPERFICIE",
            valorReferencia: areaNetaLote,
            valorRegistrado: hectareas,
            diferencia: hectareas.minus(areaNetaLote),
            descripcion:
              `Se registraron ${hectareas.toString()} ha, ` +
              `pero el área neta del lote es ${areaNetaLote.toString()} ha.`,
          });
        }

        if (producto.cantidad.gt(producto.cantidadRecomendada)) {
          irregularidades.push({
            tipo: "CONSUMO",
            valorReferencia: producto.cantidadRecomendada,
            valorRegistrado: producto.cantidad,
            diferencia: producto.cantidadExceso,
            descripcion:
              "Consumo superior a la dosis recomendada. " +
              `Recomendado: ${producto.cantidadRecomendada.toFixed(6)} CC; ` +
              `utilizado: ${producto.cantidad.toFixed(6)} CC.`,
          });
        }

        for (const irregularidad of irregularidades) {
          const creada = await tx.irregularidadHerbicida.create({
            data: {
              movimientoId: movimiento.id,
              tipo: irregularidad.tipo,
              valorReferencia: irregularidad.valorReferencia.toString(),
              valorRegistrado: irregularidad.valorRegistrado.toString(),
              diferencia: irregularidad.diferencia.toString(),
              descripcion: irregularidad.descripcion,
            },
          });

          await tx.notificacionHerbicida.create({
            data: {
              irregularidadId: creada.id,
              titulo:
                irregularidad.tipo === "CONSUMO"
                  ? "Consumo de herbicida superior al recomendado"
                  : "Área aplicada superior al área neta del lote",
              mensaje:
                `${irregularidad.descripcion} ` +
                `Herbicida: ${producto.herbicida.nombre}. ` +
                `Finca: ${finca.nombre}. ` +
                `Lote: ${lote.nombre}. ` +
                `Operativo: ${nombreOperativo}. ` +
                `Aplicación: ${id.toString()}.`,
            },
          });
        }

        movimientosResultado.push({
          ...prepararRespuesta(movimiento, producto.stockFinal),
          irregularidades: irregularidades.map((item) => ({
            tipo: item.tipo,
            descripcion: item.descripcion,
          })),
        });
      }

      // 12. Los movimientos que ya no forman parte de la aplicación
      // se conservan en el historial, pero dejan de afectar el stock.
      // Se transforman en un registro neutro AJUSTE de cantidad cero.
      const movimientosRetirados = movimientosDisponibles.filter(
        (movimiento) => !movimientosUsados.has(movimiento.id.toString()),
      );

      for (const anterior of movimientosRetirados) {
        const valoresAnteriores = {
          tipoMovimiento: anterior.tipoMovimiento,
          herbicidaId: anterior.herbicidaId.toString(),
          fincaId: anterior.fincaId?.toString() ?? null,
          loteId: anterior.loteId?.toString() ?? null,
          aplicacionId: anterior.aplicacionId?.toString() ?? null,
          rolEnAplicacion: anterior.rolEnAplicacion,
          cantidad: anterior.cantidad.toString(),
          hectareasRegistradas:
            anterior.hectareasRegistradas?.toString() ?? null,
          nombreOperativo: anterior.nombreOperativo,
          observacion: anterior.observacion,
          fechaMovimiento: anterior.fechaMovimiento.toISOString(),
        };

        await tx.notificacionHerbicida.deleteMany({
          where: {
            irregularidad: {
              movimientoId: anterior.id,
            },
          },
        });

        await tx.irregularidadHerbicida.deleteMany({
          where: { movimientoId: anterior.id },
        });

        await tx.movimientoHerbicida.update({
          where: { id: anterior.id },
          data: {
            tipoMovimiento: "AJUSTE",
            cantidad: "0",
            aplicacionId: null,
            rolEnAplicacion: null,
            loteId: null,
            nombreOperativo: null,
            hectareasRegistradas: null,
            areaNetaLote: null,
            dosisRecomendada: null,
            cantidadRecomendada: null,
            cantidadUtilizada: null,
            cantidadExceso: null,
            observacion:
              `Movimiento retirado de la aplicación ${id.toString()} mediante rectificación. ` +
              `Motivo: ${motivo}`,
          },
        });

        await tx.rectificacionMovimientoHerbicida.create({
          data: {
            movimientoId: anterior.id,
            usuarioId: responsableId,
            valoresAnteriores,
            valoresNuevos: {
              tipoMovimiento: "AJUSTE",
              cantidad: "0",
              aplicacionId: null,
              retiradoDeAplicacion: id.toString(),
            },
            motivo,
          },
        });
      }

      return {
        aplicacion: aplicacionActualizada,
        movimientos: movimientosResultado,
        mensaje: "Aplicación rectificada correctamente.",
      };
    },
    {
      isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
      maxWait: 10000,
      timeout: 30000,
    },
  );
}
