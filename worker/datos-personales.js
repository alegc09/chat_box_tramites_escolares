// Detecta patrones de datos personales antes de enviar la pregunta al modelo (RF-07).
const PATRONES = [
  /\b\d{10}\b/,                                   // número de boleta (10 dígitos) o teléfono
  /\b\d{2}[\s-]?\d{4}[\s-]?\d{4}\b/,               // teléfono con espacios o guiones
  /\b[A-Z]{4}\d{6}[HM][A-Z]{5}[A-Z0-9]\d\b/i,      // CURP
  /[\w.+-]+@[\w-]+\.[\w.]+/                        // correo electrónico
];

export function contieneDatosPersonales(texto) {
  return PATRONES.some(p => p.test(texto));
}
