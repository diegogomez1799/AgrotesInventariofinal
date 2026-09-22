import "./ValorizacionActions.css";

function ValorizacionActions({
  onImportar,
  onExportar,
}) {
  return (
    <div className="valorizacion-actions">

      <button
        className="valorizacion-action-btn importar"
        onClick={onImportar}
        title="Importar valorización"
        aria-label="Importar valorización"
      >
        <span className="valorizacion-action-icon">
          📥
        </span>

        <span className="valorizacion-action-text">
          Importar
        </span>
      </button>

      <button
        className="valorizacion-action-btn exportar"
        onClick={onExportar}
        title="Exportar valorización"
        aria-label="Exportar valorización"
      >
        <span className="valorizacion-action-icon">
          📤
        </span>

        <span className="valorizacion-action-text">
          Exportar
        </span>
      </button>

    </div>
  );
}

export default ValorizacionActions;