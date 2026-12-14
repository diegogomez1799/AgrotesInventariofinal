// ============================================================
// ControlAnalisis.jsx
// ============================================================
// PÁGINA PRINCIPAL DE CONTROL Y ANÁLISIS
// ============================================================

import { useEffect, useMemo, useState } from "react";

import IndicadoresComparacion from "../components/IndicadoresComparacion/IndicadoresComparacion";
import ComparacionBodegas from "../components/ComparacionBodegas/ComparacionBodegas";
import EvolucionInventario from "../components/EvolucionInventario/EvolucionInventario";
import RankingProductos from "../components/RankingProductos/RankingProductos";
import RankingDiferencias from "../components/RankingDiferencias/RankingDiferencias";

import {
  obtenerBodegasValorizado,
  obtenerPeriodosValorizado,
  obtenerResumenValorizado,
  obtenerComparacionErpValorizado,
  obtenerEvolucionHistorica,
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

  // Los años de la evolución son independientes de los filtros
  // principales del dashboard.
  const [aniosEvolucion, setAniosEvolucion] = useState(["", ""]);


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
  // AÑOS DISPONIBLES PARA LA EVOLUCIÓN
  // ==========================================================

  const aniosDisponiblesEvolucion = useMemo(() => {
    return [...new Set(periodos.map((periodo) => String(periodo.anio)))]
      .sort((a, b) => Number(b) - Number(a));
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

        const aniosDisponibles = [
          ...new Set(periodosRespuesta.map((periodo) => String(periodo.anio))),
        ].sort((a, b) => Number(b) - Number(a));

        setAniosEvolucion([
          aniosDisponibles[0] ?? "",
          aniosDisponibles[1] ?? "",
        ]);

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

        const [resumenRespuesta, comparacionRespuesta] = await Promise.all([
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
        ]);

        if (!activo) {
          return;
        }

        // ------------------------------------------------------
        // RESUMEN DE DATOS
        // Se conserva la consulta porque RankingProductos utiliza
        // valorTotalInventario. No se muestra como tarjeta.
        // ------------------------------------------------------

        setResumen(resumenRespuesta);

        // ------------------------------------------------------
        // COMPARACIÓN
        // ------------------------------------------------------

        setComparacion(comparacionRespuesta);

      } catch (err) {
        if (!activo) {
          return;
        }

        console.error("ERROR CONSULTANDO DASHBOARD:", err);

        setResumen(null);
        setComparacion(null);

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
    const aniosSeleccionados = aniosEvolucion.filter(Boolean);

    if (aniosSeleccionados.length === 0) {
      setEvolucion([]);
      setCargandoEvolucion(false);
      return;
    }

    let activo = true;

    async function cargarEvolucion() {
      try {
        setCargandoEvolucion(true);

        const respuesta = await obtenerEvolucionHistorica({
          anios: aniosSeleccionados,
          bodegaId,
        });

        if (!activo) {
          return;
        }

        const registros = Array.isArray(respuesta?.datos)
          ? respuesta.datos
          : [];

        const meses = [
          "Ene", "Feb", "Mar", "Abr", "May", "Jun",
          "Jul", "Ago", "Sep", "Oct", "Nov", "Dic",
        ];

        const registrosPorPeriodo = new Map(
          registros.map((registro) => [
            `${registro.anio}-${Number(registro.mes)}`,
            registro,
          ]),
        );

        const datosGrafica = meses.map((nombreMes, indice) => {
          const punto = {
            mes: nombreMes,
            mesNumero: indice + 1,
          };

          aniosSeleccionados.forEach((anioSeleccionado) => {
            const registro = registrosPorPeriodo.get(
              `${anioSeleccionado}-${indice + 1}`,
            );

            const valorErp =
              registro?.valorErp !== null &&
              registro?.valorErp !== undefined
                ? Number(registro.valorErp)
                : null;

            const valorValorizado =
              registro?.valorValorizado !== null &&
              registro?.valorValorizado !== undefined
                ? Number(registro.valorValorizado)
                : null;

            punto[`valorErp_${anioSeleccionado}`] =
              Number.isFinite(valorErp) ? valorErp : null;

            punto[`valorValorizado_${anioSeleccionado}`] =
              Number.isFinite(valorValorizado) ? valorValorizado : null;
          });

          return punto;
        });

        setEvolucion(datosGrafica);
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
  }, [aniosEvolucion, bodegaId]);

  // ==========================================================
  // CAMBIO DE AÑO DE LA EVOLUCIÓN
  // ==========================================================

  function manejarCambioAnioEvolucion(indice, nuevoAnio) {
    setAniosEvolucion((actuales) => {
      const siguientes = [...actuales];
      const otroIndice = indice === 0 ? 1 : 0;

      siguientes[indice] =
        nuevoAnio && nuevoAnio === actuales[otroIndice] ? "" : nuevoAnio;

      return siguientes;
    });
  }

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
    <section className="control-analisis">
      <div className="control-analisis__container">
        {/* ==================================================
              CABECERA
          ================================================== */}

        <div className="control-analisis-header">
          <div className="control-analisis-header__copy">
            <h2>{bodegaId ? "Evolución del inventario" : "Dashboard general"}</h2>
            <p>
              {bodegaId
                ? `Seguimiento y análisis del inventario de ${nombreBodegaSeleccionada}.`
                : "Seguimiento y análisis del comportamiento del inventario en todas las bodegas."}
            </p>
          </div>

          <div className="control-analisis__admin-actions">
            <label className="control-analisis__bodega-filter">
              <span className="control-analisis__bodega-filter-label">Bodega</span>
              <select
                value={bodegaId}
                onChange={(event) => manejarCambioBodega(event.target.value)}
                disabled={cargandoInicial || bodegas.length === 0}
                aria-label="Filtrar dashboard por bodega"
              >
                <option value="">Todas las bodegas</option>
                {bodegas.map((bodega) => (
                  <option key={bodega.id} value={String(bodega.id)}>
                    {bodega.nombre}
                  </option>
                ))}
              </select>
            </label>

            <button
              type="button"
              className="control-analisis__importadores-toggle control-analisis__importadores-toggle--primary"
              onClick={manejarToggleImportadores}
              aria-expanded={mostrarImportadores}
            >
              <span
                className="control-analisis__importadores-toggle-icon"
                aria-hidden="true"
              >
                ⚙
              </span>
              <span>Importar datos</span>
              <span
                className={`control-analisis__importadores-chevron ${
                  mostrarImportadores
                    ? "control-analisis__importadores-chevron--open"
                    : ""
                }`}
                aria-hidden="true"
              >
                ▾
              </span>
            </button>

            <button
              type="button"
              className="control-analisis__importadores-toggle control-analisis__trazabilidad-toggle"
              onClick={() => manejarAbrirTrazabilidad()}
            >
              <span
                className="control-analisis__importadores-toggle-icon"
                aria-hidden="true"
              >
                ⌕
              </span>
              <span>Trazabilidad de producto</span>
            </button>
          </div>
        </div>

        {/* ==================================================
              ERROR
          ================================================== */}

        {error && <div className="control-analisis__error">{error}</div>}

        {/* ==================================================
              IMPORTADORES
          ================================================== */}

        <section className="control-analisis__importadores-panel">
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
            <div className="control-analisis__loading-panel">
              <div className="control-analisis__loading">
                Actualizando información...
              </div>
            </div>
          )}

          {/* =================================================
                DASHBOARD
            ================================================= */}

          {!cargandoInicial && !cargandoConsulta && resumen && comparacion && (
            <div className="control-analisis__dashboard">
              {/* ==========================================
                      EVOLUCIÓN HISTÓRICA
                  ========================================== */}

              <section className="control-analisis__charts-grid">
                <EvolucionInventario
                  datos={evolucion}
                  bodegaNombre={nombreBodegaSeleccionada}
                  cargando={cargandoEvolucion}
                  aniosDisponibles={aniosDisponiblesEvolucion}
                  aniosSeleccionados={aniosEvolucion}
                  onAnioChange={manejarCambioAnioEvolucion}
                />
              </section>

              {/* ==========================================
                      INDICADORES CIRCULARES PRINCIPALES
                  ========================================== */}

              <section className="control-analisis__indicators">
                <IndicadoresComparacion
                  datos={
                    comparacion.datos?.bodegas ?? comparacion.bodegas ?? []
                  }
                  periodos={periodos}
                  anio={anio}
                  mes={mes}
                  onAnioChange={manejarCambioAnio}
                  onMesChange={manejarCambioMes}
                  cargando={cargandoInicial || cargandoConsulta}
                >
                  {!bodegaId && (
                    <ComparacionBodegas
                      datos={
                        comparacion.datos?.bodegas ?? comparacion.bodegas ?? []
                      }
                    />
                  )}
                </IndicadoresComparacion>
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
  );
}
