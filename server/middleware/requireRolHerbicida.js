const ROLES_VALIDOS = ["SUPERADMIN", "ADMINISTRADOR", "ALMACENISTA"];

export function requireRolHerbicida(...rolesPermitidos) {
  const rolesInvalidos = rolesPermitidos.filter(
    (rol) => !ROLES_VALIDOS.includes(rol),
  );

  if (rolesInvalidos.length > 0) {
    throw new Error(
      `Roles no válidos en requireRolHerbicida: ${rolesInvalidos.join(", ")}`,
    );
  }

  return (req, res, next) => {
    const usuario = req.usuarioHerbicida;

    if (!usuario) {
      return res.status(401).json({
        ok: false,
        mensaje: "Debes iniciar sesión en Herbicidas.",
      });
    }

    if (!rolesPermitidos.includes(usuario.rol)) {
      return res.status(403).json({
        ok: false,
        mensaje: "No tienes permisos para realizar esta acción.",
      });
    }

    return next();
  };
}
