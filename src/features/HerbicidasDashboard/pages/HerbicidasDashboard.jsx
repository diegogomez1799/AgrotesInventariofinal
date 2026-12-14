import { useEffect, useState } from "react";
import { RefreshCw } from "lucide-react";

import ComparacionConsumo from "../components/ComparacionConsumo/ComparacionConsumo.jsx";

import "./HerbicidasDashboard.css";

const API_CONSUMO = "/api/herbicidas-dashboard/analisis/consumo";

export default function HerbicidasDashboard() {
  const [analisis, setAnalisis] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");

  const cargarAnalisis = async (signal) => {
    try {
      setCargando(true);
      setError("");

      const respuesta = await fetch(API_CONSUMO, {
        method: "GET",
        headers: {
          Accept: "application/json",
        },
        signal,
      });

      if (!respuesta.ok) {
        throw new Error(
          `No fue posible consultar el análisis (${respuesta.status}).`,
        );
      }

      const resultado = await respuesta.json();

      if (!resultado.ok || !resultado.datos) {
        throw new Error("El servidor no devolvió información válida.");
      }

      setAnalisis(resultado.datos);
    } catch (err) {
      if (err.name === "AbortError") return;

      console.error("Error cargando dashboard de herbicidas:", err);

      setError(err.message || "Ocurrió un error al cargar la información.");
    } finally {
      if (!signal?.aborted) {
        setCargando(false);
      }
    }
  };

  useEffect(() => {
    const controller = new AbortController();

    cargarAnalisis(controller.signal);

    return () => controller.abort();
  }, []);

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
              onClick={() => cargarAnalisis()}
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
          {cargando && !analisis && (
            <div className="hd-loading">
              Cargando información del dashboard...
            </div>
          )}

          {!cargando && !error && analisis && (
            <div className="hd-dashboard-content">
              <ComparacionConsumo herbicidas={analisis.herbicidas || []} />
            </div>
          )}

          {!cargando && !analisis && !error && (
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
