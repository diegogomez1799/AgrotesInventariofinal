import "./QRToolbar.css";

function QRToolbar({
  busqueda,
  onBuscar,
  cantidadSeleccionados,
  imprimirSeleccionados,
}) {
  return (
    <div className="toolbar">
      <input
        className="buscador"
        type="text"
        placeholder="Buscar por código o nombre..."
        value={busqueda}
        onChange={(e) => onBuscar(e.target.value)}
      />
      <div className="acciones-qr-toolbar">
  <span>
    Seleccionados: <strong>{cantidadSeleccionados}</strong>
  </span>

  {cantidadSeleccionados > 0 && (
    <button
      className="btn-imprimir-seleccionados"
      onClick={imprimirSeleccionados}
    >
      Imprimir seleccionados
    </button>
  )}
</div>
    </div>
  );
}

export default QRToolbar;
