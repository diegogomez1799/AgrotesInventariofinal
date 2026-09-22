import express from "express";
import multer from "multer";

import {
  prepararExcelERP,
  importarExcelERP,
} from "../controllers/erpImportacionController.js";

const router = express.Router();

// ============================================================
// CONFIGURACIÓN DE MULTER
// ============================================================

const upload = multer({
  storage: multer.memoryStorage(),

  limits: {
    fileSize: 25 * 1024 * 1024,
  },

  fileFilter: (req, file, cb) => {
    const extensionesPermitidas = [".xlsx", ".xls", ".xlsm"];

    const nombre = file.originalname.toLowerCase();

    const permitido = extensionesPermitidas.some((extension) =>
      nombre.endsWith(extension),
    );

    if (!permitido) {
      return cb(
        new Error("Solo se permiten archivos Excel .xlsx, .xls o .xlsm."),
      );
    }

    cb(null, true);
  },
});

// ============================================================
// PREPARAR
// ============================================================
//
// NO GUARDA EN BD.
//
// POST
// /api/erp/importacion/preparar
//
// ============================================================

router.post("/preparar", upload.single("archivo"), prepararExcelERP);

// ============================================================
// IMPORTAR
// ============================================================
//
// SÍ GUARDA EN POSTGRESQL.
//
// POST
// /api/erp/importacion/importar
//
// multipart/form-data:
//
// archivo     → archivo Excel
// reemplazar  → true / false
//
// ============================================================

router.post("/importar", upload.single("archivo"), importarExcelERP);

export default router;
