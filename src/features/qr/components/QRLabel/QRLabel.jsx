import { useEffect, useState } from "react";

import { generarQR } from "../../services/qrService";
import { PRINT_CONFIG } from "../../config/printConfig";

import "./QRLabel.css";

function QRLabel({ producto }) {
  const [qr, setQr] = useState(null);

  useEffect(() => {
    async function cargarQR() {
      const imagen = await generarQR(producto.codigo);

      setQr(imagen);
    }

    cargarQR();
  }, [producto]);

  return (
    <div className="qr-label">
      {qr && (
        <img
          src={qr}
          alt={producto.codigo}
          width={PRINT_CONFIG.qr.size}
          height={PRINT_CONFIG.qr.size}
        />
      )}

      <span className="qr-codigo">
        {producto.codigo}
      </span>

      <span className="qr-nombre">
        {producto.nombre}
      </span>
    </div>
  );
}

export default QRLabel;