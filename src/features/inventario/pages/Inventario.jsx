import Layout from "../../../components/Layout/Layout";

import { useState } from "react";

import useInventario from "../hooks/useInventario";

import InventarioToolbar from "../components/InventarioToolbar/InventarioToolbar";
import InventarioTable from "../components/InventarioTable/InventarioTable";
import EditCantidadModal from "../components/EditCantidadModal/EditCantidadModal";
import Scanner from "../components/Scanner/Scanner";
import ConfirmDialog from "../../../components/ConfirmDialog/ConfirmDialog";
import { useToast } from "../../../context/ToastContext";
import { exportarInventarioExcel } from "../services/exportarInventarioExcel";
import "./Inventario.css";

function Inventario() {
  const { productos, guardarCantidad, reiniciarInventario, buscarProducto } =
    useInventario();
  const { mostrarToast } = useToast();
  const [busqueda, setBusqueda] = useState("");
  const [modalAbierto, setModalAbierto] = useState(false);
  const [productoSeleccionado, setProductoSeleccionado] = useState(null);
  const [confirmarReinicio, setConfirmarReinicio] = useState(false);
  const [scannerAbierto, setScannerAbierto] = useState(false);
  function manejarBusqueda(valor) {
    setBusqueda(valor);
  }

  function abrirScanner() {
    setScannerAbierto(true);
  }

  async function manejarCodigoEscaneado(codigo) {
    const producto = await buscarProducto(codigo);

    if (!producto) {
      mostrarToast("Producto no encontrado.", "error");
      return;
    }

    setScannerAbierto(false);

    setProductoSeleccionado(producto);

    setModalAbierto(true);
  }

  function abrirCantidad(producto) {
    setProductoSeleccionado(producto);
    setModalAbierto(true);
  }

  function abrirConfirmacionReinicio() {
    setConfirmarReinicio(true);
  }

  async function confirmarReinicioInventario() {
    await reiniciarInventario();

    setConfirmarReinicio(false);
  }
  function exportarExcel() {
    exportarInventarioExcel(productos);
  }
  async function guardarCantidadInventario(id, cantidad) {
    await guardarCantidad(id, cantidad);

    setModalAbierto(false);

    setProductoSeleccionado(null);

    mostrarToast("Cantidad registrada correctamente.", "success");

    setTimeout(() => {
      setScannerAbierto(true);
    }, 600);
  }

  const productosFiltrados = productos.filter((producto) => {
    const texto = busqueda.toLowerCase();

    return (
      String(producto.codigo).toLowerCase().includes(texto) ||
      String(producto.nombre).toLowerCase().includes(texto)
    );
  });

  return (
    <Layout>
      <section className="inventario">
        <div className="inventario-header">
          <h2>Inventario</h2>

          <p>
            Registre las cantidades encontradas mediante escaneo QR o búsqueda
            manual.
          </p>
        </div>

        <div className="inventario-info">
          <p>
            Total de productos: <strong>{productosFiltrados.length}</strong>
          </p>
        </div>

        <InventarioToolbar
          busqueda={busqueda}
          onBuscar={manejarBusqueda}
          abrirScanner={abrirScanner}
          abrirConfirmacionReinicio={abrirConfirmacionReinicio}
          exportarExcel={exportarExcel}
        />

        <InventarioTable
          productos={productosFiltrados}
          abrirCantidad={abrirCantidad}
        />

        <EditCantidadModal
          abierto={modalAbierto}
          cerrar={() => setModalAbierto(false)}
          producto={productoSeleccionado}
          guardarCantidad={guardarCantidadInventario}
        />
        <Scanner
          abierto={scannerAbierto}
          cerrar={() => setScannerAbierto(false)}
          onScan={manejarCodigoEscaneado}
        />
        <ConfirmDialog
          abierto={confirmarReinicio}
          titulo="Reiniciar inventario"
          mensaje="¿Está seguro de poner todas las cantidades en 0? Esta acción no se puede deshacer."
          textoBoton="Reiniciar"
          cerrar={() => setConfirmarReinicio(false)}
          confirmar={confirmarReinicioInventario}
        />
      </section>
    </Layout>
  );
}

export default Inventario;
