// ============================================================
// ComparacionBodegas.jsx
// ============================================================
//
// COMPARACIÓN ERP VS VALORIZADO POR BODEGA
//
// ============================================================

import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import "./ComparacionBodegas.css";

// ============================================================
// FORMATEAR MONEDA
// ============================================================

function formatearMoneda(valor) {
  return new Intl.NumberFormat("es-CO", {
    style: "currency",
    currency: "COP",
    maximumFractionDigits: 0,
  }).format(Number(valor || 0));
}

// ============================================================
// FORMATEAR PORCENTAJE
// ============================================================

function formatearPorcentaje(valor) {
  if (valor === null || valor === undefined || Number.isNaN(Number(valor))) {
    return "—";
  }

  return `${Number(valor).toFixed(2)}%`;
}

// ============================================================
// ACORTAR NOMBRE DE BODEGA
// ============================================================

function acortarNombre(nombre) {
  const valor = String(nombre || "");

  if (valor.length <= 24) {
    return valor;
  }

  return `${valor.slice(0, 21)}...`;
}

// ============================================================
// TOOLTIP
// ============================================================

function TooltipPersonalizado({ active, payload }) {
  if (!active || !payload || payload.length === 0) {
    return null;
  }

  const item = payload[0]?.payload;

  if (!item) {
    return null;
  }

  return (
    <div className="comparacion-bodegas__tooltip">
      <div className="comparacion-bodegas__tooltip-title">{item.nombre}</div>

      <div className="comparacion-bodegas__tooltip-row">
        <span className="comparacion-bodegas__tooltip-label">Valorizado</span>

        <strong>{formatearMoneda(item.valorValorizado)}</strong>
      </div>

      <div className="comparacion-bodegas__tooltip-row">
        <span className="comparacion-bodegas__tooltip-label">ERP</span>

        <strong>{formatearMoneda(item.valorErp)}</strong>
      </div>

      <div className="comparacion-bodegas__tooltip-divider" />

      <div className="comparacion-bodegas__tooltip-row">
        <span className="comparacion-bodegas__tooltip-label">Diferencia</span>

        <strong
          className={
            item.diferencia > 0
              ? "is-positive"
              : item.diferencia < 0
                ? "is-negative"
                : ""
          }
        >
          {formatearMoneda(item.diferencia)}
        </strong>
      </div>

      <div className="comparacion-bodegas__tooltip-row">
        <span className="comparacion-bodegas__tooltip-label">Variación</span>

        <strong
          className={
            item.diferenciaPorcentaje > 0
              ? "is-positive"
              : item.diferenciaPorcentaje < 0
                ? "is-negative"
                : ""
          }
        >
          {formatearPorcentaje(item.diferenciaPorcentaje)}
        </strong>
      </div>
    </div>
  );
}

// ============================================================
// COMPONENTE
// ============================================================

export default function ComparacionBodegas({ datos = [] }) {
  // ==========================================================
  // NORMALIZAR DATOS
  // ==========================================================

  const datosGrafica = datos
    .map((item) => ({
      id: item.bodegaValorizado?.id ?? null,

      nombre: item.bodegaValorizado?.nombre ?? "Sin nombre",

      nombreCorto: acortarNombre(item.bodegaValorizado?.nombre),

      valorValorizado: Number(
        item.resumen?.valorValorizado ?? item.valorValorizado ?? 0,
      ),

      valorErp: Number(item.resumen?.valorErp ?? item.valorErp ?? 0),

      diferencia: Number(item.resumen?.diferencia ?? item.diferencia ?? 0),

      diferenciaPorcentaje:
        item.resumen?.diferenciaPorcentaje ?? item.diferenciaPorcentaje ?? null,
    }))
    .sort((a, b) => b.valorValorizado - a.valorValorizado);

  // ==========================================================
  // ESTADO VACÍO
  // ==========================================================

  if (datosGrafica.length === 0) {
    return (
      <article className="comparacion-bodegas">
        <div className="comparacion-bodegas__empty">
          <div className="comparacion-bodegas__empty-icon">—</div>

          <h3>Sin datos para comparar</h3>

          <p>
            No existe información suficiente para mostrar la comparación entre
            ERP y Valorizado.
          </p>
        </div>
      </article>
    );
  }

  // ==========================================================
  // RESUMEN RÁPIDO
  // ==========================================================

  const valorValorizadoTotal = datosGrafica.reduce(
    (total, item) => total + item.valorValorizado,
    0,
  );

  const valorErpTotal = datosGrafica.reduce(
    (total, item) => total + item.valorErp,
    0,
  );

  const diferenciaTotal = valorErpTotal - valorValorizadoTotal;

  // ==========================================================
  // RENDER
  // ==========================================================

  return (
    <article className="comparacion-bodegas">
      {/* ====================================================
          ENCABEZADO
      ==================================================== */}

      <header className="comparacion-bodegas__header">
        <div>
          <span className="comparacion-bodegas__eyebrow">COMPARACIÓN</span>

          <h2 className="comparacion-bodegas__title">ERP vs Valorizado</h2>

          <p className="comparacion-bodegas__description">
            Comparación del valor del inventario por bodega.
          </p>
        </div>

        <div className="comparacion-bodegas__legend">
          <div className="comparacion-bodegas__legend-item">
            <span className="comparacion-bodegas__legend-dot valorizado" />
            Valorizado
          </div>

          <div className="comparacion-bodegas__legend-item">
            <span className="comparacion-bodegas__legend-dot erp" />
            ERP
          </div>
        </div>
      </header>

      {/* ====================================================
          RESUMEN
      ==================================================== */}

      <div className="comparacion-bodegas__summary">
        <div className="comparacion-bodegas__summary-item">
          <span>VALORIZADO</span>

          <strong>{formatearMoneda(valorValorizadoTotal)}</strong>
        </div>

        <div className="comparacion-bodegas__summary-item">
          <span>ERP</span>

          <strong>{formatearMoneda(valorErpTotal)}</strong>
        </div>

        <div className="comparacion-bodegas__summary-item">
          <span>DIFERENCIA</span>

          <strong
            className={
              diferenciaTotal > 0
                ? "is-positive"
                : diferenciaTotal < 0
                  ? "is-negative"
                  : ""
            }
          >
            {formatearMoneda(diferenciaTotal)}
          </strong>
        </div>
      </div>

      {/* ====================================================
          GRÁFICA
      ==================================================== */}

      <div className="comparacion-bodegas__chart">
        <ResponsiveContainer width="100%" height={430}>
          <BarChart
            data={datosGrafica}
            layout="vertical"
            margin={{
              top: 8,
              right: 24,
              bottom: 8,
              left: 8,
            }}
            barCategoryGap="24%"
          >
            <CartesianGrid horizontal={false} stroke="rgba(44, 62, 80, 0.08)" />

            <XAxis
              type="number"
              tickFormatter={(valor) =>
                `$${(Number(valor) / 1000000).toFixed(0)} M`
              }
              tick={{
                fontSize: 11,
              }}
              axisLine={false}
              tickLine={false}
            />

            <YAxis
              type="category"
              dataKey="nombreCorto"
              width={185}
              tick={{
                fontSize: 11,
              }}
              axisLine={false}
              tickLine={false}
            />

            <Tooltip
              cursor={{
                fill: "rgba(44, 62, 80, 0.04)",
              }}
              content={<TooltipPersonalizado />}
            />

            <Bar
              dataKey="valorValorizado"
              name="Valorizado"
              fill="var(--primary)"
              radius={[0, 5, 5, 0]}
              maxBarSize={20}
            />

            <Bar
              dataKey="valorErp"
              name="ERP"
              fill="var(--earth)"
              radius={[0, 5, 5, 0]}
              maxBarSize={20}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </article>
  );
}
