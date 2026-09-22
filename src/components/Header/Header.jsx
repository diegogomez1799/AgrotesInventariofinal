import "./Header.css";

import logoAgrotes from "../../assets/images/logo-agrotes.png";

function Header() {
  return (
    <header className="header">

      <div className="header-content">

        <div className="header-brand">

          <img
            src={logoAgrotes}
            alt="Logo Agrotes S.A.S."
            className="header-logo"
          />

        </div>

        <h1 className="header-title">
          INVENTARIO
        </h1>

      </div>

    </header>
  );
}

export default Header;