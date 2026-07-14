import { useEffect, useState } from "react";

import { generarQR } from "../../services/qrService";

import "./QRPreview.css";

function QRPreview({ abierto, cerrar, producto }) {
  const [qr, setQr] = useState("");

  useEffect(() => {
    async function cargarQR() {
      if (!producto) return;

      const imagen = await generarQR(producto.codigo);

      setQr(imagen);
    }

    cargarQR();
  }, [producto]);

  if (!abierto || !producto) return null;

  return (
    <div className="qr-overlay">
      <div className="qr-modal">
        <h2>Vista previa del código QR</h2>

        <div className="qr-card">
          <img src={qr} alt={producto.nombre} className="qr-image" />

          <h2 className="codigo">{producto.codigo}</h2>

          <h3 className="nombre">{producto.nombre}</h3>

          <p className="unidad">{producto.unidad}</p>
        </div>

        <div className="acciones-qr">
          <button className="btn-descargar">Descargar PNG</button>

          <button className="btn-imprimir">Imprimir</button>
        </div>

        <button className="btn-cerrar" onClick={cerrar}>
          Cerrar
        </button>
      </div>
    </div>
  );
}

export default QRPreview;
