import express from "express";
import { obtenerAnalisisConsumoDashboard } from "../controllers/herbicidasDashboardController.js";

const router = express.Router();

router.get("/analisis/consumo", obtenerAnalisisConsumoDashboard);

export default router;
