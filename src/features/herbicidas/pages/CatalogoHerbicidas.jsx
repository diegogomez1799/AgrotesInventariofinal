import { useCallback, useEffect, useState } from "react";
import "./CatalogoHerbicidas.css";

const API = "/api/herbicidas";

const productoVacio = {
  codigo: "",
  nombre: "",
  ccPorHectarea: "",
};

async function peticion(ruta, metodo = "GET", datos = null) {
  const token = localStorage.getItem("herbicidas_token");

  if (!token) {
    throw new Error("La sesión ha expirado. Inicia sesión nuevamente.");
  }

  const respuesta = await fetch(`${API}${ruta}`, {
    method: metodo,
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/json",
      ...(datos ? { "Content-Type": "application/json" } : {}),
    },
    ...(datos ? { body: JSON.stringify(datos) } : {}),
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

function formatoNumero(valor) {
  if (valor === null || valor === undefined || valor === "") {
    return "—";
  }

  return Number(valor).toLocaleString("es-CO", {
    maximumFractionDigits: 4,
  });
}

export default function CatalogoHerbicidas() {
  const [productos, setProductos] = useState([]);
  const [productoForm, setProductoForm] = useState(productoVacio);
  const [productoEditando, setProductoEditando] = useState(null);
  const [formularioAbierto, setFormularioAbierto] = useState(false);
  const [busqueda, setBusqueda] = useState("");
  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState("");
  const [exito, setExito] = useState("");

  const cargarProductos = useCallback(async () => {
    setCargando(true);
    setError("");

    try {
      const resultado = await peticion("/catalogo");
      setProductos(lista(resultado));
    } catch (errorCarga) {
      setError(errorCarga.message);
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    cargarProductos();
  }, [cargarProductos]);

  function abrirCrear() {
    setError("");
    setExito("");
    setProductoEditando(null);
    setProductoForm(productoVacio);
    setFormularioAbierto(true);
  }

  function abrirEditar(producto) {
    setError("");
    setExito("");
    setProductoEditando(producto.id);
    setProductoForm({
      codigo: producto.codigo || "",
      nombre: producto.nombre || "",
      ccPorHectarea: String(producto.ccPorHectarea ?? ""),
    });
    setFormularioAbierto(true);
  }

  function cerrarFormulario() {
    setFormularioAbierto(false);
    setProductoEditando(null);
    setProductoForm(productoVacio);
  }

  async function guardarProducto(evento) {
    evento.preventDefault();
    setError("");
    setExito("");

    const codigo = productoForm.codigo.trim();
    const nombre = productoForm.nombre.trim();
    const dosisTexto = productoForm.ccPorHectarea.trim();
    const dosis = Number(dosisTexto);

    if (!nombre) {
      setError("El nombre del herbicida es obligatorio.");
      return;
    }

    if (
      dosisTexto === "" ||
      !/^\d+(?:\.\d+)?$/.test(dosisTexto) ||
      !Number.isFinite(dosis) ||
      dosis <= 0
    ) {
      setError(
        "La dosis debe ser un número mayor que cero. Usa punto para los decimales.",
      );
      return;
    }

    setGuardando(true);

    try {
      const datos = {
        codigo: codigo || null,
        nombre,
        unidadMedida: "CC",
        ccPorHectarea: dosisTexto,
      };

      if (productoEditando !== null) {
        await peticion(
          `/catalogo/${encodeURIComponent(productoEditando)}`,
          "PATCH",
          datos,
        );
        setExito("Herbicida actualizado correctamente.");
      } else {
        await peticion("/catalogo", "POST", datos);
        setExito("Herbicida creado correctamente.");
      }

      cerrarFormulario();
      await cargarProductos();
    } catch (errorGuardar) {
      setError(errorGuardar.message);
    } finally {
      setGuardando(false);
    }
  }

  async function cambiarEstado(producto) {
    const activo = producto.activo === false;

    const confirmacion = window.confirm(
      activo
        ? `¿Deseas activar el herbicida "${producto.nombre}"?`
        : `¿Deseas desactivar el herbicida "${producto.nombre}"?`,
    );

    if (!confirmacion) return;

    setError("");
    setExito("");

    try {
      await peticion(`/catalogo/${encodeURIComponent(producto.id)}`, "PATCH", {
        activo,
      });

      setExito(
        activo
          ? "Herbicida activado correctamente."
          : "Herbicida desactivado correctamente.",
      );

      await cargarProductos();
    } catch (errorGuardar) {
      setError(errorGuardar.message);
    }
  }

  const productosFiltrados = productos.filter((producto) => {
    const texto = busqueda.trim().toLocaleLowerCase("es");

    if (!texto) return true;

    return (
      String(producto.nombre || "")
        .toLocaleLowerCase("es")
        .includes(texto) ||
      String(producto.codigo || "")
        .toLocaleLowerCase("es")
        .includes(texto)
    );
  });

  return (
    <section className="ch-contenedor">
      <div className="ch-resumen">
        <div className="ch-tarjeta-resumen">
          <span>Productos registrados</span>
          <strong>{productos.length}</strong>
        </div>

        <div className="ch-tarjeta-resumen">
          <span>Productos activos</span>
          <strong>
            {productos.filter((producto) => producto.activo !== false).length}
          </strong>
        </div>

        <div className="ch-tarjeta-resumen">
          <span>Unidad de dosificación</span>
          <strong>CC/ha</strong>
        </div>
      </div>

      {error && (
        <div className="ch-mensaje ch-error" role="alert">
          <strong>No se pudo completar la operación</strong>
          <span>{error}</span>
        </div>
      )}

      {exito && (
        <div className="ch-mensaje ch-exito" role="status">
          {exito}
        </div>
      )}

      {formularioAbierto && (
        <form className="ch-formulario" onSubmit={guardarProducto}>
          <div className="ch-formulario-encabezado">
            <div>
              <h3>
                {productoEditando !== null
                  ? "Editar herbicida"
                  : "Registrar herbicida"}
              </h3>
              <p>Ingresa los datos del producto y su dosis por hectárea.</p>
            </div>

            <button
              type="button"
              className="ch-cerrar"
              onClick={cerrarFormulario}
              disabled={guardando}
              aria-label="Cerrar formulario"
            >
              ×
            </button>
          </div>

          <div className="ch-campos">
            <label>
              Código del producto
              <input
                value={productoForm.codigo}
                onChange={(evento) =>
                  setProductoForm((actual) => ({
                    ...actual,
                    codigo: evento.target.value,
                  }))
                }
                maxLength={100}
                placeholder="Ej. HERB001"
              />
            </label>

            <label>
              Nombre del herbicida *
              <input
                value={productoForm.nombre}
                onChange={(evento) =>
                  setProductoForm((actual) => ({
                    ...actual,
                    nombre: evento.target.value,
                  }))
                }
                maxLength={255}
                required
                placeholder="Ej. GLUFOSINATO"
              />
            </label>

            <label>
              Dosis recomendada (CC/ha) *
              <input
                type="number"
                min="0"
                step="any"
                value={productoForm.ccPorHectarea}
                onChange={(evento) =>
                  setProductoForm((actual) => ({
                    ...actual,
                    ccPorHectarea: evento.target.value,
                  }))
                }
                required
                placeholder="Ej. 750"
              />
              <small>
                Cantidad recomendada de centímetros cúbicos por hectárea.
              </small>
            </label>

            <div className="ch-unidad">
              <span>Unidad de medida</span>
              <strong>CC — centímetros cúbicos</strong>
              <small>La dosis se registra en CC por hectárea.</small>
            </div>
          </div>

          <div className="ch-acciones">
            <button
              type="button"
              className="ch-boton ch-boton-secundario"
              onClick={cerrarFormulario}
              disabled={guardando}
            >
              Cancelar
            </button>

            <button
              type="submit"
              className="ch-boton ch-boton-principal"
              disabled={guardando}
            >
              {guardando ? "Guardando..." : "Guardar herbicida"}
            </button>
          </div>
        </form>
      )}

      <div className="ch-tabla-cabecera">
        <div>
          <h3>Productos registrados</h3>
          <p>Consulta las dosis y administra el estado de cada producto.</p>
        </div>

        <div className="ch-cabecera-acciones">
          <input
            className="ch-busqueda"
            value={busqueda}
            onChange={(evento) => setBusqueda(evento.target.value)}
            placeholder="Buscar por nombre o código..."
            aria-label="Buscar herbicidas"
          />

          <button
            type="button"
            className="ch-boton ch-boton-principal"
            onClick={abrirCrear}
            disabled={guardando}
          >
            + Nuevo herbicida
          </button>
        </div>
      </div>

      <div className="ch-tabla-contenedor">
        <table className="ch-tabla">
          <thead>
            <tr>
              <th>Código</th>
              <th>Nombre del herbicida</th>
              <th>Dosis recomendada</th>
              <th>Estado</th>
              <th className="ch-columna-acciones">Acciones</th>
            </tr>
          </thead>

          <tbody>
            {cargando ? (
              <tr>
                <td colSpan={5} className="ch-celda-vacia">
                  Cargando catálogo...
                </td>
              </tr>
            ) : productosFiltrados.length === 0 ? (
              <tr>
                <td colSpan={5} className="ch-celda-vacia">
                  {productos.length === 0
                    ? "Todavía no hay herbicidas registrados."
                    : "No se encontraron productos con esa búsqueda."}
                </td>
              </tr>
            ) : (
              productosFiltrados.map((producto) => (
                <tr key={String(producto.id)}>
                  <td>{producto.codigo || "—"}</td>
                  <td>
                    <strong>{producto.nombre}</strong>
                  </td>
                  <td>
                    <strong>
                      {formatoNumero(producto.ccPorHectarea)} CC/ha
                    </strong>
                  </td>
                  <td>
                    <span
                      className={`ch-estado ${
                        producto.activo === false ? "inactivo" : "activo"
                      }`}
                    >
                      {producto.activo === false ? "Inactivo" : "Activo"}
                    </span>
                  </td>
                  <td className="ch-columna-acciones">
                    <div className="ch-acciones-tabla">
                      <button
                        type="button"
                        className="ch-boton-tabla"
                        onClick={() => abrirEditar(producto)}
                      >
                        Editar
                      </button>

                      <button
                        type="button"
                        className="ch-boton-tabla"
                        onClick={() => cambiarEstado(producto)}
                      >
                        {producto.activo === false ? "Activar" : "Desactivar"}
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
