import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import "./EvolucionInventario.css";

// ============================================================
// FORMATEADORES
// ============================================================

function formatearMoneda(valor) {
  if (valor === null || valor === undefined || valor === "") {
    return "$0";
  }

  return new Intl.NumberFormat("es-CO", {
    style: "currency",
    currency: "COP",
    maximumFractionDigits: 0,
  }).format(Number(valor));
}

function formatearEjeY(valor) {
  const numero = Number(valor);

  if (!Number.isFinite(numero)) {
    return "$0";
  }

  if (Math.abs(numero) >= 1000000000) {
    return `$${(numero / 1000000000).toFixed(1)}B`;
  }

  if (Math.abs(numero) >= 1000000) {
    return `$${(numero / 1000000).toFixed(0)}M`;
  }

  if (Math.abs(numero) >= 1000) {
    return `$${(numero / 1000).toFixed(0)}K`;
  }

  return `$${numero}`;
}

// ============================================================
// TOOLTIP
// ============================================================

function TooltipInventario({ active, payload, label }) {
  if (!active || !payload || payload.length === 0) {
    return null;
  }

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

// ============================================================
// COMPONENTE
// ============================================================

export default function EvolucionInventario({
  datos = [],
  bodegaNombre = "",
  cargando = false,
}) {
  // ==========================================================
  // NORMALIZACIÓN
  // ==========================================================

  const datosNormalizados = Array.isArray(datos)
    ? datos
        .map((item) => ({
          periodo: String(item.periodo ?? ""),

          valorErp:
            item.valorErp !== null &&
            item.valorErp !== undefined &&
            Number.isFinite(Number(item.valorErp))
              ? Number(item.valorErp)
              : null,

          valorValorizado:
            item.valorValorizado !== null &&
            item.valorValorizado !== undefined &&
            Number.isFinite(Number(item.valorValorizado))
              ? Number(item.valorValorizado)
              : null,
        }))
        .filter(
          (item) =>
            item.periodo &&
            (item.valorErp !== null || item.valorValorizado !== null),
        )
    : [];

  // ==========================================================
  // TÍTULO
  // ==========================================================

  const titulo = bodegaNombre
    ? `Evolución del inventario · ${bodegaNombre}`
    : "Evolución del inventario";

  // ==========================================================
  // RENDER
  // ==========================================================

  return (
    <article className="evolucion-inventario">
      {/* ======================================================
          CABECERA
      ====================================================== */}

      <header className="evolucion-inventario__header">
        <div>
          <span className="evolucion-inventario__eyebrow">
            HISTÓRICO MENSUAL
          </span>

          <h2 className="evolucion-inventario__title">{titulo}</h2>

          <p className="evolucion-inventario__description">
            Evolución del valor del inventario por período.
          </p>
        </div>
      </header>

      {/* ======================================================
          GRÁFICA
      ====================================================== */}

      <div className="evolucion-inventario__chart">
        {cargando ? (
          <div className="evolucion-inventario__loading">
            Cargando evolución...
          </div>
        ) : datosNormalizados.length === 0 ? (
          <div className="evolucion-inventario__empty">
            <div className="evolucion-inventario__empty-icon">📈</div>

            <p>No hay datos históricos para mostrar.</p>
          </div>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <LineChart
              data={datosNormalizados}
              margin={{
                top: 15,
                right: 20,
                left: 5,
                bottom: 5,
              }}
            >
              <CartesianGrid stroke="#e5ece5" strokeDasharray="4 4" vertical={false} />

              <XAxis
                dataKey="periodo"
                axisLine={false}
                tickLine={false}
                tick={{ fontSize: 11, fill: "#718176" }}
              />

              <YAxis
                axisLine={false}
                tickLine={false}
                width={70}
                tick={{ fontSize: 10, fill: "#718176" }}
                tickFormatter={formatearEjeY}
              />

              <Tooltip content={<TooltipInventario />} />

              <Legend
                verticalAlign="top"
                align="right"
                height={30}
                iconType="line"
                wrapperStyle={{
                  fontSize: "11px",
                  color: "#53665a",
                  paddingBottom: "4px",
                }}
              />

              <Line
                type="monotone"
                dataKey="valorErp"
                name="ERP"
                stroke="#287a48"
                strokeWidth={3}
                dot={{ r: 4, strokeWidth: 2, fill: "#ffffff" }}
                activeDot={{ r: 6, strokeWidth: 0 }}
                connectNulls
              />

              <Line
                type="monotone"
                dataKey="valorValorizado"
                name="Valorizado"
                stroke="#a97842"
                strokeWidth={3}
                dot={{ r: 4, strokeWidth: 2, fill: "#ffffff" }}
                activeDot={{ r: 6, strokeWidth: 0 }}
                connectNulls
              />
            </LineChart>
          </ResponsiveContainer>
        )}
      </div>
    </article>
  );
}
