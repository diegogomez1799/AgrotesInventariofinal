import { Upload, Plus } from "lucide-react";

import "./ProductoActions.css";

function ProductoActions({
  onNuevoProducto,
  onImportarExcel,
}) {
  return (
    <div className="producto-actions">

      <button
        type="button"
        className="producto-action producto-action-importar"
        onClick={onImportarExcel}
        title="Importar catálogo desde Excel"
      >
        <Upload size={18} />

        <span>
          Importar
        </span>
      </button>

      <button
        type="button"
        className="producto-action producto-action-nuevo"
        onClick={onNuevoProducto}
        title="Crear nuevo producto"
      >
        <Plus size={18} />

        <span>
          Nuevo
        </span>
      </button>

    </div>
  );
}

export default ProductoActions;