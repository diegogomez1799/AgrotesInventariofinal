import { Router } from "express";

import { authHerbicidaMiddleware } from "../middleware/authHerbicidaMiddleware.js";
import { requireRolHerbicida } from "../middleware/requireRolHerbicida.js";

import {
  obtenerSesionHerbicida,
  verificarAccesoSuperadmin,
  obtenerFincas,
  crearFinca,
  editarFinca,
  obtenerLotes,
  crearLote,
  editarLote,
  obtenerConfiguracionCiclo,
  actualizarConfiguracionCiclo,
  obtenerCiclosLotes,
  obtenerCicloLote,
  obtenerHistorialCiclo,
  administrarCiclo,
  obtenerHerbicidas,
  crearHerbicida,
  editarHerbicida,
  obtenerMovimientos,
  obtenerOpcionesMovimientos,
  obtenerExistencias,
  crearMovimiento,
  crearAplicacionHerbicidas,
  editarAplicacionHerbicidas,
  obtenerNotificaciones,
  marcarNotificacionLeida,
  obtenerIrregularidades,
  revisarIrregularidad,
  solicitarAmpliacion,
  ampliarDirectamente,
  obtenerSolicitudesAmpliacion,
  revisarSolicitudAmpliacion,
  obtenerObservaciones,
  crearObservacion,
  editarMovimiento,
  reiniciarCiclo,
  obtenerAnalisisConsumo,
} from "../controllers/herbicidasController.js";

import {
  obtenerAlmacenistas,
  crearAlmacenista,
  actualizarEstadoAlmacenista,
  cambiarClaveAlmacenista,
  asignarFincaUsuario,
} from "../controllers/herbicidasUsuariosController.js";

const router = Router();

const soloSuperadmin = requireRolHerbicida("SUPERADMIN");

router.use(authHerbicidaMiddleware);

// SESIÓN
router.get("/sesion", obtenerSesionHerbicida);
router.get("/superadmin", soloSuperadmin, verificarAccesoSuperadmin);

// USUARIOS
router.get("/usuarios", soloSuperadmin, obtenerAlmacenistas);
router.post("/usuarios", soloSuperadmin, crearAlmacenista);

router.patch(
  "/usuarios/:id/estado",
  soloSuperadmin,
  actualizarEstadoAlmacenista,
);

router.patch("/usuarios/:id/clave", soloSuperadmin, cambiarClaveAlmacenista);

router.patch("/usuarios/:id/finca", soloSuperadmin, asignarFincaUsuario);

// FINCAS
router.get("/fincas", obtenerFincas);
router.post("/fincas", soloSuperadmin, crearFinca);
router.patch("/fincas/:id", soloSuperadmin, editarFinca);

// LOTES
router.get("/lotes", obtenerLotes);
router.post("/lotes", soloSuperadmin, crearLote);
router.patch("/lotes/:id", soloSuperadmin, editarLote);

// CICLOS
router.get("/ciclos", obtenerCiclosLotes);
router.get("/ciclos/lotes/:id", obtenerCicloLote);
router.get("/ciclos/lotes/:id/historial", obtenerHistorialCiclo);

// Administrar duración y fechas del ciclo actual.
router.patch("/ciclos/lotes/:id", soloSuperadmin, administrarCiclo);

// Reinicio manual del ciclo: exclusivo de SUPERADMIN.
router.post("/ciclos/lotes/:id/reiniciar", soloSuperadmin, reiniciarCiclo);
// CONFIGURACIÓN DE CICLOS
router.get("/ciclos/configuracion", soloSuperadmin, obtenerConfiguracionCiclo);

router.patch(
  "/ciclos/configuracion",
  soloSuperadmin,
  actualizarConfiguracionCiclo,
);

// AMPLIACIONES
router.post(
  "/lotes/:id/ampliaciones",
  requireRolHerbicida("ALMACENISTA", "ADMINISTRADOR"),
  (req, res, next) => {
    req.body = {
      ...req.body,
      loteId: req.params.id,
    };
    next();
  },
  solicitarAmpliacion,
);

router.post(
  "/lotes/:loteId/ampliaciones/directa",
  soloSuperadmin,
  ampliarDirectamente,
);

router.get("/ampliaciones", obtenerSolicitudesAmpliacion);

router.patch(
  "/ampliaciones/:id/revisar",
  soloSuperadmin,
  revisarSolicitudAmpliacion,
);

// CATÁLOGO
router.get("/catalogo", obtenerHerbicidas);
router.post("/catalogo", soloSuperadmin, crearHerbicida);
router.patch("/catalogo/:id", soloSuperadmin, editarHerbicida);

// MOVIMIENTOS Y EXISTENCIAS
router.get("/movimientos", obtenerMovimientos);
// ANÁLISIS DE CONSUMO
router.get("/analisis/consumo", obtenerAnalisisConsumo);
// Registrar aplicaciones con varios herbicidas.
// Solo SUPERADMIN y ALMACENISTA pueden registrar aplicaciones.
router.post(
  "/aplicaciones",
  requireRolHerbicida("SUPERADMIN", "ALMACENISTA"),
  crearAplicacionHerbicidas,
);

// Registrar movimientos.
// ADMINISTRADOR no puede registrar movimientos.
router.post(
  "/movimientos",
  requireRolHerbicida("SUPERADMIN", "ALMACENISTA"),
  crearMovimiento,
);

// Editar movimientos existentes.
// Exclusivo para SUPERADMIN.
router.patch("/movimientos/:id", soloSuperadmin, editarMovimiento);

// Rectificar una aplicación completa, incluidos sus herbicidas.
// Rectificación completa de aplicaciones.
router.patch("/aplicaciones/:id", soloSuperadmin, editarAplicacionHerbicidas);

router.get("/movimientos/opciones", obtenerOpcionesMovimientos);
router.get("/existencias", obtenerExistencias);

// NOTIFICACIONES
router.get("/notificaciones", soloSuperadmin, obtenerNotificaciones);

router.patch(
  "/notificaciones/:id/leida",
  soloSuperadmin,
  marcarNotificacionLeida,
);

// IRREGULARIDADES
router.get("/irregularidades", soloSuperadmin, obtenerIrregularidades);

router.patch(
  "/irregularidades/:id/revisar",
  soloSuperadmin,
  revisarIrregularidad,
);

// ------------------------------------------------------------
// OBSERVACIONES
// ------------------------------------------------------------

// Todos los roles autenticados pueden consultar las observaciones
// correspondientes a sus permisos de finca.
router.get("/observaciones", obtenerObservaciones);

// Todos los roles autenticados pueden crear observaciones.
// El servicio valida la finca y el movimiento asociado.
router.post("/observaciones", crearObservacion);

export default router;
