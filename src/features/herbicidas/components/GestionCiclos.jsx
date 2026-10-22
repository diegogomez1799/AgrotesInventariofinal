import { useEffect, useState } from "react";

import "./GestionCiclos.css";

const API = "/api/herbicidas";

async function peticion(ruta, metodo = "GET", datos = null) {
  const token = localStorage.getItem("herbicidas_token");

  if (!token) {
    throw new Error("La sesión ha expirado. Inicia sesión nuevamente.");
  }

  const respuesta = await fetch(`${API}${ruta}`, {
    method: metodo,
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/json",
      ...(datos ? { "Content-Type": "application/json" } : {}),
    },
    ...(datos ? { body: JSON.stringify(datos) } : {}),
  });

  const resultado = await respuesta.json().catch(() => ({}));

  if (!respuesta.ok || resultado.ok === false) {
    throw new Error(
      resultado.mensaje || "No fue posible completar la operación.",
    );
  }

  return resultado.datos;
}

function formatearFecha(valor) {
  if (!valor) {
    return "—";
  }

  const fecha = new Date(valor);

  if (Number.isNaN(fecha.getTime())) {
    return "—";
  }

  return fecha.toLocaleDateString("es-CO", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

function obtenerEstadoVisual(estado) {
  const valor = String(estado || "").toUpperCase();

  if (valor === "EN_CURSO") {
    return {
      clase: "en-curso",
      texto: "En curso",
      icono: "●",
    };
  }

  if (valor === "FINALIZADO") {
    return {
      clase: "finalizado",
      texto: "Finalizado",
      icono: "✓",
    };
  }

  if (valor === "SIN_INICIAR") {
    return {
      clase: "pendiente",
      texto: "Sin iniciar",
      icono: "○",
    };
  }

  return {
    clase: "pendiente",
    texto: "Pendiente",
    icono: "○",
  };
}

function normalizarCiclo(datos) {
  const ciclo = datos?.ciclo || datos || {};

  return {
    estado: ciclo.estado || "PENDIENTE",

    fechaInicioCiclo:
      ciclo.fechaInicioCiclo ??
      ciclo.fechaInicio ??
      ciclo.fechaInicioNuevo ??
      null,

    fechaFinCiclo:
      ciclo.fechaFinCiclo ?? ciclo.fechaFin ?? ciclo.fechaFinNuevo ?? null,

    semanasCiclo:
      ciclo.semanasCiclo ?? ciclo.semanas ?? ciclo.semanasNuevo ?? null,
  };
}

function normalizarHistorial(datos) {
  if (Array.isArray(datos)) {
    return datos;
  }

  return Array.isArray(datos?.historial) ? datos.historial : [];
}

function normalizarConfiguracion(datos) {
  const configuracion = datos?.configuracion || datos || {};

  return {
    id: configuracion.id ?? null,
    semanasPorDefecto:
      configuracion.semanasPorDefecto ?? configuracion.semanas ?? null,
    activo: configuracion.activo ?? true,
  };
}

export default function GestionCiclos({
  lote,
  esSuperadmin = false,
  onActualizado,
}) {
  const [ciclo, setCiclo] = useState(null);
  const [historial, setHistorial] = useState([]);

  const [cargando, setCargando] = useState(true);
  const [cargandoHistorial, setCargandoHistorial] = useState(false);
  const [guardando, setGuardando] = useState(false);

  const [error, setError] = useState("");
  const [exito, setExito] = useState("");

  const [mostrarAdministracion, setMostrarAdministracion] = useState(false);
  const [mostrarReinicio, setMostrarReinicio] = useState(false);
  const [motivoReinicio, setMotivoReinicio] = useState("");
  const [mostrarHistorial, setMostrarHistorial] = useState(false);

  const [formularioConfiguracion, setFormularioConfiguracion] = useState({
    semanasPorDefecto: "",
  });

  const [formulario, setFormulario] = useState({
    semanasCiclo: "",
    fechaInicioCiclo: "",
    motivo: "",
  });

  useEffect(() => {
    let cancelado = false;

    async function cargar() {
      if (!lote?.id) {
        setCargando(false);
        return;
      }

      try {
        const resultado = await peticion(
          `/ciclos/lotes/${encodeURIComponent(lote.id)}`,
        );

        if (cancelado) {
          return;
        }

        const cicloNormalizado = normalizarCiclo(resultado);

        setCiclo(cicloNormalizado);

        setFormulario((actual) => ({
          ...actual,
          semanasCiclo:
            cicloNormalizado.semanasCiclo !== null &&
            cicloNormalizado.semanasCiclo !== undefined
              ? String(cicloNormalizado.semanasCiclo)
              : "",
          fechaInicioCiclo: cicloNormalizado.fechaInicioCiclo
            ? String(cicloNormalizado.fechaInicioCiclo).slice(0, 10)
            : "",
          fechaFinCiclo: cicloNormalizado.fechaFinCiclo
            ? String(cicloNormalizado.fechaFinCiclo).slice(0, 10)
            : "",
        }));
      } catch (errorCarga) {
        if (!cancelado) {
          setError(
            errorCarga.message || "No fue posible consultar el ciclo del lote.",
          );
        }
      } finally {
        if (!cancelado) {
          setCargando(false);
        }
      }
    }

    cargar();

    return () => {
      cancelado = true;
    };
  }, [lote?.id]);

  async function recargarCiclo() {
    if (!lote?.id) {
      return;
    }

    try {
      const resultado = await peticion(
        `/ciclos/lotes/${encodeURIComponent(lote.id)}`,
      );

      const cicloNormalizado = normalizarCiclo(resultado);

      setCiclo(cicloNormalizado);

      setFormulario((actual) => ({
        ...actual,

        semanasCiclo:
          cicloNormalizado.semanasCiclo !== null &&
          cicloNormalizado.semanasCiclo !== undefined
            ? String(cicloNormalizado.semanasCiclo)
            : "",

        fechaInicioCiclo: cicloNormalizado.fechaInicioCiclo
          ? String(cicloNormalizado.fechaInicioCiclo).slice(0, 10)
          : "",

        fechaFinCiclo: cicloNormalizado.fechaFinCiclo
          ? String(cicloNormalizado.fechaFinCiclo).slice(0, 10)
          : "",
      }));
    } catch (errorCarga) {
      setError(
        errorCarga.message ||
          "No fue posible consultar nuevamente el ciclo del lote.",
      );
    }
  }

  async function cargarHistorial() {
    if (!lote?.id) {
      return;
    }

    setCargandoHistorial(true);
    setError("");

    try {
      const resultado = await peticion(
        `/ciclos/lotes/${encodeURIComponent(lote.id)}/historial`,
      );

      setHistorial(normalizarHistorial(resultado));
      setMostrarHistorial(true);
    } catch (errorHistorial) {
      setError(
        errorHistorial.message ||
          "No fue posible consultar el historial del ciclo.",
      );
    } finally {
      setCargandoHistorial(false);
    }
  }

  function abrirAdministracion() {
    setError("");
    setExito("");

    setFormulario({
      semanasCiclo:
        ciclo?.semanasCiclo !== null && ciclo?.semanasCiclo !== undefined
          ? String(ciclo.semanasCiclo)
          : "",

      fechaInicioCiclo: ciclo?.fechaInicioCiclo
        ? String(ciclo.fechaInicioCiclo).slice(0, 10)
        : "",

      motivo: "",
    });

    setMostrarAdministracion(true);
  }

  function abrirReinicio() {
    if (!esSuperadmin || !ciclo?.fechaInicioCiclo || guardando) {
      return;
    }

    setError("");
    setExito("");
    setMotivoReinicio("");
    setMostrarAdministracion(false);
    setMostrarReinicio(true);
  }

  async function ejecutarReinicio(evento) {
    evento.preventDefault();

    if (!esSuperadmin || !lote?.id) {
      return;
    }

    const motivo = motivoReinicio.trim();

    if (!motivo) {
      setError("Debes indicar el motivo del reinicio.");
      return;
    }

    if (motivo.length > 500) {
      setError("El motivo no puede superar los 500 caracteres.");
      return;
    }

    setGuardando(true);
    setError("");
    setExito("");

    try {
      const resultado = await peticion(
        `/ciclos/lotes/${encodeURIComponent(lote.id)}/reiniciar`,
        "POST",
        { motivo },
      );

      const cicloActualizado = normalizarCiclo(resultado);
      setCiclo(cicloActualizado);

      setFormulario((actual) => ({
        ...actual,
        semanasCiclo:
          cicloActualizado.semanasCiclo !== null &&
          cicloActualizado.semanasCiclo !== undefined
            ? String(cicloActualizado.semanasCiclo)
            : "",
        fechaInicioCiclo: cicloActualizado.fechaInicioCiclo
          ? String(cicloActualizado.fechaInicioCiclo).slice(0, 10)
          : "",
        fechaFinCiclo: cicloActualizado.fechaFinCiclo
          ? String(cicloActualizado.fechaFinCiclo).slice(0, 10)
          : "",
      }));

      setMostrarReinicio(false);
      setExito(
        "El ciclo se reinició correctamente. Los movimientos históricos y el stock de herbicida se conservan.",
      );

      if (onActualizado) {
        onActualizado(cicloActualizado);
      }

      await recargarCiclo();
    } catch (errorReinicio) {
      setError(
        errorReinicio.message || "No fue posible reiniciar el ciclo del lote.",
      );
    } finally {
      setGuardando(false);
    }
  }

  function cerrarAdministracion() {
    if (guardando) {
      return;
    }

    setMostrarAdministracion(false);
  }

  async function guardarCiclo(evento) {
    evento.preventDefault();

    if (!esSuperadmin) {
      return;
    }

    const semanas = Number(formulario.semanasCiclo);

    if (!Number.isInteger(semanas) || semanas <= 0) {
      setError("Las semanas del ciclo deben ser un número entero mayor que 0.");
      return;
    }

    if (!formulario.motivo.trim()) {
      setError("Debes indicar el motivo del cambio de ciclo.");
      return;
    }

    if (formulario.motivo.trim().length > 500) {
      setError("El motivo no puede superar los 500 caracteres.");
      return;
    }

    setGuardando(true);
    setError("");
    setExito("");

    try {
      const resultado = await peticion(
        `/ciclos/lotes/${encodeURIComponent(lote.id)}`,
        "PATCH",
        {
          semanas,

          ...(formulario.fechaInicioCiclo
            ? {
                fechaInicioCiclo: formulario.fechaInicioCiclo,
              }
            : {}),

          motivo: formulario.motivo.trim(),
        },
      );

      const cicloActualizado = normalizarCiclo(resultado);

      setCiclo(cicloActualizado);

      setMostrarAdministracion(false);

      setExito("El ciclo del lote fue actualizado correctamente.");

      if (onActualizado) {
        onActualizado(cicloActualizado);
      }

      await recargarCiclo();
    } catch (errorGuardado) {
      setError(
        errorGuardado.message || "No fue posible actualizar el ciclo del lote.",
      );
    } finally {
      setGuardando(false);
    }
  }

  const estadoVisual = obtenerEstadoVisual(ciclo?.estado);

  return (
    <section className="gc-contenedor">
      <header className="gc-header">
        <div className="gc-titulo">
          <div className="gc-icono">◷</div>

          <div>
            <span className="gc-eyebrow">CICLO DEL LOTE</span>

            <h4>Seguimiento del ciclo agrícola</h4>

            <p>
              El ciclo se inicia automáticamente con la primera salida válida de
              herbicida.
            </p>
          </div>
        </div>

        <span className={`gc-estado ${estadoVisual.clase}`}>
          <i>{estadoVisual.icono}</i>
          {estadoVisual.texto}
        </span>
      </header>

      {error && (
        <div className="gc-mensaje gc-error">
          <span>!</span>
          <p>{error}</p>
        </div>
      )}

      {exito && (
        <div className="gc-mensaje gc-exito">
          <span>✓</span>
          <p>{exito}</p>
        </div>
      )}

      {cargando ? (
        <div className="gc-cargando">
          <div className="gc-spinner" />
          <span>Consultando ciclo del lote...</span>
        </div>
      ) : (
        <>
          <div className="gc-datos">
            <article className="gc-dato">
              <span>Inicio</span>
              <strong>{formatearFecha(ciclo?.fechaInicioCiclo)}</strong>
            </article>

            <article className="gc-dato">
              <span>Finalización</span>
              <strong>{formatearFecha(ciclo?.fechaFinCiclo)}</strong>
            </article>

            <article className="gc-dato">
              <span>Duración</span>

              <strong>
                {ciclo?.semanasCiclo
                  ? `${ciclo.semanasCiclo} semanas`
                  : "Pendiente"}
              </strong>
            </article>
          </div>

          {!ciclo?.fechaInicioCiclo && (
            <div className="gc-pendiente">
              <div className="gc-pendiente-icono">○</div>

              <div>
                <strong>Ciclo pendiente de inicio</strong>

                <span>
                  El ciclo comenzará automáticamente cuando se registre la
                  primera salida válida de herbicida para este lote.
                </span>
              </div>
            </div>
          )}

          {ciclo?.fechaInicioCiclo && (
            <div className="gc-vigencia">
              <div className="gc-vigencia-linea" />

              <div className="gc-acciones">
                <button
                  type="button"
                  className="gc-boton historial"
                  onClick={cargarHistorial}
                  disabled={cargandoHistorial || guardando}
                >
                  <span>↔</span>
                  {cargandoHistorial ? "Cargando..." : "Historial de ciclos"}
                </button>

                {esSuperadmin && (
                  <>
                    <button
                      type="button"
                      className="gc-boton administrar"
                      onClick={abrirAdministracion}
                      disabled={guardando}
                    >
                      <span>⚙</span>
                      Administrar ciclo
                    </button>

                    <button
                      type="button"
                      className="gc-boton administrar"
                      onClick={abrirReinicio}
                      disabled={guardando}
                    >
                      <span>↻</span>
                      Reiniciar ciclo
                    </button>
                  </>
                )}
              </div>
            </div>
          )}

          {mostrarAdministracion && (
            <div
              className="gc-modal-fondo"
              role="presentation"
              onMouseDown={(evento) => {
                if (evento.target === evento.currentTarget) {
                  cerrarAdministracion();
                }
              }}
            >
              <form className="gc-modal" onSubmit={guardarCiclo}>
                <header className="gc-modal-header">
                  <div>
                    <span>ADMINISTRACIÓN DEL CICLO</span>

                    <h4>Lote {lote?.nombre}</h4>

                    <p>
                      Modifica la duración del ciclo y deja registrada la razón
                      del cambio.
                    </p>
                  </div>

                  <button
                    type="button"
                    className="gc-modal-cerrar"
                    onClick={cerrarAdministracion}
                    disabled={guardando}
                  >
                    ×
                  </button>
                </header>

                <div className="gc-modal-aviso">
                  <span>i</span>

                  <p>
                    Esta modificación queda registrada en el historial con el
                    usuario SUPERADMIN que la realizó.
                  </p>
                </div>

                <div className="gc-form-grid">
                  <label className="gc-campo">
                    <span>Semanas del ciclo *</span>

                    <div className="gc-input-sufijo">
                      <input
                        type="number"
                        min="1"
                        step="1"
                        value={formulario.semanasCiclo}
                        onChange={(evento) =>
                          setFormulario((actual) => ({
                            ...actual,
                            semanasCiclo: evento.target.value,
                          }))
                        }
                        required
                      />

                      <small>semanas</small>
                    </div>
                  </label>

                  <label className="gc-campo">
                    <span>Fecha de inicio</span>

                    <input
                      type="date"
                      value={formulario.fechaInicioCiclo}
                      onChange={(evento) =>
                        setFormulario((actual) => ({
                          ...actual,
                          fechaInicioCiclo: evento.target.value,
                        }))
                      }
                    />
                  </label>
                </div>

                <label className="gc-campo">
                  <span>Motivo del cambio *</span>

                  <textarea
                    value={formulario.motivo}
                    onChange={(evento) =>
                      setFormulario((actual) => ({
                        ...actual,
                        motivo: evento.target.value,
                      }))
                    }
                    maxLength={500}
                    rows={4}
                    placeholder="Ej. Se modifica el ciclo debido a retraso de aplicación por temporada de lluvias."
                    required
                  />

                  <small>{formulario.motivo.length}/500</small>
                </label>

                <footer className="gc-modal-footer">
                  <button
                    type="button"
                    className="gc-boton-cancelar"
                    onClick={cerrarAdministracion}
                    disabled={guardando}
                  >
                    Cancelar
                  </button>

                  <button
                    type="submit"
                    className="gc-boton-confirmar"
                    disabled={guardando}
                  >
                    {guardando ? "Guardando..." : "Guardar cambios"}
                  </button>
                </footer>
              </form>
            </div>
          )}

          {mostrarReinicio && (
            <div
              className="gc-modal-fondo"
              role="presentation"
              onMouseDown={(evento) => {
                if (evento.target === evento.currentTarget && !guardando) {
                  setMostrarReinicio(false);
                }
              }}
            >
              <form className="gc-modal" onSubmit={ejecutarReinicio}>
                <header className="gc-modal-header">
                  <div>
                    <span>REINICIO MANUAL</span>
                    <h4>Reiniciar ciclo del lote {lote?.nombre}</h4>
                    <p>
                      Esta acción inicia un nuevo período de seguimiento de
                      superficie para este lote.
                    </p>
                  </div>
                  <button
                    type="button"
                    className="gc-modal-cerrar"
                    onClick={() => setMostrarReinicio(false)}
                    disabled={guardando}
                  >
                    ×
                  </button>
                </header>

                <div className="gc-modal-aviso">
                  <span>!</span>
                  <p>
                    Se reiniciará el conteo de superficie del ciclo actual. Los
                    movimientos anteriores permanecerán en el historial y el
                    stock de herbicidas no cambiará. La acción quedará
                    registrada con el motivo y el usuario SUPERADMIN.
                  </p>
                </div>

                <label className="gc-campo">
                  <span>Motivo del reinicio *</span>
                  <textarea
                    value={motivoReinicio}
                    onChange={(evento) =>
                      setMotivoReinicio(evento.target.value)
                    }
                    maxLength={500}
                    rows={4}
                    placeholder="Explica por qué se reinicia el ciclo de este lote."
                    required
                  />
                  <small>{motivoReinicio.length}/500</small>
                </label>

                <footer className="gc-modal-footer">
                  <button
                    type="button"
                    className="gc-boton-cancelar"
                    onClick={() => setMostrarReinicio(false)}
                    disabled={guardando}
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    className="gc-boton-confirmar"
                    disabled={guardando || !motivoReinicio.trim()}
                  >
                    {guardando ? "Reiniciando..." : "Confirmar reinicio"}
                  </button>
                </footer>
              </form>
            </div>
          )}

          {mostrarHistorial && (
            <div
              className="gc-modal-fondo"
              role="presentation"
              onMouseDown={(evento) => {
                if (evento.target === evento.currentTarget) {
                  setMostrarHistorial(false);
                }
              }}
            >
              <section className="gc-modal gc-modal-historial">
                <header className="gc-modal-header">
                  <div>
                    <span>TRAZABILIDAD</span>

                    <h4>Historial de ciclos</h4>

                    <p>
                      Cambios realizados sobre el ciclo del lote {lote?.nombre}.
                    </p>
                  </div>

                  <button
                    type="button"
                    className="gc-modal-cerrar"
                    onClick={() => setMostrarHistorial(false)}
                  >
                    ×
                  </button>
                </header>

                {historial.length === 0 ? (
                  <div className="gc-historial-vacio">
                    <div>◷</div>

                    <strong>No hay cambios registrados</strong>

                    <span>
                      El historial aparecerá cuando exista una modificación
                      administrativa del ciclo.
                    </span>
                  </div>
                ) : (
                  <div className="gc-historial-lista">
                    {historial.map((item, index) => (
                      <article
                        className="gc-historial-item"
                        key={String(item.id ?? index)}
                      >
                        <div className="gc-historial-punto" />

                        <div className="gc-historial-contenido">
                          <div className="gc-historial-fecha">
                            {formatearFecha(
                              item.fechaCreacion ||
                                item.createdAt ||
                                item.fechaCambio,
                            )}
                          </div>

                          <div className="gc-historial-ciclos">
                            <div>
                              <span>Anterior</span>

                              <strong>
                                {item.semanasAnterior
                                  ? `${item.semanasAnterior} semanas`
                                  : "Sin ciclo"}
                              </strong>

                              <small>
                                {formatearFecha(item.fechaInicioAnterior)} →{" "}
                                {formatearFecha(item.fechaFinAnterior)}
                              </small>
                            </div>

                            <span className="gc-flecha">→</span>

                            <div>
                              <span>Nuevo</span>

                              <strong>
                                {item.semanasNuevo
                                  ? `${item.semanasNuevo} semanas`
                                  : "—"}
                              </strong>

                              <small>
                                {formatearFecha(item.fechaInicioNuevo)} →{" "}
                                {formatearFecha(item.fechaFinNuevo)}
                              </small>
                            </div>
                          </div>

                          <div className="gc-historial-motivo">
                            <span>Motivo</span>

                            <p>{item.motivo || "Sin motivo registrado."}</p>
                          </div>

                          {item.realizadoPor && (
                            <div className="gc-historial-usuario">
                              <span>Modificado por</span>

                              <strong>
                                {item.realizadoPor.nombre ||
                                  item.realizadoPor.usuario ||
                                  "SUPERADMIN"}
                              </strong>
                            </div>
                          )}
                        </div>
                      </article>
                    ))}
                  </div>
                )}

                <footer className="gc-modal-footer">
                  <button
                    type="button"
                    className="gc-boton-cancelar"
                    onClick={() => setMostrarHistorial(false)}
                  >
                    Cerrar historial
                  </button>
                </footer>
              </section>
            </div>
          )}
        </>
      )}
    </section>
  );
}
