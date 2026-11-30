# Apuntes interactivos de CSS3 · Lenguaje de Marcas

Web para repasar CSS3 practicando. Cada tema tiene una explicación breve, ejemplos que se editan en vivo (como en CodePen) y ejercicios con corrección automática.

| Tema | Archivo |
|------|---------|
| 1. Media queries | `media-queries.html` |
| 2. Efectos de texto | `texto.html` |
| 3. Efectos de cajas | `cajas.html` |
| 4. Transformaciones | `transformaciones.html` |
| 5. Transiciones | `transiciones.html` |
| 6. Animaciones | `animaciones.html` |

## Publicar en GitHub Pages

1. Crea un repositorio nuevo en GitHub (por ejemplo, `apuntes-css3`).
2. Sube todo el contenido de esta carpeta a la raíz del repositorio (incluido el archivo oculto `.nojekyll`).
3. En el repositorio, ve a **Settings → Pages**.
4. En **Source** elige **Deploy from a branch**, rama `main` y carpeta `/ (root)`. Pulsa **Save**.
5. En un par de minutos la web estará en `https://TU-USUARIO.github.io/apuntes-css3/`.

No hace falta instalar nada: son archivos HTML, CSS y JavaScript sin dependencias.

## Estructura

```
index.html              Portada con los temas y el progreso
*.html                  Un archivo por tema
css/estilos.css         Estilos del sitio
js/sitio.js             Lista de temas, menú, progreso y paginación
js/editor.js            Editor en vivo (pestañas HTML/CSS + vista previa)
js/comprobaciones.js    Corrección automática de cada ejercicio
```

## Cómo funciona el editor

Cualquier bloque con la clase `playground` se convierte en un editor:

```html
<div class="playground" data-altura="260" data-anchos>
  <script type="text/plain" data-lang="html">
    <p class="hola">Hola</p>
  </script>
  <script type="text/plain" data-lang="css">
    .hola { color: red; }
  </script>
</div>
```

| Atributo | Para qué sirve |
|----------|----------------|
| `data-altura="300"` | Alto del editor y de la vista previa, en píxeles. |
| `data-anchos` | Muestra los botones Móvil / Tablet / Escritorio (útil para media queries). |
| `data-pestana="html"` | Pestaña abierta al cargar (por defecto, CSS). |
| `data-ejercicio="id"` | Lo convierte en ejercicio: botones «Comprobar» y «Ver solución», y guarda el borrador. |

## Añadir un ejercicio nuevo

1. Copia un bloque `<article class="ejercicio">` de cualquier tema y cambia el `data-ejercicio` por un id nuevo (por ejemplo, `tx-4`).
2. Pon la solución dentro de `<script type="text/plain" data-solucion="css">`.
3. En `js/comprobaciones.js` registra su comprobación:

```js
Comprobaciones.registrar('tx-4', async (prueba) => {
  if (prueba.estilo('h1', 'text-transform') !== 'uppercase') {
    return mal('El título debe ir en mayúsculas.');
  }
  return bien();
});
```

4. Añade el id a la lista `ejercicios` del tema en `js/sitio.js` para que cuente en el progreso de la portada.

Herramientas disponibles dentro de una comprobación:

- `prueba.estilo(selector, propiedad)`: valor calculado por el navegador (por ejemplo, `'16px'` o `'rgb(0, 0, 0)'`).
- `prueba.css`: el CSS del alumnado en minúsculas y sin comentarios, para buscar con expresiones regulares (útil para `:hover`).
- `prueba.caja(selector)`: posición y tamaño del elemento.
- `await prueba.conAncho(400)`: la misma prueba con una pantalla de 400px (para media queries).

## Progreso del alumnado

El progreso y los borradores se guardan en el `localStorage` del navegador. No hay servidor ni cuentas: si alguien cambia de ordenador o borra los datos del navegador, empieza de cero.
