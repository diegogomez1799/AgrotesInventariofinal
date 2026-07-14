import "./ProductoToolbar.css";

function ProductoToolbar({
  abrirModal,
  abrirImportarExcel,
  busqueda,
  onBuscar,
}) {
  return (
    <div className="toolbar">
      <div className="toolbar-search">
        <input
          type="text"
          placeholder="Buscar por código o nombre..."
          value={busqueda}
          onChange={(e) => onBuscar(e.target.value)}
        />
      </div>

      <div className="toolbar-actions">
        <button className="btn-importar" onClick={abrirImportarExcel}>
          Importar Excel
        </button>

        <button className="btn-nuevo" onClick={abrirModal}>
          + Nuevo Producto
        </button>
      </div>
    </div>
  );
}

export default ProductoToolbar;
