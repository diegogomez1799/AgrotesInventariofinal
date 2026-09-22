import { useState } from "react";

import Layout from "../../../components/Layout/Layout";

import useQR from "../hooks/useQR";

import QRToolbar from "../components/QRToolbar/QRToolbar";
import QRTable from "../components/QRTable/QRTable";
import QRPreview from "../components/QRPreview/QRPreview";
import QRPrintPreview from "../components/QRPrintPreview/QRPrintPreview";
import "./GeneradorQR.css";

function GeneradorQR() {
  const { productos } = useQR();

  const [busqueda, setBusqueda] = useState("");
  const [productoSeleccionado, setProductoSeleccionado] = useState(null);
  const [previewAbierta, setPreviewAbierta] = useState(false);
  const [printPreviewAbierta, setPrintPreviewAbierta] = useState(false); 
  const [productosSeleccionados, setProductosSeleccionados] = useState([]);

  function seleccionarProducto(producto) {
    setProductoSeleccionado(producto);
    setPreviewAbierta(true);
  }

  function seleccionarParaImprimir(id) {
    setProductosSeleccionados((anteriores) => {
      if (anteriores.includes(id)) {
        return anteriores.filter((item) => item !== id);
      }

      return [...anteriores, id];
    });
  }

  function manejarBusqueda(valor) {
    setBusqueda(valor);
  }

  const productosFiltrados = productos.filter((producto) => {
  const texto = busqueda.toLowerCase();

  return (
    String(producto.codigo).toLowerCase().includes(texto) ||
    String(producto.nombre).toLowerCase().includes(texto)
  );
});

const productosParaImprimir = productos.filter((producto) =>
  productosSeleccionados.includes(producto.id)
);

  return (
    <Layout>
      <section className="generador-qr">
        <div className="generador-header">
          <h2>Generador de códigos QR</h2>

          <p>
            Genere e imprima códigos QR para identificar los productos del
            catálogo.
          </p>
        </div>

        <div className="acciones">

  <button
    className="btn-imprimir"
    disabled={productosSeleccionados.length === 0}
    onClick={() => setPrintPreviewAbierta(true)}
  >
    Imprimir seleccionados ({productosSeleccionados.length})
  </button>

</div>

<div className="generador-info">
  <p>
    Total de productos: <strong>{productosFiltrados.length}</strong>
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

        <QRTable
          productos={productosFiltrados}
          seleccionarProducto={seleccionarProducto}
          productosSeleccionados={productosSeleccionados}
          seleccionarParaImprimir={seleccionarParaImprimir}
        />

        <QRPreview
          abierto={previewAbierta}
          cerrar={() => setPreviewAbierta(false)}
          producto={productoSeleccionado}
        />

        <QRPrintPreview
  abierto={printPreviewAbierta}
  cerrar={() => setPrintPreviewAbierta(false)}
  productos={productosParaImprimir}
/>
      </section>
    </Layout>
  );
}

export default GeneradorQR;