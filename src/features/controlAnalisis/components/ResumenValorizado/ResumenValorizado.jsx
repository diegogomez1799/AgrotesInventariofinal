// ============================================================
// ResumenValorizado.jsx
// ============================================================
//
// RESUMEN VISUAL DEL VALORIZADO
//
// Muestra:
// - Valor total del inventario.
// - Total de productos.
// - Total de bodegas.
//
// ============================================================

import "./ResumenValorizado.css";

function formatearMoneda(valor) {
  return new Intl.NumberFormat("es-CO", {
    style: "currency",
    currency: "COP",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(Number(valor ?? 0));
}

function formatearNumero(valor) {
  return new Intl.NumberFormat("es-CO").format(Number(valor ?? 0));
}

export default function ResumenValorizado({ resumen, cargando = false }) {
  if (cargando) {
    return (
      <section className="resumen-valorizado">
        <div className="resumen-valorizado__card resumen-valorizado__card--loading" />
        <div className="resumen-valorizado__card resumen-valorizado__card--loading" />
        <div className="resumen-valorizado__card resumen-valorizado__card--loading" />
      </section>
    );
  }

  if (!resumen) {
    return null;
  }

  // ==========================================================
  // NORMALIZAR DATOS
  // ==========================================================

  const datos =
    resumen.tipo === "general"
      ? resumen.resumen
      : (resumen.datos?.resumen ?? null);

  if (!datos) {
    return null;
  }

  const totalProductos = datos.totalProductos ?? 0;

  const totalBodegas =
    resumen.tipo === "general" ? (datos.totalBodegas ?? 0) : 1;

  const valorTotal = datos.valorTotal ?? 0;

  return (
    <section className="resumen-valorizado">
      {/* ======================================================
          VALOR TOTAL
      ====================================================== */}

      <article className="resumen-valorizado__card resumen-valorizado__card--principal">
        <div className="resumen-valorizado__icon">$</div>

        <div className="resumen-valorizado__content">
          <span className="resumen-valorizado__label">
            Valor total del inventario
          </span>

          <strong className="resumen-valorizado__value resumen-valorizado__value--money">
            {formatearMoneda(valorTotal)}
          </strong>

          <span className="resumen-valorizado__helper">
            Valor valorizado del período consultado
          </span>
        </div>
      </article>

      {/* ======================================================
          PRODUCTOS
      ====================================================== */}

      <article className="resumen-valorizado__card">
        <div className="resumen-valorizado__icon resumen-valorizado__icon--accent">
          #
        </div>

        <div className="resumen-valorizado__content">
          <span className="resumen-valorizado__label">Productos</span>

          <strong className="resumen-valorizado__value">
            {formatearNumero(totalProductos)}
          </strong>

          <span className="resumen-valorizado__helper">
            Registros de producto valorizados
          </span>
        </div>
      </article>

      {/* ======================================================
          BODEGAS
      ====================================================== */}

      <article className="resumen-valorizado__card">
        <div className="resumen-valorizado__icon resumen-valorizado__icon--earth">
          B
        </div>

        <div className="resumen-valorizado__content">
          <span className="resumen-valorizado__label">Bodegas</span>

          <strong className="resumen-valorizado__value">
            {formatearNumero(totalBodegas)}
          </strong>

          <span className="resumen-valorizado__helper">
            Bodegas incluidas en la consulta
          </span>
        </div>
      </article>
    </section>
  );
}
