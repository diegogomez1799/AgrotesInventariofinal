import "dotenv/config";
import app from "./app.js";
import { procesarCiclosVencidos } from "./service/herbicidasCiclosService.js";

const PORT = process.env.PORT || 3001;
const INTERVALO_CICLOS_MS = Math.max(
  10000,
  Number(process.env.HERBICIDAS_CICLOS_INTERVALO_MS) || 60000,
);

let procesandoCiclos = false;

async function ejecutarCierreCiclos() {
  if (procesandoCiclos) return;

  procesandoCiclos = true;

  try {
    const resultado = await procesarCiclosVencidos();

    if (resultado.ciclosCerrados > 0 || resultado.errores.length > 0) {
      console.info("[HERBICIDAS] Resultado del cierre automático:", {
        detectados: resultado.lotesDetectados,
        cerrados: resultado.ciclosCerrados,
        omitidos: resultado.ciclosOmitidos,
        errores: resultado.errores,
      });
    }
  } catch (error) {
    console.error(
      "[HERBICIDAS] No fue posible procesar los ciclos vencidos:",
      error,
    );
  } finally {
    procesandoCiclos = false;
  }
}

app.listen(PORT, "0.0.0.0", () => {
  console.log("=================================");
  console.log("🚀 SERVIDOR INICIADO");
  console.log("=================================");
  console.log(`📡 Puerto: ${PORT}`);
  console.log(`❤️ Health: /api/health`);
  console.log("=================================");

  // Recupera los ciclos vencidos incluso si el servidor estuvo apagado.
  void ejecutarCierreCiclos();

  // Revisa periódicamente los ciclos sin depender de que haya movimientos.
  const temporizadorCiclos = setInterval(
    ejecutarCierreCiclos,
    INTERVALO_CICLOS_MS,
  );
  temporizadorCiclos.unref?.();

  console.info(
    `[HERBICIDAS] Cierre automático programado cada ${Math.round(
      INTERVALO_CICLOS_MS / 1000,
    )} segundos.`,
  );
});
