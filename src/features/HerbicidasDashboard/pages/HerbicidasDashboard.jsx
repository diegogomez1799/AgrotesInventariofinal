import { useCallback, useEffect, useMemo, useState } from "react";
import { RefreshCw } from "lucide-react";

import ComparacionConsumo from "../components/ComparacionConsumo/ComparacionConsumo.jsx";
import ConsumoPorHectarea from "../components/ConsumoPorHectarea/ConsumoPorHectarea.jsx";
import EvolucionConsumo from "../components/EvolucionConsumo/EvolucionConsumo.jsx";

import "./HerbicidasDashboard.css";

const API_CONSUMO = "/api/herbicidas-dashboard/analisis/consumo";
const API_EVOLUCION = "/api/herbicidas-dashboard/evolucion/consumo";

function construirUrl(base, filtros) {
  const parametros = new URLSearchParams();

  Object.entries(filtros).forEach(([clave, valor]) => {
    if (valor !== null && valor !== undefined && valor !== "") {
      parametros.set(clave, String(valor));
    }
  });

  return `${base}?${parametros.toString()}`;
}

async function consultarApi(url, signal) {
  const respuesta = await fetch(url, {
    method: "GET",
    headers: { Accept: "application/json" },
    signal,
  });

  if (!respuesta.ok) {
    throw new Error(
      `No fue posible consultar la información (${respuesta.status}).`,
    );
  }

  const resultado = await respuesta.json();

  if (!resultado.ok || !resultado.datos) {
    throw new Error(
      resultado.mensaje || "El servidor no devolvió información válida.",
    );
  }

  return resultado.datos;
}

export default function HerbicidasDashboard() {
  const anioActual = new Date().getFullYear();

  const [analisis, setAnalisis] = useState(null);
  const [evolucion, setEvolucion] = useState(null);
  const [anio, setAnio] = useState(anioActual);
  const [anioComparativo, setAnioComparativo] = useState(anioActual - 1);
  const [herbicidaId, setHerbicidaId] = useState("");
  const [fincaId, setFincaId] = useState("");
  const [mes, setMes] = useState("");
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");
  const [recarga, setRecarga] = useState(0);

  const cargarDatos = useCallback(
    async (signal) => {
      try {
        setCargando(true);
        setError("");

        const rangoFechasConsumo = mes
          ? {
              fechaDesde: `${anio}-${String(mes).padStart(2, "0")}-01`,
              fechaHasta: `${anio}-${String(mes).padStart(2, "0")}-${String(
                new Date(Number(anio), Number(mes), 0).getDate(),
              ).padStart(2, "0")}`,
            }
          : {
              fechaDesde: `${anio}-01-01`,
              fechaHasta: `${anio}-12-31`,
            };

        const filtrosConsumo = {
          ...(fincaId ? { fincaId } : {}),
          ...(herbicidaId ? { herbicidaId } : {}),
          ...rangoFechasConsumo,
        };

        const [datosAnalisis, datosEvolucion] = await Promise.all([
          consultarApi(construirUrl(API_CONSUMO, filtrosConsumo), signal),

          consultarApi(
            construirUrl(API_EVOLUCION, {
              anio,
              anioComparativo,
              ...(mes ? { mes } : {}),
              ...(herbicidaId ? { herbicidaId } : {}),
              ...(fincaId ? { fincaId } : {}),
            }),
            signal,
          ),
        ]);

        if (signal?.aborted) return;

        setAnalisis(datosAnalisis);
        setEvolucion(datosEvolucion);
      } catch (err) {
        if (err.name === "AbortError") return;

        console.error("Error cargando dashboard de herbicidas:", err);
        setError(err.message || "Ocurrió un error al cargar la información.");
      } finally {
        if (!signal?.aborted) setCargando(false);
      }
    },
    [anio, anioComparativo, herbicidaId, fincaId, mes],
  );

  useEffect(() => {
    const controller = new AbortController();

    cargarDatos(controller.signal);

    return () => controller.abort();
  }, [cargarDatos, recarga]);

  const aniosDisponibles = useMemo(
    () =>
      Array.from(
        { length: Math.max(1, anioActual - 1999) },
        (_, indice) => anioActual - indice,
      ),
    [anioActual],
  );

  const actualizar = () => setRecarga((valor) => valor + 1);

  return (
    <main className="hd-dashboard">
      <div className="hd-container">
        <header className="hd-header">
          <div className="hd-header__copy">
            <h2>Dashboard de Herbicidas</h2>
            <p>
              Seguimiento y análisis del comportamiento del consumo de
              herbicidas en todas las fincas.
            </p>
          </div>

          <div className="hd-header__actions">
            <button
              type="button"
              className="hd-refresh"
              onClick={actualizar}
              disabled={cargando}
            >
              <RefreshCw
                size={15}
                className={cargando ? "hd-refresh--loading" : ""}
              />
              <span>Actualizar información</span>
            </button>
          </div>
        </header>

        {error && <div className="hd-error">{error}</div>}

        <section className="hd-content">
          {cargando && !evolucion && (
            <div className="hd-loading">
              Cargando información del dashboard...
            </div>
          )}

          {!error && evolucion && (
            <div className="hd-dashboard-content">
              <EvolucionConsumo
                series={evolucion}
                herbicidas={evolucion.herbicidas || []}
                fincas={evolucion.fincas || []}
                anio={anio}
                anioComparativo={anioComparativo}
                herbicidaId={herbicidaId}
                fincaId={fincaId}
                mes={mes}
                onMesChange={setMes}
                aniosDisponibles={aniosDisponibles}
                onAnioChange={setAnio}
                onAnioComparativoChange={setAnioComparativo}
                onHerbicidaChange={setHerbicidaId}
                onFincaChange={setFincaId}
                cargando={cargando}
              />

              {analisis && (
                <div className="hd-secondary-grid">
                  <ComparacionConsumo herbicidas={analisis.herbicidas || []} />
                  <ConsumoPorHectarea herbicidas={analisis.herbicidas || []} />
                </div>
              )}
            </div>
          )}

          {!cargando && !evolucion && !error && (
            <div className="hd-empty">
              <h3>No hay información disponible</h3>
              <p>
                No se encontraron registros para construir el análisis de
                consumo.
              </p>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
