import { generarQR } from "./qrService";

export async function imprimirQR(productos) {
  const ventana = window.open(
    "",
    "_blank",
    "width=900,height=700"
  );

  if (!ventana) {
    alert("Permite las ventanas emergentes.");
    return;
  }

  const etiquetas = await Promise.all(
    productos.map(async (producto) => {
      const qr = await generarQR(producto.codigo);

      return `
        <div class="etiqueta">
          <img src="${qr}" />
          <div class="codigo">${producto.codigo}</div>
          <div class="nombre">${producto.nombre}</div>
        </div>
      `;
    })
  );

  const hojas = [];

  for (let i = 0; i < etiquetas.length; i += 20) {
    hojas.push(etiquetas.slice(i, i + 20));
  }

  ventana.document.write(`
<!DOCTYPE html>

<html>

<head>

<meta charset="UTF-8">

<title>Impresión QR</title>

<style>

@page{

    size:Letter;

    margin:12mm;

}

body{

    margin:0;

    font-family:Arial,Helvetica,sans-serif;

}

.hoja{

    display:grid;

    grid-template-columns:repeat(4,1fr);

    gap:18px;

    page-break-after:always;

}

.etiqueta{

    height:170px;

    display:flex;

    flex-direction:column;

    justify-content:center;

    align-items:center;

}

.etiqueta img{

    width:110px;

    height:110px;

}

.codigo{

    margin-top:8px;

    font-size:14px;

    font-weight:bold;

}

.nombre{

    margin-top:4px;

    font-size:10px;

    text-align:center;

    line-height:1.2;

    max-width:110px;

    word-break:break-word;

}

</style>

</head>

<body>

${hojas
  .map(
    (hoja) => `
<div class="hoja">

${hoja.join("")}

</div>
`
  )
  .join("")}

<script>

window.onload = () => {

    setTimeout(() => {

        window.print();

    }, 300);

};

window.onafterprint = () => {

    setTimeout(() => {

        window.close();

    }, 300);

};

</script>

</body>

</html>

`);

  ventana.document.close();
}