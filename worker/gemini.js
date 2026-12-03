// Cliente del modelo de lenguaje (interfaz ProveedorModelo de la vista lógica).
// Para cambiar de proveedor solo hay que reemplazar este archivo (RNF-10).
import { INSTRUCCIONES } from './instrucciones.js';

export async function preguntarModelo(env, fragmentos, pregunta, hoy) {
  const contexto = fragmentos.map(f =>
    `### ${f.titulo}\nFuente: ${f.fuente} (consultado: ${f.consultado})` +
    (f.vigencia ? `\nVigencia: ${f.vigencia}` : '') +
    `\nÁrea: ${f.area}\n${f.cuerpo}`).join('\n\n');

  const url = `https://generativelanguage.googleapis.com/v1beta/models/${env.GEMINI_MODEL}:generateContent`;
  const r = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': env.GEMINI_API_KEY },
    body: JSON.stringify({
      system_instruction: { parts: [{ text: INSTRUCCIONES }] },
      contents: [{
        role: 'user',
        parts: [{ text: `Fecha de hoy: ${hoy}\n\nFRAGMENTOS:\n${contexto}\n\n<pregunta>${pregunta}</pregunta>` }]
      }],
      generationConfig: { maxOutputTokens: 1024 }
    })
  });

  if (r.status === 429) return { limite: true };
  if (!r.ok) {
    console.log('Error del modelo', r.status, (await r.text()).slice(0, 500));
    return {};
  }
  const datos = await r.json();
  const texto = (datos.candidates?.[0]?.content?.parts || [])
    .filter(p => !p.thought)
    .map(p => p.text || '')
    .join('')
    .trim();
  return { texto };
}
