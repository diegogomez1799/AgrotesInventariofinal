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
  // AÑOS DISPONIBLES
  const aniosDisponibles = [
    ...new Set(periodos.map((periodo) => String(periodo.anio))),
  ].sort((a, b) => Number(b) - Number(a));

  // MESES DEL AÑO SELECCIONADO
  const mesesDisponibles = periodos
    .filter((periodo) => String(periodo.anio) === String(anio))
    .sort((a, b) => b.mes - a.mes);

  // NOMBRE DEL MES
  function obtenerNombreMes(numeroMes) {
    return new Date(2000, Number(numeroMes) - 1, 1).toLocaleString("es-CO", {
      month: "long",
    });
  }

  return (
    <section className="filtros-control">
      <div className="filtros-control__header">
        <div className="filtros-control__heading">
          <span className="filtros-control__eyebrow">
            CONFIGURACIÓN DEL ANÁLISIS
          </span>

          <h2 className="filtros-control__title">Filtros de consulta</h2>

          <p className="filtros-control__description">
            Selecciona los criterios para actualizar la información del
            análisis.
          </p>
        </div>

        <div
          className={`filtros-control__status ${
            cargando
              ? "filtros-control__status--loading"
              : "filtros-control__status--success"
          }`}
          role="status"
          aria-live="polite"
        >
          <span className="filtros-control__status-dot" />
          <span>
            {cargando ? "Actualizando datos..." : "Datos actualizados"}
          </span>
        </div>
      </div>

      <div className="filtros-control__divider" />

      <div className="filtros-control__grid">
        {/* BODEGA */}
        <div className="filtros-control__field filtros-control__field--bodega">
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

        {/* AÑO */}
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

        {/* MES */}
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

        {/* TRAZABILIDAD */}
        <div className="filtros-control__action">
          <label className="filtros-control__label">Consulta adicional</label>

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

            <span
              className="filtros-control__trazabilidad-arrow"
              aria-hidden="true"
            >
              →
            </span>
          </button>
        </div>
      </div>
    </section>
  );
}
