// Prueba los flujos de la función del Worker sin conectarse a Gemini (respuesta simulada).
// Uso: node scripts/probar-worker.mjs
import worker from '../worker/index.js';

const ORIGEN = 'https://alegc09.github.io';
const env = { ORIGEN_PERMITIDO: ORIGEN + ',http://localhost:8000', GEMINI_MODEL: 'modelo-de-prueba', GEMINI_API_KEY: 'clave-falsa' };
const ctx = { waitUntil: () => {} };
let modo = 'ok';
let ultimoCuerpo = null;

globalThis.fetch = async (url, opciones) => {
  ultimoCuerpo = JSON.parse(opciones.body);
  if (modo === 'limite') return new Response('{}', { status: 429 });
  if (modo === 'error') return new Response('falla', { status: 500 });
  return new Response(JSON.stringify({
    candidates: [{ content: { role: 'model', parts: [{ text: 'Respuesta simulada del modelo.' }] } }]
  }), { status: 200 });
};

async function llamar(cuerpo, { metodo = 'POST', origen = ORIGEN, ruta = '/' } = {}) {
  const req = new Request('https://asistente.workers.dev' + ruta, {
    method: metodo,
    headers: { 'Content-Type': 'application/json', Origin: origen, 'CF-Connecting-IP': String(Math.random()) },
    body: metodo === 'POST' ? JSON.stringify(cuerpo) : undefined
  });
  const r = await worker.fetch(req, env, ctx);
  const texto = await r.text();
  return { estado: r.status, datos: texto ? JSON.parse(texto) : null, cors: r.headers.get('Access-Control-Allow-Origin') };
}

const pruebas = [];
const prueba = (nombre, fn) => pruebas.push([nombre, fn]);
const afirmar = (c, m) => { if (!c) throw new Error(m); };

prueba('Pregunta respondida con fuente', async () => {
  modo = 'ok';
  const r = await llamar({ pregunta: '¿Qué necesito para titularme por escolaridad?' });
  afirmar(r.estado === 200 && r.datos.tipo === 'respuesta', JSON.stringify(r));
  afirmar(r.datos.fuentes.length > 0 && r.datos.fuentes[0].url.startsWith('https://'), 'sin fuente');
  afirmar(ultimoCuerpo.contents[0].parts[0].text.includes('Titulación por escolaridad'), 'no se envió la ficha al modelo');
  afirmar(r.cors === ORIGEN, 'CORS incorrecto');
});
prueba('Canalización sin fichas relevantes', async () => {
  const r = await llamar({ pregunta: '¿Cuál es el menú de la cafetería?' });
  afirmar(r.estado === 200 && r.datos.tipo === 'canalizacion', JSON.stringify(r));
});
prueba('Canalización con área detectada', async () => {
  const r = await llamar({ pregunta: 'Tengo un adeudo, ¿qué hago?' });
  afirmar(r.datos.tipo === 'canalizacion' && r.datos.area === 'Gestión Escolar', JSON.stringify(r.datos));
});
prueba('Datos personales: no se envía al modelo', async () => {
  ultimoCuerpo = null;
  const r = await llamar({ pregunta: 'Mi boleta es 2022601234, ¿ya puedo titularme?' });
  afirmar(r.datos.tipo === 'aviso' && ultimoCuerpo === null, JSON.stringify(r));
});
prueba('Correo electrónico detectado', async () => {
  const r = await llamar({ pregunta: 'Escríbanme a alumno@gmail.com con los requisitos' });
  afirmar(r.datos.tipo === 'aviso', JSON.stringify(r));
});
prueba('Pregunta demasiado corta', async () => {
  const r = await llamar({ pregunta: 'hi' });
  afirmar(r.estado === 400, JSON.stringify(r));
});
prueba('Límite del modelo (429)', async () => {
  modo = 'limite';
  const r = await llamar({ pregunta: '¿Cuántas horas pide la práctica profesional?' });
  afirmar(r.estado === 429 && r.datos.tipo === 'aviso', JSON.stringify(r));
});
prueba('Error del modelo (502)', async () => {
  modo = 'error';
  const r = await llamar({ pregunta: '¿Cuántas horas pide la práctica profesional?' });
  afirmar(r.estado === 502, JSON.stringify(r));
});
prueba('Origen no permitido', async () => {
  modo = 'ok';
  const r = await llamar({ pregunta: '¿Qué opciones de titulación hay?' }, { origen: 'https://sitio-ajeno.com' });
  afirmar(r.estado === 403, JSON.stringify(r));
});
prueba('Preflight CORS', async () => {
  const r = await llamar(null, { metodo: 'OPTIONS' });
  afirmar(r.estado === 204 && r.cors === ORIGEN, JSON.stringify(r));
});
prueba('Ruta de salud', async () => {
  const r = await llamar(null, { metodo: 'GET', ruta: '/salud' });
  afirmar(r.estado === 200 && r.datos.fichas >= 12, JSON.stringify(r));
});

let ok = 0;
for (const [nombre, fn] of pruebas) {
  try { await fn(); ok++; console.log('OK ', nombre); }
  catch (e) { console.log('XX ', nombre, '→', e.message); }
}
console.log(`\n${ok} de ${pruebas.length} pruebas correctas`);
process.exitCode = ok === pruebas.length ? 0 : 1;
