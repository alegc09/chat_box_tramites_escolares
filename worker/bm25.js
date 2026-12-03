// Normalización de texto y búsqueda BM25 (Robertson y Zaragoza, 2009).
// Se usa tanto en el script que construye el índice como en la función del Worker.

const VACIAS = new Set([
  'de', 'la', 'el', 'en', 'y', 'los', 'las', 'que', 'para', 'por', 'una', 'uno', 'con', 'del',
  'como', 'cual', 'cuales', 'mis', 'mi', 'me', 'se', 'su', 'sus', 'al', 'lo', 'es', 'son', 'hay',
  'puedo', 'tengo', 'debo', 'necesito', 'quiero', 'hacer', 'saber', 'donde', 'cuando', 'que',
  'esta', 'este', 'estos', 'esas', 'eso', 'esto', 'pero', 'mas', 'muy', 'ya', 'sin', 'sobre',
  'upiicsa', 'ipn', 'hola', 'buenas', 'favor', 'gracias', 'quien', 'quienes', 'cuanto', 'cuantos', 'cuantas'
]);

// Raíz simple en español: recorta terminaciones frecuentes para que
// "titularme", "titulación" y "titulo" coincidan.
function raiz(t) {
  for (const suf of ['aciones', 'acion', 'amiento', 'arme', 'arse', 'ando', 'iendo', 'ados', 'adas',
    'ado', 'ada', 'ar', 'er', 'ir', 'es', 's']) {
    if (t.length - suf.length >= 4 && t.endsWith(suf)) return t.slice(0, -suf.length);
  }
  return t;
}

export function tokenizar(texto) {
  return texto
    .toLowerCase()
    .normalize('NFD').replace(/[̀-ͯ]/g, '') // quita acentos
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter(t => t.length > 2 && !VACIAS.has(t))
    .map(raiz);
}

export const K1 = 1.2;
export const B = 0.75;
export const UMBRAL = 1.0; // puntuación mínima; se calibra con scripts/probar-busqueda.mjs

export function puntuar(indice, pregunta) {
  const { docs, df, N, longProm } = indice;
  const terminos = [...new Set(tokenizar(pregunta))];
  return docs
    .map(d => {
      let puntaje = 0;
      for (const t of terminos) {
        const f = d.tf[t] || 0;
        if (f === 0) continue;
        const idf = Math.log(1 + (N - df[t] + 0.5) / (df[t] + 0.5));
        puntaje += idf * (f * (K1 + 1)) / (f + K1 * (1 - B + B * d.long / longProm));
      }
      return { d, puntaje };
    })
    .sort((x, y) => y.puntaje - x.puntaje);
}

export function buscar(indice, pregunta, k = 4) {
  const todos = puntuar(indice, pregunta);
  const res = todos.filter(x => x.puntaje >= UMBRAL);
  if (res.length === 0) {
    // Pregunta muy general ("¿cómo me titulo?"): si la mejor ficha es la ficha general del tema, se usa.
    const top = todos[0];
    return top && top.puntaje >= 0.3 && top.d.general ? [top.d] : [];
  }
  // Solo se conservan las fichas cercanas a la mejor, para no mandar contexto irrelevante al modelo.
  const mejor = res[0].puntaje;
  return res.filter(x => x.puntaje >= mejor * 0.35).slice(0, k).map(x => x.d);
}
