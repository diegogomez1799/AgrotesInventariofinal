import { useState } from "react";
import ExcelJS from "exceljs";
import { saveAs } from "file-saver";
import "./InformesMovimientos.css";

const API = "/api/herbicidas";

function numero(valor) {
  const n = Number(valor);
  return Number.isFinite(n) ? n : 0;
}

function fecha(valor) {
  if (!valor) return "";
  const d = new Date(valor);
  return Number.isNaN(d.getTime()) ? "" : d;
}

function extraerMovimientos(resultado) {
  if (Array.isArray(resultado?.datos)) return resultado.datos;
  if (Array.isArray(resultado?.datos?.movimientos)) {
    return resultado.datos.movimientos;
  }
  if (Array.isArray(resultado?.datos?.datos)) {
    return resultado.datos.datos;
  }
  return [];
}

function nombreUsuario(m) {
  return (
    m?.registradoPor?.nombre ||
    m?.registradoPor?.usuario ||
    m?.nombreOperativo ||
    m?.operativo ||
    ""
  );
}

function construirFila(m) {
  return {
    Fecha: fecha(m.fechaMovimiento || m.fecha || m.createdAt),
    Tipo: m.tipoMovimiento || m.tipo || "",
    Herbicida: m.herbicida?.nombre || m.nombreHerbicida || "",
    Código: m.herbicida?.codigo || m.codigoHerbicida || "",
    Cantidad: numero(m.cantidad),
    Unidad: m.herbicida?.unidadMedida || m.unidadMedida || "CC",
    Finca: m.finca?.nombre || "",
    Lote: m.lote?.nombre || "",
    Hectáreas: numero(m.hectareasRegistradas ?? m.hectareas ?? 0),
    Operativo: nombreUsuario(m),
    Observación: m.observacion || "",
  };
}

function aplicarEstiloEncabezado(fila) {
  fila.height = 28;

  fila.eachCell((celda) => {
    celda.font = {
      bold: true,
      color: { argb: "FFFFFFFF" },
      size: 11,
    };

    celda.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FF245B43" },
    };

    celda.alignment = {
      vertical: "middle",
      horizontal: "center",
      wrapText: true,
    };

    celda.border = {
      bottom: {
        style: "medium",
        color: { argb: "FF173D2D" },
      },
    };
  });
}

function aplicarFormatoTabla(hoja, anchos) {
  hoja.views = [{ state: "frozen", ySplit: 1 }];
  hoja.autoFilter = {
    from: { row: 1, column: 1 },
    to: { row: 1, column: hoja.columnCount },
  };

  hoja.columns.forEach((columna, indice) => {
    columna.width = anchos[indice] || 18;
  });

  aplicarEstiloEncabezado(hoja.getRow(1));

  for (let i = 2; i <= hoja.rowCount; i += 1) {
    const fila = hoja.getRow(i);

    fila.alignment = {
      vertical: "middle",
      wrapText: true,
    };

    if (i % 2 === 0) {
      fila.eachCell((celda) => {
        celda.fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: { argb: "FFF0F5F2" },
        };
      });
    }

    fila.eachCell((celda) => {
      celda.border = {
        bottom: {
          style: "hair",
          color: { argb: "FFD9E2DC" },
        },
      };
    });
  }
}

export default function InformesMovimientos({ filtros, opciones, onCerrar }) {
  const [generando, setGenerando] = useState(false);
  const [error, setError] = useState("");

  async function generarExcel() {
    setGenerando(true);
    setError("");

    try {
      const token = localStorage.getItem("herbicidas_token");

      if (!token) {
        throw new Error("La sesión ha expirado. Inicia sesión nuevamente.");
      }

      const parametrosBase = new URLSearchParams();

      [
        "desde",
        "hasta",
        "herbicidaId",
        "fincaId",
        "loteId",
        "tipoMovimiento",
        "registradoPorId",
      ].forEach((campo) => {
        if (filtros[campo]) {
          parametrosBase.set(campo, filtros[campo]);
        }
      });

      // Consultar todas las páginas de movimientos.
      const movimientos = [];
      let pagina = 1;
      let totalPaginas = 1;

      do {
        const parametros = new URLSearchParams(parametrosBase);
        parametros.set("pagina", String(pagina));
        parametros.set("limite", "100");

        const respuesta = await fetch(
          `${API}/movimientos?${parametros.toString()}`,
          {
            headers: {
              Authorization: `Bearer ${token}`,
              Accept: "application/json",
            },
          },
        );

        const resultado = await respuesta.json().catch(() => ({}));

        if (!respuesta.ok || resultado.ok === false) {
          throw new Error(
            resultado.mensaje || "No fue posible consultar los movimientos.",
          );
        }

        movimientos.push(...extraerMovimientos(resultado));

        totalPaginas = Number(resultado?.datos?.paginacion?.totalPaginas ?? 1);

        pagina += 1;

        if (pagina > 10000) {
          throw new Error("La consulta superó el límite de seguridad.");
        }
      } while (pagina <= totalPaginas);

      if (movimientos.length === 0) {
        throw new Error("No hay movimientos para los filtros seleccionados.");
      }

      const filas = movimientos.map(construirFila);

      // Resumen agrupado por herbicida, código y unidad.
      const agrupados = new Map();

      filas.forEach((m) => {
        const clave = `${m.Herbicida}|||${m.Código}|||${m.Unidad}`;

        if (!agrupados.has(clave)) {
          agrupados.set(clave, {
            Herbicida: m.Herbicida,
            Código: m.Código,
            Unidad: m.Unidad,
            Entradas: 0,
            Salidas: 0,
            Ajustes: 0,
            Movimientos: 0,
          });
        }

        const resumen = agrupados.get(clave);
        resumen.Movimientos += 1;

        if (m.Tipo === "ENTRADA") resumen.Entradas += m.Cantidad;
        if (m.Tipo === "SALIDA") resumen.Salidas += m.Cantidad;
        if (m.Tipo === "AJUSTE") resumen.Ajustes += m.Cantidad;
      });

      const resumenHerbicidas = Array.from(agrupados.values()).map((r) => ({
        ...r,
        Entradas: Number(r.Entradas.toFixed(6)),
        Salidas: Number(r.Salidas.toFixed(6)),
        Ajustes: Number(r.Ajustes.toFixed(6)),
      }));

      const nombreDe = (lista, id) =>
        lista?.find((x) => String(x.id) === String(id))?.nombre || "Todos";

      const nombreTipo = filtros.tipoMovimiento || "Todos los tipos";

      const resumenGeneral = [
        { Indicador: "Fecha de generación", Valor: new Date() },
        { Indicador: "Desde", Valor: filtros.desde || "Sin límite" },
        { Indicador: "Hasta", Valor: filtros.hasta || "Sin límite" },
        {
          Indicador: "Herbicida",
          Valor: nombreDe(opciones.herbicidas, filtros.herbicidaId),
        },
        {
          Indicador: "Finca",
          Valor: nombreDe(opciones.fincas, filtros.fincaId),
        },
        {
          Indicador: "Lote",
          Valor: nombreDe(opciones.lotes, filtros.loteId),
        },
        {
          Indicador: "Tipo de movimiento",
          Valor: nombreTipo,
        },
        {
          Indicador: "Usuario",
          Valor:
            opciones.usuarios?.find(
              (x) => String(x.id) === String(filtros.registradoPorId),
            )?.nombre || (filtros.registradoPorId ? "Seleccionado" : "Todos"),
        },
        { Indicador: "Total de movimientos", Valor: filas.length },
        {
          Indicador: "Total de entradas",
          Valor: filas.filter((m) => m.Tipo === "ENTRADA").length,
        },
        {
          Indicador: "Total de salidas",
          Valor: filas.filter((m) => m.Tipo === "SALIDA").length,
        },
        {
          Indicador: "Total de ajustes",
          Valor: filas.filter((m) => m.Tipo === "AJUSTE").length,
        },
      ];

      // Crear el libro de Excel con estilos reales.
      const libro = new ExcelJS.Workbook();

      libro.creator = "Módulo de Herbicidas";
      libro.created = new Date();
      libro.modified = new Date();

      // Hoja 1: movimientos.
      const hojaMovimientos = libro.addWorksheet("Movimientos");

      hojaMovimientos.columns = [
        { header: "Fecha", key: "Fecha", width: 20 },
        { header: "Tipo", key: "Tipo", width: 14 },
        { header: "Herbicida", key: "Herbicida", width: 26 },
        { header: "Código", key: "Código", width: 18 },
        { header: "Cantidad", key: "Cantidad", width: 14 },
        { header: "Unidad", key: "Unidad", width: 12 },
        { header: "Finca", key: "Finca", width: 20 },
        { header: "Lote", key: "Lote", width: 18 },
        { header: "Hectáreas", key: "Hectáreas", width: 14 },
        { header: "Operativo", key: "Operativo", width: 24 },
        { header: "Observación", key: "Observación", width: 40 },
      ];

      filas.forEach((fila) => {
        hojaMovimientos.addRow(fila);
      });

      aplicarFormatoTabla(
        hojaMovimientos,
        [20, 14, 26, 18, 14, 12, 20, 18, 14, 24, 40],
      );

      hojaMovimientos.getColumn("Fecha").numFmt = "dd/mm/yyyy hh:mm";
      hojaMovimientos.getColumn("Cantidad").numFmt = "#,##0.######";
      hojaMovimientos.getColumn("Hectáreas").numFmt = "#,##0.####";

      // Colorear el tipo de movimiento para identificarlo rápido.
      for (let i = 2; i <= hojaMovimientos.rowCount; i += 1) {
        const celda = hojaMovimientos.getCell(`B${i}`);
        const tipo = String(celda.value || "").toUpperCase();

        let color = "";

        if (tipo === "ENTRADA") color = "FFD9EAD3";
        if (tipo === "SALIDA") color = "FFFCE4D6";
        if (tipo === "AJUSTE") color = "FFFFF2CC";

        if (color) {
          celda.fill = {
            type: "pattern",
            pattern: "solid",
            fgColor: { argb: color },
          };

          celda.font = { bold: true };
        }
      }

      // Hoja 2: resumen por herbicida.
      const hojaResumen = libro.addWorksheet("Resumen por herbicida");

      hojaResumen.columns = [
        { header: "Herbicida", key: "Herbicida", width: 28 },
        { header: "Código", key: "Código", width: 18 },
        { header: "Unidad", key: "Unidad", width: 12 },
        { header: "Entradas", key: "Entradas", width: 16 },
        { header: "Salidas", key: "Salidas", width: 16 },
        { header: "Ajustes", key: "Ajustes", width: 16 },
        { header: "Movimientos", key: "Movimientos", width: 16 },
      ];

      resumenHerbicidas.forEach((fila) => {
        hojaResumen.addRow(fila);
      });

      aplicarFormatoTabla(hojaResumen, [28, 18, 12, 16, 16, 16, 16]);

      ["Entradas", "Salidas", "Ajustes"].forEach((columna) => {
        hojaResumen.getColumn(columna).numFmt = "#,##0.######";
      });

      // Hoja 3: resumen general.
      const hojaGeneral = libro.addWorksheet("Resumen general");

      hojaGeneral.columns = [
        { header: "Indicador", key: "Indicador", width: 30 },
        { header: "Valor", key: "Valor", width: 38 },
      ];

      resumenGeneral.forEach((fila) => {
        hojaGeneral.addRow(fila);
      });

      aplicarFormatoTabla(hojaGeneral, [30, 38]);

      hojaGeneral.getColumn("Valor").eachCell((celda, numeroFila) => {
        if (numeroFila > 1 && celda.value instanceof Date) {
          celda.numFmt = "dd/mm/yyyy hh:mm";
        }
      });

      // Resaltar los indicadores del resumen general.
      for (let i = 2; i <= hojaGeneral.rowCount; i += 1) {
        hojaGeneral.getCell(`A${i}`).font = { bold: true };
      }

      const buffer = await libro.xlsx.writeBuffer();

      const nombreArchivo = `Informe_Herbicidas_${new Date()
        .toISOString()
        .slice(0, 10)}.xlsx`;

      const archivo = new Blob([buffer], {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      });

      saveAs(archivo, nombreArchivo);
    } catch (e) {
      setError(e.message || "No fue posible generar el Excel.");
    } finally {
      setGenerando(false);
    }
  }

  return (
    <div className="im-overlay" role="presentation">
      <section
        className="im-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="im-titulo"
      >
        <div className="im-cabecera">
          <div>
            <span className="im-etiqueta">ANÁLISIS DE DATOS</span>
            <h2 id="im-titulo">Informe de movimientos</h2>
            <p>Exporta los movimientos con los filtros seleccionados.</p>
          </div>

          <button
            type="button"
            className="im-cerrar"
            onClick={onCerrar}
            aria-label="Cerrar"
            disabled={generando}
          >
            ×
          </button>
        </div>

        <div className="im-contenido">
          <div className="im-incluye">
            <strong>El Excel incluirá:</strong>
            <ul>
              <li>Detalle completo de los movimientos consultados.</li>
              <li>Entradas y salidas agrupadas por herbicida y unidad.</li>
              <li>Resumen general y filtros aplicados.</li>
            </ul>
          </div>

          {error && (
            <div className="im-error" role="alert">
              {error}
            </div>
          )}

          <div className="im-acciones">
            <button
              type="button"
              className="im-secundario"
              onClick={onCerrar}
              disabled={generando}
            >
              Cancelar
            </button>

            <button
              type="button"
              className="im-principal"
              onClick={generarExcel}
              disabled={generando}
            >
              {generando ? "Generando Excel..." : "↓ Descargar Excel"}
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
