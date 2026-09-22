import { useEffect, useState } from "react";
import Layout from "../../../components/Layout/Layout";

import ProductoToolbar from "../components/ProductoToolbar/ProductoToolbar";
import ProductoTable from "../components/ProductoTable/ProductoTable";
import ProductoModal from "../components/ProductoModal/ProductoModal";
import Pagination from "../../../components/Pagination/Pagination";
import ConfirmDialog from "../../../components/ConfirmDialog/ConfirmDialog";
import ProductoActions from "../components/ProductoActions/ProductoActions";
import { useToast } from "../../../context/ToastContext";
import { TOAST_TYPES } from "../../../constants/toastTypes";

import useProductos from "../hooks/useProductos";

import "./Productos.css";
import ImportExcelModal from "../components/ImportExcelModal/ImportExcelModal";

function Productos() {
  const [modalAbierto, setModalAbierto] = useState(false);

  const [modalExcelAbierto, setModalExcelAbierto] = useState(false);

  const [productoSeleccionado, setProductoSeleccionado] = useState(null);

  const [confirmarEliminar, setConfirmarEliminar] = useState(false);

  const {
    productos,
    guardarProducto,
    editarProducto,
    borrarProducto,
    importarCatalogo,
  } = useProductos();

  const { mostrarToast } = useToast();
  const [busqueda, setBusqueda] = useState("");
  const [paginaActual, setPaginaActual] = useState(1);

  const productosPorPagina = 25;

  function abrirNuevoProducto() {
    setProductoSeleccionado(null);
    setModalAbierto(true);
  }
  function abrirImportarExcel() {
    setModalExcelAbierto(true);
  }

  function cerrarImportarExcel() {
    setModalExcelAbierto(false);
  }

  function editar(producto) {
    setProductoSeleccionado(producto);
    setModalAbierto(true);
  }

  function eliminar(producto) {
    setProductoSeleccionado(producto);
    setConfirmarEliminar(true);
  }

  function manejarBusqueda(valor) {
    setBusqueda(valor);
    setPaginaActual(1);
  }

  async function confirmarEliminacion() {
    const resultado = await borrarProducto(productoSeleccionado.id);

    if (resultado.ok) {
      mostrarToast("Producto eliminado correctamente.", TOAST_TYPES.SUCCESS);
    } else {
      mostrarToast(resultado.mensaje, TOAST_TYPES.ERROR);
    }

    setConfirmarEliminar(false);
    setProductoSeleccionado(null);
  }

  function cerrarModal() {
    setModalAbierto(false);
    setProductoSeleccionado(null);
  }
  const productosFiltrados = productos.filter((producto) => {
    const texto = busqueda.toLowerCase();

    return (
      String(producto.codigo).toLowerCase().includes(texto) ||
      String(producto.nombre).toLowerCase().includes(texto)
    );
  });

  const indiceUltimoProducto = paginaActual * productosPorPagina;

  const indicePrimerProducto = indiceUltimoProducto - productosPorPagina;

  const productosPaginados = productosFiltrados.slice(
    indicePrimerProducto,
    indiceUltimoProducto,
  );

  const totalPaginas = Math.ceil(
    productosFiltrados.length / productosPorPagina,
  );
  return (
    <Layout>
      <section className="productos">
        <div className="productos-header">
          <h2>Catálogo</h2>

          <p>Administre todos los productos registrados.</p>
        </div>

        <ProductoActions
          onNuevoProducto={abrirNuevoProducto}
          onImportarExcel={abrirImportarExcel}
        />

        <div className="productos-info">
          <p>
            Mostrando <strong>{productosFiltrados.length}</strong> de{" "}
            <strong>{productos.length}</strong> productos
          </p>
        </div>

        <div className="toolbar-search">
          <input
            type="text"
            placeholder="Buscar por código o nombre..."
            value={busqueda}
            onChange={(e) => manejarBusqueda(e.target.value)}
          />
        </div>

        <ProductoTable
          productos={productosPaginados}
          onEditar={editar}
          onEliminar={eliminar}
        />
        <Pagination
          paginaActual={paginaActual}
          totalPaginas={totalPaginas}
          setPaginaActual={setPaginaActual}
        />

        <ProductoModal
          abierto={modalAbierto}
          cerrar={cerrarModal}
          guardarProducto={guardarProducto}
          editarProducto={editarProducto}
          producto={productoSeleccionado}
        />

        <ImportExcelModal
          abierto={modalExcelAbierto}
          cerrar={cerrarImportarExcel}
          importarCatalogo={importarCatalogo}
          mostrarToast={mostrarToast}
        />

        <ConfirmDialog
          abierto={confirmarEliminar}
          titulo="Eliminar producto"
          mensaje={`¿Está seguro de eliminar "${productoSeleccionado?.nombre}"?`}
          textoBoton="Eliminar"
          cerrar={() => setConfirmarEliminar(false)}
          confirmar={confirmarEliminacion}
        />
      </section>
    </Layout>
  );
}

export default Productos;
