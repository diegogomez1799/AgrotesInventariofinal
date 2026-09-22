import { useEffect, useRef, useState } from "react";

import "./CantidadEditable.css";

function CantidadEditable({
  producto,
  guardarCantidad,
}) {
  const [editando, setEditando] = useState(false);
  const [valor, setValor] = useState(producto.cantidad ?? 0);

  const inputRef = useRef(null);

  useEffect(() => {
    setValor(producto.cantidad ?? 0);
  }, [producto.cantidad]);

  useEffect(() => {
    if (editando) {
      inputRef.current?.focus();
      inputRef.current?.select();
    }
  }, [editando]);

  async function guardar() {
    setEditando(false);

    const cantidad = Number(valor);

    if (cantidad === (producto.cantidad ?? 0)) return;

    await guardarCantidad(producto.id, cantidad);
  }

  if (editando) {
    return (
      <input
        ref={inputRef}
        className="cantidad-input"
        type="number"
        min="0"
        value={valor}
        onChange={(e) => setValor(e.target.value)}
        onBlur={guardar}
        onKeyDown={(e) => {
          if (e.key === "Enter") guardar();

          if (e.key === "Escape") {
            setValor(producto.cantidad ?? 0);
            setEditando(false);
          }
        }}
      />
    );
  }

  return (
    <div
      className={`cantidad-chip ${
        (producto.cantidad ?? 0) > 0 ? "completo" : ""
      }`}
      onClick={() => setEditando(true)}
    >
      {producto.cantidad ?? 0}
    </div>
  );
}

export default CantidadEditable;