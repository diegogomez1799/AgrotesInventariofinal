import {
  BrowserRouter,
  Routes,
  Route,
} from "react-router-dom";

import Dashboard from "../pages/Dashboard";

import Productos from "../features/productos/pages/Productos";

import Inventario from "../features/inventario/pages/Inventario";

import GeneradorQR from "../features/qr/pages/GeneradorQR";

import Reportes from "../features/reportes/pages/Reportes";

import Valorizaciones from "../features/valorizaciones/pages/Valorizaciones";

import ControlAnalisis from "../features/controlAnalisis/pages/ControlAnalisis";

import Login from "../features/auth/pages/Login";

import ProtectedRoute from "../features/auth/components/ProtectedRoute/ProtectedRoute";


function AppRouter() {

  return (

    <BrowserRouter>

      <Routes>


        <Route
          path="/login"
          element={
            <Login />
          }
        />


        <Route

          path="/"

          element={

            <ProtectedRoute>

              <Dashboard />

            </ProtectedRoute>

          }

        />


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


        <Route

          path="/control-analisis"

          element={

            <ProtectedRoute>

              <ControlAnalisis />

            </ProtectedRoute>

          }

        />


      </Routes>

    </BrowserRouter>

  );

}


export default AppRouter;