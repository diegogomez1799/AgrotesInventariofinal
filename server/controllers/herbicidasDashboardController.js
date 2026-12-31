import * as analisisService from "../service/herbicidasAnalisisService.js";

function serializar(datos) {
  return JSON.parse(
    JSON.stringify(datos, (_clave, valor) =>
      typeof valor === "bigint" ? valor.toString() : valor,
    ),
  );
}

export async function obtenerAnalisisConsumoDashboard(req, res) {
  try {
    // Contexto interno de consulta global.
    // No depende de un usuario del módulo operativo.
    const usuarioDashboard = {
      rol: "SUPERADMIN",
    };

    const datos = await analisisService.obtenerAnalisisConsumo(
      req.query,
      usuarioDashboard,
    );

    return res.status(200).json({
      ok: true,
      datos: serializar(datos),
    });
  } catch (error) {
    console.error(
      "Error al consultar análisis de Herbicidas para el dashboard:",
      error,
    );

    return res.status(error.status || 500).json({
      ok: false,
      mensaje: error.status
        ? error.message
        : "Error interno al consultar el análisis de Herbicidas.",
    });
  }
}


export async function obtenerEvolucionConsumoDashboard(req, res) {
  try {
    const usuarioDashboard = { rol: 'SUPERADMIN' };
    const datos = await analisisService.obtenerEvolucionConsumo(
      req.query,
      usuarioDashboard,
    );

    return res.status(200).json({ ok: true, datos: serializar(datos) });
  } catch (error) {
    console.error('Error al consultar evolución de consumo de Herbicidas:', error);
    return res.status(error.status || 500).json({
      ok: false,
      mensaje: error.status
        ? error.message
        : 'Error interno al consultar la evolución de consumo.',
    });
  }
}
