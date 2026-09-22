import express from "express";
import multer from "multer";

import { analizarExcelERP } from "../controllers/erpExcelController.js";

const router = express.Router();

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
        new Error("Solo se permiten archivos Excel .xlsx, .xls o .xlsm"),
      );
    }

    cb(null, true);
  },
});

router.post("/analizar", upload.single("archivo"), analizarExcelERP);

export default router;
