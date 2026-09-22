// ============================================================
// FiltrosControl.jsx
// ============================================================
//
// FILTROS PRINCIPALES DEL MÓDULO CONTROL Y ANÁLISIS
//
// Los cambios se notifican inmediatamente al padre.
// No existe botón "Consultar".
//
// ============================================================

import "./FiltrosControl.css";

export default function FiltrosControl({
  bodegas,
  periodos,
  bodegaId,
  anio,
  mes,
  onBodegaChange,
  onAnioChange,
  onMesChange,
  onTrazabilidad,
  cargando,
}) {
  // ==========================================================
  // AÑOS DISPONIBLES
  // ==========================================================

  const aniosDisponibles = [
    ...new Set(periodos.map((periodo) => String(periodo.anio))),
  ].sort((a, b) => Number(b) - Number(a));

  // ==========================================================
  // MESES DEL AÑO SELECCIONADO
  // ==========================================================

  const mesesDisponibles = periodos
    .filter((periodo) => String(periodo.anio) === String(anio))
    .sort((a, b) => b.mes - a.mes);

  // ==========================================================
  // NOMBRE DEL MES
  // ==========================================================

  function obtenerNombreMes(numeroMes) {
    return new Date(2000, Number(numeroMes) - 1, 1).toLocaleString("es-CO", {
      month: "long",
    });
  }

  return (
    <section className="filtros-control">
      <div className="filtros-control__header">
        <div>
          <h2 className="filtros-control__title">Filtros de consulta</h2>

          <p className="filtros-control__description">
            Modifica los filtros para actualizar automáticamente el análisis.
          </p>
        </div>
      </div>

      <div className="filtros-control__grid">
        {/* ==================================================
            BODEGA
        ================================================== */}

        <div className="filtros-control__field">
          <label htmlFor="control-bodega" className="filtros-control__label">
            Bodega
          </label>

          <select
            id="control-bodega"
            className="filtros-control__select"
            value={bodegaId}
            onChange={(event) => onBodegaChange(event.target.value)}
            disabled={cargando}
          >
            <option value="">Todas las bodegas</option>

            {bodegas.map((bodega) => (
              <option key={String(bodega.id)} value={String(bodega.id)}>
                {bodega.nombre}
              </option>
            ))}
          </select>
        </div>

        {/* ==================================================
            AÑO
        ================================================== */}

        <div className="filtros-control__field">
          <label htmlFor="control-anio" className="filtros-control__label">
            Año
          </label>

          <select
            id="control-anio"
            className="filtros-control__select"
            value={anio}
            onChange={(event) => onAnioChange(event.target.value)}
            disabled={cargando || aniosDisponibles.length === 0}
          >
            <option value="">Seleccionar año</option>

            {aniosDisponibles.map((anioDisponible) => (
              <option key={anioDisponible} value={anioDisponible}>
                {anioDisponible}
              </option>
            ))}
          </select>
        </div>

        {/* ==================================================
            MES
        ================================================== */}

        <div className="filtros-control__field">
          <label htmlFor="control-mes" className="filtros-control__label">
            Mes
          </label>

          <select
            id="control-mes"
            className="filtros-control__select"
            value={mes}
            onChange={(event) => onMesChange(event.target.value)}
            disabled={cargando || !anio || mesesDisponibles.length === 0}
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
        </div>

        {/* ==================================================
            TRAZABILIDAD DE PRODUCTO
        ================================================== */}

        <div className="filtros-control__action">
          <label className="filtros-control__label">Consulta</label>

          <button
            type="button"
            className="filtros-control__trazabilidad"
            onClick={onTrazabilidad}
            disabled={cargando}
          >
            <span
              className="filtros-control__trazabilidad-icon"
              aria-hidden="true"
            >
              ⌕
            </span>

            <span>Trazabilidad de producto</span>
          </button>
        </div>

        {/* ==================================================
            ESTADO
        ================================================== */}

        <div className="filtros-control__status">
          {cargando ? "Actualizando..." : "Datos actualizados"}
        </div>
      </div>
    </section>
  );
}
