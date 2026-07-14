import { useEffect, useRef } from "react";
import { Html5Qrcode } from "html5-qrcode";

import "./Scanner.css";

function Scanner({ abierto, cerrar, onScan }) {
  const ultimoCodigo = useRef("");

  const ultimoTiempo = useRef(0);

  useEffect(() => {
    if (!abierto) return;

    const html5QrCode = new Html5Qrcode("reader");

    async function iniciarScanner() {
      try {
        await html5QrCode.start(
          {
            facingMode: "environment",
          },
          {
            fps: 10,
            qrbox: {
              width: 250,
              height: 250,
            },
          },
          async (decodedText) => {
            const ahora = Date.now();

            if (
              decodedText === ultimoCodigo.current &&
              ahora - ultimoTiempo.current < 2000
            ) {
              return;
            }

            ultimoCodigo.current = decodedText;

            ultimoTiempo.current = ahora;

            await html5QrCode.stop();

            cerrar();

            onScan(decodedText);
          },
        );
      } catch (error) {
        console.error(error);
      }
    }

    iniciarScanner();

    return () => {
      if (html5QrCode.isScanning) {
        html5QrCode.stop().catch(() => {});
      }
    };
  }, [abierto]);

  if (!abierto) return null;

  return (
    <div className="scanner-overlay">
      <div className="scanner-modal">
        <h2>Escanear código QR</h2>

        <div id="reader"></div>

        <button onClick={cerrar}>Cancelar</button>
      </div>
    </div>
  );
}

export default Scanner;
