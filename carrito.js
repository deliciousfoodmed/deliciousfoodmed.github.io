// Catálogo, carrito y envío del pedido a WhatsApp. Usa los datos de config.js

const CLAVE_CARRITO = 'deliciousfood-carrito';
const CANTIDAD_MAXIMA = 99;

// --- 1. UTILIDADES ---
const formatoPesos = (valor) => `$${String(valor).replace(/\B(?=(\d{3})+$)/g, '.')}`;

// "$24.900" -> 24900. Si no hay un valor ("Consultar"), devuelve null: precio por confirmar
const leerPrecio = (texto) => {
    const valor = /\$\s*([\d.]+)/.exec(texto || '');
    return valor ? Number(valor[1].replace(/\./g, '')) : null;
};

const textoPrecio = (valor) => (valor === null ? 'Por confirmar' : formatoPesos(valor));

const whatsappLink = (mensaje) => `https://wa.me/${CONFIG.whatsapp}?text=${encodeURIComponent(mensaje)}`;

// Crea un elemento HTML: crear('p', { className: 'x' }, 'texto', otroElemento)
const crear = (etiqueta, propiedades = {}, ...hijos) => {
    const elemento = Object.assign(document.createElement(etiqueta), propiedades);
    elemento.append(...hijos);
    return elemento;
};

const crearBoton = (className, texto, accion, descripcion) => {
    const boton = crear('button', { type: 'button', className }, texto);
    if (descripcion) boton.setAttribute('aria-label', descripcion);
    boton.addEventListener('click', accion);
    return boton;
};

// --- 2. CATÁLOGO: se arma leyendo los productos de index.html ---
const limpiar = (texto) => (texto || '').replace(/\s+/g, ' ').trim();

const leerProducto = (item) => {
    const { dataset } = item;
    const seccion = item.closest('.category-block').id;
    const precio = leerPrecio(item.querySelector('.price')?.textContent);
    const salsas = CONFIG.salsas.find(({ secciones }) => secciones.includes(seccion));

    // Opciones: data-label-1, data-label-2... El precio de cada una (data-price-1) solo
    // hace falta si es distinto al de la tarjeta
    const opciones = [];
    for (let i = 1; dataset[`label-${i}`]; i++) {
        opciones.push({ label: dataset[`label-${i}`], precio: leerPrecio(dataset[`price-${i}`]) ?? precio });
    }

    return {
        nombre: dataset.title || limpiar((item.querySelector('h3') || item).textContent),
        descripcion: dataset.desc || limpiar(item.querySelector('.desc:not(.price-note), .pizza-info p')?.textContent),
        precio,
        opciones,
        // data-elige="2" data-elige-de="A|B|C": el cliente debe escoger 2 de la lista
        elige: Number(dataset.elige) || 0,
        eligeDe: dataset.eligeDe?.split('|') || [],
        salsas: salsas?.lista || [],
        tituloSalsas: salsas?.titulo,
        botonTodas: Boolean(salsas?.botonTodas),
        adiciones: CONFIG.adiciones[seccion] || [],
        esBebida: seccion === 'bebidas',
    };
};

const catalogo = new Map();      // nombre -> producto
const productoDe = new Map();    // tarjeta HTML -> producto

document.querySelectorAll('.product-card, .pizza-card, .mini-card, .drink-item, .flavor-tag').forEach((item) => {
    if (item.hasAttribute('data-consulta')) return; // No se pide por el carrito (Postre del Día)
    const producto = leerProducto(item);
    catalogo.set(producto.nombre, producto);
    productoDe.set(item, producto);
});

catalogo.set(CONFIG.papitas.nombre, {
    ...CONFIG.papitas, descripcion: '', opciones: [], elige: 0, eligeDe: [], salsas: [], adiciones: [], esBebida: false,
});

// --- 3. CARRITO ---
// Cada línea guarda qué se pidió; los precios se toman siempre del catálogo actual
const nuevaLinea = (nombre, datos = {}) => ({
    nombre, opcion: '', elecciones: [], salsas: [], adiciones: [], cantidad: 1, ...datos,
});

const precioUnitario = ({ nombre, opcion, adiciones }) => {
    const producto = catalogo.get(nombre);
    const base = opcion ? producto.opciones.find(({ label }) => label === opcion).precio : producto.precio;
    if (base === null) return null;
    return producto.adiciones
        .filter((adicion) => adiciones.includes(adicion.nombre))
        .reduce((suma, adicion) => suma + adicion.precio, base);
};

// Descarta lo guardado que ya no exista en la carta (producto eliminado, salsa retirada...)
const validarLinea = (linea) => {
    const producto = catalogo.get(linea?.nombre);
    if (!producto || !(linea.cantidad >= 1 && linea.cantidad <= CANTIDAD_MAXIMA)) return null;

    const opcionValida = producto.opciones.length
        ? producto.opciones.some(({ label }) => label === linea.opcion)
        : !linea.opcion;
    const elecciones = producto.eligeDe.filter((x) => linea.elecciones?.includes(x));
    if (!opcionValida || elecciones.length !== producto.elige) return null;

    return nuevaLinea(linea.nombre, {
        opcion: linea.opcion,
        elecciones,
        salsas: producto.salsas.filter((x) => linea.salsas?.includes(x)),
        adiciones: producto.adiciones.map((x) => x.nombre).filter((x) => linea.adiciones?.includes(x)),
        cantidad: Math.floor(linea.cantidad),
    });
};

const leerCarritoGuardado = () => {
    try {
        return JSON.parse(localStorage.getItem(CLAVE_CARRITO) || '[]').map(validarLinea).filter(Boolean);
    } catch {
        return []; // Navegación privada o datos dañados: se empieza con el carrito vacío
    }
};

let carrito = leerCarritoGuardado();

const resumenCarrito = () => {
    let total = 0;
    let unidades = 0;
    let porConfirmar = 0;
    carrito.forEach((linea) => {
        const precio = precioUnitario(linea);
        unidades += linea.cantidad;
        if (precio === null) porConfirmar += linea.cantidad;
        else total += precio * linea.cantidad;
    });
    return { total, unidades, porConfirmar };
};

const textoPorConfirmar = (n) => `+ ${n} ${n === 1 ? 'producto' : 'productos'} con precio por confirmar`;

const detallesLinea = ({ nombre, elecciones, salsas, adiciones }) => {
    const producto = catalogo.get(nombre);
    const detalles = [];
    if (elecciones.length) detalles.push(`Con: ${elecciones.join(' y ')}`);
    if (producto.salsas.length) {
        const todas = producto.botonTodas && salsas.length === producto.salsas.length;
        detalles.push(`Salsas: ${todas ? 'todas' : salsas.join(', ') || 'sin salsas'}`);
    }
    producto.adiciones.filter((x) => adiciones.includes(x.nombre))
        .forEach((x) => detalles.push(`Adición: ${x.nombre} (+${formatoPesos(x.precio)})`));
    return detalles;
};

const tituloLinea = ({ nombre, opcion }) => (opcion ? `${nombre} - ${opcion}` : nombre);

const actualizarCarrito = () => {
    try {
        localStorage.setItem(CLAVE_CARRITO, JSON.stringify(carrito));
    } catch { /* Sin almacenamiento disponible: el carrito funciona hasta cerrar la página */ }
    pintarCarrito();
};

const agregarAlCarrito = (linea) => {
    const clave = ({ cantidad, ...resto }) => JSON.stringify(resto);
    const igual = carrito.find((otra) => clave(otra) === clave(linea));
    if (igual) igual.cantidad = Math.min(igual.cantidad + linea.cantidad, CANTIDAD_MAXIMA);
    else carrito.push(linea);
    actualizarCarrito();
};

// Con cantidad 0 la línea sale del pedido
const cambiarCantidad = (linea, cantidad) => {
    if (cantidad > 0) linea.cantidad = cantidad;
    else carrito = carrito.filter((otra) => otra !== linea);
    actualizarCarrito();
};

// --- 4. AVISO BREVE ("Agregado al pedido") ---
const aviso = document.getElementById('aviso');
let relojAviso;
const mostrarAviso = (texto) => {
    aviso.textContent = texto;
    aviso.classList.add('visible');
    clearTimeout(relojAviso);
    relojAviso = setTimeout(() => aviso.classList.remove('visible'), 2500);
};

// --- 5. SELECTOR DE CANTIDAD ( - 1 + ) ---
// Con minimo = 0, el botón "−" también sirve para quitar el producto
const pintarCantidad = (contenedor, cantidad, nombre, alCambiar, minimo = 1) => {
    const menos = crearBoton('qty-btn', '−', () => alCambiar(cantidad - 1), `Quitar una unidad de ${nombre}`);
    const mas = crearBoton('qty-btn', '+', () => alCambiar(cantidad + 1), `Agregar una unidad de ${nombre}`);
    menos.disabled = cantidad <= minimo;
    mas.disabled = cantidad >= CANTIDAD_MAXIMA;
    contenedor.replaceChildren(menos, crear('span', { className: 'qty-value' }, String(cantidad)), mas);
};

// Al volver a dibujar los botones, el foco regresa al mismo que se pulsó ("+" o "−")
const enfocarCantidad = (contenedor, subio) => {
    const botones = [...contenedor.querySelectorAll('.qty-btn')];
    if (!subio) botones.reverse();
    botones.filter((boton) => !boton.disabled).pop()?.focus({ preventScroll: true });
};

// --- 6. PANEL DEL PEDIDO ---
const panel = document.getElementById('panel-pedido');
const listaCarrito = document.getElementById('carrito-lista');
const formDatos = document.getElementById('form-datos');
const botonCarrito = document.getElementById('abrir-carrito');

const irAPaso = (paso) => {
    panel.querySelectorAll('[data-paso]').forEach((seccion) => {
        seccion.hidden = seccion.dataset.paso !== paso;
    });
    const titulo = panel.querySelector(`[data-paso="${paso}"] h2`);
    panel.setAttribute('aria-labelledby', titulo.id);
    titulo.focus();
};

const pintarLinea = (linea, indice) => {
    const precio = precioUnitario(linea);
    const titulo = tituloLinea(linea);
    const cantidad = crear('div', { className: 'qty' });
    pintarCantidad(cantidad, linea.cantidad, titulo, (nueva) => {
        const subio = nueva > linea.cantidad;
        cambiarCantidad(linea, nueva);
        if (nueva > 0) enfocarCantidad(listaCarrito.children[indice], subio);
        else document.getElementById('titulo-carrito').focus();
    }, 0);

    return crear('li', { className: 'cart-line' },
        crear('div', { className: 'cart-line-top' },
            crear('strong', {}, titulo),
            crear('span', { className: 'cart-line-price' }, textoPrecio(precio === null ? null : precio * linea.cantidad))),
        ...detallesLinea(linea).map((texto) => crear('p', { className: 'cart-line-detail' }, texto)),
        crear('div', { className: 'cart-line-actions' },
            cantidad,
            crearBoton('link-btn', 'Quitar', () => {
                cambiarCantidad(linea, 0);
                document.getElementById('titulo-carrito').focus();
            }, `Quitar ${titulo} del pedido`)));
};

const pintarCarrito = () => {
    const { total, unidades, porConfirmar } = resumenCarrito();
    const vacio = unidades === 0;

    const contador = document.getElementById('carrito-contador');
    contador.textContent = unidades;
    contador.hidden = vacio;
    botonCarrito.setAttribute('aria-label', `Ver mi pedido (${unidades} ${unidades === 1 ? 'producto' : 'productos'})`);

    document.getElementById('carrito-vacio').hidden = !vacio;
    document.getElementById('carrito-pie').hidden = vacio;
    listaCarrito.replaceChildren(...carrito.map(pintarLinea));

    panel.querySelectorAll('[data-total]').forEach((x) => { x.textContent = formatoPesos(total); });
    panel.querySelectorAll('[data-por-confirmar]').forEach((x) => {
        x.hidden = porConfirmar === 0;
        x.textContent = textoPorConfirmar(porConfirmar);
    });
};

// --- 7. SUGERENCIAS ANTES DE ENVIAR ---
// Cada producto muestra "Añadir" o, si ya está en el pedido, los botones de cantidad
const pintarSugerencias = () => {
    const filaSugerencia = ({ nombre, opcion = '' }) => {
        const linea = carrito.find((x) => x.nombre === nombre && x.opcion === opcion);
        const titulo = tituloLinea({ nombre, opcion });
        const fila = crear('div', { className: `suggest-row${linea ? ' added' : ''}` },
            crear('div', { className: 'suggest-info' },
                crear('span', {}, titulo),
                crear('span', { className: 'btn-price' }, textoPrecio(precioUnitario(nuevaLinea(nombre, { opcion }))))));
        fila.dataset.sugerencia = titulo;

        // Tras cada cambio se vuelve a dibujar todo: la lista, el total y el mensaje de WhatsApp
        const redibujar = (subio) => {
            prepararEnvio();
            const nueva = panel.querySelector(`[data-sugerencia="${CSS.escape(titulo)}"]`);
            const anadir = nueva.querySelector('.add-btn');
            if (anadir) anadir.focus({ preventScroll: true });
            else enfocarCantidad(nueva, subio);
        };

        if (linea) {
            const cantidad = crear('div', { className: 'qty' });
            pintarCantidad(cantidad, linea.cantidad, titulo, (nueva) => {
                const subio = nueva > linea.cantidad;
                cambiarCantidad(linea, nueva);
                redibujar(subio);
            }, 0);
            fila.append(cantidad);
        } else {
            fila.append(crearBoton('add-btn', 'Añadir', () => {
                agregarAlCarrito(nuevaLinea(nombre, { opcion }));
                redibujar(true);
            }, `Añadir ${titulo}`));
        }
        return fila;
    };

    document.getElementById('sugerencia-papitas').replaceChildren(filaSugerencia(CONFIG.papitas));
    document.getElementById('sugerencia-bebidas').replaceChildren(
        ...CONFIG.bebidasSugeridas.filter(({ nombre, opcion }) => validarLinea(nuevaLinea(nombre, { opcion }))).map(filaSugerencia));
};

// --- 8. MENSAJE DE WHATSAPP ---
const TIPOS_DE_PEDIDO = {
    domicilio: '🛵 Pedido a domicilio',
    recojo: '🏠 Recojo en el punto',
    local: '🍽️ Para comer en el local',
};

const redactarPedido = () => {
    const datos = new FormData(formDatos);
    const dato = (nombre) => limpiar(datos.get(nombre));
    const tipo = dato('tipo');
    const esDomicilio = tipo === 'domicilio';
    const { total, porConfirmar } = resumenCarrito();
    const pagaCon = dato('paga-con');

    const productos = carrito.flatMap((linea) => {
        const precio = precioUnitario(linea);
        return [
            `*${linea.cantidad} x ${tituloLinea(linea)}*: ${textoPrecio(precio === null ? null : precio * linea.cantidad).toLowerCase()}`,
            ...detallesLinea(linea).map((texto) => `   - ${texto}`),
        ];
    });

    return [
        '*NUEVO PEDIDO - DELICIOUS FOOD EXPRESS*',
        TIPOS_DE_PEDIDO[tipo],
        '',
        '*PRODUCTOS*',
        ...productos,
        '',
        `*TOTAL: ${formatoPesos(total)}*`,
        ...(porConfirmar ? [textoPorConfirmar(porConfirmar)] : []),
        ...(esDomicilio ? ['Domicilio no incluido en el total'] : []),
        '',
        '*DATOS DEL CLIENTE*',
        `Nombre: ${dato('nombre')}`,
        ...(dato('mesa') ? [`Mesa: ${dato('mesa')}`] : []),
        ...(dato('telefono') ? [`Teléfono: ${dato('telefono')}`] : []),
        ...(esDomicilio ? [`Dirección: ${dato('direccion')}`] : []),
        `Forma de pago: ${dato('pago')}${pagaCon ? ` (paga con ${pagaCon})` : ''}`,
        ...(dato('notas') ? [`Notas: ${dato('notas')}`] : []),
    ].join('\n');
};

const prepararEnvio = () => {
    pintarSugerencias();
    const enviar = document.getElementById('enviar-whatsapp');
    enviar.href = whatsappLink(redactarPedido());
    // Si se quitó todo, no hay nada que enviar
    enviar.hidden = carrito.length === 0;
    document.getElementById('aviso-vacio').hidden = carrito.length > 0;
};

// --- 9. FORMULARIO DE DATOS ---
const campo = (nombre) => formDatos.elements[nombre];

const ajustarFormulario = () => {
    const datos = new FormData(formDatos);
    const tipo = datos.get('tipo');
    const esDomicilio = tipo === 'domicilio';

    // Un campo oculto se desactiva: así no es obligatorio ni se envía
    const mostrarCampo = (nombre, visible) => {
        document.getElementById(`campo-${nombre}`).hidden = !visible;
        campo(nombre).disabled = !visible;
    };
    mostrarCampo('direccion', esDomicilio);
    mostrarCampo('telefono', tipo !== 'local');
    mostrarCampo('mesa', tipo === 'local');
    mostrarCampo('paga-con', datos.get('pago') === 'Efectivo');
    panel.querySelectorAll('[data-aviso-domicilio]').forEach((x) => { x.hidden = !esDomicilio; });
};

const validarFormulario = () => {
    // Los espacios en blanco no cuentan como respuesta
    ['nombre', 'direccion'].forEach((nombre) => {
        campo(nombre).setCustomValidity(campo(nombre).value.trim() ? '' : 'Completa este campo.');
    });
    const digitos = campo('telefono').value.replace(/\D/g, '').length;
    campo('telefono').setCustomValidity(digitos >= 7 && digitos <= 13 ? '' : 'Escribe un teléfono válido, por ejemplo 300 123 4567.');
};

document.getElementById('opciones-pago').append(...CONFIG.formasDePago.map((forma) => crear('label', { className: 'option-row' },
    crear('input', { type: 'radio', name: 'pago', value: forma, required: true }),
    crear('span', {}, forma))));

formDatos.addEventListener('change', ajustarFormulario);
formDatos.addEventListener('input', validarFormulario);
formDatos.addEventListener('submit', (e) => {
    e.preventDefault(); // Solo llega aquí si todos los campos son válidos
    prepararEnvio();
    irAPaso('confirmar');
});

// --- 10. BOTONES DEL PANEL ---
botonCarrito.addEventListener('click', () => {
    panel.showModal();
    irAPaso('carrito');
});
panel.addEventListener('click', (e) => {
    if (e.target === panel || e.target.closest('[data-cerrar]')) panel.close();
    const destino = e.target.closest('[data-ir-a]')?.dataset.irA;
    if (destino) irAPaso(destino);
});
document.getElementById('vaciar-carrito').addEventListener('click', () => {
    if (!window.confirm('¿Quieres quitar todos los productos de tu pedido?')) return;
    carrito = [];
    actualizarCarrito();
    irAPaso('carrito');
});
document.getElementById('enviar-whatsapp').addEventListener('click', () => irAPaso('listo'));
document.getElementById('pedido-nuevo').addEventListener('click', () => {
    carrito = [];
    actualizarCarrito();
    panel.close();
});

validarFormulario();
ajustarFormulario();
pintarCarrito();
