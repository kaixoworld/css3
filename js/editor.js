'use strict';

/* ==========================================================
   Editor en vivo (tipo CodePen)
   Convierte cada <div class="playground"> en un editor con
   pestañas HTML/CSS y una vista previa que se actualiza sola.

   Uso en el HTML:
   <div class="playground" data-ejercicio="mq-1" data-anchos data-altura="300">
     <script type="text/plain" data-lang="html">…</script>
     <script type="text/plain" data-lang="css">…</script>
     <script type="text/plain" data-solucion="css">…</script>
   </div>
   ========================================================== */

const RETARDO_ACTUALIZACION_MS = 300;
const SANGRIA = '  ';
const ALTURA_POR_DEFECTO = 280;
const LENGUAJES = ['html', 'css'];

const ESTILOS_BASE_PREVIA = `
  body {
    margin: 16px;
    font-family: system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
    line-height: 1.5;
    color: #1f1d2b;
  }`;

const ANCHOS_PREVIA = [
  { etiqueta: 'Móvil', px: 375 },
  { etiqueta: 'Tablet', px: 768 },
  { etiqueta: 'Escritorio', px: 1100 },
  { etiqueta: 'Ajustado', px: null },
];

let totalPlaygrounds = 0;

/* ---------- Funciones de apoyo ---------- */

function quitarSangriaComun(texto) {
  const lineas = texto.replace(/^\s*\n/, '').replace(/\s+$/, '').split('\n');
  const sangrias = lineas
    .filter((linea) => linea.trim() !== '')
    .map((linea) => linea.match(/^ */)[0].length);
  const sangriaMinima = sangrias.length > 0 ? Math.min(...sangrias) : 0;

  return lineas.map((linea) => linea.slice(sangriaMinima)).join('\n');
}

function leerFuente(raiz, selector) {
  const fuente = raiz.querySelector(selector);
  return fuente ? quitarSangriaComun(fuente.textContent) : '';
}

function construirDocumento({ html, css }) {
  return `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<style>${ESTILOS_BASE_PREVIA}</style>
<style>${css}</style>
</head>
<body>${html}</body>
</html>`;
}

function cargarEnIframe(iframe, documento) {
  return new Promise((resolver) => {
    iframe.addEventListener('load', () => resolver(iframe), { once: true });
    iframe.srcdoc = documento;
  });
}

function insertarTexto(area, texto) {
  // execCommand mantiene el historial de deshacer (Ctrl/Cmd + Z)
  const insertado = document.execCommand && document.execCommand('insertText', false, texto);
  if (insertado) return;

  area.setRangeText(texto, area.selectionStart, area.selectionEnd, 'end');
  area.dispatchEvent(new Event('input', { bubbles: true }));
}

function sangriaDeLaLineaActual(area) {
  const inicioDeLinea = area.value.lastIndexOf('\n', area.selectionStart - 1) + 1;
  return area.value.slice(inicioDeLinea).match(/^[ \t]*/)[0];
}

/*
  Tab escribe espacios. Para salir del editor con el teclado:
  pulsa Esc y después Tab.
*/
function gestionarTeclado(evento, area) {
  if (evento.key === 'Escape') {
    area.dataset.salir = 'si';
    return;
  }

  const quiereSalir = area.dataset.salir === 'si';
  delete area.dataset.salir;

  if (evento.key === 'Tab' && !evento.shiftKey && !quiereSalir) {
    evento.preventDefault();
    insertarTexto(area, SANGRIA);
    return;
  }

  if (evento.key === 'Enter') {
    evento.preventDefault();
    const caracterAnterior = area.value[area.selectionStart - 1];
    const sangriaExtra = caracterAnterior === '{' ? SANGRIA : '';
    insertarTexto(area, `\n${sangriaDeLaLineaActual(area)}${sangriaExtra}`);
  }
}

function plantillaInterfaz(id, { conAnchos, esEjercicio, altura }) {
  const pestanas = LENGUAJES.map((lenguaje) => `
    <button type="button" role="tab" class="pg__pestana" id="${id}-tab-${lenguaje}"
      aria-controls="${id}-${lenguaje}" aria-selected="false" tabindex="-1"
      data-pestana="${lenguaje}">${lenguaje.toUpperCase()}</button>`).join('');

  const areas = LENGUAJES.map((lenguaje) => `
    <textarea class="pg__codigo" id="${id}-${lenguaje}" data-lenguaje="${lenguaje}"
      aria-labelledby="${id}-tab-${lenguaje}" spellcheck="false" autocapitalize="off"
      autocomplete="off" hidden></textarea>`).join('');

  const botonesAncho = conAnchos
    ? `<div class="pg__anchos" role="group" aria-label="Ancho de la vista previa">
        ${ANCHOS_PREVIA.map(({ etiqueta, px }) => `
          <button type="button" class="pg__ancho" data-ancho="${px ?? ''}"
            aria-pressed="${px === null}">${etiqueta}</button>`).join('')}
      </div>`
    : '';

  const botonesEjercicio = esEjercicio
    ? `<button type="button" class="boton boton--principal" data-accion="comprobar">✓ Comprobar</button>
       <button type="button" class="boton" data-accion="solucion">Ver solución</button>`
    : '';

  return `
    <div class="pg" style="--altura: ${altura}px">
      <div class="pg__editor">
        <div class="pg__pestanas" role="tablist" aria-label="Lenguaje del código">${pestanas}</div>
        ${areas}
        <div class="pg__acciones">
          ${botonesEjercicio}
          <button type="button" class="boton" data-accion="reiniciar">↺ Reiniciar</button>
          <button type="button" class="boton" data-accion="copiar">Copiar CSS</button>
        </div>
      </div>
      <div class="pg__previa">
        <div class="pg__barra">
          <span class="pg__titulo-previa">Resultado <span data-ancho-actual></span></span>
          ${botonesAncho}
        </div>
        <div class="pg__marco">
          <iframe title="Resultado del código" sandbox="allow-same-origin"></iframe>
        </div>
      </div>
    </div>
    <p class="pg__mensaje" role="status" aria-live="polite"></p>`;
}

/* ---------- Componente ---------- */

class Playground {
  constructor(raiz) {
    totalPlaygrounds += 1;
    this.raiz = raiz;
    this.id = `pg-${totalPlaygrounds}`;
    this.idEjercicio = raiz.dataset.ejercicio || null;
    this.temporizador = null;

    this.codigoInicial = {
      html: leerFuente(raiz, 'script[data-lang="html"]'),
      css: leerFuente(raiz, 'script[data-lang="css"]'),
    };
    this.solucion = {
      html: leerFuente(raiz, 'script[data-solucion="html"]') || this.codigoInicial.html,
      css: leerFuente(raiz, 'script[data-solucion="css"]'),
    };

    this.montar();
    this.establecerCodigo(this.recuperarBorrador() ?? this.codigoInicial);
    this.marcarSiEstaHecho();
  }

  get claveBorrador() {
    return `apuntes-css3:borrador:${this.idEjercicio}`;
  }

  montar() {
    this.raiz.insertAdjacentHTML('beforeend', plantillaInterfaz(this.id, {
      conAnchos: this.raiz.hasAttribute('data-anchos'),
      esEjercicio: Boolean(this.idEjercicio),
      altura: Number(this.raiz.dataset.altura) || ALTURA_POR_DEFECTO,
    }));

    this.areas = {
      html: this.raiz.querySelector('[data-lenguaje="html"]'),
      css: this.raiz.querySelector('[data-lenguaje="css"]'),
    };
    this.pestanas = [...this.raiz.querySelectorAll('[data-pestana]')];
    this.iframe = this.raiz.querySelector('iframe');
    this.mensaje = this.raiz.querySelector('.pg__mensaje');
    this.textoAncho = this.raiz.querySelector('[data-ancho-actual]');

    this.registrarEventos();
    this.vigilarAnchoDePrevia();
    this.mostrarPestana(this.raiz.dataset.pestana || 'css');
  }

  registrarEventos() {
    Object.values(this.areas).forEach((area) => {
      area.addEventListener('input', () => this.programarActualizacion());
      area.addEventListener('keydown', (evento) => gestionarTeclado(evento, area));
    });

    this.pestanas.forEach((pestana) => {
      pestana.addEventListener('click', () => this.mostrarPestana(pestana.dataset.pestana));
      pestana.addEventListener('keydown', (evento) => this.moverEntrePestanas(evento));
    });

    this.raiz.addEventListener('click', (evento) => {
      const botonAccion = evento.target.closest('[data-accion]');
      const botonAncho = evento.target.closest('[data-ancho]');

      if (botonAccion) this.ejecutarAccion(botonAccion.dataset.accion, botonAccion);
      if (botonAncho) this.cambiarAncho(botonAncho);
    });
  }

  vigilarAnchoDePrevia() {
    if (!('ResizeObserver' in window)) return;

    const observador = new ResizeObserver(([entrada]) => {
      this.textoAncho.textContent = `· ${Math.round(entrada.contentRect.width)}px`;
    });
    observador.observe(this.iframe);
  }

  ejecutarAccion(accion, boton) {
    const acciones = {
      reiniciar: () => this.reiniciar(),
      copiar: () => this.copiarCss(),
      solucion: () => this.mostrarSolucion(boton),
      comprobar: () => this.comprobar(),
    };
    acciones[accion]?.();
  }

  mostrarPestana(lenguaje) {
    this.pestanas.forEach((pestana) => {
      const activa = pestana.dataset.pestana === lenguaje;
      pestana.setAttribute('aria-selected', String(activa));
      pestana.tabIndex = activa ? 0 : -1;
    });

    LENGUAJES.forEach((clave) => {
      this.areas[clave].hidden = clave !== lenguaje;
    });
  }

  moverEntrePestanas(evento) {
    if (!['ArrowLeft', 'ArrowRight'].includes(evento.key)) return;

    const actual = this.pestanas.indexOf(evento.currentTarget);
    const siguiente = this.pestanas[(actual + 1) % this.pestanas.length];
    this.mostrarPestana(siguiente.dataset.pestana);
    siguiente.focus();
  }

  cambiarAncho(boton) {
    const ancho = boton.dataset.ancho ? Number(boton.dataset.ancho) : null;
    this.iframe.style.width = ancho ? `${ancho}px` : '100%';

    this.raiz.querySelectorAll('[data-ancho]').forEach((otroBoton) => {
      otroBoton.setAttribute('aria-pressed', String(otroBoton === boton));
    });
  }

  codigoActual() {
    return { html: this.areas.html.value, css: this.areas.css.value };
  }

  establecerCodigo({ html, css }) {
    this.areas.html.value = html;
    this.areas.css.value = css;
    return this.actualizarPrevia();
  }

  programarActualizacion() {
    clearTimeout(this.temporizador);
    this.temporizador = setTimeout(() => this.actualizarPrevia(), RETARDO_ACTUALIZACION_MS);
    this.guardarBorrador();
  }

  actualizarPrevia() {
    clearTimeout(this.temporizador);
    return cargarEnIframe(this.iframe, construirDocumento(this.codigoActual()));
  }

  guardarBorrador() {
    if (this.idEjercicio) Almacen.guardar(this.claveBorrador, this.codigoActual());
  }

  recuperarBorrador() {
    return this.idEjercicio ? Almacen.leer(this.claveBorrador, null) : null;
  }

  avisar(texto, tipo = 'info') {
    this.mensaje.textContent = texto;
    this.mensaje.className = `pg__mensaje pg__mensaje--${tipo}`;
  }

  reiniciar() {
    this.establecerCodigo(this.codigoInicial);
    if (this.idEjercicio) Almacen.borrar(this.claveBorrador);
    this.avisar('Código restaurado al original.');
  }

  async copiarCss() {
    try {
      await navigator.clipboard.writeText(this.areas.css.value);
      this.avisar('CSS copiado al portapapeles.');
    } catch {
      this.avisar('No se ha podido copiar. Selecciona el texto y usa Ctrl/Cmd + C.', 'error');
    }
  }

  mostrarSolucion(boton) {
    if (boton.dataset.confirmar !== 'si') {
      boton.dataset.confirmar = 'si';
      boton.textContent = '¿Lo has intentado? Pulsa otra vez';
      return;
    }

    delete boton.dataset.confirmar;
    boton.textContent = 'Ver solución';
    this.establecerCodigo(this.solucion);
    this.guardarBorrador();
    this.mostrarPestana('css');
    this.avisar('Esta es una posible solución. ¡Hay más formas de hacerlo! Pulsa «Comprobar» para verla validada.');
  }

  async comprobar() {
    const comprobacion = Comprobaciones.obtener(this.idEjercicio);
    if (!comprobacion) {
      this.avisar('Este ejercicio no tiene comprobación automática.', 'error');
      return;
    }

    this.avisar('Comprobando…');
    await this.actualizarPrevia();

    const limpiezas = [];
    try {
      const prueba = crearPrueba(this.iframe, this.codigoActual(), limpiezas);
      const { ok, mensaje } = await comprobacion(prueba);
      this.avisar(mensaje, ok ? 'ok' : 'error');

      if (ok) {
        Progreso.marcar(this.idEjercicio);
        this.marcarSiEstaHecho();
      }
    } catch (error) {
      console.error(error);
      this.avisar('No se ha podido comprobar. ¿Has cambiado el HTML? Prueba a reiniciar.', 'error');
    } finally {
      limpiezas.forEach((limpiar) => limpiar());
    }
  }

  marcarSiEstaHecho() {
    if (this.idEjercicio && Progreso.estaHecho(this.idEjercicio)) {
      this.raiz.closest('.ejercicio')?.classList.add('ejercicio--hecho');
    }
  }
}

document.querySelectorAll('.playground').forEach((raiz) => new Playground(raiz));
