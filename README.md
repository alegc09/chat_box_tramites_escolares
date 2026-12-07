# Asistente virtual de trámites escolares UPIICSA (prototipo)

Prototipo del proyecto de titulación *Asistente virtual con inteligencia artificial para la orientación sobre trámites escolares en la UPIICSA* (Ingeniería en Informática, IPN).

El asistente usa **generación aumentada por recuperación (RAG)**: busca la respuesta en fichas elaboradas a partir de documentos oficiales (búsqueda BM25) y un modelo de Gemini redacta la respuesta, que se muestra con su fuente. Funciona sin servidores propios:

| Componente | Servicio | Carpeta |
|---|---|---|
| Página del chat | GitHub Pages | `docs/` |
| Función del asistente | Cloudflare Workers | `worker/` |
| Base de conocimiento | Fichas Markdown en el repositorio | `base/` |
| Modelo de lenguaje | API de Gemini | — |

> Prototipo académico, no oficial. Orienta, pero no sustituye los avisos oficiales de la UPIICSA.

## Estructura

```
base/                    Fichas de la base de conocimiento (una por trámite)
  titulacion/              TI-01 a TI-09
  idiomas/                 ID-01 requisito de inglés para titulación, ID-02 cursos del CELEX
  servicio-social/         SS-01 requisitos, SS-02 registro, SS-03 reportes, término y calendario
  practicas-profesionales/ PP-01 requisitos y horas, PP-02 registro y término
  gestion-escolar/         GE-02 constancia, GE-04 boleta certificada, GE-05 ventanillas
  nuevo-ingreso/           NI-01 inscripción e inducción, NI-02 servicios para estudiantes
  directorio/              DI-01 áreas de atención, DI-02 horarios y contacto de Extensión y Apoyos
scripts/
  construir-indice.mjs   Lee las fichas, valida campos y genera worker/indice.js
  probar-busqueda.mjs    45 preguntas de ejemplo para calibrar la búsqueda
  probar-worker.mjs      Pruebas de la función con Gemini simulado
worker/
  index.js               Función principal (validación, búsqueda, respuesta, registro)
  bm25.js                Normalización y búsqueda BM25
  datos-personales.js    Filtro de boleta, CURP, correo y teléfono
  instrucciones.js       Instrucciones del agente
  gemini.js              Cliente de la API de Gemini
  indice.js              Índice generado (no se edita a mano)
docs/                    Página web (index.html, estilos.css, chat.js, config.js)
wrangler.toml            Configuración de Cloudflare Workers
```

## Requisitos

- [Node.js](https://nodejs.org) 20 o posterior.
- Cuenta de Cloudflare y clave de la API de Gemini (Google AI Studio).

## Puesta en marcha

### 1. Instalar dependencias y probar la búsqueda

```bash
npm install
npm run probar                # construye el índice y prueba 45 preguntas
node scripts/probar-worker.mjs  # prueba los flujos de la función
```

### 2. Desplegar la función en Cloudflare Workers

```bash
npx wrangler login                     # abre el navegador para autorizar tu cuenta
npx wrangler secret put GEMINI_API_KEY # pega tu clave cuando la pida (no se guarda en el repositorio)
npm run deploy                         # genera el índice y despliega
```

Al terminar, Wrangler muestra la dirección de la función, del tipo `https://asistente-upiicsa.<tu-subdominio>.workers.dev`. Puedes comprobarla abriendo `.../salud` en el navegador.

### 3. Conectar la página

1. Copia la dirección de la función en `docs/config.js`.
2. En GitHub: **Settings → Pages → Build and deployment → Deploy from a branch**, rama `main`, carpeta `/docs`.
3. La página queda en `https://alegc09.github.io/chat_box_tramites_escolares/`.

Si usas otra dirección para la página, agrégala a `ORIGEN_PERMITIDO` en `wrangler.toml` y vuelve a ejecutar `npm run deploy`.

### Probar en tu computadora

```bash
echo "GEMINI_API_KEY=tu_clave" > .dev.vars   # archivo local, ignorado por git
npm run dev                                   # función en http://localhost:8787
```

En otra terminal, sirve la página con `npx serve docs -l 8000` y cambia temporalmente `docs/config.js` a `http://localhost:8787`.

## Agregar o actualizar fichas

1. Crea o edita un archivo `.md` en `base/<tema>/` con este encabezado:

   ```
   ---
   id: GE-03
   tema: gestion-escolar
   titulo: Boleta global
   fuente: Nombre del documento oficial
   url: https://enlace-al-documento
   consultado: 2026-12-02
   vigencia: 2026-08-24 a 2026-12-18      (opcional)
   area: Gestión Escolar
   sinonimos: boleta global, historial, calificaciones
   ---
   Texto de la ficha, en oraciones breves, con fechas completas.
   ```

2. Ejecuta `npm run probar` (agrega preguntas de ejemplo de la nueva ficha en `scripts/probar-busqueda.mjs`).
3. Ejecuta `npm run deploy`.

Revisa cada ficha contra el documento oficial antes de publicarla.

## Configuración

| Variable | Dónde | Uso |
|---|---|---|
| `GEMINI_API_KEY` | Secreto de Wrangler | Clave de la API de Gemini |
| `GEMINI_MODEL` | `wrangler.toml` | Modelo de Gemini (por defecto `gemini-3.5-flash-lite`) |
| `ORIGEN_PERMITIDO` | `wrangler.toml` | Dominios que pueden usar la función (CORS) |
| `TEMAS` | `wrangler.toml` (opcional) | Espacio de Workers KV para el conteo anónimo de temas |
