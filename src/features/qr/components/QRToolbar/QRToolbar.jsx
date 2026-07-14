import "./QRToolbar.css";

function QRToolbar({ busqueda, onBuscar }) {
  return (
    <div className="toolbar">
      <input
        className="buscador"
        type="text"
        placeholder="Buscar por código o nombre..."
        value={busqueda}
        onChange={(e) => onBuscar(e.target.value)}
      />
    </div>
  );
}

export default QRToolbar;
