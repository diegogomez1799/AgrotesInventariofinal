import {
  useState,
} from "react";

import {
  useNavigate,
} from "react-router-dom";

import {
  AUTH_CONFIG,
} from "../../../config/authConfig";

import "./Login.css";

import logoAgrotes from "../../../assets/images/logo-agrotes.png";
function Login() {

  const navigate =
    useNavigate();


  const [
    usuario,
    setUsuario,
  ] = useState("");


  const [
    contrasena,
    setContrasena,
  ] = useState("");


  const [
    error,
    setError,
  ] = useState("");


  function manejarLogin(
    e,
  ) {

    e.preventDefault();


    if (

      usuario ===
      AUTH_CONFIG.usuario

      &&

      contrasena ===
      AUTH_CONFIG.contrasena

    ) {


      localStorage.setItem(
        "sesionActiva",
        "true",
      );


      localStorage.setItem(
        "versionSesion",
        AUTH_CONFIG.version,
      );


      navigate(
        "/",
      );


      return;

    }


    setError(
      "Usuario o contraseña incorrectos.",
    );

  }


  return (

    <main className="login">

      <div className="login-card">

  <img
    src={logoAgrotes}
    alt="Logo Agrotes S.A.S."
    className="login-logo"
  />



  <form
    onSubmit={
      manejarLogin
    }
  >


          <div className="login-field">


            <label>
              Usuario
            </label>


            <input

              type="text"

              value={
                usuario
              }

              onChange={(e) => {

                setUsuario(
                  e.target.value,
                );

                setError(
                  "",
                );

              }}

              required

            />


          </div>


          <div className="login-field">


            <label>
              Contraseña
            </label>


            <input

              type="password"

              value={
                contrasena
              }

              onChange={(e) => {

                setContrasena(
                  e.target.value,
                );

                setError(
                  "",
                );

              }}

              required

            />


          </div>


          {
            error && (

              <p
                className="login-error"
              >

                {
                  error
                }

              </p>

            )
          }


          <button
            type="submit"
          >

            Iniciar sesión

          </button>


        </form>


      </div>

    </main>

  );

}


export default Login;