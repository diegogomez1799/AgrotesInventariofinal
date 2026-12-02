import { useState } from "react";
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";

import "./RankingProductos.css";

// ============================================================
// CONFIGURACIÓN
// ============================================================

const PRODUCTOS_POR_PAGINA = 10;

const COLORES_GRAFICA = [
  "url(#ranking-verde-1)",
  "url(#ranking-verde-2)",
  "url(#ranking-verde-3)",
  "url(#ranking-verde-4)",
  "url(#ranking-verde-5)",
  "url(#ranking-tierra-1)",
  "url(#ranking-tierra-2)",
  "url(#ranking-tierra-3)",
  "url(#ranking-tierra-4)",
  "url(#ranking-arena)",
  "url(#ranking-otros)",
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

  const productoMayorValor = datosNormalizados[0] || null;
  const porcentajeProductoMayor =
    totalInventario > 0 && productoMayorValor
      ? (productoMayorValor.valor / totalInventario) * 100
      : 0;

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
                <defs>
                  <linearGradient id="ranking-verde-1" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor="#75b887" />
                    <stop offset="100%" stopColor="#287a48" />
                  </linearGradient>
                  <linearGradient id="ranking-verde-2" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor="#4f9b68" />
                    <stop offset="100%" stopColor="#193d2b" />
                  </linearGradient>
                  <linearGradient id="ranking-verde-3" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor="#a4c9a9" />
                    <stop offset="100%" stopColor="#5d946a" />
                  </linearGradient>
                  <linearGradient id="ranking-verde-4" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor="#8bb99a" />
                    <stop offset="100%" stopColor="#3f7955" />
                  </linearGradient>
                  <linearGradient id="ranking-verde-5" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor="#c2dbc5" />
                    <stop offset="100%" stopColor="#79a987" />
                  </linearGradient>
                  <linearGradient id="ranking-tierra-1" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor="#d5b184" />
                    <stop offset="100%" stopColor="#a97842" />
                  </linearGradient>
                  <linearGradient id="ranking-tierra-2" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor="#e2c49d" />
                    <stop offset="100%" stopColor="#b88752" />
                  </linearGradient>
                  <linearGradient id="ranking-tierra-3" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor="#bd956b" />
                    <stop offset="100%" stopColor="#89613c" />
                  </linearGradient>
                  <linearGradient id="ranking-tierra-4" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor="#ead9c2" />
                    <stop offset="100%" stopColor="#c7a77f" />
                  </linearGradient>
                  <linearGradient id="ranking-arena" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor="#f0e5d5" />
                    <stop offset="100%" stopColor="#d7c2a5" />
                  </linearGradient>
                  <linearGradient id="ranking-otros" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor="#dce5dc" />
                    <stop offset="100%" stopColor="#aab9ad" />
                  </linearGradient>
                </defs>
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
                    background: [
                      "linear-gradient(135deg, #75b887, #287a48)",
                      "linear-gradient(135deg, #4f9b68, #193d2b)",
                      "linear-gradient(135deg, #a4c9a9, #5d946a)",
                      "linear-gradient(135deg, #8bb99a, #3f7955)",
                      "linear-gradient(135deg, #c2dbc5, #79a987)",
                      "linear-gradient(135deg, #d5b184, #a97842)",
                      "linear-gradient(135deg, #e2c49d, #b88752)",
                      "linear-gradient(135deg, #bd956b, #89613c)",
                      "linear-gradient(135deg, #ead9c2, #c7a77f)",
                      "linear-gradient(135deg, #f0e5d5, #d7c2a5)",
                    ][item.esOtros ? 9 : index % 10],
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

          {/* LECTURA RÁPIDA DEL INVENTARIO */}

          <div className="ranking-productos__insights">
            <div className="ranking-productos__insight ranking-productos__insight--green">
              <span className="ranking-productos__insight-label">
                PRODUCTO DE MAYOR VALOR
              </span>
              <strong className="ranking-productos__insight-value">
                {formatearPorcentaje(porcentajeProductoMayor)}
              </strong>
              <span
                className="ranking-productos__insight-description"
                title={productoMayorValor?.nombre || ""}
              >
                {productoMayorValor?.nombre || "Sin información"}
              </span>
            </div>

            <div className="ranking-productos__insight ranking-productos__insight--earth">
              <span className="ranking-productos__insight-label">
                RESTO DEL INVENTARIO
              </span>
              <strong className="ranking-productos__insight-value">
                {formatearPorcentaje(porcentajeOtros)}
              </strong>
              <span className="ranking-productos__insight-description">
                Valor no representado por los productos de esta página
              </span>
            </div>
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
