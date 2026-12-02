import { BrowserRouter, Routes, Route } from "react-router-dom";

import Dashboard from "../pages/Dashboard";
import AdminLayout from "../components/Admin/AdminLayout";

import Productos from "../features/productos/pages/Productos";
import Inventario from "../features/inventario/pages/Inventario";
import GeneradorQR from "../features/qr/pages/GeneradorQR";
import Reportes from "../features/reportes/pages/Reportes";
import Valorizaciones from "../features/valorizaciones/pages/Valorizaciones";
import ControlAnalisis from "../features/controlAnalisis/pages/ControlAnalisis";

import Login from "../features/auth/pages/Login";
import ProtectedRoute from "../features/auth/components/ProtectedRoute/ProtectedRoute";

import Herbicidas from "../features/herbicidas/pages/Herbicidas";
import LoginHerbicidas from "../features/herbicidas/pages/LoginHerbicidas";
import ProtectedRouteHerbicidas from "../features/herbicidas/components/ProtectedRouteHerbicidas";

// ============================================================
// INICIO SEGÚN EL ROL
// ============================================================

function InicioPorRol() {
  const rolSesion = localStorage.getItem("rolSesion");

  // ADMINISTRADOR: CONTROL Y ANÁLISIS EN LA NUEVA INTERFAZ
  if (rolSesion === "ADMINISTRADOR") {
    return (
      <AdminLayout>
        <ControlAnalisis />
      </AdminLayout>
    );
  }

  // ALMACENISTA: INTERFAZ ORIGINAL
  return <Dashboard />;
}

// ============================================================
// CONTROL Y ANÁLISIS SEGÚN EL ROL
// ============================================================

function ControlAnalisisPorRol() {
  const rolSesion = localStorage.getItem("rolSesion");

  // ADMINISTRADOR: NUEVA INTERFAZ
  if (rolSesion === "ADMINISTRADOR") {
    return (
      <AdminLayout>
        <ControlAnalisis />
      </AdminLayout>
    );
  }

  // ALMACENISTA: INTERFAZ ORIGINAL
  return <ControlAnalisis />;
}

// ============================================================
// ENRUTADOR PRINCIPAL
// ============================================================

function AppRouter() {
  return (
    <BrowserRouter>
      <Routes>
        {/* AUTENTICACIÓN PRINCIPAL */}
        <Route path="/login" element={<Login />} />

        {/* INICIO SEGÚN EL ROL */}
        <Route
          path="/"
          element={
            <ProtectedRoute>
              <InicioPorRol />
            </ProtectedRoute>
          }
        />

        {/* INICIO DE LA PWA PARA ACCESO DESDE EL PANEL ADMINISTRATIVO */}
        <Route
          path="/inicio-pwa"
          element={
            <ProtectedRoute>
              <Dashboard />
            </ProtectedRoute>
          }
        />

        {/* MÓDULOS DEL SISTEMA PRINCIPAL */}
        <Route
          path="/productos"
          element={
            <ProtectedRoute>
              <Productos />
            </ProtectedRoute>
          }
        />

        <Route
          path="/inventario"
          element={
            <ProtectedRoute>
              <Inventario />
            </ProtectedRoute>
          }
        />

        <Route
          path="/generador-qr"
          element={
            <ProtectedRoute>
              <GeneradorQR />
            </ProtectedRoute>
          }
        />

        <Route
          path="/reportes"
          element={
            <ProtectedRoute>
              <Reportes />
            </ProtectedRoute>
          }
        />

        <Route
          path="/valorizaciones"
          element={
            <ProtectedRoute>
              <Valorizaciones />
            </ProtectedRoute>
          }
        />

        {/* CONTROL Y ANÁLISIS */}
        <Route
          path="/control-analisis"
          element={
            <ProtectedRoute>
              <ControlAnalisisPorRol />
            </ProtectedRoute>
          }
        />

        {/* AUTENTICACIÓN INDEPENDIENTE DE HERBICIDAS */}
        <Route path="/herbicidas/login" element={<LoginHerbicidas />} />

        {/* MÓDULO HERBICIDAS */}
        <Route
          path="/herbicidas"
          element={
            <ProtectedRouteHerbicidas>
              <Herbicidas />
            </ProtectedRouteHerbicidas>
          }
        />
      </Routes>
    </BrowserRouter>
  );
}

export default AppRouter;
