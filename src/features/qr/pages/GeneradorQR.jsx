import { useState } from "react";

import Layout from "../../../components/Layout/Layout";

import useQR from "../hooks/useQR";

import QRToolbar from "../components/QRToolbar/QRToolbar";
import QRTable from "../components/QRTable/QRTable";
import QRPreview from "../components/QRPreview/QRPreview";

import "./GeneradorQR.css";

function GeneradorQR() {
  const { productos } = useQR();

  const [busqueda, setBusqueda] = useState("");
  const [productoSeleccionado, setProductoSeleccionado] = useState(null);
  const [previewAbierta, setPreviewAbierta] = useState(false);
  function seleccionarProducto(producto) {
    setProductoSeleccionado(producto);
    setPreviewAbierta(true);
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

        <div className="generador-info">
          <p>
            Total de productos: <strong>{productosFiltrados.length}</strong>
          </p>
        </div>

        <QRToolbar busqueda={busqueda} onBuscar={manejarBusqueda} />
        <QRTable
          productos={productosFiltrados}
          seleccionarProducto={seleccionarProducto}
        />
        <QRPreview
          abierto={previewAbierta}
          cerrar={() => setPreviewAbierta(false)}
          producto={productoSeleccionado}
        />
      </section>
    </Layout>
  );
}

export default GeneradorQR;
