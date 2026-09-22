import { useEffect, useRef, useState } from "react";
import { Html5Qrcode } from "html5-qrcode";
import "./Scanner.css";

function Scanner({ abierto, cerrar, onScan }) {
  const html5QrCodeRef = useRef(null);
  const ultimoCodigo = useRef("");
  const ultimoTiempo = useRef(0);
  const [flashEncendido, setFlashEncendido] = useState(false);
  const [torchDisponible, setTorchDisponible] = useState(false);

  useEffect(() => {
    if (!abierto) return;

    const html5QrCode = new Html5Qrcode("reader");
    html5QrCodeRef.current = html5QrCode;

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
          }
        );

        // Detectar disponibilidad de la linterna
        const videoElement = document.querySelector("#reader video");

        if (videoElement) {
          const stream = videoElement.srcObject;

          if (stream) {
            const track = stream.getVideoTracks()[0];

            if (track) {
              const capabilities = track.getCapabilities();

              if (capabilities && capabilities.torch) {
                setTorchDisponible(true);
              }
            }
          }
        }
      } catch (error) {
        console.error(error);
      }
    }

    iniciarScanner();

    return () => {
      if (html5QrCode && html5QrCode.isScanning) {
        html5QrCode.stop().catch(() => {});
      }
    };
  }, [abierto]);

  async function cambiarFlash() {
    if (!html5QrCodeRef.current) return;

    try {
      const videoElement = document.querySelector("#reader video");

      if (videoElement) {
        const stream = videoElement.srcObject;

        if (stream) {
          const track = stream.getVideoTracks()[0];

          if (track) {
            await track.applyConstraints({
              advanced: [
                {
                  torch: !flashEncendido,
                },
              ],
            });

            setFlashEncendido(!flashEncendido);
          }
        }
      }
    } catch (error) {
      console.error(
        "No fue posible cambiar el flash",
        error
      );
    }
  }

  if (!abierto) return null;

  return (
    <div className="scanner-overlay">
      <div className="scanner-modal">
        <div className="scanner-header">
          <h2>Escanear código QR</h2>

          <p>
            Enfoca el código dentro del recuadro
          </p>
        </div>

        <div className="scanner-container">
          <div id="reader"></div>
        </div>

        <div className="scanner-actions">
          {torchDisponible && (
            <button
              type="button"
              className={`scanner-btn scanner-btn-flash ${
                flashEncendido
                  ? "scanner-btn-flash-active"
                  : ""
              }`}
              onClick={cambiarFlash}
            >
              <span className="scanner-btn-icon">
                {flashEncendido ? "🔦" : "💡"}
              </span>

              <span>
                {flashEncendido
                  ? "Apagar linterna"
                  : "Encender linterna"}
              </span>
            </button>
          )}

          <button
            type="button"
            className="scanner-btn scanner-btn-cancel"
            onClick={cerrar}
          >
            <span className="scanner-btn-icon">
              ✕
            </span>

            <span>Cancelar</span>
          </button>
        </div>
      </div>
    </div>
  );
}

export default Scanner;