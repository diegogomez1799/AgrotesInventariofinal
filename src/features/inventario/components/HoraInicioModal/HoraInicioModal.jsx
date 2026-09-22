import { useEffect, useState } from "react";

import "./HoraInicioModal.css";

function HoraInicioModal({
  
  abierto,
  cerrar,
  almacen,
  confirmar,
}) {
console.log("HoraInicioModal SE ESTA EJECUTANDO");
  const [horaInicio, setHoraInicio] =
    useState("");

  useEffect(() => {
    if (!abierto) return;

    const ahora = new Date();

    const hora =
      `${String(
        ahora.getHours(),
      ).padStart(2, "0")}:${String(
        ahora.getMinutes(),
      ).padStart(2, "0")}`;

    setHoraInicio(hora);
  }, [abierto]);

  console.log("abierto =", abierto);

  if (!abierto) return null;


console.log("HoraInicioModal render", {
  abierto,
  almacen,
});

  return (
    <div className="modal-overlay">
      <div className="modal-cantidad">

        <h2>
          Hora de inicio
        </h2>

        <p>
          <strong>Finca:</strong>{" "}
          {almacen}
        </p>

        <label>
          Hora de inicio
        </label>

        <input
          type="time"
          value={horaInicio}
          onChange={(e) =>
            setHoraInicio(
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
            onClick={() =>
              confirmar(
                horaInicio,
              )
            }
          >
            Iniciar inventario
          </button>

        </div>

      </div>
    </div>
  );
}

export default HoraInicioModal;