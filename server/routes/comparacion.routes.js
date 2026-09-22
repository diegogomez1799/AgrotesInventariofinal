// ============================================================
// comparacion.routes.js
// ============================================================

import express from "express";

import {
  obtenerBodegasComparacion,
  obtenerBodegaComparacion,
  obtenerDatosComparacionBodegaController,
} from "../controllers/comparacionController.js";

const router = express.Router();

// ============================================================
// LISTAR BODEGAS PARA COMPARACIÓN
// GET /api/comparacion/bodegas
// ============================================================

router.get("/bodegas", obtenerBodegasComparacion);

// ============================================================
// OBTENER UNA BODEGA
// GET /api/comparacion/bodega/:valorizadoId
// ============================================================

router.get("/bodega/:valorizadoId", obtenerBodegaComparacion);

// ============================================================
// OBTENER DATOS COMPLETOS
// GET /api/comparacion/bodega/:valorizadoId/datos
// ============================================================

router.get(
  "/bodega/:valorizadoId/datos",
  obtenerDatosComparacionBodegaController,
);

export default router;
