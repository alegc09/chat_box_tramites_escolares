// Controlador del chat (componente de la interfaz web).
(function () {
  const API = window.ASISTENTE_API;
  const conversacion = document.getElementById('conversacion');
  const formulario = document.getElementById('formulario');
  const entrada = document.getElementById('pregunta');
  const enviarBtn = document.getElementById('enviar');
  const contador = document.getElementById('contador');
  const BIENVENIDA = 'Hola. Puedo orientarte sobre **titulación**, **servicio social**, **prácticas profesionales**, trámites de ' +
    '**gestión escolar**, horarios de atención e información para **nuevo ingreso**, con base en reglamentos del IPN ' +
    'y guías y avisos de la UPIICSA. ¿Qué trámite te interesa?';
  const LIMITE_SESION = 40;

  // Convierte un texto con formato mínimo (**negritas** y listas con "- ") en nodos del DOM, sin usar innerHTML.
  function agregarTextoConFormato(contenedor, texto) {
    const lineas = texto.split('\n');
    let lista = null;
    for (const linea of lineas) {
      const l = linea.trim();
      if (!l) { lista = null; continue; }
      const esItem = /^([-*•]|\d+\.)\s+/.test(l);
      const nodo = document.createElement(esItem ? 'li' : 'p');
      const contenido = esItem ? l.replace(/^([-*•]|\d+\.)\s+/, '') : l;
      contenido.split(/(\*\*[^*]+\*\*)/).forEach(parte => {
        if (!parte) return;
        if (parte.startsWith('**') && parte.endsWith('**')) {
          const b = document.createElement('strong'); b.textContent = parte.slice(2, -2); nodo.append(b);
        } else {
          nodo.append(document.createTextNode(parte.replace(/\*/g, '')));
        }
      });
      if (esItem) {
        if (!lista) { lista = document.createElement('ul'); contenedor.append(lista); }
        lista.append(nodo);
      } else {
        lista = null; contenedor.append(nodo);
      }
    }
  }

  function agregarMensaje(clase, texto, fuentes) {
    const burbuja = document.createElement('div');
    burbuja.className = 'mensaje ' + clase;
    if (clase === 'usuario') burbuja.textContent = texto;
    else agregarTextoConFormato(burbuja, texto);
    if (fuentes && fuentes.length) {
      const pie = document.createElement('div');
      pie.className = 'fuente';
      pie.append('Fuente: ');
      fuentes.forEach((f, i) => {
        if (i > 0) pie.append('; ');
        const a = document.createElement('a');
        a.href = f.url; a.target = '_blank'; a.rel = 'noopener';
        a.textContent = f.titulo;
        pie.append(a);
        if (f.consultado) pie.append(' · consultado: ' + f.consultado);
      });
      burbuja.append(pie);
    }
    conversacion.append(burbuja);
    conversacion.scrollTop = conversacion.scrollHeight;
    return burbuja;
  }

  function contarConsulta() {
    try {
      const n = parseInt(sessionStorage.getItem('consultas') || '0', 10) + 1;
      sessionStorage.setItem('consultas', String(n));
      return n;
    } catch { return 0; }
  }

  async function enviar(pregunta) {
    pregunta = pregunta.trim();
    if (pregunta.length < 3) return;
    agregarMensaje('usuario', pregunta);
    if (contarConsulta() > LIMITE_SESION) {
      agregarMensaje('aviso-chat', 'Alcanzaste el número máximo de consultas de esta sesión. Vuelve a intentarlo más tarde.');
      return;
    }
    enviarBtn.disabled = true;
    const escribiendo = document.createElement('div');
    escribiendo.className = 'escribiendo';
    escribiendo.textContent = 'El asistente está escribiendo…';
    conversacion.append(escribiendo);
    conversacion.scrollTop = conversacion.scrollHeight;
    try {
      const r = await fetch(API, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pregunta })
      });
      const datos = await r.json();
      if (datos.aviso) agregarMensaje('aviso-chat', datos.aviso);
      else if (datos.error) agregarMensaje('aviso-chat', datos.error);
      else agregarMensaje('asistente', datos.respuesta, datos.fuentes);
    } catch (e) {
      agregarMensaje('aviso-chat', 'No hay conexión con el asistente. Intenta de nuevo en unos momentos.');
    } finally {
      escribiendo.remove();
      enviarBtn.disabled = false;
      entrada.focus();
    }
  }

  function reiniciar() {
    conversacion.textContent = '';
    agregarMensaje('asistente', BIENVENIDA);
  }

  formulario.addEventListener('submit', e => {
    e.preventDefault();
    const texto = entrada.value;
    entrada.value = '';
    contador.textContent = '0/500';
    enviar(texto);
  });
  entrada.addEventListener('input', () => { contador.textContent = entrada.value.length + '/500'; });
  document.querySelectorAll('.temas button').forEach(b => b.addEventListener('click', () => enviar(b.dataset.pregunta)));
  document.getElementById('nueva').addEventListener('click', reiniciar);
  document.getElementById('abrir-aviso').addEventListener('click', () => document.getElementById('aviso-privacidad').showModal());
  document.getElementById('abrir-acerca').addEventListener('click', () => document.getElementById('acerca').showModal());

  reiniciar();
})();
