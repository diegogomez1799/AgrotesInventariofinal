import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import prisma from "../config/prisma.js";
import "dotenv/config";

const JWT_SECRET =
  process.env.HERBICIDAS_JWT_SECRET || "CAMBIAR_ESTA_CLAVE_EN_ENV";

const JWT_EXPIRES_IN = "8h";

function crearError(mensaje, status = 400) {
  const error = new Error(mensaje);
  error.status = status;
  return error;
}

function obtenerFincasActivas(usuarioDb) {
  const fincas = new Map();

  for (const finca of usuarioDb.fincasAsignadas ?? []) {
    fincas.set(finca.id.toString(), {
      id: finca.id.toString(),
      nombre: finca.nombre,
    });
  }

  // Compatibilidad con usuarios que aún tienen fincaId.
  if (usuarioDb.finca?.activo) {
    fincas.set(usuarioDb.finca.id.toString(), {
      id: usuarioDb.finca.id.toString(),
      nombre: usuarioDb.finca.nombre,
    });
  }

  return [...fincas.values()];
}

export async function iniciarSesionHerbicida(usuario, password) {
  const usuarioNormalizado = String(usuario || "")
    .trim()
    .toLowerCase();

  if (!usuarioNormalizado || !password) {
    throw crearError("Usuario y contraseña son obligatorios.");
  }

  const usuarioDb = await prisma.usuarioHerbicida.findUnique({
    where: {
      usuario: usuarioNormalizado,
    },
    include: {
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
    throw crearError("Credenciales inválidas.", 401);
  }

  const passwordValida = await bcrypt.compare(password, usuarioDb.passwordHash);

  if (!passwordValida) {
    throw crearError("Credenciales inválidas.", 401);
  }

  const rolesPermitidos = ["SUPERADMIN", "ADMINISTRADOR", "ALMACENISTA"];

  if (!rolesPermitidos.includes(usuarioDb.rol)) {
    throw crearError("Tu usuario no tiene un rol válido para Herbicidas.", 403);
  }

  const fincas = obtenerFincasActivas(usuarioDb);

  if (usuarioDb.rol === "ALMACENISTA") {
    if (!usuarioDb.fincaId || !usuarioDb.finca?.activo) {
      throw crearError(
        "Tu usuario no tiene una finca activa asignada. Contacta al SUPERADMIN.",
        403,
      );
    }
  }

  if (usuarioDb.rol === "ADMINISTRADOR" && fincas.length === 0) {
    throw crearError(
      "El administrador no tiene fincas activas asignadas. Contacta al SUPERADMIN.",
      403,
    );
  }

  await prisma.usuarioHerbicida.update({
    where: {
      id: usuarioDb.id,
    },
    data: {
      ultimoAcceso: new Date(),
    },
  });

  const token = jwt.sign(
    {
      sub: usuarioDb.id.toString(),
      usuario: usuarioDb.usuario,
      rol: usuarioDb.rol,
      fincaId: usuarioDb.fincaId?.toString() ?? null,
      modulo: "HERBICIDAS",
    },
    JWT_SECRET,
    {
      expiresIn: JWT_EXPIRES_IN,
    },
  );

  return {
    token,
    usuario: {
      id: usuarioDb.id.toString(),
      nombre: usuarioDb.nombre,
      usuario: usuarioDb.usuario,
      rol: usuarioDb.rol,
      fincaId: usuarioDb.fincaId?.toString() ?? null,
      fincaNombre: usuarioDb.finca?.nombre ?? null,
      fincasAsignadas: fincas,
    },
  };
}

export function verificarTokenHerbicida(token) {
  return jwt.verify(token, JWT_SECRET);
}
