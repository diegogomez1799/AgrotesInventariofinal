import "./ConfirmDialog.css";

function ConfirmDialog({
  abierto,
  titulo,
  mensaje,
  textoBoton = "Confirmar",
  cerrar,
  confirmar,
}) {
  if (!abierto) return null;

  return (
    <div className="confirm-overlay" onClick={cerrar}>
      <div className="confirm-dialog" onClick={(e) => e.stopPropagation()}>
        <h2>{titulo}</h2>

        <p>{mensaje}</p>

        <div className="confirm-buttons">
          <button className="btn-cancelar" onClick={cerrar}>
            Cancelar
          </button>

          <button className="btn-confirmar" onClick={confirmar}>
            {textoBoton}
          </button>
        </div>
      </div>
    </div>
  );
}

export default ConfirmDialog;
