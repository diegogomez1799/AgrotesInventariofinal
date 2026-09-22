import {
  Navigate,
} from "react-router-dom";

import {
  AUTH_CONFIG,
} from "../../../../config/authConfig";


function ProtectedRoute(
  {
    children,
  },
) {

  const sesionActiva =
    localStorage.getItem(
      "sesionActiva",
    );


  const versionSesion =
    localStorage.getItem(
      "versionSesion",
    );


  const versionActual =
    AUTH_CONFIG.version;


  const sesionValida =

    sesionActiva ===
    "true"

    &&

    versionSesion ===
    versionActual;


  if (
    !sesionValida
  ) {

    localStorage.removeItem(
      "sesionActiva",
    );


    localStorage.removeItem(
      "versionSesion",
    );


    return (

      <Navigate
        to="/login"
        replace
      />

    );

  }


  return children;

}


export default ProtectedRoute;