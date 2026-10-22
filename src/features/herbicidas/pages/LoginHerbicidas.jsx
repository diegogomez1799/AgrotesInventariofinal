import { useState } from "react";
import { useNavigate } from "react-router-dom";
import "./LoginHerbicidas.css";

function LoginHerbicidas() {
  const navigate = useNavigate();

  const [usuario, setUsuario] = useState("");
  const [password, setPassword] = useState("");
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setCargando(true);

    try {
      const respuesta = await fetch("/api/herbicidas/auth/login", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          usuario: usuario.trim(),
          password,
        }),
      });

      const resultado = await respuesta.json();

      if (!respuesta.ok || !resultado.ok || !resultado.token) {
        throw new Error(resultado.mensaje || "No fue posible iniciar sesión.");
      }

      localStorage.setItem("herbicidas_token", resultado.token);
      localStorage.setItem(
        "herbicidas_usuario",
        JSON.stringify(resultado.usuario),
      );

      navigate("/herbicidas", { replace: true });
    } catch (error) {
      setError(error.message || "No fue posible conectar con el servidor.");
    } finally {
      setCargando(false);
    }
  }

  return (
    <main className="login-herbicidas">
      <section className="login-herbicidas-card">
        <div className="login-herbicidas-icono" aria-hidden="true">
          🧪
        </div>

        <p className="login-herbicidas-etiqueta">AGROTES · CONTROL AGRÍCOLA</p>

        <h1>Herbicidas</h1>

        <p className="login-herbicidas-descripcion">
          Ingresa con tu usuario para acceder al módulo.
        </p>

        <form onSubmit={handleSubmit}>
          <label htmlFor="usuario-herbicidas">Usuario</label>

          <input
            id="usuario-herbicidas"
            type="text"
            autoComplete="username"
            placeholder="Escribe tu usuario"
            value={usuario}
            onChange={(event) => setUsuario(event.target.value)}
            required
            disabled={cargando}
          />

          <label htmlFor="password-herbicidas">Contraseña</label>

          <input
            id="password-herbicidas"
            type="password"
            autoComplete="current-password"
            placeholder="Escribe tu contraseña"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            required
            disabled={cargando}
          />

          {error && (
            <div className="login-herbicidas-error" role="alert">
              {error}
            </div>
          )}

          <button type="submit" disabled={cargando}>
            {cargando ? "Ingresando..." : "Iniciar sesión"}
          </button>
        </form>

        <p className="login-herbicidas-pie">
          Acceso exclusivo para usuarios autorizados.
        </p>
      </section>
    </main>
  );
}

export default LoginHerbicidas;
