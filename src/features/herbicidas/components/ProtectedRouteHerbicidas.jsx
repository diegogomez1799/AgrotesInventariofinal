import { Navigate, useLocation } from "react-router-dom";

const TOKEN_KEY = "herbicidas_token";
const USUARIO_KEY = "herbicidas_usuario";

function sesionHerbicidasValida() {
  const token = localStorage.getItem(TOKEN_KEY);
  const usuarioGuardado = localStorage.getItem(USUARIO_KEY);

  if (!token || !usuarioGuardado) {
    return false;
  }

  try {
    const usuario = JSON.parse(usuarioGuardado);

    if (!usuario?.id || !usuario?.rol) {
      return false;
    }

    // Comprueba la fecha de expiración del JWT.
    const partes = token.split(".");

    if (partes.length !== 3) {
      return false;
    }

    const payloadBase64 = partes[1].replace(/-/g, "+").replace(/_/g, "/");

    const payload = JSON.parse(
      atob(payloadBase64.padEnd(Math.ceil(payloadBase64.length / 4) * 4, "=")),
    );

    if (!payload.exp || payload.exp * 1000 <= Date.now()) {
      return false;
    }

    if (payload.modulo !== "HERBICIDAS") {
      return false;
    }

    if (String(payload.sub) !== String(usuario.id)) {
      return false;
    }

    return true;
  } catch {
    return false;
  }
}

function ProtectedRouteHerbicidas({ children }) {
  const location = useLocation();

  if (!sesionHerbicidasValida()) {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USUARIO_KEY);

    return (
      <Navigate
        to="/herbicidas/login"
        replace
        state={{ from: location.pathname }}
      />
    );
  }

  return children;
}

export default ProtectedRouteHerbicidas;
