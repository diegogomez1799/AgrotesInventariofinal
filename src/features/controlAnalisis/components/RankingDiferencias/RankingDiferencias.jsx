// ============================================================
// RankingDiferencias.jsx
// ============================================================
//
// TOP PRODUCTOS CON MAYOR DIFERENCIA
//
// ============================================================

import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import "./RankingDiferencias.css";

// ============================================================
// CONFIGURACIÓN
// ============================================================

const MAX_PRODUCTOS_GRAFICA = 7;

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

  const numero = Number(valor);

  return `${numero > 0 ? "+" : ""}${numero.toFixed(2)}%`;
}

// ============================================================
// OBTENER CLASE
// ============================================================

function obtenerClaseDiferencia(valor) {
  if (Number(valor) > 0) {
    return "is-positive";
  }

  if (Number(valor) < 0) {
    return "is-negative";
  }

  return "is-neutral";
}

// ============================================================
// FORMATEAR EJE
// ============================================================

function formatearEje(valor) {
  const numero = Number(valor || 0);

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

function TooltipDiferencias({ active, payload }) {
  if (!active || !payload || payload.length === 0) {
    return null;
  }

  const item = payload[0]?.payload;

  if (!item) {
    return null;
  }

  const clase = obtenerClaseDiferencia(item.diferencia);

  return (
    <div className="ranking-diferencias__tooltip">
      <div className="ranking-diferencias__tooltip-name">{item.nombre}</div>

      <div className="ranking-diferencias__tooltip-code">
        Código {item.codigo || "—"}
      </div>

      <div className="ranking-diferencias__tooltip-row">
        <span>Diferencia</span>

        <strong className={clase}>
          {item.diferencia > 0 ? "+" : ""}
          {formatearMoneda(item.diferencia)}
        </strong>
      </div>

      <div className="ranking-diferencias__tooltip-row">
        <span>Variación</span>

        <strong className={clase}>
          {formatearPorcentaje(item.diferenciaPorcentaje)}
        </strong>
      </div>

      <div className="ranking-diferencias__tooltip-row">
        <span>Valorizado</span>

        <strong>{formatearMoneda(item.valorValorizado)}</strong>
      </div>

      <div className="ranking-diferencias__tooltip-row">
        <span>ERP</span>

        <strong>{formatearMoneda(item.valorErp)}</strong>
      </div>
    </div>
  );
}

// ============================================================
// COMPONENTE
// ============================================================

export default function RankingDiferencias({ datos = [] }) {
  // ==========================================================
  // ESTADO VACÍO
  // ==========================================================

  if (!Array.isArray(datos) || datos.length === 0) {
    return (
      <article className="ranking-diferencias">
        <div className="ranking-diferencias__empty">
          <span className="ranking-diferencias__empty-icon">✓</span>

          <h3>Sin diferencias detectadas</h3>

          <p>No hay productos con diferencias para el período seleccionado.</p>
        </div>
      </article>
    );
  }

  // ==========================================================
  // NORMALIZACIÓN
  // ==========================================================

  const datosNormalizados = datos
    .map((item, index) => ({
      nombre: item.nombre || "Producto sin nombre",

      codigo: item.codigo || "—",

      diferencia: Number(item.diferencia || 0),

      diferenciaAbsoluta: Number(item.diferenciaAbsoluta || 0),

      diferenciaPorcentaje:
        item.diferenciaPorcentaje !== null &&
        item.diferenciaPorcentaje !== undefined
          ? Number(item.diferenciaPorcentaje)
          : null,

      valorValorizado: Number(item.valorValorizado || 0),

      valorErp: Number(item.valorErp || 0),

      indiceOriginal: index,
    }))
    .sort((a, b) => b.diferenciaAbsoluta - a.diferenciaAbsoluta);

  // ==========================================================
  // PRINCIPALES
  // ==========================================================

  const principales = datosNormalizados.slice(0, MAX_PRODUCTOS_GRAFICA);

  // ==========================================================
  // CONTADORES
  // ==========================================================

  const diferenciasPositivas = datosNormalizados.filter(
    (item) => item.diferencia > 0,
  ).length;

  const diferenciasNegativas = datosNormalizados.filter(
    (item) => item.diferencia < 0,
  ).length;

  const diferenciasNeutras = datosNormalizados.filter(
    (item) => item.diferencia === 0,
  ).length;

  // ==========================================================
  // MAYOR DIFERENCIA
  // ==========================================================

  const mayorDiferencia = principales[0] ?? null;

  // ==========================================================
  // DATOS DE GRÁFICA
  // ==========================================================

  const datosGrafica = [...principales].reverse().map((item) => ({
    ...item,

    etiqueta:
      item.nombre.length > 22 ? `${item.nombre.slice(0, 22)}...` : item.nombre,
  }));

  // ==========================================================
  // RENDER
  // ==========================================================

  return (
    <article className="ranking-diferencias">
      {/* ====================================================
          HEADER
      ==================================================== */}

      <header className="ranking-diferencias__header">
        <div>
          <span className="ranking-diferencias__eyebrow">CONTROL</span>

          <h2 className="ranking-diferencias__title">Mayores diferencias</h2>

          <p className="ranking-diferencias__description">
            Productos con mayor desviación entre ERP y Valorizado.
          </p>
        </div>

        <span className="ranking-diferencias__badge">
          TOP {Math.min(MAX_PRODUCTOS_GRAFICA, datosNormalizados.length)}
        </span>
      </header>

      {/* ====================================================
          CUERPO
      ==================================================== */}

      <div className="ranking-diferencias__body">
        {/* ==================================================
            GRÁFICA
        ================================================== */}

        <div className="ranking-diferencias__chart">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={datosGrafica}
              layout="vertical"
              margin={{
                top: 8,
                right: 18,
                left: 5,
                bottom: 8,
              }}
            >
              <CartesianGrid strokeDasharray="3 3" horizontal={false} />

              <XAxis
                type="number"
                axisLine={false}
                tickLine={false}
                tick={{
                  fontSize: 9,
                }}
                tickFormatter={formatearEje}
              />

              <YAxis
                type="category"
                dataKey="etiqueta"
                width={115}
                axisLine={false}
                tickLine={false}
                tick={{
                  fontSize: 9,
                }}
              />

              <ReferenceLine x={0} stroke="#5d6d7e" strokeWidth={1} />

              <Tooltip
                content={<TooltipDiferencias />}
                position={{
                  x: 8,
                  y: 8,
                }}
                wrapperStyle={{
                  zIndex: 10,
                  pointerEvents: "none",
                }}
                cursor={{
                  fill: "rgba(44, 62, 80, 0.04)",
                }}
              />

              <Bar dataKey="diferencia" radius={[0, 5, 5, 0]} barSize={18}>
                {datosGrafica.map((item, index) => (
                  <Cell
                    key={`${item.codigo}-${index}`}
                    fill={
                      item.diferencia > 0
                        ? "#2e7d32"
                        : item.diferencia < 0
                          ? "#e53935"
                          : "#b0bec5"
                    }
                  />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* ==================================================
            RESUMEN
        ================================================== */}

        <div className="ranking-diferencias__summary">
          <div className="ranking-diferencias__summary-header">
            <span>TOP DIFERENCIAS</span>

            <strong>{principales.length}</strong>
          </div>

          {/* ==================================================
              CONTADORES
          ================================================== */}

          <div className="ranking-diferencias__counters">
            <div className="ranking-diferencias__counter">
              <span>ERP SUPERIOR</span>

              <strong className="is-positive">{diferenciasPositivas}</strong>
            </div>

            <div className="ranking-diferencias__counter">
              <span>VALORIZADO SUPERIOR</span>

              <strong className="is-negative">{diferenciasNegativas}</strong>
            </div>

            <div className="ranking-diferencias__counter">
              <span>SIN DIFERENCIA</span>

              <strong className="is-neutral">{diferenciasNeutras}</strong>
            </div>
          </div>

          {/* ==================================================
              MAYOR DESVIACIÓN
          ================================================== */}

          {mayorDiferencia && (
            <div className="ranking-diferencias__highlight">
              <span>MAYOR DESVIACIÓN</span>

              <strong>
                {formatearMoneda(mayorDiferencia.diferenciaAbsoluta)}
              </strong>

              <small title={mayorDiferencia.nombre}>
                {mayorDiferencia.nombre}
              </small>
            </div>
          )}

          {/* ==================================================
              LISTADO
          ================================================== */}

          <div className="ranking-diferencias__list">
            {principales.map((item, index) => {
              const claseDiferencia = obtenerClaseDiferencia(item.diferencia);

              return (
                <div
                  key={`${item.codigo}-${item.indiceOriginal}`}
                  className="ranking-diferencias__item"
                >
                  <div className="ranking-diferencias__position">
                    {String(index + 1).padStart(2, "0")}
                  </div>

                  <div className="ranking-diferencias__main">
                    <div
                      className="ranking-diferencias__name"
                      title={item.nombre}
                    >
                      {item.nombre}
                    </div>

                    <div className="ranking-diferencias__meta">
                      {formatearPorcentaje(item.diferenciaPorcentaje)}
                    </div>
                  </div>

                  <strong
                    className={`ranking-diferencias__value ${claseDiferencia}`}
                  >
                    {item.diferencia > 0 ? "+" : ""}

                    {formatearMoneda(item.diferencia)}
                  </strong>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </article>
  );
}
