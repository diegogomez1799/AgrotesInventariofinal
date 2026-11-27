import Layout from "../../../components/Layout/Layout";

import { useRef, useState } from "react";

import useInventario from "../hooks/useInventario";

import InventarioTable from "../components/InventarioTable/InventarioTable";
import InventarioActions from "../components/InventarioActions/InventarioActions";
import EditCantidadModal from "../components/EditCantidadModal/EditCantidadModal";
import Scanner from "../components/Scanner/Scanner";

import ConfirmDialog from "../../../components/ConfirmDialog/ConfirmDialog";

import { useToast } from "../../../context/ToastContext";

import { exportarInventarioPDF } from "../services/pdfService";

import { exportarInventarioExcel } from "../utils/exportarExcel";

import ValorizacionWarehouse from "../../valorizaciones/components/ValorizacionWarehouse/ValorizacionWarehouse";

import { ALMACENES } from "../../valorizaciones/constants/almacenes";

import {
  obtenerSesionActiva,
  crearSesion,
  eliminarSesion,
  actualizarHoraFinal,
} from "../services/sesionInventarioService";

import HoraInicioModal from "../components/HoraInicioModal/HoraInicioModal";

import FirmasMultiples from "../components/FirmasMultiples/FirmasMultiples";

import "./Inventario.css";

function Inventario() {
  const {
    productos,
    productosInventariados,
    cargarProductos,
    guardarInventario,
    reiniciarInventario,
    buscarProducto,
    importarArchivoInventario,
    cargarInventarioTemporal,
  } = useInventario();

  const { mostrarToast } = useToast();

  const inputInventario = useRef(null);
  const importandoInventario = useRef(false);

  /*
  =========================================
  FIRMAS
  =========================================

  Estas firmas pertenecen EXCLUSIVAMENTE
  a la sesión de inventario actual.
  */

  const [firmasGuardadas, setFirmasGuardadas] = useState(null);
  const [mostrarFirmas, setMostrarFirmas] = useState(false);

  const [busqueda, setBusqueda] = useState("");

  const [modalAbierto, setModalAbierto] = useState(false);

  const [productoSeleccionado, setProductoSeleccionado] = useState(null);

  const [confirmarReinicio, setConfirmarReinicio] = useState(false);
  const [confirmarExportacionPDF, setConfirmarExportacionPDF] = useState(false);

  const [scannerAbierto, setScannerAbierto] = useState(false);

  const [volverAlScanner, setVolverAlScanner] = useState(false);

  const [mostrarSoloInventariados, setMostrarSoloInventariados] =
    useState(false);

  const [horaInicio, setHoraInicio] = useState(null);

  const [almacen, setAlmacen] = useState("");

  const [almacenConfirmado, setAlmacenConfirmado] = useState(false);

  const [modalHoraInicio, setModalHoraInicio] = useState(false);

  const [sesionInventario, setSesionInventario] = useState(null);

  const [almacenPendiente, setAlmacenPendiente] = useState(null);

  const [confirmarCambioAlmacen, setConfirmarCambioAlmacen] = useState(false);

  /*
  =========================================
  BÚSQUEDA
  =========================================
  */

  function manejarBusqueda(valor) {
    setBusqueda(valor);
  }

  /*
  =========================================
  SCANNER
  =========================================
  */

  function abrirScanner() {
    setScannerAbierto(true);
  }

  async function manejarCodigoEscaneado(codigo) {
    const producto = await buscarProducto(codigo);

    if (!producto) {
      mostrarToast("Producto no encontrado.", "error");
      return;
    }

    setScannerAbierto(false);

    setVolverAlScanner(true);

    setProductoSeleccionado(producto);

    setModalAbierto(true);
  }

  /*
  =========================================
  EDITAR CANTIDAD
  =========================================
  */

  function abrirCantidad(producto) {
    setVolverAlScanner(false);

    setProductoSeleccionado(producto);

    setModalAbierto(true);
  }

  /*
  =========================================
  REINICIAR INVENTARIO
  =========================================
  */

  function abrirConfirmacionReinicio() {
    setConfirmarReinicio(true);
  }

  async function confirmarReinicioInventario() {
    await reiniciarInventario();

    await eliminarSesion(almacen);

    localStorage.removeItem("almacenActivo");

    localStorage.removeItem("sesionInventarioId");

    localStorage.removeItem("sesionInventarioAlmacen");

    localStorage.removeItem("almacenInventarioExcel");

    setSesionInventario(null);

    setHoraInicio(null);

    setAlmacenConfirmado(false);

    setAlmacen("");

    /*
    =========================================
    LIMPIAR FIRMAS
    =========================================

    Al reiniciar completamente el inventario
    también desaparecen las firmas de la
    sesión anterior.
    */

    setFirmasGuardadas(null);

    setMostrarFirmas(false);

    setConfirmarReinicio(false);

    mostrarToast("Inventario reiniciado correctamente.", "success");
  }

  /*
  =========================================
  EXPORTAR PDF
  =========================================
  */

  function exportarPDF() {
    if (!almacen) {
      mostrarToast(
        "Debe seleccionar una finca antes de exportar el inventario.",
        "error",
      );

      return;
    }

    if (!firmasGuardadas) {
      mostrarToast(
        "Debe agregar y completar todas las firmas antes de exportar.",
        "warning",
      );

      return;
    }

    if (!sesionInventario) {
      mostrarToast("No hay una sesión de inventario activa.", "error");

      return;
    }

    setConfirmarExportacionPDF(true);
  }

  async function confirmarExportacionInventarioPDF() {
    setConfirmarExportacionPDF(false);

    const ahora = new Date();

    const horaFinal = `${String(ahora.getHours()).padStart(2, "0")}:${String(
      ahora.getMinutes(),
    ).padStart(2, "0")}`;

    await actualizarHoraFinal(almacen, horaFinal);

    await exportarInventarioPDF(
      productos,
      almacen,
      firmasGuardadas,
      sesionInventario.horaInicio,
      horaFinal,
    );

    // Reiniciar cantidades y eliminar la sesión del inventario
    await reiniciarInventario();
    await eliminarSesion(almacen);

    // Limpiar datos de la sesión
    localStorage.removeItem("almacenActivo");
    localStorage.removeItem("sesionInventarioId");
    localStorage.removeItem("sesionInventarioAlmacen");
    localStorage.removeItem("almacenInventarioExcel");

    // Restablecer estados de React
    setSesionInventario(null);
    setHoraInicio(null);
    setAlmacenConfirmado(false);
    setAlmacen("");
    setFirmasGuardadas(null);
    setMostrarFirmas(false);

    mostrarToast(
      "PDF generado correctamente. Inventario reiniciado.",
      "success",
    );
  }
  /*
  =========================================
  EXPORTAR EXCEL
  =========================================
  */

  function manejarExportacionExcel() {
    if (!almacen) {
      mostrarToast(
        "Debe seleccionar una finca antes de exportar el preinventario.",
        "error",
      );

      return;
    }

    exportarInventarioExcel(productos, almacen);

    mostrarToast("Preinventario exportado correctamente.", "success");
  }

  /*
  =========================================
  IMPORTAR EXCEL
  =========================================
  */

  async function manejarImportacionExcel(evento) {
    if (importandoInventario.current) {
      return;
    }

    const archivo = evento.target.files[0];

    if (!archivo) {
      return;
    }

    importandoInventario.current = true;

    try {
      /*
      =========================================
      IDENTIFICAR FINCA DESDE EL NOMBRE DEL EXCEL
      =========================================

      Formato obligatorio:

      Preinventario-GAIRA-2026-08-21.xlsx
      Preinventario-VENECIA-2026-08-21.xlsx
      Preinventario-BUENA VISTA-2026-08-21.xlsx
      */

      const nombreArchivo = archivo.name
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .trim();

      const nombreArchivoMayuscula = nombreArchivo.toUpperCase();

      const patron =
        /^PREINVENTARIO-(.+)-(\d{4}-\d{2}-\d{2})(?: \(\d+\))?\.XLSX$/i;

      const coincidencia = nombreArchivoMayuscula.match(patron);

      if (!coincidencia) {
        mostrarToast(
          `El archivo "${archivo.name}" no tiene un nombre válido. Debe tener el formato Preinventario-FINCA-AAAA-MM-DD.xlsx.`,
          "error",
        );

        return;
      }

      /*
      =========================================
      OBTENER NOMBRE DE LA FINCA
      =========================================
      */

      const nombreAlmacenArchivo = coincidencia[1].trim();

      /*
      =========================================
      BUSCAR LA FINCA EXACTA
      =========================================
      */

      const almacenDetectado = ALMACENES.find((almacenNombre) => {
        const almacenNormalizado = almacenNombre
          .normalize("NFD")
          .replace(/[\u0300-\u036f]/g, "")
          .trim()
          .toUpperCase();

        return almacenNormalizado === nombreAlmacenArchivo;
      });

      /*
      =========================================
      FINCA NO EXISTENTE
      =========================================
      */

      if (!almacenDetectado) {
        mostrarToast(
          `La finca "${nombreAlmacenArchivo}" indicada en el archivo no existe en la lista de fincas.`,
          "error",
        );

        return;
      }

      /*
      =========================================
      IMPORTAR CONTENIDO DEL EXCEL
      =========================================
      */

      const resultado = await importarArchivoInventario(archivo);

      if (!resultado.ok) {
        mostrarToast(resultado.mensaje, "error");

        return;
      }

      /*
      =========================================
      EL EXCEL PASA A SER LA FUENTE DE VERDAD
      PARA LA FINCA
      =========================================
      */

      localStorage.setItem("almacenInventarioExcel", almacenDetectado);

      localStorage.setItem("sesionInventarioAlmacen", almacenDetectado);

      localStorage.setItem("almacenActivo", almacenDetectado);

      /*
      =========================================
      ACTUALIZAR WAREHOUSE VISUAL
      =========================================
      */

      setAlmacen(almacenDetectado);

      setAlmacenPendiente(null);

      /*
      =========================================
      IMPORTANTE:
      EL EXCEL NUEVO NO HEREDA FIRMAS
      =========================================

      Si se importa un Excel correspondiente
      a otra finca, las firmas anteriores
      tampoco deben continuar.
      */

      setFirmasGuardadas(null);

      setMostrarFirmas(false);

      mostrarToast(
        `Inventario de ${almacenDetectado} cargado correctamente.`,
        "success",
      );
    } finally {
      importandoInventario.current = false;

      evento.target.value = "";
    }
  }

  /*
  =========================================
  GUARDAR CANTIDAD
  =========================================
  */

  async function guardarCantidadInventario(
    id,
    cantidadEncontrada,
    obsoletos,
    observacion,
  ) {
    const volver = volverAlScanner;

    await guardarInventario(id, cantidadEncontrada, obsoletos, observacion);

    setModalAbierto(false);

    setProductoSeleccionado(null);

    setVolverAlScanner(false);

    mostrarToast("Información registrada correctamente.", "success");

    if (volver) {
      setTimeout(() => {
        setScannerAbierto(true);
      }, 600);
    }
  }

  async function guardarCantidadRapida(id, cantidad) {
    const producto = productos.find((p) => p.id === id);

    if (!producto) {
      return;
    }

    await guardarInventario(id, cantidad, 0, producto.observacion ?? "");
  }

  /*
  =========================================
  CONTINUAR INVENTARIO
  =========================================
  */

  async function continuarInventario(almacenSeleccionado = almacen) {
    console.log("==================================");

    console.log("continuarInventario()");

    console.log("almacen (state):", almacen);

    console.log("almacenSeleccionado:", almacenSeleccionado);

    const sesion = await obtenerSesionActiva(almacenSeleccionado);

    console.log("sesion encontrada:", sesion);

    if (sesion) {
      setAlmacen(almacenSeleccionado);

      localStorage.setItem("almacenActivo", almacenSeleccionado);

      localStorage.setItem("sesionInventarioId", sesion.id);

      localStorage.setItem("sesionInventarioAlmacen", almacenSeleccionado);

      console.log("Cargando inventario temporal de sesión:", sesion.id);

      await cargarInventarioTemporal(sesion.id);

      setSesionInventario(sesion);

      setHoraInicio(sesion.horaInicio);

      setAlmacenConfirmado(true);

      return;
    }

    console.log("❌ NO EXISTE SESIÓN, ABRIENDO MODAL");

    setModalHoraInicio(true);
  }

  /*
  =========================================
  CAMBIAR ALMACÉN
  =========================================
  */

  function cambiarAlmacen(nuevoAlmacen) {
    if (!almacenConfirmado) {
      setAlmacen(nuevoAlmacen);

      /*
      Todavía no hay Excel asociado.
      Por eso no modificamos
      almacenInventarioExcel aquí.
      */

      return;
    }

    if (nuevoAlmacen === almacen) {
      return;
    }

    setAlmacenPendiente(nuevoAlmacen);

    setConfirmarCambioAlmacen(true);
  }

  /*
  =========================================
  CONFIRMAR CAMBIO DE ALMACÉN
  =========================================
  */

  async function confirmarCambioDeAlmacen() {
    setConfirmarCambioAlmacen(false);

    const nuevoAlmacen = almacenPendiente;

    if (!nuevoAlmacen) {
      return;
    }

    /*
    =========================================
    LIMPIAR CONTEXTO DE LA FINCA ANTERIOR
    =========================================
    */

    localStorage.removeItem("almacenInventarioExcel");

    localStorage.removeItem("almacenActivo");

    localStorage.removeItem("sesionInventarioId");

    localStorage.removeItem("sesionInventarioAlmacen");

    /*
    =========================================
    LIMPIAR SESIÓN EN MEMORIA
    =========================================
    */

    setSesionInventario(null);

    setHoraInicio(null);

    /*
    =========================================
    LIMPIAR FIRMAS DE LA FINCA ANTERIOR
    =========================================

    Esto es fundamental.

    Las firmas de GAIRA jamás deben pasar
    a TAIWAN.
    */

    setFirmasGuardadas(null);

    setMostrarFirmas(false);

    /*
    =========================================
    CAMBIAR FINCA
    =========================================
    */

    setAlmacen(nuevoAlmacen);

    setAlmacenPendiente(null);

    await cargarProductos();

    await continuarInventario(nuevoAlmacen);
  }

  /*
  =========================================
  PRODUCTOS FILTRADOS
  =========================================
  */

  const ultimoProducto =
    productosInventariados.length > 0 ? productosInventariados[0] : null;

  const productosFiltrados = productos
    .filter((producto) => {
      const texto = busqueda.toLowerCase();

      return (
        String(producto.codigo).toLowerCase().includes(texto) ||
        String(producto.nombre).toLowerCase().includes(texto)
      );
    })
    .filter((producto) => {
      if (!mostrarSoloInventariados) {
        return true;
      }

      return producto.ultimoInventariadoAt;
    })
    .sort((a, b) => {
      if (!mostrarSoloInventariados) {
        return 0;
      }

      return (
        new Date(b.ultimoInventariadoAt) - new Date(a.ultimoInventariadoAt)
      );
    });

  /*
  =========================================
  PANTALLA INICIAL
  =========================================
  */

  if (!almacenConfirmado) {
    return (
      <Layout>
        <section className="inventario">
          <div className="inventario-header">
            <h2>Inventario</h2>

            <p>Seleccione la finca para iniciar el inventario.</p>
          </div>

          <ValorizacionWarehouse
            almacen={almacen}
            onCambiarAlmacen={setAlmacen}
            almacenes={ALMACENES}
          />

          <div
            style={{
              display: "flex",
              justifyContent: "center",
              marginTop: "30px",
            }}
          >
            <button
              className="btn-exportar"
              disabled={!almacen}
              onClick={() => continuarInventario()}
            >
              Continuar
            </button>
          </div>
        </section>

        {modalHoraInicio && (
          <HoraInicioModal
            abierto={true}
            cerrar={() => setModalHoraInicio(false)}
            almacen={almacen}
            confirmar={(hora) => confirmarHoraInicio(hora, almacen)}
          />
        )}
      </Layout>
    );
  }

  /*
  =========================================
  CREAR NUEVA SESIÓN
  =========================================
  */

  async function confirmarHoraInicio(horaInicioNuevo, almacenSeleccionado) {
    setAlmacen(almacenSeleccionado);

    const idSesion = await crearSesion(almacenSeleccionado, horaInicioNuevo);

    localStorage.setItem("almacenActivo", almacenSeleccionado);

    localStorage.setItem("sesionInventarioId", idSesion);

    localStorage.setItem("sesionInventarioAlmacen", almacenSeleccionado);

    await cargarInventarioTemporal(idSesion);

    setHoraInicio(horaInicioNuevo);

    setSesionInventario({
      id: idSesion,

      almacen: almacenSeleccionado,

      horaInicio: horaInicioNuevo,

      activa: true,
    });

    setAlmacen(almacenSeleccionado);

    setAlmacenPendiente(null);

    /*
    =========================================
    NUEVA SESIÓN = NUEVAS FIRMAS
    =========================================
    */

    setFirmasGuardadas(null);

    setMostrarFirmas(false);

    setModalHoraInicio(false);

    setAlmacenConfirmado(true);
  }

  return (
    <Layout>
      <section className="inventario">
        {/* =========================
            HEADER
        ========================= */}

        <div className="inventario-header">
          <h2>Inventario</h2>

          <p>
            Registre las cantidades encontradas mediante escaneo QR o búsqueda
            manual.
          </p>
        </div>

        {/* =========================
            ÚLTIMO PRODUCTO
        ========================= */}

        {ultimoProducto && (
          <div className="ultimo-inventariado">
            <div className="ultimo-inventariado-icono">✓</div>

            <div className="ultimo-inventariado-info">
              <span>Último producto inventariado</span>

              <strong>
                {ultimoProducto.codigo}

                {" - "}

                {ultimoProducto.nombre}
              </strong>
            </div>
          </div>
        )}

        {/* =========================
            SELECCIÓN DE FINCA
        ========================= */}

        <ValorizacionWarehouse
          almacen={almacen}
          onCambiarAlmacen={cambiarAlmacen}
          almacenes={ALMACENES}
        />

        {/* =========================
            INPUT IMPORTAR EXCEL
        ========================= */}

        <input
          ref={inputInventario}
          type="file"
          accept=".xlsx,.xls"
          style={{
            display: "none",
          }}
          onChange={manejarImportacionExcel}
        />

        {/* =========================
            ACCIONES
        ========================= */}

        <InventarioActions
          onEscanear={abrirScanner}
          onExportarPDF={exportarPDF}
          onExportarExcel={manejarExportacionExcel}
          onImportarExcel={() => inputInventario.current?.click()}
          onReiniciar={abrirConfirmacionReinicio}
        />

        {/* =========================
            BOTÓN FIRMAS
        ========================= */}

        <button
          className="btn-firmas"
          onClick={() => setMostrarFirmas((actual) => !actual)}
          style={{
            padding: "10px 20px",
            margin: "10px 0",
            background: mostrarFirmas ? "#6c757d" : "#17a2b8",
            color: "white",
            border: "none",
            borderRadius: "4px",
            cursor: "pointer",
            fontSize: "14px",
          }}
        >
          {mostrarFirmas ? "Ocultar Firmas" : "Agregar Firmas Digitales"}

          {firmasGuardadas && " ✅"}
        </button>

        {/* =========================
            FIRMAS
        ========================= */}

        <div
          style={{
            display: mostrarFirmas ? "block" : "none",
          }}
        >
          <FirmasMultiples
            /*
            =====================================
            MUY IMPORTANTE

            Cada sesión tiene su propia instancia
            de FirmasMultiples.

            Si cambia:

            GAIRA -> TAIWAN

            cambia el ID de sesión y React
            desmonta completamente el componente
            anterior y crea uno nuevo.

            Por lo tanto las firmas de GAIRA
            NO pueden quedar en TAIWAN.
            =====================================
            */

            key={sesionInventario?.id ?? almacen}
            sesionId={sesionInventario?.id ?? null}
            onFirmasListas={(firmas) => {
              setFirmasGuardadas(firmas);

              mostrarToast("Firmas completadas correctamente", "success");
            }}
          />
        </div>

        {/* =========================
            FILTRO
        ========================= */}

        <div className="filtro-inventario">
          <button
            className={mostrarSoloInventariados ? "filtro-activo" : ""}
            onClick={() =>
              setMostrarSoloInventariados(!mostrarSoloInventariados)
            }
          >
            {mostrarSoloInventariados
              ? "Ver todos los productos"
              : "Ver inventariados"}
          </button>
        </div>

        {/* =========================
            INFORMACIÓN
        ========================= */}

        <div className="inventario-info">
          <p>
            Mostrando: <strong>{productosFiltrados.length}</strong> productos
          </p>
        </div>

        {/* =========================
            BÚSQUEDA
        ========================= */}

        <div className="toolbar-search">
          <input
            type="text"
            placeholder="Buscar por código o nombre..."
            value={busqueda}
            onChange={(e) => manejarBusqueda(e.target.value)}
          />
        </div>

        {/* =========================
            TABLA
        ========================= */}

        <InventarioTable
          productos={productosFiltrados}
          guardarCantidad={guardarCantidadRapida}
          abrirCantidad={abrirCantidad}
        />

        {/* =========================
            MODAL
        ========================= */}

        <EditCantidadModal
          abierto={modalAbierto}
          cerrar={() => {
            setModalAbierto(false);

            setProductoSeleccionado(null);

            setVolverAlScanner(false);
          }}
          producto={productoSeleccionado}
          guardarInventario={guardarCantidadInventario}
        />

        {/* =========================
            SCANNER
        ========================= */}

        <Scanner
          abierto={scannerAbierto}
          cerrar={() => setScannerAbierto(false)}
          onScan={manejarCodigoEscaneado}
        />

        {/* =========================
            CONFIRMACIÓN REINICIO
        ========================= */}

        <ConfirmDialog
          abierto={confirmarReinicio}
          titulo="Reiniciar inventario"
          mensaje="¿Está seguro de poner todas las cantidades en 0? Esta acción no se puede deshacer."
          textoBoton="Reiniciar"
          cerrar={() => setConfirmarReinicio(false)}
          confirmar={confirmarReinicioInventario}
        />

        {/* =========================
    CONFIRMACIÓN EXPORTAR PDF
========================= */}

        <ConfirmDialog
          abierto={confirmarExportacionPDF}
          titulo="¿Generar PDF y finalizar inventario?"
          mensaje="Al generar el PDF, el inventario actual se cerrará automáticamente y se reiniciarán todas las cantidades, asegúrese de que toda la información esté correcta antes de continuar."
          textoBoton="Generar PDF"
          cerrar={() => setConfirmarExportacionPDF(false)}
          confirmar={confirmarExportacionInventarioPDF}
        />

        {/* =========================
            CONFIRMACIÓN CAMBIO ALMACÉN
        ========================= */}

        <ConfirmDialog
          abierto={confirmarCambioAlmacen}
          titulo="Cambiar de almacen"
          mensaje={`Va a salir del inventario de "${almacen}" y abrir el inventario de "${almacenPendiente}". ¿Desea continuar?`}
          textoBoton="Continuar"
          cerrar={() => {
            setConfirmarCambioAlmacen(false);

            setAlmacenPendiente(null);
          }}
          confirmar={confirmarCambioDeAlmacen}
        />
      </section>

      {/* =========================
          MODAL HORA INICIO
      ========================= */}

      {modalHoraInicio && (
        <HoraInicioModal
          abierto={modalHoraInicio}
          cerrar={() => {
            setModalHoraInicio(false);

            setAlmacenPendiente(null);
          }}
          almacen={almacenPendiente ?? almacen}
          confirmar={(hora) =>
            confirmarHoraInicio(hora, almacenPendiente ?? almacen)
          }
        />
      )}
    </Layout>
  );
}

export default Inventario;
