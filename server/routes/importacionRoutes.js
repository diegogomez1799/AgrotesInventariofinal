import express from "express";

import {
  listarImportacionesERP,
  consultarImportacionERP,
} from "../controllers/importacionController.js";

const router = express.Router();

// ============================================================
// IMPORTACIONES ERP
// ============================================================

router.get("/", listarImportacionesERP);

router.get("/:id", consultarImportacionERP);

export default router;
