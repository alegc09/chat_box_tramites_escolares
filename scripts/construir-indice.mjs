// Lee las fichas de base/, valida sus campos y genera worker/indice.js con las estadísticas BM25.
// Uso: node scripts/construir-indice.mjs
import { fileURLToPath } from 'node:url';
import fs from 'node:fs';
import path from 'node:path';
import { tokenizar } from '../worker/bm25.js';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BASE = path.join(RAIZ, 'base');
const SALIDA = path.join(RAIZ, 'worker', 'indice.js');
const OBLIGATORIOS = ['id', 'tema', 'titulo', 'fuente', 'url', 'consultado', 'area'];

// Lector mínimo de encabezados "clave: valor" entre líneas ---
function leerFicha(texto, archivo) {
  const m = texto.replace(/\r\n/g, '\n').match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
  if (!m) throw new Error(`${archivo}: falta el encabezado entre líneas ---`);
  const datos = {};
  for (const linea of m[1].split('\n')) {
    const i = linea.indexOf(':');
    if (i > 0) datos[linea.slice(0, i).trim()] = linea.slice(i + 1).trim();
  }
  return { datos, cuerpo: m[2].trim() };
}

function archivosMd(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap(e => {
    const p = path.join(dir, e.name);
    return e.isDirectory() ? archivosMd(p) : e.name.endsWith('.md') ? [p] : [];
  });
}

const ids = new Set();
const docs = archivosMd(BASE).sort().map(archivo => {
  const nombre = path.relative(RAIZ, archivo);
  const { datos, cuerpo } = leerFicha(fs.readFileSync(archivo, 'utf8'), nombre);
  for (const campo of OBLIGATORIOS) {
    if (!datos[campo]) throw new Error(`${nombre}: falta el campo "${campo}"`);
  }
  if (ids.has(datos.id)) throw new Error(`${nombre}: el id ${datos.id} está repetido`);
  ids.add(datos.id);
  const sinonimos = (datos.sinonimos || '').split(',').map(s => s.trim()).filter(Boolean);
  // El título y los sinónimos se repiten para darles más peso en la búsqueda.
  const tokens = tokenizar(`${datos.titulo} ${datos.titulo} ${sinonimos.join(' ')} ${sinonimos.join(' ')} ${cuerpo}`);
  const tf = {};
  for (const t of tokens) tf[t] = (tf[t] || 0) + 1;
  return {
    id: datos.id, tema: datos.tema, titulo: datos.titulo, fuente: datos.fuente, url: datos.url,
    consultado: datos.consultado, vigencia: datos.vigencia || null, area: datos.area,
    general: datos.general === 'si',
    cuerpo, tf, long: tokens.length
  };
});

const df = {};
for (const d of docs) for (const t of Object.keys(d.tf)) df[t] = (df[t] || 0) + 1;
const longProm = docs.reduce((s, d) => s + d.long, 0) / docs.length;
const indice = { generado: new Date().toISOString(), N: docs.length, df, longProm, docs };

fs.writeFileSync(SALIDA, '// Archivo generado por scripts/construir-indice.mjs. No lo edites a mano.\n' +
  'export default ' + JSON.stringify(indice) + ';\n');
console.log(`Índice generado con ${docs.length} fichas en ${path.relative(RAIZ, SALIDA)}`);
