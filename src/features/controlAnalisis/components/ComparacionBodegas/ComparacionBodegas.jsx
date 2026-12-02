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
// FORMATEAR MONEDA COMPLETA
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
// TOOLTIP PERSONALIZADO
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
        <strong className="comparacion-bodegas__tooltip-value valorizado">
          {formatearMoneda(item.valorValorizado)}
        </strong>
      </div>

      <div className="comparacion-bodegas__tooltip-row">
        <span className="comparacion-bodegas__tooltip-label">ERP</span>
        <strong className="comparacion-bodegas__tooltip-value erp">
          {formatearMoneda(item.valorErp)}
        </strong>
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
  // NORMALIZAR DATOS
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

  // ESTADO VACÍO
  if (datosGrafica.length === 0) {
    return (
      <section className="comparacion-bodegas">
        <div className="comparacion-bodegas__empty">
          <div className="comparacion-bodegas__empty-icon">—</div>

          <h3>Sin datos para comparar</h3>

          <p>
            No existe información suficiente para mostrar la comparación entre
            ERP y Valorizado.
          </p>
        </div>
      </section>
    );
  }

  // RENDER
  return (
    <section className="comparacion-bodegas" aria-label="Distribución comparativa por bodega">
      {/* ENCABEZADO DE LA DISTRIBUCIÓN */}
      <header className="comparacion-bodegas__header">
        <div className="comparacion-bodegas__heading">
          <span className="comparacion-bodegas__eyebrow">
            DETALLE POR UBICACIÓN
          </span>

          <h3 className="comparacion-bodegas__title">Distribución por bodega</h3>

          <p className="comparacion-bodegas__description">
            Comparación del valor del inventario en cada bodega.
          </p>
        </div>

        <div className="comparacion-bodegas__legend">
          <div className="comparacion-bodegas__legend-item">
            <span className="comparacion-bodegas__legend-dot valorizado" />
            <span>Valorizado</span>
          </div>

          <div className="comparacion-bodegas__legend-item">
            <span className="comparacion-bodegas__legend-dot erp" />
            <span>ERP</span>
          </div>
        </div>
      </header>

      {/* GRÁFICA */}
      <div className="comparacion-bodegas__chart-panel">
        <div className="comparacion-bodegas__chart-heading">
          <span className="comparacion-bodegas__chart-count">
            {datosGrafica.length}{" "}
            {datosGrafica.length === 1 ? "bodega" : "bodegas"}
          </span>
        </div>

        <div className="comparacion-bodegas__chart">
          <ResponsiveContainer width="100%" height={430}>
            <BarChart
              data={datosGrafica}
              margin={{
                top: 12,
                right: 18,
                bottom: 30,
                left: 8,
              }}
              barCategoryGap="24%"
              barGap={6}
            >
              <defs>
                <linearGradient id="cbValorizadoGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#3f9860" />
                  <stop offset="100%" stopColor="#1d6038" />
                </linearGradient>
                <linearGradient id="cbErpGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#c99a65" />
                  <stop offset="100%" stopColor="#946535" />
                </linearGradient>
              </defs>
              <CartesianGrid
                horizontal={true}
                vertical={false}
                stroke="#dce8de"
                strokeDasharray="4 5"
              />

              <XAxis
                type="category"
                dataKey="nombreCorto"
                interval={0}
                angle={datosGrafica.length > 5 ? -28 : 0}
                textAnchor={datosGrafica.length > 5 ? "end" : "middle"}
                height={datosGrafica.length > 5 ? 76 : 42}
                tick={{
                  fontSize: 10,
                  fill: "#536b5b",
                  fontWeight: 650,
                }}
                axisLine={false}
                tickLine={false}
                tickMargin={10}
              />

              <YAxis
                type="number"
                tickFormatter={(valor) =>
                  `$${(Number(valor) / 1000000).toFixed(0)} M`
                }
                tick={{
                  fontSize: 10,
                  fill: "#718176",
                  fontWeight: 550,
                }}
                axisLine={false}
                tickLine={false}
                tickMargin={8}
                width={58}
              />

              <Tooltip
                cursor={{
                  fill: "rgba(35, 122, 69, 0.045)",
                  radius: 8,
                }}
                content={<TooltipPersonalizado />}
              />

              <Bar
                dataKey="valorValorizado"
                name="Valorizado"
                fill="url(#cbValorizadoGradient)"
                radius={[7, 7, 0, 0]}
                maxBarSize={34}
                isAnimationActive={true}
                animationDuration={850}
                animationEasing="ease-out"
              />

              <Bar
                dataKey="valorErp"
                name="ERP"
                fill="url(#cbErpGradient)"
                radius={[7, 7, 0, 0]}
                maxBarSize={34}
                isAnimationActive={true}
                animationDuration={850}
                animationEasing="ease-out"
              />
            </BarChart>
          </ResponsiveContainer>
        </div>

        <footer className="comparacion-bodegas__footer">
          <span className="comparacion-bodegas__footer-dot" />
          <span>
            Los valores se presentan según la información disponible para cada
            bodega.
          </span>
        </footer>
      </div>
    </section>
  );
}
