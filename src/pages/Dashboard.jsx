import "./Dashboard.css";

import Layout from "../components/Layout/Layout";
import MenuCard from "../components/MenuCard/MenuCard";

function Dashboard() {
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

        <MenuCard
          icon="📊"
          title="Control y Análisis"
          description="Analizar inventarios, movimientos y valores."
          route="/control-analisis"
        />

      </div>
    </Layout>
  );
}

export default Dashboard;