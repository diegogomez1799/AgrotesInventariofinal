import { verificarTokenHerbicida } from "../service/authHerbicidaService.js";

import prisma from "../config/prisma.js";

export async function authHerbicidaMiddleware(req, res, next) {
  const authorization = req.headers.authorization;

  if (!authorization) {
    return res.status(401).json({
      ok: false,
      mensaje: "No autorizado.",
    });
  }

  const partes = authorization.trim().split(/\s+/);

  if (partes.length !== 2 || partes[0] !== "Bearer" || !partes[1]) {
    return res.status(401).json({
      ok: false,
      mensaje: "Token inválido.",
    });
  }

  let payload;

  try {
    payload = verificarTokenHerbicida(partes[1]);
  } catch {
    return res.status(401).json({
      ok: false,
      mensaje: "Sesión inválida o expirada.",
    });
  }

  if (
    payload.modulo !== "HERBICIDAS" ||
    !/^[1-9]\d*$/.test(String(payload.sub ?? ""))
  ) {
    return res.status(401).json({
      ok: false,
      mensaje: "Token no válido para Herbicidas.",
    });
  }

  try {
    const usuarioDb = await prisma.usuarioHerbicida.findUnique({
      where: {
        id: BigInt(payload.sub),
      },
      select: {
        id: true,
        nombre: true,
        usuario: true,
        rol: true,
        activo: true,
        fincaId: true,

        finca: {
          select: {
            id: true,
            nombre: true,
            activo: true,
          },
        },

        fincasAsignadas: {
          where: {
            activo: true,
          },
          select: {
            id: true,
            nombre: true,
          },
        },
      },
    });

    if (!usuarioDb || !usuarioDb.activo) {
      return res.status(401).json({
        ok: false,
        mensaje: "El usuario no existe o su cuenta está desactivada.",
      });
    }

    const rolesPermitidos = ["SUPERADMIN", "ADMINISTRADOR", "ALMACENISTA"];

    if (!rolesPermitidos.includes(usuarioDb.rol)) {
      return res.status(403).json({
        ok: false,
        mensaje: "Tu usuario no tiene un rol válido para Herbicidas.",
      });
    }

    const fincasMap = new Map();

    for (const finca of usuarioDb.fincasAsignadas ?? []) {
      fincasMap.set(finca.id.toString(), {
        id: finca.id.toString(),
        nombre: finca.nombre,
      });
    }

    // Compatibilidad con la asignación individual anterior.
    if (usuarioDb.finca?.activo) {
      fincasMap.set(usuarioDb.finca.id.toString(), {
        id: usuarioDb.finca.id.toString(),
        nombre: usuarioDb.finca.nombre,
      });
    }

    const fincasAsignadas = [...fincasMap.values()];

    if (
      usuarioDb.rol === "ALMACENISTA" &&
      (!usuarioDb.fincaId || !usuarioDb.finca?.activo)
    ) {
      return res.status(403).json({
        ok: false,
        mensaje: "El almacenista no tiene una finca activa asignada.",
      });
    }

    if (usuarioDb.rol === "ADMINISTRADOR" && fincasAsignadas.length === 0) {
      return res.status(403).json({
        ok: false,
        mensaje: "El administrador no tiene fincas activas asignadas.",
      });
    }

    req.usuarioHerbicida = {
      id: usuarioDb.id,
      nombre: usuarioDb.nombre,
      usuario: usuarioDb.usuario,
      rol: usuarioDb.rol,
      fincaId: usuarioDb.fincaId?.toString() ?? null,
      fincaNombre: usuarioDb.finca?.nombre ?? null,
      fincasAsignadas,
      fincaIdsPermitidos:
        usuarioDb.rol === "SUPERADMIN"
          ? null
          : fincasAsignadas.map((finca) => finca.id),
    };

    return next();
  } catch (error) {
    console.error("Error consultando el usuario de Herbicidas:", error);

    return res.status(500).json({
      ok: false,
      mensaje: "No fue posible validar la sesión.",
    });
  }
}
