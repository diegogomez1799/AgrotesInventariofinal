import { useCallback, useEffect, useRef, useState } from "react";

import "./FincasLotes.css";

const API = "/api/herbicidas";

async function peticion(
  ruta,
  metodo = "GET",
  datos = null,
  signal = undefined,
) {
  const token = localStorage.getItem("herbicidas_token");

  if (!token) {
    throw new Error("La sesión ha expirado. Inicia sesión nuevamente.");
  }

  const respuesta = await fetch(`${API}${ruta}`, {
    method: metodo,
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/json",
      ...(datos
        ? {
            "Content-Type": "application/json",
          }
        : {}),
    },
    ...(datos
      ? {
          body: JSON.stringify(datos),
        }
      : {}),
    signal,
  });

  const resultado = await respuesta.json().catch(() => ({}));

  if (!respuesta.ok || resultado.ok === false) {
    throw new Error(
      resultado.mensaje || "No fue posible completar la operación.",
    );
  }

  return resultado.datos;
}

function lista(datos) {
  return Array.isArray(datos) ? datos : [];
}

const fincaVacia = {
  nombre: "",
  codigo: "",
};

const loteVacio = {
  fincaId: "",
  nombre: "",
  areaNeta: "",
  areaBruta: "",
};

function numero(valor) {
  if (valor === null || valor === undefined || valor === "") {
    return "—";
  }

  return Number(valor).toLocaleString("es-CO", {
    maximumFractionDigits: 6,
  });
}

export default function FincasLotes() {
  const [seccion, setSeccion] = useState("fincas");

  const [fincas, setFincas] = useState([]);
  const [lotes, setLotes] = useState([]);

  const [fincaFiltro, setFincaFiltro] = useState("");

  const [fincaForm, setFincaForm] = useState(fincaVacia);
  const [loteForm, setLoteForm] = useState(loteVacio);

  const [fincaEditando, setFincaEditando] = useState(null);
  const [loteEditando, setLoteEditando] = useState(null);

  const [formularioAbierto, setFormularioAbierto] = useState(false);

  const [cargando, setCargando] = useState(true);
  const [cargandoLotes, setCargandoLotes] = useState(false);
  const [guardando, setGuardando] = useState(false);

  const [error, setError] = useState("");
  const [exito, setExito] = useState("");

  // ============================================================
  // USUARIO / ROL
  // ============================================================

  const [rolUsuario, setRolUsuario] = useState("");

  // ============================================================
  // SOLICITUD DE AMPLIACIÓN
  // ============================================================

  const [solicitudAmpliacion, setSolicitudAmpliacion] = useState({
    loteId: "",
    hectareasSolicitadas: "",
    motivo: "",
  });

  const [modalAmpliacionAbierto, setModalAmpliacionAbierto] = useState(false);

  const [solicitandoAmpliacion, setSolicitandoAmpliacion] = useState(false);

  /*
   * Controlamos la petición actual de lotes.
   *
   * Cuando cambia la finca, cancelamos la petición
   * anterior para evitar que una respuesta vieja
   * vuelva a pintar lotes de otra finca.
   */
  const lotesAbortController = useRef(null);

  const solicitudLotesActual = useRef(0);

  /*
   * ============================================================
   * CARGAR SESIÓN / ROL
   * ============================================================
   */

  const cargarSesion = useCallback(async () => {
    const resultado = await peticion("/sesion");

    const rol = resultado?.usuario?.rol ?? resultado?.rol ?? "";

    setRolUsuario(String(rol).toUpperCase());
  }, []);

  /*
   * ============================================================
   * CARGAR FINCAS
   * ============================================================
   */

  const cargarFincas = useCallback(async () => {
    const resultado = await peticion("/fincas");

    const registros = lista(resultado);

    setFincas(registros);

    setFincaFiltro((actual) => {
      if (
        actual &&
        registros.some((finca) => String(finca.id) === String(actual))
      ) {
        return String(actual);
      }

      return registros.length > 0 ? String(registros[0].id) : "";
    });

    return registros;
  }, []);

  /*
   * ============================================================
   * CARGAR LOTES DE UNA FINCA
   * ============================================================
   */

  const cargarLotes = useCallback(async (fincaId) => {
    /*
     * Si no hay finca seleccionada,
     * eliminamos inmediatamente los lotes.
     */
    if (!fincaId) {
      setLotes([]);
      setCargandoLotes(false);
      return;
    }

    /*
     * Cancelar petición anterior.
     */
    if (lotesAbortController.current) {
      lotesAbortController.current.abort();
    }

    const controller = new AbortController();

    lotesAbortController.current = controller;

    /*
     * Identificador de esta solicitud.
     */
    const solicitudId = ++solicitudLotesActual.current;

    /*
     * MUY IMPORTANTE:
     * borrar inmediatamente los lotes anteriores.
     */
    setLotes([]);

    setCargandoLotes(true);
    setError("");

    try {
      const resultado = await peticion(
        `/lotes?fincaId=${encodeURIComponent(String(fincaId))}`,
        "GET",
        null,
        controller.signal,
      );

      /*
       * Si esta ya no es la solicitud vigente,
       * ignoramos la respuesta.
       */
      if (solicitudId !== solicitudLotesActual.current) {
        return;
      }

      setLotes(lista(resultado));
    } catch (errorCarga) {
      /*
       * AbortError significa que cambiamos
       * de finca y cancelamos la petición anterior.
       */
      if (errorCarga?.name === "AbortError") {
        return;
      }

      if (solicitudId !== solicitudLotesActual.current) {
        return;
      }

      setLotes([]);
      setError(errorCarga.message);
    } finally {
      if (solicitudId === solicitudLotesActual.current) {
        setCargandoLotes(false);
      }
    }
  }, []);

  /*
   * ============================================================
   * CARGA INICIAL
   * ============================================================
   */

  const cargarDatos = useCallback(async () => {
    setCargando(true);
    setError("");
    setExito("");

    try {
      await Promise.all([cargarSesion(), cargarFincas()]);
    } catch (errorCarga) {
      setError(errorCarga.message);
    } finally {
      setCargando(false);
    }
  }, [cargarSesion, cargarFincas]);

  useEffect(() => {
    cargarDatos();
  }, [cargarDatos]);

  /*
   * ============================================================
   * CUANDO CAMBIA LA FINCA
   * ============================================================
   */

  useEffect(() => {
    cargarLotes(fincaFiltro);

    return () => {
      if (lotesAbortController.current) {
        lotesAbortController.current.abort();
      }
    };
  }, [fincaFiltro, cargarLotes]);

  /*
   * ============================================================
   * LIMPIEZA AL DESMONTAR
   * ============================================================
   */

  useEffect(() => {
    return () => {
      if (lotesAbortController.current) {
        lotesAbortController.current.abort();
      }
    };
  }, []);

  /*
   * ============================================================
   * NUEVA FINCA
   * ============================================================
   */

  function abrirNuevaFinca() {
    setError("");
    setExito("");

    setFincaEditando(null);

    setFincaForm({
      ...fincaVacia,
    });

    setFormularioAbierto(true);
  }

  /*
   * ============================================================
   * EDITAR FINCA
   * ============================================================
   */

  function abrirEditarFinca(finca) {
    setError("");
    setExito("");

    setFincaEditando(finca.id);

    setFincaForm({
      nombre: finca.nombre || "",
      codigo: finca.codigo || "",
    });

    setFormularioAbierto(true);
  }

  /*
   * ============================================================
   * NUEVO LOTE
   * ============================================================
   */

  function abrirNuevoLote() {
    setError("");
    setExito("");

    setLoteEditando(null);

    setLoteForm({
      ...loteVacio,
      fincaId: fincaFiltro || (fincas[0] ? String(fincas[0].id) : ""),
    });

    setFormularioAbierto(true);
  }

  /*
   * ============================================================
   * EDITAR LOTE
   * ============================================================
   */

  function abrirEditarLote(lote) {
    setError("");
    setExito("");

    setLoteEditando(lote.id);

    setLoteForm({
      fincaId: String(lote.fincaId ?? lote.finca?.id ?? fincaFiltro),
      nombre: lote.nombre || "",
      areaNeta: String(lote.areaNeta ?? ""),
      areaBruta: String(lote.areaBruta ?? ""),
    });

    setFormularioAbierto(true);
  }

  /*
   * ============================================================
   * CERRAR FORMULARIO
   * ============================================================
   */

  function cerrarFormulario() {
    setFormularioAbierto(false);
    setFincaEditando(null);
    setLoteEditando(null);
  }

  /*
   * ============================================================
   * SOLICITAR AMPLIACIÓN
   * ============================================================
   */

  function abrirSolicitudAmpliacion(lote) {
    setError("");
    setExito("");

    setSolicitudAmpliacion({
      loteId: String(lote.id),
      hectareasSolicitadas: "",
      motivo: "",
    });

    setModalAmpliacionAbierto(true);
  }

  function cerrarSolicitudAmpliacion() {
    if (solicitandoAmpliacion) {
      return;
    }

    setModalAmpliacionAbierto(false);

    setSolicitudAmpliacion({
      loteId: "",
      hectareasSolicitadas: "",
      motivo: "",
    });
  }

  async function enviarSolicitudAmpliacion(evento) {
    evento.preventDefault();

    setError("");
    setExito("");

    const hectareas = solicitudAmpliacion.hectareasSolicitadas.trim();

    const motivo = solicitudAmpliacion.motivo.trim();

    if (!hectareas) {
      setError("Indica cuántas hectáreas necesitas solicitar.");
      return;
    }

    if (!/^\d+(?:\.\d+)?$/.test(hectareas)) {
      setError(
        "Las hectáreas solicitadas deben ser un número decimal válido. Usa punto para los decimales.",
      );
      return;
    }

    if (Number(hectareas) <= 0) {
      setError("Las hectáreas solicitadas deben ser mayores que cero.");
      return;
    }

    if (!motivo) {
      setError("Debes indicar el motivo de la solicitud.");
      return;
    }

    setSolicitandoAmpliacion(true);

    try {
      await peticion(
        `/lotes/${encodeURIComponent(solicitudAmpliacion.loteId)}/ampliaciones`,
        "POST",
        {
          hectareasSolicitadas: hectareas,
          motivo,
        },
      );

      setModalAmpliacionAbierto(false);

      setSolicitudAmpliacion({
        loteId: "",
        hectareasSolicitadas: "",
        motivo: "",
      });

      setExito(
        "Solicitud de ampliación enviada correctamente. Quedó pendiente de revisión por SUPERADMIN.",
      );
    } catch (errorSolicitud) {
      setError(errorSolicitud.message);
    } finally {
      setSolicitandoAmpliacion(false);
    }
  }

  /*
   * ============================================================
   * GUARDAR FINCA
   * ============================================================
   */

  async function guardarFinca(evento) {
    evento.preventDefault();

    setError("");
    setExito("");

    if (!fincaForm.nombre.trim()) {
      setError("El nombre de la finca es obligatorio.");
      return;
    }

    setGuardando(true);

    try {
      const datos = {
        nombre: fincaForm.nombre.trim(),
        codigo: fincaForm.codigo.trim(),
      };

      if (fincaEditando !== null) {
        await peticion(
          `/fincas/${encodeURIComponent(fincaEditando)}`,
          "PATCH",
          datos,
        );

        setExito("Finca actualizada correctamente.");
      } else {
        await peticion("/fincas", "POST", datos);

        setExito("Finca creada correctamente.");
      }

      cerrarFormulario();

      await cargarFincas();
    } catch (errorGuardar) {
      setError(errorGuardar.message);
    } finally {
      setGuardando(false);
    }
  }

  /*
   * ============================================================
   * GUARDAR LOTE
   * ============================================================
   */

  async function guardarLote(evento) {
    evento.preventDefault();

    setError("");
    setExito("");

    if (!loteForm.fincaId) {
      setError("Selecciona la finca a la que pertenece el lote.");
      return;
    }

    if (!loteForm.nombre.trim()) {
      setError("El nombre del lote es obligatorio.");
      return;
    }

    if (loteForm.areaNeta.trim() === "") {
      setError("El área neta es obligatoria.");
      return;
    }

    const decimalValido = (valor) =>
      /^\d+(?:\.\d+)?$/.test(valor.trim()) &&
      Number.isFinite(Number(valor)) &&
      Number(valor) >= 0;

    if (!decimalValido(loteForm.areaNeta)) {
      setError(
        "El área neta debe ser un número decimal válido mayor o igual a cero. Usa punto para los decimales.",
      );
      return;
    }

    if (
      loteForm.areaBruta.trim() !== "" &&
      !decimalValido(loteForm.areaBruta)
    ) {
      setError(
        "El área bruta debe ser un número decimal válido mayor o igual a cero. Usa punto para los decimales.",
      );
      return;
    }

    if (
      loteForm.areaBruta.trim() !== "" &&
      Number(loteForm.areaBruta) < Number(loteForm.areaNeta)
    ) {
      setError("El área bruta no puede ser menor que el área neta.");
      return;
    }

    setGuardando(true);

    try {
      const datos = {
        fincaId: loteForm.fincaId,
        nombre: loteForm.nombre.trim(),
        areaNeta: loteForm.areaNeta.trim(),
        areaBruta: loteForm.areaBruta.trim() || null,
      };

      if (loteEditando !== null) {
        await peticion(
          `/lotes/${encodeURIComponent(loteEditando)}`,
          "PATCH",
          datos,
        );

        setExito("Lote actualizado correctamente.");
      } else {
        await peticion("/lotes", "POST", datos);

        setExito("Lote creado correctamente.");
      }

      const fincaSeleccionada = String(datos.fincaId);

      cerrarFormulario();

      /*
       * Actualizamos las fincas.
       */
      await cargarFincas();

      /*
       * Si es una finca diferente,
       * cambiar fincaFiltro hará que el
       * useEffect cargue los lotes.
       */
      if (String(fincaFiltro) !== fincaSeleccionada) {
        setFincaFiltro(fincaSeleccionada);
      } else {
        /*
         * Si ya estamos en esa finca,
         * debemos recargar manualmente porque
         * el valor de fincaFiltro no cambió.
         */
        await cargarLotes(fincaSeleccionada);
      }
    } catch (errorGuardar) {
      setError(errorGuardar.message);
    } finally {
      setGuardando(false);
    }
  }

  /*
   * ============================================================
   * DATOS DERIVADOS
   * ============================================================
   */

  const esFormularioFinca = seccion === "fincas";

  const fincaActual = fincas.find(
    (finca) => String(finca.id) === String(fincaFiltro),
  );

  /*
   * ============================================================
   * RENDER
   * ============================================================
   */

  return (
    <section className="fl-contenedor">
      <header className="fl-encabezado fl-encabezado-sin-titulo">
        <button
          type="button"
          className="fl-boton fl-boton-principal"
          onClick={esFormularioFinca ? abrirNuevaFinca : abrirNuevoLote}
          disabled={cargando || (!esFormularioFinca && fincas.length === 0)}
        >
          + {esFormularioFinca ? "Nueva finca" : "Nuevo lote"}
        </button>
      </header>

      <nav
        className="fl-pestanas"
        aria-label="Administración de fincas y lotes"
      >
        <button
          type="button"
          className={seccion === "fincas" ? "activo" : ""}
          onClick={() => {
            setSeccion("fincas");
            cerrarFormulario();
            setError("");
            setExito("");
          }}
        >
          Fincas <span>{fincas.length}</span>
        </button>

        <button
          type="button"
          className={seccion === "lotes" ? "activo" : ""}
          onClick={() => {
            setSeccion("lotes");
            cerrarFormulario();
            setError("");
            setExito("");
          }}
        >
          Lotes <span>{lotes.length}</span>
        </button>
      </nav>

      {error && (
        <div className="fl-mensaje fl-error" role="alert">
          <strong>No se pudo completar la operación</strong>

          <span>{error}</span>
        </div>
      )}

      {exito && (
        <div className="fl-mensaje fl-exito" role="status">
          {exito}
        </div>
      )}

      {formularioAbierto && (
        <form
          className="fl-formulario"
          onSubmit={esFormularioFinca ? guardarFinca : guardarLote}
        >
          <div className="fl-formulario-titulo">
            <div>
              <h3>
                {esFormularioFinca
                  ? fincaEditando !== null
                    ? "Editar finca"
                    : "Crear finca"
                  : loteEditando !== null
                    ? "Editar lote"
                    : "Crear lote"}
              </h3>

              <p>Completa los datos solicitados.</p>
            </div>

            <button
              type="button"
              className="fl-cerrar"
              onClick={cerrarFormulario}
              aria-label="Cerrar formulario"
            >
              ×
            </button>
          </div>

          {esFormularioFinca ? (
            <div className="fl-campos">
              <label>
                Nombre de la finca *
                <input
                  value={fincaForm.nombre}
                  onChange={(evento) =>
                    setFincaForm((actual) => ({
                      ...actual,
                      nombre: evento.target.value,
                    }))
                  }
                  maxLength={120}
                  required
                  autoFocus
                  placeholder="Nombre de la finca"
                />
              </label>

              <label>
                Código
                <input
                  value={fincaForm.codigo}
                  onChange={(evento) =>
                    setFincaForm((actual) => ({
                      ...actual,
                      codigo: evento.target.value,
                    }))
                  }
                  maxLength={60}
                  placeholder="Código opcional"
                />
              </label>
            </div>
          ) : (
            <div className="fl-campos">
              <label className="fl-campo-completo">
                Finca *
                <select
                  value={loteForm.fincaId}
                  onChange={(evento) =>
                    setLoteForm((actual) => ({
                      ...actual,
                      fincaId: evento.target.value,
                    }))
                  }
                  required
                >
                  <option value="">Selecciona una finca</option>

                  {fincas.map((finca) => (
                    <option key={String(finca.id)} value={String(finca.id)}>
                      {finca.nombre}
                      {finca.codigo ? ` (${finca.codigo})` : ""}
                    </option>
                  ))}
                </select>
              </label>

              <label className="fl-campo-completo">
                Nombre del lote *
                <input
                  value={loteForm.nombre}
                  onChange={(evento) =>
                    setLoteForm((actual) => ({
                      ...actual,
                      nombre: evento.target.value,
                    }))
                  }
                  maxLength={120}
                  required
                  autoFocus
                  placeholder="Nombre del lote"
                />
              </label>

              <label>
                Área neta (hectáreas) *
                <input
                  type="number"
                  min="0"
                  step="any"
                  value={loteForm.areaNeta}
                  onChange={(evento) =>
                    setLoteForm((actual) => ({
                      ...actual,
                      areaNeta: evento.target.value,
                    }))
                  }
                  required
                  placeholder="Ej. 2.124"
                />
              </label>

              <label>
                Área bruta (hectáreas)
                <input
                  type="number"
                  min="0"
                  step="any"
                  value={loteForm.areaBruta}
                  onChange={(evento) =>
                    setLoteForm((actual) => ({
                      ...actual,
                      areaBruta: evento.target.value,
                    }))
                  }
                  placeholder="Opcional"
                />
              </label>
            </div>
          )}

          <div className="fl-acciones">
            <button
              type="button"
              className="fl-boton fl-boton-secundario"
              onClick={cerrarFormulario}
              disabled={guardando}
            >
              Cancelar
            </button>

            <button
              type="submit"
              className="fl-boton fl-boton-principal"
              disabled={guardando}
            >
              {guardando ? "Guardando..." : "Guardar"}
            </button>
          </div>
        </form>
      )}

      {modalAmpliacionAbierto && (
        <div className="fl-modal-fondo">
          <form className="fl-modal" onSubmit={enviarSolicitudAmpliacion}>
            <div className="fl-formulario-titulo">
              <div>
                <h3>Solicitar ampliación de hectáreas</h3>

                <p>
                  Solicita capacidad adicional para continuar registrando
                  aplicaciones en este lote.
                </p>
              </div>

              <button
                type="button"
                className="fl-cerrar"
                onClick={cerrarSolicitudAmpliacion}
                disabled={solicitandoAmpliacion}
                aria-label="Cerrar solicitud"
              >
                ×
              </button>
            </div>

            <div className="fl-campos">
              <label>
                Hectáreas solicitadas *
                <input
                  type="number"
                  min="0.0001"
                  step="any"
                  value={solicitudAmpliacion.hectareasSolicitadas}
                  onChange={(evento) =>
                    setSolicitudAmpliacion((actual) => ({
                      ...actual,
                      hectareasSolicitadas: evento.target.value,
                    }))
                  }
                  placeholder="Ej. 2"
                  required
                  autoFocus
                />
              </label>

              <label className="fl-campo-completo">
                Motivo de la solicitud *
                <textarea
                  value={solicitudAmpliacion.motivo}
                  onChange={(evento) =>
                    setSolicitudAmpliacion((actual) => ({
                      ...actual,
                      motivo: evento.target.value,
                    }))
                  }
                  maxLength={1000}
                  rows={5}
                  placeholder="Explica por qué se necesitan más hectáreas para este lote."
                  required
                />
              </label>
            </div>

            <div className="fl-acciones">
              <button
                type="button"
                className="fl-boton fl-boton-secundario"
                onClick={cerrarSolicitudAmpliacion}
                disabled={solicitandoAmpliacion}
              >
                Cancelar
              </button>

              <button
                type="submit"
                className="fl-boton fl-boton-principal"
                disabled={solicitandoAmpliacion}
              >
                {solicitandoAmpliacion ? "Enviando..." : "Enviar solicitud"}
              </button>
            </div>
          </form>
        </div>
      )}

      {cargando ? (
        <div className="fl-vacio">Cargando fincas y lotes...</div>
      ) : esFormularioFinca ? (
        <div className="fl-tabla-contenedor">
          <table className="fl-tabla">
            <thead>
              <tr>
                <th>Nombre de la finca</th>
                <th>Código</th>
                <th className="fl-columna-accion">Acciones</th>
              </tr>
            </thead>

            <tbody>
              {fincas.map((finca) => (
                <tr key={String(finca.id)}>
                  <td>
                    <strong>{finca.nombre}</strong>
                  </td>

                  <td>{finca.codigo || "—"}</td>

                  <td className="fl-columna-accion">
                    <button
                      type="button"
                      className="fl-boton-tabla"
                      onClick={() => abrirEditarFinca(finca)}
                    >
                      Editar
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {fincas.length === 0 && (
            <div className="fl-vacio">
              Todavía no hay fincas activas. Crea la primera para continuar.
            </div>
          )}
        </div>
      ) : (
        <>
          <div className="fl-filtro">
            <label>
              Filtrar lotes por finca
              <select
                value={fincaFiltro}
                onChange={(evento) => {
                  const nuevaFinca = evento.target.value;

                  /*
                   * Borramos inmediatamente
                   * los lotes anteriores.
                   */
                  setLotes([]);

                  setError("");

                  setFincaFiltro(nuevaFinca);
                }}
              >
                {fincas.length === 0 && (
                  <option value="">No hay fincas activas</option>
                )}

                {fincas.map((finca) => (
                  <option key={String(finca.id)} value={String(finca.id)}>
                    {finca.nombre}
                  </option>
                ))}
              </select>
            </label>

            {fincaActual && (
              <div className="fl-resumen-finca">
                <span>Finca seleccionada</span>

                <strong>{fincaActual.nombre}</strong>

                <small>
                  {cargandoLotes
                    ? "Cargando lotes..."
                    : `${lotes.length} lotes activos`}
                </small>
              </div>
            )}
          </div>

          <div className="fl-tabla-contenedor">
            <table className="fl-tabla">
              <thead>
                <tr>
                  <th>Lote</th>
                  <th>Área neta (ha)</th>
                  <th>Área bruta (ha)</th>
                  <th>Aplicado (ha)</th>
                  <th>Disponible (ha)</th>
                  <th>Uso</th>
                  <th>Estado</th>
                  <th className="fl-columna-accion">Acciones</th>
                </tr>
              </thead>

              <tbody>
                {[...lotes]
                  .sort((a, b) => {
                    const nombreA = String(a.nombre ?? "").trim();

                    const nombreB = String(b.nombre ?? "").trim();

                    const numeroA = Number(nombreA);

                    const numeroB = Number(nombreB);

                    if (
                      nombreA !== "" &&
                      nombreB !== "" &&
                      Number.isFinite(numeroA) &&
                      Number.isFinite(numeroB)
                    ) {
                      return numeroA - numeroB;
                    }

                    return nombreA.localeCompare(nombreB, "es", {
                      numeric: true,
                      sensitivity: "base",
                    });
                  })
                  .map((lote) => {
                    const resumen = lote.resumenSuperficie || {};

                    const areaNeta = resumen.areaNeta ?? lote.areaNeta;

                    const hectareasAplicadas =
                      resumen.hectareasAplicadas ?? "0";

                    const hectareasDisponibles =
                      resumen.hectareasDisponibles ?? areaNeta;

                    const porcentajeAplicado = Number(
                      resumen.porcentajeAplicado ?? 0,
                    );

                    const bloqueado =
                      resumen.bloqueado === true ||
                      resumen.estado === "BLOQUEADO";

                    return (
                      <tr key={String(lote.id)}>
                        <td>
                          <strong>{lote.nombre}</strong>
                        </td>

                        <td>{numero(areaNeta)}</td>

                        <td>{numero(lote.areaBruta)}</td>

                        <td>{numero(hectareasAplicadas)}</td>

                        <td>
                          <strong
                            className={
                              bloqueado
                                ? "fl-superficie-bloqueada"
                                : "fl-superficie-disponible"
                            }
                          >
                            {numero(hectareasDisponibles)}
                          </strong>
                        </td>

                        <td>
                          <div className="fl-progreso">
                            <div className="fl-progreso-barra">
                              <span
                                style={{
                                  width: `${Math.min(
                                    100,
                                    Math.max(0, porcentajeAplicado),
                                  )}%`,
                                }}
                              />
                            </div>

                            <small>
                              {porcentajeAplicado.toLocaleString("es-CO", {
                                maximumFractionDigits: 2,
                              })}
                              %
                            </small>
                          </div>
                        </td>

                        <td>
                          <span
                            className={
                              bloqueado
                                ? "fl-estado fl-estado-bloqueado"
                                : "fl-estado fl-estado-disponible"
                            }
                          >
                            {bloqueado ? "BLOQUEADO" : "DISPONIBLE"}
                          </span>
                        </td>

                        <td className="fl-columna-accion">
                          <div className="fl-acciones-tabla">
                            <button
                              type="button"
                              className="fl-boton-tabla"
                              onClick={() => abrirEditarLote(lote)}
                            >
                              Editar
                            </button>

                            {rolUsuario === "ALMACENISTA" && bloqueado && (
                              <button
                                type="button"
                                className="fl-boton-tabla fl-boton-ampliacion"
                                onClick={() => abrirSolicitudAmpliacion(lote)}
                              >
                                Solicitar ampliación
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
              </tbody>
            </table>

            {cargandoLotes ? (
              <div className="fl-vacio">Cargando lotes de la finca...</div>
            ) : lotes.length === 0 ? (
              <div className="fl-vacio">
                No hay lotes activos para esta finca. Puedes crear el primero.
              </div>
            ) : null}
          </div>
        </>
      )}
    </section>
  );
}
