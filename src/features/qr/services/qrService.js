import QRCode from "qrcode";

export async function generarQR(codigo) {
  return await QRCode.toDataURL(String(codigo), {
    width: 500,
    margin: 2,
    errorCorrectionLevel: "H",
  });
}
