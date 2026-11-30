'use strict';

/* ==========================================================
   Datos del sitio, progreso del alumnado y navegación
   ========================================================== */

const TEMAS = [
  {
    id: 'media-queries',
    titulo: 'Media queries',
    archivo: 'media-queries.html',
    resumen: 'Diseños que se adaptan a móvil, tablet y escritorio.',
    ejercicios: ['mq-1', 'mq-2', 'mq-3'],
  },
  {
    id: 'texto',
    titulo: 'Efectos de texto',
    archivo: 'texto.html',
    resumen: 'Sombras, fuentes web, columnas y texto que no se desborda.',
    ejercicios: ['tx-1', 'tx-2', 'tx-3'],
  },
  {
    id: 'cajas',
    titulo: 'Efectos de cajas',
    archivo: 'cajas.html',
    resumen: 'Bordes redondeados, sombras, transparencias y degradados.',
    ejercicios: ['cj-1', 'cj-2', 'cj-3'],
  },
  {
    id: 'transformaciones',
    titulo: 'Transformaciones',
    archivo: 'transformaciones.html',
    resumen: 'Mover, girar, escalar e inclinar elementos en 2D y 3D.',
    ejercicios: ['tf-1', 'tf-2', 'tf-3'],
  },
  {
    id: 'transiciones',
    titulo: 'Transiciones',
    archivo: 'transiciones.html',
    resumen: 'Cambios suaves entre dos estados: hover, focus…',
    ejercicios: ['tr-1', 'tr-2', 'tr-3'],
  },
  {
    id: 'animaciones',
    titulo: 'Animaciones',
    archivo: 'animaciones.html',
    resumen: 'Movimiento por fotogramas clave con @keyframes.',
    ejercicios: ['an-1', 'an-2', 'an-3'],
  },
];

/* Guardado en el navegador. Si no está disponible, la web sigue funcionando sin guardar. */
const Almacen = {
  leer(clave, valorPorDefecto) {
    try {
      const valor = localStorage.getItem(clave);
      return valor === null ? valorPorDefecto : JSON.parse(valor);
    } catch {
      return valorPorDefecto;
    }
  },

  guardar(clave, valor) {
    try {
      localStorage.setItem(clave, JSON.stringify(valor));
    } catch {
      /* Sin almacenamiento disponible: no se guarda nada. */
    }
  },

  borrar(clave) {
    try {
      localStorage.removeItem(clave);
    } catch {
      /* Nada que borrar. */
    }
  },
};

const Progreso = {
  CLAVE: 'apuntes-css3:progreso',

  completados() {
    return new Set(Almacen.leer(this.CLAVE, []));
  },

  estaHecho(idEjercicio) {
    return this.completados().has(idEjercicio);
  },

  marcar(idEjercicio) {
    const completados = this.completados();
    completados.add(idEjercicio);
    Almacen.guardar(this.CLAVE, [...completados]);
  },

  hechosDelTema(tema) {
    const completados = this.completados();
    return tema.ejercicios.filter((id) => completados.has(id)).length;
  },
};

function pintarNavegacion() {
  const navegacion = document.querySelector('[data-navegacion]');
  if (!navegacion) return;

  const temaActual = document.body.dataset.tema;
  const enlaces = TEMAS.map((tema) => {
    const actual = tema.id === temaActual ? ' aria-current="page"' : '';
    return `<li><a href="${tema.archivo}"${actual}>${tema.titulo}</a></li>`;
  }).join('');

  navegacion.innerHTML = `<ul>${enlaces}</ul>`;
}

function pintarTarjetasDeTemas() {
  const lista = document.querySelector('[data-lista-temas]');
  if (!lista) return;

  lista.innerHTML = TEMAS.map((tema, posicion) => {
    const hechos = Progreso.hechosDelTema(tema);
    const total = tema.ejercicios.length;
    const porcentaje = Math.round((hechos / total) * 100);

    return `
      <li class="tarjeta-tema" data-tema="${tema.id}">
        <a href="${tema.archivo}">
          <span class="tarjeta-tema__numero">${String(posicion + 1).padStart(2, '0')}</span>
          <h3>${tema.titulo}</h3>
          <p>${tema.resumen}</p>
          <div class="progreso">
            Ejercicios superados: ${hechos} de ${total}
            <div class="progreso__barra" aria-hidden="true">
              <div class="progreso__relleno" style="width: ${porcentaje}%"></div>
            </div>
          </div>
        </a>
      </li>`;
  }).join('');
}

function pintarPaginacion() {
  const paginacion = document.querySelector('[data-paginacion]');
  if (!paginacion) return;

  const posicion = TEMAS.findIndex((tema) => tema.id === document.body.dataset.tema);
  const anterior = TEMAS[posicion - 1];
  const siguiente = TEMAS[posicion + 1];

  const enlaceAnterior = anterior
    ? `<a href="${anterior.archivo}"><small>← Anterior</small>${anterior.titulo}</a>`
    : '<a href="index.html"><small>← Volver</small>Portada</a>';
  const enlaceSiguiente = siguiente
    ? `<a class="paginacion__siguiente" href="${siguiente.archivo}"><small>Siguiente →</small>${siguiente.titulo}</a>`
    : '<a class="paginacion__siguiente" href="index.html"><small>¡Terminado! →</small>Portada</a>';

  paginacion.innerHTML = enlaceAnterior + enlaceSiguiente;
}

pintarNavegacion();
pintarTarjetasDeTemas();
pintarPaginacion();
