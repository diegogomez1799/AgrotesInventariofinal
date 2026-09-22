import { useEffect, useMemo, useState } from "react";

import "./EditCantidadModal.css";

function EditCantidadModal({
  abierto,
  cerrar,
  producto,
  guardarInventario,
}) {
  const [cantidadEncontrada, setCantidadEncontrada] =
    useState("");

  const [obsoletos, setObsoletos] =
    useState("");

  const [observacion, setObservacion] =
    useState("");

  useEffect(() => {
    if (producto) {
      const cantidadReal =
        producto.cantidad ?? 0;

      const cantidadObsoletos =
        producto.obsoletos ?? 0;

      const tieneCantidadRegistrada =
        cantidadReal > 0 ||
        cantidadObsoletos > 0;

      if (tieneCantidadRegistrada) {
        setCantidadEncontrada(
          String(
            cantidadReal +
              cantidadObsoletos,
          ),
        );

        setObsoletos(
          String(cantidadObsoletos),
        );
      } else {
        setCantidadEncontrada("");
        setObsoletos("");
      }

      setObservacion(
        producto.observacion ?? "",
      );
    }
  }, [producto]);

  const cantidadFinal = useMemo(() => {
    const encontrada =
      Number(cantidadEncontrada) || 0;

    const malas =
      Number(obsoletos) || 0;

    return Math.max(
      encontrada - malas,
      0,
    );
  }, [
    cantidadEncontrada,
    obsoletos,
  ]);

  if (!abierto || !producto)
    return null;

  async function guardar() {
    const encontrada =
      Number(cantidadEncontrada) || 0;

    const malas =
      Number(obsoletos) || 0;

    if (malas > encontrada) {
      alert(
        "La cantidad de obsoletos no puede ser mayor que la cantidad encontrada.",
      );
      return;
    }

    await guardarInventario(
      producto.id,
      encontrada,
      malas,
      observacion,
    );

    cerrar();
  }

  return (
    <div className="modal-overlay">
      <div className="modal-cantidad">
        <h2>
          Registrar cantidad
        </h2>

        <div className="info-producto">
          <p>
            <strong>
              Código:
            </strong>{" "}
            {producto.codigo}
          </p>

          <p>
            <strong>
              Producto:
            </strong>{" "}
            {producto.nombre}
          </p>

          <p>
            <strong>
              Unidad:
            </strong>{" "}
            {producto.unidad}
          </p>
        </div>

        <label>
          Cantidad encontrada
        </label>

        <input
          type="number"
          min="0"
          value={
            cantidadEncontrada
          }
          onChange={(e) =>
            setCantidadEncontrada(
              e.target.value,
            )
          }
        />

        <label>
          Obsoletos
        </label>

        <input
          type="number"
          min="0"
          value={obsoletos}
          onChange={(e) =>
            setObsoletos(
              e.target.value,
            )
          }
        />

        <label>
          Cantidad útil
        </label>

        <input
          type="number"
          value={cantidadFinal}
          readOnly
        />

        <label>
          Observación
        </label>

        <textarea
          rows={4}
          placeholder="Escriba una observación (opcional)..."
          value={observacion}
          onChange={(e) =>
            setObservacion(
              e.target.value,
            )
          }
        />

        <div className="acciones-modal">
          <button
            className="btn-cancelar"
            onClick={cerrar}
          >
            Cancelar
          </button>

          <button
            className="btn-guardar"
            onClick={guardar}
          >
            Guardar
          </button>
        </div>
      </div>
    </div>
  );
}

export default EditCantidadModal;