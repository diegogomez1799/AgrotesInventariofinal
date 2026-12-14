import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";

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

// NUEVO: DASHBOARD ADMINISTRATIVO DE HERBICIDAS
import HerbicidasDashboard from "../features/HerbicidasDashboard/pages/HerbicidasDashboard";

// ============================================================
// INICIO SEGÚN EL ROL
// ============================================================

function InicioPorRol() {
  const rolSesion = localStorage.getItem("rolSesion");

  if (rolSesion === "ADMINISTRADOR") {
    return (
      <AdminLayout>
        <ControlAnalisis />
      </AdminLayout>
    );
  }

  return <Dashboard />;
}

// ============================================================
// CONTROL Y ANÁLISIS SEGÚN EL ROL
// ============================================================

function ControlAnalisisPorRol() {
  const rolSesion = localStorage.getItem("rolSesion");

  if (rolSesion === "ADMINISTRADOR") {
    return (
      <AdminLayout>
        <ControlAnalisis />
      </AdminLayout>
    );
  }

  return <ControlAnalisis />;
}

// ============================================================
// DASHBOARD DE HERBICIDAS
// ACCESO EXCLUSIVO PARA ADMINISTRADOR DE AGROTES
// ============================================================

function HerbicidasDashboardPorRol() {
  const rolSesion = localStorage.getItem("rolSesion");

  if (rolSesion !== "ADMINISTRADOR") {
    return <Navigate to="/" replace />;
  }

  return (
    <AdminLayout>
      <HerbicidasDashboard />
    </AdminLayout>
  );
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

        {/* INICIO DE LA PWA */}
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

        {/* NUEVO: DASHBOARD ADMINISTRATIVO DE HERBICIDAS */}
        <Route
          path="/herbicidas/dashboard"
          element={
            <ProtectedRoute>
              <HerbicidasDashboardPorRol />
            </ProtectedRoute>
          }
        />

        {/* AUTENTICACIÓN INDEPENDIENTE DE HERBICIDAS */}
        <Route path="/herbicidas/login" element={<LoginHerbicidas />} />

        {/* MÓDULO OPERATIVO DE HERBICIDAS */}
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
