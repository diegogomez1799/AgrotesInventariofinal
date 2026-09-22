// ============================================================
// ImportarValorizado.jsx
// ============================================================
//
// IMPORTADOR DE VALORIZADO
//
// ============================================================

import { useMemo, useRef, useState } from "react";

import {
  importarValorizado,
  prepararImportacionValorizado,
} from "../../services/controlAnalisisService.js";

import "./ImportarValorizado.css";

// ============================================================
// MESES
// ============================================================

const MESES = [
  { valor: 1, nombre: "Enero" },
  { valor: 2, nombre: "Febrero" },
  { valor: 3, nombre: "Marzo" },
  { valor: 4, nombre: "Abril" },
  { valor: 5, nombre: "Mayo" },
  { valor: 6, nombre: "Junio" },
  { valor: 7, nombre: "Julio" },
  { valor: 8, nombre: "Agosto" },
  { valor: 9, nombre: "Septiembre" },
  { valor: 10, nombre: "Octubre" },
  { valor: 11, nombre: "Noviembre" },
  { valor: 12, nombre: "Diciembre" },
];

// ============================================================
// COMPONENTE
// ============================================================

export default function ImportarValorizado({ onImportacionCompletada }) {
  const inputArchivoRef = useRef(null);

  const anioActual = new Date().getFullYear();

  const [archivo, setArchivo] = useState(null);

  const [anio, setAnio] = useState(String(anioActual));

  const [mes, setMes] = useState("");

  const [estado, setEstado] = useState("idle");

  const [preparacion, setPreparacion] = useState(null);

  const [resultado, setResultado] = useState(null);

  const [error, setError] = useState("");

  const [requiereReemplazo, setRequiereReemplazo] = useState(false);

  const [reemplazando, setReemplazando] = useState(false);

  // ==========================================================
  // AÑOS
  // ==========================================================

  const anios = useMemo(() => {
    return Array.from({ length: 7 }, (_, indice) => anioActual - 3 + indice);
  }, [anioActual]);

  // ==========================================================
  // SELECCIONAR ARCHIVO
  // ==========================================================

  function manejarArchivo(event) {
    const nuevoArchivo = event.target.files?.[0] ?? null;

    setArchivo(nuevoArchivo);
    setPreparacion(null);
    setResultado(null);
    setError("");
    setRequiereReemplazo(false);
    setEstado("idle");
  }

  // ==========================================================
  // ABRIR SELECTOR
  // ==========================================================

  function abrirSelectorArchivo() {
    inputArchivoRef.current?.click();
  }

  // ==========================================================
  // VALIDAR FORMULARIO
  // ==========================================================

  function validarFormulario() {
    if (!archivo) {
      return "Selecciona un archivo Excel.";
    }

    if (!anio) {
      return "Selecciona el año.";
    }

    if (!mes) {
      return "Selecciona el mes.";
    }

    return "";
  }

  // ==========================================================
  // PREPARAR
  // ==========================================================

  async function manejarPreparar() {
    const mensajeError = validarFormulario();

    if (mensajeError) {
      setError(mensajeError);
      return;
    }

    try {
      setEstado("preparando");
      setError("");
      setPreparacion(null);
      setResultado(null);
      setRequiereReemplazo(false);

      const respuesta = await prepararImportacionValorizado({
        archivo,
        anio,
        mes,
      });

      setPreparacion(respuesta.datos);

      setEstado("preparado");
    } catch (err) {
      setEstado("error");
      setError(err.message || "No fue posible preparar el archivo.");
    }
  }

  // ==========================================================
  // IMPORTAR
  // ==========================================================

  async function manejarImportar(reemplazar = false) {
    const mensajeError = validarFormulario();

    if (mensajeError) {
      setError(mensajeError);
      return;
    }

    try {
      setEstado("importando");
      setError("");
      setRequiereReemplazo(false);
      setReemplazando(reemplazar);

      const respuesta = await importarValorizado({
        archivo,
        anio,
        mes,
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

      if (err.codigo === "IMPORTACION_VALORIZADO_EXISTENTE") {
        setRequiereReemplazo(true);
        setEstado("preparado");
        setError("Ya existe un Valorizado para este período.");

        return;
      }

      setEstado("error");
      setError(err.message || "No fue posible importar el archivo.");
    } finally {
      setReemplazando(false);
    }
  }

  // ==========================================================
  // LIMPIAR
  // ==========================================================

  function limpiar() {
    setArchivo(null);
    setMes("");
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
    <article className="importar-valorizado">
      {/* ====================================================
          HEADER
      ==================================================== */}

      <header className="importar-valorizado__header">
        <div>
          <span className="importar-valorizado__eyebrow">ALIMENTACIÓN</span>

          <h2 className="importar-valorizado__title">Importar Valorizado</h2>

          <p className="importar-valorizado__description">
            Agrega un nuevo período al análisis de inventario.
          </p>
        </div>

        {archivo && (
          <button
            type="button"
            className="importar-valorizado__clear"
            onClick={limpiar}
            disabled={estado === "preparando" || estado === "importando"}
          >
            Limpiar
          </button>
        )}
      </header>

      {/* ====================================================
          FORMULARIO
      ==================================================== */}

      <div className="importar-valorizado__form">
        {/* ==================================================
            ARCHIVO
        ================================================== */}

        <div className="importar-valorizado__field importar-valorizado__field--file">
          <span className="importar-valorizado__label">Archivo Excel</span>

          <button
            type="button"
            className="importar-valorizado__file"
            onClick={abrirSelectorArchivo}
            disabled={estado === "preparando" || estado === "importando"}
          >
            <span className="importar-valorizado__file-icon">↑</span>

            <span className="importar-valorizado__file-content">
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

        {/* ==================================================
            AÑO
        ================================================== */}

        <div className="importar-valorizado__field">
          <label
            htmlFor="importar-valorizado-anio"
            className="importar-valorizado__label"
          >
            Año
          </label>

          <select
            id="importar-valorizado-anio"
            value={anio}
            onChange={(event) => setAnio(event.target.value)}
            disabled={estado === "preparando" || estado === "importando"}
          >
            <option value="">Selecciona...</option>

            {anios.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </div>

        {/* ==================================================
            MES
        ================================================== */}

        <div className="importar-valorizado__field">
          <label
            htmlFor="importar-valorizado-mes"
            className="importar-valorizado__label"
          >
            Mes
          </label>

          <select
            id="importar-valorizado-mes"
            value={mes}
            onChange={(event) => setMes(event.target.value)}
            disabled={estado === "preparando" || estado === "importando"}
          >
            <option value="">Selecciona...</option>

            {MESES.map((item) => (
              <option key={item.valor} value={item.valor}>
                {item.nombre}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* ====================================================
          ERROR
      ==================================================== */}

      {error && (
        <div
          className={`importar-valorizado__message ${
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
        <div className="importar-valorizado__preview">
          <div className="importar-valorizado__preview-header">
            <div>
              <span>ARCHIVO VALIDADO</span>

              <strong>{preparacion.archivo}</strong>
            </div>

            <span className="importar-valorizado__status">LISTO</span>
          </div>

          <div className="importar-valorizado__stats">
            <div>
              <span>FILAS</span>
              <strong>{preparacion.totalFilas}</strong>
            </div>

            <div>
              <span>BODEGAS</span>
              <strong>{preparacion.totalBodegas}</strong>
            </div>

            <div>
              <span>PRODUCTOS</span>
              <strong>{preparacion.totalProductos}</strong>
            </div>
          </div>
        </div>
      )}

      {/* ====================================================
          RESULTADO
      ==================================================== */}

      {resultado && (
        <div className="importar-valorizado__message is-success">
          <strong>Importación completada</strong>

          <span>{resultado.mensaje}</span>
        </div>
      )}

      {/* ====================================================
          ACCIONES
      ==================================================== */}

      <div className="importar-valorizado__actions">
        {!preparacion && estado !== "completado" && (
          <button
            type="button"
            className="importar-valorizado__button importar-valorizado__button--secondary"
            onClick={manejarPreparar}
            disabled={estado === "preparando" || estado === "importando"}
          >
            {estado === "preparando" ? "Validando..." : "Preparar archivo"}
          </button>
        )}

        {preparacion && estado !== "completado" && (
          <>
            {!requiereReemplazo && (
              <button
                type="button"
                className="importar-valorizado__button importar-valorizado__button--primary"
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
                className="importar-valorizado__button importar-valorizado__button--warning"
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
            className="importar-valorizado__button importar-valorizado__button--primary"
            onClick={limpiar}
          >
            Importar otro período
          </button>
        )}
      </div>
    </article>
  );
}
