// ============================================================
// RankingDiferencias.jsx
// MAYORES DIFERENCIAS ERP VS VALORIZADO
// ============================================================

import { useEffect, useMemo, useState } from "react";
import "./RankingDiferencias.css";

const PRODUCTOS_POR_PAGINA = 10;

function formatearMoneda(valor) {
  return new Intl.NumberFormat("es-CO", {
    style: "currency",
    currency: "COP",
    maximumFractionDigits: 0,
  }).format(Number(valor || 0));
}

function formatearPorcentaje(valor) {
  if (valor === null || valor === undefined || Number.isNaN(Number(valor))) {
    return "—";
  }

  const numero = Number(valor);
  return `${numero > 0 ? "+" : ""}${numero.toFixed(2)}%`;
}

function obtenerClaseDiferencia(valor) {
  if (Number(valor) > 0) return "is-positive";
  if (Number(valor) < 0) return "is-negative";
  return "is-neutral";
}

export default function RankingDiferencias({ datos = [] }) {
  const [paginaActual, setPaginaActual] = useState(1);

  const datosNormalizados = useMemo(() => {
    if (!Array.isArray(datos)) return [];

    return datos
      .map((item, index) => ({
        nombre: item.nombre || "Producto sin nombre",
        codigo: item.codigo || "—",
        diferencia: Number(item.diferencia || 0),
        diferenciaAbsoluta: Number(
          item.diferenciaAbsoluta ?? Math.abs(Number(item.diferencia || 0)),
        ),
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
  }, [datos]);

  const totalPaginas = Math.max(
    1,
    Math.ceil(datosNormalizados.length / PRODUCTOS_POR_PAGINA),
  );

  useEffect(() => {
    setPaginaActual(1);
  }, [datos]);

  useEffect(() => {
    if (paginaActual > totalPaginas) setPaginaActual(totalPaginas);
  }, [paginaActual, totalPaginas]);

  const inicio = (paginaActual - 1) * PRODUCTOS_POR_PAGINA;
  const productosPagina = datosNormalizados.slice(
    inicio,
    inicio + PRODUCTOS_POR_PAGINA,
  );

  const maximoAbsoluto = Math.max(
    1,
    ...datosNormalizados.map((item) => Math.abs(item.diferencia)),
  );

  const diferenciasPositivas = datosNormalizados.filter(
    (item) => item.diferencia > 0,
  ).length;
  const diferenciasNegativas = datosNormalizados.filter(
    (item) => item.diferencia < 0,
  ).length;
  const diferenciasNeutras = datosNormalizados.filter(
    (item) => item.diferencia === 0,
  ).length;

  const mayorDiferencia = datosNormalizados[0] ?? null;

  const cambiarPagina = (direccion) => {
    setPaginaActual((pagina) =>
      Math.min(totalPaginas, Math.max(1, pagina + direccion)),
    );
  };

  if (datosNormalizados.length === 0) {
    return (
      <article className="ranking-diferencias">
        <header className="ranking-diferencias__header">
          <div>
            <span className="ranking-diferencias__eyebrow">CONTROL</span>
            <h2 className="ranking-diferencias__title">Mayores diferencias</h2>
            <p className="ranking-diferencias__description">
              Productos con mayor desviación entre ERP y Valorizado.
            </p>
          </div>
        </header>
        <div className="ranking-diferencias__empty">
          <span className="ranking-diferencias__empty-icon">✓</span>
          <h3>Sin diferencias detectadas</h3>
          <p>No hay productos con diferencias para el período seleccionado.</p>
        </div>
      </article>
    );
  }

  return (
    <article className="ranking-diferencias">
      <header className="ranking-diferencias__header">
        <div>
          <span className="ranking-diferencias__eyebrow">CONTROL</span>
          <h2 className="ranking-diferencias__title">Mayores diferencias</h2>
          <p className="ranking-diferencias__description">
            Productos con mayor desviación entre ERP y Valorizado.
          </p>
        </div>
        <span className="ranking-diferencias__badge">
          TOP {Math.min(PRODUCTOS_POR_PAGINA, datosNormalizados.length)}
        </span>
      </header>

      <div className="ranking-diferencias__counters">
        <div className="ranking-diferencias__counter ranking-diferencias__counter--positive">
          <span>ERP SUPERIOR</span>
          <strong>{diferenciasPositivas}</strong>
        </div>
        <div className="ranking-diferencias__counter ranking-diferencias__counter--negative">
          <span>VALORIZADO SUPERIOR</span>
          <strong>{diferenciasNegativas}</strong>
        </div>
        <div className="ranking-diferencias__counter ranking-diferencias__counter--neutral">
          <span>SIN DIFERENCIA</span>
          <strong>{diferenciasNeutras}</strong>
        </div>
      </div>

      {mayorDiferencia && (
        <div className="ranking-diferencias__highlight">
          <div className="ranking-diferencias__highlight-copy">
            <span>MAYOR DESVIACIÓN</span>
            <strong title={mayorDiferencia.nombre}>{mayorDiferencia.nombre}</strong>
          </div>
          <div className="ranking-diferencias__highlight-value">
            <strong className={obtenerClaseDiferencia(mayorDiferencia.diferencia)}>
              {mayorDiferencia.diferencia > 0 ? "+" : ""}
              {formatearMoneda(mayorDiferencia.diferencia)}
            </strong>
            <small>{formatearPorcentaje(mayorDiferencia.diferenciaPorcentaje)}</small>
          </div>
        </div>
      )}

      <section className="ranking-diferencias__results" aria-label="Productos con mayores diferencias">
        <div className="ranking-diferencias__results-heading">
          <span>PRODUCTO</span>
          <div className="ranking-diferencias__axis-legend">
            <span>VALORIZADO SUPERIOR</span>
            <i />
            <span>ERP SUPERIOR</span>
          </div>
          <span className="ranking-diferencias__amount-heading">DIFERENCIA</span>
        </div>

        <div className="ranking-diferencias__list">
          {productosPagina.map((item, index) => {
            const ancho = (Math.abs(item.diferencia) / maximoAbsoluto) * 50;
            const esNegativa = item.diferencia < 0;
            const esPositiva = item.diferencia > 0;
            const posicion = inicio + index + 1;

            return (
              <div
                className="ranking-diferencias__item"
                key={`${item.codigo}-${item.indiceOriginal}`}
                tabIndex={0}
                aria-label={`${item.nombre}, código ${item.codigo}. Diferencia ${formatearMoneda(item.diferencia)}. Pasa el cursor o enfoca para ver el detalle.`}
              >
                <div className="ranking-diferencias__product">
                  <span className="ranking-diferencias__position">
                    {String(posicion).padStart(2, "0")}
                  </span>
                  <div className="ranking-diferencias__product-copy">
                    <strong>{item.nombre}</strong>
                    <small>{formatearPorcentaje(item.diferenciaPorcentaje)}</small>
                  </div>
                </div>

                <div className="ranking-diferencias__bar-track" aria-label={`Diferencia ${formatearMoneda(item.diferencia)}`}>
                  <div className="ranking-diferencias__bar-half ranking-diferencias__bar-half--left">
                    {esNegativa && (
                      <span
                        className="ranking-diferencias__bar ranking-diferencias__bar--negative"
                        style={{ width: `${ancho}%` }}
                      />
                    )}
                  </div>
                  <span className="ranking-diferencias__zero" />
                  <div className="ranking-diferencias__bar-half ranking-diferencias__bar-half--right">
                    {esPositiva && (
                      <span
                        className="ranking-diferencias__bar ranking-diferencias__bar--positive"
                        style={{ width: `${ancho}%` }}
                      />
                    )}
                  </div>
                </div>

                <strong className={`ranking-diferencias__value ${obtenerClaseDiferencia(item.diferencia)}`}>
                  {item.diferencia > 0 ? "+" : item.diferencia < 0 ? "−" : ""}
                  {formatearMoneda(Math.abs(item.diferencia))}
                </strong>

                <div className="ranking-diferencias__tooltip" role="tooltip">
                  <strong className="ranking-diferencias__tooltip-name">{item.nombre}</strong>
                  <span className="ranking-diferencias__tooltip-code">Código {item.codigo}</span>
                  <div className="ranking-diferencias__tooltip-row">
                    <span>Diferencia</span>
                    <strong className={obtenerClaseDiferencia(item.diferencia)}>
                      {item.diferencia > 0 ? "+" : item.diferencia < 0 ? "−" : ""}{formatearMoneda(Math.abs(item.diferencia))}
                    </strong>
                  </div>
                  <div className="ranking-diferencias__tooltip-row">
                    <span>Variación</span>
                    <strong className={obtenerClaseDiferencia(item.diferencia)}>{formatearPorcentaje(item.diferenciaPorcentaje)}</strong>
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
              </div>
            );
          })}
        </div>
      </section>

      <footer className="ranking-diferencias__pagination">
        <span>
          {inicio + 1}–{Math.min(inicio + PRODUCTOS_POR_PAGINA, datosNormalizados.length)} de {datosNormalizados.length}
        </span>
        <div className="ranking-diferencias__pagination-controls">
          <button type="button" onClick={() => cambiarPagina(-1)} disabled={paginaActual === 1}>
            ← Anterior
          </button>
          <strong>{paginaActual} / {totalPaginas}</strong>
          <button type="button" onClick={() => cambiarPagina(1)} disabled={paginaActual === totalPaginas}>
            Siguiente →
          </button>
        </div>
      </footer>
    </article>
  );
}
