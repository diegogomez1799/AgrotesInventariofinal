import {
  useEffect,
  useRef,
  useState,
} from "react";

import Layout from "../../../components/Layout/Layout";

import { useToast } from "../../../context/ToastContext";
import { TOAST_TYPES } from "../../../constants/toastTypes";

import useValorizaciones from "../hooks/useValorizaciones";

import { leerExcelValorizacion } from "../utils/leerExcelValorizacion";
import { exportarValorizacionExcel } from "../utils/exportarValorizacionExcel";

import ValorizacionToolbar from "../components/ValorizacionToolbar/ValorizacionToolbar";
import ValorizacionTable from "../components/ValorizacionTable/ValorizacionTable";
import ValorizacionActions from "../components/ValorizacionActions/ValorizacionActions";
import ValorizacionWarehouse from "../components/ValorizacionWarehouse/ValorizacionWarehouse";

import ConfirmDialog from "../../../components/ConfirmDialog/ConfirmDialog";

import { ALMACENES } from "../constants/almacenes";

import "./Valorizaciones.css";


function Valorizaciones() {

  const {
    productos,
    actualizarValorUnitario,
    importarArchivoValorizacion,
  } = useValorizaciones();


  const [busqueda, setBusqueda] = useState("");

const [almacen, setAlmacen] = useState(() => {

  return (
    localStorage.getItem(
      "almacenInventarioExcel",
    )

    ||

    localStorage.getItem(
      "sesionInventarioAlmacen",
    )

    ||

    ""
  );

});
  const [
    confirmarAlmacen,
    setConfirmarAlmacen,
  ] = useState(false);


  const inputArchivo = useRef(null);

  const almacenRef = useRef(null);


  const { mostrarToast } = useToast();

  useEffect(() => {

  const almacenExcel =
    localStorage.getItem(
      "almacenInventarioExcel",
    );

  const almacenSesion =
    localStorage.getItem(
      "sesionInventarioAlmacen",
    );

  const almacenActual =
    almacenExcel ||
    almacenSesion ||
    "";

  setAlmacen(
    almacenActual,
  );

}, []);

  function manejarBusqueda(valor) {
    setBusqueda(valor);
  }


  const productosFiltrados =
    productos.filter((producto) => {

      const texto =
        busqueda.toLowerCase();


      return (

        String(producto.codigo)
          .toLowerCase()
          .includes(texto)

        ||

        String(producto.nombre)
          .toLowerCase()
          .includes(texto)

      );

    });


  const valorTotalInventario =
    productos.reduce(

      (total, producto) => {

        return (

          total +

          Number(
            producto.cantidad ?? 0
          )

          *

          Number(
            producto.valorUnitario ?? 0
          )

        );

      },

      0

    );


  async function importarValorizacion(e) {

    const archivo =
      e.target.files[0];


    if (!archivo) {

      mostrarToast(

        "Seleccione un archivo Excel.",

        TOAST_TYPES.WARNING

      );

      return;

    }


    try {

      const productosExcel =
        await leerExcelValorizacion(
          archivo
        );


      const respuesta =
        await importarArchivoValorizacion(
          productosExcel
        );


      if (!respuesta.ok) {

        mostrarToast(

          respuesta.mensaje,

          TOAST_TYPES.ERROR

        );

        return;

      }


      mostrarToast(

        `${respuesta.total} productos valorizados correctamente.`,

        TOAST_TYPES.SUCCESS

      );


      e.target.value = "";


    } catch (error) {

      mostrarToast(

        "No fue posible importar la valorización.",

        TOAST_TYPES.ERROR

      );

    }

  }


  function manejarExportacion() {

    if (!almacen) {

      setConfirmarAlmacen(true);

      return;

    }


    exportarValorizacionExcel(

      productos,

      almacen

    );

  }


  function seleccionarAlmacen() {

    setConfirmarAlmacen(false);


    setTimeout(() => {

      almacenRef.current?.scrollIntoView({

        behavior: "smooth",

        block: "center",

      });

    }, 100);

  }


  return (

    <Layout>

      <section className="valorizaciones">


        <div className="valorizaciones-header">

          <h2>
            Valorizaciones
          </h2>


          <p>

            Administre los valores unitarios y consulte el valor total del

            inventario.

          </p>

        </div>


        <input

          ref={inputArchivo}

          type="file"

          accept=".xlsx,.xls"

          style={{
            display: "none",
          }}

          onChange={
            importarValorizacion
          }

        />


        <div ref={almacenRef}>

  <ValorizacionWarehouse
  almacen={almacen}
  onCambiarAlmacen={setAlmacen}
  almacenes={ALMACENES}
  bloqueado={true}
/>
</div>


        <ValorizacionActions

          onImportar={() =>

            inputArchivo.current?.click()

          }

          onExportar={
            manejarExportacion
          }

        />


        <div className="valorizaciones-info">

          <p>

            Mostrando{" "}

            <strong>

              {
                productosFiltrados.length
              }

            </strong>{" "}

            de{" "}

            <strong>

              {
                productos.length
              }

            </strong>{" "}

            productos

          </p>


          <p>

            <strong>

              Total inventario:

            </strong>{" "}


            {

              valorTotalInventario.toLocaleString(

                "es-CO",

                {

                  style: "currency",

                  currency: "COP",

                  minimumFractionDigits: 2,

                }

              )

            }

          </p>

        </div>


        <ValorizacionToolbar

          busqueda={
            busqueda
          }

          onBuscar={
            manejarBusqueda
          }

        />


        <ValorizacionTable

          productos={
            productosFiltrados
          }

          actualizarValor={
            actualizarValorUnitario
          }

        />


        <ConfirmDialog

          abierto={
            confirmarAlmacen
          }

          titulo="Almacén no seleccionado"

          mensaje="Debe seleccionar un almacén antes de exportar la valorización. ¿Desea seleccionar uno ahora?"

          textoBoton="Seleccionar almacén"

          cerrar={() =>
            setConfirmarAlmacen(false)
          }

          confirmar={
            seleccionarAlmacen
          }

        />


      </section>

    </Layout>

  );

}


export default Valorizaciones;