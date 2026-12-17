# Informe del proyecto: carta web de Delicious Food Express

**Fecha del análisis:** 16 de diciembre de 2026
**Para quién es:** el asistente que planeará un panel de administrador.

**Objetivo del panel:** que la clienta, que no sabe programar, pueda cambiar desde su teléfono las imágenes, nombres, descripciones y precios de los productos, y agregar o quitar productos sin tocar el código.

## Lo más importante

1. **No hay base de datos ni archivo de datos.** Los productos están escritos a mano dentro de `index.html`, como etiquetas HTML.
2. **Es una página estática en GitHub Pages.** No hay servidor propio, así que hoy no existe dónde guardar cambios ni dónde iniciar sesión.
3. **El HTML es la fuente de datos del carrito.** `carrito.js` lee nombres y precios de las tarjetas. Si se cambia la forma de las tarjetas, se puede romper el carrito.
4. **La versión publicada no es la que describe este informe.** En línea hay una versión anterior, sin carrito. La nueva está solo en un computador: casi todo sin commit y nada subido (ver sección 9).

---

## 1. Qué es la página y qué secciones tiene

Es la carta digital de un restaurante de comida rápida de Medellín, Colombia. El cliente ve los productos, arma un pedido y lo envía por WhatsApp. Es una sola página, en español y con precios en pesos colombianos. No hay pagos en línea ni cuentas de usuario.

De arriba hacia abajo contiene: portada, barra fija de categorías, buscador, carta y sección "Visítanos". Además tiene tres botones flotantes (ubicación, WhatsApp y carrito), una ventana de detalle de producto y un panel lateral de pedido.

| Orden | `id` de la sección | Título | Tarjetas |
|---|---|---|---|
| 1 | `entradas` | Entradas | 4 |
| 2 | `hamburguesas` | Hamburguesas | 11 |
| 3 | `perros` | Perros Calientes | 5 (3 se piden; 2 son de referencia) |
| 4 | `pepitos` | Pepitos | 2 |
| 5 | `picadas` | Picadas | 2 |
| 6 | `chuzos` | Planchas o Chuzos (2 unid) | 7 |
| 7 | `salchipapas` | Salchipapas | 4 |
| 8 | `especiales` | Sándwich Club House | 1 |
| 9 | `chilon-papa-ranch` | Chilón y Papa Ranch | 2 |
| 10 | `maicito` | Maicito | 2 |
| 11 | `burrito` | Burrito | 2 |
| 12 | `infantil` | Menú Infantil | 3 |
| 13 | `pizzas` | Pizzas | 9 |
| 14 | `bebidas` | Bebidas (6 grupos) | 34 |
| 15 | `postres` | Postres | 1 (no se pide; abre una consulta por WhatsApp) |
| 16 | `visitanos` | Visítanos | 0 (dirección y "Cómo llegar") |

La barra de navegación tiene 12 botones: las secciones 8 a 11 comparten "Especiales" y "Visítanos" no tiene botón.

## 2. Tecnologías, librerías y servicios externos

- **HTML, CSS y JavaScript puros.** Sin framework, sin `package.json`, sin dependencias instaladas y sin compilación.
- **Scripts clásicos** con `defer`, en este orden obligatorio: `config.js`, `carrito.js`, `main.js`. No son módulos ES: comparten variables globales. Gracias a eso, la página también funciona al abrir `index.html` directamente desde una carpeta.

| Servicio externo | Uso |
|---|---|
| GitHub Pages | Alojamiento |
| Google Fonts | Tipografía Archivo |
| cdnjs | Íconos Font Awesome 6.0.0 |
| WhatsApp (`wa.me`) | Recibir pedidos y consultas |
| Google Maps | Enlace a la ubicación |

No se encontraron analítica, API propia, formularios enviados a terceros ni claves o tokens en el código.

## 3. Estructura de carpetas

```text
deliciousFood/
├── index.html     68 KB   Todo el contenido: productos, textos, ventana y panel de pedido
├── config.js       3 KB   WhatsApp, ubicación, salsas, adiciones, sugerencias, formas de pago
├── carrito.js     18 KB   Lee los productos del HTML, carrito, formulario y mensaje de WhatsApp
├── main.js        17 KB   Imágenes, navegación, buscador y ventana de producto
├── style.css      34 KB   Diseño principal
├── navidad.css    24 KB   Tema navideño; se apaga quitando class="navidad" de <body>
└── img/                   66 imágenes
```

## 4. Dónde están guardados los productos

**En `index.html`**, entre las líneas 85 y 900 aproximadamente.

### Cantidades

- **15 secciones de carta**, más "Visítanos".
- **89 tarjetas** en total:
  - **86 productos que se pueden pedir:** 52 platos y 34 bebidas.
  - 3 informativas: perro Tipo I, perro Tipo II y Postre del Día.
- **1 producto extra** que vive en `config.js`: "Papitas con queso mozzarella". Solo aparece como sugerencia antes de enviar el pedido.
- **6 productos sin precio definido:** las 4 entradas, Mini Burger y Mini Hot Dog. El carrito los muestra como "Por confirmar" y no los suma.

### Ejemplo 1: producto simple

```html
<article class="product-card">
    <div class="photo-frame"><img src="img/burger_hawaiana.webp" alt="Burger Hawaiana" width="600" height="600" loading="lazy" decoding="async"></div>
    <div class="details">
        <h3><button type="button" class="card-btn" aria-haspopup="dialog">Burger Hawaiana</button></h3>
        <p class="desc">Carne de croqueta y piña en almíbar.</p>
        <span class="price">$26.900</span>
    </div>
</article>
```

### Ejemplo 2: producto con opciones de distinto precio

Los precios aparecen **dos veces**: en los atributos `data-price-N`, que usa el carrito, y en el texto visible.

```html
<article class="pizza-card"
    data-title="Pizza Clásica"
    data-label-1="Pequeña (4 porciones)" data-price-1="$34.500"
    data-label-2="Grande (8 porciones)" data-price-2="$53.000"
    data-label-3="Familiar (12 porciones)" data-price-3="$75.000">
    <div class="pizza-info">
        <h3><button type="button" class="card-btn" aria-haspopup="dialog">Clásica</button></h3>
        <p>Queso Mozzarella y Jamón.</p>
    </div>
    <div class="pizza-price-box">
        <div class="size-option"><span class="label">Pequeña<br>(4 porciones)</span><span class="value">$34.500</span></div>
        <!-- Grande y Familiar siguen el mismo formato -->
    </div>
</article>
```

### Formatos de tarjeta que existen hoy

| Clase | Se usa en | Foto |
|---|---|---|
| `product-card` | La mayoría de los platos (con variantes `--vertical` y `--highlight`) | Sí |
| `pizza-card` | Pizzas | No |
| `mini-card` | Los 3 perros que se piden | No |
| `reference-card` | Perro Tipo I y Tipo II (informativas) | Sí |
| `flavor-tag`, `drink-item` | Bebidas | No; usan un ícono |

### Atributos de datos

| Atributo | Significado |
|---|---|
| `data-title`, `data-desc` | Nombre y descripción, si difieren del texto visible |
| `data-label-N`, `data-price-N` | Opciones numeradas desde 1; si falta el precio, se usa el de la tarjeta |
| `data-elige`, `data-elige-de` | "Elige 2 de esta lista" (solo Burger Mixta) |
| `data-iconos` | Íconos de la ilustración cuando falta la foto |
| `data-consulta` | No se agrega al carrito; abre WhatsApp con ese texto (Postre del Día) |

### Campos que necesitaría un modelo de datos

Identificador estable (hoy no existe), sección, orden, nombre, descripción, precio (puede faltar), foto, opciones con precio, regla "elige N de una lista", tipo de tarjeta, grupo e ícono en el caso de las bebidas, y etiquetas especiales como "PICANTE" o "★ 4 PROTEÍNAS EN 1 ★". Hoy no hay un estado "agotado" u "oculto". Las salsas y adiciones no pertenecen al producto: se asignan por sección en `config.js`.

## 5. Cómo se muestran en pantalla

El navegador muestra directamente el HTML; **JavaScript no genera las tarjetas**. Al cargar, los scripts las leen y les agregan funciones.

**1. `carrito.js` (desde la línea 36) convierte cada tarjeta en un objeto.** Versión resumida:

```js
const leerProducto = (item) => {
    const { dataset } = item;
    const seccion = item.closest('.category-block').id;
    const precio = leerPrecio(item.querySelector('.price')?.textContent);
    // ...recorre data-label-1, data-label-2...
    return {
        nombre: dataset.title || limpiar((item.querySelector('h3') || item).textContent),
        descripcion: dataset.desc || /* texto de .desc */,
        precio, opciones, elige, eligeDe, salsas, adiciones, esBebida,
    };
};
```

**2. Se arman dos índices (líneas 65 a 73).** La clave del catálogo es **el nombre del producto**:

```js
const catalogo = new Map();      // nombre -> producto
const productoDe = new Map();    // tarjeta HTML -> producto

document.querySelectorAll('.product-card, .pizza-card, .mini-card, .drink-item, .flavor-tag').forEach((item) => {
    if (item.hasAttribute('data-consulta')) return;
    const producto = leerProducto(item);
    catalogo.set(producto.nombre, producto);
    productoDe.set(item, producto);
});
```

**3. `main.js` activa la interfaz (líneas 379 a 381):**

```js
initScrollSpy();  // Resalta la categoría visible
initBuscador();   // Filtra tarjetas por nombre, descripción o categoría
initModal();      // Ventana de detalle y botones "Agregar"
```

Todo esto ocurre **una sola vez, al cargar la página**. Si un panel hiciera que las tarjetas se generen desde datos, tendrían que existir antes de que se ejecute `carrito.js`, o habría que reorganizar el arranque.

## 6. Imágenes

Están todas en `img/`, sin subcarpetas.

| Formato | Archivos | Peso total | Peso por archivo |
|---|---|---|---|
| WebP | 32 | 1,4 MB | 13 a 75 KB |
| JPEG y JPG | 34 | 3,3 MB | 30 a 148 KB |

- Casi todas son cuadradas, de 600 × 600 píxeles. Algunas van de 469 a 840 píxeles. El logo mide 266 × 266 y el fondo de portada 714 × 1280.
- La versión nueva usa los WebP. Los `.jpeg` son los originales y **la versión publicada todavía los usa**, así que no conviene borrarlos antes de publicar la nueva.
- Hay 37 archivos que la versión nueva no usa: 33 `.jpeg` y 4 `.webp`.
- Los nombres se escribieron a mano, por ejemplo `burger_carne.webp`. No hay proceso automático para subir, recortar o comprimir.

**Faltan 12 fotos** que el HTML ya menciona: `nachos_duo`, `bastones_queso`, `dip_pimenton`, `chori_bocados`, `burger_ranchera`, `burger_pollo`, `burger_mixta`, `burger_junior`, `picada_cerdo`, `chuzo_res`, `mini_burger` y `mini_hot_dog`, todas `.jpeg`. Mientras tanto se muestra una ilustración. Si se sube el archivo con ese nombre, la foto aparece sola.

Algunas fotos se repiten en dos productos: Salchipapa Especial y Mini Especial, Maicito y Maicito Mini, Burrito y Burrito Mini, Salchipapa Mini y Mini Salchipapa.

## 7. Otros datos que la clienta podría querer cambiar

| Dato | Dónde está | Observación |
|---|---|---|
| Número de WhatsApp | `config.js`, `whatsapp` | También está en un enlace de `index.html`, pero JavaScript lo reemplaza |
| Enlace de Google Maps | `config.js`, `ubicacion` | Lo usan la burbuja y "Cómo llegar" |
| Dirección escrita | `index.html`, sección `visitanos` | Calle 58 #29-44, Villa Hermosa, Medellín |
| **Horario** | **No existe en la página** | La clienta aún no lo ha enviado |
| Salsas | `config.js`, `salsas` | Dos listas, asignadas por sección |
| Adiciones y combos | `config.js`, `adiciones` | Papas $7.500; combo infantil $10.000 |
| Bebidas sugeridas | `config.js`, `bebidasSugeridas` | Se enlazan por nombre exacto y opción |
| Formas de pago | `config.js`, `formasDePago` | Efectivo y Transferencia |
| Promoción de papas | `index.html`, línea 126 | El precio se repite en `config.js` |
| Aviso del combo infantil | `index.html`, línea 616 | El precio se repite en `config.js` |
| Precio general de los jugos | `index.html`, líneas 789 y 794 | Se repite en cada sabor |
| Adicionales de pizza | `index.html`, línea 772 | Solo texto; no se pueden agregar al pedido |
| Descripción de cada sección | `index.html`, clase `cat-desc` | |
| Avisos de postre y cumpleaños | `index.html`, línea 865 | |
| Nombre y lema de la portada | `index.html`, encabezado | |
| Tema navideño | `index.html`, `<body class="navidad">` | Quitar la clase lo apaga |
| Título y descripción para Google y redes | `index.html`, `<head>` | |

## 8. Pedidos, carrito, WhatsApp y formularios

**No hay base de datos y los pedidos no quedan guardados en ningún sistema del negocio.** Solo llegan como mensaje de WhatsApp.

1. El cliente toca "Agregar". Si hay tamaños, salsas, proteínas o adiciones, se abre una ventana para elegir; si no, se agrega directamente.
2. El carrito se guarda en el navegador del cliente (`localStorage`, clave `deliciousfood-carrito`). Se guardan nombre, opciones y cantidad, **no los precios**: se leen siempre de la carta actual.
3. El panel de pedido tiene cuatro pasos: carrito, datos, sugerencias y confirmación.
4. El formulario pide el tipo de pedido (domicilio, recoger o comer en el local) y, según el caso, nombre, teléfono, dirección, mesa, forma de pago y notas. Se valida en el navegador y no se envía a ningún servidor.
5. Se arma un texto y se abre `https://wa.me/<número>?text=<pedido>`. **El cliente debe presionar "enviar" en WhatsApp.**

El total no incluye el domicilio. Al cargar la página se descartan del carrito los productos u opciones que ya no existan en la carta.

## 9. Cómo se publica

- **Repositorio:** `deliciousfoodmed/deliciousfoodmed.github.io`, **público**.
- **Dirección:** https://deliciousfoodmed.github.io/
- **Rama:** la página en línea es idéntica al `index.html` de `main`. Por eso todo indica que GitHub Pages publica desde la raíz de `main`. No se pudo ver la configuración del repositorio para confirmarlo.
- **Compilación:** no se encontró ninguna, ni flujos de GitHub Actions propios. Para publicar basta con subir cambios a `main`.
- **Caché:** GitHub Pages indica 10 minutos, así que un cambio puede tardar en verse.
- **Dominio propio:** no hay archivo `CNAME`.

### Estado actual

| Versión | Dónde está | Qué contiene |
|---|---|---|
| Publicada | `main`, mayo de 2026 | `index.html`, `main.js`, `style.css` y 34 imágenes JPEG/JPG. Sin carrito |
| Mejoras técnicas | Rama local `carta-nueva`, 1 commit sin subir | Imágenes WebP y accesibilidad |
| **La que describe este informe** | Archivos locales **sin commit** | Carrito, precios nuevos, bebidas con precio, salsas, "Visítanos" y tema navideño |

`carrito.js`, `config.js` y `navidad.css` ni siquiera están registrados en git. **Conviene hacer un commit antes de empezar el panel**, porque hoy no hay respaldo.

## 10. Problemas que dificultarían agregar el panel

### Estructurales

1. **Los datos están mezclados con el diseño.** Un panel tendría que modificar HTML, algo frágil. Lo razonable es pasar primero los productos a datos estructurados (por ejemplo, JSON) y generar las tarjetas desde ahí.
2. **No hay servidor ni inicio de sesión.** GitHub Pages solo entrega archivos. Guardar cambios exige un servicio adicional.
3. **Riesgo de seguridad.** El repositorio es público y todo el JavaScript es visible. Una clave de GitHub o una contraseña escrita en el código quedaría expuesta. El permiso para guardar debe validarse fuera del navegador.

### De datos

4. **No hay identificadores.** El nombre funciona como clave:
   - Si se renombra un producto, desaparece de los carritos ya guardados.
   - Si se renombra una bebida sugerida, deja de sugerirse, sin avisar.
   - Dos productos con el mismo nombre se confundirían en el carrito. Hoy no hay nombres repetidos.
5. **Precios duplicados** en pizzas, picadas, jugos, gaseosas, Sándwich Club House, promoción de papas y combo infantil. El Burrito también repite su precio dentro de la descripción. Cambiar solo uno dejaría la carta y el carrito con valores distintos.
6. **Los precios son texto** (`"$26.900"`) en el HTML y números (`7500`) en `config.js`.
7. **Un mismo producto aparece dos veces:** "Salchipapa Mini" y "Mini Salchipapa" son el mismo producto, según se confirmó, y se editan por separado.
8. **Hay varios formatos de tarjeta** y casos especiales como la Burger Mixta, los perros por tipo y el Postre del Día. Un formulario único no los cubre sin reglas adicionales.

### De diseño

9. **Parte del diseño depende del `id` y del orden de las secciones.** `style.css` fija columnas por `id`, y `navidad.css` asigna colores por posición. Editar productos no lo afecta; agregar, quitar o mover **categorías**, sí.
10. **Salsas y adiciones dependen del `id` de la sección.** Una categoría nueva no las tendría hasta agregarla en `config.js`.

### De imágenes

11. **No hay proceso de subida.** Las fotos de un teléfono suelen pesar varios megas; habría que recortarlas a cuadrado, reducirlas y comprimirlas. Si se reemplaza una foto con el mismo nombre de archivo, la caché puede seguir mostrando la anterior por un rato.

### Otros puntos para el plan

12. **Generar las tarjetas con JavaScript** haría que el contenido ya no esté en el HTML inicial. Podría afectar a los buscadores y a la primera carga. Generar el HTML al publicar lo evita, pero agrega un proceso que hoy no existe.
13. **Cargar un JSON con `fetch`** no funciona al abrir `index.html` desde una carpeta; haría falta un servidor local para probar.
14. **No hay pruebas automáticas en el proyecto** que avisen si un cambio daña el carrito.
15. **Los textos que escriba la clienta** deben insertarse como texto y no como HTML, para no romper la página ni abrir un hueco de seguridad. El código actual ya lo hace así en la ventana y el carrito.

## Lo que no se pudo confirmar

- La configuración exacta de GitHub Pages.
- Quién tiene acceso a la cuenta de GitHub `deliciousfoodmed`.
- El correo de la persona que usaría el panel, y si sería una sola o varias.
- Cada cuánto se harían cambios, y si deben verse al instante o pueden tardar unos minutos.
- El presupuesto mensual disponible, si hiciera falta un servicio de pago.
- Si la clienta también necesitará crear o reordenar categorías, o solo productos.
