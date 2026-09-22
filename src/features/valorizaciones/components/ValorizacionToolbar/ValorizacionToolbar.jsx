import "./ValorizacionToolbar.css";

function ValorizacionToolbar({
  busqueda,
  onBuscar,
}) {
  return (
    <div className="toolbar">
      <input
        className="buscador"
        type="text"
        placeholder="Buscar por código o producto..."
        value={busqueda}
        onChange={(e) => onBuscar(e.target.value)}
      />
    </div>
  );
}

export default ValorizacionToolbar;