import { useEffect, useMemo, useState } from "react";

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

function extraerMovimientos(resultado) {
  if (Array.isArray(resultado?.datos?.movimientos)) {
    return resultado.datos.movimientos;
  }

  if (Array.isArray(resultado?.datos)) {
    return resultado.datos;
  }

  return [];
}

export default function RectificarMovimiento({
  movimiento,
  opciones,
  onCancel,
  onSuccess,
}) {
  const esAplicacion = Boolean(movimiento?.aplicacionId);

  const [form, setForm] = useState({});
  const [productos, setProductos] = useState([]);
  const [motivo, setMotivo] = useState("");
  const [guardando, setGuardando] = useState(false);
  const [cargandoAplicacion, setCargandoAplicacion] = useState(false);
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

    setProductos([]);
    setMotivo("");
    setError("");

    if (!movimiento.aplicacionId) return;

    let cancelado = false;

    async function cargarAplicacion() {
      setCargandoAplicacion(true);

      try {
        const token = localStorage.getItem("herbicidas_token");

        const params = new URLSearchParams({
          aplicacionId: String(movimiento.aplicacionId),
          pagina: "1",
          limite: "25",
        });

        const respuesta = await fetch(`${API}/movimientos?${params}`, {
          headers: {
            Authorization: `Bearer ${token}`,
            Accept: "application/json",
          },
        });

        const resultado = await respuesta.json().catch(() => ({}));

        if (!respuesta.ok || resultado.ok === false) {
          throw new Error(
            resultado.mensaje ||
              "No fue posible cargar los productos de la aplicación.",
          );
        }

        const movimientosAplicacion = extraerMovimientos(resultado).filter(
          (item) =>
            String(item.aplicacionId) === String(movimiento.aplicacionId),
        );

        if (!movimientosAplicacion.length) {
          throw new Error(
            "No se encontraron los productos de esta aplicación.",
          );
        }

        const principal = movimientosAplicacion.find(
          (item) => item.rolEnAplicacion === "PRINCIPAL",
        );

        const complementarios = movimientosAplicacion.filter(
          (item) => item.rolEnAplicacion === "COMPLEMENTARIO",
        );

        if (!principal) {
          throw new Error(
            "La aplicación no tiene un herbicida principal identificado.",
          );
        }

        if (cancelado) return;

        setForm({
          fincaId: String(principal.finca?.id ?? movimiento.fincaId ?? ""),
          loteId: String(principal.lote?.id ?? movimiento.loteId ?? ""),
          nombreOperativo: principal.nombreOperativo || "",
          hectareasRegistradas: String(principal.hectareasRegistradas ?? ""),
          observacion: principal.observacion || "",
          fechaMovimiento: fechaLocal(principal.fechaMovimiento),
        });

        setProductos([
          {
            clave: `principal-${principal.id}`,
            rol: "PRINCIPAL",
            herbicidaId: String(principal.herbicida?.id ?? ""),
            cantidad: String(principal.cantidad ?? ""),
          },

          ...complementarios.map((item) => ({
            clave: `complementario-${item.id}`,
            rol: "COMPLEMENTARIO",
            herbicidaId: String(item.herbicida?.id ?? ""),
            cantidad: String(item.cantidad ?? ""),
          })),
        ]);
      } catch (err) {
        if (!cancelado) {
          setError(err.message || "Error al cargar la aplicación.");
        }
      } finally {
        if (!cancelado) {
          setCargandoAplicacion(false);
        }
      }
    }

    cargarAplicacion();

    return () => {
      cancelado = true;
    };
  }, [movimiento]);

  const cambiar = (campo, valor) => {
    setForm((actual) => ({
      ...actual,
      [campo]: valor,
    }));
  };

  const lotesFiltrados = useMemo(
    () =>
      (opciones?.lotes || []).filter(
        (lote) => String(lote.fincaId) === String(form.fincaId),
      ),
    [opciones?.lotes, form.fincaId],
  );

  const cambiarProducto = (indice, campo, valor) => {
    setProductos((actuales) =>
      actuales.map((producto, i) =>
        i === indice ? { ...producto, [campo]: valor } : producto,
      ),
    );
  };

  const agregarComplementario = () => {
    setProductos((actuales) => [
      ...actuales,
      {
        clave: `nuevo-${Date.now()}-${actuales.length}`,
        rol: "COMPLEMENTARIO",
        herbicidaId: "",
        cantidad: "",
      },
    ]);
  };

  const quitarComplementario = (indice) => {
    setProductos((actuales) =>
      actuales.filter((_, i) => i !== indice || i === 0),
    );
  };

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

    let datos;
    let ruta;

    // ------------------------------------------------------
    // RECTIFICACIÓN DE APLICACIÓN COMPLETA
    // ------------------------------------------------------

    if (esAplicacion) {
      if (cargandoAplicacion) {
        setError("Espera a que termine de cargar la aplicación.");
        return;
      }

      if (!form.fincaId || !form.loteId || !form.nombreOperativo?.trim()) {
        setError("Completa la finca, el lote y el nombre del operativo.");
        return;
      }

      if (
        !form.fechaMovimiento ||
        !form.hectareasRegistradas ||
        Number(form.hectareasRegistradas) <= 0
      ) {
        setError(
          "La fecha y las hectáreas deben ser válidas y mayores que cero.",
        );
        return;
      }

      if (
        !productos.length ||
        !productos[0].herbicidaId ||
        Number(productos[0].cantidad) <= 0
      ) {
        setError(
          "Debes conservar un herbicida principal con cantidad mayor que cero.",
        );
        return;
      }

      const ids = productos.map((producto) => producto.herbicidaId);

      if (
        productos.some(
          (producto) =>
            !producto.herbicidaId ||
            !producto.cantidad ||
            Number(producto.cantidad) <= 0,
        )
      ) {
        setError(
          "Selecciona un herbicida y una cantidad mayor que cero para cada producto.",
        );
        return;
      }

      if (new Set(ids).size !== ids.length) {
        setError(
          "No puedes repetir el mismo herbicida dentro de una aplicación.",
        );
        return;
      }

      datos = {
        fincaId: form.fincaId,
        loteId: form.loteId,
        nombreOperativo: form.nombreOperativo.trim(),
        hectareasRegistradas: form.hectareasRegistradas,
        observacion: form.observacion || "",
        fechaMovimiento: new Date(form.fechaMovimiento).toISOString(),

        herbicidaPrincipal: {
          herbicidaId: productos[0].herbicidaId,
          cantidad: productos[0].cantidad,
        },

        herbicidasComplementarios: productos.slice(1).map((producto) => ({
          herbicidaId: producto.herbicidaId,
          cantidad: producto.cantidad,
        })),

        motivo: motivo.trim(),
      };

      ruta = `${API}/aplicaciones/${movimiento.aplicacionId}`;

      // ------------------------------------------------------
      // RECTIFICACIÓN DE MOVIMIENTO INDIVIDUAL
      // ------------------------------------------------------
    } else {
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
          !form.nombreOperativo?.trim() ||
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

      datos = {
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

      ruta = `${API}/movimientos/${movimiento.id}`;
    }

    // ------------------------------------------------------
    // ENVIAR RECTIFICACIÓN
    // ------------------------------------------------------

    setGuardando(true);

    try {
      const token = localStorage.getItem("herbicidas_token");

      const respuesta = await fetch(ruta, {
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
          resultado.mensaje || "No se pudo guardar la rectificación.",
        );
      }

      await onSuccess();
    } catch (err) {
      setError(err.message || "Ocurrió un error al guardar.");
    } finally {
      setGuardando(false);
    }
  }

  const titulo = esAplicacion
    ? `Rectificar aplicación #${String(movimiento.aplicacionId)}`
    : `Rectificar movimiento #${String(movimiento.id)}`;

  return (
    <div className="rectificacion-overlay">
      <form className="rectificacion-modal" onSubmit={guardar}>
        <div className="rectificacion-header">
          <div>
            <h2>{titulo}</h2>

            <p>
              {esAplicacion
                ? "Se rectificarán los datos generales y todos los herbicidas de esta aplicación."
                : "Los cambios quedarán registrados en la auditoría."}
            </p>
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

        {cargandoAplicacion ? (
          <p>Cargando datos de la aplicación...</p>
        ) : (
          <>
            <div className="rectificacion-grid">
              {!esAplicacion && (
                <>
                  <label>
                    Tipo de movimiento
                    <select
                      value={form.tipoMovimiento || ""}
                      onChange={(e) =>
                        cambiar("tipoMovimiento", e.target.value)
                      }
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
                        <option key={item.id} value={String(item.id)}>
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
                </>
              )}

              <label>
                Fecha {esAplicacion ? "de la aplicación" : "del movimiento"}
                <input
                  type="datetime-local"
                  value={form.fechaMovimiento || ""}
                  onChange={(e) => cambiar("fechaMovimiento", e.target.value)}
                  required
                />
              </label>

              {(esAplicacion ||
                form.tipoMovimiento === "ENTRADA" ||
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
                      <option key={finca.id} value={String(finca.id)}>
                        {finca.nombre}
                      </option>
                    ))}
                  </select>
                </label>
              )}

              {(esAplicacion || form.tipoMovimiento === "SALIDA") && (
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
                        <option key={lote.id} value={String(lote.id)}>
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
                      onChange={(e) =>
                        cambiar("nombreOperativo", e.target.value)
                      }
                      required
                    />
                  </label>
                </>
              )}

              {esAplicacion && (
                <div className="rectificacion-campo-completo">
                  <div className="rectificacion-productos-titulo">
                    <strong>Herbicidas de la aplicación</strong>

                    <button
                      type="button"
                      className="rectificacion-boton-secundario"
                      onClick={agregarComplementario}
                    >
                      + Agregar complementario
                    </button>
                  </div>

                  {productos.map((producto, indice) => (
                    <div className="rectificacion-grid" key={producto.clave}>
                      <label>
                        {indice === 0
                          ? "Herbicida principal"
                          : `Herbicida complementario ${indice}`}

                        <select
                          value={producto.herbicidaId}
                          onChange={(e) =>
                            cambiarProducto(
                              indice,
                              "herbicidaId",
                              e.target.value,
                            )
                          }
                          required
                        >
                          <option value="">Seleccionar herbicida</option>

                          {(opciones?.herbicidas || []).map((item) => (
                            <option key={item.id} value={String(item.id)}>
                              {item.nombre}
                            </option>
                          ))}
                        </select>
                      </label>

                      <label>
                        Cantidad
                        <input
                          type="number"
                          min="0.000001"
                          step="any"
                          value={producto.cantidad}
                          onChange={(e) =>
                            cambiarProducto(indice, "cantidad", e.target.value)
                          }
                          required
                        />
                      </label>

                      {indice > 0 && (
                        <button
                          type="button"
                          className="rectificacion-boton-secundario"
                          onClick={() => quitarComplementario(indice)}
                        >
                          Quitar producto
                        </button>
                      )}
                    </div>
                  ))}
                </div>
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
                  placeholder="Explica por qué se corrige este registro..."
                  required
                />
              </label>
            </div>
          </>
        )}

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
            disabled={guardando || cargandoAplicacion}
          >
            {guardando ? "Guardando..." : "Guardar rectificación"}
          </button>
        </div>
      </form>
    </div>
  );
}
