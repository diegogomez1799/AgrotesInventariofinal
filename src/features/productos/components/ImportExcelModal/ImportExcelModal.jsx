import { useState } from "react";

import { leerExcel } from "../../services/excelService";
import { validarExcel } from "../../utils/excelValidator";

import { TOAST_TYPES } from "../../../../constants/toastTypes";

import "./ImportExcelModal.css";

function ImportExcelModal({ abierto, cerrar, importarCatalogo, mostrarToast }) {
  const [archivo, setArchivo] = useState(null);

  if (!abierto) return null;

  function seleccionarArchivo(event) {
    const archivoSeleccionado = event.target.files[0];

    if (!archivoSeleccionado) return;

    setArchivo(archivoSeleccionado);
  }

  async function leerArchivo() {
    if (!archivo) {
      mostrarToast("Seleccione un archivo Excel.", TOAST_TYPES.WARNING);
      return;
    }

    try {
      const productos = await leerExcel(archivo);

      const resultado = validarExcel(productos);

      if (!resultado.valido) {
        console.error(resultado.errores);

        mostrarToast(
          `El archivo tiene ${resultado.errores.length} errores.`,
          TOAST_TYPES.ERROR,
        );

        return;
      }

      const respuesta = await importarCatalogo(productos);

      if (!respuesta.ok) {
        mostrarToast(respuesta.mensaje, TOAST_TYPES.ERROR);

        return;
      }

      mostrarToast(
        `${respuesta.total} productos importados correctamente.`,
        TOAST_TYPES.SUCCESS,
      );

      setArchivo(null);

      cerrar();
    } catch (error) {
      console.error(error);

      mostrarToast("No fue posible importar el archivo.", TOAST_TYPES.ERROR);
    }
  }

  return (
    <div className="excel-overlay">
      <div className="excel-modal">
        <h2>Importar catálogo</h2>

        <p>Seleccione un archivo Excel (.xlsx)</p>

        <input type="file" accept=".xlsx,.xls" onChange={seleccionarArchivo} />

        <p className="archivo-vacio">
          {archivo
            ? `Archivo seleccionado: ${archivo.name}`
            : "No se ha seleccionado ningún archivo."}
        </p>

        <div className="excel-actions">
          <button className="btn-cancelar" onClick={cerrar}>
            Cancelar
          </button>

          <button className="btn-importar" onClick={leerArchivo}>
            Importar
          </button>
        </div>
      </div>
    </div>
  );
}

export default ImportExcelModal;
