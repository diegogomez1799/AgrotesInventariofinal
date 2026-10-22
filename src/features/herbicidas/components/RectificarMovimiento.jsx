import { useEffect, useState } from "react";

const API = "/api/herbicidas";

function fechaLocal(valor) {
  if (!valor) return "";

  const fecha = new Date(valor);
  if (Number.isNaN(fecha.getTime())) return "";

  const corregida = new Date(
    fecha.getTime() - fecha.getTimezoneOffset() * 60000,
  );

  return corregida.toISOString().slice(0, 16);
}

export default function RectificarMovimiento({
  movimiento,
  opciones,
  onCancel,
  onSuccess,
}) {
  const [form, setForm] = useState({});
  const [motivo, setMotivo] = useState("");
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!movimiento) return;

    setForm({
      tipoMovimiento: movimiento.tipoMovimiento || "ENTRADA",
      herbicidaId: String(
        movimiento.herbicidaId ?? movimiento.herbicida?.id ?? "",
      ),
      fincaId: String(movimiento.fincaId ?? movimiento.finca?.id ?? ""),
      loteId: String(movimiento.loteId ?? movimiento.lote?.id ?? ""),
      cantidad: String(movimiento.cantidad ?? ""),
      hectareasRegistradas: String(movimiento.hectareasRegistradas ?? ""),
      nombreOperativo: movimiento.nombreOperativo || "",
      observacion: movimiento.observacion || "",
      fechaMovimiento: fechaLocal(movimiento.fechaMovimiento),
    });

    setMotivo("");
    setError("");
  }, [movimiento]);

  const cambiar = (campo, valor) => {
    setForm((actual) => ({ ...actual, [campo]: valor }));
  };

  const lotesFiltrados = (opciones?.lotes || []).filter(
    (lote) => String(lote.fincaId) === String(form.fincaId),
  );

  async function guardar(evento) {
    evento.preventDefault();
    setError("");

    if (!motivo.trim()) {
      setError("El motivo de rectificación es obligatorio.");
      return;
    }

    if (motivo.trim().length > 2000) {
      setError("El motivo no puede superar 2000 caracteres.");
      return;
    }

    if (!form.herbicidaId || !form.cantidad || !form.fechaMovimiento) {
      setError("Completa el herbicida, la cantidad y la fecha.");
      return;
    }

    if (form.tipoMovimiento !== "AJUSTE" && Number(form.cantidad) <= 0) {
      setError("La cantidad debe ser mayor que cero.");
      return;
    }

    if (
      form.tipoMovimiento === "SALIDA" &&
      (!form.fincaId ||
        !form.loteId ||
        !form.nombreOperativo.trim() ||
        !form.hectareasRegistradas ||
        Number(form.hectareasRegistradas) <= 0)
    ) {
      setError(
        "Para una salida debes completar finca, lote, operativo y hectáreas.",
      );
      return;
    }

    if (form.tipoMovimiento === "ENTRADA" && !form.fincaId) {
      setError("Selecciona la finca de la entrada.");
      return;
    }

    const datos = {
      tipoMovimiento: form.tipoMovimiento,
      herbicidaId: form.herbicidaId,
      cantidad: form.cantidad,
      fechaMovimiento: new Date(form.fechaMovimiento).toISOString(),
      observacion: form.observacion,
      motivo: motivo.trim(),
    };

    if (form.tipoMovimiento === "ENTRADA") {
      datos.fincaId = form.fincaId;
    }

    if (form.tipoMovimiento === "SALIDA") {
      datos.fincaId = form.fincaId;
      datos.loteId = form.loteId;
      datos.nombreOperativo = form.nombreOperativo.trim();
      datos.hectareasRegistradas = form.hectareasRegistradas;
    }

    setGuardando(true);

    try {
      const token = localStorage.getItem("herbicidas_token");

      const respuesta = await fetch(`${API}/movimientos/${movimiento.id}`, {
        method: "PATCH",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify(datos),
      });

      const resultado = await respuesta.json().catch(() => ({}));

      if (!respuesta.ok || resultado.ok === false) {
        throw new Error(
          resultado.mensaje || "No se pudo rectificar el movimiento.",
        );
      }

      await onSuccess();
    } catch (err) {
      setError(err.message || "Ocurrió un error al guardar.");
    } finally {
      setGuardando(false);
    }
  }

  return (
    <div className="rectificacion-overlay">
      <form className="rectificacion-modal" onSubmit={guardar}>
        <div className="rectificacion-header">
          <div>
            <h2>Rectificar movimiento #{String(movimiento.id)}</h2>
            <p>Los cambios quedarán registrados en la auditoría.</p>
          </div>

          <button
            type="button"
            className="rectificacion-cerrar"
            onClick={onCancel}
            disabled={guardando}
            aria-label="Cerrar"
          >
            ×
          </button>
        </div>

        <div className="rectificacion-grid">
          <label>
            Tipo de movimiento
            <select
              value={form.tipoMovimiento || ""}
              onChange={(e) => cambiar("tipoMovimiento", e.target.value)}
            >
              <option value="ENTRADA">Entrada</option>
              <option value="SALIDA">Salida</option>
              <option value="AJUSTE">Ajuste</option>
            </select>
          </label>

          <label>
            Herbicida
            <select
              value={form.herbicidaId || ""}
              onChange={(e) => cambiar("herbicidaId", e.target.value)}
              required
            >
              <option value="">Seleccionar herbicida</option>
              {(opciones?.herbicidas || []).map((item) => (
                <option key={item.id} value={item.id}>
                  {item.nombre}
                </option>
              ))}
            </select>
          </label>

          <label>
            Cantidad
            <input
              type="number"
              step="any"
              value={form.cantidad || ""}
              onChange={(e) => cambiar("cantidad", e.target.value)}
              required
            />
          </label>

          <label>
            Fecha del movimiento
            <input
              type="datetime-local"
              value={form.fechaMovimiento || ""}
              onChange={(e) => cambiar("fechaMovimiento", e.target.value)}
              required
            />
          </label>

          {(form.tipoMovimiento === "ENTRADA" ||
            form.tipoMovimiento === "SALIDA") && (
            <label>
              Finca
              <select
                value={form.fincaId || ""}
                onChange={(e) => {
                  cambiar("fincaId", e.target.value);
                  cambiar("loteId", "");
                }}
                required
              >
                <option value="">Seleccionar finca</option>
                {(opciones?.fincas || []).map((finca) => (
                  <option key={finca.id} value={finca.id}>
                    {finca.nombre}
                  </option>
                ))}
              </select>
            </label>
          )}

          {form.tipoMovimiento === "SALIDA" && (
            <>
              <label>
                Lote
                <select
                  value={form.loteId || ""}
                  onChange={(e) => cambiar("loteId", e.target.value)}
                  required
                >
                  <option value="">Seleccionar lote</option>
                  {lotesFiltrados.map((lote) => (
                    <option key={lote.id} value={lote.id}>
                      {lote.nombre}
                    </option>
                  ))}
                </select>
              </label>

              <label>
                Hectáreas registradas
                <input
                  type="number"
                  min="0.0001"
                  step="any"
                  value={form.hectareasRegistradas || ""}
                  onChange={(e) =>
                    cambiar("hectareasRegistradas", e.target.value)
                  }
                  required
                />
              </label>

              <label className="rectificacion-campo-completo">
                Nombre del operativo
                <input
                  type="text"
                  maxLength="255"
                  value={form.nombreOperativo || ""}
                  onChange={(e) => cambiar("nombreOperativo", e.target.value)}
                  required
                />
              </label>
            </>
          )}

          <label className="rectificacion-campo-completo">
            Observación
            <textarea
              rows="3"
              value={form.observacion || ""}
              onChange={(e) => cambiar("observacion", e.target.value)}
            />
          </label>

          <label className="rectificacion-campo-completo">
            Motivo de rectificación *
            <textarea
              rows="3"
              maxLength="2000"
              value={motivo}
              onChange={(e) => setMotivo(e.target.value)}
              placeholder="Explica por qué se corrige este movimiento..."
              required
            />
          </label>
        </div>

        {error && <div className="rectificacion-error">{error}</div>}

        <div className="rectificacion-acciones">
          <button
            type="button"
            className="rectificacion-boton-secundario"
            onClick={onCancel}
            disabled={guardando}
          >
            Cancelar
          </button>

          <button
            type="submit"
            className="rectificacion-boton-primario"
            disabled={guardando}
          >
            {guardando ? "Guardando..." : "Guardar rectificación"}
          </button>
        </div>
      </form>
    </div>
  );
}
