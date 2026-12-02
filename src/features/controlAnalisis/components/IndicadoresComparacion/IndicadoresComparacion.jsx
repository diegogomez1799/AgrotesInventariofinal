import "./IndicadoresComparacion.css";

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

function formatearMonedaAbreviada(valor) {
  const numero = Number(valor || 0);
  const absoluto = Math.abs(numero);

  if (absoluto >= 1000000000) {
    return `$${(numero / 1000000000).toLocaleString("es-CO", {
      maximumFractionDigits: 1,
    })} mil M`;
  }

  if (absoluto >= 1000000) {
    return `$${(numero / 1000000).toLocaleString("es-CO", {
      maximumFractionDigits: 1,
    })} M`;
  }

  if (absoluto >= 1000) {
    return `$${(numero / 1000).toLocaleString("es-CO", {
      maximumFractionDigits: 1,
    })} mil`;
  }

  return formatearMoneda(numero);
}

function CirculoValor({ titulo, valor, valorCompleto, tipo }) {
  return (
    <div
      className={`comparacion-puntos__item comparacion-puntos__item--${tipo}`}
    >
      <span className="comparacion-puntos__item-label">{titulo}</span>
      <div className="comparacion-puntos__node-wrap">
        <span className="comparacion-puntos__node-halo" />
        <div className="comparacion-puntos__node">
          <span>{valor}</span>
        </div>
      </div>
      <strong className="comparacion-puntos__amount">{valorCompleto}</strong>
    </div>
  );
}

function CirculoPorcentaje({ porcentaje, diferenciaPositiva }) {
  const porcentajeAbsoluto = Math.abs(porcentaje);
  const porcentajeTexto = `${porcentaje > 0 ? "+" : porcentaje < 0 ? "−" : ""}${porcentajeAbsoluto.toLocaleString(
    "es-CO",
    {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    },
  )}%`;

  return (
    <div className="comparacion-puntos__variation">
      <span className="comparacion-puntos__variation-label">VARIACIÓN</span>
      <div
        className={`comparacion-puntos__variation-ring ${diferenciaPositiva ? "is-positive" : "is-negative"}`}
        aria-label={`Variación porcentual ${porcentajeTexto}`}
      >
        <div className="comparacion-puntos__variation-core">
          <strong>{porcentajeTexto}</strong>
          <span>vs. valorizado</span>
        </div>
      </div>
      <span className="comparacion-puntos__variation-caption">
        {diferenciaPositiva
          ? "ERP por encima"
          : porcentaje < 0
            ? "ERP por debajo"
            : "Sin diferencia"}
      </span>
    </div>
  );
}

export default function IndicadoresComparacion({
  datos = [],
  children,
  periodos = [],
  anio = "",
  mes = "",
  onAnioChange,
  onMesChange,
  cargando = false,
}) {
  const datosGrafica = (Array.isArray(datos) ? datos : []).map((item) => ({
    valorValorizado: Number(
      item.resumen?.valorValorizado ?? item.valorValorizado ?? 0,
    ),
    valorErp: Number(item.resumen?.valorErp ?? item.valorErp ?? 0),
  }));

  if (datosGrafica.length === 0) return null;

  // Las opciones se derivan de los mismos periodos usados por FiltrosControl.
  const aniosDisponibles = [
    ...new Set(periodos.map((periodo) => String(periodo.anio))),
  ].sort((a, b) => Number(b) - Number(a));

  const mesesDisponibles = periodos
    .filter((periodo) => String(periodo.anio) === String(anio))
    .sort((a, b) => b.mes - a.mes);

  function obtenerNombreMes(numeroMes) {
    return new Date(2000, Number(numeroMes) - 1, 1).toLocaleString("es-CO", {
      month: "long",
    });
  }

  const valorValorizadoTotal = datosGrafica.reduce(
    (total, item) => total + item.valorValorizado,
    0,
  );

  const valorErpTotal = datosGrafica.reduce(
    (total, item) => total + item.valorErp,
    0,
  );

  const diferenciaTotal = valorErpTotal - valorValorizadoTotal;
  const diferenciaPositiva = diferenciaTotal >= 0;
  const porcentajeDiferencia =
    valorValorizadoTotal !== 0
      ? (diferenciaTotal / Math.abs(valorValorizadoTotal)) * 100
      : 0;

  return (
    <section
      className="comparacion-puntos"
      aria-label="Gráfica comparativa entre inventario valorizado y ERP"
    >
      <header className="comparacion-puntos__header">
        <div>
          <span className="comparacion-puntos__eyebrow">
            LECTURA COMPARATIVA
          </span>
          <h2>ERP vs Valorizado</h2>
          <p>Relación entre el valor del inventario y el registro del ERP.</p>
        </div>
        <div className="comparacion-puntos__filters" aria-label="Filtros de consulta">
          <label className="comparacion-puntos__filter">
            <span>MES</span>
            <select
              value={mes}
              onChange={(event) => onMesChange?.(event.target.value)}
              disabled={cargando || !anio || mesesDisponibles.length === 0}
              aria-label="Seleccionar mes"
            >
              <option value="">Seleccionar mes</option>
              {mesesDisponibles.map((periodo) => (
                <option
                  key={`${periodo.anio}-${periodo.mes}`}
                  value={String(periodo.mes)}
                >
                  {obtenerNombreMes(periodo.mes)}
                </option>
              ))}
            </select>
          </label>

          <label className="comparacion-puntos__filter">
            <span>AÑO</span>
            <select
              value={anio}
              onChange={(event) => onAnioChange?.(event.target.value)}
              disabled={cargando || aniosDisponibles.length === 0}
              aria-label="Seleccionar año"
            >
              <option value="">Seleccionar año</option>
              {aniosDisponibles.map((anioDisponible) => (
                <option key={anioDisponible} value={anioDisponible}>
                  {anioDisponible}
                </option>
              ))}
            </select>
          </label>
        </div>
      </header>

      <div className="comparacion-puntos__plot">
        <div className="comparacion-puntos__axis" aria-hidden="true">
          <span className="comparacion-puntos__axis-line" />
          <span className="comparacion-puntos__axis-dot comparacion-puntos__axis-dot--start" />
          <span className="comparacion-puntos__axis-dot comparacion-puntos__axis-dot--end" />
        </div>

        <CirculoValor
          titulo="VALORIZADO"
          valor={formatearMonedaAbreviada(valorValorizadoTotal)}
          valorCompleto={formatearMoneda(valorValorizadoTotal)}
          tipo="valorizado"
        />

        <CirculoPorcentaje
          porcentaje={porcentajeDiferencia}
          diferenciaPositiva={diferenciaPositiva}
        />

        <CirculoValor
          titulo="ERP"
          valor={formatearMonedaAbreviada(valorErpTotal)}
          valorCompleto={formatearMoneda(valorErpTotal)}
          tipo="erp"
        />
      </div>

      <div
        className={`comparacion-puntos__difference ${diferenciaPositiva ? "is-positive" : "is-negative"}`}
      >
        <span className="comparacion-puntos__difference-label">
          DIFERENCIA ABSOLUTA
        </span>
        <strong>{formatearMoneda(Math.abs(diferenciaTotal))}</strong>
        <span>
          {diferenciaTotal === 0
            ? "Los dos valores coinciden"
            : diferenciaPositiva
              ? "El ERP registra un valor superior al valorizado"
              : "El valorizado supera el valor registrado en ERP"}
        </span>
      </div>

      <footer className="comparacion-puntos__footer">
        <span className="comparacion-puntos__legend comparacion-puntos__legend--valorizado" />
        <span>Inventario valorizado</span>
        <span className="comparacion-puntos__legend comparacion-puntos__legend--erp" />
        <span>Valor registrado en ERP</span>
      </footer>

      {children && (
        <div className="comparacion-puntos__bodegas">
          <div className="comparacion-puntos__bodegas-divider" />
          {children}
        </div>
      )}
    </section>
  );
}
