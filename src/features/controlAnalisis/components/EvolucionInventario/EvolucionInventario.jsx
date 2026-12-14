import { useMemo, useState } from "react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import "./EvolucionInventario.css";

const MESES = [
  "Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio",
  "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre",
];

const SERIES = [
  { tipo: "valorErp", nombre: "ERP", color: "#287a48", dash: "0" },
  { tipo: "valorValorizado", nombre: "Valorizado", color: "#a97842", dash: "0" },
];

function formatearMoneda(valor) {
  if (valor === null || valor === undefined || valor === "") return "$0";
  return new Intl.NumberFormat("es-CO", {
    style: "currency",
    currency: "COP",
    maximumFractionDigits: 0,
  }).format(Number(valor));
}

function formatearEjeY(valor) {
  const numero = Number(valor);
  if (!Number.isFinite(numero)) return "$0";
  if (Math.abs(numero) >= 1000000000) return `$${(numero / 1000000000).toFixed(1)}B`;
  if (Math.abs(numero) >= 1000000) return `$${(numero / 1000000).toFixed(0)}M`;
  if (Math.abs(numero) >= 1000) return `$${(numero / 1000).toFixed(0)}K`;
  return `$${numero}`;
}

function TooltipInventario({ active, payload, label }) {
  if (!active || !payload || payload.length === 0) return null;
  return (
    <div className="evolucion-inventario__tooltip">
      <div className="evolucion-inventario__tooltip-periodo">{label}</div>
      {payload.map((item) => (
        <div key={item.dataKey} className="evolucion-inventario__tooltip-row">
          <span>{item.name}</span>
          <strong>{formatearMoneda(item.value)}</strong>
        </div>
      ))}
    </div>
  );
}

export default function EvolucionInventario({
  datos = [],
  bodegaNombre = "",
  cargando = false,
  aniosDisponibles = [],
  aniosSeleccionados = [],
  onAnioChange,
}) {
  const [seriesVisibles, setSeriesVisibles] = useState({
    erp: true,
    valorizado: true,
  });

  const anios = useMemo(
    () => (Array.isArray(aniosSeleccionados) ? aniosSeleccionados.map(String) : []),
    [aniosSeleccionados],
  );
  const anioA = anios[0] || "";
  const anioB = anios[1] || "";

  const opcionesAnios = useMemo(() => {
    const unicos = [...new Set((Array.isArray(aniosDisponibles) ? aniosDisponibles : []).map(String))];
    return unicos.sort((a, b) => Number(b) - Number(a));
  }, [aniosDisponibles]);

  const datosNormalizados = useMemo(() => {
    const filas = Array.isArray(datos) ? datos : [];
    return MESES.map((mes, indice) => {
      const origen = filas.find((item) => Number(item.mes) === indice + 1) || filas[indice] || {};
      const punto = { periodo: mes };
      [anioA, anioB].forEach((anio) => {
        if (!anio) return;
        SERIES.forEach(({ tipo }) => {
          const clave = `${tipo}_${anio}`;
          const valor = origen[clave];
          punto[clave] = valor !== null && valor !== undefined && valor !== "" && Number.isFinite(Number(valor))
            ? Number(valor)
            : null;
        });
      });
      // Compatibilidad temporal con la estructura histórica anterior.
      if (!anioA && !anioB) {
        punto.valorErp = origen.valorErp ?? null;
        punto.valorValorizado = origen.valorValorizado ?? null;
      }
      return punto;
    });
  }, [datos, anioA, anioB]);

  const titulo = bodegaNombre
    ? `Evolución del inventario · ${bodegaNombre}`
    : "Evolución del inventario";

  const cambiarAnio = (indice, valor) => {
    if (typeof onAnioChange === "function") onAnioChange(indice, valor);
  };

  const alternarSerie = (tipo) => {
    setSeriesVisibles((actual) => ({ ...actual, [tipo]: !actual[tipo] }));
  };

  const lineas = [
    { tipo: "valorErp", anio: anioA, sufijo: "A", nombre: `ERP ${anioA}`, color: "#287a48" },
    { tipo: "valorValorizado", anio: anioA, sufijo: "A", nombre: `Valorizado ${anioA}`, color: "#a97842" },
    { tipo: "valorErp", anio: anioB, sufijo: "B", nombre: `ERP ${anioB}`, color: "#527fbd" },
    { tipo: "valorValorizado", anio: anioB, sufijo: "B", nombre: `Valorizado ${anioB}`, color: "#c47b9b" },
  ].filter((linea) => linea.anio && seriesVisibles[linea.tipo === "valorErp" ? "erp" : "valorizado"]);

  const hayDatos = datosNormalizados.some((fila) =>
    lineas.some((linea) => fila[`${linea.tipo}_${linea.anio}`] !== null && fila[`${linea.tipo}_${linea.anio}`] !== undefined),
  );

  return (
    <article className="evolucion-inventario">
      <header className="evolucion-inventario__header">
        <div>
          <span className="evolucion-inventario__eyebrow">HISTÓRICO MENSUAL</span>
          <h2 className="evolucion-inventario__title">{titulo}</h2>
          <p className="evolucion-inventario__description">
            Compara la evolución mensual del inventario ERP y valorizado entre diferentes años.
          </p>
        </div>
      </header>

      <div className="evolucion-inventario__controls">
        <div className="evolucion-inventario__years">
          <label className="evolucion-inventario__field">
            <span>Año 1</span>
            <select value={anioA} onChange={(event) => cambiarAnio(0, event.target.value)}>
              <option value="">Seleccionar año</option>
              {opcionesAnios.map((anio) => <option key={`a-${anio}`} value={anio}>{anio}</option>)}
            </select>
          </label>
          <label className="evolucion-inventario__field">
            <span>Año 2</span>
            <select value={anioB} onChange={(event) => cambiarAnio(1, event.target.value)}>
              <option value="">Seleccionar año</option>
              {opcionesAnios.map((anio) => <option key={`b-${anio}`} value={anio}>{anio}</option>)}
            </select>
          </label>
        </div>

        <div className="evolucion-inventario__series-controls" aria-label="Series visibles">
          <span className="evolucion-inventario__controls-label">Mostrar:</span>
          <label className="evolucion-inventario__toggle">
            <input type="checkbox" checked={seriesVisibles.erp} onChange={() => alternarSerie("erp")} />
            <span className="evolucion-inventario__toggle-dot evolucion-inventario__toggle-dot--erp" />
            ERP
          </label>
          <label className="evolucion-inventario__toggle">
            <input type="checkbox" checked={seriesVisibles.valorizado} onChange={() => alternarSerie("valorizado")} />
            <span className="evolucion-inventario__toggle-dot evolucion-inventario__toggle-dot--valorizado" />
            Valorizado
          </label>
        </div>
      </div>

      <div className="evolucion-inventario__content">
        <div className="evolucion-inventario__chart">
          {cargando ? (
            <div className="evolucion-inventario__loading">Cargando evolución...</div>
          ) : !anioA && !anioB ? (
            <div className="evolucion-inventario__empty">
              <div className="evolucion-inventario__empty-icon">📈</div>
              <p>Selecciona uno o dos años para comparar la evolución.</p>
            </div>
          ) : !hayDatos ? (
            <div className="evolucion-inventario__empty">
              <div className="evolucion-inventario__empty-icon">📈</div>
              <p>No hay datos históricos para los años y series seleccionados.</p>
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={datosNormalizados} margin={{ top: 15, right: 20, left: 5, bottom: 5 }}>
                <CartesianGrid stroke="#e5ece5" strokeDasharray="4 4" vertical={false} />
                <XAxis dataKey="periodo" axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: "#718176" }} />
                <YAxis axisLine={false} tickLine={false} width={70} tick={{ fontSize: 10, fill: "#718176" }} tickFormatter={formatearEjeY} />
                <Tooltip content={<TooltipInventario />} />
                {lineas.map((linea) => (
                  <Line
                    key={`${linea.tipo}-${linea.anio}-${linea.sufijo}`}
                    type="monotone"
                    dataKey={`${linea.tipo}_${linea.anio}`}
                    name={linea.nombre}
                    stroke={linea.color}
                    strokeWidth={3}
                    dot={{ r: 4, strokeWidth: 2, fill: "#ffffff" }}
                    activeDot={{ r: 6, strokeWidth: 0 }}
                    connectNulls
                  />
                ))}
              </LineChart>
            </ResponsiveContainer>
          )}
        </div>

        <div className="evolucion-inventario__separator" aria-hidden="true" />
        <div className="evolucion-inventario__reserved-space" aria-hidden="true" />
      </div>
    </article>
  );
}
