import {
  ScanLine,
  FileText,
  FileSpreadsheet,
  Upload,
  RotateCcw,
} from "lucide-react";

import "./InventarioActions.css";

function InventarioActions({
  onEscanear,
  onExportarPDF,
  onExportarExcel,
  onImportarExcel,
  onReiniciar,
}) {
  return (
    <div className="inventario-actions">

      <button
        className="inventario-action btn-escanear"
        onClick={onEscanear}
        title="Escanear código QR"
        aria-label="Escanear código QR"
      >
        <ScanLine size={20} />
        <span>Escanear</span>
      </button>

      <button
        className="inventario-action btn-exportar-pdf"
        onClick={onExportarPDF}
        title="Exportar inventario en PDF"
        aria-label="Exportar inventario en PDF"
      >
        <FileText size={20} />
        <span>PDF</span>
      </button>

      <button
        className="inventario-action btn-exportar-excel"
        onClick={onExportarExcel}
        title="Exportar inventario en Excel"
        aria-label="Exportar inventario en Excel"
      >
        <FileSpreadsheet size={20} />
        <span>Excel</span>
      </button>

      <button
        className="inventario-action btn-importar-excel"
        onClick={onImportarExcel}
        title="Importar inventario"
        aria-label="Importar inventario"
      >
        <Upload size={20} />
        <span>Importar</span>
      </button>

      <button
        className="inventario-action btn-reiniciar"
        onClick={onReiniciar}
        title="Reiniciar inventario"
        aria-label="Reiniciar inventario"
      >
        <RotateCcw size={20} />
        <span>Reiniciar</span>
      </button>

    </div>
  );
}

export default InventarioActions;