import express from "express";

import {
  obtenerCorrelaciones,
  obtenerCorrelacionValorizado,
  obtenerCorrelacionERP,
} from "../controllers/comparacionBodegasController.js";

const router = express.Router();

// ============================================================
// LISTAR TODAS LAS CORRELACIONES
// ============================================================
//
// GET /api/comparacion-bodegas
//
// Opcional:
//
// GET /api/comparacion-bodegas?organizacionId=4
//
// ============================================================

router.get("/", obtenerCorrelaciones);

// ============================================================
// BUSCAR POR VALORIZADO
// ============================================================

router.get("/valorizado/:valorizadoId", obtenerCorrelacionValorizado);

// ============================================================
// BUSCAR POR ERP
// ============================================================

router.get("/erp/:erpId", obtenerCorrelacionERP);

export default router;
