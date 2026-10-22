import { iniciarSesionHerbicida } from "../service/authHerbicidaService.js";

export async function loginHerbicida(req, res) {
  try {
    const { usuario, password } = req.body;

    const resultado = await iniciarSesionHerbicida(usuario, password);

    return res.status(200).json({
      ok: true,
      mensaje: "Inicio de sesión correcto.",
      ...resultado,
    });
  } catch (error) {
    console.error("Error login Herbicidas:", error);

    return res.status(error.status || 500).json({
      ok: false,
      mensaje:
        error.status === 401
          ? "Usuario o contraseña incorrectos."
          : error.message || "Error al iniciar sesión.",
    });
  }
}
