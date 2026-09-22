import {
  useEffect,
  useState,
} from "react";


import Layout from "../../../components/Layout/Layout";


import {
  useToast,
} from "../../../context/ToastContext";


import ReportesTable from "../components/ReporteTable/ReportesTable";


import {
  obtenerReportes,
  eliminarReporte,
  descargarReporte,
} from "../services/reporteService";


import "./Reportes.css";


function Reportes() {


  const [
    reportes,
    setReportes,
  ] = useState([]);


  const [
    busqueda,
    setBusqueda,
  ] = useState("");


  const [
    tipoFiltro,
    setTipoFiltro,
  ] = useState("");


  const [
    almacenFiltro,
    setAlmacenFiltro,
  ] = useState("");


  const {
    mostrarToast,
  } =
    useToast();


  useEffect(
    () => {

      cargarReportes();

    },
    [],
  );


  async function cargarReportes() {

    try {

      const datos =
        await obtenerReportes();


      setReportes(
        datos,
      );

    } catch (
      error
    ) {

      console.error(
        error,
      );


      mostrarToast(
        "No se pudieron cargar los reportes.",
        "error",
      );
    }
  }


  async function manejarEliminar(
    id,
  ) {

    try {

      await eliminarReporte(
        id,
      );


      setReportes(
        (
          reportesActuales,
        ) =>

          reportesActuales.filter(
            (
              reporte,
            ) =>

              reporte.id !==
              id,
          ),
      );


      mostrarToast(
        "Reporte eliminado correctamente.",
        "success",
      );

    } catch (
      error
    ) {

      console.error(
        error,
      );


      mostrarToast(
        "No se pudo eliminar el reporte.",
        "error",
      );
    }
  }


  const reportesFiltrados =
    reportes.filter(
      (
        reporte,
      ) => {


        const texto =
          busqueda
            .toLowerCase()
            .trim();


        const coincideBusqueda =

          reporte.tipo
            .toLowerCase()
            .includes(
              texto,
            )

          ||

          reporte.almacen
            .toLowerCase()
            .includes(
              texto,
            )

          ||

          reporte.nombreArchivo
            .toLowerCase()
            .includes(
              texto,
            );


        const coincideTipo =

          tipoFiltro ===
          ""

          ||

          reporte.tipo ===
          tipoFiltro;


        const coincideAlmacen =

          almacenFiltro ===
          ""

          ||

          reporte.almacen ===
          almacenFiltro;


        return (

          coincideBusqueda

          &&

          coincideTipo

          &&

          coincideAlmacen

        );

      },
    );


  const tipos = [

    ...new Set(

      reportes.map(
        (
          reporte,
        ) =>

          reporte.tipo,
      ),

    ),

  ];


  const almacenes = [

    ...new Set(

      reportes.map(
        (
          reporte,
        ) =>

          reporte.almacen,
      ),

    ),

  ];


  return (

    <Layout>


      <section className="reportes">


        {/* =========================
            HEADER
        ========================= */}

        <div className="reportes-header">


          <h2>
            Reportes
          </h2>


          <p>
            Consulte y gestione los documentos generados durante los procesos de inventario y valorización.
          </p>


        </div>


        {/* =========================
            TOOLBAR
        ========================= */}

        <div className="reportes-toolbar">


          <div className="reportes-busqueda">


            <input

              type="text"

              placeholder="Buscar reportes..."

              value={
                busqueda
              }

              onChange={(e) =>

                setBusqueda(
                  e.target.value,
                )

              }

            />


          </div>


          <div className="reportes-filtros">


            <select

              value={
                tipoFiltro
              }

              onChange={(e) =>

                setTipoFiltro(
                  e.target.value,
                )

              }

            >

              <option value="">
                Todos los tipos
              </option>


              {tipos.map(
                (
                  tipo,
                ) => (

                  <option

                    key={
                      tipo
                    }

                    value={
                      tipo
                    }

                  >

                    {tipo}

                  </option>

                ),
              )}

            </select>


            <select

              value={
                almacenFiltro
              }

              onChange={(e) =>

                setAlmacenFiltro(
                  e.target.value,
                )

              }

            >

              <option value="">
                Todas las bodegas
              </option>


              {almacenes.map(
                (
                  almacen,
                ) => (

                  <option

                    key={
                      almacen
                    }

                    value={
                      almacen
                    }

                  >

                    {almacen}

                  </option>

                ),
              )}

            </select>


          </div>


        </div>


        {/* =========================
            TABLA
        ========================= */}

        <ReportesTable
  reportes={reportesFiltrados}
  onEliminar={manejarEliminar}
  onDescargar={descargarReporte}
/>


      </section>


    </Layout>

  );
}


export default Reportes;