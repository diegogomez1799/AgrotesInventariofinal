import express from "express";

import { verificarPeriodoERPController } from "../controllers/erpVerificacionController.js";

const router = express.Router();

router.get("/periodo", verificarPeriodoERPController);

export default router;
