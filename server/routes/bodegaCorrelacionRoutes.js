// ============================================================
// bodegaCorrelacionRoutes.js
// ============================================================

import express from "express";

import {
  listarCorrelaciones,
  obtenerCorrelacionPorValorizado,
  crearNuevaCorrelacion,
  actualizarUnaCorrelacion,
  desactivarUnaCorrelacion,
  generarCorrelacionesInicialesController,
} from "../controllers/bodegaCorrelacionController.js";

const router = express.Router();

// GET /api/bodega-correlacion
router.get("/", listarCorrelaciones);

// GET /api/bodega-correlacion/valorizado/:bodegaValorizadoId
router.get("/valorizado/:bodegaValorizadoId", obtenerCorrelacionPorValorizado);

// POST /api/bodega-correlacion
router.post("/", crearNuevaCorrelacion);

// PUT /api/bodega-correlacion/:id
router.put("/:id", actualizarUnaCorrelacion);

// PATCH /api/bodega-correlacion/:id/desactivar
router.patch("/:id/desactivar", desactivarUnaCorrelacion);

// POST /api/bodega-correlacion/generar-iniciales
router.post("/generar-iniciales", generarCorrelacionesInicialesController);

export default router;
