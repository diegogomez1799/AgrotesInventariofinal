import express from "express";
import multer from "multer";

import {
  prepararExcelValorizado,
  importarExcelValorizado,
} from "../controllers/valorizadoImportacionController.js";

// ============================================================
// ROUTER
// ============================================================

const router = express.Router();

// ============================================================
// CONFIGURACIÓN DE SUBIDA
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
// PREPARAR EXCEL
// ============================================================
//
// Analiza y valida el archivo.
//
// NO modifica PostgreSQL.
//
// ============================================================

router.post("/preparar", upload.single("archivo"), prepararExcelValorizado);

// ============================================================
// IMPORTAR EXCEL
// ============================================================
//
// Analiza → prepara → persiste.
//
// ============================================================

router.post("/importar", upload.single("archivo"), importarExcelValorizado);

// ============================================================
// EXPORTAR ROUTER
// ============================================================

export default router;
