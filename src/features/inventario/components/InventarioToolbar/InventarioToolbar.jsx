import "./InventarioToolbar.css";

function InventarioToolbar({
  busqueda,
  onBuscar,
  abrirScanner,
  abrirConfirmacionReinicio,
  exportarExcel,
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

      <div className="acciones">
        <button className="btn-escanear" onClick={abrirScanner}>
          📷 Escanear QR
        </button>

        <button className="btn-exportar" onClick={exportarExcel}>
          📄 Exportar Excel
        </button>

        <button className="btn-reiniciar" onClick={abrirConfirmacionReinicio}>
          ⚠ Reiniciar cantidades
        </button>
      </div>
    </div>
  );
}

export default InventarioToolbar;
