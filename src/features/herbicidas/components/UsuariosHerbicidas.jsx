import { useCallback, useEffect, useState } from "react";
import "./UsuariosHerbicidas.css";

const API = "/api/herbicidas/usuarios";
const API_FINCAS = "/api/herbicidas/fincas";

const FORM_INICIAL = {
  nombre: "",
  usuario: "",
  password: "",
  rol: "ALMACENISTA",
  fincaId: "",
  fincaIds: [],
};

async function solicitud(url, { token, method = "GET", body } = {}) {
  const response = await fetch(url, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/json",
      ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });

  const resultado = await response.json().catch(() => ({}));

  if (!response.ok || resultado.ok === false) {
    throw new Error(
      resultado.mensaje ||
        `Error HTTP ${response.status} al consultar el servidor.`,
    );
  }

  return resultado;
}

function extraerLista(resultado, propiedad) {
  if (Array.isArray(resultado?.datos)) return resultado.datos;
  if (Array.isArray(resultado?.datos?.[propiedad])) {
    return resultado.datos[propiedad];
  }
  if (Array.isArray(resultado?.datos?.datos)) {
    return resultado.datos.datos;
  }
  return [];
}

function etiquetaRol(rol) {
  if (rol === "SUPERADMIN") return "Superadministrador";
  if (rol === "ADMINISTRADOR") return "Administrador";
  return "Almacenista";
}

function obtenerFincasUsuario(usuario) {
  if (
    Array.isArray(usuario?.fincasAsignadas) &&
    usuario.fincasAsignadas.length > 0
  ) {
    return usuario.fincasAsignadas;
  }

  if (usuario?.finca?.id) return [usuario.finca];

  if (usuario?.fincaNombre) {
    return [{ nombre: usuario.fincaNombre }];
  }

  return [];
}

export default function UsuariosHerbicidas() {
  const [usuarios, setUsuarios] = useState([]);
  const [fincas, setFincas] = useState([]);

  const [cargando, setCargando] = useState(true);
  const [cargandoFincas, setCargandoFincas] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [procesandoId, setProcesandoId] = useState(null);
  const [guardandoFincas, setGuardandoFincas] = useState(false);

  const [error, setError] = useState("");
  const [mensaje, setMensaje] = useState("");

  const [form, setForm] = useState(FORM_INICIAL);
  const [claves, setClaves] = useState({});

  const [usuarioEditando, setUsuarioEditando] = useState(null);
  const [fincasEdicion, setFincasEdicion] = useState([]);

  const token = localStorage.getItem("herbicidas_token");

  const cargar = useCallback(async () => {
    setCargando(true);
    setError("");

    try {
      if (!token) {
        throw new Error(
          "No se encontró la sesión de Herbicidas. Inicia sesión nuevamente.",
        );
      }

      const resultado = await solicitud(API, { token });
      setUsuarios(extraerLista(resultado, "usuarios"));
    } catch (e) {
      setError(e.message || "No fue posible cargar los usuarios.");
    } finally {
      setCargando(false);
    }
  }, [token]);

  const cargarFincas = useCallback(async () => {
    setCargandoFincas(true);

    try {
      if (!token) {
        throw new Error(
          "No se encontró la sesión de Herbicidas. Inicia sesión nuevamente.",
        );
      }

      const resultado = await solicitud(API_FINCAS, { token });
      setFincas(extraerLista(resultado, "fincas"));
    } catch (e) {
      setFincas([]);
      setError(e.message || "No fue posible cargar las fincas.");
    } finally {
      setCargandoFincas(false);
    }
  }, [token]);

  useEffect(() => {
    cargar();
    cargarFincas();
  }, [cargar, cargarFincas]);

  function actualizarCampo(campo, valor) {
    setForm((actual) => ({
      ...actual,
      [campo]: valor,
    }));
  }

  function cambiarRol(rol) {
    setForm((actual) => ({
      ...actual,
      rol,
      fincaId: "",
      fincaIds: [],
    }));
  }

  function alternarFincaNueva(id) {
    const idTexto = String(id);

    setForm((actual) => ({
      ...actual,
      fincaIds: actual.fincaIds.includes(idTexto)
        ? actual.fincaIds.filter((idFinca) => idFinca !== idTexto)
        : [...actual.fincaIds, idTexto],
    }));
  }

  async function crear(event) {
    event.preventDefault();
    setGuardando(true);
    setError("");
    setMensaje("");

    try {
      if (!token) {
        throw new Error("Tu sesión expiró. Inicia sesión nuevamente.");
      }

      if (form.rol === "ALMACENISTA" && !form.fincaId) {
        throw new Error("Selecciona una finca para el almacenista.");
      }

      if (form.rol === "ADMINISTRADOR" && form.fincaIds.length === 0) {
        throw new Error("Selecciona al menos una finca para el administrador.");
      }

      const body = {
        nombre: form.nombre.trim(),
        usuario: form.usuario.trim().toLowerCase(),
        password: form.password,
        rol: form.rol,
      };

      if (form.rol === "ALMACENISTA") {
        body.fincaId = form.fincaId;
      }

      if (form.rol === "ADMINISTRADOR") {
        body.fincaIds = form.fincaIds;
      }

      if (form.rol === "SUPERADMIN") {
        body.fincaId = null;
      }

      await solicitud(API, {
        token,
        method: "POST",
        body,
      });

      setMensaje(`${etiquetaRol(form.rol)} creado correctamente.`);

      setForm({
        ...FORM_INICIAL,
        fincaIds: [],
      });

      await cargar();
    } catch (e) {
      setError(e.message || "No fue posible crear el usuario.");
    } finally {
      setGuardando(false);
    }
  }

  function iniciarEdicionFincas(usuario) {
    const asignadas = obtenerFincasUsuario(usuario)
      .map((finca) => String(finca.id ?? ""))
      .filter(Boolean);

    setUsuarioEditando(usuario);
    setFincasEdicion(asignadas);
    setError("");
    setMensaje("");
  }

  function cancelarEdicionFincas() {
    setUsuarioEditando(null);
    setFincasEdicion([]);
  }

  function alternarFincaEdicion(id) {
    const idTexto = String(id);

    setFincasEdicion((actual) =>
      actual.includes(idTexto)
        ? actual.filter((idFinca) => idFinca !== idTexto)
        : [...actual, idTexto],
    );
  }

  async function guardarAsignacion() {
    if (!usuarioEditando) return;

    setGuardandoFincas(true);
    setError("");
    setMensaje("");

    try {
      if (!token) {
        throw new Error("Tu sesión expiró. Inicia sesión nuevamente.");
      }

      if (fincasEdicion.length === 0) {
        throw new Error("Debes asignar al menos una finca.");
      }

      let body;

      if (usuarioEditando.rol === "ADMINISTRADOR") {
        body = { fincaIds: fincasEdicion };
      } else if (usuarioEditando.rol === "ALMACENISTA") {
        if (fincasEdicion.length !== 1) {
          throw new Error(
            "El almacenista debe tener exactamente una finca asignada.",
          );
        }

        body = { fincaId: fincasEdicion[0] };
      } else {
        throw new Error(
          "No se pueden editar las fincas de un superadministrador.",
        );
      }

      await solicitud(`${API}/${usuarioEditando.id}/finca`, {
        token,
        method: "PATCH",
        body,
      });

      setMensaje(
        `Asignación de fincas actualizada para ${usuarioEditando.usuario}.`,
      );

      cancelarEdicionFincas();
      await cargar();
    } catch (e) {
      setError(e.message || "No fue posible actualizar las fincas.");
    } finally {
      setGuardandoFincas(false);
    }
  }

  async function cambiarEstado(usuario) {
    const accion = usuario.activo ? "desactivar" : "activar";

    if (
      usuario.rol === "SUPERADMIN" &&
      usuario.activo &&
      usuarios.filter((u) => u.rol === "SUPERADMIN" && u.activo).length <= 1
    ) {
      setError("No puedes desactivar al último superadministrador activo.");
      return;
    }

    if (
      !window.confirm(
        `¿Confirmas ${accion} la cuenta ${usuario.usuario} (${etiquetaRol(usuario.rol)})?`,
      )
    ) {
      return;
    }

    setError("");
    setMensaje("");
    setProcesandoId(String(usuario.id));

    try {
      await solicitud(`${API}/${usuario.id}/estado`, {
        token,
        method: "PATCH",
        body: { activo: !usuario.activo },
      });

      setMensaje("Estado de la cuenta actualizado correctamente.");
      await cargar();
    } catch (e) {
      setError(e.message || "No fue posible cambiar el estado.");
    } finally {
      setProcesandoId(null);
    }
  }

  async function restablecer(usuario) {
    const nuevaPassword = claves[String(usuario.id)] || "";

    if (nuevaPassword.length < 8) {
      setError(
        `La nueva contraseña de ${usuario.usuario} debe tener al menos 8 caracteres.`,
      );
      return;
    }

    if (
      !window.confirm(
        `¿Restablecer la contraseña de ${usuario.usuario} (${etiquetaRol(usuario.rol)})?`,
      )
    ) {
      return;
    }

    setError("");
    setMensaje("");
    setProcesandoId(String(usuario.id));

    try {
      await solicitud(`${API}/${usuario.id}/clave`, {
        token,
        method: "PATCH",
        body: { nuevaPassword },
      });

      setMensaje(
        `Contraseña de ${usuario.usuario} restablecida correctamente.`,
      );

      setClaves((actual) => ({
        ...actual,
        [String(usuario.id)]: "",
      }));
    } catch (e) {
      setError(e.message || "No fue posible restablecer la contraseña.");
    } finally {
      setProcesandoId(null);
    }
  }

  const superadminsActivos = usuarios.filter(
    (u) => u.rol === "SUPERADMIN" && u.activo,
  ).length;

  const administradores = usuarios.filter(
    (u) => u.rol === "ADMINISTRADOR",
  ).length;

  const almacenistas = usuarios.filter((u) => u.rol === "ALMACENISTA").length;

  const fincasActivas = fincas.filter((finca) => finca.activo !== false);

  return (
    <div className="herbicidas-panel">
      <div className="herbicidas-panel-header">
        <div>
          <h2>Administración de usuarios</h2>
          <p>
            Crea cuentas, asigna fincas, administra usuarios y restablece
            contraseñas sin borrar el historial de movimientos.
          </p>
        </div>

        <button
          type="button"
          className="herbicidas-text-button"
          onClick={() => {
            cargar();
            cargarFincas();
          }}
          disabled={cargando || guardando || cargandoFincas}
        >
          ↻ Actualizar
        </button>
      </div>

      <div className="herbicidas-admin-resumen">
        <div>
          <span>Superadministradores activos</span>
          <strong>{superadminsActivos}</strong>
        </div>
        <div>
          <span>Administradores registrados</span>
          <strong>{administradores}</strong>
        </div>
        <div>
          <span>Almacenistas registrados</span>
          <strong>{almacenistas}</strong>
        </div>
        <div>
          <span>Total de usuarios</span>
          <strong>{usuarios.length}</strong>
        </div>
      </div>

      {error && (
        <div className="herbicidas-admin-mensaje error" role="alert">
          {error}
        </div>
      )}

      {mensaje && (
        <div className="herbicidas-admin-mensaje exito" role="status">
          {mensaje}
        </div>
      )}

      <form className="herbicidas-admin-form" onSubmit={crear}>
        <h3>Crear cuenta</h3>

        <label>
          Tipo de cuenta
          <select
            required
            value={form.rol}
            onChange={(e) => cambiarRol(e.target.value)}
          >
            <option value="ALMACENISTA">Almacenista</option>
            <option value="ADMINISTRADOR">Administrador</option>
            <option value="SUPERADMIN">Superadministrador</option>
          </select>
        </label>

        {form.rol === "ALMACENISTA" && (
          <label>
            Finca asignada
            <select
              required
              value={form.fincaId}
              disabled={cargandoFincas || fincasActivas.length === 0}
              onChange={(e) => actualizarCampo("fincaId", e.target.value)}
            >
              <option value="">
                {cargandoFincas
                  ? "Cargando fincas..."
                  : fincasActivas.length === 0
                    ? "No hay fincas disponibles"
                    : "Selecciona una finca"}
              </option>

              {fincasActivas.map((finca) => (
                <option key={String(finca.id)} value={String(finca.id)}>
                  {finca.nombre}
                </option>
              ))}
            </select>
          </label>
        )}

        {form.rol === "ADMINISTRADOR" && (
          <fieldset className="herbicidas-fincas-selector">
            <legend>Fincas del administrador</legend>

            {cargandoFincas ? (
              <p>Cargando fincas...</p>
            ) : fincasActivas.length === 0 ? (
              <p>No hay fincas activas disponibles.</p>
            ) : (
              <div className="herbicidas-fincas-lista">
                {fincasActivas.map((finca) => (
                  <label
                    key={String(finca.id)}
                    className="herbicidas-finca-opcion"
                  >
                    <input
                      type="checkbox"
                      checked={form.fincaIds.includes(String(finca.id))}
                      onChange={() => alternarFincaNueva(finca.id)}
                    />
                    <span>{finca.nombre}</span>
                  </label>
                ))}
              </div>
            )}

            <small>Fincas seleccionadas: {form.fincaIds.length}</small>
          </fieldset>
        )}

        <label>
          Nombre completo
          <input
            required
            maxLength={255}
            autoComplete="name"
            value={form.nombre}
            onChange={(e) => actualizarCampo("nombre", e.target.value)}
          />
        </label>

        <label>
          Nombre de usuario
          <input
            required
            minLength={3}
            maxLength={40}
            pattern="[A-Za-z0-9._-]+"
            title="Usa entre 3 y 40 caracteres: letras sin tildes, números, puntos, guiones o guiones bajos."
            autoComplete="username"
            value={form.usuario}
            onChange={(e) =>
              actualizarCampo("usuario", e.target.value.toLowerCase())
            }
          />
        </label>

        <label>
          Contraseña inicial
          <input
            required
            minLength={8}
            maxLength={128}
            type="password"
            autoComplete="new-password"
            value={form.password}
            onChange={(e) => actualizarCampo("password", e.target.value)}
          />
        </label>

        <button
          className="herbicidas-boton-primario"
          type="submit"
          disabled={
            guardando ||
            cargandoFincas ||
            (form.rol === "ALMACENISTA" && !form.fincaId) ||
            (form.rol === "ADMINISTRADOR" && form.fincaIds.length === 0)
          }
        >
          {guardando
            ? "Guardando..."
            : form.rol === "SUPERADMIN"
              ? "+ Crear superadministrador"
              : form.rol === "ADMINISTRADOR"
                ? "+ Crear administrador"
                : "+ Crear almacenista"}
        </button>
      </form>

      {usuarioEditando && (
        <section className="herbicidas-edicion-fincas">
          <div className="herbicidas-edicion-fincas-header">
            <div>
              <h3>Editar fincas asignadas</h3>
              <p>
                Usuario: <strong>{usuarioEditando.usuario}</strong> —{" "}
                {etiquetaRol(usuarioEditando.rol)}
              </p>
            </div>

            <button type="button" onClick={cancelarEdicionFincas}>
              Cancelar
            </button>
          </div>

          {usuarioEditando.rol === "ADMINISTRADOR" ? (
            <div className="herbicidas-fincas-lista">
              {fincasActivas.map((finca) => (
                <label
                  key={String(finca.id)}
                  className="herbicidas-finca-opcion"
                >
                  <input
                    type="checkbox"
                    checked={fincasEdicion.includes(String(finca.id))}
                    onChange={() => alternarFincaEdicion(finca.id)}
                  />
                  <span>{finca.nombre}</span>
                </label>
              ))}
            </div>
          ) : (
            <div className="herbicidas-fincas-lista">
              {fincasActivas.map((finca) => (
                <label
                  key={String(finca.id)}
                  className="herbicidas-finca-opcion"
                >
                  <input
                    type="radio"
                    name="finca-almacenista"
                    checked={fincasEdicion[0] === String(finca.id)}
                    onChange={() => setFincasEdicion([String(finca.id)])}
                  />
                  <span>{finca.nombre}</span>
                </label>
              ))}
            </div>
          )}

          <p>Fincas seleccionadas: {fincasEdicion.length}</p>

          <button
            type="button"
            className="herbicidas-boton-primario"
            onClick={guardarAsignacion}
            disabled={guardandoFincas || fincasEdicion.length === 0}
          >
            {guardandoFincas ? "Guardando..." : "Guardar asignación"}
          </button>
        </section>
      )}

      <div className="herbicidas-admin-tabla-wrap">
        <h3>Usuarios registrados ({usuarios.length})</h3>

        {cargando ? (
          <p>Cargando usuarios...</p>
        ) : usuarios.length === 0 ? (
          <p>No hay usuarios registrados.</p>
        ) : (
          <table className="herbicidas-admin-tabla">
            <thead>
              <tr>
                <th>Nombre</th>
                <th>Usuario</th>
                <th>Rol</th>
                <th>Fincas</th>
                <th>Estado</th>
                <th>Último acceso</th>
                <th>Acciones</th>
              </tr>
            </thead>

            <tbody>
              {usuarios.map((usuario) => {
                const id = String(usuario.id);
                const procesando = procesandoId === id;
                const asignadas = obtenerFincasUsuario(usuario);

                return (
                  <tr key={id}>
                    <td>{usuario.nombre}</td>
                    <td>{usuario.usuario}</td>

                    <td>
                      <span
                        className={`herbicidas-admin-rol ${
                          usuario.rol === "SUPERADMIN"
                            ? "superadmin"
                            : usuario.rol === "ADMINISTRADOR"
                              ? "administrador"
                              : "almacenista"
                        }`}
                      >
                        {etiquetaRol(usuario.rol)}
                      </span>
                    </td>

                    <td>
                      {usuario.rol === "SUPERADMIN" ? (
                        "Acceso global"
                      ) : asignadas.length > 0 ? (
                        <div className="herbicidas-fincas-etiquetas">
                          {asignadas.map((finca, index) => (
                            <span
                              key={
                                finca.id
                                  ? String(finca.id)
                                  : `${finca.nombre}-${index}`
                              }
                            >
                              {finca.nombre || "Finca asignada"}
                            </span>
                          ))}
                        </div>
                      ) : (
                        "Sin finca asignada"
                      )}

                      {usuario.rol !== "SUPERADMIN" && (
                        <button
                          type="button"
                          className="herbicidas-link-button"
                          onClick={() => iniciarEdicionFincas(usuario)}
                        >
                          Asignar fincas
                        </button>
                      )}
                    </td>

                    <td>
                      <span
                        className={`herbicidas-admin-estado ${
                          usuario.activo ? "activo" : "inactivo"
                        }`}
                      >
                        {usuario.activo ? "Activo" : "Inactivo"}
                      </span>
                    </td>

                    <td>
                      {usuario.ultimoAcceso
                        ? new Date(usuario.ultimoAcceso).toLocaleString("es-CO")
                        : "Nunca"}
                    </td>

                    <td>
                      <div className="herbicidas-admin-acciones">
                        <button
                          type="button"
                          onClick={() => cambiarEstado(usuario)}
                          disabled={procesando}
                        >
                          {procesando
                            ? "Procesando..."
                            : usuario.activo
                              ? "Desactivar"
                              : "Activar"}
                        </button>

                        <div className="herbicidas-admin-clave">
                          <input
                            aria-label={`Nueva contraseña para ${usuario.usuario}`}
                            type="password"
                            minLength={8}
                            maxLength={128}
                            placeholder="Nueva contraseña"
                            autoComplete="new-password"
                            value={claves[id] || ""}
                            onChange={(e) =>
                              setClaves((actual) => ({
                                ...actual,
                                [id]: e.target.value,
                              }))
                            }
                          />

                          <button
                            type="button"
                            onClick={() => restablecer(usuario)}
                            disabled={procesando}
                          >
                            Restablecer
                          </button>
                        </div>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
