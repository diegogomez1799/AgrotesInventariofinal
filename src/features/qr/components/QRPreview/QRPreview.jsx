import { useEffect, useState } from "react";

import { generarQR } from "../../services/qrService";
import { imprimirQR } from "../../services/printService";

import "./QRPreview.css";

function QRPreview({ abierto, cerrar, producto }) {
  const [qr, setQr] = useState(null);

  useEffect(() => {
    async function cargarQR() {
      if (!producto) {
        setQr(null);
        return;
      }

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
          {qr ? (
            <img
              src={qr}
              alt={producto.codigo}
              className="qr-image"
            />
          ) : (
            <p>Generando código QR...</p>
          )}

          <h2 className="codigo">
            {producto.codigo}
          </h2>
        </div>

        <div className="qr-footer">
          <button
            className="btn-cerrar-print"
            onClick={cerrar}
          >
            Cerrar
          </button>

          <button
            className="btn-imprimir-print"
            onClick={() => imprimirQR([producto])}
            disabled={!qr}
          >
            Imprimir
          </button>
        </div>
      </div>
    </div>
  );
}

export default QRPreview;