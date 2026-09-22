// ============================================================
// controlAnalisisRoutes.js
// ============================================================
//
// RUTAS DE CONTROL Y ANÁLISIS
//
// ============================================================

import express from "express";

import {
  consultarComparacionErpValorizado,
  consultarDashboardGeneral,
  consultarTrazabilidadProducto,
} from "../controllers/controlAnalisisController.js";

const router = express.Router();

// ============================================================
// DASHBOARD GENERAL
// ============================================================
//
// GET /api/control-analisis/general
//
// ============================================================

router.get("/general", consultarDashboardGeneral);

// ============================================================
// COMPARACIÓN ERP VS VALORIZADO
// ============================================================
//
// GET /api/control-analisis/comparacion
//
// ============================================================

router.get("/comparacion", consultarComparacionErpValorizado);

// ============================================================
// TRAZABILIDAD DE PRODUCTO
// ============================================================
//
// GET /api/control-analisis/trazabilidad-producto
//
// Parámetros:
//
// ?codigoProducto=816
// &anio=2026
// &mes=8
// &bodegaId=
//
// ============================================================

router.get("/trazabilidad-producto", consultarTrazabilidadProducto);

export default router;
