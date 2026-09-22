// ============================================================
// valorizadoRoutes.js
// ============================================================
//
// RUTAS DE CONSULTA DEL VALORIZADO
//
// IMPORTACIÓN:
// /api/valorizado/importacion
//
// CONSULTAS:
// /api/valorizado
//
// ============================================================

import express from "express";

import {
  listarBodegasValorizado,
  listarPeriodosValorizado,
  consultarResumenValorizado,
  listarProductosValorizado,
  consultarProductoValorizado,
  consultarRankingValorizado,
} from "../controllers/valorizadoConsultaController.js";

const router = express.Router();

// ============================================================
// BODEGAS
// ============================================================
//
// GET /api/valorizado/bodegas
//
// ============================================================

router.get("/bodegas", listarBodegasValorizado);

// ============================================================
// PERÍODOS
// ============================================================
//
// GET /api/valorizado/periodos
//
// ============================================================

router.get("/periodos", listarPeriodosValorizado);

// ============================================================
// RESUMEN
// ============================================================
//
// GENERAL:
//
// /api/valorizado/resumen?anio=2026&mes=7
//
// BODEGA:
//
// /api/valorizado/resumen?bodegaId=9&anio=2026&mes=7
//
// ============================================================

router.get("/resumen", consultarResumenValorizado);

// ============================================================
// PRODUCTOS
// ============================================================
//
// /api/valorizado/productos?bodegaId=9&anio=2026&mes=7
//
// ============================================================

router.get("/productos", listarProductosValorizado);

// ============================================================
// PRODUCTO EN TODAS LAS BODEGAS
// ============================================================
//
// /api/valorizado/producto
//   ?codigoProducto=104
//   &anio=2026
//   &mes=7
//
// ============================================================

router.get("/producto", consultarProductoValorizado);

// ============================================================
// RANKING DE PRODUCTOS
// ============================================================
//
// Ejemplo:
//
// /api/valorizado/ranking
//   ?bodegaId=9
//   &anio=2026
//   &mes=7
//   &ordenar=valor
//   &limite=10
//
// ============================================================

router.get("/ranking", consultarRankingValorizado);

export default router;
