import { useCallback, useEffect, useState } from "react";
import "./ObservacionesHerbicidas.css";

const API = "/api/herbicidas";

function extraerLista(resultado) {
  if (Array.isArray(resultado?.datos)) return resultado.datos;
  if (Array.isArray(resultado?.datos?.observaciones)) {
    return resultado.datos.observaciones;
  }
  if (Array.isArray(resultado?.datos?.fincas)) {
    return resultado.datos.fincas;
  }
  if (Array.isArray(resultado?.datos?.datos)) {
    return resultado.datos.datos;
  }
  return [];
}

async function solicitar(ruta, token, opciones = {}) {
  const respuesta = await fetch(`${API}${ruta}`, {
    ...opciones,
    headers: {
      Accept: "application/json",
      Authorization: `Bearer ${token}`,
      ...(opciones.body ? { "Content-Type": "application/json" } : {}),
      ...opciones.headers,
    },
  });

  const resultado = await respuesta.json().catch(() => ({}));

  if (!respuesta.ok || resultado.ok === false) {
    throw new Error(
      resultado.mensaje || "No fue posible completar la operación.",
    );
  }

  return resultado;
}

function ObservacionesHerbicidas({ usuario, onActualizado }) {
  const [observaciones, setObservaciones] = useState([]);
  const [fincas, setFincas] = useState([]);
  const [fincaId, setFincaId] = useState("");
  const [contenido, setContenido] = useState("");
  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState("");
  const [mensaje, setMensaje] = useState("");

  const rol = usuario?.rol;
  const esSuperadmin = rol === "SUPERADMIN";
  const esAdministrador = rol === "ADMINISTRADOR";
  const esAlmacenista = rol === "ALMACENISTA";

  const cargarObservaciones = useCallback(async () => {
    const token = localStorage.getItem("herbicidas_token");

    if (!token) {
      setError("No se encontró una sesión activa. Inicia sesión nuevamente.");
      setCargando(false);
      return;
    }

    setCargando(true);
    setError("");

    try {
      const resultado = await solicitar("/observaciones?limite=50", token);

      setObservaciones(extraerLista(resultado));
    } catch (err) {
      setError(err.message || "Error al cargar las observaciones.");
    } finally {
      setCargando(false);
    }
  }, []);

  const cargarFincas = useCallback(async () => {
    if (esAlmacenista) return;

    const token = localStorage.getItem("herbicidas_token");
    if (!token) return;

    try {
      const resultado = await solicitar("/fincas", token);
      const lista = extraerLista(resultado);

      setFincas(lista);

      if (lista.length === 1) {
        setFincaId(String(lista[0].id));
      }
    } catch (err) {
      setError(err.message || "Error al cargar las fincas.");
    }
  }, [esAlmacenista]);

  useEffect(() => {
    cargarObservaciones();
    cargarFincas();
  }, [cargarObservaciones, cargarFincas]);

  async function guardarObservacion(event) {
    event.preventDefault();

    setError("");
    setMensaje("");

    if (!contenido.trim()) {
      setError("Escribe el contenido de la observación.");
      return;
    }

    if (!esAlmacenista && !fincaId) {
      setError("Selecciona la finca de la observación.");
      return;
    }

    const token = localStorage.getItem("herbicidas_token");

    if (!token) {
      setError("La sesión expiró. Inicia sesión nuevamente.");
      return;
    }

    const datos = {
      contenido: contenido.trim(),
    };

    if (fincaId) {
      datos.fincaId = fincaId;
    }

    setGuardando(true);

    try {
      await solicitar("/observaciones", token, {
        method: "POST",
        body: JSON.stringify(datos),
      });

      setContenido("");
      setMensaje("Observación guardada correctamente.");

      await cargarObservaciones();
      onActualizado?.();
    } catch (err) {
      setError(err.message || "No fue posible guardar la observación.");
    } finally {
      setGuardando(false);
    }
  }

  return (
    <section className="obs-herbicidas">
      <form className="obs-herbicidas-form" onSubmit={guardarObservacion}>
        <div className="obs-herbicidas-seccion-titulo">
          <h3>Nueva observación</h3>
          <p>
            Registra una novedad o deja constancia de una situación relacionada
            con la operación.
          </p>
        </div>

        {!esAlmacenista && (
          <div className="obs-herbicidas-campo">
            <label htmlFor="obs-finca">Finca</label>

            <select
              id="obs-finca"
              value={fincaId}
              onChange={(event) => setFincaId(event.target.value)}
              required
            >
              <option value="">Selecciona una finca</option>

              {fincas.map((finca) => (
                <option key={String(finca.id)} value={String(finca.id)}>
                  {finca.nombre}
                </option>
              ))}
            </select>

            {esAdministrador && (
              <small>Solo puedes seleccionar tus fincas asignadas.</small>
            )}

            {esSuperadmin && (
              <small>
                Selecciona la finca correspondiente a la observación.
              </small>
            )}
          </div>
        )}

        <div className="obs-herbicidas-campo">
          <label htmlFor="obs-contenido">Detalle</label>

          <textarea
            id="obs-contenido"
            value={contenido}
            onChange={(event) => setContenido(event.target.value)}
            placeholder="Describe la novedad, situación o seguimiento..."
            maxLength={10000}
            rows={5}
            required
          />

          <small className="obs-herbicidas-caracteres">
            {contenido.length.toLocaleString("es-CO")}/10.000 caracteres
          </small>
        </div>

        {error && (
          <div className="obs-herbicidas-mensaje error" role="alert">
            {error}
          </div>
        )}

        {mensaje && (
          <div className="obs-herbicidas-mensaje exito" role="status">
            {mensaje}
          </div>
        )}

        <div className="obs-herbicidas-acciones">
          <button
            type="submit"
            className="obs-herbicidas-guardar"
            disabled={guardando}
          >
            {guardando ? "Guardando..." : "Guardar observación"}
          </button>
        </div>
      </form>

      <section className="obs-herbicidas-lista">
        <div className="obs-herbicidas-lista-header">
          <div>
            <h3>Últimas observaciones</h3>
            <p>Consulta los registros recientes de las fincas autorizadas.</p>
          </div>

          <span className="obs-herbicidas-contador">
            {observaciones.length}
          </span>
        </div>

        {cargando ? (
          <div className="obs-herbicidas-vacio">
            <span className="obs-herbicidas-spinner" />
            <span>Cargando observaciones...</span>
          </div>
        ) : observaciones.length === 0 ? (
          <div className="obs-herbicidas-vacio">
            <strong>No hay observaciones registradas.</strong>
            <p>Cuando registres la primera, aparecerá aquí.</p>
          </div>
        ) : (
          <div className="obs-herbicidas-registros">
            {observaciones.map((item) => (
              <article
                className="obs-herbicidas-registro"
                key={String(item.id)}
              >
                <div className="obs-herbicidas-registro-top">
                  <div className="obs-herbicidas-registro-finca">
                    <span className="obs-herbicidas-punto" />
                    <strong>{item.finca?.nombre || "Finca"}</strong>
                  </div>

                  <time dateTime={item.fechaCreacion || undefined}>
                    {item.fechaCreacion
                      ? new Date(item.fechaCreacion).toLocaleString("es-CO", {
                          dateStyle: "medium",
                          timeStyle: "short",
                        })
                      : "Fecha no disponible"}
                  </time>
                </div>

                <p className="obs-herbicidas-contenido">{item.contenido}</p>

                <div className="obs-herbicidas-autor">
                  <span>Registrada por</span>{" "}
                  <strong>
                    {item.usuario?.nombre || item.usuario?.usuario || "Usuario"}
                  </strong>
                  {item.movimientoId && (
                    <span> · Movimiento #{String(item.movimientoId)}</span>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </section>
  );
}

export default ObservacionesHerbicidas;
