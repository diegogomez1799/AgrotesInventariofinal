import { useState } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";

import "./AdminHeader.css";

import logoAgrotes from "../../assets/images/logo-agrotes.png";
import { AUTH_CONFIG } from "../../config/authConfig";

import {
  LayoutDashboard,
  Grid2X2,
  FileChartColumn,
  Settings2,
  Package,
  Leaf,
  ChartNoAxesCombined,
  LogOut,
  ChevronDown,
} from "lucide-react";

function AdminHeader() {
  const [menuAbierto, setMenuAbierto] = useState(null);
  const [navegacionMovilAbierta, setNavegacionMovilAbierta] = useState(false);

  const navigate = useNavigate();
  const location = useLocation();

  const usuario = localStorage.getItem("usuarioSesion") || "Administrador";

  const inicialUsuario = usuario.trim().charAt(0).toUpperCase() || "A";

  // Rutas correspondientes al Dashboard.
  const dashboardActivo =
    location.pathname === "/" ||
    location.pathname === "/control-analisis" ||
    location.pathname === "/herbicidas/dashboard" ||
    location.pathname.startsWith("/herbicidas/dashboard/");

  // El dashboard de Herbicidas pertenece a Dashboard, no a Apps.
  const appsActivo =
    location.pathname === "/inicio-pwa" ||
    (location.pathname.startsWith("/herbicidas") &&
      !location.pathname.startsWith("/herbicidas/dashboard"));

  const cerrarMenus = () => {
    setMenuAbierto(null);
    setNavegacionMovilAbierta(false);
  };

  const alternarMenu = (menu) => {
    setMenuAbierto((actual) => (actual === menu ? null : menu));
  };

  const cerrarSesion = () => {
    localStorage.removeItem("sesionActiva");
    localStorage.removeItem("versionSesion");
    localStorage.removeItem("usuarioSesion");
    localStorage.removeItem("rolSesion");

    cerrarMenus();
    navigate("/login", { replace: true });
  };

  const clasesMenu = (nombre, estaActivo = false) =>
    [
      "admin-nav-trigger",
      menuAbierto === nombre ? "admin-trigger-open" : "",
      estaActivo ? "admin-nav-trigger-active" : "",
    ]
      .filter(Boolean)
      .join(" ");

  return (
    <header className="admin-header">
      {/* Franja superior de identidad y sesión */}
      <div className="admin-topbar">
        <Link
          to="/"
          className="admin-brand"
          onClick={cerrarMenus}
          aria-label="AGROTES - Inicio administrativo"
        >
          <span className="admin-brand-mark">
            <img src={logoAgrotes} alt="" />
          </span>

          <span className="admin-brand-copy">
            <span className="admin-brand-name">AGROTES</span>
            <span className="admin-brand-description">
              PLATAFORMA ADMINISTRATIVA
            </span>
          </span>
        </Link>

        <div className="admin-account-area">
          <span className="admin-version">
            <span className="admin-version-dot" />V{AUTH_CONFIG.version}
          </span>

          <div className="admin-account">
            <span className="admin-account-copy">
              <span className="admin-account-name">{usuario}</span>
              <span className="admin-account-role">Administrador</span>
            </span>

            <span className="admin-user-avatar" aria-hidden="true">
              {inicialUsuario}
            </span>
          </div>

          <span className="admin-account-divider" />

          <button
            type="button"
            className="admin-logout-button"
            onClick={cerrarSesion}
            title="Cerrar sesión"
            aria-label="Cerrar sesión"
          >
            <LogOut size={18} strokeWidth={1.8} aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Navegación principal */}
      <div className="admin-navigation">
        <button
          type="button"
          className={`admin-mobile-toggle ${
            navegacionMovilAbierta ? "admin-mobile-toggle-open" : ""
          }`}
          onClick={() => setNavegacionMovilAbierta((actual) => !actual)}
          aria-label={
            navegacionMovilAbierta ? "Cerrar navegación" : "Abrir navegación"
          }
          aria-expanded={navegacionMovilAbierta}
        >
          <span />
          <span />
          <span />
        </button>

        <nav
          className={`admin-nav ${
            navegacionMovilAbierta ? "admin-nav-open" : ""
          }`}
          aria-label="Navegación administrativa"
        >
          {/* Dashboard */}
          <div className="admin-nav-item">
            <button
              type="button"
              className={clasesMenu("dashboard", dashboardActivo)}
              onClick={() => alternarMenu("dashboard")}
              aria-expanded={menuAbierto === "dashboard"}
            >
              <span className="admin-nav-symbol" aria-hidden="true">
                <LayoutDashboard size={18} strokeWidth={1.8} />
              </span>

              <span>Dashboard</span>

              <span className="admin-chevron" aria-hidden="true">
                <ChevronDown size={15} strokeWidth={1.9} />
              </span>
            </button>

            {menuAbierto === "dashboard" && (
              <div className="admin-dropdown">
                <div className="admin-dropdown-heading">
                  <span>VISTAS DE ANÁLISIS</span>
                </div>

                <NavLink
                  to="/"
                  className={({ isActive }) =>
                    `admin-dropdown-link ${
                      isActive ? "admin-dropdown-link-active" : ""
                    }`
                  }
                  onClick={cerrarMenus}
                >
                  <span className="admin-dropdown-symbol" aria-hidden="true">
                    <ChartNoAxesCombined size={19} strokeWidth={1.8} />
                  </span>

                  <span className="admin-dropdown-copy">
                    <strong>General</strong>
                    <small>Control y análisis general</small>
                  </span>

                  <span className="admin-dropdown-arrow" aria-hidden="true">
                    →
                  </span>
                </NavLink>

                {/* Dashboard de Herbicidas */}
                <NavLink
                  to="/herbicidas/dashboard"
                  className={({ isActive }) =>
                    `admin-dropdown-link ${
                      isActive ? "admin-dropdown-link-active" : ""
                    }`
                  }
                  onClick={cerrarMenus}
                >
                  <span className="admin-dropdown-symbol" aria-hidden="true">
                    <Leaf size={19} strokeWidth={1.8} />
                  </span>

                  <span className="admin-dropdown-copy">
                    <strong>Herbicidas</strong>
                    <small>Indicadores y análisis del módulo</small>
                  </span>

                  <span className="admin-dropdown-arrow" aria-hidden="true">
                    →
                  </span>
                </NavLink>
              </div>
            )}
          </div>

          {/* Apps */}
          <div className="admin-nav-item">
            <button
              type="button"
              className={clasesMenu("apps", appsActivo)}
              onClick={() => alternarMenu("apps")}
              aria-expanded={menuAbierto === "apps"}
            >
              <span className="admin-nav-symbol" aria-hidden="true">
                <Grid2X2 size={18} strokeWidth={1.8} />
              </span>

              <span>Apps</span>

              <span className="admin-chevron" aria-hidden="true">
                <ChevronDown size={15} strokeWidth={1.9} />
              </span>
            </button>

            {menuAbierto === "apps" && (
              <div className="admin-dropdown">
                <div className="admin-dropdown-heading">
                  <span>APLICACIONES</span>
                </div>

                <NavLink
                  to="/inicio-pwa"
                  className="admin-dropdown-link"
                  onClick={cerrarMenus}
                >
                  <span className="admin-dropdown-symbol" aria-hidden="true">
                    <Package size={19} strokeWidth={1.8} />
                  </span>

                  <span className="admin-dropdown-copy">
                    <strong>Inventario</strong>
                    <small>Gestión y contabilización</small>
                  </span>

                  <span className="admin-dropdown-arrow" aria-hidden="true">
                    →
                  </span>
                </NavLink>

                <NavLink
                  to="/herbicidas/login"
                  className="admin-dropdown-link"
                  onClick={cerrarMenus}
                >
                  <span className="admin-dropdown-symbol" aria-hidden="true">
                    <Leaf size={19} strokeWidth={1.8} />
                  </span>

                  <span className="admin-dropdown-copy">
                    <strong>Herbicidas</strong>
                    <small>Gestión de herbicidas</small>
                  </span>

                  <span className="admin-dropdown-arrow" aria-hidden="true">
                    →
                  </span>
                </NavLink>
              </div>
            )}
          </div>

          {/* Reportes */}
          <div className="admin-nav-item">
            <div className="admin-nav-link" aria-disabled="true">
              <span className="admin-nav-symbol" aria-hidden="true">
                <FileChartColumn size={18} strokeWidth={1.8} />
              </span>
              <span>Reportes</span>
            </div>
          </div>

          {/* Administración */}
          <div className="admin-nav-item">
            <div className="admin-nav-trigger" aria-disabled="true">
              <span className="admin-nav-symbol" aria-hidden="true">
                <Settings2 size={18} strokeWidth={1.8} />
              </span>
              <span>Administración</span>
            </div>
          </div>
        </nav>
      </div>
    </header>
  );
}

export default AdminHeader;
