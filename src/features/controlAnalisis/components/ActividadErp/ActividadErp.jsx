import "./ActividadErp.css";

// ============================================================
// FORMATEADORES
// ============================================================

function formatearNumero(valor) {
  const numero = Number(valor);

  if (!Number.isFinite(numero)) {
    return "0";
  }

  return new Intl.NumberFormat("es-CO").format(numero);
}

function obtenerIcono(documento) {
  const texto = String(documento ?? "").toUpperCase();

  if (texto.includes("INVENTARIO FÍSICO")) {
    return "📦";
  }

  if (texto.includes("CONSUMO")) {
    return "📉";
  }

  if (texto.includes("RECEPCIÓN")) {
    return "📥";
  }

  if (texto.includes("MOVIMIENTO")) {
    return "🔄";
  }

  if (texto.includes("SALIDA")) {
    return "📤";
  }

  if (texto.includes("ROBO")) {
    return "⚠️";
  }

  if (texto.includes("SOBRANTES")) {
    return "➕";
  }

  if (texto.includes("AJUSTE")) {
    return "🛠️";
  }

  return "📄";
}

function formatearNombre(documento) {
  const texto = String(documento ?? "").trim();

  if (!texto) {
    return "Sin documento";
  }

  return texto;
}

// ============================================================
// COMPONENTE
// ============================================================

export default function ActividadErp({ datos = [] }) {
  const movimientos = Array.isArray(datos)
    ? datos
        .map((item) => ({
          documento: formatearNombre(item?.documento),
          movimientos: Number(item?.movimientos) || 0,
        }))
        .filter((item) => item.movimientos > 0)
        .sort((a, b) => b.movimientos - a.movimientos)
    : [];

  // ==========================================================
  // KPIs
  // ==========================================================

  const totalMovimientos = movimientos.reduce(
    (total, item) => total + item.movimientos,
    0,
  );

  const totalTipos = movimientos.length;

  const movimientoPrincipal = movimientos[0] ?? null;

  const maxMovimientos = movimientoPrincipal?.movimientos || 1;

  // ==========================================================
  // RENDER
  // ==========================================================

  return (
    <article className="actividad-erp">
      {/* =====================================================
          CABECERA
      ===================================================== */}

      <header className="actividad-erp__header">
        <div>
          <span className="actividad-erp__eyebrow">ACTIVIDAD ERP</span>

          <h2 className="actividad-erp__title">Movimientos registrados</h2>

          <p className="actividad-erp__description">
            Volumen de operaciones registradas en el ERP durante el período
            seleccionado.
          </p>
        </div>

        <div className="actividad-erp__header-icon">⚙️</div>
      </header>

      {/* =====================================================
          KPIs
      ===================================================== */}

      <div className="actividad-erp__kpis">
        <div className="actividad-erp__kpi">
          <span className="actividad-erp__kpi-label">MOVIMIENTOS</span>

          <strong className="actividad-erp__kpi-value">
            {formatearNumero(totalMovimientos)}
          </strong>

          <span className="actividad-erp__kpi-description">
            operaciones registradas
          </span>
        </div>

        <div className="actividad-erp__kpi">
          <span className="actividad-erp__kpi-label">TIPOS DE ACTIVIDAD</span>

          <strong className="actividad-erp__kpi-value">
            {formatearNumero(totalTipos)}
          </strong>

          <span className="actividad-erp__kpi-description">
            tipos de documento
          </span>
        </div>

        <div className="actividad-erp__kpi">
          <span className="actividad-erp__kpi-label">ACTIVIDAD PRINCIPAL</span>

          <strong className="actividad-erp__kpi-value actividad-erp__kpi-value--text">
            {movimientoPrincipal ? movimientoPrincipal.documento : "Sin datos"}
          </strong>

          <span className="actividad-erp__kpi-description">
            {movimientoPrincipal
              ? `${formatearNumero(movimientoPrincipal.movimientos)} registros`
              : "No hay actividad"}
          </span>
        </div>
      </div>

      {/* =====================================================
          CONTENIDO
      ===================================================== */}

      <div className="actividad-erp__contenido">
        {movimientos.length === 0 ? (
          <div className="actividad-erp__empty">
            <div className="actividad-erp__empty-icon">📊</div>

            <h3>No hay actividad ERP</h3>

            <p>
              No se encontraron movimientos registrados para el período
              consultado.
            </p>
          </div>
        ) : (
          <div className="actividad-erp__lista">
            {movimientos.map((item, indice) => {
              const porcentaje =
                maxMovimientos === 0
                  ? 0
                  : (item.movimientos / maxMovimientos) * 100;

              return (
                <div
                  key={`${item.documento}-${indice}`}
                  className="actividad-erp__item"
                >
                  <div className="actividad-erp__item-top">
                    <div className="actividad-erp__item-info">
                      <div className="actividad-erp__item-icon">
                        {obtenerIcono(item.documento)}
                      </div>

                      <div className="actividad-erp__item-text">
                        <span className="actividad-erp__item-name">
                          {item.documento}
                        </span>

                        <span className="actividad-erp__item-meta">
                          Actividad registrada
                        </span>
                      </div>
                    </div>

                    <strong className="actividad-erp__item-number">
                      {formatearNumero(item.movimientos)}
                    </strong>
                  </div>

                  <div className="actividad-erp__bar">
                    <div
                      className="actividad-erp__bar-fill"
                      style={{
                        width: `${Math.max(porcentaje, 2)}%`,
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </article>
  );
}
