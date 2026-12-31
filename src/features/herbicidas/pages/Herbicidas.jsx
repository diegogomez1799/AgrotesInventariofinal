import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { useNavigate } from "react-router-dom";

import "./Herbicidas.css";

import FormularioMovimiento from "../components/FormularioMovimiento";

import UsuariosHerbicidas from "../components/UsuariosHerbicidas";

import FincasLotes from "../components/FincasLotes";

import CatalogoHerbicidas from "./CatalogoHerbicidas";

import GestionSuperficie from "../components/GestionSuperficie";
import ObservacionesHerbicidas from "../components/ObservacionesHerbicidas";

import RectificarMovimiento from "../components/RectificarMovimiento";
import InformesMovimientos from "../components/InformesMovimientos";

import logoAgrotes from "../../../assets/images/logo-agrotes.png";
import bananito from "../../../assets/images/bananito.png";
const API = "/api/herbicidas";

const MENU = [
  { id: "resumen", icono: "▦", nombre: "Resumen" },
  { id: "existencias", icono: "▤", nombre: "Existencias" },
  { id: "movimientos", icono: "⇄", nombre: "Movimientos" },
  { id: "alertas", icono: "♧", nombre: "Alertas" },
  { id: "observaciones", icono: "▤", nombre: "Observaciones" },
  { id: "usuarios", icono: "♙", nombre: "Almacenistas" },
  { id: "fincas-lotes", icono: "⌂", nombre: "Fincas y lotes" },
  {
    id: "gestion-superficie",
    icono: "▥",
    nombre: "Gestión de superficie",
  },
  { id: "catalogo", icono: "✳", nombre: "Catálogo de herbicidas" },
];

function obtenerNombre(usuario) {
  return usuario?.nombre || usuario?.usuario || "Usuario";
}

function obtenerNombreHerbicida(item) {
  return item?.herbicida?.nombre || item?.nombre || "Sin nombre";
}

function obtenerCodigoHerbicida(item) {
  return item?.herbicida?.codigo || item?.codigo || "—";
}

function obtenerUnidad(item) {
  return item?.herbicida?.unidadMedida || item?.unidadMedida || "CC";
}

function obtenerStock(item) {
  return (
    item?.stockActual ??
    item?.stock ??
    item?.existencia ??
    item?.stockResultante ??
    0
  );
}

function obtenerTipoMovimiento(item) {
  return item?.tipoMovimiento || item?.tipo || "—";
}

function obtenerCantidadMovimiento(item) {
  return item?.cantidad ?? 0;
}

function formatearNumero(valor) {
  const numero = Number(valor);

  if (!Number.isFinite(numero)) return "—";

  return numero.toLocaleString("es-CO", {
    maximumFractionDigits: 0,
  });
}

function formatearHectareas(valor) {
  if (valor === null || valor === undefined || valor === "") return "—";
  const numero = Number(valor);

  if (!Number.isFinite(numero)) return "—";

  return numero.toLocaleString("es-CO", {
    maximumFractionDigits: 2,
  });
}

function formatearFecha(valor) {
  if (!valor) return "—";

  const fecha = new Date(valor);

  if (Number.isNaN(fecha.getTime())) return "—";

  return fecha.toLocaleString("es-CO", {
    dateStyle: "short",
    timeStyle: "short",
  });
}

function formatearCantidadAlerta(valor) {
  // Normaliza valores decimales que llegan de la API con ceros de relleno.
  const numero = Number(
    typeof valor === "string" ? valor.trim().replace(",", ".") : valor,
  );

  if (!Number.isFinite(numero)) {
    return "—";
  }

  return new Intl.NumberFormat("es-CO", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(numero);
}

function obtenerTipoAlerta(item) {
  return item?.irregularidad?.tipo || "CONSUMO";
}

function obtenerMovimientoAlerta(item) {
  return item?.irregularidad?.movimiento || {};
}

function obtenerOperativoAlerta(item) {
  const movimiento = obtenerMovimientoAlerta(item);

  return (
    movimiento?.nombreOperativo ||
    movimiento?.operativo ||
    movimiento?.registradoPor?.nombre ||
    movimiento?.registradoPor?.usuario ||
    "—"
  );
}

function obtenerValorReferenciaAlerta(item) {
  return item?.irregularidad?.valorReferencia;
}

function obtenerValorRegistradoAlerta(item) {
  return item?.irregularidad?.valorRegistrado;
}

function obtenerDiferenciaAlerta(item) {
  return item?.irregularidad?.diferencia;
}

function obtenerDescripcionAlerta(item) {
  return (
    item?.irregularidad?.descripcion ||
    item?.mensaje ||
    "Revisa la irregularidad asociada."
  );
}

function obtenerObservacionAlerta(item) {
  return item?.irregularidad?.movimiento?.observacion?.trim() || "";
}

function obtenerNombreTipoAlerta(tipo) {
  if (tipo === "CONSUMO") {
    return "Consumo superior al recomendado";
  }

  if (tipo === "SUPERFICIE") {
    return "Área aplicada superior al área neta";
  }

  return "Irregularidad detectada";
}

function obtenerFechaMovimiento(item) {
  return (
    item?.fechaMovimiento ||
    item?.fecha ||
    item?.createdAt ||
    item?.fechaCreacion
  );
}

function obtenerFinca(item) {
  return item?.finca?.nombre || "—";
}

function obtenerLote(item) {
  return item?.lote?.nombre || "—";
}

function extraerLista(resultado) {
  if (Array.isArray(resultado?.datos)) {
    return resultado.datos;
  }

  if (Array.isArray(resultado?.datos?.movimientos)) {
    return resultado.datos.movimientos;
  }

  if (Array.isArray(resultado?.datos?.datos)) {
    return resultado.datos.datos;
  }

  return [];
}

async function consultarAPI(ruta, token, signal) {
  const respuesta = await fetch(`${API}${ruta}`, {
    method: "GET",
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/json",
    },
    signal,
  });

  const resultado = await respuesta.json().catch(() => ({}));

  if (!respuesta.ok || resultado.ok === false) {
    throw new Error(resultado.mensaje || `No fue posible consultar ${ruta}.`);
  }

  return resultado;
}

function Herbicidas() {
  const navigate = useNavigate();

  const [usuario, setUsuario] = useState(null);
  const [seccion, setSeccion] = useState("resumen");
  const [pestanaAlertas, setPestanaAlertas] = useState("alertas");

  const [existencias, setExistencias] = useState([]);
  const [movimientos, setMovimientos] = useState([]);
  const [notificaciones, setNotificaciones] = useState([]);

  const [cargando, setCargando] = useState(true);
  const [cargandoMovimientos, setCargandoMovimientos] = useState(false);
  const solicitudMovimientosRef = useRef(0);
  const abortarMovimientosRef = useRef(null);
  const [error, setError] = useState("");
  const [actualizado, setActualizado] = useState(null);
  const [movimientoRectificar, setMovimientoRectificar] = useState(null);
  const [mostrarInformeMovimientos, setMostrarInformeMovimientos] =
    useState(false);

  const [paginacionMovimientos, setPaginacionMovimientos] = useState({
    pagina: 1,
    limite: 25,
    total: 0,
    totalPaginas: 1,
  });

  const [filtrosMovimientos, setFiltrosMovimientos] = useState({
    desde: "",
    hasta: "",
    herbicidaId: "",
    fincaId: "",
    loteId: "",
    tipoMovimiento: "",
    registradoPorId: "",
  });

  const [opcionesMovimientos, setOpcionesMovimientos] = useState({
    herbicidas: [],
    fincas: [],
    lotes: [],
    usuarios: [],
  });

  const [mostrarFormularioMovimiento, setMostrarFormularioMovimiento] =
    useState(false);

  const esSuperadmin = usuario?.rol === "SUPERADMIN";

  const puedeRegistrarMovimiento =
    usuario?.rol === "SUPERADMIN" || usuario?.rol === "ALMACENISTA";

  const cerrarSesion = useCallback(() => {
    localStorage.removeItem("herbicidas_token");
    localStorage.removeItem("herbicidas_usuario");

    navigate("/herbicidas/login", { replace: true });
  }, [navigate]);

  /*
   * Carga únicamente los movimientos.
   * La paginación es REAL: el servidor devuelve máximo 25 registros.
   */
  const cargarMovimientos = useCallback(
    async (paginaSolicitada = 1, filtros = filtrosMovimientos) => {
      const token = localStorage.getItem("herbicidas_token");

      if (!token) {
        cerrarSesion();
        return;
      }

      // Cancelar la petición anterior si todavía está pendiente
      if (abortarMovimientosRef.current) {
        abortarMovimientosRef.current.abort();
      }

      const controller = new AbortController();
      abortarMovimientosRef.current = controller;

      const solicitudActual = ++solicitudMovimientosRef.current;

      setCargandoMovimientos(true);

      try {
        const parametros = new URLSearchParams();

        parametros.set("pagina", String(paginaSolicitada));
        parametros.set("limite", "25");

        if (filtros.desde) {
          parametros.set("desde", filtros.desde);
        }

        if (filtros.hasta) {
          parametros.set("hasta", filtros.hasta);
        }

        if (filtros.herbicidaId) {
          parametros.set("herbicidaId", filtros.herbicidaId);
        }

        if (filtros.fincaId) {
          parametros.set("fincaId", filtros.fincaId);
        }

        if (filtros.loteId) {
          parametros.set("loteId", filtros.loteId);
        }

        if (filtros.tipoMovimiento) {
          parametros.set("tipoMovimiento", filtros.tipoMovimiento);
        }

        if (filtros.registradoPorId) {
          parametros.set("registradoPorId", filtros.registradoPorId);
        }

        const resultado = await consultarAPI(
          `/movimientos?${parametros.toString()}`,
          token,
          controller.signal,
        );

        // Si existe una búsqueda posterior, ignoramos esta respuesta
        if (solicitudActual !== solicitudMovimientosRef.current) {
          return;
        }

        const datosMovimientos = extraerLista(resultado);

        setMovimientos(datosMovimientos);

        setPaginacionMovimientos(
          resultado?.datos?.paginacion || {
            pagina: paginaSolicitada,
            limite: 25,
            total: datosMovimientos.length,
            totalPaginas: 1,
          },
        );

        setError("");
      } catch (errorConsulta) {
        // Es normal cuando cambiamos rápidamente de filtro
        if (errorConsulta?.name === "AbortError") {
          return;
        }

        if (solicitudActual !== solicitudMovimientosRef.current) {
          return;
        }

        const mensaje = errorConsulta.message || "";

        if (
          mensaje.includes("Sesión") ||
          mensaje.includes("sesión") ||
          mensaje.includes("desactivada") ||
          mensaje.includes("No autorizado")
        ) {
          cerrarSesion();
          return;
        }

        setMovimientos([]);

        setPaginacionMovimientos({
          pagina: 1,
          limite: 25,
          total: 0,
          totalPaginas: 1,
        });

        setError(mensaje || "No fue posible cargar los movimientos.");
      } finally {
        if (solicitudActual === solicitudMovimientosRef.current) {
          setCargandoMovimientos(false);
        }
      }
    },
    [cerrarSesion, filtrosMovimientos],
  );
  /*
   * Carga las opciones que alimentan los filtros.
   */
  const cargarOpcionesMovimientos = useCallback(async () => {
    const token = localStorage.getItem("herbicidas_token");

    if (!token) {
      cerrarSesion();
      return;
    }

    try {
      const resultado = await consultarAPI("/movimientos/opciones", token);

      const opciones = resultado?.datos || {};

      setOpcionesMovimientos({
        herbicidas: Array.isArray(opciones.herbicidas)
          ? opciones.herbicidas
          : [],
        fincas: Array.isArray(opciones.fincas) ? opciones.fincas : [],
        lotes: Array.isArray(opciones.lotes) ? opciones.lotes : [],
        usuarios: Array.isArray(opciones.usuarios) ? opciones.usuarios : [],
      });
    } catch (errorConsulta) {
      const mensaje = errorConsulta.message || "";

      if (
        mensaje.includes("Sesión") ||
        mensaje.includes("sesión") ||
        mensaje.includes("desactivada") ||
        mensaje.includes("No autorizado")
      ) {
        cerrarSesion();
        return;
      }

      setError(mensaje || "No fue posible cargar las opciones de filtros.");
    }
  }, [cerrarSesion]);

  /*
   * Carga sesión, existencias y alertas.
   */
  const cargarDatos = useCallback(async () => {
    const token = localStorage.getItem("herbicidas_token");
    const usuarioGuardado = localStorage.getItem("herbicidas_usuario");

    if (!token || !usuarioGuardado) {
      cerrarSesion();
      return;
    }

    let usuarioActual;

    try {
      usuarioActual = JSON.parse(usuarioGuardado);
    } catch {
      cerrarSesion();
      return;
    }

    setUsuario(usuarioActual);
    setCargando(true);
    setError("");

    try {
      const sesion = await consultarAPI("/sesion", token);

      if (
        sesion.usuario?.id &&
        String(sesion.usuario.id) !== String(usuarioActual.id)
      ) {
        cerrarSesion();
        return;
      }

      // La sesión del backend es la fuente de verdad.
      const usuarioServidor = sesion.usuario;

      if (
        !usuarioServidor?.id ||
        String(usuarioServidor.id) !== String(usuarioActual.id)
      ) {
        cerrarSesion();
        return;
      }

      usuarioActual = {
        ...usuarioActual,
        ...usuarioServidor,
      };

      localStorage.setItem("herbicidas_usuario", JSON.stringify(usuarioActual));

      setUsuario(usuarioActual);

      const peticiones = await Promise.allSettled([
        consultarAPI("/existencias", token),

        ...(usuarioActual.rol === "SUPERADMIN"
          ? [consultarAPI("/notificaciones?soloNoLeidas=true", token)]
          : []),
      ]);

      const errores = [];

      if (peticiones[0].status === "fulfilled") {
        setExistencias(extraerLista(peticiones[0].value));
      } else {
        setExistencias([]);
        errores.push("No fue posible cargar las existencias.");
      }

      if (usuarioActual.rol === "SUPERADMIN") {
        const resultadoAlertas = peticiones[1];

        if (resultadoAlertas.status === "fulfilled") {
          setNotificaciones(extraerLista(resultadoAlertas.value));
        } else {
          setNotificaciones([]);
          errores.push("No fue posible cargar las alertas.");
        }
      } else {
        setNotificaciones([]);
      }

      setError(errores.join(" "));
      setActualizado(new Date());

      // Cargar únicamente las opciones de los filtros.
      // Los movimientos se cargan exclusivamente
      // mediante el useEffect de movimientos.
      await cargarOpcionesMovimientos();
    } catch (errorConsulta) {
      const mensaje = errorConsulta.message || "";

      if (
        mensaje.includes("Sesión") ||
        mensaje.includes("sesión") ||
        mensaje.includes("desactivada") ||
        mensaje.includes("No autorizado")
      ) {
        cerrarSesion();
        return;
      }

      setError(mensaje || "No fue posible conectar con el servidor.");
    } finally {
      setCargando(false);
    }
  }, [cerrarSesion, cargarOpcionesMovimientos]);

  const marcarNotificacionLeida = useCallback(
    async (notificacionId) => {
      const token = localStorage.getItem("herbicidas_token");

      if (!token) {
        cerrarSesion();
        return;
      }

      try {
        const respuesta = await fetch(
          `${API}/notificaciones/${notificacionId}/leida`,
          {
            method: "PATCH",
            headers: {
              Authorization: `Bearer ${token}`,
              Accept: "application/json",
            },
          },
        );

        const resultado = await respuesta.json().catch(() => ({}));

        if (!respuesta.ok || resultado.ok === false) {
          throw new Error(
            resultado.mensaje || "No fue posible marcar la alerta como leída.",
          );
        }

        setNotificaciones((actuales) =>
          actuales.filter(
            (notificacion) =>
              String(notificacion.id) !== String(notificacionId),
          ),
        );
      } catch (errorConsulta) {
        const mensaje =
          errorConsulta.message ||
          "No fue posible marcar la alerta como leída.";

        if (
          mensaje.includes("Sesión") ||
          mensaje.includes("sesión") ||
          mensaje.includes("desactivada") ||
          mensaje.includes("No autorizado")
        ) {
          cerrarSesion();
          return;
        }

        setError(mensaje);
      }
    },
    [cerrarSesion],
  );

  useEffect(() => {
    cargarDatos();
  }, [cargarDatos]);

  /*
   * Cuando cambia de página se consulta nuevamente el servidor.
   *
   * No hacemos esta carga en el resumen porque cargarDatos()
   * ya trae la primera página.
   */
  useEffect(() => {
    if (seccion === "movimientos" && !mostrarFormularioMovimiento) {
      cargarMovimientos(paginacionMovimientos.pagina, filtrosMovimientos);
    }
  }, [
    seccion,
    mostrarFormularioMovimiento,
    paginacionMovimientos.pagina,
    filtrosMovimientos,
    cargarMovimientos,
  ]);

  /*
   * Lotes disponibles según la finca seleccionada.
   */
  const lotesFiltrados = useMemo(() => {
    if (!filtrosMovimientos.fincaId) {
      return opcionesMovimientos.lotes;
    }

    return opcionesMovimientos.lotes.filter(
      (lote) => String(lote.fincaId) === String(filtrosMovimientos.fincaId),
    );
  }, [opcionesMovimientos.lotes, filtrosMovimientos.fincaId]);

  const movimientosRecientes = useMemo(() => {
    return [...movimientos]
      .sort((a, b) => {
        const fechaA = new Date(obtenerFechaMovimiento(a) || 0).getTime();

        const fechaB = new Date(obtenerFechaMovimiento(b) || 0).getTime();

        return fechaB - fechaA;
      })
      .slice(0, 8);
  }, [movimientos]);

  const totalHerbicidas = existencias.length;

  const totalStock = useMemo(() => {
    return existencias.reduce((total, item) => {
      const cantidad = Number(obtenerStock(item));

      return total + (Number.isFinite(cantidad) ? cantidad : 0);
    }, 0);
  }, [existencias]);

  const totalSalidas = useMemo(() => {
    return movimientos.filter(
      (item) => obtenerTipoMovimiento(item) === "SALIDA",
    ).length;
  }, [movimientos]);

  const tituloSeccion =
    MENU.find((item) => item.id === seccion)?.nombre || "Resumen";

  /*
   * Cambiar de sección.
   */
  const cambiarSeccion = (nuevaSeccion) => {
    setSeccion(nuevaSeccion);
    setMostrarFormularioMovimiento(false);

    if (nuevaSeccion === "movimientos") {
      setPaginacionMovimientos((actual) => ({
        ...actual,
        pagina: 1,
      }));
    }
  };

  /*
   * Cambiar un filtro.
   */
  const cambiarFiltroMovimiento = (campo, valor) => {
    setFiltrosMovimientos((actual) => {
      const nuevosFiltros = {
        ...actual,
        [campo]: valor,
      };

      // Si cambia la finca, el lote seleccionado puede dejar de pertenecerle
      if (campo === "fincaId" && actual.loteId) {
        const lotePerteneceAFinca = opcionesMovimientos.lotes.some(
          (lote) =>
            String(lote.id) === String(actual.loteId) &&
            String(lote.fincaId) === String(valor),
        );

        if (!lotePerteneceAFinca) {
          nuevosFiltros.loteId = "";
        }
      }

      return nuevosFiltros;
    });

    setPaginacionMovimientos((actual) => ({
      ...actual,
      pagina: 1,
    }));
  };

  /*
   * Limpiar todos los filtros.
   */
  const limpiarFiltrosMovimientos = () => {
    const filtrosLimpios = {
      desde: "",
      hasta: "",
      herbicidaId: "",
      fincaId: "",
      loteId: "",
      tipoMovimiento: "",
      registradoPorId: "",
    };

    setFiltrosMovimientos(filtrosLimpios);

    setPaginacionMovimientos((actual) => ({
      ...actual,
      pagina: 1,
    }));
  };

  /*
   * Cambiar página.
   */
  const cambiarPaginaMovimientos = (nuevaPagina) => {
    const totalPaginas = paginacionMovimientos.totalPaginas || 1;

    if (
      nuevaPagina < 1 ||
      nuevaPagina > totalPaginas ||
      nuevaPagina === paginacionMovimientos.pagina
    ) {
      return;
    }

    setPaginacionMovimientos((actual) => ({
      ...actual,
      pagina: nuevaPagina,
    }));
  };

  /*
   * Se ejecuta después de registrar un movimiento.
   */
  const finalizarRegistro = async () => {
    // Actualizar los datos del módulo sin cerrar el formulario ni cambiar de sección.
    await cargarDatos();
  };

  const finalizarRectificacion = async () => {
    setMovimientoRectificar(null);

    await cargarMovimientos(paginacionMovimientos.pagina, filtrosMovimientos);

    await cargarDatos();
  };

  return (
    <div className="herbicidas-layout">
      <aside className="herbicidas-sidebar">
        <div className="herbicidas-brand">
          <div className="herbicidas-brand-icon">
            <img src={logoAgrotes} alt="Logo Agrotes" />
          </div>

          <div>
            <strong>AGROTES</strong>
            <span>HERBICIDAS</span>
          </div>
        </div>

        <div className="herbicidas-menu-label">MENÚ PRINCIPAL</div>

        <nav className="herbicidas-nav" aria-label="Menú de Herbicidas">
          {MENU.filter(
            (item) =>
              (item.id !== "alertas" || esSuperadmin) &&
              (item.id !== "usuarios" || esSuperadmin) &&
              (item.id !== "fincas-lotes" || esSuperadmin) &&
              (item.id !== "gestion-superficie" || esSuperadmin) &&
              (item.id !== "observaciones" || !esSuperadmin) &&
              (item.id !== "catalogo" || esSuperadmin),
          ).map((item) => (
            <button
              type="button"
              key={item.id}
              className={`herbicidas-nav-item ${
                seccion === item.id ? "activo" : ""
              }`}
              onClick={() => cambiarSeccion(item.id)}
            >
              <span className="herbicidas-nav-icon">{item.icono}</span>

              <span>{item.nombre}</span>

              {item.id === "alertas" && notificaciones.length > 0 && (
                <span className="herbicidas-nav-badge">
                  {notificaciones.length}
                </span>
              )}
            </button>
          ))}
        </nav>

        <div className="herbicidas-sidebar-footer">
          <div className="herbicidas-avatar">
            {obtenerNombre(usuario).charAt(0).toUpperCase()}
          </div>

          <div className="herbicidas-user-info">
            <strong>{obtenerNombre(usuario)}</strong>

            <span>
              {usuario?.rol === "SUPERADMIN"
                ? "Superadministrador · Acceso global"
                : usuario?.rol === "ADMINISTRADOR"
                  ? "Administrador"
                  : "Almacenista"}
            </span>

            {usuario?.rol !== "SUPERADMIN" && (
              <span>Finca: {usuario?.fincaNombre || "Sin finca asignada"}</span>
            )}
          </div>

          <button
            type="button"
            className="herbicidas-logout"
            onClick={cerrarSesion}
            title="Cerrar sesión de Herbicidas"
            aria-label="Cerrar sesión de Herbicidas"
          >
            ↗
          </button>
        </div>
      </aside>

      <main className="herbicidas-main">
        <header className="herbicidas-topbar">
          <div>
            <div className="herbicidas-breadcrumb">
              AGROTES <span>/</span> HERBICIDAS
            </div>

            <h1>
              {mostrarFormularioMovimiento
                ? "Registrar movimiento"
                : tituloSeccion}
            </h1>

            <p>Control de existencias y movimientos de herbicidas.</p>
          </div>

          <button
            type="button"
            className="herbicidas-refresh"
            onClick={cargarDatos}
            disabled={cargando || mostrarFormularioMovimiento}
          >
            <span className={cargando ? "herbicidas-spin" : ""}>↻</span>

            {cargando ? "Actualizando..." : "Actualizar"}
          </button>
        </header>

        {error && (
          <div className="herbicidas-alerta-error" role="alert">
            <strong>No se pudieron cargar todos los datos.</strong>

            <span>{error}</span>

            <button type="button" onClick={cargarDatos}>
              Reintentar
            </button>
          </div>
        )}

        {seccion === "resumen" && (
          <>
            <section className="herbicidas-welcome">
              <div>
                <span className="herbicidas-eyebrow">PANEL DE CONTROL</span>

                <h2>Hola, {obtenerNombre(usuario)}</h2>

                <p>
                  Consulta el inventario y revisa la actividad registrada en el
                  módulo.
                </p>
              </div>

              <div className="herbicidas-welcome-mascot">
                <img src={bananito} alt="Bananito saludando" />
              </div>
            </section>

            <section className="herbicidas-stats">
              <article className="herbicidas-stat-card">
                <div className="herbicidas-stat-top">
                  <span>Herbicidas activos</span>
                  <span className="herbicidas-stat-icon verde">✳</span>
                </div>

                <strong>
                  {cargando ? "…" : formatearNumero(totalHerbicidas)}
                </strong>

                <p>Referencias disponibles en el catálogo</p>
              </article>

              <article className="herbicidas-stat-card">
                <div className="herbicidas-stat-top">
                  <span>Existencias acumuladas</span>
                  <span className="herbicidas-stat-icon azul">▤</span>
                </div>

                <strong>{cargando ? "…" : formatearNumero(totalStock)}</strong>

                <p>
                  Suma de cantidades registradas; las unidades pueden variar.
                </p>
              </article>

              <article className="herbicidas-stat-card">
                <div className="herbicidas-stat-top">
                  <span>Movimientos cargados</span>
                  <span className="herbicidas-stat-icon morado">⇄</span>
                </div>

                <strong>
                  {cargando
                    ? "…"
                    : formatearNumero(paginacionMovimientos.total)}
                </strong>

                <p>{totalSalidas} salidas entre los movimientos consultados.</p>
              </article>

              {esSuperadmin && (
                <article className="herbicidas-stat-card">
                  <div className="herbicidas-stat-top">
                    <span>Alertas sin leer</span>

                    <span className="herbicidas-stat-icon naranja">!</span>
                  </div>

                  <strong>
                    {cargando ? "…" : formatearNumero(notificaciones.length)}
                  </strong>

                  <p>Notificaciones pendientes de consulta</p>
                </article>
              )}
            </section>

            <section className="herbicidas-panel">
              <div className="herbicidas-panel-header">
                <div>
                  <h2>Existencias actuales</h2>

                  <p>Stock calculado a partir de los movimientos.</p>
                </div>

                <button
                  type="button"
                  className="herbicidas-text-button"
                  onClick={() => cambiarSeccion("existencias")}
                >
                  Ver existencias <span>→</span>
                </button>
              </div>

              <TablaExistencias
                datos={existencias.slice(0, 6)}
                cargando={cargando}
              />
            </section>

            <section className="herbicidas-panel">
              <div className="herbicidas-panel-header">
                <div>
                  <h2>Últimos movimientos</h2>

                  <p>Actividad reciente registrada en el sistema.</p>
                </div>

                <button
                  type="button"
                  className="herbicidas-text-button"
                  onClick={() => cambiarSeccion("movimientos")}
                >
                  Ver movimientos <span>→</span>
                </button>
              </div>

              <TablaMovimientos
                datos={movimientosRecientes.slice(0, 5)}
                cargando={cargandoMovimientos}
              />
            </section>
          </>
        )}

        {seccion === "existencias" && (
          <section className="herbicidas-panel">
            <div className="herbicidas-panel-header">
              <div>
                <h2>Existencias de herbicidas</h2>

                <p>
                  Las cantidades se calculan desde el historial de movimientos.
                </p>
              </div>
            </div>

            <TablaExistencias datos={existencias} cargando={cargando} />
          </section>
        )}

        {seccion === "movimientos" && (
          <>
            {!mostrarFormularioMovimiento ? (
              <section className="herbicidas-panel">
                <div className="herbicidas-panel-header">
                  <div>
                    <h2>Historial de movimientos</h2>

                    <p>Entradas, salidas y ajustes registrados.</p>
                  </div>

                  <div className="herbicidas-acciones-movimientos">
                    <button
                      type="button"
                      className="herbicidas-boton-informe"
                      onClick={() => setMostrarInformeMovimientos(true)}
                    >
                      Generar informe
                    </button>

                    {puedeRegistrarMovimiento && (
                      <button
                        type="button"
                        className="herbicidas-boton-primario"
                        onClick={() => setMostrarFormularioMovimiento(true)}
                      >
                        + Registrar movimiento
                      </button>
                    )}
                  </div>
                </div>

                <FiltrosMovimientos
                  filtros={filtrosMovimientos}
                  opciones={opcionesMovimientos}
                  lotesFiltrados={lotesFiltrados}
                  onChange={cambiarFiltroMovimiento}
                  onLimpiar={limpiarFiltrosMovimientos}
                />

                <TablaMovimientos
                  datos={movimientos}
                  cargando={cargandoMovimientos}
                  esSuperadmin={esSuperadmin}
                  onRectificar={setMovimientoRectificar}
                />

                {!cargandoMovimientos && paginacionMovimientos.total > 0 && (
                  <PaginacionMovimientos
                    paginacion={paginacionMovimientos}
                    onChange={cambiarPaginaMovimientos}
                  />
                )}
              </section>
            ) : (
              <FormularioMovimiento
                onCancel={() => setMostrarFormularioMovimiento(false)}
                onSuccess={finalizarRegistro}
              />
            )}
          </>
        )}

        {seccion === "alertas" && esSuperadmin && (
          <section className="herbicidas-panel">
            <div className="herbicidas-alertas-pestanas">
              <button
                type="button"
                className={`herbicidas-alertas-pestana ${
                  pestanaAlertas === "alertas" ? "activo" : ""
                }`}
                onClick={() => setPestanaAlertas("alertas")}
              >
                <span>♧</span>
                Alertas
                {notificaciones.length > 0 && (
                  <span className="herbicidas-alertas-pestana-badge">
                    {notificaciones.length}
                  </span>
                )}
              </button>

              <button
                type="button"
                className={`herbicidas-alertas-pestana ${
                  pestanaAlertas === "observaciones" ? "activo" : ""
                }`}
                onClick={() => setPestanaAlertas("observaciones")}
              >
                <span>▤</span>
                Observaciones
              </button>
            </div>

            {pestanaAlertas === "alertas" && (
              <section className="herbicidas-alertas-panel">
                <div className="herbicidas-alertas-header">
                  <div>
                    <span className="herbicidas-eyebrow">
                      CENTRO DE CONTROL
                    </span>
                    <h2>Alertas</h2>
                    <p>
                      Irregularidades detectadas durante la operación de
                      herbicidas.
                    </p>
                  </div>

                  <div className="herbicidas-alertas-contador">
                    <strong>{notificaciones.length}</strong>
                    <span>pendientes</span>
                  </div>
                </div>

                {cargando ? (
                  <EstadoTabla texto="Cargando alertas..." />
                ) : notificaciones.length === 0 ? (
                  <div className="herbicidas-alertas-vacio">
                    <div className="herbicidas-alertas-vacio-icon">✓</div>
                    <strong>No hay alertas pendientes</strong>
                    <p>
                      Todas las irregularidades detectadas han sido revisadas.
                    </p>
                  </div>
                ) : (
                  <div className="herbicidas-alertas-lista">
                    {notificaciones.map((item) => {
                      const tipo = obtenerTipoAlerta(item);
                      const movimiento = obtenerMovimientoAlerta(item);
                      const observacion = obtenerObservacionAlerta(item);

                      const nombreHerbicida =
                        movimiento?.herbicida?.nombre ||
                        "Herbicida no identificado";

                      const codigoHerbicida =
                        movimiento?.herbicida?.codigo || "";
                      const nombreFinca = movimiento?.finca?.nombre || "—";
                      const nombreLote = movimiento?.lote?.nombre || "—";
                      const operativo = obtenerOperativoAlerta(item);

                      const referencia = obtenerValorReferenciaAlerta(item);
                      const registrado = obtenerValorRegistradoAlerta(item);
                      const diferencia = obtenerDiferenciaAlerta(item);

                      return (
                        <article
                          className={`herbicidas-notificacion ${
                            item.leida
                              ? "herbicidas-notificacion-leida"
                              : "herbicidas-notificacion-pendiente"
                          }`}
                          key={String(item.id)}
                        >
                          <div className="herbicidas-notificacion-top">
                            <div className="herbicidas-notificacion-identidad">
                              <span
                                className={`herbicidas-notificacion-icon ${
                                  tipo === "CONSUMO" ? "consumo" : "superficie"
                                }`}
                              >
                                {tipo === "CONSUMO" ? "!" : "⌁"}
                              </span>

                              <div>
                                <span
                                  className={`herbicidas-alerta-tipo ${
                                    tipo === "CONSUMO"
                                      ? "consumo"
                                      : "superficie"
                                  }`}
                                >
                                  {tipo}
                                </span>
                                <h3>{obtenerNombreTipoAlerta(tipo)}</h3>
                              </div>
                            </div>

                            <span
                              className={`herbicidas-alerta-estado ${
                                item.leida ? "leida" : "pendiente"
                              }`}
                            >
                              <span className="herbicidas-alerta-estado-punto" />
                              {item.leida ? "LEÍDA" : "PENDIENTE"}
                            </span>
                          </div>

                          <div className="herbicidas-notificacion-contenido">
                            <div className="herbicidas-notificacion-herbicida">
                              <strong>{nombreHerbicida}</strong>
                              {codigoHerbicida && (
                                <span>{codigoHerbicida}</span>
                              )}
                            </div>

                            <p className="herbicidas-notificacion-descripcion">
                              {obtenerDescripcionAlerta(item)}
                            </p>

                            {observacion && (
                              <div className="herbicidas-notificacion-observacion">
                                <span>OBSERVACIÓN DEL OPERATIVO</span>
                                <p>{observacion}</p>
                              </div>
                            )}

                            <div className="herbicidas-alerta-metricas">
                              <div className="herbicidas-alerta-metrica">
                                <span>REFERENCIA</span>
                                <strong>
                                  {formatearCantidadAlerta(referencia)}{" "}
                                  {tipo === "CONSUMO" ? "CC" : "ha"}
                                </strong>
                              </div>

                              <div className="herbicidas-alerta-metrica">
                                <span>REGISTRADO</span>
                                <strong>
                                  {formatearCantidadAlerta(registrado)}{" "}
                                  {tipo === "CONSUMO" ? "CC" : "ha"}
                                </strong>
                              </div>

                              <div className="herbicidas-alerta-metrica diferencia">
                                <span>EXCESO</span>
                                <strong>
                                  +{formatearCantidadAlerta(diferencia)}{" "}
                                  {tipo === "CONSUMO" ? "CC" : "ha"}
                                </strong>
                              </div>
                            </div>

                            <div className="herbicidas-alerta-contexto">
                              <div>
                                <span>FINCA</span>
                                <strong>{nombreFinca}</strong>
                              </div>

                              <div>
                                <span>LOTE</span>
                                <strong>{nombreLote}</strong>
                              </div>

                              <div>
                                <span>OPERATIVO</span>
                                <strong>{operativo}</strong>
                              </div>
                            </div>
                          </div>

                          <div className="herbicidas-notificacion-footer">
                            <span>{formatearFecha(item.fechaCreacion)}</span>

                            {!item.leida && (
                              <button
                                type="button"
                                className="herbicidas-alerta-marcar"
                                onClick={() => marcarNotificacionLeida(item.id)}
                              >
                                <span>✓</span>
                                Marcar como leída
                              </button>
                            )}
                          </div>
                        </article>
                      );
                    })}
                  </div>
                )}
              </section>
            )}

            {pestanaAlertas === "observaciones" && (
              <ObservacionesHerbicidas usuario={usuario} />
            )}
          </section>
        )}

        {seccion === "observaciones" && !esSuperadmin && (
          <section className="herbicidas-panel">
            <ObservacionesHerbicidas usuario={usuario} />
          </section>
        )}

        {seccion === "usuarios" && esSuperadmin && <UsuariosHerbicidas />}

        {seccion === "fincas-lotes" && esSuperadmin && <FincasLotes />}

        {seccion === "gestion-superficie" && esSuperadmin && (
          <GestionSuperficie />
        )}

        {seccion === "catalogo" && esSuperadmin && <CatalogoHerbicidas />}
        {seccion === "movimientos" && mostrarInformeMovimientos && (
          <InformesMovimientos
            filtros={filtrosMovimientos}
            opciones={opcionesMovimientos}
            onCerrar={() => setMostrarInformeMovimientos(false)}
          />
        )}

        <footer className="herbicidas-footer">
          <span>AGROTES · Módulo de Herbicidas</span>

          <span>
            {actualizado
              ? `Última consulta: ${actualizado.toLocaleTimeString("es-CO")}`
              : "Esperando datos del servidor"}
          </span>
        </footer>
      </main>
      {esSuperadmin && movimientoRectificar && (
        <RectificarMovimiento
          movimiento={movimientoRectificar}
          opciones={opcionesMovimientos}
          onCancel={() => setMovimientoRectificar(null)}
          onSuccess={finalizarRectificacion}
        />
      )}
    </div>
  );
}

function EstadoTabla({ texto }) {
  return <div className="herbicidas-empty">{texto}</div>;
}

function FiltrosMovimientos({
  filtros,
  opciones,
  lotesFiltrados,
  onChange,
  onLimpiar,
}) {
  const hayFiltros =
    filtros.desde ||
    filtros.hasta ||
    filtros.herbicidaId ||
    filtros.fincaId ||
    filtros.loteId ||
    filtros.tipoMovimiento ||
    filtros.registradoPorId;

  return (
    <div className="herbicidas-filtros-movimientos">
      <div className="herbicidas-filtro">
        <label htmlFor="movimientos-desde">Desde</label>

        <input
          id="movimientos-desde"
          type="date"
          value={filtros.desde}
          onChange={(event) => onChange("desde", event.target.value)}
        />
      </div>

      <div className="herbicidas-filtro">
        <label htmlFor="movimientos-hasta">Hasta</label>

        <input
          id="movimientos-hasta"
          type="date"
          value={filtros.hasta}
          onChange={(event) => onChange("hasta", event.target.value)}
        />
      </div>

      <div className="herbicidas-filtro">
        <label htmlFor="movimientos-herbicida">Herbicida</label>

        <select
          id="movimientos-herbicida"
          value={filtros.herbicidaId}
          onChange={(event) => onChange("herbicidaId", event.target.value)}
        >
          <option value="">Todos los herbicidas</option>

          {opciones.herbicidas.map((herbicida) => (
            <option key={String(herbicida.id)} value={String(herbicida.id)}>
              {herbicida.nombre}
              {herbicida.codigo ? ` (${herbicida.codigo})` : ""}
            </option>
          ))}
        </select>
      </div>

      <div className="herbicidas-filtro">
        <label htmlFor="movimientos-finca">Finca</label>

        <select
          id="movimientos-finca"
          value={filtros.fincaId}
          onChange={(event) => onChange("fincaId", event.target.value)}
        >
          <option value="">Todas las fincas</option>

          {opciones.fincas.map((finca) => (
            <option key={String(finca.id)} value={String(finca.id)}>
              {finca.nombre}
            </option>
          ))}
        </select>
      </div>

      <div className="herbicidas-filtro">
        <label htmlFor="movimientos-lote">Lote</label>

        <select
          id="movimientos-lote"
          value={filtros.loteId}
          onChange={(event) => onChange("loteId", event.target.value)}
        >
          <option value="">Todos los lotes</option>

          {lotesFiltrados.map((lote) => (
            <option key={String(lote.id)} value={String(lote.id)}>
              {lote.nombre}
              {lote.finca?.nombre ? ` — ${lote.finca.nombre}` : ""}
            </option>
          ))}
        </select>
      </div>

      <div className="herbicidas-filtro">
        <label htmlFor="movimientos-tipo">Tipo</label>

        <select
          id="movimientos-tipo"
          value={filtros.tipoMovimiento}
          onChange={(event) => onChange("tipoMovimiento", event.target.value)}
        >
          <option value="">Todos los tipos</option>
          <option value="ENTRADA">Entrada</option>
          <option value="SALIDA">Salida</option>
          <option value="AJUSTE">Ajuste</option>
        </select>
      </div>

      <div className="herbicidas-filtro">
        <label htmlFor="movimientos-usuario">Registrado por</label>

        <select
          id="movimientos-usuario"
          value={filtros.registradoPorId}
          onChange={(event) => onChange("registradoPorId", event.target.value)}
        >
          <option value="">Todos los usuarios</option>

          {opciones.usuarios.map((usuario) => (
            <option key={String(usuario.id)} value={String(usuario.id)}>
              {usuario.nombre || usuario.usuario}
              {usuario.nombre && usuario.usuario
                ? ` (@${usuario.usuario})`
                : ""}
            </option>
          ))}
        </select>
      </div>

      {hayFiltros && (
        <button
          type="button"
          className="herbicidas-filtros-limpiar"
          onClick={onLimpiar}
        >
          Limpiar filtros
        </button>
      )}
    </div>
  );
}

function PaginacionMovimientos({ paginacion, onChange }) {
  const pagina = Number(paginacion.pagina) || 1;
  const totalPaginas = Number(paginacion.totalPaginas) || 1;
  const total = Number(paginacion.total) || 0;
  const limite = Number(paginacion.limite) || 25;

  const inicio = total === 0 ? 0 : (pagina - 1) * limite + 1;

  const fin = total === 0 ? 0 : Math.min(pagina * limite, total);

  const obtenerPaginas = () => {
    if (totalPaginas <= 7) {
      return Array.from({ length: totalPaginas }, (_, index) => index + 1);
    }

    const paginas = new Set([1, totalPaginas, pagina, pagina - 1, pagina + 1]);

    if (pagina <= 3) {
      paginas.add(2);
      paginas.add(3);
      paginas.add(4);
    }

    if (pagina >= totalPaginas - 2) {
      paginas.add(totalPaginas - 1);
      paginas.add(totalPaginas - 2);
      paginas.add(totalPaginas - 3);
    }

    return Array.from(paginas)
      .filter((numero) => numero >= 1 && numero <= totalPaginas)
      .sort((a, b) => a - b);
  };

  const paginas = obtenerPaginas();

  return (
    <div className="herbicidas-paginacion">
      <div className="herbicidas-paginacion-info">
        Mostrando <strong>{inicio}</strong>–<strong>{fin}</strong> de{" "}
        <strong>{total}</strong> movimientos
      </div>

      <div className="herbicidas-paginacion-controles">
        <button
          type="button"
          disabled={pagina <= 1}
          onClick={() => onChange(pagina - 1)}
        >
          ← Anterior
        </button>

        {paginas.map((numero, index) => {
          const anterior = paginas[index - 1];

          const mostrarSeparador = index > 0 && numero - anterior > 1;

          return (
            <span key={numero} className="herbicidas-paginacion-grupo">
              {mostrarSeparador && (
                <span className="herbicidas-paginacion-puntos">…</span>
              )}

              <button
                type="button"
                className={numero === pagina ? "activo" : ""}
                onClick={() => onChange(numero)}
              >
                {numero}
              </button>
            </span>
          );
        })}

        <button
          type="button"
          disabled={pagina >= totalPaginas}
          onClick={() => onChange(pagina + 1)}
        >
          Siguiente →
        </button>
      </div>
    </div>
  );
}

function TablaExistencias({ datos, cargando }) {
  if (cargando && datos.length === 0) {
    return <EstadoTabla texto="Consultando existencias..." />;
  }

  if (datos.length === 0) {
    return <EstadoTabla texto="No hay existencias para mostrar." />;
  }

  const fincas = Array.from(
    new Map(
      datos
        .flatMap((item) => item.fincas || [])
        .map((finca) => [String(finca.id), finca]),
    ).values(),
  );

  return (
    <div className="herbicidas-table-wrap">
      <table className="herbicidas-table herbicidas-table-existencias">
        <thead>
          <tr>
            <th>Herbicida</th>
            <th>Código</th>
            <th>Unidad</th>

            {fincas.map((finca) => (
              <th key={String(finca.id)} className="numero">
                {finca.nombre}
              </th>
            ))}

            <th className="numero">Total</th>
          </tr>
        </thead>

        <tbody>
          {datos.map((item, index) => {
            const total = Number(obtenerStock(item));

            return (
              <tr key={String(item.herbicidaId ?? item.id ?? index)}>
                <td>
                  <div className="herbicidas-producto">
                    <span className="herbicidas-producto-icon">✳</span>

                    <strong>{obtenerNombreHerbicida(item)}</strong>
                  </div>
                </td>

                <td>{obtenerCodigoHerbicida(item)}</td>

                <td>{obtenerUnidad(item)}</td>

                {fincas.map((finca) => {
                  const existencia = (item.fincas || []).find(
                    (itemFinca) => String(itemFinca.id) === String(finca.id),
                  );

                  return (
                    <td key={String(finca.id)} className="numero">
                      <strong>{formatearNumero(existencia?.stock ?? 0)}</strong>
                    </td>
                  );
                })}

                <td className="numero">
                  <strong>{formatearNumero(total)}</strong>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
function TablaMovimientos({
  datos,
  cargando,
  esSuperadmin = false,
  onRectificar,
}) {
  if (cargando && datos.length === 0) {
    return <EstadoTabla texto="Consultando movimientos..." />;
  }

  if (datos.length === 0) {
    return (
      <EstadoTabla
        texto={
          cargando
            ? "Consultando movimientos..."
            : "Todavía no hay movimientos para mostrar."
        }
      />
    );
  }

  return (
    <div className="herbicidas-table-loading-wrapper">
      <div className="herbicidas-table-wrap">
        <table className="herbicidas-table herbicidas-table-movimientos">
          <thead>
            <tr>
              <th>Fecha</th>
              <th>Movimiento</th>
              <th>Herbicida</th>
              <th>Aplicación</th>
              <th>Finca</th>
              <th>Lote</th>
              <th>Cantidad</th>
              <th>Hectáreas</th>
              <th>Operativo</th>
              <th>Registrado por</th>
              <th>Observación</th>
            </tr>
          </thead>

          <tbody>
            {datos.map((movimiento) => (
              <tr
                key={movimiento.id}
                onClick={
                  esSuperadmin ? () => onRectificar?.(movimiento) : undefined
                }
                style={{
                  cursor: esSuperadmin ? "pointer" : "default",
                }}
                title={
                  esSuperadmin ? "Consultar y rectificar movimiento" : undefined
                }
              >
                <td>{formatearFecha(movimiento.fechaMovimiento)}</td>

                <td>
                  <span
                    className={`herbicidas-tipo tipo-${String(
                      movimiento.tipoMovimiento || "",
                    ).toLowerCase()}`}
                  >
                    {movimiento.tipoMovimiento || "—"}
                  </span>
                </td>

                <td>{movimiento.herbicida?.nombre || "—"}</td>

                <td>
                  {movimiento.aplicacionId
                    ? movimiento.rolEnAplicacion === "PRINCIPAL"
                      ? "Principal"
                      : "Complementario"
                    : "Individual"}
                </td>

                <td>{movimiento.finca?.nombre || "—"}</td>

                <td>{movimiento.lote?.nombre || "—"}</td>

                <td>
                  {formatearNumero(
                    movimiento.cantidad ?? movimiento.cantidadUtilizada,
                  )}
                </td>

                <td>{formatearHectareas(movimiento.hectareasRegistradas)}</td>

                <td>
                  {movimiento.tipoMovimiento === "SALIDA"
                    ? movimiento.nombreOperativo || "—"
                    : "—"}
                </td>

                <td>
                  {movimiento.registradoPor?.nombre ||
                    movimiento.registradoPor?.usuario ||
                    "—"}
                </td>

                <td>{movimiento.observacion || "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {cargando && (
        <div className="herbicidas-table-loading-overlay">
          <div className="herbicidas-loading-box">
            <span className="herbicidas-loading-spinner"></span>
            <span>Cargando movimientos...</span>
          </div>
        </div>
      )}
    </div>
  );
}
export default Herbicidas;
