import { useEffect, useMemo, useState } from "react";

import "./FormularioMovimiento.css";

const API = "/api/herbicidas";

async function peticion(ruta, token, opciones = {}) {
  const respuesta = await fetch(`${API}${ruta}`, {
    ...opciones,
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/json",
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

function extraerLista(resultado) {
  if (Array.isArray(resultado?.datos)) {
    return resultado.datos;
  }

  if (Array.isArray(resultado?.datos?.datos)) {
    return resultado.datos.datos;
  }

  return [];
}

function fechaLocalAhora() {
  const fecha = new Date();

  const anio = fecha.getFullYear();
  const mes = String(fecha.getMonth() + 1).padStart(2, "0");
  const dia = String(fecha.getDate()).padStart(2, "0");
  const horas = String(fecha.getHours()).padStart(2, "0");
  const minutos = String(fecha.getMinutes()).padStart(2, "0");

  return `${anio}-${mes}-${dia}T${horas}:${minutos}`;
}

function formatearNumero(valor) {
  const numero = Number(valor);

  if (!Number.isFinite(numero)) {
    return "—";
  }

  return numero.toLocaleString("es-CO", {
    maximumFractionDigits: 6,
  });
}

function FormularioMovimiento({ onCancel, onSuccess }) {
  const usuarioSesion = JSON.parse(
    localStorage.getItem("herbicidas_usuario") || "{}",
  );

  const esAlmacenista = usuarioSesion.rol === "ALMACENISTA";

  const [tipoMovimiento, setTipoMovimiento] = useState(
    usuarioSesion.rol === "ALMACENISTA" ? "SALIDA" : "ENTRADA",
  );

  const [herbicidaId, setHerbicidaId] = useState("");
  const [fincaId, setFincaId] = useState("");
  const [loteId, setLoteId] = useState("");

  const [cantidad, setCantidad] = useState("");
  const [fechaMovimiento, setFechaMovimiento] = useState(fechaLocalAhora());
  const [herbicidasComplementarios, setHerbicidasComplementarios] = useState(
    [],
  );

  const [observacion, setObservacion] = useState("");

  const [nombreOperativo, setNombreOperativo] = useState("");
  const [hectareasRegistradas, setHectareasRegistradas] = useState("");

  const [herbicidas, setHerbicidas] = useState([]);
  const [fincas, setFincas] = useState([]);
  const [lotes, setLotes] = useState([]);

  const [cargandoCatalogos, setCargandoCatalogos] = useState(true);
  const [cargandoLotes, setCargandoLotes] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [estadoRegistro, setEstadoRegistro] = useState("idle");

  const [error, setError] = useState("");
  const [exito, setExito] = useState("");
  const [advertencias, setAdvertencias] = useState([]);

  // =====================================================
  // SOLICITUD DE AMPLIACIÓN
  // =====================================================

  const [mostrarSolicitudAmpliacion, setMostrarSolicitudAmpliacion] =
    useState(false);

  const [motivoAmpliacion, setMotivoAmpliacion] = useState("");
  const [solicitandoAmpliacion, setSolicitandoAmpliacion] = useState(false);
  const [exitoAmpliacion, setExitoAmpliacion] = useState("");

  const esSalida = tipoMovimiento === "SALIDA";

  const herbicidaSeleccionado = useMemo(
    () => herbicidas.find((item) => String(item.id) === String(herbicidaId)),
    [herbicidas, herbicidaId],
  );

  const loteSeleccionado = useMemo(
    () => lotes.find((item) => String(item.id) === String(loteId)),
    [lotes, loteId],
  );

  // =====================================================
  // DOSIS
  // =====================================================

  const dosisCC = Number(herbicidaSeleccionado?.ccPorHectarea ?? 0);

  const hectareas = Number(hectareasRegistradas);

  const cantidadAplicada = Number(cantidad);

  const cantidadRecomendada =
    esSalida && hectareas > 0 && dosisCC > 0 ? hectareas * dosisCC : 0;

  const diferenciaRecomendacion = cantidadAplicada - cantidadRecomendada;

  const excesoEstimado =
    esSalida && cantidad !== "" && diferenciaRecomendacion > 0.000001
      ? diferenciaRecomendacion
      : 0;

  // =====================================================
  // SUPERFICIE DEL LOTE
  // =====================================================

  const hectareasDisponibles = useMemo(() => {
    if (!loteSeleccionado) {
      return null;
    }

    const valor =
      loteSeleccionado?.resumenSuperficie?.hectareasDisponibles ??
      loteSeleccionado?.hectareasDisponibles;

    const numero = Number(valor);

    return Number.isFinite(numero) ? numero : null;
  }, [loteSeleccionado]);

  const superficieExcedida =
    esSalida &&
    loteSeleccionado &&
    hectareas > 0 &&
    hectareasDisponibles !== null &&
    hectareas > hectareasDisponibles;

  const hectareasExcedentes = superficieExcedida
    ? hectareas - hectareasDisponibles
    : 0;

  // =====================================================
  // CARGAR CATÁLOGOS
  // =====================================================

  useEffect(() => {
    let cancelado = false;

    async function cargarCatalogos() {
      setCargandoCatalogos(true);
      setError("");

      try {
        const token = localStorage.getItem("herbicidas_token");

        if (!token) {
          throw new Error(
            "Tu sesión no está disponible. Inicia sesión nuevamente.",
          );
        }

        const [resultadoHerbicidas, resultadoFincas] = await Promise.all([
          peticion("/catalogo", token),
          peticion("/fincas", token),
        ]);

        if (cancelado) {
          return;
        }

        setHerbicidas(extraerLista(resultadoHerbicidas));
        setFincas(extraerLista(resultadoFincas));
      } catch (errorCarga) {
        if (!cancelado) {
          setError(
            errorCarga.message || "No fue posible cargar los catálogos.",
          );
        }
      } finally {
        if (!cancelado) {
          setCargandoCatalogos(false);
        }
      }
    }

    cargarCatalogos();

    return () => {
      cancelado = true;
    };
  }, []);

  // Asignar automáticamente la única finca disponible para ALMACENISTA.
  // El endpoint /fincas ya entrega únicamente las fincas autorizadas.
  useEffect(() => {
    if (esAlmacenista && !fincaId && fincas.length === 1) {
      setFincaId(String(fincas[0].id));
    }
  }, [esAlmacenista, fincaId, fincas]);

  // =====================================================
  // CARGAR LOTES
  // =====================================================

  useEffect(() => {
    let cancelado = false;

    async function cargarLotes() {
      setLoteId("");
      setLotes([]);

      if (!fincaId || !esSalida) {
        return;
      }

      setCargandoLotes(true);

      try {
        const token = localStorage.getItem("herbicidas_token");

        if (!token) {
          throw new Error("La sesión ha expirado.");
        }

        const resultado = await peticion(
          `/lotes?fincaId=${encodeURIComponent(fincaId)}`,
          token,
        );

        if (!cancelado) {
          setLotes(extraerLista(resultado));
        }
      } catch (errorCarga) {
        if (!cancelado) {
          setError(errorCarga.message || "No fue posible cargar los lotes.");
        }
      } finally {
        if (!cancelado) {
          setCargandoLotes(false);
        }
      }
    }

    cargarLotes();

    return () => {
      cancelado = true;
    };
  }, [fincaId, esSalida]);

  // =====================================================
  // HERBICIDAS COMPLEMENTARIOS
  // =====================================================

  function agregarHerbicidaComplementario() {
    setHerbicidasComplementarios((actuales) => [
      ...actuales,
      {
        herbicidaId: "",
        cantidad: "",
      },
    ]);
  }

  function actualizarHerbicidaComplementario(index, campo, valor) {
    setHerbicidasComplementarios((actuales) =>
      actuales.map((item, i) =>
        i === index
          ? {
              ...item,
              [campo]: valor,
            }
          : item,
      ),
    );
  }

  function eliminarHerbicidaComplementario(index) {
    setHerbicidasComplementarios((actuales) =>
      actuales.filter((_, i) => i !== index),
    );
  }

  // =====================================================
  // CAMBIAR TIPO DE MOVIMIENTO
  // =====================================================

  function cambiarTipo(nuevoTipo) {
    setTipoMovimiento(nuevoTipo);
    setHerbicidasComplementarios([]);

    setError("");
    setExito("");
    setAdvertencias([]);

    setMostrarSolicitudAmpliacion(false);
    setMotivoAmpliacion("");
    setExitoAmpliacion("");

    setLoteId("");
    setLotes([]);

    if (nuevoTipo !== "SALIDA") {
      setNombreOperativo("");
      setHectareasRegistradas("");
    }
  }

  // =====================================================
  // ABRIR SOLICITUD DE AMPLIACIÓN
  // =====================================================

  function abrirSolicitudAmpliacion() {
    setError("");
    setExitoAmpliacion("");
    setMotivoAmpliacion("");
    setMostrarSolicitudAmpliacion(true);
  }

  // =====================================================
  // CERRAR SOLICITUD DE AMPLIACIÓN
  // =====================================================

  function cerrarSolicitudAmpliacion() {
    if (solicitandoAmpliacion) {
      return;
    }

    setMostrarSolicitudAmpliacion(false);
    setMotivoAmpliacion("");
    setExitoAmpliacion("");
  }

  // =====================================================
  // ENVIAR SOLICITUD DE AMPLIACIÓN
  // =====================================================

  async function enviarSolicitudAmpliacion(event) {
    event.preventDefault();

    setError("");
    setExitoAmpliacion("");

    if (!loteSeleccionado) {
      setError("Selecciona un lote antes de solicitar una ampliación.");
      return;
    }

    if (
      !hectareasRegistradas ||
      !Number.isFinite(Number(hectareasRegistradas)) ||
      Number(hectareasRegistradas) <= 0
    ) {
      setError("Indica primero las hectáreas que deseas aplicar.");
      return;
    }

    if (!motivoAmpliacion.trim()) {
      setError("Debes explicar el motivo de la solicitud de ampliación.");
      return;
    }

    if (motivoAmpliacion.trim().length > 2000) {
      setError("El motivo no puede superar 2000 caracteres.");
      return;
    }

    setSolicitandoAmpliacion(true);

    try {
      const token = localStorage.getItem("herbicidas_token");

      if (!token) {
        throw new Error(
          "Tu sesión no está disponible. Inicia sesión nuevamente.",
        );
      }

      await peticion(
        `/lotes/${encodeURIComponent(loteSeleccionado.id)}/ampliaciones`,
        token,
        {
          method: "POST",
          body: JSON.stringify({
            hectareasSolicitadas: hectareasExcedentes,
            motivo: motivoAmpliacion.trim(),
          }),
        },
      );

      setExitoAmpliacion(
        "La solicitud de ampliación fue enviada correctamente. Quedó pendiente de revisión por SUPERADMIN.",
      );

      setMotivoAmpliacion("");

      setTimeout(() => {
        setMostrarSolicitudAmpliacion(false);
        setExitoAmpliacion("");
      }, 2500);
    } catch (errorSolicitud) {
      setError(
        errorSolicitud.message ||
          "No fue posible enviar la solicitud de ampliación.",
      );
    } finally {
      setSolicitandoAmpliacion(false);
    }
  }

  // =====================================================
  // REGISTRAR MOVIMIENTO
  // =====================================================

  async function handleSubmit(event) {
    event.preventDefault();

    setError("");
    setExito("");
    setAdvertencias([]);

    if (!herbicidaId) {
      setError("Selecciona un herbicida.");
      return;
    }

    if (!fincaId) {
      setError(
        esSalida
          ? "Selecciona la finca donde se aplicará el herbicida."
          : "Selecciona la finca donde ingresa el herbicida.",
      );
      return;
    }

    if (
      cantidad === "" ||
      !Number.isFinite(Number(cantidad)) ||
      Number(cantidad) <= 0
    ) {
      setError("La cantidad debe ser un número mayor que cero.");
      return;
    }

    if (!fechaMovimiento) {
      setError("Selecciona la fecha del movimiento.");
      return;
    }

    if (esSalida) {
      if (!loteId) {
        setError("Selecciona el lote donde se aplicará el herbicida.");
        return;
      }

      if (!nombreOperativo.trim()) {
        setError("Escribe el nombre del operativo.");
        return;
      }

      if (
        hectareasRegistradas === "" ||
        !Number.isFinite(Number(hectareasRegistradas)) ||
        Number(hectareasRegistradas) <= 0
      ) {
        setError("Las hectáreas deben ser mayores que cero.");
        return;
      }

      // No permitir registrar la salida si no hay superficie suficiente.
      if (superficieExcedida) {
        setError(
          `El lote no tiene suficiente superficie disponible. Disponible: ${formatearNumero(
            hectareasDisponibles,
          )} ha. Solicitado: ${formatearNumero(hectareas)} ha.`,
        );

        setMostrarSolicitudAmpliacion(true);

        return;
      }

      // Validar herbicidas complementarios.
      for (let i = 0; i < herbicidasComplementarios.length; i++) {
        const complementario = herbicidasComplementarios[i];

        if (!complementario.herbicidaId) {
          setError(`Selecciona el herbicida complementario número ${i + 1}.`);
          return;
        }

        // Evitar que el complementario sea igual al herbicida principal
        if (String(complementario.herbicidaId) === String(herbicidaId)) {
          setError(
            `El herbicida complementario número ${i + 1} no puede ser igual al principal.`,
          );
          return;
        }

        // Evitar que se repita un herbicida complementario
        const estaDuplicado = herbicidasComplementarios.some(
          (otro, otroIndex) =>
            otroIndex !== i &&
            String(otro.herbicidaId) === String(complementario.herbicidaId),
        );

        if (estaDuplicado) {
          setError(
            `El herbicida complementario número ${i + 1} está repetido.`,
          );
          return;
        }

        // Validar cantidad
        if (
          complementario.cantidad === "" ||
          !Number.isFinite(Number(complementario.cantidad)) ||
          Number(complementario.cantidad) <= 0
        ) {
          setError(
            `La cantidad del herbicida complementario número ${i + 1} debe ser mayor que cero.`,
          );
          return;
        }
      }
    }

    setEstadoRegistro("guardando");
    setGuardando(true);

    try {
      const token = localStorage.getItem("herbicidas_token");

      if (!token) {
        throw new Error(
          "Tu sesión no está disponible. Inicia sesión nuevamente.",
        );
      }

      let registroCreado;
      let irregularidades = [];

      if (esSalida) {
        const datosAplicacion = {
          fincaId,
          loteId,
          nombreOperativo: nombreOperativo.trim(),
          hectareasRegistradas,
          fechaMovimiento,
          observacion: observacion.trim() || null,

          herbicidaPrincipal: {
            herbicidaId,
            cantidad,
          },

          herbicidasComplementarios: herbicidasComplementarios.map((item) => ({
            herbicidaId: item.herbicidaId,
            cantidad: item.cantidad,
          })),
        };

        const resultado = await peticion("/aplicaciones", token, {
          method: "POST",
          body: JSON.stringify(datosAplicacion),
        });

        registroCreado = resultado.datos ?? resultado;

        irregularidades = (registroCreado.movimientos ?? []).flatMap(
          (movimiento) => movimiento.irregularidades ?? [],
        );

      } else {
        const datosMovimiento = {
          tipoMovimiento,
          herbicidaId,
          fincaId,
          cantidad,
          fechaMovimiento,
          observacion: observacion.trim() || null,
        };

        const resultado = await peticion("/movimientos", token, {
          method: "POST",
          body: JSON.stringify(datosMovimiento),
        });

        registroCreado = resultado.datos ?? resultado;

        irregularidades =
          registroCreado.irregularidades ?? resultado.irregularidades ?? [];

      }

      setAdvertencias(Array.isArray(irregularidades) ? irregularidades : []);

      setCantidad("");
      setObservacion("");
      setFechaMovimiento(fechaLocalAhora());

      if (esSalida) {
        setLoteId("");
        setNombreOperativo("");
        setHectareasRegistradas("");
        setHerbicidasComplementarios([]);
      }

      if (onSuccess) {
        await onSuccess(registroCreado);
      }

      setError("");
      setExito("El movimiento se registró correctamente y los datos fueron actualizados.");
      setEstadoRegistro("exito");

      // Mantener visible la confirmación para que el usuario alcance a verla.
      await new Promise((resolve) => setTimeout(resolve, 1200));
      setEstadoRegistro("idle");
    } catch (errorGuardado) {
      setEstadoRegistro("idle");
      setError(
        errorGuardado.message || "No fue posible registrar el movimiento.",
      );
    } finally {
      setGuardando(false);
    }
  }

  // =====================================================
  // RENDER
  // =====================================================

  return (
    <section className="form-movimiento">
      <header className="form-movimiento-header">
        <div>
          <span className="form-movimiento-eyebrow">INVENTARIO</span>

          <h2>Registrar movimiento</h2>

          <p>Registra el ingreso o la aplicación de un herbicida.</p>
        </div>

        <button
          type="button"
          className="form-movimiento-cerrar"
          onClick={onCancel}
          disabled={guardando || solicitandoAmpliacion}
        >
          Volver al historial
        </button>
      </header>

      {/* =================================================
          TIPOS DE MOVIMIENTO
          ================================================= */}

      <div
        className="form-movimiento-tipos"
        role="group"
        aria-label="Tipo de movimiento"
      >
        {!esAlmacenista && (
          <button
            type="button"
            className={
              tipoMovimiento === "ENTRADA" ? "seleccionado entrada" : ""
            }
            onClick={() => cambiarTipo("ENTRADA")}
            disabled={guardando}
          >
            <span>↓</span>
            Entrada
            <small>Ingreso al inventario</small>
          </button>
        )}

        <button
          type="button"
          className={tipoMovimiento === "SALIDA" ? "seleccionado salida" : ""}
          onClick={() => cambiarTipo("SALIDA")}
          disabled={guardando}
        >
          <span>↑</span>
          Salida
          <small>Aplicación en campo</small>
        </button>
      </div>

      {/* =================================================
          ERROR
          ================================================= */}

      {error && (
        <div className="form-movimiento-error" role="alert">
          <strong>No se pudo completar la operación</strong>
          <span>{error}</span>
        </div>
      )}

      {/* =================================================
          ÉXITO
          ================================================= */}

      {exito && (
        <div className="form-movimiento-exito" role="status">
          <strong>{exito}</strong>

          {advertencias.length > 0 && (
            <div className="form-movimiento-advertencia">
              <strong>Se detectaron irregularidades:</strong>

              <ul>
                {advertencias.map((item, index) => (
                  <li key={item.id ?? index}>
                    {item.descripcion ||
                      item.mensaje ||
                      item.tipo ||
                      "Revisa la irregularidad registrada."}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      {/* =================================================
    FORMULARIO
    ================================================= */}
      {cargandoCatalogos ? (
        <div className="form-movimiento-cargando">
          Cargando herbicidas y fincas...
        </div>
      ) : (
        <form className="form-movimiento-grid" onSubmit={handleSubmit}>
          {/* HERBICIDA */}
          <div className="form-movimiento-campo campo-completo">
            <label htmlFor="mov-herbicida">Herbicida *</label>
            <select
              id="mov-herbicida"
              value={herbicidaId}
              onChange={(event) => setHerbicidaId(event.target.value)}
              required
              disabled={guardando}
            >
              <option value="">Selecciona un herbicida</option>
              {herbicidas.map((item) => (
                <option key={String(item.id)} value={String(item.id)}>
                  {item.nombre}
                  {item.codigo ? ` · ${item.codigo}` : ""}
                </option>
              ))}
            </select>
            {herbicidas.length === 0 && (
              <small>No hay herbicidas disponibles en el catálogo.</small>
            )}
          </div>
          {/* HERBICIDAS COMPLEMENTARIOS */}
          {esSalida && (
            <div className="form-movimiento-campo campo-completo">
              <div className="form-complementarios-header">
                <div>
                  <label>Herbicidas complementarios</label>
                  <small>
                    Agrega otros productos que se utilizarán en esta misma
                    aplicación.
                  </small>
                </div>

                <button
                  type="button"
                  onClick={agregarHerbicidaComplementario}
                  disabled={guardando}
                >
                  + Agregar herbicida
                </button>
              </div>

              {herbicidasComplementarios.map((item, index) => (
                <div className="form-complementario-item" key={index}>
                  <div className="form-movimiento-campo">
                    <label>Herbicida complementario *</label>

                    <select
                      value={item.herbicidaId}
                      onChange={(event) =>
                        actualizarHerbicidaComplementario(
                          index,
                          "herbicidaId",
                          event.target.value,
                        )
                      }
                      disabled={guardando}
                    >
                      <option value="">Selecciona un herbicida</option>

                      {herbicidas
                        .filter(
                          (herbicida) =>
                            String(herbicida.id) !== String(herbicidaId) &&
                            !herbicidasComplementarios.some(
                              (otro, otroIndex) =>
                                otroIndex !== index &&
                                String(otro.herbicidaId) ===
                                  String(herbicida.id),
                            ),
                        )
                        .map((herbicida) => (
                          <option
                            key={String(herbicida.id)}
                            value={String(herbicida.id)}
                          >
                            {herbicida.nombre}
                            {herbicida.codigo ? ` · ${herbicida.codigo}` : ""}
                          </option>
                        ))}
                    </select>
                  </div>

                  <div className="form-movimiento-campo">
                    <label>Cantidad a aplicar (CC) *</label>

                    <input
                      type="number"
                      min="0.000001"
                      step="any"
                      value={item.cantidad}
                      onChange={(event) =>
                        actualizarHerbicidaComplementario(
                          index,
                          "cantidad",
                          event.target.value,
                        )
                      }
                      placeholder="Ej. 1500"
                      disabled={guardando}
                    />
                  </div>

                  <button
                    type="button"
                    onClick={() => eliminarHerbicidaComplementario(index)}
                    disabled={guardando}
                  >
                    Eliminar
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* FINCA */}
          <div className="form-movimiento-campo">
            <label htmlFor="mov-finca">
              {esSalida ? "Finca de aplicación *" : "Finca de ingreso *"}
            </label>
            {esAlmacenista ? (
              <input
                id="mov-finca"
                type="text"
                value={
                  fincas.find(
                    (item) => String(item.id) === String(fincaId),
                  )?.nombre || "Cargando finca asignada..."
                }
                readOnly
                disabled
              />
            ) : (
              <select
                id="mov-finca"
                value={fincaId}
                onChange={(event) => setFincaId(event.target.value)}
                required
                disabled={guardando}
              >
                <option value="">Selecciona una finca</option>
                {fincas.map((item) => (
                  <option key={String(item.id)} value={String(item.id)}>
                    {item.nombre}
                  </option>
                ))}
              </select>
            )}
            {fincas.length === 0 && !cargandoCatalogos && (
              <small>No hay fincas disponibles en el catálogo.</small>
            )}
          </div>

          {/* SALIDA: LOTE, HECTÁREAS Y DOSIS */}
          {esSalida && (
            <>
              {/* LOTE */}
              <div className="form-movimiento-campo">
                <label htmlFor="mov-lote">Lote *</label>
                <select
                  id="mov-lote"
                  value={loteId}
                  onChange={(event) => setLoteId(event.target.value)}
                  required
                  disabled={guardando || !fincaId || cargandoLotes}
                >
                  <option value="">
                    {!fincaId
                      ? "Primero selecciona una finca"
                      : cargandoLotes
                        ? "Cargando lotes..."
                        : "Selecciona un lote"}
                  </option>
                  {lotes.map((item) => (
                    <option key={String(item.id)} value={String(item.id)}>
                      {item.nombre}
                    </option>
                  ))}
                </select>

                {loteSeleccionado?.areaNeta != null && (
                  <small>
                    Área neta: {formatearNumero(loteSeleccionado.areaNeta)} ha.
                  </small>
                )}

                {loteSeleccionado && hectareasDisponibles !== null && (
                  <div className="form-movimiento-superficie-disponible">
                    <span>Superficie disponible</span>
                    <strong>{formatearNumero(hectareasDisponibles)} ha</strong>
                  </div>
                )}
              </div>

              {/* HECTÁREAS */}
              <div className="form-movimiento-campo">
                <label htmlFor="mov-hectareas">
                  Hectáreas que se van a aplicar *
                </label>
                <input
                  id="mov-hectareas"
                  type="number"
                  min="0.0001"
                  step="any"
                  value={hectareasRegistradas}
                  onChange={(event) =>
                    setHectareasRegistradas(event.target.value)
                  }
                  placeholder="Ej. 2.5"
                  required
                  disabled={guardando}
                />

                {superficieExcedida && (
                  <div className="form-movimiento-superficie-alerta">
                    <strong>Superficie insuficiente</strong>
                    <p>
                      El lote tiene{" "}
                      <strong>
                        {formatearNumero(hectareasDisponibles)} ha
                      </strong>{" "}
                      disponibles, pero estás intentando aplicar{" "}
                      <strong>{formatearNumero(hectareas)} ha</strong>.
                    </p>
                    <p>
                      Necesitas una ampliación de al menos{" "}
                      <strong>{formatearNumero(hectareasExcedentes)} ha</strong>
                      .
                    </p>
                    {hectareasDisponibles <= 0 ? (
                      <button
                        type="button"
                        className="form-movimiento-solicitar-ampliacion"
                        onClick={abrirSolicitudAmpliacion}
                        disabled={guardando || solicitandoAmpliacion}
                      >
                        Solicitar ampliación
                      </button>
                    ) : (
                      <p>
                        La solicitud se habilita cuando el lote haya agotado el
                        100% de su superficie. Aún quedan{" "}
                        {formatearNumero(hectareasDisponibles)} ha disponibles.
                      </p>
                    )}
                  </div>
                )}
              </div>

              {/* DOSIS Y CANTIDAD RECOMENDADA */}
              <div className="form-movimiento-dosis campo-completo">
                <div>
                  <span>Dosis configurada</span>
                  <strong>
                    {herbicidaSeleccionado
                      ? `${formatearNumero(dosisCC)} CC/ha`
                      : "Selecciona un herbicida"}
                  </strong>
                </div>
                <div>
                  <span>Cantidad recomendada</span>
                  <strong>
                    {herbicidaSeleccionado && hectareas > 0
                      ? `${formatearNumero(cantidadRecomendada)} CC`
                      : "—"}
                  </strong>
                </div>
                {excesoEstimado > 0 && (
                  <p className="form-movimiento-exceso">
                    Advertencia preliminar: la cantidad supera la recomendación
                    en {formatearNumero(excesoEstimado)} CC. El backend
                    realizará sus propias validaciones al guardar.
                  </p>
                )}
              </div>
            </>
          )}

          {/* CANTIDAD */}
          <div className="form-movimiento-campo">
            <label htmlFor="mov-cantidad">
              {esSalida
                ? "Cantidad a aplicar (CC) *"
                : "Cantidad recibida (CC) *"}
            </label>
            <input
              id="mov-cantidad"
              type="number"
              min="0.000001"
              step="any"
              value={cantidad}
              onChange={(event) => setCantidad(event.target.value)}
              placeholder="Ej. 2500"
              required
              disabled={guardando}
            />
            <small>
              Unidad: {herbicidaSeleccionado?.unidadMedida || "CC"}.
            </small>
          </div>

          {/* FECHA */}
          <div className="form-movimiento-campo">
            <label htmlFor="mov-fecha">Fecha del movimiento *</label>
            <input
              id="mov-fecha"
              type="datetime-local"
              value={fechaMovimiento}
              onChange={(event) => setFechaMovimiento(event.target.value)}
              required
              disabled={guardando}
            />
          </div>

          {/* NOMBRE DEL OPERATIVO */}
          {esSalida && (
            <div className="form-movimiento-campo campo-completo">
              <label htmlFor="mov-operativo">Nombre del operativo *</label>
              <input
                id="mov-operativo"
                type="text"
                value={nombreOperativo}
                onChange={(event) => setNombreOperativo(event.target.value)}
                placeholder="Nombre del operativo"
                maxLength={150}
                required
                disabled={guardando}
              />
            </div>
          )}

          {/* OBSERVACIONES */}
          <div className="form-movimiento-campo campo-completo">
            <label htmlFor="mov-observacion">Observaciones</label>
            <textarea
              id="mov-observacion"
              rows={3}
              value={observacion}
              onChange={(event) => setObservacion(event.target.value)}
              placeholder="Información adicional (opcional)"
              maxLength={2000}
              disabled={guardando}
            />
          </div>

          {/* ACCIONES */}
          <div className="form-movimiento-acciones campo-completo">
            <button
              type="button"
              className="form-movimiento-secundario"
              onClick={onCancel}
              disabled={guardando}
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="form-movimiento-submit"
              disabled={guardando || cargandoLotes || superficieExcedida}
            >
              {guardando ? "Registrando..." : "Registrar movimiento"}
            </button>
          </div>
        </form>
      )}

      {/* =====================================================
          MODAL SOLICITUD DE AMPLIACIÓN
          ===================================================== */}

      {mostrarSolicitudAmpliacion && (
        <div
          className="form-movimiento-modal-overlay"
          role="dialog"
          aria-modal="true"
          aria-labelledby="titulo-solicitud-ampliacion"
        >
          <div className="form-movimiento-modal">
            {/* ===============================================
                HEADER MODAL
                =============================================== */}

            <header className="form-movimiento-modal-header">
              <div>
                <span className="form-movimiento-modal-eyebrow">
                  GESTIÓN DE SUPERFICIE
                </span>

                <h3 id="titulo-solicitud-ampliacion">Solicitar ampliación</h3>

                <p>
                  Solicita autorización para ampliar temporalmente la superficie
                  disponible del lote.
                </p>
              </div>

              <button
                type="button"
                className="form-movimiento-modal-cerrar"
                onClick={cerrarSolicitudAmpliacion}
                disabled={solicitandoAmpliacion}
                aria-label="Cerrar"
              >
                ×
              </button>
            </header>

            {/* ===============================================
                RESUMEN
                =============================================== */}

            <div className="form-movimiento-modal-resumen">
              <div className="form-movimiento-modal-resumen-item">
                <span>Lote</span>

                <strong>{loteSeleccionado?.nombre || "—"}</strong>
              </div>

              <div className="form-movimiento-modal-resumen-item">
                <span>Disponible</span>

                <strong>{formatearNumero(hectareasDisponibles)} ha</strong>
              </div>

              <div className="form-movimiento-modal-resumen-item">
                <span>Ampliación necesaria</span>

                <strong>{formatearNumero(hectareasExcedentes)} ha</strong>
              </div>
            </div>

            {/* ===============================================
                FORMULARIO MODAL
                =============================================== */}

            <form
              className="form-movimiento-modal-form"
              onSubmit={enviarSolicitudAmpliacion}
            >
              <div className="form-movimiento-modal-campo">
                <label htmlFor="motivo-ampliacion">
                  Motivo de la solicitud *
                </label>

                <textarea
                  id="motivo-ampliacion"
                  rows={5}
                  value={motivoAmpliacion}
                  onChange={(event) => setMotivoAmpliacion(event.target.value)}
                  placeholder="Explica por qué se necesita ampliar la superficie del lote..."
                  maxLength={2000}
                  disabled={solicitandoAmpliacion}
                  required
                />

                <small>{motivoAmpliacion.length}/2000 caracteres</small>
              </div>

              {exitoAmpliacion && (
                <div className="form-movimiento-ampliacion-exito">
                  {exitoAmpliacion}
                </div>
              )}

              {/* =============================================
                  ACCIONES MODAL
                  ============================================= */}

              <div className="form-movimiento-modal-acciones">
                <button
                  type="button"
                  className="form-movimiento-modal-cancelar"
                  onClick={cerrarSolicitudAmpliacion}
                  disabled={solicitandoAmpliacion}
                >
                  Cancelar
                </button>

                <button
                  type="submit"
                  className="form-movimiento-modal-enviar"
                  disabled={solicitandoAmpliacion || !motivoAmpliacion.trim()}
                >
                  {solicitandoAmpliacion ? "Enviando..." : "Enviar solicitud"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {(estadoRegistro === "guardando" || estadoRegistro === "exito") && (
        <div
          className="form-movimiento-overlay-proceso"
          role="status"
          aria-live="assertive"
          aria-label={
            estadoRegistro === "guardando"
              ? "Registrando movimiento"
              : "Movimiento registrado correctamente"
          }
        >
          <div className="form-movimiento-overlay-contenido">
            {estadoRegistro === "guardando" ? (
              <>
                <span className="form-movimiento-spinner" aria-hidden="true" />
                <strong>Registrando movimiento</strong>
                <p>Guardando la información y actualizando el inventario...</p>
                <small>Esto puede tardar unos segundos.</small>
              </>
            ) : (
              <>
                <span className="form-movimiento-check" aria-hidden="true">
                  <svg viewBox="0 0 24 24" focusable="false">
                    <path d="m5 12.5 4.2 4.2L19 7" />
                  </svg>
                </span>
                <strong>¡Movimiento registrado!</strong>
                <p>El inventario se actualizó correctamente.</p>
              </>
            )}
          </div>
        </div>
      )}
    </section>
  );
}

export default FormularioMovimiento;
