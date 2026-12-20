// Página para el negocio (verificar.html): revisa un pedido que llegó por WhatsApp y arma la factura.
// El cliente puede cambiar el texto antes de enviarlo, así que aquí no se confía en los precios del
// mensaje: se vuelven a calcular con los de la carta (data/productos.json y config.js), igual que en la página.
// Lo pegado no se guarda ni se envía a ningún lado. Todo se escribe como texto, nunca como HTML.

// --- 1. UTILIDADES (las mismas de carrito.js; carta.js también las usa) ---
const limpiar = (texto) => (texto || '').replace(/\s+/g, ' ').trim();
const formatoPesos = (valor) => `$${String(valor).replace(/\B(?=(\d{3})+$)/g, '.')}`;
const textoPrecio = (valor) => (valor === null ? 'Por confirmar' : formatoPesos(valor));
const crear = (etiqueta, propiedades = {}, ...hijos) => {
    const elemento = Object.assign(document.createElement(etiqueta), propiedades);
    elemento.append(...hijos);
    return elemento;
};
// "$24.900", "24900", "24.900" -> 24900. Vacío o sin números -> null
const aNumero = (texto) => {
    const numero = Number(String(texto ?? '').replace(/\D/g, ''));
    return String(texto ?? '').replace(/\D/g, '') && Number.isSafeInteger(numero) ? numero : null;
};

// --- 2. PRECIOS DE LA CARTA ---
// Igual que en la página: "Burger de Carne", o "Pizza Clásica - Grande (8 porciones)" si tiene opciones.
// Cada nombre guarda su precio por unidad (null = por confirmar) y las adiciones de su sección
const armarPrecios = async () => {
    const [datos, html] = await Promise.all([
        leerCarta(),
        fetch('index.html', { cache: 'no-cache' }).then((r) => {
            if (!r.ok) throw new Error(`No se pudo leer index.html (${r.status})`);
            return r.text();
        }),
    ]);
    // index.html dice en qué sección va cada categoría (para sus adiciones) y cuáles no se piden
    const pagina = new DOMParser().parseFromString(html, 'text/html');
    const fichas = prepararFichas(datos);
    const precios = new Map();

    pagina.querySelectorAll('template[data-categoria]').forEach((marca) => {
        const { categoria, tarjeta, precios: preciosDe } = marca.dataset;
        if (tarjeta === 'referencia') return;
        const adiciones = CONFIG.adiciones[marca.closest('.category-block')?.id] || [];
        const preciosComunes = crearOpciones(datos[preciosDe]);
        fichas.filter((x) => x.categoria === categoria && !x.ficha.consulta).forEach(({ ficha }) => {
            const opciones = preciosComunes.length ? preciosComunes : ficha.opciones;
            if (!opciones.length) precios.set(ficha.nombre, { precio: ficha.precio, adiciones });
            opciones.forEach(({ label, precio }) => precios.set(`${ficha.nombre} - ${label}`, { precio, adiciones }));
        });
    });
    precios.set(CONFIG.papitas.nombre, { precio: CONFIG.papitas.precio, adiciones: [] });
    return precios;
};

// --- 3. LEER EL MENSAJE ---
// Entiende el mensaje que arma carrito.js (redactarPedido), con o sin los asteriscos de WhatsApp
// y con la fecha que agrega WhatsApp Web al copiar ("[8:30 p. m., 20/12/2026] Ana: ...")
const CAMPOS = ['Nombre', 'Teléfono', 'Dirección', 'Mesa', 'Forma de pago', 'Notas'];

const leerMensaje = (texto) => {
    const pedido = { productos: [], total: null, tipo: '', datos: {} };
    let producto = null;
    texto.split(/\r?\n/).forEach((cruda) => {
        const linea = cruda.replace(/^\[[^\]]*\][^:]*:\s*/, '').replace(/\*/g, '').trim();
        let m = linea.match(/^(\d{1,3}) x (.+): (\$[\d.]+|por confirmar)$/i);
        if (m) {
            producto = {
                cantidad: Number(m[1]), titulo: m[2].trim(),
                precioMensaje: /confirmar/i.test(m[3]) ? null : aNumero(m[3]), adiciones: [],
            };
            pedido.productos.push(producto);
            return;
        }
        m = linea.match(/^- Adición: (.+) \+\$([\d.]+)/);
        if (m && producto) {
            producto.adiciones.push({ nombre: m[1].trim(), precioMensaje: aNumero(m[2]) });
            return;
        }
        if (linea.startsWith('- ')) return; // Salsas, observaciones...: no cambian el precio
        producto = null;
        m = linea.match(/^TOTAL: (\$[\d.]+)/i);
        if (m) pedido.total = aNumero(m[1]);
        m = linea.match(/^([^:]+): (.*)$/);
        if (m && CAMPOS.includes(m[1].trim())) pedido.datos[m[1].trim()] = m[2].trim();
        if (/a domicilio/i.test(linea)) pedido.tipo ||= 'domicilio';
        if (/recojo en el punto|comer en el local/i.test(linea)) pedido.tipo ||= 'otro';
    });
    return pedido;
};

// --- 4. REVISAR CON LOS PRECIOS DE LA CARTA ---
const revisar = (pedido, precios) => {
    const problemas = [];
    const lineas = pedido.productos.map((p) => {
        const info = precios.get(p.titulo);
        if (!info) {
            problemas.push(`"${p.titulo}" no está en la carta. Puede que le cambiaran el nombre.`);
            return { ...p, conocido: false, base: null, extras: [] };
        }
        const base = info.precio === null ? null : info.precio * p.cantidad;
        if (base !== p.precioMensaje) {
            problemas.push(`${p.cantidad} x ${p.titulo}: el mensaje dice ${textoPrecio(p.precioMensaje)}, pero en la carta es ${textoPrecio(base)}.`);
        }
        const extras = p.adiciones.map((a) => {
            const adicion = info.adiciones.find(({ nombre }) => nombre === a.nombre);
            if (!adicion) {
                problemas.push(`La adición "${a.nombre}" de ${p.titulo} no está en la carta.`);
                return { ...a, precio: null };
            }
            const precio = adicion.precio * p.cantidad;
            if (precio !== a.precioMensaje) {
                problemas.push(`${a.nombre} (${p.titulo}): el mensaje dice ${formatoPesos(a.precioMensaje)}, pero en la carta es ${formatoPesos(precio)}.`);
            }
            return { ...a, precio };
        });
        return { ...p, conocido: true, base, extras, sinPrecio: info.precio === null };
    });
    const suma = lineas.reduce((total, l) => total + (l.base || 0) + l.extras.reduce((s, x) => s + (x.precio || 0), 0), 0);
    if (pedido.total !== null && pedido.total !== suma) {
        problemas.unshift(`El total del mensaje es ${formatoPesos(pedido.total)}, pero según la carta es ${formatoPesos(suma)}.`);
    }
    if (pedido.total === null) problemas.push('El mensaje no trae la línea del TOTAL.');
    return { lineas, suma, problemas };
};

// --- 5. PANTALLA ---
const $ = (id) => document.getElementById(id);
const campoMensaje = $('mensaje');
const campoDomicilio = $('domicilio');
let precios = null;
let revision = null;
let pedido = null;
const preciosManuales = new Map(); // Precio por unidad que escribe el negocio para lo que está "por confirmar"

const pintarLineas = () => {
    $('lineas').replaceChildren(...revision.lineas.map((l) => crear('li', { className: `linea${l.conocido ? '' : ' linea--mal'}` },
        crear('div', { className: 'linea-fila' },
            crear('span', {}, `${l.cantidad} x ${l.titulo}`),
            crear('strong', {}, l.conocido ? textoPrecio(l.base) : 'No está en la carta')),
        ...l.extras.map((x) => crear('div', { className: 'linea-fila linea-extra' },
            crear('span', {}, `+ ${x.nombre}`),
            crear('strong', {}, x.precio === null ? 'No está en la carta' : formatoPesos(x.precio)))))));
};

const pintarEstado = () => {
    const estado = $('estado');
    estado.hidden = false;
    if (!revision.lineas.length) {
        estado.className = 'estado estado--aviso';
        estado.replaceChildren('No encontré productos en el mensaje. Copia el mensaje completo del pedido.');
        return;
    }
    if (!revision.problemas.length) {
        estado.className = 'estado estado--bien';
        estado.replaceChildren(crear('strong', {}, '✓ El pedido está bien.'), ` Total de productos: ${formatoPesos(revision.suma)}.`);
        return;
    }
    estado.className = 'estado estado--mal';
    estado.replaceChildren(crear('strong', {}, '⚠ Revisa este pedido antes de confirmarlo.'),
        crear('ul', {}, ...revision.problemas.map((texto) => crear('li', {}, texto))),
        crear('span', {}, 'La factura de abajo ya usa los precios correctos de la carta.'));
};

// Para lo que está "por confirmar" (entradas sin precio...), el negocio escribe el precio por unidad
const pintarPreciosFaltantes = () => {
    const faltan = revision.lineas.filter((l) => l.conocido && l.sinPrecio);
    $('precios-faltantes').replaceChildren(...faltan.map((l) => {
        const campo = crear('input', {
            type: 'text', inputMode: 'numeric', autocomplete: 'off', placeholder: 'Ejemplo: 18000',
            value: preciosManuales.get(l.titulo) ?? '',
        });
        campo.addEventListener('input', () => {
            preciosManuales.set(l.titulo, campo.value);
            pintarFactura();
        });
        return crear('label', { className: 'campo' }, `Precio de ${l.titulo} (por unidad)`, campo);
    }));
};

const textoDeFactura = ({ lineasFactura, productos, domicilio, total, faltantes }) => {
    const nombre = pedido.datos.Nombre ? ` ${pedido.datos.Nombre}` : '';
    const esDomicilio = pedido.tipo === 'domicilio';
    return [
        '*DELICIOUS FOOD EXPRESS*',
        `Hola${nombre}, este es el total de tu pedido:`,
        '',
        ...lineasFactura,
        '',
        `Productos: ${formatoPesos(productos)}`,
        ...(esDomicilio ? [`Domicilio: ${domicilio === null ? 'por confirmar' : formatoPesos(domicilio)}`] : []),
        `*TOTAL A PAGAR: ${formatoPesos(total)}*`,
        ...(faltantes ? [`(Falta el precio de ${faltantes} ${faltantes === 1 ? 'producto' : 'productos'})`] : []),
        ...(pedido.datos['Forma de pago'] ? [`Forma de pago: ${pedido.datos['Forma de pago']}`] : []),
        '',
        '¡Gracias por tu pedido!',
    ].join('\n');
};

const pintarFactura = () => {
    const esDomicilio = pedido.tipo === 'domicilio';
    let productos = 0;
    let faltantes = 0;
    const lineasFactura = revision.lineas.filter((l) => l.conocido).flatMap((l) => {
        let base = l.base;
        if (l.sinPrecio) {
            const unidad = aNumero(preciosManuales.get(l.titulo));
            base = unidad === null ? null : unidad * l.cantidad;
        }
        if (base === null) faltantes += 1;
        productos += (base || 0) + l.extras.reduce((s, x) => s + (x.precio || 0), 0);
        return [
            `${l.cantidad} x ${l.titulo}: ${base === null ? 'por confirmar' : formatoPesos(base)}`,
            ...l.extras.filter((x) => x.precio !== null).map((x) => `   + ${x.nombre}: ${formatoPesos(x.precio)}`),
        ];
    });
    const domicilio = esDomicilio ? aNumero(campoDomicilio.value) : 0;
    const total = productos + (domicilio || 0);

    $('campo-domicilio').hidden = !esDomicilio;
    $('fila-domicilio').hidden = !esDomicilio;
    $('r-productos').textContent = formatoPesos(productos);
    $('r-domicilio').textContent = domicilio === null ? 'Escríbelo arriba' : formatoPesos(domicilio);
    $('r-total').textContent = formatoPesos(total);

    // Si paga en efectivo y dijo con cuánto, el cambio que debe llevar el domiciliario
    const pagaCon = aNumero(pedido.datos['Forma de pago']?.match(/paga con (.+)\)/)?.[1]);
    // Solo cuando ya se sabe el total completo: con el domicilio y sin precios por escribir
    const totalCompleto = domicilio !== null && !faltantes;
    $('fila-cambio').hidden = !(totalCompleto && pagaCon >= total && total > 0);
    $('r-paga').textContent = pagaCon === null ? '' : formatoPesos(pagaCon);
    $('r-cambio').textContent = pagaCon === null ? '' : formatoPesos(pagaCon - total);

    const texto = textoDeFactura({ lineasFactura, productos, domicilio, total, faltantes });
    $('texto-factura').textContent = texto;

    // Celular colombiano de 10 dígitos (300 123 4567) -> 573001234567
    let telefono = (pedido.datos['Teléfono'] || '').replace(/\D/g, '');
    if (/^3\d{9}$/.test(telefono)) telefono = `57${telefono}`;
    const conTelefono = /^\d{11,15}$/.test(telefono);
    const enviar = $('enviar');
    enviar.hidden = !conTelefono;
    if (conTelefono) enviar.href = `https://wa.me/${telefono}?text=${encodeURIComponent(texto)}`;
    $('sin-telefono').hidden = conTelefono;
};

const actualizar = () => {
    if (!precios) return;
    pedido = leerMensaje(campoMensaje.value);
    const hayTexto = campoMensaje.value.trim() !== '';
    revision = revisar(pedido, precios);
    $('estado').hidden = !hayTexto;
    $('detalle').hidden = !revision.lineas.length;
    $('factura').hidden = !revision.lineas.length;
    if (!hayTexto) return;
    pintarEstado();
    if (!revision.lineas.length) return;
    pintarLineas();
    pintarPreciosFaltantes();
    pintarFactura();
};

campoMensaje.addEventListener('input', () => {
    campoDomicilio.value = '';
    preciosManuales.clear();
    actualizar();
});
campoDomicilio.addEventListener('input', () => pintarFactura());

$('pegar').addEventListener('click', async () => {
    try {
        campoMensaje.value = await navigator.clipboard.readText();
        campoMensaje.dispatchEvent(new Event('input'));
    } catch {
        campoMensaje.focus(); // El navegador no dejó leer el portapapeles: se pega a mano
    }
});
$('borrar').addEventListener('click', () => {
    campoMensaje.value = '';
    campoMensaje.dispatchEvent(new Event('input'));
    campoMensaje.focus();
});
$('copiar').addEventListener('click', async ({ currentTarget: boton }) => {
    try {
        await navigator.clipboard.writeText($('texto-factura').textContent);
        boton.textContent = '¡Copiado!';
    } catch {
        getSelection().selectAllChildren($('texto-factura')); // Sin permiso: queda seleccionado para copiarlo a mano
        boton.textContent = 'Cópialo a mano';
    }
    setTimeout(() => { boton.textContent = 'Copiar mensaje'; }, 2000);
});

armarPrecios()
    .then((lista) => {
        precios = lista;
        actualizar();
    })
    .catch((error) => {
        console.error(error);
        const aviso = $('aviso-carga');
        aviso.textContent = 'No pudimos cargar los precios de la carta. Revisa la conexión y recarga la página.';
        aviso.hidden = false;
    });
