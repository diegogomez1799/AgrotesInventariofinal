// ============================================================
// ControlAnalisis.jsx
// ============================================================
// PÁGINA PRINCIPAL DE CONTROL Y ANÁLISIS
// ============================================================

import { useEffect, useMemo, useState } from "react";

import Layout from "../../../components/Layout/Layout";

import FiltrosControl from "../components/FiltrosControl/FiltrosControl";
import ResumenValorizado from "../components/ResumenValorizado/ResumenValorizado";
import ComparacionBodegas from "../components/ComparacionBodegas/ComparacionBodegas";
import EvolucionInventario from "../components/EvolucionInventario/EvolucionInventario";
import RankingProductos from "../components/RankingProductos/RankingProductos";
import RankingDiferencias from "../components/RankingDiferencias/RankingDiferencias";
import ActividadErp from "../components/ActividadErp/ActividadErp";

import {
  obtenerBodegasValorizado,
  obtenerPeriodosValorizado,
  obtenerResumenValorizado,
  obtenerComparacionErpValorizado,
} from "../services/controlAnalisisService.js";

import "./ControlAnalisis.css";

import ImportarValorizado from "../components/ImportarValorizado/ImportarValorizado";
import ImportarErp from "../components/ImportarErp/ImportarErp";

import TrazabilidadProducto from "../components/TrazabilidadProducto/TrazabilidadProducto";

// ============================================================
// COMPONENTE
// ============================================================

export default function ControlAnalisis() {
  // ==========================================================
  // DATOS
  // ==========================================================

  const [bodegas, setBodegas] = useState([]);
  const [periodos, setPeriodos] = useState([]);

  // ==========================================================
  // FILTROS
  // ==========================================================

  const [bodegaId, setBodegaId] = useState("");
  const [anio, setAnio] = useState("");
  const [mes, setMes] = useState("");

  // ==========================================================
  // ESTADOS
  // ==========================================================

  const [cargandoInicial, setCargandoInicial] = useState(true);

  const [cargandoConsulta, setCargandoConsulta] = useState(false);

  const [cargandoEvolucion, setCargandoEvolucion] = useState(false);

  const [error, setError] = useState("");

  const [resumen, setResumen] = useState(null);

  const [comparacion, setComparacion] = useState(null);

  const [evolucion, setEvolucion] = useState([]);

  const [actividadErp, setActividadErp] = useState([]);

  // ==========================================================
  // ESTADO DEL PANEL DE IMPORTACIÓN
  // ==========================================================

  const [mostrarImportadores, setMostrarImportadores] = useState(false);

  // ==========================================================
  // TRAZABILIDAD DE PRODUCTO
  // ==========================================================

  const [mostrarTrazabilidad, setMostrarTrazabilidad] = useState(false);

  const [codigoProductoTrazabilidad, setCodigoProductoTrazabilidad] =
    useState("");

  // ==========================================================
  // PERIODOS ORDENADOS
  // ==========================================================

  const periodosOrdenados = useMemo(() => {
    return [...periodos].sort((a, b) => {
      if (b.anio !== a.anio) {
        return b.anio - a.anio;
      }

      return b.mes - a.mes;
    });
  }, [periodos]);

  // ==========================================================
  // PERIODOS PARA LA EVOLUCIÓN
  // ==========================================================

  const periodosCronologicos = useMemo(() => {
    return [...periodos].sort((a, b) => {
      if (a.anio !== b.anio) {
        return a.anio - b.anio;
      }

      return a.mes - b.mes;
    });
  }, [periodos]);

  // ==========================================================
  // NOMBRE DEL PERÍODO
  // ==========================================================

  const periodoActual = useMemo(() => {
    if (!anio || !mes) {
      return "";
    }

    const fecha = new Date(Number(anio), Number(mes) - 1, 1);

    return fecha.toLocaleDateString("es-CO", {
      month: "long",
      year: "numeric",
    });
  }, [anio, mes]);

  // ==========================================================
  // NOMBRE DE LA BODEGA SELECCIONADA
  // ==========================================================

  const nombreBodegaSeleccionada = useMemo(() => {
    if (!bodegaId) {
      return "";
    }

    const bodegaEncontrada = bodegas.find(
      (bodega) => String(bodega.id) === String(bodegaId),
    );

    return bodegaEncontrada?.nombre ?? "";
  }, [bodegaId, bodegas]);

  // ==========================================================
  // CARGA INICIAL
  // ==========================================================

  useEffect(() => {
    let activo = true;

    async function cargarDatosIniciales() {
      try {
        setCargandoInicial(true);
        setError("");

        const [bodegasRespuesta, periodosRespuesta] = await Promise.all([
          obtenerBodegasValorizado(),
          obtenerPeriodosValorizado(),
        ]);

        if (!activo) {
          return;
        }

        setBodegas(bodegasRespuesta);
        setPeriodos(periodosRespuesta);

        // ------------------------------------------------------
        // ÚLTIMO PERÍODO DISPONIBLE
        // ------------------------------------------------------

        if (periodosRespuesta.length > 0) {
          const periodoMasReciente = [...periodosRespuesta].sort((a, b) => {
            if (b.anio !== a.anio) {
              return b.anio - a.anio;
            }

            return b.mes - a.mes;
          })[0];

          setAnio(String(periodoMasReciente.anio));
          setMes(String(periodoMasReciente.mes));
        }
      } catch (err) {
        if (!activo) {
          return;
        }

        setError(err.message || "No fue posible cargar los datos iniciales.");
      } finally {
        if (activo) {
          setCargandoInicial(false);
        }
      }
    }

    cargarDatosIniciales();

    return () => {
      activo = false;
    };
  }, []);

  // ==========================================================
  // CONSULTA DEL PERÍODO ACTUAL
  // ==========================================================

  useEffect(() => {
    if (!anio || !mes) {
      return;
    }

    let activo = true;

    async function consultar() {
      try {
        setCargandoConsulta(true);
        setError("");

        const [resumenRespuesta, comparacionRespuesta, actividadRespuesta] =
          await Promise.all([
            obtenerResumenValorizado({
              anio,
              mes,
              bodegaId,
            }),

            obtenerComparacionErpValorizado({
              anio,
              mes,
              bodegaId,
            }),

            fetch(
              `/api/control-analisis/general?anio=${encodeURIComponent(
                anio,
              )}&mes=${encodeURIComponent(mes)}`,
            ).then(async (respuesta) => {
              let datos;

              try {
                datos = await respuesta.json();
              } catch {
                throw new Error("El servidor devolvió una respuesta inválida.");
              }

              if (!respuesta.ok || !datos?.ok) {
                throw new Error(
                  datos?.mensaje || "No fue posible cargar la actividad ERP.",
                );
              }

              return datos;
            }),
          ]);

        if (!activo) {
          return;
        }

        // ------------------------------------------------------
        // RESUMEN
        // ------------------------------------------------------

        setResumen(resumenRespuesta);

        // ------------------------------------------------------
        // COMPARACIÓN
        // ------------------------------------------------------

        setComparacion(comparacionRespuesta);

        // ------------------------------------------------------
        // ACTIVIDAD ERP
        //
        // /general devuelve:
        //
        // {
        //   ok: true,
        //   datos: {
        //      ...
        //      actividadErp: [...]
        //   }
        // }
        //
        // ------------------------------------------------------

        const datosActividad = actividadRespuesta?.datos ?? actividadRespuesta;

        const actividad = Array.isArray(datosActividad?.actividadErp)
          ? datosActividad.actividadErp
          : [];

        console.log("ACTIVIDAD ERP:", actividad);

        setActividadErp(actividad);
      } catch (err) {
        if (!activo) {
          return;
        }

        console.error("ERROR CONSULTANDO DASHBOARD:", err);

        setResumen(null);
        setComparacion(null);
        setActividadErp([]);

        setError(err.message || "No fue posible consultar la información.");
      } finally {
        if (activo) {
          setCargandoConsulta(false);
        }
      }
    }

    consultar();

    return () => {
      activo = false;
    };
  }, [anio, mes, bodegaId]);

  // ============================================================
  // CARGAR EVOLUCIÓN HISTÓRICA
  // ============================================================

  useEffect(() => {
    if (periodosCronologicos.length === 0) {
      setEvolucion([]);
      return;
    }

    let activo = true;

    async function cargarEvolucion() {
      try {
        setCargandoEvolucion(true);
        setError("");

        const resultados = await Promise.all(
          periodosCronologicos.map(async (periodo) => {
            const respuesta = await obtenerComparacionErpValorizado({
              anio: periodo.anio,
              mes: periodo.mes,
              bodegaId,
            });

            // ======================================================
            // EL ENDPOINT DEVUELVE:
            //
            // {
            //   ok: true,
            //   datos: {
            //     resumen: {...}
            //   }
            // }
            //
            // También dejamos compatibilidad con una respuesta
            // directa sin envoltorio.
            // ======================================================

            const datosRespuesta = respuesta?.datos ?? respuesta;

            const fecha = new Date(
              Number(periodo.anio),
              Number(periodo.mes) - 1,
              1,
            );

            const nombrePeriodo = fecha.toLocaleDateString("es-CO", {
              month: "short",
              year: "numeric",
            });

            const valorErp =
              datosRespuesta?.resumen?.valorErp !== null &&
              datosRespuesta?.resumen?.valorErp !== undefined
                ? Number(datosRespuesta.resumen.valorErp)
                : null;

            const valorValorizado =
              datosRespuesta?.resumen?.valorValorizado !== null &&
              datosRespuesta?.resumen?.valorValorizado !== undefined
                ? Number(datosRespuesta.resumen.valorValorizado)
                : null;

            return {
              periodo: nombrePeriodo,
              valorErp: Number.isFinite(valorErp) ? valorErp : null,
              valorValorizado: Number.isFinite(valorValorizado)
                ? valorValorizado
                : null,
            };
          }),
        );

        if (!activo) {
          return;
        }

        console.log("EVOLUCIÓN INVENTARIO:", resultados);

        setEvolucion(resultados);
      } catch (err) {
        if (!activo) {
          return;
        }

        console.error("ERROR CARGANDO EVOLUCIÓN:", err);

        setEvolucion([]);

        setError(
          err.message || "No fue posible cargar la evolución histórica.",
        );
      } finally {
        if (activo) {
          setCargandoEvolucion(false);
        }
      }
    }

    cargarEvolucion();

    return () => {
      activo = false;
    };
  }, [periodosCronologicos, bodegaId]);

  // ==========================================================
  // CAMBIO DE AÑO
  // ==========================================================

  function manejarCambioAnio(nuevoAnio) {
    setAnio(nuevoAnio);

    const mesesDisponibles = periodosOrdenados.filter(
      (periodo) => String(periodo.anio) === String(nuevoAnio),
    );

    if (mesesDisponibles.length > 0) {
      const mesMasReciente = [...mesesDisponibles].sort(
        (a, b) => b.mes - a.mes,
      )[0];

      setMes(String(mesMasReciente.mes));
    } else {
      setMes("");
    }
  }

  // ==========================================================
  // CAMBIO DE BODEGA
  // ==========================================================

  function manejarCambioBodega(nuevaBodegaId) {
    setBodegaId(nuevaBodegaId);
  }

  // ==========================================================
  // CAMBIO DE MES
  // ==========================================================

  function manejarCambioMes(nuevoMes) {
    setMes(nuevoMes);
  }

  // ==========================================================
  // TOGGLE IMPORTADORES
  // ==========================================================

  function manejarToggleImportadores() {
    setMostrarImportadores((actual) => !actual);
  }

  // ==========================================================
  // ABRIR TRAZABILIDAD
  // ==========================================================

  function manejarAbrirTrazabilidad(codigoProducto = "") {
    setCodigoProductoTrazabilidad(String(codigoProducto ?? "").trim());

    setMostrarTrazabilidad(true);
  }

  // ==========================================================
  // CERRAR TRAZABILIDAD
  // ==========================================================

  function manejarCerrarTrazabilidad() {
    setMostrarTrazabilidad(false);
  }

  // ==========================================================
  // RENDER
  // ==========================================================

  return (
    <Layout>
      <section className="control-analisis">
        <div className="control-analisis__container">
          {/* ==================================================
              CABECERA
          ================================================== */}

          <div className="control-analisis-header">
            <h2>Control y Análisis</h2>

            <p>
              Lectura general del inventario, comparación ERP vs Valorizado y
              detección de diferencias.
            </p>
          </div>

          {/* ==================================================
              ERROR
          ================================================== */}

          {error && <div className="control-analisis__error">{error}</div>}

          {/* ==================================================
              IMPORTADORES
          ================================================== */}

          <section className="control-analisis__importadores-panel">
            <button
              type="button"
              className="control-analisis__importadores-toggle"
              onClick={manejarToggleImportadores}
              aria-expanded={mostrarImportadores}
            >
              <span className="control-analisis__importadores-toggle-icon">
                ⚙
              </span>

              <span>Importar datos</span>

              <span
                className={`control-analisis__importadores-chevron ${
                  mostrarImportadores
                    ? "control-analisis__importadores-chevron--open"
                    : ""
                }`}
              >
                ▾
              </span>
            </button>

            {mostrarImportadores && (
              <div className="control-analisis__importadores">
                <ImportarValorizado
                  onImportacionCompletada={() => {
                    window.location.reload();
                  }}
                />

                <ImportarErp
                  onImportacionCompletada={() => {
                    window.location.reload();
                  }}
                />
              </div>
            )}
          </section>

          {/* ==================================================
              FILTROS
          ================================================== */}

          <div className="control-analisis__filters-wrapper">
            <div className="control-analisis__filters">
              <FiltrosControl
                bodegas={bodegas}
                periodos={periodosOrdenados}
                bodegaId={bodegaId}
                anio={anio}
                mes={mes}
                onBodegaChange={manejarCambioBodega}
                onAnioChange={manejarCambioAnio}
                onMesChange={manejarCambioMes}
                onTrazabilidad={() => manejarAbrirTrazabilidad()}
                cargando={cargandoInicial || cargandoConsulta}
              />
            </div>
          </div>

          {/* ==================================================
              CONTENIDO
          ================================================== */}

          <section className="control-analisis__content">
            {/* =================================================
                CARGA INICIAL
            ================================================= */}

            {cargandoInicial && (
              <div className="control-analisis__loading-panel">
                <div className="control-analisis__loading">
                  Cargando información...
                </div>
              </div>
            )}

            {/* =================================================
                CARGANDO CONSULTA
            ================================================= */}

            {!cargandoInicial && cargandoConsulta && (
              <ResumenValorizado resumen={null} cargando />
            )}

            {/* =================================================
                DASHBOARD
            ================================================= */}

            {!cargandoInicial &&
              !cargandoConsulta &&
              resumen &&
              comparacion && (
                <div className="control-analisis__dashboard">
                  {/* ==========================================
                      KPIs
                  ========================================== */}

                  <section className="control-analisis__section">
                    <ResumenValorizado resumen={resumen} />
                  </section>

                  {/* ==========================================
                      GRÁFICAS PRINCIPALES
                  ========================================== */}

                  <section className="control-analisis__charts-grid">
                    <ComparacionBodegas
                      datos={
                        comparacion.datos?.bodegas ?? comparacion.bodegas ?? []
                      }
                    />

                    <EvolucionInventario
                      datos={evolucion}
                      bodegaNombre={nombreBodegaSeleccionada}
                      cargando={cargandoEvolucion}
                    />
                  </section>

                  {/* ==========================================
                      RANKINGS
                  ========================================== */}

                  <section className="control-analisis__grid">
                    <RankingProductos
                      datos={
                        comparacion.datos?.productos?.valorizado ??
                        comparacion.productos?.valorizado ??
                        []
                      }
                      valorTotalInventario={resumen?.valorValorizado}
                    />

                    <RankingDiferencias
                      datos={
                        comparacion.datos?.productos?.diferencias ??
                        comparacion.productos?.diferencias ??
                        []
                      }
                    />
                  </section>

                  {/* ==========================================
                      ACTIVIDAD ERP
                  ========================================== */}

                  <section className="control-analisis__section">
                    <ActividadErp datos={actividadErp} />
                  </section>
                </div>
              )}
          </section>

          {/* =================================================
              SIN DATOS
          ================================================= */}

          {!cargandoInicial && !cargandoConsulta && !resumen && !error && (
            <div className="control-analisis__empty">
              <div className="control-analisis__empty-icon">📊</div>

              <h2>No hay información disponible</h2>

              <p>No se encontraron datos para los filtros seleccionados.</p>
            </div>
          )}
        </div>

        {/* =================================================
            TRAZABILIDAD DE PRODUCTO
        ================================================= */}

        <TrazabilidadProducto
          abierto={mostrarTrazabilidad}
          onCerrar={manejarCerrarTrazabilidad}
          codigoProductoInicial={codigoProductoTrazabilidad}
          anio={anio}
          mes={mes}
          bodegaId={bodegaId}
        />
      </section>
    </Layout>
  );
}
