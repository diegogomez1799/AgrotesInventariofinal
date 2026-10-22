import { useState } from "react";
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";

import "./RankingProductos.css";

// ============================================================
// CONFIGURACIÓN
// ============================================================

const PRODUCTOS_POR_PAGINA = 10;

const COLORES_GRAFICA = [
  "#2e7d32",
  "#4caf50",
  "#81c784",
  "#f9a825",
  "#ffb300",
  "#8d6e63",
  "#29b6f6",
  "#7e57c2",
  "#ec407a",
  "#26a69a",
  "#b0bec5",
];

// ============================================================
// FORMATEADORES
// ============================================================

function formatearMoneda(valor) {
  return new Intl.NumberFormat("es-CO", {
    style: "currency",
    currency: "COP",
    maximumFractionDigits: 0,
  }).format(Number(valor || 0));
}

function formatearPorcentaje(valor) {
  return `${Number(valor || 0).toFixed(1)}%`;
}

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

      {!item.esOtros && item.cantidad != null && (
        <div className="ranking-productos__tooltip-row">
          <span>Cantidad</span>
          <strong>{formatearCantidad(item.cantidad)}</strong>
        </div>
      )}

      {!item.esOtros && item.numeroBodegas != null && (
        <div className="ranking-productos__tooltip-row">
          <span>Bodegas</span>
          <strong>{item.numeroBodegas}</strong>
        </div>
      )}
    </div>
  );
}

// ============================================================
// COMPONENTE PRINCIPAL
// ============================================================

export default function RankingProductos({
  datos = [],
  valorTotalInventario = null,
}) {
  const [paginaActual, setPaginaActual] = useState(1);

  // ==========================================================
  // NORMALIZAR Y ORDENAR DATOS
  // ==========================================================

  const datosNormalizados = (Array.isArray(datos) ? datos : [])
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
    .filter((item) => Number.isFinite(item.valor) && item.valor > 0)
    .sort((a, b) => b.valor - a.valor);

  // ==========================================================
  // PAGINACIÓN
  // ==========================================================

  const totalProductos = datosNormalizados.length;

  const totalPaginas = Math.max(
    1,
    Math.ceil(totalProductos / PRODUCTOS_POR_PAGINA),
  );

  // Evita quedar en una página inexistente si cambian los datos.
  const pagina = Math.min(paginaActual, totalPaginas);

  const indiceInicial = (pagina - 1) * PRODUCTOS_POR_PAGINA;

  const indiceFinal = Math.min(
    indiceInicial + PRODUCTOS_POR_PAGINA,
    totalProductos,
  );

  // Los 10 productos que corresponden a la página actual.
  const productosPagina = datosNormalizados.slice(indiceInicial, indiceFinal);

  // ==========================================================
  // TOTAL OFICIAL DEL INVENTARIO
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
  // PRODUCTOS DE LA PÁGINA ACTUAL
  // ==========================================================

  const principales = productosPagina.map((item) => ({
    ...item,
    porcentaje:
      totalInventario === 0 ? 0 : (item.valor / totalInventario) * 100,
  }));

  // ==========================================================
  // OTROS PRODUCTOS PARA EL GRÁFICO
  // ==========================================================

  // El gráfico muestra los productos de la página actual.
  // "Otros productos" representa el valor restante del inventario.

  const valorPrincipales = principales.reduce(
    (total, item) => total + item.valor,
    0,
  );

  const valorOtros = Math.max(0, totalInventario - valorPrincipales);

  const porcentajeOtros =
    totalInventario === 0 ? 0 : (valorOtros / totalInventario) * 100;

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
  // ESTADO VACÍO
  // ==========================================================

  if (totalProductos === 0) {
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
  // RENDER
  // ==========================================================

  return (
    <article className="ranking-productos">
      {/* HEADER */}

      <header className="ranking-productos__header">
        <div>
          <span className="ranking-productos__eyebrow">VALORIZADO</span>

          <h2 className="ranking-productos__title">Productos de mayor valor</h2>

          <p className="ranking-productos__description">
            Participación de los productos con mayor peso en el inventario.
          </p>
        </div>

        <span className="ranking-productos__badge">
          TOP {PRODUCTOS_POR_PAGINA}
        </span>
      </header>

      {/* CUERPO */}

      <div className="ranking-productos__body">
        {/* GRÁFICO */}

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
                  position={{ x: 8, y: 8 }}
                  wrapperStyle={{
                    zIndex: 10,
                    pointerEvents: "none",
                  }}
                />
              </PieChart>
            </ResponsiveContainer>

            {/* TOTAL DEL INVENTARIO */}

            <div className="ranking-productos__center">
              <span>Inventario total</span>
              <strong>{formatearMoneda(totalInventario)}</strong>
            </div>
          </div>

          {/* LEYENDA */}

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

        {/* LISTADO DEL RANKING */}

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
                  {String(indiceInicial + index + 1).padStart(2, "0")}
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

          {/* PAGINACIÓN */}

          <div className="ranking-productos__pagination">
            <span className="ranking-productos__pagination-info">
              {indiceInicial + 1}–{indiceFinal} de {totalProductos}
            </span>

            <div className="ranking-productos__pagination-controls">
              <button
                type="button"
                className="ranking-productos__page-button"
                onClick={() =>
                  setPaginaActual((actual) => Math.max(1, actual - 1))
                }
                disabled={pagina <= 1}
                aria-label="Página anterior"
              >
                ← Anterior
              </button>

              <span className="ranking-productos__page-number">
                {pagina} / {totalPaginas}
              </span>

              <button
                type="button"
                className="ranking-productos__page-button"
                onClick={() =>
                  setPaginaActual((actual) =>
                    Math.min(totalPaginas, actual + 1),
                  )
                }
                disabled={pagina >= totalPaginas}
                aria-label="Página siguiente"
              >
                Siguiente →
              </button>
            </div>
          </div>
        </div>
      </div>
    </article>
  );
}
