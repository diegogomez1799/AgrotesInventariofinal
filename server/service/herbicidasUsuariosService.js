import bcrypt from "bcryptjs";
import prisma from "../config/prisma.js";

const CAMPOS_PUBLICOS = {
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
    select: {
      id: true,
      nombre: true,
      activo: true,
    },
  },
  ultimoAcceso: true,
  fechaCreacion: true,
  fechaActualizacion: true,
};

const ROLES_PERMITIDOS = ["SUPERADMIN", "ADMINISTRADOR", "ALMACENISTA"];

function crearError(mensaje, status = 400) {
  const error = new Error(mensaje);
  error.status = status;
  return error;
}

function validarId(id) {
  const valor = String(id ?? "").trim();

  if (!/^[1-9]\d*$/.test(valor)) {
    throw crearError("El identificador no es válido.");
  }

  return BigInt(valor);
}

function normalizarTexto(valor, campo) {
  if (typeof valor !== "string" || !valor.trim()) {
    throw crearError(`${campo} es obligatorio.`);
  }

  return valor.trim();
}

function normalizarUsuario(valor) {
  const usuario = normalizarTexto(valor, "El usuario").toLowerCase();

  if (!/^[a-z0-9._-]{3,40}$/.test(usuario)) {
    throw crearError(
      "El usuario debe tener entre 3 y 40 caracteres y solo puede contener letras sin tildes, números, puntos, guiones o guiones bajos.",
    );
  }

  return usuario;
}

function validarContrasena(valor) {
  if (typeof valor !== "string" || valor.length < 8) {
    throw crearError("La contraseña debe tener al menos 8 caracteres.");
  }

  if (valor.length > 128) {
    throw crearError("La contraseña no puede superar 128 caracteres.");
  }

  return valor;
}

function validarRol(valor) {
  const rol = valor ?? "ALMACENISTA";

  if (!ROLES_PERMITIDOS.includes(rol)) {
    throw crearError(
      "El rol debe ser SUPERADMIN, ADMINISTRADOR o ALMACENISTA.",
    );
  }

  return rol;
}

function normalizarListaFincas(fincaIds) {
  if (!Array.isArray(fincaIds)) {
    throw crearError(
      "Las fincas del administrador deben enviarse como una lista de identificadores.",
    );
  }

  const ids = fincaIds.map(validarId);
  const unicos = new Map(ids.map((id) => [id.toString(), id]));

  if (unicos.size === 0) {
    throw crearError("Debes asignar al menos una finca al administrador.");
  }

  return [...unicos.values()];
}

function obtenerFincasRecibidas(datos) {
  if (Array.isArray(datos?.fincaIds)) {
    return datos.fincaIds;
  }

  if (
    datos?.fincaId !== null &&
    datos?.fincaId !== undefined &&
    String(datos.fincaId).trim() !== ""
  ) {
    return [datos.fincaId];
  }

  return [];
}

async function comprobarFincaActiva(fincaId) {
  if (fincaId === null) {
    return null;
  }

  const finca = await prisma.fincaHerbicida.findUnique({
    where: {
      id: fincaId,
    },
    select: {
      id: true,
      nombre: true,
      activo: true,
    },
  });

  if (!finca) {
    throw crearError("La finca seleccionada no existe.", 404);
  }

  if (!finca.activo) {
    throw crearError(`La finca "${finca.nombre}" está inactiva.`, 409);
  }

  return finca;
}

async function comprobarFincasActivas(fincaIds) {
  const fincas = await prisma.fincaHerbicida.findMany({
    where: {
      id: {
        in: fincaIds,
      },
      activo: true,
    },
    select: {
      id: true,
      nombre: true,
      activo: true,
    },
  });

  const encontradas = new Set(fincas.map((finca) => finca.id.toString()));

  const faltantes = fincaIds.filter((id) => !encontradas.has(id.toString()));

  if (faltantes.length > 0) {
    throw crearError(
      "Una o más fincas seleccionadas no existen o están inactivas.",
      409,
    );
  }

  return fincas;
}

// Lista todos los usuarios del módulo, sin exponer contraseñas.
export async function listarAlmacenistas() {
  return prisma.usuarioHerbicida.findMany({
    select: CAMPOS_PUBLICOS,
    orderBy: [{ rol: "asc" }, { activo: "desc" }, { nombre: "asc" }],
  });
}

// Crea usuarios del módulo Herbicidas.
export async function crearAlmacenista(datos) {
  const nombre = normalizarTexto(datos?.nombre, "El nombre");

  const usuario = normalizarUsuario(datos?.usuario);
  const password = validarContrasena(datos?.password);
  const rol = validarRol(datos?.rol);

  let fincaId = null;
  let fincaIds = [];

  if (rol === "ADMINISTRADOR") {
    fincaIds = normalizarListaFincas(obtenerFincasRecibidas(datos));

    await comprobarFincasActivas(fincaIds);
  } else if (rol === "ALMACENISTA") {
    const fincasRecibidas = obtenerFincasRecibidas(datos);

    if (fincasRecibidas.length !== 1) {
      throw crearError(
        "El almacenista debe tener exactamente una finca asignada.",
      );
    }

    fincaId = validarId(fincasRecibidas[0]);
    await comprobarFincaActiva(fincaId);
  } else {
    const fincaRecibida = datos?.fincaId;

    if (
      fincaRecibida !== null &&
      fincaRecibida !== undefined &&
      String(fincaRecibida).trim() !== ""
    ) {
      fincaId = validarId(fincaRecibida);
      await comprobarFincaActiva(fincaId);
    }
  }

  const existente = await prisma.usuarioHerbicida.findUnique({
    where: {
      usuario,
    },
    select: {
      id: true,
    },
  });

  if (existente) {
    throw crearError("Ese nombre de usuario ya está registrado.", 409);
  }

  const passwordHash = await bcrypt.hash(password, 12);

  const data = {
    nombre,
    usuario,
    passwordHash,
    rol,
    activo: true,
    fincaId,
  };

  if (rol === "ADMINISTRADOR") {
    data.fincasAsignadas = {
      connect: fincaIds.map((id) => ({ id })),
    };
  }

  return prisma.usuarioHerbicida.create({
    data,
    select: CAMPOS_PUBLICOS,
  });
}

// Asigna las fincas de un usuario.
// ADMINISTRADOR: recibe fincaIds.
// ALMACENISTA: conserva fincaId.
// SUPERADMIN: puede permanecer sin finca asignada.
export async function asignarFincaUsuario(id, asignacionRecibida) {
  const usuarioId = validarId(id);

  const usuario = await prisma.usuarioHerbicida.findUnique({
    where: {
      id: usuarioId,
    },
    select: {
      id: true,
      rol: true,
      fincaId: true,
    },
  });

  if (!usuario) {
    throw crearError("El usuario no existe.", 404);
  }

  const asignacion =
    asignacionRecibida !== null &&
    typeof asignacionRecibida === "object" &&
    !Array.isArray(asignacionRecibida)
      ? asignacionRecibida
      : { fincaId: asignacionRecibida };

  if (usuario.rol === "ADMINISTRADOR") {
    const fincaIds = normalizarListaFincas(obtenerFincasRecibidas(asignacion));

    await comprobarFincasActivas(fincaIds);

    return prisma.usuarioHerbicida.update({
      where: {
        id: usuarioId,
      },
      data: {
        fincaId: null,
        fincasAsignadas: {
          set: fincaIds.map((fincaId) => ({
            id: fincaId,
          })),
        },
      },
      select: CAMPOS_PUBLICOS,
    });
  }

  let fincaId = null;
  const fincaRecibida = asignacion.fincaId;

  if (
    fincaRecibida !== null &&
    fincaRecibida !== undefined &&
    String(fincaRecibida).trim() !== ""
  ) {
    fincaId = validarId(fincaRecibida);
    await comprobarFincaActiva(fincaId);
  }

  if (usuario.rol === "ALMACENISTA" && fincaId === null) {
    throw crearError("Debes asignar una finca al almacenista.");
  }

  return prisma.usuarioHerbicida.update({
    where: {
      id: usuarioId,
    },
    data: {
      fincaId,
      fincasAsignadas: {
        set: [],
      },
    },
    select: CAMPOS_PUBLICOS,
  });
}

// Activa o desactiva cuentas.
export async function cambiarEstadoAlmacenista(id, activo) {
  const usuarioId = validarId(id);

  if (typeof activo !== "boolean") {
    throw crearError("El estado debe ser verdadero o falso.");
  }

  const usuario = await prisma.usuarioHerbicida.findUnique({
    where: {
      id: usuarioId,
    },
    select: {
      id: true,
      rol: true,
      activo: true,
    },
  });

  if (!usuario) {
    throw crearError("El usuario no existe.", 404);
  }

  if (usuario.rol === "SUPERADMIN" && usuario.activo && activo === false) {
    const superadminsActivos = await prisma.usuarioHerbicida.count({
      where: {
        rol: "SUPERADMIN",
        activo: true,
      },
    });

    if (superadminsActivos <= 1) {
      throw crearError(
        "No puedes desactivar al último superadministrador activo.",
        409,
      );
    }
  }

  return prisma.usuarioHerbicida.update({
    where: {
      id: usuarioId,
    },
    data: {
      activo,
    },
    select: CAMPOS_PUBLICOS,
  });
}

// Restablece la contraseña de un usuario.
export async function restablecerClaveAlmacenista(id, nuevaPassword) {
  const usuarioId = validarId(id);
  const password = validarContrasena(nuevaPassword);

  const usuario = await prisma.usuarioHerbicida.findUnique({
    where: {
      id: usuarioId,
    },
    select: {
      id: true,
    },
  });

  if (!usuario) {
    throw crearError("El usuario no existe.", 404);
  }

  const passwordHash = await bcrypt.hash(password, 12);

  return prisma.usuarioHerbicida.update({
    where: {
      id: usuarioId,
    },
    data: {
      passwordHash,
    },
    select: CAMPOS_PUBLICOS,
  });
}
