'use strict';

/* ==========================================================
   Comprobaciones automáticas de los ejercicios
   Cada comprobación recibe un objeto «prueba» y devuelve
   Verifica.bien() o Verifica.mal('mensaje con la pista').
   ========================================================== */

const Comprobaciones = (() => {
  const registro = new Map();
  return {
    registrar: (id, comprobacion) => registro.set(id, comprobacion),
    obtener: (id) => registro.get(id),
  };
})();

const Verifica = {
  bien: (mensaje = '¡Genial! Ejercicio superado 🎉') => ({ ok: true, mensaje }),
  mal: (mensaje) => ({ ok: false, mensaje }),

  /* Quita comentarios, junta espacios y pasa a minúsculas para buscar con facilidad */
  normalizarCss: (css) => css.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\s+/g, ' ').toLowerCase(),

  /* «0.3s, 1s» → 1 (el navegador siempre devuelve segundos) */
  segundos: (valor) => Math.max(...String(valor).split(',').map(parseFloat)),

  casiIgual: (a, b, margen = 0.01) => Math.abs(a - b) <= margen,

  /* Cuenta capas separadas por comas, ignorando las comas de rgb(…) */
  contarCapas: (valor) => (valor && valor !== 'none' ? valor.split(/,(?![^(]*\))/).length : 0),

  contarColumnasGrid: (valor) => (valor && valor !== 'none' ? valor.trim().split(/\s+/).length : 0),

  anguloDeGiro(transform) {
    const matriz = transform && transform.match(/matrix\(([^)]+)\)/);
    if (!matriz) return 0;
    const [a, b] = matriz[1].split(',').map(Number);
    return Math.round((Math.atan2(b, a) * 180) / Math.PI);
  },

  /* Devuelve el texto completo de @keyframes nombre { … } */
  bloqueKeyframes(cssNormalizado, nombre) {
    const nombreSeguro = nombre.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const inicio = cssNormalizado.search(new RegExp(`@keyframes\\s+${nombreSeguro}\\s*\\{`));
    if (inicio === -1) return '';

    let profundidad = 0;
    for (let i = cssNormalizado.indexOf('{', inicio); i < cssNormalizado.length; i += 1) {
      if (cssNormalizado[i] === '{') profundidad += 1;
      if (cssNormalizado[i] === '}') profundidad -= 1;
      if (profundidad === 0) return cssNormalizado.slice(inicio, i + 1);
    }
    return cssNormalizado.slice(inicio);
  },

  /* Mensaje si falta alguno de los elementos del HTML original */
  faltaAlguno(prueba, selectores) {
    const ausente = selectores.find((selector) => !prueba.elemento(selector));
    return ausente ? Verifica.mal(`No encuentro el elemento ${ausente}. ¿Has cambiado el HTML? Pulsa «Reiniciar».`) : null;
  },
};

async function crearIframeDePrueba(ancho, codigo, limpiezas) {
  const iframe = document.createElement('iframe');
  iframe.setAttribute('sandbox', 'allow-same-origin');
  iframe.setAttribute('aria-hidden', 'true');
  iframe.tabIndex = -1;
  Object.assign(iframe.style, {
    position: 'absolute', left: '-10000px', top: '0', width: `${ancho}px`, height: '600px', border: '0',
  });

  document.body.append(iframe);
  limpiezas.push(() => iframe.remove());
  await cargarEnIframe(iframe, construirDocumento(codigo));
  return iframe;
}

function crearPrueba(iframe, codigo, limpiezas) {
  const documento = iframe.contentDocument;
  const ventana = iframe.contentWindow;

  return {
    html: codigo.html,
    css: Verifica.normalizarCss(codigo.css),
    elemento: (selector) => documento.querySelector(selector),
    caja: (selector) => documento.querySelector(selector)?.getBoundingClientRect() ?? null,
    estilo(selector, propiedad) {
      const elemento = documento.querySelector(selector);
      return elemento ? ventana.getComputedStyle(elemento).getPropertyValue(propiedad).trim() : '';
    },
    async conAncho(ancho) {
      const iframePrueba = await crearIframeDePrueba(ancho, codigo, limpiezas);
      return crearPrueba(iframePrueba, codigo, limpiezas);
    },
  };
}

const { bien, mal } = Verifica;

/* ---------------- Media queries ---------------- */

Comprobaciones.registrar('mq-1', async (prueba) => {
  if (!/@media[^{]*min-width\s*:\s*768px/.test(prueba.css)) {
    return mal('Falta una media query con la condición (min-width: 768px).');
  }
  const fondoEstrecho = (await prueba.conAncho(700)).estilo('body', 'background-color');
  const fondoAncho = (await prueba.conAncho(800)).estilo('body', 'background-color');
  if (fondoEstrecho === fondoAncho) {
    return mal('El fondo de body es igual con 700px y con 800px. Cambia background-color dentro de la media query.');
  }
  return bien();
});

Comprobaciones.registrar('mq-2', async (prueba) => {
  const falta = Verifica.faltaAlguno(prueba, ['.tarjetas']);
  if (falta) return falta;

  const columnasCon = async (ancho) => Verifica.contarColumnasGrid(
    (await prueba.conAncho(ancho)).estilo('.tarjetas', 'grid-template-columns'),
  );
  const [movil, tablet, escritorio] = [await columnasCon(400), await columnasCon(700), await columnasCon(1100)];

  if (movil !== 1) return mal(`Con 400px debería haber 1 columna y hay ${movil}.`);
  if (tablet !== 2) return mal(`Con 700px (a partir de 600px) debería haber 2 columnas y hay ${tablet}.`);
  if (escritorio !== 3) return mal(`Con 1100px (a partir de 992px) debería haber 3 columnas y hay ${escritorio}.`);
  return bien();
});

Comprobaciones.registrar('mq-3', async (prueba) => {
  const falta = Verifica.faltaAlguno(prueba, ['.menu-escritorio', '.boton-menu']);
  if (falta) return falta;

  const movil = await prueba.conAncho(400);
  const escritorio = await prueba.conAncho(800);

  if (movil.estilo('.menu-escritorio', 'display') !== 'none') return mal('En móvil (400px) el menú .menu-escritorio debe estar oculto.');
  if (escritorio.estilo('.menu-escritorio', 'display') === 'none') return mal('En escritorio (800px) el menú .menu-escritorio debe verse.');
  if (movil.estilo('.boton-menu', 'display') === 'none') return mal('En móvil (400px) el botón ☰ debe verse.');
  if (escritorio.estilo('.boton-menu', 'display') !== 'none') return mal('En escritorio (800px) el botón ☰ debe estar oculto.');
  return bien();
});

/* ---------------- Efectos de texto ---------------- */

Comprobaciones.registrar('tx-1', async (prueba) => {
  const falta = Verifica.faltaAlguno(prueba, ['h1']);
  if (falta) return falta;

  const capas = Verifica.contarCapas(prueba.estilo('h1', 'text-shadow'));
  if (capas === 0) return mal('El h1 todavía no tiene text-shadow.');
  if (capas < 2) return mal('¡Vas bien! Ahora añade una segunda sombra separada por una coma.');
  return bien();
});

Comprobaciones.registrar('tx-2', async (prueba) => {
  const falta = Verifica.faltaAlguno(prueba, ['.resumen']);
  if (falta) return falta;

  if (prueba.estilo('.resumen', 'white-space') !== 'nowrap') return mal('Falta white-space: nowrap para que el texto quede en una línea.');
  if (prueba.estilo('.resumen', 'overflow-x') !== 'hidden') return mal('Falta overflow: hidden para esconder lo que sobra.');
  if (prueba.estilo('.resumen', 'text-overflow') !== 'ellipsis') return mal('Falta text-overflow: ellipsis para mostrar los puntos suspensivos.');
  return bien();
});

Comprobaciones.registrar('tx-3', async (prueba) => {
  const falta = Verifica.faltaAlguno(prueba, ['.articulo']);
  if (falta) return falta;

  if (prueba.estilo('.articulo', 'column-count') !== '2') return mal('El artículo debe tener column-count: 2.');
  if (prueba.estilo('.articulo', 'column-gap') !== '32px') return mal('La separación entre columnas (column-gap) debe ser 2rem.');
  if (prueba.estilo('.articulo', 'column-rule-style') === 'none') return mal('Falta la línea separadora: usa column-rule.');
  return bien();
});

/* ---------------- Efectos de cajas ---------------- */

Comprobaciones.registrar('cj-1', async (prueba) => {
  const falta = Verifica.faltaAlguno(prueba, ['.tarjeta', '.avatar']);
  if (falta) return falta;

  const esquinas = ['top-left', 'top-right', 'bottom-left', 'bottom-right']
    .map((esquina) => prueba.estilo('.tarjeta', `border-${esquina}-radius`));
  if (esquinas.some((radio) => radio !== '16px')) return mal('Las cuatro esquinas de .tarjeta deben tener 16px de border-radius.');
  if (prueba.estilo('.avatar', 'border-top-left-radius') !== '50%') return mal('La imagen .avatar debe ser un círculo: border-radius: 50%.');
  return bien();
});

Comprobaciones.registrar('cj-2', async (prueba) => {
  const falta = Verifica.faltaAlguno(prueba, ['.tarjeta', '.campo']);
  if (falta) return falta;

  const sombraTarjeta = prueba.estilo('.tarjeta', 'box-shadow');
  if (sombraTarjeta === 'none') return mal('La .tarjeta todavía no tiene box-shadow.');
  if (sombraTarjeta.includes('inset')) return mal('La sombra de .tarjeta debe ser exterior (sin inset).');
  if (!prueba.estilo('.campo', 'box-shadow').includes('inset')) return mal('El .campo necesita una sombra interior: añade la palabra inset.');
  return bien();
});

Comprobaciones.registrar('cj-3', async (prueba) => {
  const falta = Verifica.faltaAlguno(prueba, ['.cabecera', '.velo']);
  if (falta) return falta;

  if (!prueba.estilo('.cabecera', 'background-image').includes('linear-gradient')) {
    return mal('La .cabecera necesita un fondo con linear-gradient().');
  }
  const colorVelo = prueba.estilo('.velo', 'background-color').match(/rgba?\(([^)]+)\)/);
  const opacidad = colorVelo ? Number(colorVelo[1].split(',')[3] ?? 1) : 1;
  if (!(opacidad > 0 && opacidad < 1)) return mal('El fondo de .velo debe ser semitransparente: usa rgba() con un valor entre 0 y 1.');
  if (prueba.estilo('.velo', 'opacity') !== '1') return mal('No uses opacity en .velo: haría transparente también el texto. Usa rgba().');
  return bien();
});

/* ---------------- Transformaciones ---------------- */

Comprobaciones.registrar('tf-1', async (prueba) => {
  const falta = Verifica.faltaAlguno(prueba, ['.caja']);
  if (falta) return falta;

  const angulo = Verifica.anguloDeGiro(prueba.estilo('.caja', 'transform'));
  if (angulo === 0) return mal('La .caja todavía no está girada. Usa transform: rotate(…).');
  if (angulo !== 45) return mal(`La caja está girada ${angulo}° y debería estar a 45°.`);
  return bien();
});

Comprobaciones.registrar('tf-2', async (prueba) => {
  if (!/\.boton:hover[^{]*\{[^}]*scale\s*[:(]\s*1\.2/.test(prueba.css)) {
    return mal('Falta una regla .boton:hover que aplique scale(1.2).');
  }
  if (!/\.boton:hover[^{]*\{[^}]*rotate\s*[:(]\s*-?\d/.test(prueba.css)) {
    return mal('¡Casi! Añade también un pequeño rotate(…) en el mismo transform del hover.');
  }
  return bien();
});

Comprobaciones.registrar('tf-3', async (prueba) => {
  const falta = Verifica.faltaAlguno(prueba, ['.escenario', '.centro']);
  if (falta) return falta;

  const escenario = prueba.caja('.escenario');
  const centro = prueba.caja('.centro');
  const desfaseX = Math.abs((escenario.left + escenario.width / 2) - (centro.left + centro.width / 2));
  const desfaseY = Math.abs((escenario.top + escenario.height / 2) - (centro.top + centro.height / 2));

  if (prueba.estilo('.centro', 'transform') === 'none') return mal('Usa transform: translate(…) en .centro.');
  if (desfaseX > 1.5 || desfaseY > 1.5) return mal('Todavía no está centrado. Pista: desplázalo -50% en ambos ejes.');
  return bien();
});

/* ---------------- Transiciones ---------------- */

Comprobaciones.registrar('tr-1', async (prueba) => {
  const falta = Verifica.faltaAlguno(prueba, ['.boton']);
  if (falta) return falta;

  if (!/\.boton:hover[^{]*\{[^}]*background/.test(prueba.css)) return mal('Falta la regla .boton:hover que cambie el color de fondo.');
  const duracion = Verifica.segundos(prueba.estilo('.boton', 'transition-duration'));
  if (duracion === 0) return mal('Falta la transición. Ponla en .boton (no en :hover) para que funcione al entrar y al salir.');
  if (!Verifica.casiIgual(duracion, 0.3)) return mal(`La transición dura ${duracion}s y debería durar 0.3s.`);
  return bien();
});

Comprobaciones.registrar('tr-2', async (prueba) => {
  const falta = Verifica.faltaAlguno(prueba, ['.caja']);
  if (falta) return falta;

  if (prueba.estilo('.caja', 'transition-timing-function') !== 'ease-in-out') return mal('La función de tiempo debe ser ease-in-out.');
  if (!Verifica.casiIgual(Verifica.segundos(prueba.estilo('.caja', 'transition-delay')), 0.2)) return mal('Añade un retardo (delay) de 0.2s.');
  if (Verifica.segundos(prueba.estilo('.caja', 'transition-duration')) === 0) return mal('Falta indicar la duración de la transición.');
  return bien();
});

Comprobaciones.registrar('tr-3', async (prueba) => {
  const falta = Verifica.faltaAlguno(prueba, ['.pista', '.barra']);
  if (falta) return falta;

  if (!/\.pista:hover\s+\.barra[^{]*\{[^}]*width/.test(prueba.css)) return mal('Falta la regla .pista:hover .barra que cambie el width.');
  const propiedad = prueba.estilo('.barra', 'transition-property');
  if (!/\bwidth\b|\ball\b/.test(propiedad)) return mal('La transición de .barra debe afectar a la propiedad width.');
  if (!Verifica.casiIgual(Verifica.segundos(prueba.estilo('.barra', 'transition-duration')), 1)) return mal('La transición debe durar 1s.');
  return bien();
});

/* ---------------- Animaciones ---------------- */

function comprobarKeyframes(prueba, selector, patron, mensajeContenido) {
  const nombre = prueba.estilo(selector, 'animation-name');
  if (!nombre || nombre === 'none') return mal(`${selector} todavía no tiene animation-name.`);

  const bloque = Verifica.bloqueKeyframes(prueba.css, nombre);
  if (!bloque) return mal(`No encuentro @keyframes ${nombre}. ¿Coincide el nombre?`);
  if (!patron.test(bloque)) return mal(mensajeContenido);
  return null;
}

Comprobaciones.registrar('an-1', async (prueba) => {
  const falta = Verifica.faltaAlguno(prueba, ['.corazon']);
  if (falta) return falta;

  const errorKeyframes = comprobarKeyframes(prueba, '.corazon', /scale/, 'Los @keyframes deben cambiar el tamaño con scale.');
  if (errorKeyframes) return errorKeyframes;
  if (prueba.estilo('.corazon', 'animation-iteration-count') !== 'infinite') return mal('El latido debe repetirse siempre: infinite.');
  return bien();
});

Comprobaciones.registrar('an-2', async (prueba) => {
  const falta = Verifica.faltaAlguno(prueba, ['.cargador']);
  if (falta) return falta;

  const errorKeyframes = comprobarKeyframes(prueba, '.cargador', /360deg|1turn/, 'Los @keyframes deben girar una vuelta completa (360deg).');
  if (errorKeyframes) return errorKeyframes;
  if (!Verifica.casiIgual(Verifica.segundos(prueba.estilo('.cargador', 'animation-duration')), 1)) return mal('Cada vuelta debe durar 1s.');
  if (prueba.estilo('.cargador', 'animation-timing-function') !== 'linear') return mal('Usa linear para que gire a velocidad constante.');
  if (prueba.estilo('.cargador', 'animation-iteration-count') !== 'infinite') return mal('Debe girar sin parar: infinite.');
  return bien();
});

Comprobaciones.registrar('an-3', async (prueba) => {
  const falta = Verifica.faltaAlguno(prueba, ['.aviso']);
  if (falta) return falta;

  const errorKeyframes = comprobarKeyframes(prueba, '.aviso', /opacity/, 'Los @keyframes deben cambiar la opacity.');
  if (errorKeyframes) return errorKeyframes;
  if (!Verifica.casiIgual(Verifica.segundos(prueba.estilo('.aviso', 'animation-duration')), 0.8)) return mal('La animación debe durar 0.8s.');
  if (!Verifica.casiIgual(Verifica.segundos(prueba.estilo('.aviso', 'animation-delay')), 1)) return mal('Debe esperar 1s antes de empezar (delay).');
  if (!['forwards', 'both'].includes(prueba.estilo('.aviso', 'animation-fill-mode'))) {
    return mal('Al terminar vuelve a desaparecer. Usa animation-fill-mode: forwards.');
  }
  return bien();
});
