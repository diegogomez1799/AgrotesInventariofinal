import * as usuariosService from "../service/herbicidasUsuariosService.js";

function serializar(datos) {
  return JSON.parse(
    JSON.stringify(datos, (_clave, valor) =>
      typeof valor === "bigint" ? valor.toString() : valor,
    ),
  );
}

function responderError(res, error) {
  console.error("Error en administración de usuarios Herbicidas:", error);

  let status = error.status || 500;
  let mensaje = error.status
    ? error.message
    : "Error interno al administrar usuarios.";

  if (error.code === "P2002") {
    status = 409;
    mensaje = "Ese nombre de usuario ya está registrado.";
  } else if (error.code === "P2025") {
    status = 404;
    mensaje = "No se encontró el usuario solicitado.";
  }

  return res.status(status).json({
    ok: false,
    mensaje,
  });
}

async function responder(res, operacion, status = 200) {
  try {
    const datos = await operacion();

    return res.status(status).json({
      ok: true,
      datos: serializar(datos),
    });
  } catch (error) {
    return responderError(res, error);
  }
}

export function obtenerAlmacenistas(req, res) {
  return responder(res, () => usuariosService.listarAlmacenistas());
}

export function crearAlmacenista(req, res) {
  return responder(res, () => usuariosService.crearAlmacenista(req.body), 201);
}

export function actualizarEstadoAlmacenista(req, res) {
  return responder(res, () =>
    usuariosService.cambiarEstadoAlmacenista(req.params.id, req.body?.activo),
  );
}

export function cambiarClaveAlmacenista(req, res) {
  return responder(res, () =>
    usuariosService.restablecerClaveAlmacenista(
      req.params.id,
      req.body?.nuevaPassword,
    ),
  );
}

export function asignarFincaUsuario(req, res) {
  return responder(res, () =>
    usuariosService.asignarFincaUsuario(req.params.id, req.body),
  );
}
