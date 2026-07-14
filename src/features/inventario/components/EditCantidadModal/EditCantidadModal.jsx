import { useEffect, useState } from "react";

import "./EditCantidadModal.css";

function EditCantidadModal({ abierto, cerrar, producto, guardarCantidad }) {
  const [cantidad, setCantidad] = useState("");

  useEffect(() => {
    if (producto) {
      setCantidad(producto.cantidad ?? "");
    }
  }, [producto]);

  if (!abierto || !producto) return null;

  async function guardar() {
    await guardarCantidad(producto.id, Number(cantidad));

    cerrar();
  }

  return (
    <div className="modal-overlay">
      <div className="modal-cantidad">
        <h2>Registrar cantidad</h2>

        <div className="info-producto">
          <p>
            <strong>Código:</strong> {producto.codigo}
          </p>

          <p>
            <strong>Producto:</strong> {producto.nombre}
          </p>

          <p>
            <strong>Unidad:</strong> {producto.unidad}
          </p>
        </div>

        <label>Cantidad encontrada</label>

        <input
          type="number"
          min="0"
          value={cantidad}
          onChange={(e) => setCantidad(e.target.value)}
        />

        <div className="acciones-modal">
          <button className="btn-cancelar" onClick={cerrar}>
            Cancelar
          </button>

          <button className="btn-guardar" onClick={guardar}>
            Guardar
          </button>
        </div>
      </div>
    </div>
  );
}

export default EditCantidadModal;
