import "./Dashboard.css";

import Layout from "../components/Layout/Layout";
import MenuCard from "../components/MenuCard/MenuCard";

function Dashboard() {
  return (
    <Layout>
      <div className="dashboard">
        <h2 className="dashboard-title">Bienvenido</h2>

        <p className="dashboard-subtitle">Seleccione una opción</p>

        <MenuCard
          icon="📦"
          title="Administrar catálogo"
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
          icon="📄"
          title="Reportes"
          description="Consultar inventarios realizados."
          route="/reportes"
        />
      </div>
    </Layout>
  );
}

export default Dashboard;
