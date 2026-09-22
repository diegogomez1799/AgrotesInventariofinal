// ============================================================
// ImportarErp.jsx
// ============================================================
//
// IMPORTADOR DE ERP
//
// ============================================================

import { useRef, useState } from "react";

import {
  importarErp,
  prepararImportacionErp,
} from "../../services/controlAnalisisService.js";

import "./ImportarErp.css";

// ============================================================
// COMPONENTE
// ============================================================

export default function ImportarErp({ onImportacionCompletada }) {
  const inputArchivoRef = useRef(null);

  const [archivo, setArchivo] = useState(null);

  const [preparacion, setPreparacion] = useState(null);

  const [resultado, setResultado] = useState(null);

  const [error, setError] = useState("");

  const [estado, setEstado] = useState("idle");

  const [requiereReemplazo, setRequiereReemplazo] = useState(false);

  const [reemplazando, setReemplazando] = useState(false);

  // ==========================================================
  // SELECCIONAR ARCHIVO
  // ==========================================================

  function manejarArchivo(event) {
    const nuevoArchivo = event.target.files?.[0] ?? null;

    setArchivo(nuevoArchivo);
    setPreparacion(null);
    setResultado(null);
    setError("");
    setEstado("idle");
    setRequiereReemplazo(false);
  }

  // ==========================================================
  // ABRIR SELECTOR
  // ==========================================================

  function abrirSelectorArchivo() {
    inputArchivoRef.current?.click();
  }

  // ==========================================================
  // PREPARAR
  // ==========================================================

  async function manejarPreparar() {
    if (!archivo) {
      setError("Selecciona un archivo Excel.");

      return;
    }

    try {
      setEstado("preparando");
      setError("");
      setPreparacion(null);
      setResultado(null);
      setRequiereReemplazo(false);

      const respuesta = await prepararImportacionErp({
        archivo,
      });

      setPreparacion(respuesta.datos);

      setEstado("preparado");
    } catch (err) {
      setEstado("error");

      setError(err.message || "No fue posible preparar el archivo ERP.");
    }
  }

  // ==========================================================
  // IMPORTAR
  // ==========================================================

  async function manejarImportar(reemplazar = false) {
    if (!archivo) {
      setError("Selecciona un archivo Excel.");

      return;
    }

    try {
      setEstado("importando");
      setError("");
      setRequiereReemplazo(false);
      setReemplazando(reemplazar);

      const respuesta = await importarErp({
        archivo,
        reemplazar,
      });

      setResultado(respuesta);

      setEstado("completado");

      if (typeof onImportacionCompletada === "function") {
        onImportacionCompletada(respuesta);
      }
    } catch (err) {
      // ------------------------------------------------------
      // PERÍODO EXISTENTE
      // ------------------------------------------------------

      if (err.codigo === "IMPORTACION_ERP_EXISTENTE") {
        setRequiereReemplazo(true);

        setEstado("preparado");

        setError("Ya existe una importación ERP para este período.");

        return;
      }

      setEstado("error");

      setError(err.message || "No fue posible importar el archivo ERP.");
    } finally {
      setReemplazando(false);
    }
  }

  // ==========================================================
  // LIMPIAR
  // ==========================================================

  function limpiar() {
    setArchivo(null);
    setPreparacion(null);
    setResultado(null);
    setError("");
    setEstado("idle");
    setRequiereReemplazo(false);

    if (inputArchivoRef.current) {
      inputArchivoRef.current.value = "";
    }
  }

  // ==========================================================
  // RENDER
  // ==========================================================

  return (
    <article className="importar-erp">
      {/* ====================================================
          HEADER
      ==================================================== */}

      <header className="importar-erp__header">
        <div>
          <span className="importar-erp__eyebrow">ALIMENTACIÓN</span>

          <h2 className="importar-erp__title">Importar ERP</h2>

          <p className="importar-erp__description">
            Agrega movimientos ERP al análisis de inventario.
          </p>
        </div>

        {archivo && (
          <button
            type="button"
            className="importar-erp__clear"
            onClick={limpiar}
            disabled={estado === "preparando" || estado === "importando"}
          >
            Limpiar
          </button>
        )}
      </header>

      {/* ====================================================
          ARCHIVO
      ==================================================== */}

      <div className="importar-erp__field">
        <span className="importar-erp__label">Archivo Excel</span>

        <button
          type="button"
          className="importar-erp__file"
          onClick={abrirSelectorArchivo}
          disabled={estado === "preparando" || estado === "importando"}
        >
          <span className="importar-erp__file-icon">↑</span>

          <span className="importar-erp__file-content">
            <strong>{archivo ? archivo.name : "Seleccionar archivo"}</strong>

            <small>XLSX, XLS o XLSM · Máximo 25 MB</small>
          </span>
        </button>

        <input
          ref={inputArchivoRef}
          type="file"
          accept=".xlsx,.xls,.xlsm"
          onChange={manejarArchivo}
          hidden
        />
      </div>

      {/* ====================================================
          ERROR
      ==================================================== */}

      {error && (
        <div
          className={`importar-erp__message ${
            requiereReemplazo ? "is-warning" : "is-error"
          }`}
        >
          <strong>
            {requiereReemplazo
              ? "Período existente"
              : "No fue posible continuar"}
          </strong>

          <span>{error}</span>
        </div>
      )}

      {/* ====================================================
          PREPARACIÓN
      ==================================================== */}

      {preparacion && (
        <div className="importar-erp__preview">
          <div className="importar-erp__preview-header">
            <div>
              <span>ARCHIVO VALIDADO</span>

              <strong>{preparacion.archivo}</strong>
            </div>

            <span className="importar-erp__status">LISTO</span>
          </div>

          <div className="importar-erp__organization">
            <span>ORGANIZACIÓN</span>

            <strong>{preparacion.organizacion || "—"}</strong>
          </div>

          <div className="importar-erp__period">
            <span>PERÍODO</span>

            <strong>
              {preparacion.periodo?.mes ?? "—"}/
              {preparacion.periodo?.anio ?? "—"}
            </strong>
          </div>

          <div className="importar-erp__stats">
            <div>
              <span>MOVIMIENTOS</span>

              <strong>
                {preparacion.totalFilas ??
                  preparacion.movimientosPreparados ??
                  0}
              </strong>
            </div>

            <div>
              <span>BODEGAS</span>

              <strong>{preparacion.totalBodegas ?? 0}</strong>
            </div>

            <div>
              <span>PRODUCTOS</span>

              <strong>{preparacion.totalProductos ?? 0}</strong>
            </div>
          </div>
        </div>
      )}

      {/* ====================================================
          RESULTADO
      ==================================================== */}

      {resultado && (
        <div className="importar-erp__message is-success">
          <strong>Importación completada</strong>

          <span>{resultado.mensaje}</span>
        </div>
      )}

      {/* ====================================================
          ACCIONES
      ==================================================== */}

      <div className="importar-erp__actions">
        {!preparacion && estado !== "completado" && (
          <button
            type="button"
            className="importar-erp__button importar-erp__button--secondary"
            onClick={manejarPreparar}
            disabled={
              !archivo || estado === "preparando" || estado === "importando"
            }
          >
            {estado === "preparando" ? "Validando..." : "Preparar archivo"}
          </button>
        )}

        {preparacion && estado !== "completado" && (
          <>
            {!requiereReemplazo && (
              <button
                type="button"
                className="importar-erp__button importar-erp__button--primary"
                onClick={() => manejarImportar(false)}
                disabled={estado === "importando"}
              >
                {estado === "importando" && !reemplazando
                  ? "Importando..."
                  : "Importar período"}
              </button>
            )}

            {requiereReemplazo && (
              <button
                type="button"
                className="importar-erp__button importar-erp__button--warning"
                onClick={() => manejarImportar(true)}
                disabled={estado === "importando"}
              >
                {reemplazando ? "Reemplazando..." : "Reemplazar período"}
              </button>
            )}
          </>
        )}

        {estado === "completado" && (
          <button
            type="button"
            className="importar-erp__button importar-erp__button--primary"
            onClick={limpiar}
          >
            Importar otro período
          </button>
        )}
      </div>
    </article>
  );
}
