import express from "express";
import cors from "cors";
import path from "path";
import { fileURLToPath } from "url";

import erpRoutes from "./routes/erpRoutes.js";
import importacionRoutes from "./routes/importacionRoutes.js";
import erpExcelRoutes from "./routes/erpExcelRoutes.js";
import erpImportacionRoutes from "./routes/erpImportacionRoutes.js";
import erpVerificacionRoutes from "./routes/erpVerificacionRoutes.js";
import bodegaCorrelacionRoutes from "./routes/bodegaCorrelacionRoutes.js";
import valorizadoRoutes from "./routes/valorizadoRoutes.js";
import valorizadoImportacionRoutes from "./routes/valorizadoImportacionRoutes.js";
import controlAnalisisRoutes from "./routes/controlAnalisisRoutes.js";
import authHerbicidaRoutes from "./routes/authHerbicidaRoutes.js";
const app = express();
import herbicidasRoutes from "./routes/herbicidasRoutes.js";
import herbicidasDashboardRoutes from "./routes/herbicidasDashboardRoutes.js";
// ============================================================
// RUTAS ABSOLUTAS
// ============================================================

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const frontendDistPath = path.join(__dirname, "../dist");
const frontendIndexPath = path.join(frontendDistPath, "index.html");

// ============================================================
// MIDDLEWARES
// ============================================================

app.use(
  cors({
    origin: true,
    credentials: true,
  }),
);

app.use(express.json());

app.use(
  express.urlencoded({
    extended: true,
  }),
);

// ============================================================
// HEALTH CHECK
// ============================================================

app.get("/api/health", (req, res) => {
  res.json({
    ok: true,
    mensaje: "Backend funcionando correctamente",
  });
});

// ============================================================
// RUTAS ERP
// ============================================================

app.use("/api/erp/verificacion", erpVerificacionRoutes);

app.use("/api/erp", erpRoutes);

app.use("/api/erp/importaciones", importacionRoutes);

app.use("/api/erp/excel", erpExcelRoutes);

app.use("/api/erp/importacion", erpImportacionRoutes);

app.use("/api/bodega-correlacion", bodegaCorrelacionRoutes);

// ============================================================
// RUTAS AUTENTICACIÓN HERBICIDAS
// ============================================================

app.use("/api/herbicidas/auth", authHerbicidaRoutes);
app.use("/api/herbicidas", herbicidasRoutes);

// ============================================================
// RUTAS DASHBOARD ADMINISTRATIVO HERBICIDAS
// ============================================================

app.use("/api/herbicidas-dashboard", herbicidasDashboardRoutes);
// ============================================================
// RUTAS VALORIZADO
// ============================================================

app.use("/api/valorizado/importacion", valorizadoImportacionRoutes);

app.use("/api/valorizado", valorizadoRoutes);

app.use("/api/control-analisis", controlAnalisisRoutes);

// ============================================================
// FRONTEND REACT
// ============================================================

app.use(express.static(frontendDistPath));

// ============================================================
// FALLBACK PARA REACT ROUTER
// ============================================================

app.get(/.*/, (req, res, next) => {
  if (req.path.startsWith("/api")) {
    return next();
  }

  res.sendFile(frontendIndexPath, (error) => {
    if (error) {
      next(error);
    }
  });
});

// ============================================================
// MANEJO DE ERRORES
// ============================================================

app.use((err, req, res, next) => {
  console.error("=================================");
  console.error("ERROR DEL SERVIDOR");
  console.error("=================================");

  console.error(err);

  res.status(500).json({
    ok: false,
    mensaje: "Error interno del servidor",
    error: err.message,
  });
});

// ============================================================
// RUTA NO ENCONTRADA
// ============================================================

app.use((req, res) => {
  res.status(404).json({
    ok: false,
    mensaje: `Ruta no encontrada: ${req.method} ${req.originalUrl}`,
  });
});

export default app;
