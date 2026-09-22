import "./ProductoToolbar.css";

function ProductoToolbar({
  busqueda,
  onBuscar,
}) {
  return (
    <div className="toolbar-search">
      <input
        type="text"
        placeholder="Buscar por código o nombre..."
        value={busqueda}
        onChange={(e) => onBuscar(e.target.value)}
      />
    </div>
  );
}

export default ProductoToolbar;