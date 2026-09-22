// ============================================================
// GraficasValorizado.jsx
// ============================================================
//
// GRÁFICAS DEL MÓDULO CONTROL Y ANÁLISIS
//
// Gráfica principal:
//
// ERP vs VALORIZADO
//
// ============================================================

import {
  BarChart,
  Bar,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import "./GraficasValorizado.css";

// ============================================================
// FORMATEAR MONEDA
// ============================================================

function formatearMoneda(valor) {
  return new Intl.NumberFormat("es-CO", {
    style: "currency",
    currency: "COP",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(Number(valor ?? 0));
}

// ============================================================
// FORMATEAR MONEDA COMPACTA
// ============================================================

function formatearMonedaCompacta(valor) {
  const numero = Number(valor ?? 0);

  if (numero >= 1_000_000_000) {
    return `$${(numero / 1_000_000_000).toFixed(1)} MM`;
  }

  if (numero >= 1_000_000) {
    return `$${(numero / 1_000_000).toFixed(0)} M`;
  }

  if (numero >= 1_000) {
    return `$${(numero / 1_000).toFixed(0)} K`;
  }

  return `$${numero.toFixed(0)}`;
}

// ============================================================
// TOOLTIP
// ============================================================

function TooltipComparacion({ active, payload }) {
  if (!active || !payload || payload.length === 0) {
    return null;
  }

  const item = payload[0]?.payload;

  if (!item) {
    return null;
  }

  const diferencia = Number(item.diferencia ?? 0);

  const porcentaje = item.diferenciaPorcentaje;

  return (
    <div className="graficas-valorizado__tooltip">
      <span className="graficas-valorizado__tooltip-label">
        {item.bodegaValorizado}
      </span>

      <div className="graficas-valorizado__tooltip-row">
        <span>Valorizado</span>

        <strong>{formatearMoneda(item.valorValorizado)}</strong>
      </div>

      <div className="graficas-valorizado__tooltip-row">
        <span>ERP</span>

        <strong>{formatearMoneda(item.valorErp)}</strong>
      </div>

      <div className="graficas-valorizado__tooltip-divider" />

      <div className="graficas-valorizado__tooltip-row">
        <span>Diferencia</span>

        <strong
          className={
            diferencia === 0
              ? "graficas-valorizado__tooltip-neutral"
              : diferencia > 0
                ? "graficas-valorizado__tooltip-positive"
                : "graficas-valorizado__tooltip-negative"
          }
        >
          {formatearMoneda(diferencia)}
        </strong>
      </div>

      {porcentaje !== null && porcentaje !== undefined && (
        <span className="graficas-valorizado__tooltip-percentage">
          Variación: {Number(porcentaje).toFixed(2)}%
        </span>
      )}
    </div>
  );
}

// ============================================================
// TICK BODEGA
// ============================================================

function TickBodega({ x, y, payload }) {
  const texto = String(payload?.value ?? "");

  if (texto.length <= 24) {
    return (
      <text
        x={x}
        y={y}
        dy={4}
        textAnchor="end"
        fill="var(--text-primary)"
        fontSize={12}
        fontWeight={600}
      >
        {texto}
      </text>
    );
  }

  const palabras = texto.split(" ");

  const lineas = [];

  let lineaActual = "";

  for (const palabra of palabras) {
    const candidata = lineaActual ? `${lineaActual} ${palabra}` : palabra;

    if (candidata.length > 20 && lineaActual) {
      lineas.push(lineaActual);

      lineaActual = palabra;
    } else {
      lineaActual = candidata;
    }
  }

  if (lineaActual) {
    lineas.push(lineaActual);
  }

  return (
    <text
      x={x}
      y={y}
      textAnchor="end"
      fill="var(--text-primary)"
      fontSize={12}
      fontWeight={600}
    >
      {lineas.slice(0, 2).map((linea, index) => (
        <tspan key={`${linea}-${index}`} x={x} dy={index === 0 ? 0 : 15}>
          {linea}
        </tspan>
      ))}
    </text>
  );
}

// ============================================================
// COMPONENTE PRINCIPAL
// ============================================================

export default function GraficasValorizado({ resumen, comparacion }) {
  if (!resumen || !comparacion) {
    return null;
  }

  const datos = comparacion.datos?.bodegas ?? [];

  if (datos.length === 0) {
    return (
      <section className="graficas-valorizado">
        <article className="graficas-valorizado__card">
          <div className="graficas-valorizado__empty">
            No hay información suficiente para realizar la comparación.
          </div>
        </article>
      </section>
    );
  }

  const datosGrafica = datos
    .map((item) => ({
      bodegaValorizado: item.bodegaValorizado?.nombre ?? "Sin nombre",

      bodegaErp: item.bodegaErp?.nombre ?? null,

      valorValorizado: Number(item.resumen?.valorValorizado ?? 0),

      valorErp: Number(item.resumen?.valorErp ?? 0),

      diferencia: Number(item.resumen?.diferencia ?? 0),

      diferenciaPorcentaje: item.resumen?.diferenciaPorcentaje ?? null,

      productosComparados: Number(item.resumen?.productosComparados ?? 0),

      productosSinErp: Number(item.resumen?.productosSinErp ?? 0),
    }))
    .sort((a, b) => b.valorValorizado - a.valorValorizado);

  return (
    <section className="graficas-valorizado">
      <article className="graficas-valorizado__card">
        {/* ==================================================
            ENCABEZADO
        ================================================== */}

        <header className="graficas-valorizado__header">
          <div>
            <span className="graficas-valorizado__eyebrow">
              CONTROL DE INVENTARIO
            </span>

            <h2 className="graficas-valorizado__title">ERP vs Valorizado</h2>

            <p className="graficas-valorizado__description">
              Comparación del valor del inventario entre el ERP y el Valorizado
              para el período seleccionado.
            </p>
          </div>

          <div className="graficas-valorizado__legend">
            <span className="graficas-valorizado__legend-item">
              <i className="graficas-valorizado__legend-dot graficas-valorizado__legend-dot--valorizado" />
              Valorizado
            </span>

            <span className="graficas-valorizado__legend-item">
              <i className="graficas-valorizado__legend-dot graficas-valorizado__legend-dot--erp" />
              ERP
            </span>
          </div>
        </header>

        <div className="graficas-valorizado__divider" />

        {/* ==================================================
            GRÁFICA
        ================================================== */}

        <div className="graficas-valorizado__chart">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={datosGrafica}
              layout="vertical"
              barCategoryGap="25%"
              margin={{
                top: 12,
                right: 28,
                left: 8,
                bottom: 12,
              }}
            >
              <CartesianGrid
                stroke="rgba(45, 62, 80, 0.08)"
                strokeDasharray="0"
                horizontal={false}
              />

              <XAxis
                type="number"
                tickFormatter={formatearMonedaCompacta}
                tick={{
                  fill: "var(--text-secondary)",
                  fontSize: 11,
                }}
                tickLine={false}
                axisLine={{
                  stroke: "rgba(45, 62, 80, 0.12)",
                }}
                allowDecimals={false}
              />

              <YAxis
                type="category"
                dataKey="bodegaValorizado"
                width={200}
                tickLine={false}
                axisLine={false}
                tick={<TickBodega />}
              />

              <Tooltip
                cursor={{
                  fill: "rgba(76, 175, 80, 0.05)",
                }}
                content={<TooltipComparacion />}
              />

              <Bar
                dataKey="valorValorizado"
                name="Valorizado"
                fill="var(--primary)"
                radius={[0, 6, 6, 0]}
                maxBarSize={18}
              />

              <Bar
                dataKey="valorErp"
                name="ERP"
                fill="var(--earth)"
                radius={[0, 6, 6, 0]}
                maxBarSize={18}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* ==================================================
            RESUMEN DEL CRUCE
        ================================================== */}

        <div className="graficas-valorizado__comparison-summary">
          <div>
            <span>Valor Valorizado</span>

            <strong>
              {formatearMoneda(comparacion.datos?.resumen?.valorValorizado)}
            </strong>
          </div>

          <div>
            <span>Valor ERP</span>

            <strong>
              {formatearMoneda(comparacion.datos?.resumen?.valorErp)}
            </strong>
          </div>

          <div>
            <span>Diferencia</span>

            <strong
              className={
                Number(comparacion.datos?.resumen?.diferencia ?? 0) === 0
                  ? "graficas-valorizado__comparison-value--neutral"
                  : Number(comparacion.datos?.resumen?.diferencia ?? 0) > 0
                    ? "graficas-valorizado__comparison-value--positive"
                    : "graficas-valorizado__comparison-value--negative"
              }
            >
              {formatearMoneda(comparacion.datos?.resumen?.diferencia)}
            </strong>
          </div>

          <div>
            <span>Variación</span>

            <strong>
              {comparacion.datos?.resumen?.diferenciaPorcentaje === null
                ? "N/A"
                : `${Number(
                    comparacion.datos?.resumen?.diferenciaPorcentaje ?? 0,
                  ).toFixed(2)} %`}
            </strong>
          </div>
        </div>
      </article>
    </section>
  );
}
