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
  ['¿Piden constancia de inglés para la titulación?', 'ID-01'],
  ['¿Qué nivel de inglés necesito para titularme?', 'ID-01'],
  ['¿Dónde presento el examen de cuatro habilidades?', 'ID-01'],
  ['¿Cuántos asesores necesita un proyecto de investigación?', 'TI-03'],
  ['¿Quién puede ser mi director de tesis?', 'TI-03'],
  ['¿Cómo funciona el seminario de titulación?', 'TI-05'],
  ['Titulación por créditos de maestría', 'TI-04'],
  ['¿Cuántas veces puedo intentar titularme?', 'TI-09'],
  ['¿Cuándo soy pasante?', 'TI-01'],
  ['¿Cómo saco una constancia de estudios?', 'GE-02'],
  ['¿Hasta cuándo puedo pedir la boleta certificada?', 'GE-04'],
  ['¿Qué áreas atienden trámites en la UPIICSA?', 'DI-01'],
  ['¿Qué requisitos necesito para hacer mi servicio social?', 'SS-01'],
  ['¿Cuántas horas dura el servicio social?', 'SS-01'],
  ['¿Con cuántos créditos puedo empezar el servicio social?', 'SS-01'],
  ['¿Cómo registro mi servicio social en el SISS?', 'SS-02'],
  ['¿Qué es la carta compromiso del servicio social?', 'SS-02'],
  ['¿Cómo subo los reportes mensuales del servicio social?', 'SS-03'],
  ['¿Cómo libero mi servicio social?', 'SS-03'],
  ['¿Cuándo puedo iniciar el servicio social en enero?', 'SS-03'],
  ['¿Cuántas horas son las prácticas profesionales y qué necesito?', 'PP-01'],
  ['¿Puedo hacer prácticas si tengo 50% de créditos?', 'PP-01'],
  ['¿Cómo registro mis prácticas profesionales?', 'PP-02'],
  ['¿Qué entrego al terminar las prácticas?', 'PP-02'],
  ['¿Dónde está Gestión Escolar?', 'GE-05'],
  ['¿Cuánto tarda la boleta global?', 'GE-05'],
  ['¿Cuál es el horario de atención de servicio social, prácticas y becas?', 'DI-02'],
  ['¿A qué correo escribo para pedir información de becas?', 'DI-02'],
  ['Soy de nuevo ingreso, ¿qué actividades tengo que hacer?', 'NI-01'],
  ['¿Cuándo es el curso de inducción?', 'NI-01'],
  ['¿Qué servicios ofrece la escuela a los estudiantes?', 'NI-02'],
  ['¿Dónde tomo cursos de idiomas?', 'ID-02'],
  ['¿Cuánto cuesta inscribirme al CELEX?', 'ID-02'],
  ['¿Qué idiomas puedo estudiar en la UPIICSA?', 'ID-02'],
  ['¿Qué servicios de salud y biblioteca hay?', 'NI-02'],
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
