import { useEffect, useState } from "react";
import "./ValorEditable.css";

function ValorEditable({
  producto,
  actualizarValor,
}) {
  const [editando, setEditando] = useState(false);

  const [valor, setValor] = useState(
    producto.valorUnitario ?? 0
  );

  useEffect(() => {
    setValor(producto.valorUnitario ?? 0);
  }, [producto.valorUnitario]);

  async function guardar() {
    const numero = Number(valor);

    await actualizarValor(producto.id, numero);

    setEditando(false);
  }

  if (editando) {
    return (
      <input
        className="input-valor"
        type="number"
        autoFocus
        value={valor}
        onChange={(e) => setValor(e.target.value)}
        onBlur={guardar}
        onKeyDown={(e) => {
          if (e.key === "Enter") guardar();

          if (e.key === "Escape") {
            setValor(producto.valorUnitario ?? 0);
            setEditando(false);
          }
        }}
      />
    );
  }

  return (
    <span
      className="valor-editable"
      onClick={() => setEditando(true)}
    >
      $
      {Number(producto.valorUnitario ?? 0).toLocaleString(
        "es-CO"
      )}
    </span>
  );
}

export default ValorEditable;