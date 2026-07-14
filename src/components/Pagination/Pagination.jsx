import "./Pagination.css";

function Pagination({ paginaActual, totalPaginas, setPaginaActual }) {
  if (totalPaginas <= 1) return null;

  const paginas = [];

  for (let i = 1; i <= totalPaginas; i++) {
    paginas.push(i);
  }

  return (
    <div className="pagination">
      <button
        onClick={() => setPaginaActual(paginaActual - 1)}
        disabled={paginaActual === 1}
      >
        Anterior
      </button>

      {paginas.map((pagina) => (
        <button
          key={pagina}
          className={pagina === paginaActual ? "active" : ""}
          onClick={() => setPaginaActual(pagina)}
        >
          {pagina}
        </button>
      ))}

      <button
        onClick={() => setPaginaActual(paginaActual + 1)}
        disabled={paginaActual === totalPaginas}
      >
        Siguiente
      </button>
    </div>
  );
}

export default Pagination;
