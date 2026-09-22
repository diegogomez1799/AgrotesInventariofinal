// ============================================================
// RankingProductos.jsx
// ============================================================
//
// TOP PRODUCTOS POR VALOR VALORIZADO
//
// ============================================================

import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";

import "./RankingProductos.css";

// ============================================================
// CONFIGURACIÓN
// ============================================================

const MAX_PRODUCTOS_GRAFICA = 7;

const COLORES_GRAFICA = [
  "#2e7d32",
  "#4caf50",
  "#81c784",
  "#f9a825",
  "#ffb300",
  "#8d6e63",
  "#29b6f6",
  "#b0bec5",
];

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
  return `${Number(valor || 0).toFixed(1)}%`;
}

// ============================================================
// FORMATEAR CANTIDAD
// ============================================================

function formatearCantidad(valor) {
  return new Intl.NumberFormat("es-CO", {
    maximumFractionDigits: 2,
  }).format(Number(valor || 0));
}

// ============================================================
// TOOLTIP
// ============================================================

function TooltipProductos({ active, payload }) {
  if (!active || !payload || payload.length === 0) {
    return null;
  }

  const item = payload[0]?.payload;

  if (!item) {
    return null;
  }

  return (
    <div className="ranking-productos__tooltip">
      <div className="ranking-productos__tooltip-name">{item.nombre}</div>

      {!item.esOtros && (
        <div className="ranking-productos__tooltip-code">
          Código {item.codigo || "—"}
        </div>
      )}

      <div className="ranking-productos__tooltip-row">
        <span>Valor</span>

        <strong>{formatearMoneda(item.valor)}</strong>
      </div>

      <div className="ranking-productos__tooltip-row">
        <span>Participación</span>

        <strong>{formatearPorcentaje(item.porcentaje)}</strong>
      </div>

      {!item.esOtros &&
        item.cantidad !== null &&
        item.cantidad !== undefined && (
          <div className="ranking-productos__tooltip-row">
            <span>Cantidad</span>

            <strong>{formatearCantidad(item.cantidad)}</strong>
          </div>
        )}

      {!item.esOtros &&
        item.numeroBodegas !== null &&
        item.numeroBodegas !== undefined && (
          <div className="ranking-productos__tooltip-row">
            <span>Bodegas</span>

            <strong>{item.numeroBodegas}</strong>
          </div>
        )}
    </div>
  );
}

// ============================================================
// COMPONENTE
// ============================================================

export default function RankingProductos({
  datos = [],
  valorTotalInventario = null,
}) {
  // ==========================================================
  // ESTADO VACÍO
  // ==========================================================

  if (!Array.isArray(datos) || datos.length === 0) {
    return (
      <article className="ranking-productos">
        <div className="ranking-productos__empty">
          <span className="ranking-productos__empty-icon">—</span>

          <h3>Sin productos disponibles</h3>

          <p>No hay información de productos para el período seleccionado.</p>
        </div>
      </article>
    );
  }

  // ==========================================================
  // NORMALIZAR DATOS
  // ==========================================================

  const datosNormalizados = datos
    .map((item, index) => ({
      nombre: item.nombre || "Producto sin nombre",

      codigo: item.codigo || "—",

      valor: Number(item.valorValorizado || 0),

      cantidad:
        item.cantidadValorizado !== null &&
        item.cantidadValorizado !== undefined
          ? Number(item.cantidadValorizado || 0)
          : null,

      numeroBodegas:
        item.numeroBodegas !== null && item.numeroBodegas !== undefined
          ? Number(item.numeroBodegas || 0)
          : null,

      indiceOriginal: index,
    }))
    .filter((item) => item.valor > 0)
    .sort((a, b) => b.valor - a.valor);

  // ==========================================================
  // TOTAL REAL DEL INVENTARIO
  // ==========================================================
  //
  // El total oficial viene del resumen del período.
  //
  // Si no llega, usamos como respaldo la suma de los datos.
  //
  // ==========================================================

  const sumaDatos = datosNormalizados.reduce(
    (total, item) => total + item.valor,
    0,
  );

  const totalInventario =
    valorTotalInventario !== null &&
    valorTotalInventario !== undefined &&
    Number.isFinite(Number(valorTotalInventario))
      ? Number(valorTotalInventario)
      : sumaDatos;

  // ==========================================================
  // PRINCIPALES
  // ==========================================================

  const principales = datosNormalizados
    .slice(0, MAX_PRODUCTOS_GRAFICA)
    .map((item) => ({
      ...item,

      porcentaje:
        totalInventario === 0 ? 0 : (item.valor / totalInventario) * 100,
    }));

  // ==========================================================
  // VALOR DE OTROS
  // ==========================================================
  //
  // Se calcula contra el TOTAL REAL del inventario.
  //
  // De esta manera el donut siempre representa el 100%.
  //
  // ==========================================================

  const valorPrincipales = principales.reduce(
    (total, item) => total + item.valor,
    0,
  );

  const valorOtros = Math.max(0, totalInventario - valorPrincipales);

  const porcentajeOtros =
    totalInventario === 0 ? 0 : (valorOtros / totalInventario) * 100;

  // ==========================================================
  // DATOS DE LA GRÁFICA
  // ==========================================================

  const datosGrafica = [...principales];

  if (valorOtros > 0) {
    datosGrafica.push({
      nombre: "Otros productos",
      codigo: "—",
      valor: valorOtros,
      cantidad: null,
      numeroBodegas: null,
      porcentaje: porcentajeOtros,
      esOtros: true,
    });
  }

  // ==========================================================
  // RENDER
  // ==========================================================

  return (
    <article className="ranking-productos">
      {/* ====================================================
          HEADER
      ==================================================== */}

      <header className="ranking-productos__header">
        <div>
          <span className="ranking-productos__eyebrow">VALORIZADO</span>

          <h2 className="ranking-productos__title">Productos de mayor valor</h2>

          <p className="ranking-productos__description">
            Participación de los productos con mayor peso en el inventario.
          </p>
        </div>

        <span className="ranking-productos__badge">
          TOP {Math.min(MAX_PRODUCTOS_GRAFICA, datosNormalizados.length)}
        </span>
      </header>

      {/* ====================================================
          BODY
      ==================================================== */}

      <div className="ranking-productos__body">
        {/* ==================================================
            VISUAL
        ================================================== */}

        <div className="ranking-productos__visual">
          <div className="ranking-productos__chart">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={datosGrafica}
                  dataKey="valor"
                  nameKey="nombre"
                  cx="50%"
                  cy="48%"
                  innerRadius="58%"
                  outerRadius="84%"
                  paddingAngle={2}
                  stroke="none"
                >
                  {datosGrafica.map((item, index) => (
                    <Cell
                      key={`${item.nombre}-${index}`}
                      fill={
                        item.esOtros
                          ? COLORES_GRAFICA[COLORES_GRAFICA.length - 1]
                          : COLORES_GRAFICA[
                              index % (COLORES_GRAFICA.length - 1)
                            ]
                      }
                    />
                  ))}
                </Pie>

                <Tooltip
                  content={<TooltipProductos />}
                  position={{
                    x: 8,
                    y: 8,
                  }}
                  wrapperStyle={{
                    zIndex: 10,
                    pointerEvents: "none",
                  }}
                />
              </PieChart>
            </ResponsiveContainer>

            {/* ==============================================
                CENTRO DEL DONUT
            ============================================== */}

            <div className="ranking-productos__center">
              <span>Inventario total</span>

              <strong>{formatearMoneda(totalInventario)}</strong>
            </div>
          </div>

          {/* ==================================================
              LEYENDA
          ================================================== */}

          <div className="ranking-productos__legend">
            {datosGrafica.map((item, index) => (
              <div
                className="ranking-productos__legend-item"
                key={`${item.nombre}-legend-${index}`}
              >
                <span
                  className="ranking-productos__legend-dot"
                  style={{
                    background: item.esOtros
                      ? COLORES_GRAFICA[COLORES_GRAFICA.length - 1]
                      : COLORES_GRAFICA[index % (COLORES_GRAFICA.length - 1)],
                  }}
                />

                <span
                  className="ranking-productos__legend-name"
                  title={item.nombre}
                >
                  {item.nombre}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* ==================================================
            TOP PRODUCTOS
        ================================================== */}

        <div className="ranking-productos__summary">
          <div className="ranking-productos__summary-header">
            <span>TOP PRODUCTOS</span>

            <strong>{principales.length}</strong>
          </div>

          <div className="ranking-productos__summary-list">
            {principales.map((item, index) => (
              <div
                className="ranking-productos__summary-item"
                key={`${item.codigo}-${item.indiceOriginal}`}
              >
                <div className="ranking-productos__summary-rank">
                  {String(index + 1).padStart(2, "0")}
                </div>

                <div className="ranking-productos__summary-main">
                  <div
                    className="ranking-productos__summary-name"
                    title={item.nombre}
                  >
                    {item.nombre}
                  </div>

                  <div className="ranking-productos__summary-meta">
                    {formatearPorcentaje(item.porcentaje)}
                  </div>
                </div>

                <strong className="ranking-productos__summary-value">
                  {formatearMoneda(item.valor)}
                </strong>
              </div>
            ))}

            {valorOtros > 0 && (
              <div className="ranking-productos__summary-item ranking-productos__summary-item--others">
                <div className="ranking-productos__summary-rank">+</div>

                <div className="ranking-productos__summary-main">
                  <div className="ranking-productos__summary-name">
                    Otros productos
                  </div>

                  <div className="ranking-productos__summary-meta">
                    {formatearPorcentaje(porcentajeOtros)}
                  </div>
                </div>

                <strong className="ranking-productos__summary-value">
                  {formatearMoneda(valorOtros)}
                </strong>
              </div>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}
