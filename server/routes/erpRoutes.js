import express from "express";

import {
  listarBodegasERP,
  consultarBodegaERP,
  listarProductos,
  consultarProducto,
  listarMovimientosERP,
  listarResumenMovimientosERP,
} from "../controllers/erpController.js";

const router = express.Router();

// ============================================================
// BODEGAS ERP
// ============================================================

router.get("/bodegas", listarBodegasERP);

router.get("/bodegas/:id", consultarBodegaERP);

// ============================================================
// PRODUCTOS
// ============================================================

router.get("/productos", listarProductos);

router.get("/productos/:id", consultarProducto);

// ============================================================
// MOVIMIENTOS ERP
// ============================================================

router.get("/movimientos", listarMovimientosERP);

// ============================================================
// RESUMEN DE MOVIMIENTOS ERP
// ============================================================

router.get("/resumen-movimientos", listarResumenMovimientosERP);

export default router;
