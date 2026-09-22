import QRLabel from "../QRLabel/QRLabel";
import { imprimirQR } from "../../services/printService";
import "./QRPrintPreview.css";

function QRPrintPreview({
  abierto,
  cerrar,
  productos,
}) {
  const QR_POR_HOJA = 20;

  if (!abierto) return null;

  const hojas = [];

  for (let i = 0; i < productos.length; i += QR_POR_HOJA) {
    hojas.push(productos.slice(i, i + QR_POR_HOJA));
  }


  return (
    <div className="qr-overlay">
      <div className="qr-modal">
        <h2>Vista previa de impresión</h2>

        <div className="print-pages">
          {hojas.map((hoja, indice) => (
            <div
              className="qr-sheet"
              key={indice}
            >
              {hoja.map((producto) => (
                <QRLabel
                  key={producto.id}
                  producto={producto}
                />
              ))}
            </div>
          ))}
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
  onClick={() => imprimirQR(productos)}
>
  Imprimir
</button>
        </div>
      </div>
    </div>
  );
}

export default QRPrintPreview;