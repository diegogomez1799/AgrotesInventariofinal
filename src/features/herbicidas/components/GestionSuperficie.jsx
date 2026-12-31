import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import "./GestionSuperficie.css";
import GestionCiclos from "./GestionCiclos";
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
function lista(datos) {
  if (Array.isArray(datos)) {
    return datos;
  }

  if (Array.isArray(datos?.movimientos)) {
    return datos.movimientos;
  }

  if (Array.isArray(datos?.datos?.movimientos)) {
    return datos.datos.movimientos;
  }

  if (Array.isArray(datos?.fincas)) {
    return datos.fincas;
  }

  if (Array.isArray(datos?.lotes)) {
    return datos.lotes;
  }

  if (Array.isArray(datos?.solicitudes)) {
    return datos.solicitudes;
  }

  return [];
}

function numero(valor, decimales = 3) {
  const cantidad = Number(valor);

  if (!Number.isFinite(cantidad)) {
    return "0";
  }

  return cantidad.toLocaleString("es-CO", {
    minimumFractionDigits: 0,
    maximumFractionDigits: decimales,
  });
}

function porcentaje(valor) {
  const cantidad = Number(valor);

  if (!Number.isFinite(cantidad)) {
    return 0;
  }

  return Math.min(100, Math.max(0, cantidad));
}

function obtenerNombreFinca(lote) {
  return (
    lote?.finca?.nombre ||
    lote?.lote?.finca?.nombre ||
    lote?.fincaNombre ||
    lote?.nombreFinca ||
    "Finca sin nombre"
  );
}

function obtenerCodigoFinca(lote) {
  return lote?.finca?.codigo || lote?.fincaCodigo || "";
}

function obtenerNombreLoteSolicitud(solicitud) {
  return solicitud?.lote?.nombre || solicitud?.loteNombre || "Lote sin nombre";
}

function obtenerSolicitante(solicitud) {
  return (
    solicitud?.solicitadaPor?.nombre ||
    solicitud?.solicitadaPor?.usuario ||
    solicitud?.solicitante?.nombre ||
    solicitud?.solicitante?.usuario ||
    "Usuario"
  );
}

function obtenerEstadoSolicitud(solicitud) {
  const estado = String(solicitud?.estado || "").toUpperCase();

  if (estado === "APROBADA") {
    return "APROBADA";
  }

  if (estado === "RECHAZADA") {
    return "RECHAZADA";
  }

  return "PENDIENTE";
}

function formatearFecha(valor) {
  if (!valor) {
    return "—";
  }

  const fecha = new Date(valor);

  if (Number.isNaN(fecha.getTime())) {
    return "—";
  }

  return fecha.toLocaleString("es-CO", {
    dateStyle: "short",
    timeStyle: "short",
  });
}

function obtenerIniciales(texto) {
  const palabras = String(texto || "Usuario")
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  if (!palabras.length) {
    return "U";
  }

  return palabras
    .slice(0, 2)
    .map((palabra) => palabra.charAt(0).toUpperCase())
    .join("");
}

/*
 * Normaliza la información de superficie.
 */
function normalizarLote(lote) {
  const resumen =
    lote?.resumenSuperficie || lote?.resumen || lote?.superficie || {};

  const areaNeta = Number(lote?.areaNeta ?? resumen?.areaNeta ?? 0);

  const areaBruta = Number(lote?.areaBruta ?? resumen?.areaBruta ?? 0);

  const hectareasAmpliadas = Number(
    lote?.hectareasAmpliadas ??
      resumen?.hectareasAmpliadas ??
      resumen?.ampliacionesAprobadas ??
      0,
  );

  const capacidadTotal = Number(
    lote?.capacidadTotal ?? resumen?.capacidadTotal ?? areaNeta,
  );

  const hectareasAplicadas = Number(
    lote?.hectareasAplicadas ??
      resumen?.hectareasAplicadas ??
      resumen?.hectareasUsadas ??
      0,
  );

  const hectareasDisponibles = Number(
    lote?.hectareasDisponibles ??
      resumen?.hectareasDisponibles ??
      Math.max(0, areaNeta - hectareasAplicadas),
  );

  const porcentajeAplicado =
    lote?.porcentajeAplicado !== undefined
      ? Number(lote.porcentajeAplicado)
      : resumen?.porcentajeAplicado !== undefined
        ? Number(resumen.porcentajeAplicado)
        : areaNeta > 0
          ? (hectareasAplicadas / areaNeta) * 100
          : 0;

  const bloqueado =
    lote?.bloqueado !== undefined
      ? Boolean(lote.bloqueado)
      : resumen?.bloqueado !== undefined
        ? Boolean(resumen.bloqueado)
        : hectareasDisponibles <= 0;

  let estado = lote?.estado || resumen?.estado || "";

  if (!estado) {
    estado = bloqueado ? "BLOQUEADO" : "DISPONIBLE";
  }

  return {
    ...lote,
    areaNeta,
    areaBruta,
    hectareasAmpliadas,
    capacidadTotal,
    hectareasAplicadas,
    hectareasDisponibles,
    porcentajeAplicado: Math.min(100, Math.max(0, porcentajeAplicado)),
    bloqueado,
    estado,
  };
}

export default function GestionSuperficie() {
  const [fincas, setFincas] = useState([]);
  const [lotes, setLotes] = useState([]);
  const [solicitudes, setSolicitudes] = useState([]);

  const [fincaFiltro, setFincaFiltro] = useState("");
  const [loteFiltro, setLoteFiltro] = useState("");

  const [cargando, setCargando] = useState(true);
  const [cargandoLotes, setCargandoLotes] = useState(false);
  const solicitudCargaLotesRef = useRef(0);
  const [guardando, setGuardando] = useState(false);

  const [error, setError] = useState("");
  const [exito, setExito] = useState("");

  const [solicitudSeleccionada, setSolicitudSeleccionada] = useState(null);

  const [historialLote, setHistorialLote] = useState([]);
  const [loteHistorial, setLoteHistorial] = useState(null);
  const [cargandoHistorial, setCargandoHistorial] = useState(false);

  const [loteSuperficie, setLoteSuperficie] = useState(null);
  const [mostrarAmpliacion, setMostrarAmpliacion] = useState(false);

  const [ampliacion, setAmpliacion] = useState({
    hectareas: "",
    motivo: "",
  });

  const [revision, setRevision] = useState({
    estado: "APROBADA",
    hectareasAutorizadas: "",
    observacionRevision: "",
  });

  const [configuracionCiclo, setConfiguracionCiclo] = useState(null);

  const [mostrarConfiguracionCiclo, setMostrarConfiguracionCiclo] =
    useState(false);

  const [semanasCiclo, setSemanasCiclo] = useState("");

  const [cargandoConfiguracionCiclo, setCargandoConfiguracionCiclo] =
    useState(false);

  const [guardandoConfiguracionCiclo, setGuardandoConfiguracionCiclo] =
    useState(false);

  async function cargarConfiguracionCiclo() {
    setCargandoConfiguracionCiclo(true);

    try {
      const resultado = await peticion("/ciclos/configuracion");

      const configuracion = resultado?.configuracion || resultado || {};

      setConfiguracionCiclo(configuracion);

      setSemanasCiclo(
        configuracion?.semanasPorDefecto !== undefined &&
          configuracion?.semanasPorDefecto !== null
          ? String(configuracion.semanasPorDefecto)
          : "",
      );
    } catch (errorConfiguracion) {
      setError(
        errorConfiguracion.message ||
          "No fue posible consultar la configuración del ciclo.",
      );
    } finally {
      setCargandoConfiguracionCiclo(false);
    }
  }

  function abrirConfiguracionCiclo() {
    setError("");
    setExito("");

    cargarConfiguracionCiclo().finally(() => {
      setMostrarConfiguracionCiclo(true);
    });
  }

  async function guardarConfiguracionCiclo(evento) {
    evento.preventDefault();

    const semanas = Number(semanasCiclo);

    if (!Number.isInteger(semanas) || semanas <= 0) {
      setError("La duración del ciclo debe ser un número entero mayor que 0.");
      return;
    }

    setGuardandoConfiguracionCiclo(true);
    setError("");
    setExito("");

    try {
      const resultado = await peticion("/ciclos/configuracion", "PATCH", {
        semanasPorDefecto: semanas,
      });

      const configuracion = resultado?.configuracion || resultado || {};

      setConfiguracionCiclo(configuracion);

      setSemanasCiclo(
        configuracion?.semanasPorDefecto !== undefined &&
          configuracion?.semanasPorDefecto !== null
          ? String(configuracion.semanasPorDefecto)
          : String(semanas),
      );

      setMostrarConfiguracionCiclo(false);

      setExito(
        "La configuración predeterminada del ciclo fue guardada correctamente.",
      );
    } catch (errorConfiguracion) {
      setError(
        errorConfiguracion.message ||
          "No fue posible guardar la configuración del ciclo.",
      );
    } finally {
      setGuardandoConfiguracionCiclo(false);
    }
  }
  const cargarFincas = useCallback(async () => {
    const resultado = await peticion("/fincas");
    const registros = lista(resultado);

    setFincas(registros);

    return registros;
  }, []);

  const cargarLotes = useCallback(async (fincaId = "") => {
    const solicitudActual = ++solicitudCargaLotesRef.current;
    setCargandoLotes(true);

    try {
      const consulta = fincaId ? `?fincaId=${encodeURIComponent(fincaId)}` : "";
      const resultado = await peticion(`/lotes${consulta}`);
      const registros = lista(resultado).map(normalizarLote);

      // Evita que una respuesta antigua sobrescriba los lotes de la finca
      // seleccionada más recientemente.
      if (solicitudActual === solicitudCargaLotesRef.current) {
        setLotes(registros);
      }

      return registros;
    } finally {
      if (solicitudActual === solicitudCargaLotesRef.current) {
        setCargandoLotes(false);
      }
    }
  }, []);

  const cargarSolicitudes = useCallback(async () => {
    const resultado = await peticion("/ampliaciones");

    const registros = lista(resultado);

    setSolicitudes(registros);

    return registros;
  }, []);

  const cargarDatos = useCallback(async () => {
    setCargando(true);
    setError("");
    setExito("");

    try {
      // La carga de solicitudes no debe bloquear la selección de finca ni
      // la consulta inicial de lotes. Son peticiones independientes.
      const registrosFincas = await cargarFincas();
      cargarSolicitudes().catch((errorSolicitudes) => {
        setError(
          errorSolicitudes.message ||
            "No fue posible cargar las solicitudes de ampliación.",
        );
      });

      if (!registrosFincas.length) {
        setFincaFiltro("");
        setLoteFiltro("");
        await cargarLotes("");
        return;
      }

      const primeraFinca = String(registrosFincas[0].id);

      // Cargar los lotes iniciales de forma explícita. No dependemos de que
      // un efecto posterior detecte el cambio del selector.
      setFincaFiltro(primeraFinca);
      setLoteFiltro("");
      await cargarLotes(primeraFinca);
    } catch (errorCarga) {
      setError(
        errorCarga.message || "No fue posible cargar la gestión de superficie.",
      );
    } finally {
      setCargando(false);
    }
  }, [cargarFincas, cargarLotes, cargarSolicitudes]);

  useEffect(() => {
    cargarDatos();
  }, [cargarDatos]);

  const lotesNormalizados = useMemo(() => {
    return lotes.map(normalizarLote);
  }, [lotes]);

  const lotesVisibles = useMemo(() => {
    if (!loteFiltro) {
      return lotesNormalizados;
    }

    return lotesNormalizados.filter(
      (lote) => String(lote.id) === String(loteFiltro),
    );
  }, [lotesNormalizados, loteFiltro]);

  const solicitudesPendientes = useMemo(() => {
    return solicitudes.filter(
      (solicitud) => obtenerEstadoSolicitud(solicitud) === "PENDIENTE",
    );
  }, [solicitudes]);

  const solicitudesPendientesPorLote = useMemo(() => {
    const mapa = new Map();

    solicitudesPendientes.forEach((solicitud) => {
      const loteId = solicitud?.loteId ?? solicitud?.lote?.id;

      if (loteId !== undefined && loteId !== null) {
        mapa.set(String(loteId), solicitud);
      }
    });

    return mapa;
  }, [solicitudesPendientes]);

  // La bandeja de revisión muestra solicitudes de todas las fincas,
  // independiente de los filtros del mapa de superficie.
  const solicitudesPendientesListado = solicitudesPendientes;

  const opcionesLote = useMemo(() => {
    return [...lotesNormalizados].sort((a, b) =>
      String(a.nombre || "").localeCompare(String(b.nombre || ""), "es", {
        numeric: true,
        sensitivity: "base",
      }),
    );
  }, [lotesNormalizados]);

  const resumen = useMemo(() => {
    const totalLotes = lotesVisibles.length;

    const lotesBloqueados = lotesVisibles.filter(
      (lote) => lote.bloqueado,
    ).length;

    const lotesDisponibles = totalLotes - lotesBloqueados;

    const hectareasTotales = lotesVisibles.reduce(
      (total, lote) => total + Number(lote.capacidadTotal || 0),
      0,
    );

    const hectareasAplicadas = lotesVisibles.reduce(
      (total, lote) => total + Number(lote.hectareasAplicadas || 0),
      0,
    );

    const hectareasDisponibles = lotesVisibles.reduce(
      (total, lote) => total + Number(lote.hectareasDisponibles || 0),
      0,
    );

    const solicitudesVisibles = lotesVisibles.filter((lote) =>
      solicitudesPendientesPorLote.has(String(lote.id)),
    ).length;

    return {
      totalLotes,
      lotesBloqueados,
      lotesDisponibles,
      solicitudesVisibles,
      hectareasTotales,
      hectareasAplicadas,
      hectareasDisponibles,
    };
  }, [lotesVisibles, solicitudesPendientesPorLote]);

  function cambiarFinca(evento) {
    const valor = evento.target.value;

    setError("");
    setExito("");
    setLoteFiltro("");
    setFincaFiltro(valor);

    if (!valor) {
      setLotes([]);
      return;
    }

    cargarLotes(valor).catch((errorCarga) => {
      setError(errorCarga.message || "No fue posible cargar los lotes.");
    });
  }

  function cambiarLote(evento) {
    const valor = evento.target.value;

    setError("");
    setExito("");
    setLoteFiltro(valor);
  }

  function limpiarFiltros() {
    setError("");
    setExito("");
    setLoteFiltro("");

    if (fincas.length) {
      const primeraFinca = String(fincas[0].id);
      setFincaFiltro(primeraFinca);

      if (primeraFinca !== String(fincaFiltro)) {
        cargarLotes(primeraFinca).catch((errorCarga) => {
          setError(errorCarga.message || "No fue posible cargar los lotes.");
        });
      }
    } else {
      setFincaFiltro("");
      setLotes([]);
    }
  }

  function abrirRevision(solicitud) {
    setSolicitudSeleccionada(solicitud);

    setRevision({
      estado: "APROBADA",
      hectareasAutorizadas:
        solicitud?.hectareasSolicitadas !== undefined &&
        solicitud?.hectareasSolicitadas !== null
          ? String(solicitud.hectareasSolicitadas)
          : "",
      observacionRevision: "",
    });

    setError("");
    setExito("");
  }

  function abrirSuperficie(lote) {
    setLoteSuperficie(lote);
  }

  function cerrarSuperficie() {
    setLoteSuperficie(null);
  }
  function abrirAmpliacion() {
    setError("");
    setExito("");

    setAmpliacion({
      hectareas: "",
      motivo: "",
    });

    setMostrarAmpliacion(true);
  }

  function cerrarAmpliacion() {
    if (guardando) return;

    setMostrarAmpliacion(false);

    setAmpliacion({
      hectareas: "",
      motivo: "",
    });
  }
  async function ampliarSuperficieDirectamente(evento) {
    evento.preventDefault();

    if (!loteSuperficie?.id) {
      setError("No se encontró el lote seleccionado.");
      return;
    }

    const hectareas = Number(ampliacion.hectareas);
    const motivo = ampliacion.motivo.trim();

    if (!Number.isFinite(hectareas) || hectareas <= 0) {
      setError("Indica una cantidad válida de hectáreas.");
      return;
    }

    if (!motivo) {
      setError("Debes indicar el motivo de la ampliación.");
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
      await peticion(
        `/lotes/${encodeURIComponent(loteSuperficie.id)}/ampliaciones/directa`,
        "POST",
        {
          hectareas,
          motivo,
        },
      );

      /*
       * Recargamos los lotes para obtener:
       *
       * - hectareasAmpliadas
       * - capacidadTotal
       * - hectareasDisponibles
       * - porcentajeAplicado
       * - bloqueado
       *
       * con los nuevos valores.
       */
      const registros = await cargarLotes(fincaFiltro);

      /*
       * Actualizamos inmediatamente el lote que está abierto
       * en el modal de gestión de superficie.
       */
      const loteActualizado = registros.find(
        (lote) => String(lote.id) === String(loteSuperficie.id),
      );

      if (loteActualizado) {
        setLoteSuperficie(loteActualizado);
      }

      /*
       * También actualizamos las solicitudes porque la
       * ampliación directa queda registrada como APROBADA.
       */
      await cargarSolicitudes();

      setExito(
        `Se autorizaron ${numero(hectareas)} ha adicionales para el lote ${loteSuperficie.nombre}.`,
      );

      cerrarAmpliacion();
    } catch (errorAmpliacion) {
      setError(
        errorAmpliacion.message ||
          "No fue posible autorizar la ampliación directa.",
      );
    } finally {
      setGuardando(false);
    }
  }
  async function abrirHistorial(lote) {
    setLoteHistorial(lote);
    setHistorialLote([]);
    setCargandoHistorial(true);
    setError("");

    try {
      const resultado = await peticion(
        `/movimientos?loteId=${encodeURIComponent(lote.id)}`,
      );

      setHistorialLote(lista(resultado));
    } catch (errorHistorial) {
      setError(
        errorHistorial.message ||
          "No fue posible cargar el historial del lote.",
      );
    } finally {
      setCargandoHistorial(false);
    }
  }

  function cerrarHistorial() {
    if (cargandoHistorial) {
      return;
    }

    setLoteHistorial(null);
    setHistorialLote([]);
  }

  function cerrarRevision() {
    if (guardando) {
      return;
    }

    setSolicitudSeleccionada(null);

    setRevision({
      estado: "APROBADA",
      hectareasAutorizadas: "",
      observacionRevision: "",
    });
  }

  async function revisarSolicitud(evento) {
    evento.preventDefault();

    if (!solicitudSeleccionada?.id) {
      return;
    }

    const estado = revision.estado;

    if (!["APROBADA", "RECHAZADA"].includes(estado)) {
      setError("Selecciona una decisión válida.");
      return;
    }

    const solicitadas = Number(solicitudSeleccionada.hectareasSolicitadas || 0);

    const autorizadas = Number(revision.hectareasAutorizadas || 0);

    if (
      estado === "APROBADA" &&
      (!Number.isFinite(autorizadas) || autorizadas <= 0)
    ) {
      setError("Indica las hectáreas que serán autorizadas.");
      return;
    }

    if (estado === "APROBADA" && autorizadas > solicitadas) {
      setError("No puedes autorizar más hectáreas de las solicitadas.");
      return;
    }

    setGuardando(true);
    setError("");
    setExito("");

    try {
      await peticion(
        `/ampliaciones/${encodeURIComponent(solicitudSeleccionada.id)}/revisar`,
        "PATCH",
        {
          estado,
          hectareasAutorizadas: estado === "APROBADA" ? autorizadas : 0,
          observacionRevision: revision.observacionRevision.trim() || null,
        },
      );

      setExito(
        estado === "APROBADA"
          ? "La ampliación fue aprobada correctamente."
          : "La solicitud fue rechazada correctamente.",
      );

      cerrarRevision();

      await Promise.all([cargarSolicitudes(), cargarLotes(fincaFiltro)]);
    } catch (errorRevision) {
      setError(errorRevision.message || "No fue posible revisar la solicitud.");
    } finally {
      setGuardando(false);
    }
  }

  return (
    <section className="gs-contenedor">
      {error && (
        <div className="gs-mensaje gs-error" role="alert">
          <span className="gs-mensaje-icon">!</span>

          <div>
            <strong>No se pudo completar la operación</strong>
            <p>{error}</p>
          </div>

          <button type="button" onClick={cargarDatos}>
            Reintentar
          </button>
        </div>
      )}

      {exito && (
        <div className="gs-mensaje gs-exito" role="status">
          <span className="gs-mensaje-icon">✓</span>
          <span>{exito}</span>
        </div>
      )}

      <section className="gs-filtros">
        <div className="gs-filtros-titulo">
          <span className="gs-seccion-etiqueta">FILTROS DE SUPERFICIE</span>

          <h3>Selecciona la finca y el lote</h3>

          <p>
            Por defecto se muestra la primera finca registrada. Puedes reducir
            la vista hasta un solo lote.
          </p>
        </div>

        <div className="gs-filtros-controles">
          <label className="gs-filtro">
            <span>Finca</span>

            <select
              value={fincaFiltro}
              onChange={cambiarFinca}
              disabled={cargando}
            >
              {!fincas.length && <option value="">No hay fincas</option>}

              {fincas.map((finca) => (
                <option key={String(finca.id)} value={String(finca.id)}>
                  {finca.nombre}
                  {finca.codigo ? ` — ${finca.codigo}` : ""}
                </option>
              ))}
            </select>
          </label>

          <label className="gs-filtro">
            <span>Lote</span>

            <select
              value={loteFiltro}
              onChange={cambiarLote}
              disabled={cargando || cargandoLotes || !lotesNormalizados.length}
            >
              <option value="">Todos los lotes</option>

              {opcionesLote.map((lote) => (
                <option key={String(lote.id)} value={String(lote.id)}>
                  Lote {lote.nombre}
                </option>
              ))}
            </select>
          </label>

          <button
            type="button"
            className="gs-boton-configuracion-ciclo"
            onClick={abrirConfiguracionCiclo}
          >
            <span>⚙</span>
            Configurar ciclo
          </button>
        </div>
      </section>

      <section className="gs-resumen">
        <article className="gs-resumen-card">
          <div className="gs-resumen-icon verde">▥</div>

          <div>
            <span>Lotes visibles</span>
            <strong>{cargando ? "…" : numero(resumen.totalLotes, 0)}</strong>
            <small>{numero(resumen.lotesDisponibles, 0)} disponibles</small>
          </div>
        </article>

        <article className="gs-resumen-card">
          <div className="gs-resumen-icon azul">⌁</div>

          <div>
            <span>Capacidad</span>

            <strong>
              {cargando ? "…" : `${numero(resumen.hectareasTotales)} ha`}
            </strong>

            <small>Área física de los lotes</small>
          </div>
        </article>

        <article className="gs-resumen-card">
          <div className="gs-resumen-icon morado">◔</div>

          <div>
            <span>Superficie aplicada</span>

            <strong>
              {cargando ? "…" : `${numero(resumen.hectareasAplicadas)} ha`}
            </strong>

            <small>
              {numero(
                resumen.hectareasTotales > 0
                  ? (resumen.hectareasAplicadas / resumen.hectareasTotales) *
                      100
                  : 0,
                1,
              )}
              % utilizado
            </small>
          </div>
        </article>

        <article
          className={`gs-resumen-card ${
            resumen.solicitudesVisibles > 0 ? "gs-resumen-card-alerta" : ""
          }`}
        >
          <div className="gs-resumen-icon naranja">!</div>

          <div>
            <span>Ampliaciones pendientes</span>

            <strong>
              {cargando ? "…" : numero(resumen.solicitudesVisibles, 0)}
            </strong>

            <small>Solicitudes de los lotes visibles</small>
          </div>
        </article>
      </section>

      <section className="gs-toolbar">
        <div>
          <span className="gs-seccion-etiqueta">MAPA OPERATIVO</span>

          <h3>
            {loteFiltro
              ? "Detalle del lote seleccionado"
              : "Superficie por finca y lote"}
          </h3>

          <p>
            {loteFiltro
              ? "Mostrando únicamente el lote seleccionado."
              : "Mostrando todos los lotes de la finca seleccionada."}
          </p>
        </div>

        <button
          type="button"
          className="gs-boton-actualizar"
          onClick={() =>
            Promise.all([cargarSolicitudes(), cargarLotes(fincaFiltro)]).catch(
              (errorCarga) => setError(errorCarga.message),
            )
          }
          disabled={cargandoLotes}
        >
          <span className={cargandoLotes ? "gs-spin" : ""}>↻</span>

          {cargandoLotes ? "Actualizando..." : "Actualizar"}
        </button>
      </section>

      {cargando || cargandoLotes ? (
        <div className="gs-cargando">
          <div className="gs-loader" />
          <strong>
            {cargando
              ? "Construyendo vista de superficie..."
              : "Cargando lotes..."}
          </strong>
          <span>
            {cargando
              ? "Consultando fincas, lotes y solicitudes."
              : `Actualizando los lotes de ${
                  fincas.find(
                    (finca) => String(finca.id) === String(fincaFiltro),
                  )?.nombre || "la finca seleccionada"
                }.`}
          </span>
        </div>
      ) : lotesVisibles.length === 0 ? (
        <div className="gs-vacio">
          <div className="gs-vacio-icon">⌂</div>

          <h3>No hay lotes para este filtro</h3>

          <p>Selecciona otra finca o limpia el filtro de lote.</p>
        </div>
      ) : (
        <div className="gs-fincas">
          {(() => {
            const mapa = new Map();

            lotesVisibles.forEach((lote) => {
              const fincaId =
                lote?.fincaId ??
                lote?.finca?.id ??
                fincaFiltro ??
                obtenerNombreFinca(lote);

              const clave = String(fincaId);

              if (!mapa.has(clave)) {
                mapa.set(clave, {
                  id: clave,
                  nombre: obtenerNombreFinca(lote),
                  codigo: obtenerCodigoFinca(lote),
                  lotes: [],
                });
              }

              mapa.get(clave).lotes.push(lote);
            });

            return Array.from(mapa.values()).map((finca) => {
              const hectareasFinca = finca.lotes.reduce(
                (total, lote) => total + Number(lote.capacidadTotal || 0),
                0,
              );

              const aplicadasFinca = finca.lotes.reduce(
                (total, lote) => total + Number(lote.hectareasAplicadas || 0),
                0,
              );

              const disponiblesFinca = finca.lotes.reduce(
                (total, lote) => total + Number(lote.hectareasDisponibles || 0),
                0,
              );

              const porcentajeFinca =
                hectareasFinca > 0
                  ? (aplicadasFinca / hectareasFinca) * 100
                  : 0;

              return (
                <section className="gs-finca" key={finca.id}>
                  <header className="gs-finca-header">
                    <div className="gs-finca-identidad">
                      <div className="gs-finca-icon">⌂</div>

                      <div>
                        <span>FINCA</span>

                        <h3>{finca.nombre}</h3>

                        {finca.codigo && <small>Código: {finca.codigo}</small>}
                      </div>
                    </div>

                    <div className="gs-finca-resumen">
                      <div>
                        <span>Capacidad</span>
                        <strong>{numero(hectareasFinca)} ha</strong>
                      </div>

                      <div>
                        <span>Aplicado</span>
                        <strong>{numero(aplicadasFinca)} ha</strong>
                      </div>

                      <div>
                        <span>Disponible</span>
                        <strong className="disponible">
                          {numero(disponiblesFinca)} ha
                        </strong>
                      </div>

                      <div className="gs-finca-progreso">
                        <span>{numero(porcentajeFinca, 1)}% utilizado</span>

                        <div className="gs-progreso">
                          <div
                            style={{
                              width: `${porcentaje(porcentajeFinca)}%`,
                            }}
                          />
                        </div>
                      </div>
                    </div>
                  </header>

                  <div className="gs-lotes-grid">
                    {finca.lotes.map((lote) => {
                      const aplicada = Number(lote.hectareasAplicadas || 0);

                      const disponible = Number(lote.hectareasDisponibles || 0);

                      const capacidad = Number(lote.capacidadTotal || 0);

                      const areaNeta = Number(lote.areaNeta || 0);

                      const ampliada = Number(lote.hectareasAmpliadas || 0);

                      const porcentajeUso = Number(lote.porcentajeAplicado);

                      const porcentajeFinal = Number.isFinite(porcentajeUso)
                        ? porcentajeUso
                        : capacidad > 0
                          ? (aplicada / capacidad) * 100
                          : 0;

                      const solicitud = solicitudesPendientesPorLote.get(
                        String(lote.id),
                      );

                      const bloqueado =
                        lote.bloqueado === true || disponible <= 0;

                      let claseEstado = "disponible";

                      if (solicitud) {
                        claseEstado = "pendiente";
                      } else if (bloqueado) {
                        claseEstado = "bloqueado";
                      }

                      return (
                        <article
                          className={`gs-lote-card ${claseEstado}`}
                          key={String(lote.id)}
                        >
                          <div className="gs-lote-top">
                            <div className="gs-lote-numero">
                              <span>LOTE</span>
                              <strong>{lote.nombre}</strong>
                            </div>

                            <span
                              className={`gs-estado gs-estado-${claseEstado}`}
                            >
                              <i />

                              {solicitud
                                ? "Ampliación pendiente"
                                : bloqueado
                                  ? "Superficie agotada"
                                  : "Disponible"}
                            </span>
                          </div>

                          <div className="gs-lote-superficie">
                            <div className="gs-lote-superficie-principal">
                              <strong>{numero(aplicada)}</strong>
                              <span>ha aplicadas</span>
                            </div>

                            <div className="gs-lote-disponible">
                              <span>Disponible</span>
                              <strong>{numero(disponible)} ha</strong>
                            </div>
                          </div>

                          <div className="gs-lote-barra">
                            <div
                              className={`gs-lote-barra-fill ${claseEstado}`}
                              style={{
                                width: `${porcentaje(porcentajeFinal)}%`,
                              }}
                            />
                          </div>

                          <div className="gs-lote-porcentaje">
                            <span>{numero(porcentajeFinal, 1)}% utilizado</span>

                            <strong>Capacidad {numero(capacidad)} ha</strong>
                          </div>

                          <div className="gs-lote-detalles">
                            <div>
                              <span>Área neta</span>
                              <strong>{numero(areaNeta)} ha</strong>
                            </div>

                            <div>
                              <span>Ampliación</span>
                              <strong>
                                {ampliada > 0
                                  ? `+${numero(ampliada)} ha`
                                  : "Sin ampliación"}
                              </strong>
                            </div>

                            <div>
                              <span>Disponible</span>
                              <strong>{numero(disponible)} ha</strong>
                            </div>
                          </div>

                          <div className="gs-lote-footer">
                            <div className="gs-lote-estado">
                              <button
                                type="button"
                                className="gs-boton-superficie"
                                onClick={() => abrirSuperficie(lote)}
                              >
                                <span className="gs-superficie-indicador"></span>
                                <span>Administrar superficie</span>
                              </button>
                            </div>

                            <div className="gs-lote-acciones">
                              {solicitud && (
                                <button
                                  type="button"
                                  className="gs-boton-revisar"
                                  onClick={() => abrirRevision(solicitud)}
                                >
                                  Revisar ampliación
                                  <span>→</span>
                                </button>
                              )}

                              <button
                                type="button"
                                className="gs-boton-historial"
                                onClick={() => abrirHistorial(lote)}
                              >
                                <span>↔</span>
                                Historial
                              </button>
                            </div>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                </section>
              );
            });
          })()}
        </div>
      )}

      {solicitudSeleccionada && (
        <div
          className="gs-modal-fondo"
          role="presentation"
          onMouseDown={(evento) => {
            if (evento.target === evento.currentTarget) {
              cerrarRevision();
            }
          }}
        >
          <form className="gs-modal" onSubmit={revisarSolicitud}>
            <header className="gs-modal-header">
              <div>
                <span className="gs-modal-eyebrow">REVISIÓN DE SUPERFICIE</span>

                <h3>Solicitud de ampliación</h3>

                <p>
                  Revisa la solicitud antes de autorizar nuevas hectáreas para
                  el lote.
                </p>
              </div>

              <button
                type="button"
                className="gs-modal-cerrar"
                onClick={cerrarRevision}
                disabled={guardando}
              >
                ×
              </button>
            </header>

            <div className="gs-modal-lote">
              <div className="gs-modal-lote-icon">▥</div>

              <div>
                <span>{obtenerNombreFinca(solicitudSeleccionada)}</span>

                <strong>
                  Lote {obtenerNombreLoteSolicitud(solicitudSeleccionada)}
                </strong>
              </div>

              <div className="gs-modal-lote-area">
                <span>Solicitado</span>

                <strong>
                  +{numero(solicitudSeleccionada.hectareasSolicitadas)} ha
                </strong>
              </div>
            </div>

            <div className="gs-modal-resumen">
              <div>
                <span>Área neta</span>
                <strong>
                  {numero(solicitudSeleccionada?.lote?.areaNeta)} ha
                </strong>
              </div>

              <div>
                <span>Aplicado</span>
                <strong>
                  {numero(solicitudSeleccionada?.lote?.hectareasAplicadas)} ha
                </strong>
              </div>

              <div>
                <span>Disponible</span>
                <strong>
                  {numero(solicitudSeleccionada?.lote?.hectareasDisponibles)} ha
                </strong>
              </div>
            </div>

            <div className="gs-modal-solicitante">
              <div className="gs-avatar">
                {obtenerIniciales(obtenerSolicitante(solicitudSeleccionada))}
              </div>

              <div>
                <span>Solicitada por</span>
                <strong>{obtenerSolicitante(solicitudSeleccionada)}</strong>
              </div>

              <small>
                {formatearFecha(
                  solicitudSeleccionada.createdAt ||
                    solicitudSeleccionada.fechaSolicitud ||
                    solicitudSeleccionada.fechaCreacion,
                )}
              </small>
            </div>

            <div className="gs-motivo">
              <span>Motivo informado</span>

              <p>
                {solicitudSeleccionada.motivo ||
                  "El solicitante no registró un motivo."}
              </p>
            </div>

            <div className="gs-modal-decision">
              <div className="gs-decision-titulo">
                <span>DECISIÓN</span>
                <small>Solo puedes autorizar hasta lo solicitado.</small>
              </div>

              <div className="gs-decision-opciones">
                <button
                  type="button"
                  className={
                    revision.estado === "APROBADA" ? "activo aprobar" : ""
                  }
                  onClick={() =>
                    setRevision((actual) => ({
                      ...actual,
                      estado: "APROBADA",
                    }))
                  }
                  disabled={guardando}
                >
                  <span>✓</span>
                  Aprobar
                </button>

                <button
                  type="button"
                  className={
                    revision.estado === "RECHAZADA" ? "activo rechazar" : ""
                  }
                  onClick={() =>
                    setRevision((actual) => ({
                      ...actual,
                      estado: "RECHAZADA",
                    }))
                  }
                  disabled={guardando}
                >
                  <span>×</span>
                  Rechazar
                </button>
              </div>
            </div>

            {revision.estado === "APROBADA" && (
              <label className="gs-campo">
                Hectáreas autorizadas *
                <div className="gs-input-sufijo">
                  <input
                    type="number"
                    min="0.0001"
                    max={Number(
                      solicitudSeleccionada.hectareasSolicitadas || 0,
                    )}
                    step="0.0001"
                    value={revision.hectareasAutorizadas}
                    onChange={(evento) =>
                      setRevision((actual) => ({
                        ...actual,
                        hectareasAutorizadas: evento.target.value,
                      }))
                    }
                    required
                  />

                  <span>ha</span>
                </div>
              </label>
            )}

            <label className="gs-campo">
              Observación de revisión
              <textarea
                value={revision.observacionRevision}
                onChange={(evento) =>
                  setRevision((actual) => ({
                    ...actual,
                    observacionRevision: evento.target.value,
                  }))
                }
                maxLength={500}
                rows={4}
                placeholder={
                  revision.estado === "APROBADA"
                    ? "Ej. Se autoriza ampliación por continuidad de aplicación."
                    : "Indica por qué se rechaza la solicitud."
                }
              />
            </label>

            <footer className="gs-modal-footer">
              <button
                type="button"
                className="gs-boton-cancelar"
                onClick={cerrarRevision}
                disabled={guardando}
              >
                Cancelar
              </button>

              <button
                type="submit"
                className={`gs-boton-confirmar ${
                  revision.estado === "RECHAZADA" ? "rechazar" : ""
                }`}
                disabled={guardando}
              >
                {guardando
                  ? "Procesando..."
                  : revision.estado === "APROBADA"
                    ? "✓ Aprobar ampliación"
                    : "× Rechazar solicitud"}
              </button>
            </footer>
          </form>
        </div>
      )}

      {loteHistorial && (
        <div
          className="gs-modal-fondo"
          role="presentation"
          onMouseDown={(evento) => {
            if (evento.target === evento.currentTarget) {
              cerrarHistorial();
            }
          }}
        >
          <section className="gs-modal gs-modal-historial">
            <header className="gs-modal-header">
              <div>
                <span className="gs-modal-eyebrow">TRAZABILIDAD DEL LOTE</span>

                <h3>Historial del lote {loteHistorial.nombre}</h3>

                <p>
                  Todos los movimientos registrados sobre este lote, incluyendo
                  el usuario que los registró y el operativo que realizó la
                  aplicación.
                </p>
              </div>

              <button
                type="button"
                className="gs-modal-cerrar"
                onClick={cerrarHistorial}
                disabled={cargandoHistorial}
              >
                ×
              </button>
            </header>

            <div className="gs-historial-resumen">
              <div>
                <span>Área neta</span>
                <strong>{numero(loteHistorial.areaNeta)} ha</strong>
              </div>

              <div>
                <span>Aplicado</span>
                <strong>{numero(loteHistorial.hectareasAplicadas)} ha</strong>
              </div>

              <div>
                <span>Disponible</span>
                <strong>{numero(loteHistorial.hectareasDisponibles)} ha</strong>
              </div>

              <div>
                <span>Movimientos</span>
                <strong>{historialLote.length}</strong>
              </div>
            </div>

            {cargandoHistorial ? (
              <div className="gs-historial-cargando">
                <div className="gs-loader" />
                <strong>Consultando historial...</strong>
              </div>
            ) : historialLote.length === 0 ? (
              <div className="gs-historial-vacio">
                <div>↔</div>
                <strong>No hay movimientos para este lote</strong>
                <span>
                  Todavía no se han registrado movimientos asociados a este
                  lote.
                </span>
              </div>
            ) : (
              <div className="gs-historial-lista">
                {historialLote.map((movimiento, index) => {
                  const tipo = movimiento?.tipoMovimiento || "MOVIMIENTO";

                  const usuario =
                    movimiento?.registradoPor?.nombre ||
                    movimiento?.registradoPor?.usuario ||
                    "Usuario";

                  const usuarioLogin = movimiento?.registradoPor?.usuario;

                  return (
                    <article
                      className={`gs-historial-item tipo-${String(
                        tipo,
                      ).toLowerCase()}`}
                      key={String(movimiento.id ?? index)}
                    >
                      <div className="gs-historial-fecha">
                        <span>
                          {formatearFecha(
                            movimiento.fechaMovimiento ||
                              movimiento.fechaCreacion,
                          )}
                        </span>
                      </div>

                      <div className="gs-historial-tipo">
                        <span>
                          {tipo === "SALIDA"
                            ? "↓"
                            : tipo === "ENTRADA"
                              ? "↑"
                              : "↕"}
                        </span>

                        <strong>{tipo}</strong>
                      </div>

                      <div className="gs-historial-herbicida">
                        <strong>
                          {movimiento?.herbicida?.nombre || "Herbicida"}
                        </strong>

                        <small>
                          {movimiento?.herbicida?.codigo || "Sin código"}
                        </small>
                      </div>

                      <div className="gs-historial-dato">
                        <span>Cantidad</span>
                        <strong>{numero(movimiento.cantidad, 3)} CC</strong>
                      </div>

                      {tipo === "SALIDA" && (
                        <div className="gs-historial-dato">
                          <span>Aplicación</span>
                          <strong>
                            {numero(movimiento.hectareasRegistradas)} ha
                          </strong>
                        </div>
                      )}

                      <div className="gs-historial-persona">
                        <div className="gs-historial-avatar">
                          {obtenerIniciales(usuario)}
                        </div>

                        <div>
                          <span>Registrado por</span>
                          <strong>{usuario}</strong>

                          {usuarioLogin && <small>@{usuarioLogin}</small>}
                        </div>
                      </div>

                      {tipo === "SALIDA" && movimiento.nombreOperativo && (
                        <div className="gs-historial-operativo">
                          <span>Operativo</span>
                          <strong>{movimiento.nombreOperativo}</strong>
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            )}

            <footer className="gs-modal-footer">
              <button
                type="button"
                className="gs-boton-cancelar"
                onClick={cerrarHistorial}
              >
                Cerrar historial
              </button>
            </footer>
          </section>
        </div>
      )}

      {loteSuperficie && (
        <div
          className="gs-modal-fondo"
          role="presentation"
          onMouseDown={(evento) => {
            if (evento.target === evento.currentTarget) {
              cerrarSuperficie();
            }
          }}
        >
          <section className="gs-modal gs-modal-superficie">
            <header className="gs-modal-header gs-superficie-header">
              <div>
                <span className="gs-modal-eyebrow">GESTIÓN DEL LOTE</span>

                <h3>Administrar superficie</h3>

                <p>
                  Controla la capacidad autorizada, el consumo acumulado y las
                  ampliaciones del lote.
                </p>
              </div>

              <button
                type="button"
                className="gs-modal-cerrar"
                onClick={cerrarSuperficie}
              >
                ×
              </button>
            </header>

            <div className="gs-superficie-identidad">
              <div className="gs-superficie-identidad-icon">▥</div>

              <div>
                <span>{obtenerNombreFinca(loteSuperficie)}</span>

                <strong>Lote {loteSuperficie.nombre}</strong>

                {obtenerCodigoFinca(loteSuperficie) && (
                  <small>
                    Código finca: {obtenerCodigoFinca(loteSuperficie)}
                  </small>
                )}
              </div>

              <div
                className={`gs-superficie-badge ${
                  loteSuperficie.bloqueado ? "agotada" : "disponible"
                }`}
              >
                <i />

                {loteSuperficie.bloqueado ? "AGOTADA" : "DISPONIBLE"}
              </div>
            </div>

            <div className="gs-superficie-capacidad">
              <div className="gs-superficie-capacidad-principal">
                <span>SUPERFICIE DISPONIBLE</span>

                <strong>
                  {numero(loteSuperficie.hectareasDisponibles)} ha
                </strong>

                <small>para nuevas aplicaciones</small>
              </div>

              <div className="gs-superficie-capacidad-icon">⌁</div>
            </div>

            <div className="gs-superficie-metricas">
              <article>
                <span>Área original</span>
                <strong>{numero(loteSuperficie.areaNeta)} ha</strong>
                <small>Base del lote</small>
              </article>

              <article>
                <span>Ampliaciones</span>
                <strong>+{numero(loteSuperficie.hectareasAmpliadas)} ha</strong>
                <small>Autorizadas</small>
              </article>

              <article>
                <span>Capacidad total</span>
                <strong>{numero(loteSuperficie.capacidadTotal)} ha</strong>
                <small>Área autorizada</small>
              </article>

              <article>
                <span>Aplicadas</span>
                <strong>{numero(loteSuperficie.hectareasAplicadas)} ha</strong>
                <small>Acumuladas</small>
              </article>
            </div>

            <div className="gs-superficie-uso">
              <div className="gs-superficie-uso-header">
                <div>
                  <span>USO DE LA CAPACIDAD</span>

                  <strong>
                    {numero(loteSuperficie.porcentajeAplicado, 1)}%
                  </strong>
                </div>

                <small>
                  {numero(loteSuperficie.hectareasAplicadas)} ha de{" "}
                  {numero(loteSuperficie.capacidadTotal)} ha
                </small>
              </div>

              <div className="gs-superficie-uso-barra">
                <div
                  className={loteSuperficie.bloqueado ? "agotada" : ""}
                  style={{
                    width: `${porcentaje(loteSuperficie.porcentajeAplicado)}%`,
                  }}
                />
              </div>
            </div>

            <div
              className={`gs-superficie-estado-panel ${
                loteSuperficie.bloqueado ? "agotada" : "disponible"
              }`}
            >
              <div className="gs-superficie-estado-panel-icon">
                {loteSuperficie.bloqueado ? "!" : "✓"}
              </div>

              <div>
                <strong>
                  {loteSuperficie.bloqueado
                    ? "Capacidad agotada"
                    : "El lote tiene superficie disponible"}
                </strong>

                <span>
                  {loteSuperficie.bloqueado
                    ? "Las nuevas salidas quedan bloqueadas hasta autorizar una ampliación."
                    : `${numero(
                        loteSuperficie.hectareasDisponibles,
                      )} ha todavía pueden ser utilizadas en nuevas aplicaciones.`}
                </span>
              </div>
            </div>

            <GestionCiclos
              lote={loteSuperficie}
              esSuperadmin={true}
              onActualizado={async () => {
                try {
                  const registros = await cargarLotes(fincaFiltro);

                  const loteActualizado = registros.find(
                    (lote) => String(lote.id) === String(loteSuperficie.id),
                  );

                  if (loteActualizado) {
                    setLoteSuperficie(loteActualizado);
                  }
                } catch (errorCarga) {
                  setError(
                    errorCarga.message ||
                      "No fue posible actualizar la superficie del lote.",
                  );
                }
              }}
            />

            {(() => {
              const solicitud = solicitudesPendientesPorLote.get(
                String(loteSuperficie.id),
              );

              if (!solicitud) {
                return null;
              }

              return (
                <div className="gs-superficie-solicitud">
                  <div className="gs-superficie-solicitud-icon">!</div>

                  <div className="gs-superficie-solicitud-info">
                    <span>SOLICITUD PENDIENTE</span>

                    <strong>
                      +{numero(solicitud.hectareasSolicitadas)} ha solicitadas
                    </strong>

                    <small>
                      Solicitada por {obtenerSolicitante(solicitud)}
                    </small>
                  </div>

                  <button
                    type="button"
                    className="gs-boton-revisar"
                    onClick={() => {
                      cerrarSuperficie();
                      abrirRevision(solicitud);
                    }}
                  >
                    Revisar
                    <span>→</span>
                  </button>
                </div>
              );
            })()}

            <div className="gs-superficie-admin-box">
              <div className="gs-superficie-admin-icon">+</div>

              <div>
                <span>ADMINISTRAR CAPACIDAD</span>

                <strong>Ampliar superficie del lote</strong>

                <small>
                  Autoriza hectáreas adicionales cuando la capacidad actual no
                  sea suficiente.
                </small>
              </div>

              <button
                type="button"
                className="gs-boton-ampliar-superficie"
                onClick={abrirAmpliacion}
              >
                Ampliar
                <span>+</span>
              </button>
            </div>

            <footer className="gs-modal-footer">
              <button
                type="button"
                className="gs-boton-cancelar"
                onClick={cerrarSuperficie}
              >
                Cerrar
              </button>
            </footer>
          </section>
        </div>
      )}

      {mostrarAmpliacion && (
        <div className="gs-modal-fondo gs-modal-fondo-secundario">
          <section className="gs-modal gs-modal-ampliacion">
            <header className="gs-modal-header">
              <div>
                <span className="gs-modal-eyebrow">AMPLIACIÓN DIRECTA</span>

                <h3>Ampliar superficie</h3>

                <p>
                  Autoriza directamente hectáreas adicionales para este lote.
                  Esta operación quedará registrada en la trazabilidad del
                  sistema.
                </p>
              </div>

              <button
                type="button"
                className="gs-modal-cerrar"
                onClick={cerrarAmpliacion}
                disabled={guardando}
              >
                ×
              </button>
            </header>

            <div className="gs-modal-lote">
              <div className="gs-modal-lote-icon">▥</div>

              <div>
                <span>{obtenerNombreFinca(loteSuperficie)}</span>

                <strong>Lote {loteSuperficie.nombre}</strong>
              </div>

              <div className="gs-modal-lote-area">
                <span>Disponible</span>

                <strong>
                  {numero(loteSuperficie.hectareasDisponibles)} ha
                </strong>
              </div>
            </div>

            <form
              className="gs-modal-form"
              onSubmit={ampliarSuperficieDirectamente}
            >
              <label className="gs-campo">
                Hectáreas adicionales *
                <div className="gs-input-sufijo">
                  <input
                    type="number"
                    min="0.0001"
                    max={Number(loteSuperficie?.areaNeta || 0)}
                    step="0.0001"
                    value={ampliacion.hectareas}
                    onChange={(evento) =>
                      setAmpliacion((actual) => ({
                        ...actual,
                        hectareas: evento.target.value,
                      }))
                    }
                    disabled={guardando}
                    required
                  />

                  <span>ha</span>
                </div>
              </label>

              <label className="gs-campo">
                Motivo de la ampliación *
                <textarea
                  value={ampliacion.motivo}
                  onChange={(evento) =>
                    setAmpliacion((actual) => ({
                      ...actual,
                      motivo: evento.target.value,
                    }))
                  }
                  maxLength={500}
                  rows={5}
                  placeholder="Indica por qué es necesario ampliar la superficie..."
                  disabled={guardando}
                  required
                />
                <small>{ampliacion.motivo.length}/500</small>
              </label>

              <footer className="gs-modal-footer">
                <button
                  type="button"
                  className="gs-boton-cancelar"
                  onClick={cerrarAmpliacion}
                  disabled={guardando}
                >
                  Cancelar
                </button>

                <button
                  type="submit"
                  className="gs-boton-confirmar"
                  disabled={guardando}
                >
                  {guardando ? "Autorizando..." : "✓ Autorizar ampliación"}
                </button>
              </footer>
            </form>
          </section>
        </div>
      )}
      {mostrarConfiguracionCiclo && (
        <div
          className="gs-modal-fondo gs-modal-fondo-ciclo"
          role="presentation"
          onMouseDown={(evento) => {
            if (evento.target === evento.currentTarget) {
              setMostrarConfiguracionCiclo(false);
            }
          }}
        >
          <form
            className="gs-modal gs-modal-configuracion-ciclo"
            onSubmit={guardarConfiguracionCiclo}
          >
            <header className="gs-modal-header">
              <div>
                <span className="gs-modal-eyebrow">CONFIGURACIÓN GENERAL</span>

                <h3>Configurar ciclo agrícola</h3>

                <p>
                  Define la duración predeterminada que tendrá un ciclo cuando
                  un lote registre su primera salida válida de herbicida.
                </p>
              </div>

              <button
                type="button"
                className="gs-modal-cerrar"
                onClick={() => setMostrarConfiguracionCiclo(false)}
                disabled={guardandoConfiguracionCiclo}
              >
                ×
              </button>
            </header>

            <div className="gs-ciclo-config-aviso">
              <div className="gs-ciclo-config-aviso-icon">i</div>

              <div>
                <strong>Configuración global</strong>

                <p>
                  Este valor se utilizará para iniciar nuevos ciclos. No
                  modifica los ciclos que ya están registrados en los lotes.
                </p>
              </div>
            </div>

            <div className="gs-ciclo-config-actual">
              <span>Duración configurada actualmente</span>

              <strong>
                {cargandoConfiguracionCiclo
                  ? "Consultando..."
                  : configuracionCiclo?.semanasPorDefecto
                    ? `${configuracionCiclo.semanasPorDefecto} semanas`
                    : "Sin configurar"}
              </strong>
            </div>

            <label className="gs-campo">
              Semanas predeterminadas del ciclo *
              <div className="gs-input-sufijo">
                <input
                  type="number"
                  min="1"
                  step="1"
                  value={semanasCiclo}
                  onChange={(evento) => setSemanasCiclo(evento.target.value)}
                  disabled={
                    cargandoConfiguracionCiclo || guardandoConfiguracionCiclo
                  }
                  required
                />

                <span>semanas</span>
              </div>
              <small>Debe ser un número entero mayor que 0.</small>
            </label>

            <footer className="gs-modal-footer">
              <button
                type="button"
                className="gs-boton-cancelar"
                onClick={() => setMostrarConfiguracionCiclo(false)}
                disabled={guardandoConfiguracionCiclo}
              >
                Cancelar
              </button>

              <button
                type="submit"
                className="gs-boton-confirmar"
                disabled={
                  cargandoConfiguracionCiclo || guardandoConfiguracionCiclo
                }
              >
                {guardandoConfiguracionCiclo
                  ? "Guardando..."
                  : "Guardar configuración"}
              </button>
            </footer>
          </form>
        </div>
      )}
    </section>
  );
}
