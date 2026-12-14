import * as catalogo from "../service/herbicidasCatalogoService.js";
import * as movimientosService from "../service/herbicidasMovimientosService.js";
import * as alertasService from "../service/herbicidasAlertasService.js";
import * as ampliacionesService from "../service/herbicidasAmpliacionesService.js";
import * as analisisService from "../service/herbicidasAnalisisService.js";
import * as ciclosService from "../service/herbicidasCiclosService.js";
import * as observacionesService from "../service/herbicidasObservacionesService.js";
function serializar(datos) {
  return JSON.parse(
    JSON.stringify(datos, (_clave, valor) =>
      typeof valor === "bigint" ? valor.toString() : valor,
    ),
  );
}

function manejarError(res, error) {
  console.error("Error en catálogo Herbicidas:", error);

  let status = error.status || 500;
  let mensaje = error.status ? error.message : "Error interno del servidor.";

  if (error.code === "P2002") {
    status = 409;
    mensaje = "Ya existe un registro con ese nombre o código.";
  } else if (error.code === "P2003") {
    status = 409;
    mensaje = "No se puede realizar la operación por una relación existente.";
  } else if (error.code === "P2025") {
    status = 404;
    mensaje = "No se encontró el registro solicitado.";
  }

  return res.status(status).json({
    ok: false,
    mensaje,
  });
}

async function responder(res, operacion, status = 200) {
  try {
    const datos = await operacion();

    return res.status(status).json({
      ok: true,
      datos: serializar(datos),
    });
  } catch (error) {
    return manejarError(res, error);
  }
}

// ------------------------------------------------------------
// SESIÓN Y PERMISOS
// ------------------------------------------------------------

export function obtenerSesionHerbicida(req, res) {
  const usuario = req.usuarioHerbicida;

  return res.status(200).json({
    ok: true,
    mensaje: "Sesión de Herbicidas válida.",
    usuario: {
      id: usuario.id.toString(),
      nombre: usuario.nombre,
      usuario: usuario.usuario,
      rol: usuario.rol,
      fincaId: usuario.fincaId?.toString() ?? null,
      fincaNombre: usuario.fincaNombre ?? null,
      fincasAsignadas: usuario.fincasAsignadas ?? [],
    },
  });
}

export function verificarAccesoSuperadmin(req, res) {
  return res.status(200).json({
    ok: true,
    mensaje: "Acceso autorizado para SUPERADMIN.",
  });
}

// ------------------------------------------------------------
// FINCAS
// ------------------------------------------------------------

export function obtenerFincas(req, res) {
  return responder(res, () => catalogo.listarFincas(req.usuarioHerbicida));
}

export function crearFinca(req, res) {
  return responder(res, () => catalogo.crearFinca(req.body), 201);
}

export function editarFinca(req, res) {
  return responder(res, () =>
    catalogo.actualizarFinca(req.params.id, req.body),
  );
}

// ------------------------------------------------------------
// LOTES
// ------------------------------------------------------------

export function obtenerLotes(req, res) {
  return responder(res, () =>
    catalogo.listarLotes(req.query.fincaId, req.usuarioHerbicida),
  );
}

export function crearLote(req, res) {
  return responder(res, () => catalogo.crearLote(req.body), 201);
}

export function editarLote(req, res) {
  return responder(res, () => catalogo.actualizarLote(req.params.id, req.body));
}

// ------------------------------------------------------------
// HERBICIDAS
// ------------------------------------------------------------

export function obtenerHerbicidas(req, res) {
  return responder(res, () => catalogo.listarHerbicidas());
}

export function crearHerbicida(req, res) {
  return responder(res, () => catalogo.crearHerbicida(req.body), 201);
}

export function editarHerbicida(req, res) {
  return responder(res, () =>
    catalogo.actualizarHerbicida(req.params.id, req.body),
  );
}

export function obtenerMovimientos(req, res) {
  return responder(res, () =>
    movimientosService.listarMovimientos(req.query, req.usuarioHerbicida),
  );
}

export function obtenerOpcionesMovimientos(req, res) {
  return responder(res, () =>
    movimientosService.obtenerOpcionesMovimientos(req.usuarioHerbicida),
  );
}

export function obtenerExistencias(req, res) {
  return responder(res, () =>
    movimientosService.obtenerExistencias(req.usuarioHerbicida),
  );
}

export async function crearMovimiento(req, res) {
  console.log("[HERBICIDAS] POST /movimientos:", {
    tipoMovimiento: req.body?.tipoMovimiento,
    herbicidaId: req.body?.herbicidaId,
    fincaId: req.usuarioHerbicida?.fincaId,
    cantidad: req.body?.cantidad,
  });

  return responder(
    res,
    () =>
      movimientosService.registrarMovimiento(
        req.body,
        req.usuarioHerbicida.id,
        req.usuarioHerbicida,
      ),
    201,
  );
}

export async function crearAplicacionHerbicidas(req, res) {
  console.log("[HERBICIDAS] POST /aplicaciones:", {
    fincaId: req.body?.fincaId,
    loteId: req.body?.loteId,
    herbicidaPrincipal: req.body?.herbicidaPrincipal?.herbicidaId,
    complementarios: req.body?.herbicidasComplementarios?.length ?? 0,
  });

  return responder(
    res,
    () =>
      movimientosService.registrarAplicacionHerbicidas(
        req.body,
        req.usuarioHerbicida.id,
        req.usuarioHerbicida,
      ),
    201,
  );
}

export async function editarMovimiento(req, res) {
  if (req.usuarioHerbicida?.rol !== "SUPERADMIN") {
    return res.status(403).json({
      ok: false,
      mensaje: "Solo SUPERADMIN puede rectificar movimientos.",
    });
  }

  return responder(res, () =>
    movimientosService.editarMovimiento(
      req.params.id,
      req.body,
      req.usuarioHerbicida.id,
      req.usuarioHerbicida,
    ),
  );
}

export async function editarAplicacionHerbicidas(req, res) {
  if (req.usuarioHerbicida?.rol !== "SUPERADMIN") {
    return res.status(403).json({
      ok: false,
      mensaje: "Solo SUPERADMIN puede rectificar aplicaciones.",
    });
  }

  return responder(res, () =>
    movimientosService.editarAplicacionHerbicidas(
      req.params.id,
      req.body,
      req.usuarioHerbicida.id,
      req.usuarioHerbicida,
    ),
  );
}
// ------------------------------------------------------------
// NOTIFICACIONES
// ------------------------------------------------------------

export function obtenerNotificaciones(req, res) {
  return responder(res, () => alertasService.listarNotificaciones(req.query));
}

export function marcarNotificacionLeida(req, res) {
  return responder(res, () =>
    alertasService.marcarNotificacionLeida(req.params.id),
  );
}

// ------------------------------------------------------------
// IRREGULARIDADES
// ------------------------------------------------------------

export function obtenerIrregularidades(req, res) {
  return responder(res, () => alertasService.listarIrregularidades(req.query));
}

export function revisarIrregularidad(req, res) {
  return responder(res, () =>
    alertasService.marcarIrregularidadRevisada(
      req.params.id,
      req.usuarioHerbicida.id,
    ),
  );
}
// ------------------------------------------------------------
// AMPLIACIONES DE LOTES
// ------------------------------------------------------------

export function solicitarAmpliacion(req, res) {
  return responder(
    res,
    () =>
      ampliacionesService.solicitarAmpliacion(
        req.body,
        req.usuarioHerbicida.id,
        req.usuarioHerbicida,
      ),
    201,
  );
}

export function ampliarDirectamente(req, res) {
  return responder(
    res,
    () =>
      ampliacionesService.ampliarDirectamente(
        req.params.loteId,
        req.usuarioHerbicida.id,
        req.body,
        req.usuarioHerbicida,
      ),
    201,
  );
}

export function obtenerSolicitudesAmpliacion(req, res) {
  return responder(res, () =>
    ampliacionesService.listarSolicitudes(req.query, req.usuarioHerbicida),
  );
}

export function revisarSolicitudAmpliacion(req, res) {
  return responder(res, () =>
    ampliacionesService.revisarSolicitud(
      req.params.id,
      req.usuarioHerbicida.id,
      req.body,
      req.usuarioHerbicida,
    ),
  );
}
// ------------------------------------------------------------
// CICLOS DE LOTES
// ------------------------------------------------------------

export function obtenerConfiguracionCiclo(req, res) {
  return responder(res, () => ciclosService.obtenerConfiguracionCiclo());
}

export function actualizarConfiguracionCiclo(req, res) {
  return responder(res, () =>
    ciclosService.actualizarConfiguracionCiclo(req.body),
  );
}

export function obtenerCiclosLotes(req, res) {
  return responder(res, () =>
    ciclosService.listarCiclosLotes(req.query.fincaId, req.usuarioHerbicida),
  );
}

export function obtenerCicloLote(req, res) {
  return responder(res, () =>
    ciclosService.obtenerCicloLote(req.params.id, req.usuarioHerbicida),
  );
}

export function obtenerHistorialCiclo(req, res) {
  return responder(res, () =>
    ciclosService.obtenerHistorialCiclo(req.params.id, req.usuarioHerbicida),
  );
}

export function administrarCiclo(req, res) {
  if (req.usuarioHerbicida?.rol !== "SUPERADMIN") {
    return res.status(403).json({
      ok: false,
      mensaje: "Solo SUPERADMIN puede administrar manualmente los ciclos.",
    });
  }

  return responder(res, () =>
    ciclosService.administrarCiclo(
      req.params.id,
      req.usuarioHerbicida.id,
      req.body,
    ),
  );
}

// ------------------------------------------------------------
// REINICIO MANUAL DEL CICLO DE UN LOTE
// ------------------------------------------------------------

export function reiniciarCiclo(req, res) {
  // Seguridad adicional: solo SUPERADMIN puede reiniciar ciclos.
  if (req.usuarioHerbicida?.rol !== "SUPERADMIN") {
    return res.status(403).json({
      ok: false,
      mensaje: "Solo SUPERADMIN puede reiniciar los ciclos.",
    });
  }

  return responder(res, () =>
    ciclosService.reiniciarCiclo(
      req.params.id,
      req.usuarioHerbicida.id,
      req.body,
    ),
  );
}

// ------------------------------------------------------------
// OBSERVACIONES
// ------------------------------------------------------------

export function obtenerObservaciones(req, res) {
  return responder(res, () =>
    observacionesService.listarObservaciones(req.query, req.usuarioHerbicida),
  );
}

export function crearObservacion(req, res) {
  return responder(
    res,
    () => observacionesService.crearObservacion(req.body, req.usuarioHerbicida),
    201,
  );
}

// ------------------------------------------------------------
// ANÁLISIS Y ESTADÍSTICAS DE CONSUMO
// ------------------------------------------------------------

export function obtenerAnalisisConsumo(req, res) {
  return responder(res, () =>
    analisisService.obtenerAnalisisConsumo(req.query, req.usuarioHerbicida),
  );
}
