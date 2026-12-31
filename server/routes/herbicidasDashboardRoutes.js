import express from "express";
import {
  obtenerAnalisisConsumoDashboard,
  obtenerEvolucionConsumoDashboard,
} from "../controllers/herbicidasDashboardController.js";

const router = express.Router();

router.get("/analisis/consumo", obtenerAnalisisConsumoDashboard);
router.get("/evolucion/consumo", obtenerEvolucionConsumoDashboard);

export default router;
