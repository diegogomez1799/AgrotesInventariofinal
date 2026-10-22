import "./Dashboard.css";

import Layout from "../components/Layout/Layout";
import MenuCard from "../components/MenuCard/MenuCard";

function Dashboard() {
  const rolSesion = localStorage.getItem("rolSesion");

  const puedeVerControlAnalisis = rolSesion === "ADMINISTRADOR";

  return (
    <Layout>
      <div className="dashboard">
        <MenuCard
          icon="📦"
          title="Administrar Insumos"
          description="Crear, editar e importar productos."
          route="/productos"
        />

        <MenuCard
          icon="📋"
          title="Realizar inventario"
          description="Escanee QR o edite cantidades."
          route="/inventario"
        />

        <MenuCard
          icon="🔳"
          title="Generar QR"
          description="Crear etiquetas QR."
          route="/generador-qr"
        />

        <MenuCard
          icon="💲"
          title="Valorizaciones"
          description="Actualizar precios del inventario."
          route="/valorizaciones"
        />

        <MenuCard
          icon="📄"
          title="Reportes"
          description="Consultar inventarios realizados."
          route="/reportes"
        />

        {puedeVerControlAnalisis && (
          <MenuCard
            icon="📊"
            title="Control y Análisis"
            description="Analizar inventarios, movimientos y valores."
            route="/control-analisis"
          />
        )}

        <MenuCard
          icon="🧪"
          title="Herbicidas"
          description="Gestionar movimientos y existencias de herbicidas."
          route="/herbicidas"
        />
      </div>
    </Layout>
  );
}

export default Dashboard;
