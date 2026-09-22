import { generarCorrelacionesIniciales } from "./server/service/bodegaCorrelacionService.js";

try {
  const resultado = await generarCorrelacionesIniciales();

  console.dir(resultado, { depth: null });
} catch (error) {
  console.error("ERROR:");
  console.error(error);
} finally {
  process.exit(0);
}
