// Función de servidor del asistente (clase ServicioAsistente de la vista lógica).
// Flujo: validar → filtrar datos personales → buscar fichas → generar respuesta → registrar tema.
import indice from './indice.js';
import { buscar } from './bm25.js';
import { contieneDatosPersonales } from './datos-personales.js';
import { preguntarModelo } from './gemini.js';

const PAGINA_UPIICSA = 'https://www.upiicsa.ipn.mx';

// Áreas a las que se canaliza cuando no hay fichas relevantes (CU-03).
const AREAS = [
  { area: 'Titulación', claves: ['titul', 'pasante', 'tesis', 'examen profesional'] },
  { area: 'Servicio Social', claves: ['servicio social', 'siss'] },
  { area: 'Prácticas Profesionales', claves: ['practica', 'prácticas', 'practicas', 'siboltra'] },
  { area: 'Becas (Extensión y Apoyos Educativos)', claves: ['beca'] },
  { area: 'Bolsa de Trabajo (Extensión y Apoyos Educativos)', claves: ['bolsa de trabajo', 'vacante', 'empleo'] },
  { area: 'Idiomas', claves: ['ingles', 'inglés', 'idioma', 'frances', 'francés'] },
  { area: 'Gestión Escolar', claves: ['reinscrip', 'inscrip', 'nuevo ingreso', 'ets', 'dictamen', 'baja', 'boleta', 'constancia', 'saes', 'calificacion', 'calificación', 'adeudo'] }
];

// Límite sencillo de consultas por dirección IP (RNF-06). Es una medida mínima:
// cada instancia del Worker lleva su propio conteo.
const VENTANA_MS = 60_000;
const MAX_POR_VENTANA = 8;
const conteos = new Map();

function excedeLimite(ip) {
  const ahora = Date.now();
  const registro = conteos.get(ip) || { inicio: ahora, n: 0 };
  if (ahora - registro.inicio > VENTANA_MS) { registro.inicio = ahora; registro.n = 0; }
  registro.n += 1;
  conteos.set(ip, registro);
  if (conteos.size > 5000) conteos.clear();
  return registro.n > MAX_POR_VENTANA;
}

function encabezadosCors(request, env) {
  const permitidos = (env.ORIGEN_PERMITIDO || '').split(',').map(s => s.trim()).filter(Boolean);
  const origen = request.headers.get('Origin') || '';
  return {
    'Access-Control-Allow-Origin': permitidos.includes(origen) ? origen : permitidos[0] || '',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Vary': 'Origin'
  };
}

function json(datos, estado, cors) {
  return new Response(JSON.stringify(datos), {
    status: estado,
    headers: { 'Content-Type': 'application/json; charset=utf-8', ...cors }
  });
}

function canalizar(pregunta) {
  const p = pregunta.toLowerCase();
  const hallada = AREAS.find(a => a.claves.some(c => p.includes(c)));
  const destino = hallada ? `acudir a **${hallada.area}**` : 'acudir al área de atención correspondiente';
  return {
    tipo: 'canalizacion',
    area: hallada ? hallada.area : null,
    respuesta: `No encontré información oficial sobre tu pregunta en mi base de conocimiento. ` +
      `Te recomiendo ${destino}; consulta su ubicación y horario de atención en la página de la UPIICSA.`,
    fuentes: [{ titulo: 'Página oficial de la UPIICSA', url: PAGINA_UPIICSA, consultado: null }]
  };
}

async function registrarTema(env, tema) {
  if (!env.TEMAS) return; // el registro es opcional mientras no se configure Workers KV
  const clave = `${new Date().toISOString().slice(0, 10)}:${tema}`;
  const actual = parseInt((await env.TEMAS.get(clave)) || '0', 10);
  await env.TEMAS.put(clave, String(actual + 1));
}

export default {
  async fetch(request, env, ctx) {
    const cors = encabezadosCors(request, env);
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });

    const url = new URL(request.url);
    if (request.method === 'GET' && url.pathname === '/salud') {
      return json({ ok: true, fichas: indice.N, generado: indice.generado, modelo: env.GEMINI_MODEL }, 200, cors);
    }
    if (request.method !== 'POST') return json({ error: 'Método no permitido.' }, 405, cors);

    const origen = request.headers.get('Origin');
    const permitidos = (env.ORIGEN_PERMITIDO || '').split(',').map(s => s.trim());
    if (origen && !permitidos.includes(origen)) return json({ error: 'Origen no permitido.' }, 403, cors);

    const ip = request.headers.get('CF-Connecting-IP') || 'local';
    if (excedeLimite(ip)) {
      return json({ tipo: 'aviso', aviso: 'Hiciste muchas preguntas seguidas. Espera un minuto e inténtalo de nuevo.' }, 429, cors);
    }

    let pregunta;
    try { ({ pregunta } = await request.json()); } catch { pregunta = null; }
    if (typeof pregunta !== 'string' || pregunta.trim().length < 3 || pregunta.length > 500) {
      return json({ error: 'Escribe una pregunta de 3 a 500 caracteres.' }, 400, cors);
    }
    pregunta = pregunta.trim();

    if (contieneDatosPersonales(pregunta)) {
      return json({
        tipo: 'aviso',
        aviso: 'Tu pregunta parece incluir datos personales. Por tu seguridad no se envió al asistente. ' +
               'Escríbela de nuevo sin boleta, CURP, correo ni teléfono.'
      }, 200, cors);
    }

    const fragmentos = buscar(indice, pregunta);
    if (fragmentos.length === 0) {
      ctx.waitUntil(registrarTema(env, 'sin-resultado'));
      return json(canalizar(pregunta), 200, cors);
    }

    if (!env.GEMINI_API_KEY) {
      return json({ error: 'El asistente no está configurado: falta la clave de la API.' }, 500, cors);
    }
    const hoy = new Date().toLocaleDateString('es-MX', { timeZone: 'America/Mexico_City', year: 'numeric', month: 'long', day: 'numeric' });
    const resultado = await preguntarModelo(env, fragmentos, pregunta, hoy);
    if (resultado.limite) {
      return json({ tipo: 'aviso', aviso: 'El asistente alcanzó su límite de consultas por ahora. Intenta más tarde o consulta la página de la UPIICSA.' }, 429, cors);
    }
    if (!resultado.texto) return json({ error: 'No fue posible generar la respuesta. Intenta de nuevo.' }, 502, cors);

    ctx.waitUntil(registrarTema(env, fragmentos[0].tema));
    return json({
      tipo: 'respuesta',
      respuesta: resultado.texto,
      fuentes: fragmentos.slice(0, 2).map(f => ({ titulo: f.fuente, url: f.url, consultado: f.consultado }))
    }, 200, cors);
  }
};
