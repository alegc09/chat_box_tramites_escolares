// Prueba la búsqueda con preguntas de ejemplo y muestra si encuentra la ficha esperada.
// Uso: npm run probar   (construye el índice y ejecuta la prueba)
import indice from '../worker/indice.js';
import { buscar, puntuar, UMBRAL } from '../worker/bm25.js';

// [pregunta, id esperado en primer lugar, o null si debe canalizarse]
const CASOS = [
  ['¿Qué opciones de titulación hay?', 'TI-02'],
  ['¿Cómo me puedo titular?', 'TI-02'],
  ['¿Qué necesito para titularme por promedio?', 'TI-06'],
  ['Requisitos de titulación por escolaridad', 'TI-06'],
  ['¿Cuántas horas pide la titulación por práctica profesional?', 'TI-07'],
  ['Quiero titularme con mi trabajo en una empresa', 'TI-07'],
  ['¿Qué documentos necesito para titularme?', 'TI-08'],
  ['¿Piden constancia de inglés para la titulación?', 'TI-08'],
  ['¿Cuántos asesores necesita un proyecto de investigación?', 'TI-03'],
  ['¿Quién puede ser mi director de tesis?', 'TI-03'],
  ['¿Cómo funciona el seminario de titulación?', 'TI-05'],
  ['Titulación por créditos de maestría', 'TI-04'],
  ['¿Cuántas veces puedo intentar titularme?', 'TI-09'],
  ['¿Cuándo soy pasante?', 'TI-01'],
  ['¿Cómo saco una constancia de estudios?', 'GE-02'],
  ['¿Hasta cuándo puedo pedir la boleta certificada?', 'GE-04'],
  ['¿Dónde está la ventanilla y qué horario tiene?', 'DI-01'],
  ['¿Cuál es el menú de la cafetería?', null],
  ['¿Quién ganó el partido de ayer?', null],
  ['¿Cómo instalo Python en mi computadora?', null]
];

let aciertos = 0;
for (const [pregunta, esperado] of CASOS) {
  const res = buscar(indice, pregunta);
  const top = res[0]?.id ?? null;
  const ok = top === esperado;
  if (ok) aciertos++;
  const mejor = puntuar(indice, pregunta)[0];
  console.log(`${ok ? 'OK ' : 'XX '} ${pregunta}\n     esperado: ${esperado ?? 'canalizar'} | obtenido: ${top ?? 'canalizar'} ` +
    `(${res.map(d => d.id).join(', ') || '—'}) | mejor puntaje: ${mejor.puntaje.toFixed(2)} ${mejor.d.id}`);
}
console.log(`\n${aciertos} de ${CASOS.length} correctas (umbral = ${UMBRAL})`);
process.exitCode = aciertos === CASOS.length ? 0 : 1;
