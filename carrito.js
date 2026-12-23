// Catálogo, carrito y envío del pedido a WhatsApp. Usa los datos de config.js.
// main.js llama a iniciarCarrito() cuando la carta ya está dibujada (carta.js)

const CLAVE_CARRITO = 'deliciousfood-carrito';
const CANTIDAD_MAXIMA = 99;
const LARGO_NOTA = 80; // Letras máximas de una observación

// --- 1. UTILIDADES ---
const formatoPesos = (valor) => `$${String(valor).replace(/\B(?=(\d{3})+$)/g, '.')}`;

// null = precio por confirmar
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

const limpiar = (texto) => (texto || '').replace(/\s+/g, ' ').trim();

// --- 2. CATÁLOGO: los productos que se pueden pedir ---
const catalogo = new Map();      // id -> producto
const productoDe = new Map();    // tarjeta HTML -> producto

// carta.js ya leyó los productos; aquí se les suman las salsas y adiciones de su sección (config.js)
const armarCatalogo = () => {
    fichaDe.forEach((ficha, tarjeta) => {
        if (!ficha.sePide) return;
        const salsas = CONFIG.salsas.find(({ secciones }) => secciones.includes(ficha.seccion));
        const producto = {
            ...ficha,
            salsas: salsas?.lista || [],
            tituloSalsas: salsas?.titulo,
            ayudaSalsas: salsas?.ayuda || '',
            salsasEnMensaje: salsas?.enMensaje || 'Salsas',
            botonTodas: Boolean(salsas?.botonTodas),
            adiciones: CONFIG.adiciones[ficha.seccion] || [],
            llevar: CONFIG.salsasParaLlevar?.cantidad[ficha.seccion] || 0, // Salsas para llevar por unidad
            observacion: CONFIG.observaciones?.[ficha.seccion] || null,   // { unidad, ejemplo }; null = sin observaciones
        };
        catalogo.set(producto.id, producto);
        productoDe.set(tarjeta, producto);
    });

    catalogo.set(CONFIG.papitas.id, {
        ...CONFIG.papitas, opciones: [], elige: 0, eligeDe: [], salsas: [], adiciones: [], llevar: 0, observacion: null,
    });
};

// --- 3. CARRITO ---
// Cada línea guarda qué se pidió; los precios se toman siempre del catálogo actual
const nuevaLinea = (id, datos = {}) => ({
    id, opcion: '', elecciones: [], salsas: [], adiciones: [], llevar: [], nota: '', cantidad: 1, ...datos,
});

// Precio de una unidad sin adiciones (null = por confirmar)
const precioBase = ({ id, opcion }) => {
    const producto = catalogo.get(id);
    return opcion ? producto.opciones.find(({ label }) => label === opcion).precio : producto.precio;
};

// Lo que suman las adiciones elegidas para una unidad (papas, combos...)
const precioAdiciones = ({ id, adiciones }) => catalogo.get(id).adiciones
    .filter((adicion) => adiciones.includes(adicion.nombre))
    .reduce((suma, adicion) => suma + adicion.precio, 0);

// Precio de una unidad con sus adiciones; null si el producto aún no tiene precio
const precioUnitario = (linea) => {
    const base = precioBase(linea);
    return base === null ? null : base + precioAdiciones(linea);
};

// Lo que se puede cobrar seguro: si el producto no tiene precio, al menos sus adiciones
const precioConocido = (linea) => precioUnitario(linea) ?? precioAdiciones(linea);

// Precio del producto sin sus adiciones: las adiciones se muestran aparte, con su precio (detallesLinea)
const textoLinea = (linea) => {
    const base = precioBase(linea);
    return textoPrecio(base === null ? null : base * linea.cantidad);
};

// Descarta lo guardado que ya no exista en la carta (producto eliminado o agotado, salsa retirada...)
const validarLinea = (linea) => {
    const producto = catalogo.get(linea?.id);
    if (!producto || producto.disponible === false || !(linea.cantidad >= 1 && linea.cantidad <= CANTIDAD_MAXIMA)) return null;

    const opcionValida = producto.opciones.length
        ? producto.opciones.some(({ label }) => label === linea.opcion)
        : !linea.opcion;
    const elecciones = producto.eligeDe.filter((x) => aLista(linea.elecciones).includes(x));
    if (!opcionValida || elecciones.length !== producto.elige) return null;

    return nuevaLinea(linea.id, {
        opcion: linea.opcion,
        elecciones,
        salsas: producto.salsas.filter((x) => aLista(linea.salsas).includes(x)),
        adiciones: producto.adiciones.map((x) => x.nombre).filter((x) => aLista(linea.adiciones).includes(x)),
        llevar: CONFIG.salsasParaLlevar.lista.filter((x) => aLista(linea.llevar).includes(x)).slice(0, producto.llevar),
        nota: producto.observacion ? limpiar(aTexto(linea.nota)).slice(0, LARGO_NOTA) : '',
        cantidad: Math.floor(linea.cantidad),
    });
};

const leerCarritoGuardado = () => {
    try {
        return aLista(JSON.parse(localStorage.getItem(CLAVE_CARRITO)));
    } catch {
        return []; // Navegación privada o datos dañados: se empieza con el carrito vacío
    }
};

let carrito = [];

const resumenCarrito = () => {
    let total = 0;
    let unidades = 0;
    let porConfirmar = 0;
    carrito.forEach((linea) => {
        unidades += linea.cantidad;
        total += precioConocido(linea) * linea.cantidad;
        if (precioUnitario(linea) === null) porConfirmar += linea.cantidad;
    });
    return { total, unidades, porConfirmar };
};

const textoPorConfirmar = (n) => `+ ${n} ${n === 1 ? 'producto' : 'productos'} con precio por confirmar`;

// Las adiciones elegidas en una línea (papas, combos...), con su precio por unidad
const adicionesDe = ({ id, adiciones }) => catalogo.get(id).adiciones.filter((x) => adiciones.includes(x.nombre));
const precioAdicion = (x, cantidad) => `+${formatoPesos(x.precio * cantidad)}`;
const multiplicaAdicion = (x, cantidad) => (cantidad > 1 ? `${cantidad} x ${formatoPesos(x.precio)}` : '');

// En el carrito las adiciones van aparte (pintarAdicion); en el mensaje de WhatsApp, aquí
const detallesLinea = (linea, conAdiciones = true) => {
    const { id, elecciones, salsas, cantidad } = linea;
    const producto = catalogo.get(id);
    const detalles = [];
    if (elecciones.length) detalles.push(`Con: ${elecciones.join(' y ')}`);
    if (producto.salsas.length) {
        const todas = producto.botonTodas && salsas.length === producto.salsas.length;
        detalles.push(`${producto.salsasEnMensaje}: ${todas ? 'todas' : salsas.join(', ') || 'ninguna'}`);
    }
    if (producto.llevar) {
        const porUnidad = cantidad > 1 && linea.llevar.length ? ' (por unidad)' : '';
        detalles.push(`Salsas aparte para llevar${porUnidad}: ${linea.llevar.join(', ') || 'ninguna'}`);
    }
    if (linea.nota) detalles.push(`Observación: ${linea.nota}`);
    if (conAdiciones) {
        adicionesDe(linea).forEach((x) => {
            const veces = multiplicaAdicion(x, cantidad);
            detalles.push(`Adición: ${x.nombre} ${precioAdicion(x, cantidad)}${veces ? ` (${veces})` : ''}`);
        });
    }
    return detalles;
};

const tituloLinea = ({ id, opcion }) => {
    const { nombre } = catalogo.get(id);
    return opcion ? `${nombre} - ${opcion}` : nombre;
};

const actualizarCarrito = () => {
    try {
        localStorage.setItem(CLAVE_CARRITO, JSON.stringify(carrito));
    } catch { /* Sin almacenamiento disponible: el carrito funciona hasta cerrar la página */ }
    pintarCarrito();
};

// Devuelve false si el producto se agotó mientras el cliente lo miraba
const agregarAlCarrito = (linea) => {
    if (!validarLinea(linea)) return false;
    const clave = ({ cantidad, ...resto }) => JSON.stringify(resto);
    const igual = carrito.find((otra) => clave(otra) === clave(linea));
    if (igual) igual.cantidad = Math.min(igual.cantidad + linea.cantidad, CANTIDAD_MAXIMA);
    else carrito.push(linea);
    actualizarCarrito();
    return true;
};

// Saca del pedido lo que ya no se puede pedir y le cuenta al cliente qué se quitó
const quitarNoDisponibles = () => {
    const quitados = carrito.filter((linea) => !validarLinea(linea))
        .map((linea) => catalogo.get(linea?.id)?.nombre || 'un producto que ya no está en la carta');
    // Se conservan las mismas líneas, no copias: los botones "−" y "+" ya dibujados apuntan a ellas
    carrito = carrito.filter((linea) => {
        const valida = validarLinea(linea);
        if (valida) Object.assign(linea, valida);
        return valida;
    });
    if (!quitados.length) return;

    actualizarCarrito();
    if (!panel.querySelector('[data-paso="confirmar"]').hidden) prepararEnvio();
    const texto = `Quitamos de tu pedido: ${[...new Set(quitados)].join(', ')}. Ya no está disponible.`;
    panel.querySelectorAll('[data-quitados]').forEach((x) => {
        x.textContent = texto;
        x.hidden = false;
    });
    mostrarAviso(texto);
};

// Quita una adición sin salir del carrito. Si queda igual a otra línea, se juntan
const quitarAdicion = (linea, nombre) => {
    linea.adiciones = linea.adiciones.filter((x) => x !== nombre);
    const clave = ({ cantidad, ...resto }) => JSON.stringify(resto);
    const igual = carrito.find((otra) => otra !== linea && clave(otra) === clave(linea));
    if (igual) {
        igual.cantidad = Math.min(igual.cantidad + linea.cantidad, CANTIDAD_MAXIMA);
        carrito = carrito.filter((otra) => otra !== linea);
    }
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
            crear('span', { className: 'cart-line-price' }, textoLinea(linea))),
        ...detallesLinea(linea, false).map((texto) => crear('p', { className: 'cart-line-detail' }, texto)),
        crear('div', { className: 'cart-line-actions' },
            cantidad,
            crearBoton('link-btn', 'Quitar', () => {
                cambiarCantidad(linea, 0);
                document.getElementById('titulo-carrito').focus();
            }, `Quitar ${titulo} del pedido`)),
        ...adicionesDe(linea).map((adicion) => pintarAdicion(linea, adicion, titulo)));
};

// La adición va en su propio recuadro, con su precio en negrita y su botón para quitarla
const pintarAdicion = (linea, adicion, titulo) => crear('div', { className: 'cart-extra' },
    crear('div', { className: 'cart-extra-top' },
        crear('span', {}, crear('span', { className: 'cart-extra-label' }, 'Adición'), adicion.nombre),
        crear('strong', { className: 'cart-line-price' }, precioAdicion(adicion, linea.cantidad))),
    crear('div', { className: 'cart-extra-bottom' },
        crear('span', { className: 'cart-line-detail' }, multiplicaAdicion(adicion, linea.cantidad)),
        crearBoton('link-btn', 'Quitar', () => {
            quitarAdicion(linea, adicion.nombre);
            document.getElementById('titulo-carrito').focus();
        }, `Quitar ${adicion.nombre} de ${titulo}`)));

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
    validarFormulario(); // Si cambia el total, "¿Con cuánto pagas?" puede dejar de alcanzar
};

// --- 7. SUGERENCIAS ANTES DE ENVIAR ---
// Cada producto muestra "Añadir" o, si ya está en el pedido, los botones de cantidad
const pintarSugerencias = () => {
    const filaSugerencia = ({ id, opcion = '' }) => {
        const linea = carrito.find((x) => x.id === id && x.opcion === opcion);
        const titulo = tituloLinea({ id, opcion });
        const fila = crear('div', { className: `suggest-row${linea ? ' added' : ''}` },
            crear('div', { className: 'suggest-info' },
                crear('span', {}, titulo),
                crear('span', { className: 'btn-price' }, textoPrecio(precioUnitario(nuevaLinea(id, { opcion }))))));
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
                agregarAlCarrito(nuevaLinea(id, { opcion }));
                redibujar(true);
            }, `Añadir ${titulo}`));
        }
        return fila;
    };

    document.getElementById('sugerencia-papitas').replaceChildren(filaSugerencia(CONFIG.papitas));
    document.getElementById('sugerencia-bebidas').replaceChildren(
        ...CONFIG.bebidasSugeridas.filter(({ id, opcion }) => validarLinea(nuevaLinea(id, { opcion }))).map(filaSugerencia));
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

    const productos = carrito.flatMap((linea) => [
        `*${linea.cantidad} x ${tituloLinea(linea)}*: ${textoLinea(linea).toLowerCase()}`,
        ...detallesLinea(linea).map((texto) => `   - ${texto}`),
    ]);

    return [
        '*NUEVO PEDIDO - DELICIOUS FOOD EXPRESS*',
        TIPOS_DE_PEDIDO[tipo],
        '',
        '*PRODUCTOS*',
        ...productos,
        '',
        `*TOTAL: ${formatoPesos(total)}*`,
        ...(porConfirmar ? [textoPorConfirmar(porConfirmar)] : []),
        // El cliente puede cambiar el texto antes de enviarlo: el total final lo confirma el negocio (verificar.html)
        esDomicilio
            ? 'Domicilio no incluido: te confirmamos su valor y el total final al responder.'
            : 'Te confirmamos el total final al responder.',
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

    // "¿Con cuánto pagas?" es opcional, pero si se escribe debe alcanzar para el total (vale el pago exacto)
    const { total } = resumenCarrito();
    const pagaCon = campo('paga-con').value.trim();
    const alcanza = !pagaCon || (/\d/.test(pagaCon) && Number(pagaCon.replace(/\D/g, '')) >= total);
    campo('paga-con').setCustomValidity(alcanza ? '' : `Escribe un valor completo, igual o mayor al total: ${formatoPesos(total)}.`);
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
panel.addEventListener('close', () => {
    panel.querySelectorAll('[data-quitados]').forEach((x) => { x.hidden = true; });
});
document.getElementById('vaciar-carrito').addEventListener('click', () => {
    if (!window.confirm('¿Quieres quitar todos los productos de tu pedido?')) return;
    carrito = [];
    actualizarCarrito();
    irAPaso('carrito');
});
document.getElementById('enviar-whatsapp').addEventListener('click', (e) => {
    // Las sugerencias pudieron subir el total por encima de "¿Con cuánto pagas?"
    if (!formDatos.checkValidity()) {
        e.preventDefault();
        irAPaso('datos');
        formDatos.reportValidity();
        return;
    }
    irAPaso('listo');
});
document.getElementById('pedido-nuevo').addEventListener('click', () => {
    carrito = [];
    actualizarCarrito();
    panel.close();
});

validarFormulario();
ajustarFormulario();

// --- 11. ARRANQUE ---
const iniciarCarrito = () => {
    armarCatalogo();
    carrito = leerCarritoGuardado();
    quitarNoDisponibles();
    pintarCarrito();
};
