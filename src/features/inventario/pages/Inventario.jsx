import Layout from "../../../components/Layout/Layout";

import {
  useEffect,
  useRef,
  useState,
} from "react";

import useInventario from "../hooks/useInventario";

import InventarioTable from "../components/InventarioTable/InventarioTable";
import InventarioActions from "../components/InventarioActions/InventarioActions";
import EditCantidadModal from "../components/EditCantidadModal/EditCantidadModal";
import Scanner from "../components/Scanner/Scanner";

import ConfirmDialog from "../../../components/ConfirmDialog/ConfirmDialog";

import { useToast } from "../../../context/ToastContext";

import { exportarInventarioPDF } from "../services/pdfService";

import {
  exportarInventarioExcel,
} from "../utils/exportarExcel";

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


  const {
    mostrarToast,
  } = useToast();


  const inputInventario =
    useRef(null);
    const importandoInventario = useRef(false);
   const [firmasGuardadas, setFirmasGuardadas] = useState(null);
const [mostrarFirmas, setMostrarFirmas] = useState(false);

  const [
    busqueda,
    setBusqueda,
  ] = useState("");


  const [
    modalAbierto,
    setModalAbierto,
  ] = useState(false);


  const [
    productoSeleccionado,
    setProductoSeleccionado,
  ] = useState(null);


  const [
    confirmarReinicio,
    setConfirmarReinicio,
  ] = useState(false);


  const [
    scannerAbierto,
    setScannerAbierto,
  ] = useState(false);


  const [
    volverAlScanner,
    setVolverAlScanner,
  ] = useState(false);


  const [
    mostrarSoloInventariados,
    setMostrarSoloInventariados,
  ] = useState(false);


 const [horaInicio, setHoraInicio] = useState(null);

  const [
  almacen,
  setAlmacen,
] = useState("");

const [
  almacenConfirmado,
  setAlmacenConfirmado,
] = useState(false);
const [
  modalHoraInicio,
  setModalHoraInicio,
] = useState(false);

useEffect(() => {
  console.log(
    "modalHoraInicio:",
    modalHoraInicio,
  );
}, [modalHoraInicio]);
const [
  sesionInventario,
  setSesionInventario,
] = useState(null);

const [
  almacenPendiente,
  setAlmacenPendiente,
] = useState(null);

const [
  confirmarCambioAlmacen,
  setConfirmarCambioAlmacen,
] = useState(false);


  /*
  =========================================
  BÚSQUEDA
  =========================================
  */

  function manejarBusqueda(
    valor,
  ) {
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


  async function manejarCodigoEscaneado(
    codigo,
  ) {

    const producto =
      await buscarProducto(codigo);


    if (!producto) {

      mostrarToast(
        "Producto no encontrado.",
        "error",
      );

      return;
    }


    setScannerAbierto(false);

    setVolverAlScanner(true);

    setProductoSeleccionado(
      producto,
    );

    setModalAbierto(true);
  }


  /*
  =========================================
  EDITAR CANTIDAD
  =========================================
  */

  function abrirCantidad(
    producto,
  ) {

    setVolverAlScanner(false);

    setProductoSeleccionado(
      producto,
    );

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

  await eliminarSesion(
    almacen,
  );

  localStorage.removeItem(
    "almacenActivo",
  );

  localStorage.removeItem(
    "sesionInventarioId",
  );

  localStorage.removeItem(
    "sesionInventarioAlmacen",
  );

  localStorage.removeItem(
    "almacenInventarioExcel",
  );

  setSesionInventario(
    null,
  );

  setAlmacenConfirmado(
    false,
  );

  setAlmacen(
    "",
  );

  setFirmasGuardadas(
    null,
  );

  setMostrarFirmas(
    false,
  );

  setConfirmarReinicio(
    false,
  );

  mostrarToast(
    "Inventario reiniciado correctamente.",
    "success",
  );
}


  /*
  =========================================
  EXPORTAR PDF
  =========================================
  */

  async function exportarPDF() {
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
    mostrarToast(
      "No hay una sesión de inventario activa.",
      "error",
    );

    return;
  }

const ahora = new Date();

const horaFinal =
  `${String(
    ahora.getHours(),
  ).padStart(2, "0")}:${String(
    ahora.getMinutes(),
  ).padStart(2, "0")}`;

await actualizarHoraFinal(
  almacen,
  horaFinal,
);

  await exportarInventarioPDF(
    productos,
    almacen,
    firmasGuardadas,
    sesionInventario.horaInicio,
    horaFinal,
  );

  mostrarToast(
    "Inventario exportado y guardado correctamente.",
    "success",
  );

  setFirmasGuardadas(null);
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


    exportarInventarioExcel(
      productos,
      almacen,
    );


    mostrarToast(
      "Preinventario exportado correctamente.",
      "success",
    );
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

  const archivo =
    evento.target.files[0];

  if (!archivo) {
    return;
  }

  importandoInventario.current = true;

  try {
    /*
     * =========================================
     * IDENTIFICAR FINCA DESDE EL NOMBRE DEL EXCEL
     * =========================================
     *
     * Formato obligatorio:
     *
     * Preinventario-GAIRA-2026-08-21.xlsx
     *
     * Preinventario-VENECIA-2026-08-21.xlsx
     *
     * Preinventario-BUENA VISTA-2026-08-21.xlsx
     */

    const nombreArchivo =
      archivo.name
        .normalize("NFD")
        .replace(
          /[\u0300-\u036f]/g,
          "",
        )
        .trim();

    const nombreArchivoMayuscula =
      nombreArchivo.toUpperCase();

     const patron =
  /^PREINVENTARIO-(.+)-(\d{4}-\d{2}-\d{2})(?: \(\d+\))?\.XLSX$/i;

    const coincidencia =
      nombreArchivoMayuscula.match(
        patron,
      );

    if (!coincidencia) {
      mostrarToast(
        `El archivo "${archivo.name}" no tiene un nombre válido. Debe tener el formato Preinventario-FINCA-AAAA-MM-DD.xlsx.`,
        "error",
      );

      return;
    }

    /*
     * =========================================
     * OBTENER NOMBRE DE LA FINCA
     * =========================================
     */

    const nombreAlmacenArchivo =
      coincidencia[1]
        .trim();

    /*
     * =========================================
     * BUSCAR LA FINCA EXACTA
     * =========================================
     */

    const almacenDetectado =
      ALMACENES.find(
        (almacenNombre) => {
          const almacenNormalizado =
            almacenNombre
              .normalize("NFD")
              .replace(
                /[\u0300-\u036f]/g,
                "",
              )
              .trim()
              .toUpperCase();

          return (
            almacenNormalizado ===
            nombreAlmacenArchivo
          );
        },
      );

    /*
     * =========================================
     * FINCA NO EXISTENTE
     * =========================================
     */

    if (!almacenDetectado) {
      mostrarToast(
        `La finca "${nombreAlmacenArchivo}" indicada en el archivo no existe en la lista de fincas.`,
        "error",
      );

      return;
    }

    /*
     * =========================================
     * IMPORTAR EL CONTENIDO DEL EXCEL
     * =========================================
     */

    const resultado =
      await importarArchivoInventario(
        archivo,
      );

    if (!resultado.ok) {
      mostrarToast(
        resultado.mensaje,
        "error",
      );

      return;
    }

    /*
     * =========================================
     * EL EXCEL PASA A SER LA FUENTE DE VERDAD
     * PARA LA FINCA
     * =========================================
     *
     * Guardamos la finca detectada en tres lugares:
     *
     * 1. almacenInventarioExcel
     *    -> finca que realmente pertenece al Excel
     *
     * 2. sesionInventarioAlmacen
     *    -> finca que debe utilizar Valorizaciones
     *
     * 3. almacenActivo
     *    -> finca activa del módulo Inventario
     */

    localStorage.setItem(
      "almacenInventarioExcel",
      almacenDetectado,
    );

    localStorage.setItem(
      "sesionInventarioAlmacen",
      almacenDetectado,
    );

    localStorage.setItem(
      "almacenActivo",
      almacenDetectado,
    );

    /*
     * =========================================
     * ACTUALIZAR EL WAREHOUSE VISUAL DE INVENTARIO
     * =========================================
     */

    setAlmacen(
      almacenDetectado,
    );

    setAlmacenPendiente(
      null,
    );

    /*
     * =========================================
     * MENSAJE DE CONFIRMACIÓN
     * =========================================
     */

    mostrarToast(
      `Inventario de ${almacenDetectado} cargado correctamente.`,
      "success",
    );

  } finally {
    importandoInventario.current =
      false;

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

  await guardarInventario(
    id,
    cantidadEncontrada,
    obsoletos,
    observacion,
  );

  setModalAbierto(false);

  setProductoSeleccionado(null);

  setVolverAlScanner(false);

  mostrarToast(
    "Información registrada correctamente.",
    "success",
  );

  if (volver) {
    setTimeout(() => {
      setScannerAbierto(true);
    }, 600);
  }
}
 async function guardarCantidadRapida(
  id,
  cantidad,
) {
  const producto = productos.find(
    (p) => p.id === id,
  );

  if (!producto) return;

  await guardarInventario(
    id,
    cantidad,
    0,
    producto.observacion ?? "",
  );
}

 async function continuarInventario(
  almacenSeleccionado = almacen,
) {

  console.log(
    "==================================",
  );

  console.log(
    "continuarInventario()",
  );

  console.log(
    "almacen (state):",
    almacen,
  );

  console.log(
    "almacenSeleccionado:",
    almacenSeleccionado,
  );

  const sesion =
    await obtenerSesionActiva(
      almacenSeleccionado,
    );

  console.log(
    "sesion encontrada:",
    sesion,
  );

  if (sesion) {

    setAlmacen(
      almacenSeleccionado,
    );

    localStorage.setItem(
      "almacenActivo",
      almacenSeleccionado,
    );

    localStorage.setItem(
      "sesionInventarioId",
      sesion.id,
    );

    localStorage.setItem(
      "sesionInventarioAlmacen",
      almacenSeleccionado,
    );

    console.log(
      "Cargando inventario temporal de sesión:",
      sesion.id,
    );

    await cargarInventarioTemporal(
      sesion.id,
    );

    setSesionInventario(
      sesion,
    );

    setHoraInicio(
      sesion.horaInicio,
    );

    setAlmacenConfirmado(
      true,
    );

    return;
  }

  console.log(
    "❌ NO EXISTE SESIÓN, ABRIENDO MODAL",
  );

  setModalHoraInicio(
    true,
  );
}

function cambiarAlmacen(
  nuevoAlmacen,
) {

  if (!almacenConfirmado) {

    setAlmacen(
      nuevoAlmacen,
    );

    /*
     * Todavía no hay Excel asociado.
     * Por eso no modificamos
     * almacenInventarioExcel aquí.
     */

    return;
  }

  if (
    nuevoAlmacen ===
    almacen
  ) {
    return;
  }

  setAlmacenPendiente(
    nuevoAlmacen,
  );

  setConfirmarCambioAlmacen(
    true,
  );
}

async function confirmarCambioDeAlmacen() {

  setConfirmarCambioAlmacen(
    false,
  );

  const nuevoAlmacen =
    almacenPendiente;

  if (!nuevoAlmacen) {
    return;
  }

  /*
   * =========================================
   * LIMPIAR LA FINCA DEL EXCEL ANTERIOR
   * =========================================
   *
   * Esto evita que Valorizaciones pueda
   * recuperar una finca vieja.
   */

  localStorage.removeItem(
    "almacenInventarioExcel",
  );

  localStorage.removeItem(
    "almacenActivo",
  );

  localStorage.removeItem(
    "sesionInventarioId",
  );

  localStorage.removeItem(
    "sesionInventarioAlmacen",
  );

  setSesionInventario(
    null,
  );

  setHoraInicio(
    null,
  );

  setAlmacen(
    nuevoAlmacen,
  );

  await cargarProductos();

  await continuarInventario(
    nuevoAlmacen,
  );
}

const ultimoProducto =
  productosInventariados.length > 0
    ? productosInventariados[0]
    : null;

  const productosFiltrados =
    productos

      .filter(
        (producto) => {

          const texto =
            busqueda.toLowerCase();


          return (

            String(
              producto.codigo,
            )
              .toLowerCase()
              .includes(texto)

            ||

            String(
              producto.nombre,
            )
              .toLowerCase()
              .includes(texto)

          );
        },
      )


      .filter(
        (producto) => {

          if (
            !mostrarSoloInventariados
          ) {

            return true;
          }


          return (
            producto.ultimoInventariadoAt
          );
        },
      )


      .sort(
        (a, b) => {

          if (
            !mostrarSoloInventariados
          ) {

            return 0;
          }


          return (

            new Date(
              b.ultimoInventariadoAt,
            )

            -

            new Date(
              a.ultimoInventariadoAt,
            )

          );
        },
      );

      console.log("RENDER", {
  almacen,
  almacenConfirmado,
  modalHoraInicio,
});

      if (!almacenConfirmado) {
  return (
    
    <Layout>
      <section className="inventario">

        <div className="inventario-header">
          <h2>Inventario</h2>

          <p>
            Seleccione la finca para iniciar el inventario.
          </p>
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
          cerrar={() =>
            setModalHoraInicio(false)
            
          }
          almacen={almacen}
          confirmar={(hora) =>
            confirmarHoraInicio(
              hora,
              almacen,
            )
          }
        />
      )}

    </Layout>
  );
}


async function confirmarHoraInicio(
  horaInicio,
  almacenSeleccionado,
) {

  setAlmacen(
    almacenSeleccionado,
  );

  const idSesion =
    await crearSesion(
      almacenSeleccionado,
      horaInicio,
    );

  localStorage.setItem(
    "almacenActivo",
    almacenSeleccionado,
  );

  localStorage.setItem(
    "sesionInventarioId",
    idSesion,
  );

  localStorage.setItem(
    "sesionInventarioAlmacen",
    almacenSeleccionado,
  );

  await cargarInventarioTemporal(
    idSesion,
  );

  setHoraInicio(
    horaInicio,
  );

  setSesionInventario({
    id:
      idSesion,

    almacen:
      almacenSeleccionado,

    horaInicio,

    activa:
      true,
  });

  setAlmacen(
    almacenSeleccionado,
  );

  setAlmacenPendiente(
    null,
  );

  setModalHoraInicio(
    false,
  );

  setAlmacenConfirmado(
    true,
  );
}
  return (

    <Layout>

      <section className="inventario">


        {/* =========================
            HEADER
        ========================= */}

        <div className="inventario-header">

          <h2>
            Inventario
          </h2>


          <p>
            Registre las cantidades encontradas
            mediante escaneo QR o búsqueda manual.
          </p>

        </div>


        {/* =========================
            ÚLTIMO PRODUCTO
        ========================= */}

        {ultimoProducto && (

          <div className="ultimo-inventariado">


            <div className="ultimo-inventariado-icono">
              ✓
            </div>


            <div className="ultimo-inventariado-info">


              <span>
                Último producto inventariado
              </span>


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

          ref={
            inputInventario
          }

          type="file"

          accept=".xlsx,.xls"

          style={{
            display: "none",
          }}

          onChange={
            manejarImportacionExcel
          }

        />


        {/* =========================
            ACCIONES
        ========================= */}

        <InventarioActions

          onEscanear={
            abrirScanner
          }


          onExportarPDF={
            exportarPDF
          }


          onExportarExcel={
            manejarExportacionExcel
          }


          onImportarExcel={() =>

            inputInventario
              .current
              ?.click()

          }


          onReiniciar={
            abrirConfirmacionReinicio
          }

        />
        <button
  className="btn-firmas"
  onClick={() =>
    setMostrarFirmas((actual) => !actual)
  }
  style={{
    padding: "10px 20px",
    margin: "10px 0",
    background: mostrarFirmas
      ? "#6c757d"
      : "#17a2b8",
    color: "white",
    border: "none",
    borderRadius: "4px",
    cursor: "pointer",
    fontSize: "14px",
  }}
>
  {mostrarFirmas
    ? "Ocultar Firmas"
    : "Agregar Firmas Digitales"}

  {firmasGuardadas && " ✅"}
</button>

<div
  style={{
    display: mostrarFirmas
      ? "block"
      : "none",
  }}
>
  <FirmasMultiples
    onFirmasListas={(firmas) => {
      setFirmasGuardadas(firmas);

      mostrarToast(
        "Firmas completadas correctamente",
        "success",
      );
    }}
  />
</div>
        {/* =========================
            FILTRO
        ========================= */}

        <div className="filtro-inventario">


          <button

            className={

              mostrarSoloInventariados

                ? "filtro-activo"

                : ""

            }


            onClick={() =>

              setMostrarSoloInventariados(

                !mostrarSoloInventariados,

              )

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

            Mostrando:


            {" "}


            <strong>

              {
                productosFiltrados.length
              }

            </strong>


            {" "}

            productos


          </p>


        </div>


        {/* =========================
            BÚSQUEDA
        ========================= */}

        <div className="toolbar-search">


          <input

            type="text"

            placeholder="Buscar por código o nombre..."

            value={
              busqueda
            }

            onChange={(e) =>

              manejarBusqueda(
                e.target.value,
              )

            }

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

          abierto={
            scannerAbierto
          }


          cerrar={() =>

            setScannerAbierto(false)

          }


          onScan={
            manejarCodigoEscaneado
          }

        />


        {/* =========================
            CONFIRMACIÓN
        ========================= */}

        <ConfirmDialog

          abierto={
            confirmarReinicio
          }


          titulo="Reiniciar inventario"


          mensaje="¿Está seguro de poner todas las cantidades en 0? Esta acción no se puede deshacer."


          textoBoton="Reiniciar"


          cerrar={() =>

            setConfirmarReinicio(false)

          }


          confirmar={
            confirmarReinicioInventario
          }

        />

        <ConfirmDialog

  abierto={
    confirmarCambioAlmacen
  }

  titulo="Cambiar de almacen"

  mensaje={`Va a salir del inventario de "${almacen}" y abrir el inventario de "${almacenPendiente}". ¿Desea continuar?`}

  textoBoton="Continuar"

  cerrar={() => {

  setConfirmarCambioAlmacen(false);

  setAlmacenPendiente(null);

  }}

  confirmar={
    confirmarCambioDeAlmacen
  }

/>


      </section>

      {modalHoraInicio && (
        <HoraInicioModal
  abierto={modalHoraInicio}
  cerrar={() => {
    setModalHoraInicio(false);
    setAlmacenPendiente(null);
  }}
  almacen={almacenPendiente ?? almacen}
  confirmar={(hora) =>
    confirmarHoraInicio(
      hora,
      almacenPendiente ?? almacen,
    )
  }
/>
      )}

      

    </Layout>

  );
}


export default Inventario;