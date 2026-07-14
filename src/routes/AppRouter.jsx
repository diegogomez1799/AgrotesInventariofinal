import { BrowserRouter, Routes, Route } from "react-router-dom";

import Dashboard from "../pages/Dashboard";
import Productos from "../features/productos/pages/Productos";
import Inventario from "../features/inventario/pages/Inventario";
import GeneradorQR from "../features/qr/pages/GeneradorQR";
import Reportes from "../features/reportes/pages/Reportes";

function AppRouter() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Dashboard />} />
        <Route path="/productos" element={<Productos />} />
        <Route path="/inventario" element={<Inventario />} />
        <Route path="/generador-qr" element={<GeneradorQR />} />
        <Route path="/reportes" element={<Reportes />} />
      </Routes>
    </BrowserRouter>
  );
}

export default AppRouter;
