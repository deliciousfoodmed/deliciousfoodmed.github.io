// Carta: lee data/productos.json y dibuja las tarjetas en index.html.
// Se carga después de carrito.js (usa sus utilidades) y antes de main.js, que lo pone en marcha.
//
// El archivo tiene una lista de productos por categoría. En index.html, cada
// <template data-categoria="..." data-tarjeta="..."> marca dónde va una categoría y con qué tipo de tarjeta.
// Los textos se insertan siempre como texto, nunca como HTML.

const fichaDe = new Map(); // tarjeta HTML -> datos del producto

// --- 1. LEER LOS DATOS ---
// El archivo se edita desde un panel (Pages CMS) o a mano: todo se revisa antes de usarlo,
// para que un dato vacío o mal escrito no dañe la página.
const PRECIO_MINIMO = 500; // Igual que en .pages.yml: un precio menor es un error al escribir

const aTexto = (valor) => (['string', 'number'].includes(typeof valor) ? limpiar(String(valor)) : '');
const aLista = (valor) => (Array.isArray(valor) ? valor.filter(Boolean) : []);

// 24900, "24900", "$24.900" -> 24900. Vacío o mal escrito -> null: "por confirmar"
const aPrecio = (valor) => {
    const texto = aTexto(valor).replace(/[$\s]/g, '');
    const numero = Number(/^\d{1,3}([.,]\d{3})+$/.test(texto) ? texto.replace(/[.,]/g, '') : texto);
    return Number.isInteger(numero) && numero >= PRECIO_MINIMO ? numero : null;
};

// Una opción sin precio propio cuesta lo mismo que el producto. Sin nombre, o repetida, no se muestra
const crearOpciones = (lista, precioDelProducto = null) => aLista(lista)
    .map(({ nombre, precio }) => ({ label: aTexto(nombre), precio: aPrecio(precio) ?? precioDelProducto }))
    .filter(({ label }, i, todas) => label && todas.findIndex((x) => x.label === label) === i);

const crearFicha = (dato, id) => {
    const precio = aPrecio(dato.precio);
    const eligeDe = aLista(dato.eligeDe).map(aTexto).filter(Boolean);
    return {
        id,
        nombre: aTexto(dato.nombre),
        // {precio} se cambia por el precio del producto, para no escribirlo dos veces
        descripcion: aTexto(dato.descripcion).replaceAll('{precio}', precio === null ? '' : formatoPesos(precio)),
        etiqueta: aTexto(dato.etiqueta),
        precio,
        opciones: crearOpciones(dato.opciones, precio),
        preciosPropios: aLista(dato.opciones).some((opcion) => aPrecio(opcion.precio) !== null),
        usaPreciosComunes: false,
        textoSinPrecio: aTexto(dato.textoSinPrecio),
        presentacion: aTexto(dato.presentacion),
        foto: aTexto(dato.foto),
        iconos: aTexto(dato.iconos),
        icono: aTexto(dato.icono),
        elige: Math.min(Math.max(Math.floor(Number(dato.elige)) || 0, 0), eligeDe.length),
        eligeDe,
        consulta: aTexto(dato.consulta),
        disponible: !['false', 'no', '0'].includes(String(dato.disponible).trim().toLowerCase()),
    };
};

// { "hamburguesas": [...], "pizzas": [...] } -> lista de { categoria, ficha }
const prepararFichas = (datos) => {
    const usados = new Set();
    return Object.entries(datos || {}).flatMap(([categoria, productos]) => aLista(productos)
        .filter((dato) => aTexto(dato.nombre))
        .map((dato, i) => {
            // Los productos creados en el panel traen "idAutomatico". Dos productos nunca comparten id:
            // si falta o está repetido, se usa la categoría y el nombre
            const respaldo = `${categoria}:${aTexto(dato.nombre)}`;
            const id = [aTexto(dato.id), aTexto(dato.idAutomatico), respaldo].find((x) => x && !usados.has(x)) || `${respaldo}:${i}`;
            usados.add(id);
            return { categoria, ficha: crearFicha(dato, id) };
        }));
};

const leerCarta = async () => {
    // no-cache: pregunta siempre si hay una versión nueva, para que los cambios se vean pronto
    const respuesta = await fetch('data/productos.json', { cache: 'no-cache' });
    if (!respuesta.ok) throw new Error(`No se pudo leer data/productos.json (${respuesta.status})`);
    return respuesta.json();
};

// --- 2. PIEZAS DE LAS TARJETAS ---
// Crea un elemento omitiendo las partes vacías
const armar = (etiqueta, className, ...hijos) => crear(etiqueta, { className }, ...hijos.filter(Boolean));

// "Texto con **negrita**" -> texto y <strong>, sin interpretar HTML
const conNegrita = (texto) => texto.split(/\*\*(.+?)\*\*/)
    .map((parte, i) => (i % 2 ? crear('strong', {}, parte) : parte));

const sinNegrita = (texto) => texto.replace(/\*\*(.+?)\*\*/g, '$1');

// "loading" va antes que "src": si no, el navegador descarga todas las fotos de una vez
const crearFoto = (src, alt) => crear('img', { loading: 'lazy', decoding: 'async', width: 600, height: 600, alt, src });

const crearTitulo = (nivel, texto) => {
    const boton = crear('button', { type: 'button', className: 'card-btn' }, texto);
    boton.setAttribute('aria-haspopup', 'dialog');
    return crear(nivel, {}, boton);
};

// Precio del producto; si sus opciones tienen precios distintos, "$34.900 / $42.500"
const textoDePrecio = ({ precio, opciones, preciosPropios, textoSinPrecio }) => {
    if (preciosPropios) return opciones.map((opcion) => textoPrecio(opcion.precio)).join(' / ');
    return precio === null ? textoSinPrecio : formatoPesos(precio);
};

const crearPrecio = (ficha, className = 'price') => {
    const texto = textoDePrecio(ficha);
    return texto && crear('span', { className }, texto);
};

const crearDescripcion = ({ etiqueta, descripcion }) => {
    if (!etiqueta && !descripcion) return null;
    return armar('p', 'desc',
        etiqueta && armar('strong', 'highlight-note', etiqueta),
        etiqueta && crear('br'),
        ...conNegrita(descripcion));
};

const crearListaDeTamanos = ({ opciones }) => armar('ul', 'size-list',
    ...opciones.map(({ label, precio }) => crear('li', {}, crear('span', {}, label), ' ', crear('strong', {}, textoPrecio(precio)))));

const crearPlato = (ficha, { clase = '', alt = ficha.nombreCorto, aviso = '' }, ...detalles) => armar('article', `product-card${clase}`,
    armar('div', 'photo-frame',
        ficha.foto && crearFoto(ficha.foto, alt),
        aviso && armar('div', 'today-badge', aviso)),
    armar('div', 'details', crearTitulo('h3', ficha.nombreCorto), ...detalles));

// --- 3. TIPOS DE TARJETA (data-tarjeta) ---
const crearPlatoComun = (ficha, clase) => {
    const datos = { clase };
    if (!ficha.preciosPropios) return crearPlato(ficha, datos, crearDescripcion(ficha), crearPrecio(ficha));
    const nota = ficha.opciones.map(({ label }) => label).join(' / ');
    return crearPlato(ficha, datos, crearPrecio(ficha), armar('p', 'desc price-note', nota), crearDescripcion(ficha));
};

const crearBebida = (className) => (ficha) => {
    const { opciones, presentacion, precio, icono } = ficha;
    const boton = crear('button', { type: 'button', className });
    boton.setAttribute('aria-haspopup', 'dialog');
    if (icono) {
        const i = crear('i', { className: `fas fa-${icono}` });
        i.setAttribute('aria-hidden', 'true');
        boton.append(i, ' ');
    }

    // Debajo del nombre: presentaciones y precios. Los precios comunes ya se ven arriba del grupo
    const info = [];
    if (opciones.length && !ficha.usaPreciosComunes) {
        opciones.forEach((opcion, n) => info.push(n ? ' · ' : '', `${opcion.label} `, crear('b', {}, textoPrecio(opcion.precio))));
    } else if (!opciones.length) {
        const textos = [presentacion, precio !== null && crear('span', { className: 'price' }, formatoPesos(precio))].filter(Boolean);
        textos.forEach((texto, n) => info.push(n ? ' · ' : '', texto));
    }
    boton.append(info.length ? armar('span', 'tag-name', ficha.nombreCorto, ' ', crear('small', {}, ...info)) : ficha.nombreCorto);
    return boton;
};

const TARJETAS = {
    plato: (ficha) => crearPlatoComun(ficha),
    vertical: (ficha) => crearPlatoComun(ficha, ' product-card--vertical'),
    tamanos: (ficha) => crearPlato(ficha, {}, crearDescripcion(ficha),
        ficha.opciones.length ? crearListaDeTamanos(ficha) : crearPrecio(ficha)),
    postre: (ficha) => crearPlato(ficha, { clase: ' product-card--highlight', alt: ficha.consulta ? 'Postre del Día' : ficha.nombre, aviso: ficha.etiqueta },
        crearDescripcion({ descripcion: ficha.descripcion }), crearPrecio(ficha, 'price price--dark')),
    referencia: (ficha) => armar('article', 'reference-card',
        ficha.foto && crearFoto(ficha.foto, `Perro caliente ${ficha.nombre}`),
        crearTitulo('h3', ficha.nombreCorto),
        crear('p', {}, ...conNegrita(ficha.descripcion))),
    perro: (ficha) => armar('article', 'mini-card',
        crearTitulo('h4', ficha.nombreCorto),
        ficha.etiqueta && armar('p', 'desc', armar('strong', 'spicy-tag', ficha.etiqueta)),
        crearPrecio(ficha)),
    pizza: (ficha) => armar('article', 'pizza-card',
        armar('div', 'pizza-info', crearTitulo('h3', ficha.nombreCorto), crear('p', {}, ...conNegrita(ficha.descripcion))),
        ficha.opciones.length
            ? armar('div', 'pizza-price-box', ...ficha.opciones.map(({ label, precio }) => {
                // "Grande (8 porciones)" se muestra en dos renglones
                const [tamano, porciones] = label.split(/ (?=\()/);
                return armar('div', 'size-option',
                    armar('span', 'label', tamano, porciones && crear('br'), porciones),
                    armar('span', 'value', textoPrecio(precio)));
            }))
            : crearPrecio(ficha)),
    bebida: crearBebida('flavor-tag'),
    'bebida-icono': (ficha) => crearBebida('drink-item')({ ...ficha, icono: ficha.icono || 'glass-whiskey' }),
};

// --- 4. DIBUJAR LA CARTA ---
// Lo que se lee en la ventana de detalle
const textosDeVentana = (ficha, tarjeta) => {
    const descripcion = sinNegrita(ficha.descripcion);
    if (tarjeta === 'referencia') return { titulo: `Referencia: Perro ${ficha.nombre}`, detalle: `Ingredientes: ${descripcion}` };
    const conEtiqueta = ficha.etiqueta && ['plato', 'vertical', 'tamanos'].includes(tarjeta);
    return { titulo: ficha.nombre, detalle: conEtiqueta ? `${ficha.etiqueta} ${descripcion}`.trim() : descripcion };
};

const pintarCarta = (datos) => {
    const fichas = prepararFichas(datos);
    if (!fichas.length) throw new Error('data/productos.json no tiene productos');

    document.querySelectorAll('template[data-categoria]').forEach((marca) => {
        const { categoria, tarjeta, quitar, precios } = marca.dataset;
        const seccion = marca.closest('.category-block').id;
        const preciosComunes = crearOpciones(datos[precios]);
        const tarjetas = fichas.filter((x) => x.categoria === categoria).map(({ ficha }) => {
            // data-precios="jugos-precios": todos los jugos cuestan lo mismo
            if (preciosComunes.length) Object.assign(ficha, { opciones: preciosComunes, preciosPropios: true, usaPreciosComunes: true });
            // data-quitar="Pizza ": en la sección Pizzas basta con mostrar "Clásica"
            const prefijo = quitar?.split('|').find((x) => ficha.nombre.startsWith(x)) || '';
            ficha.nombreCorto = ficha.nombre.slice(prefijo.length);
            const elemento = TARJETAS[tarjeta](ficha);
            const sePide = tarjeta !== 'referencia' && !ficha.consulta;
            fichaDe.set(elemento, { ...ficha, ...textosDeVentana(ficha, tarjeta), seccion, sePide });
            return elemento;
        });
        marca.replaceWith(...tarjetas);
    });

    // Recuadro con los precios comunes (jugos naturales)
    document.querySelectorAll('[data-mostrar-precios]').forEach((recuadro) => {
        const opciones = crearOpciones(datos[recuadro.dataset.mostrarPrecios]);
        recuadro.hidden = !opciones.length;
        recuadro.replaceChildren(...opciones.flatMap(({ label, precio }, n) => [
            ...(n ? [armar('div', 'separator')] : []),
            armar('div', 'price-option', armar('span', 'base', label), armar('span', 'cost', textoPrecio(precio))),
        ]));
    });
};
