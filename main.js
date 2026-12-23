// Comportamiento de la carta: imágenes, navegación, buscador y ventana de producto.
// Se carga de último: al final dibuja la carta (carta.js) y luego pone en marcha todo lo demás.

const FALLBACK_IMG = 'img/logo.jpg';
const SELECTOR_ITEMS = '.product-card, .pizza-card, .mini-card, .reference-card, .drink-item, .flavor-tag';
const DEFAULT_DRINK_ICON = 'fas fa-glass-whiskey'; // Para bebidas sin ícono propio

// El número sale siempre de config.js
document.querySelector('.whatsapp-float').href = `https://wa.me/${CONFIG.whatsapp}`;

// La burbuja de ubicación y "Cómo llegar" aparecen solo si config.js tiene el enlace de Google Maps
document.querySelectorAll('[data-ubicacion]').forEach((enlace) => {
    enlace.hidden = !CONFIG.ubicacion;
    if (CONFIG.ubicacion) enlace.href = CONFIG.ubicacion;
});

// --- 1. FIX PARA IPHONE ---
// Necesario para que el efecto CSS :active funcione al tocar en iOS
document.body.addEventListener('touchstart', () => {}, { passive: true });

// --- 2. PRODUCTOS SIN FOTO: una ilustración distinta para cada uno ---
// Los íconos salen de "iconos" (data/productos.json) o, si no tiene, de su sección.
// Cuando el producto tenga foto, la foto tapa la ilustración.
const ICONOS_POR_SECCION = {
    perros: 'hotdog pepper-hot fire',
    pizzas: 'pizza-slice cheese leaf',
};
const ICONOS_POR_DEFECTO = 'utensils fire leaf';
const TONOS_ILUSTRACION = 4; // Combinaciones de color definidas en style.css

const ilustracionDe = new Map(); // tarjeta HTML -> ilustración
const initIlustraciones = () => {
    const items = [...document.querySelectorAll('.product-card, .pizza-card, .mini-card, .reference-card')]
        .filter((item) => fichaDe.get(item).iconos || !item.querySelector('img'));
    items.forEach((item, indice) => {
        const { iconos, seccion } = fichaDe.get(item);
        const ilustracion = crear('div', { className: `illustration illustration--${(indice % TONOS_ILUSTRACION) + 1}` },
            ...(iconos || ICONOS_POR_SECCION[seccion] || ICONOS_POR_DEFECTO).split(' ')
                .map((icono) => crear('i', { className: `fas fa-${icono}` })));
        ilustracion.setAttribute('aria-hidden', 'true');
        ilustracionDe.set(item, ilustracion);
        item.querySelector('.photo-frame')?.prepend(ilustracion);
    });
};

const ocultarFoto = (img) => {
    if (img.closest('.photo-frame')?.querySelector('.illustration')) {
        img.hidden = true;
    } else if (!img.classList.contains('img-fallback')) { // Evita un bucle si el logo también falla
        img.classList.add('img-fallback');
        img.src = FALLBACK_IMG;
    }
};

// Los errores de imagen no "burbujean", por eso se escuchan en fase de captura
document.addEventListener('error', (e) => {
    if (e.target instanceof HTMLImageElement) ocultarFoto(e.target);
}, true);

// Imágenes que fallaron antes de que cargara este archivo
document.querySelectorAll('img[src]').forEach((img) => {
    if (img.complete && img.naturalHeight === 0) ocultarFoto(img);
});

// --- 3. NAVEGACIÓN: resaltar la categoría visible ---
const initScrollSpy = () => {
    const navScroll = document.querySelector('.nav-scroll');
    const navLinks = document.querySelectorAll('.nav-item');
    const sections = document.querySelectorAll('.category-block');
    let lastId = '';
    let pendiente = false;

    const actualizar = () => {
        pendiente = false;
        const posicion = window.scrollY + 180;
        let current = '';

        sections.forEach((section) => {
            const inicio = section.offsetTop;
            if (posicion >= inicio && posicion < inicio + section.clientHeight) {
                current = section.dataset.nav || section.id; // Varias secciones pueden compartir botón
            }
        });

        if (current === lastId) return;
        lastId = current;

        navLinks.forEach((link) => {
            const activo = link.hash === `#${current}`;
            link.classList.toggle('active', activo);
            if (!activo) {
                link.removeAttribute('aria-current');
                return;
            }
            link.setAttribute('aria-current', 'true');
            navScroll.scrollTo({
                left: link.offsetLeft - navScroll.offsetWidth / 2 + link.offsetWidth / 2,
                behavior: 'smooth',
            });
        });
    };

    // Como máximo un cálculo por cuadro de pantalla, para que el scroll sea fluido
    window.addEventListener('scroll', () => {
        if (pendiente) return;
        pendiente = true;
        requestAnimationFrame(actualizar);
    }, { passive: true });
};

// --- 4. BUSCADOR ---
const initBuscador = () => {
    const menu = document.querySelector('.menu-container');
    const buscador = document.getElementById('buscador');
    const sinResultados = document.getElementById('sin-resultados');
    const normalizar = (texto) => texto.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

    // Cada producto se encuentra por su nombre, su descripción o su categoría
    const items = [...menu.querySelectorAll(SELECTOR_ITEMS)].map((item) => ({
        item,
        texto: normalizar([
            fichaDe.get(item).titulo,
            item.textContent,
            item.closest('.category-block').querySelector('.cat-title').textContent,
            item.closest('.drink-group')?.querySelector('.drink-group-title').textContent,
        ].join(' ')),
    }));
    const bloques = [...menu.querySelectorAll('.category-block, .drink-group')];

    const filtrar = () => {
        const palabras = normalizar(buscador.value).split(/\s+/).filter(Boolean);
        let encontrados = 0;

        items.forEach(({ item, texto }) => {
            item.hidden = !palabras.every((palabra) => texto.includes(palabra));
            if (!item.hidden) encontrados++;
        });
        bloques.forEach((bloque) => {
            bloque.hidden = !items.some(({ item }) => !item.hidden && bloque.contains(item));
        });

        menu.classList.toggle('is-searching', palabras.length > 0);
        sinResultados.hidden = encontrados > 0;
        sinResultados.textContent = encontrados > 0 ? '' : `No encontramos "${buscador.value.trim()}" en la carta. Prueba con otra palabra.`;
    };

    buscador.addEventListener('input', filtrar);
    buscador.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') buscador.blur(); // Oculta el teclado del celular
    });

    // Al saltar a una categoría se quita el filtro, para que la sección exista en pantalla
    document.querySelectorAll('a[href^="#"]').forEach((enlace) => {
        enlace.addEventListener('click', () => {
            if (!buscador.value) return;
            buscador.value = '';
            filtrar();
        });
    });
};

// --- 5. PRODUCTOS AGOTADOS ---
// Con "disponible" apagado, el producto se ve en la carta pero no se puede abrir ni pedir

// Precio y botón comparten la última fila en las tarjetas con foto
const ponerBoton = (item, boton) => {
    const detalles = item.querySelector('.details');
    if (!detalles) {
        item.append(boton);
        return;
    }
    const fila = crear('div', { className: 'card-actions' });
    if (detalles.lastElementChild.matches('.price')) fila.append(detalles.lastElementChild);
    fila.append(boton);
    detalles.append(fila);
};

const marcarAgotado = (item) => {
    item.classList.add('agotado');
    if (item.matches('button')) {
        item.disabled = true; // style.css cambia el "+" por "Agotado"
        return;
    }
    item.querySelector('.card-btn').disabled = true;
    const agotado = crear('button', { type: 'button', className: 'add-btn', disabled: true }, 'Agotado');
    const boton = item.querySelector('.add-btn');
    if (boton) boton.replaceWith(agotado);
    else ponerBoton(item, agotado);
};

// Alguien puede dejar la carta abierta por horas: se vuelve a mirar qué se agotó al regresar a la página,
// al abrir el pedido y justo antes de enviarlo
const revisarDisponibles = async () => {
    let disponibles;
    try {
        disponibles = new Set(prepararFichas(await leerCarta()).filter(({ ficha }) => ficha.disponible).map(({ ficha }) => ficha.id));
    } catch { /* Sin conexión: se sigue con lo que ya se sabía */ }
    if (!disponibles?.size) return;

    fichaDe.forEach((ficha, item) => {
        if (!ficha.disponible || disponibles.has(ficha.id)) return;
        ficha.disponible = false;
        if (productoDe.has(item)) productoDe.get(item).disponible = false;
        marcarAgotado(item);
    });
    quitarNoDisponibles();
};

const initAgotados = () => {
    botonCarrito.addEventListener('click', revisarDisponibles);
    formDatos.addEventListener('submit', revisarDisponibles);
    document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') revisarDisponibles();
    });
};

const avisarAgregado = (agregado, nombre) => {
    mostrarAviso(agregado ? `✓ ${nombre} agregado a tu pedido` : `${nombre} ya no está disponible`);
};

// --- 6. VENTANA DE PRODUCTO ---
const initModal = () => {
    const modal = document.getElementById('product-modal');
    const dialog = modal.querySelector('.modal-content');
    const modalImg = document.getElementById('modal-img');
    const modalIcon = document.getElementById('modal-icon');
    const modalIlustracion = document.getElementById('modal-ilustracion');
    const modalTitle = document.getElementById('modal-title');
    const modalDesc = document.getElementById('modal-desc');
    const modalForm = document.getElementById('modal-form');
    const modalCantidad = document.getElementById('modal-cantidad');
    const modalTotal = document.getElementById('modal-total');
    const pieAgregar = document.getElementById('modal-agregar');
    const pieConsulta = document.getElementById('modal-consulta');
    let botonOrigen = null;
    let producto = null;
    let cantidad = 1;

    // Grupo de casillas: una sola respuesta (radio) o varias (checkbox)
    const crearGrupo = (titulo, tipo, name, filas) => crear('fieldset', { className: 'option-group' },
        crear('legend', {}, titulo),
        ...filas.map(({ texto, precio }) => {
            const fila = crear('label', { className: 'option-row' },
                crear('input', { type: tipo, name, value: texto, required: tipo === 'radio' }),
                crear('span', {}, texto));
            if (precio !== undefined) fila.append(crear('span', { className: 'btn-price' }, precio));
            return fila;
        }));

    const marcados = (name) => [...modalForm.querySelectorAll(`[name="${name}"]:checked`)].map((x) => x.value);

    const lineaActual = (datos = {}) => nuevaLinea(producto.id, {
        opcion: marcados('opcion')[0] || '',
        elecciones: marcados('eleccion'),
        salsas: marcados('salsa'),
        adiciones: marcados('adicion'),
        llevar: marcados('llevar'),
        cantidad,
        ...datos,
    });

    // Salsas para llevar: plegadas hasta que se tocan, con "Ninguna" marcada al empezar
    const crearLlevar = () => {
        const grupo = crearGrupo('', 'checkbox', 'llevar', CONFIG.salsasParaLlevar.lista.map((texto) => ({ texto })));
        grupo.classList.add('option-group--inline');
        grupo.querySelector('legend').after(crear('label', { className: 'option-row option-row--all' },
            crear('input', { type: 'checkbox', name: 'llevar-ninguna', checked: true }),
            crear('span', {}, 'Ninguna')));
        return crear('details', { className: 'llevar' },
            crear('summary', {},
                crear('span', { className: 'llevar-textos' },
                    crear('span', { className: 'llevar-titulo' }, 'Salsas aparte para llevar'),
                    crear('span', { className: 'llevar-resumen' }, 'Ninguna'))),
            grupo);
    };

    // Una observación por unidad ("Hamburguesa 1", "Hamburguesa 2"...). Con muchas, un solo campo para todas
    const NOTAS_POR_UNIDAD = 10;
    const pintarNotas = () => {
        const campos = modalForm.querySelector('.notas-campos');
        if (!campos) return;
        const previas = [...campos.querySelectorAll('input')].map((x) => x.value);
        const porUnidad = cantidad > 1 && cantidad <= NOTAS_POR_UNIDAD;
        const etiqueta = (i) => {
            if (porUnidad) return `${producto.observacion.unidad} ${i + 1}`;
            return cantidad > 1 ? `Para todas (${cantidad})` : '';
        };
        campos.replaceChildren(...Array.from({ length: porUnidad ? cantidad : 1 }, (_, i) => {
            const campo = crear('input', {
                type: 'text', name: 'nota', maxLength: LARGO_NOTA, autocomplete: 'off',
                value: previas[i] ?? '', placeholder: `Ej.: ${producto.observacion.ejemplo}`,
            });
            if (!etiqueta(i)) campo.setAttribute('aria-label', 'Observación');
            return crear('label', { className: 'field nota' }, etiqueta(i), campo);
        }));
    };

    const actualizar = () => {
        // "Elige 2": al completar la cantidad se bloquean las demás casillas
        const elecciones = [...modalForm.querySelectorAll('[name="eleccion"]')];
        if (elecciones.length) {
            const faltan = producto.elige - marcados('eleccion').length;
            elecciones.forEach((x) => { x.disabled = faltan === 0 && !x.checked; });
            elecciones.find((x) => !x.disabled).setCustomValidity(faltan ? `Elige ${producto.elige} opciones.` : '');
            elecciones.slice(1).forEach((x) => x.setCustomValidity(''));
            if (!faltan) elecciones.forEach((x) => x.setCustomValidity(''));
        }

        pintarCantidad(modalCantidad, cantidad, producto.nombre, (nueva) => {
            const subio = nueva > cantidad;
            cantidad = nueva;
            pintarNotas();
            actualizar();
            enfocarCantidad(modalCantidad, subio);
        });

        // Salsas para llevar: al llegar al máximo se bloquean las demás; sin ninguna, queda "Ninguna"
        const llevar = [...modalForm.querySelectorAll('[name="llevar"]')];
        if (llevar.length) {
            const elegidas = marcados('llevar');
            llevar.forEach((x) => { x.disabled = elegidas.length >= producto.llevar && !x.checked; });
            modalForm.querySelector('[name="llevar-ninguna"]').checked = !elegidas.length;
            modalForm.querySelector('.llevar-resumen').textContent = elegidas.join(', ') || 'Ninguna';
            modalForm.querySelector('.llevar legend').textContent = `Van aparte, no encima. Gratis: elige hasta ${producto.llevar}${cantidad > 1 ? ' por unidad' : ''}.`;
        }

        const linea = lineaActual();
        const faltaOpcion = producto.opciones.length > 0 && !linea.opcion;
        // El botón dice cuánto suma al pedido: producto y adiciones ("Agregar $34.400")
        const adicionesTotal = precioAdiciones(linea) * cantidad;
        const sinPrecio = precioUnitario(linea) === null;
        if (faltaOpcion || (sinPrecio && !adicionesTotal)) modalTotal.textContent = '';
        else modalTotal.textContent = sinPrecio ? `${formatoPesos(adicionesTotal)} + por confirmar` : formatoPesos(precioUnitario(linea) * cantidad);

        // El precio grande muestra la suma: "$26.900 + $7.500 = $34.400"
        const precioVisible = modalForm.querySelector('.modal-price');
        if (precioVisible) {
            const base = producto.precio === null ? 'Precio por confirmar' : formatoPesos(producto.precio);
            const adiciones = precioAdiciones(linea);
            // \u00a0 (espacio que no separa): en pantallas angostas "+ $7.500" y "= $34.400" no se parten
            const suma = producto.precio === null ? '' : ` =\u00a0${formatoPesos(producto.precio + adiciones)}`;
            precioVisible.textContent = adiciones ? `${base} +\u00a0${formatoPesos(adiciones)}${suma}` : base;
        }
    };

    const pintarFormulario = () => {
        const grupos = [];
        if (producto.opciones.length) {
            grupos.push(crearGrupo('Elige una opción', 'radio', 'opcion',
                producto.opciones.map(({ label, precio }) => ({ texto: label, precio: textoPrecio(precio) }))));
        }
        if (producto.elige) {
            grupos.push(crearGrupo(`Elige ${producto.elige}`, 'checkbox', 'eleccion',
                producto.eligeDe.map((texto) => ({ texto }))));
        }
        if (producto.salsas.length) {
            const salsas = crearGrupo(producto.tituloSalsas, 'checkbox', 'salsa',
                producto.salsas.map((texto) => ({ texto })));
            salsas.classList.add('option-group--inline');
            if (producto.botonTodas) {
                salsas.querySelector('legend').after(crear('label', { className: 'option-row option-row--all' },
                    crear('input', { type: 'checkbox', name: 'todas-las-salsas' }),
                    crear('span', {}, 'Todas las salsas')));
            }
            if (producto.ayudaSalsas) salsas.querySelector('legend').after(crear('p', { className: 'option-ayuda' }, producto.ayudaSalsas));
            grupos.push(salsas);
        }
        if (producto.llevar) grupos.push(crearLlevar());
        if (producto.adiciones.length) {
            const esCombo = producto.adiciones.some(({ combo }) => combo);
            grupos.push(crearGrupo(esCombo ? 'Llévalo en combo (opcional)' : 'Adiciones', 'checkbox', 'adicion',
                producto.adiciones.map(({ nombre, precio }) => ({ texto: nombre, precio: `+${formatoPesos(precio)}` }))));
        }
        if (producto.observacion) {
            grupos.push(crear('fieldset', { className: 'option-group notas' },
                crear('legend', {}, '¿Lo quieres sin algún ingrediente? (opcional)'),
                crear('p', { className: 'option-ayuda' }, 'Escribe aquí lo que le quitamos o cambiamos, por ejemplo: sin cebolla.'),
                crear('div', { className: 'notas-campos' })));
        }
        if (!producto.opciones.length) grupos.unshift(crear('p', { className: 'modal-price' })); // Lo llena actualizar()
        modalForm.replaceChildren(...grupos);
        pintarNotas();
        actualizar();
    };

    const abrirModal = (item, origen) => {
        if (!fichaDe.get(item).disponible) return;
        producto = productoDe.get(item) || null;
        cantidad = 1;
        const { titulo, detalle, consulta } = fichaDe.get(item);

        // Foto del plato (o su ilustración si no tiene) e ícono gigante para las bebidas
        const usaIcono = item.matches('.drink-item, .flavor-tag');
        const foto = item.querySelector('img:not([hidden])');
        const ilustracion = !foto && ilustracionDe.get(item);
        modalImg.hidden = !foto;
        modalIcon.hidden = !usaIcono;
        modalIlustracion.hidden = !ilustracion;
        modalImg.removeAttribute('src'); // Evita ver por un instante la foto anterior
        if (usaIcono) {
            modalIcon.className = item.querySelector('i')?.className
                || item.closest('[data-icon]')?.dataset.icon
                || DEFAULT_DRINK_ICON;
        } else if (foto) {
            modalImg.classList.remove('img-fallback');
            modalImg.src = foto.src;
            modalImg.alt = titulo;
        } else {
            modalIlustracion.replaceChildren(ilustracion.cloneNode(true));
        }

        modalTitle.textContent = titulo;
        modalDesc.textContent = detalle;
        modalDesc.hidden = !detalle;

        pieAgregar.hidden = !producto;
        pieConsulta.hidden = !consulta;
        if (consulta) document.getElementById('modal-whatsapp').href = whatsappLink(consulta);
        if (producto) pintarFormulario();
        else modalForm.replaceChildren();

        botonOrigen = origen || (item.matches('button') ? item : item.querySelector('.card-btn'));
        modal.classList.add('active');
        dialog.querySelector('.modal-body').scrollTop = 0;
        dialog.focus({ preventScroll: true });
    };

    const cerrarModal = () => {
        modal.classList.remove('active');
        botonOrigen?.focus({ preventScroll: true });
    };

    // Mantiene el tabulador dentro de la ventana mientras está abierta
    const retenerFoco = (e) => {
        const controles = [...dialog.querySelectorAll('a[href], button:not(:disabled), input:not(:disabled)')]
            .filter((el) => el.getClientRects().length > 0);
        const primero = controles[0];
        const ultimo = controles[controles.length - 1];
        const actual = document.activeElement;

        if (e.shiftKey && (actual === primero || actual === dialog)) {
            e.preventDefault();
            ultimo.focus();
        } else if (!e.shiftKey && actual === ultimo) {
            e.preventDefault();
            primero.focus();
        }
    };

    modalForm.addEventListener('change', ({ target }) => {
        // Escribir una observación no cambia nada más; así no se redibujan los botones que se van a tocar
        if (target.name === 'nota') return;
        const casillas = (name) => [...modalForm.querySelectorAll(`[name="${name}"]`)];

        // "Todas las salsas" marca o desmarca todas; si luego se quita una, deja de estar marcada
        if (target.name === 'todas-las-salsas') casillas('salsa').forEach((x) => { x.checked = target.checked; });
        casillas('todas-las-salsas').forEach((x) => { x.checked = casillas('salsa').every((salsa) => salsa.checked); });

        // "Ninguna" quita las salsas para llevar; marcar una salsa quita "Ninguna" (actualizar)
        if (target.name === 'llevar-ninguna' && target.checked) casillas('llevar').forEach((x) => { x.checked = false; });

        // Solo un combo a la vez: al marcar uno se desmarca el otro
        const esCombo = ({ value }) => producto.adiciones.some(({ nombre, combo }) => combo && nombre === value);
        if (target.name === 'adicion' && target.checked && esCombo(target)) {
            casillas('adicion').filter((x) => x !== target && esCombo(x)).forEach((x) => { x.checked = false; });
        }
        actualizar();
    });
    modalForm.addEventListener('submit', (e) => {
        e.preventDefault(); // Solo llega aquí si se eligieron las opciones obligatorias
        // Las unidades con la misma observación van juntas; cada observación distinta, en su propia línea
        const notas = [...modalForm.querySelectorAll('[name="nota"]')].map((x) => limpiar(x.value).slice(0, LARGO_NOTA));
        const grupos = new Map();
        if (notas.length > 1) notas.forEach((nota) => grupos.set(nota, (grupos.get(nota) || 0) + 1));
        else grupos.set(notas[0] || '', cantidad);
        const agregado = [...grupos].every(([nota, unidades]) => agregarAlCarrito(lineaActual({ nota, cantidad: unidades })));
        cerrarModal();
        avisarAgregado(agregado, producto.nombre);
    });

    document.querySelectorAll(SELECTOR_ITEMS).forEach((item) => {
        if (!fichaDe.get(item).disponible) {
            marcarAgotado(item);
            return;
        }
        item.addEventListener('click', () => abrirModal(item));

        const itemProducto = productoDe.get(item);
        if (!itemProducto || item.matches('button')) return; // Las bebidas ya son un botón

        // Botón "Agregar": si no hay nada que elegir, va directo al carrito
        const { id, nombre, opciones, elige, salsas, adiciones, llevar, observacion } = itemProducto;
        const hayQueElegir = opciones.length || elige || salsas.length || adiciones.length || llevar || observacion;
        const boton = crearBoton('add-btn', 'Agregar', (e) => {
            e.stopPropagation();
            if (hayQueElegir) {
                abrirModal(item, boton);
            } else {
                avisarAgregado(agregarAlCarrito(nuevaLinea(id)), nombre);
            }
        }, `Agregar ${nombre}`);
        ponerBoton(item, boton);
    });

    modal.querySelector('.close-modal').addEventListener('click', cerrarModal);
    modal.addEventListener('click', (e) => {
        if (e.target === modal) cerrarModal();
    });
    document.addEventListener('keydown', (e) => {
        if (!modal.classList.contains('active')) return;
        if (e.key === 'Escape') cerrarModal();
        if (e.key === 'Tab') retenerFoco(e);
    });
};

// --- 7. POSICIÓN EN LA PÁGINA ---
// Los productos llegan después que el resto: al recargar, o al abrir un enlace a una sección (#pizzas),
// hay que volver al lugar correcto cuando la carta ya está dibujada.
const CLAVE_POSICION = 'delicious-posicion';

window.addEventListener('pagehide', () => {
    try {
        sessionStorage.setItem(CLAVE_POSICION, window.scrollY);
    } catch { /* Sin almacenamiento: solo se pierde la posición */ }
});

const volverALaPosicion = () => {
    const esVisitaNueva = performance.getEntriesByType('navigation')[0]?.type === 'navigate';
    if (esVisitaNueva) {
        if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView({ behavior: 'instant' });
        return;
    }
    try {
        const posicion = sessionStorage.getItem(CLAVE_POSICION);
        if (posicion !== null) window.scrollTo({ top: Number(posicion), behavior: 'instant' });
    } catch { /* Sin almacenamiento: se queda donde lo dejó el navegador */ }
};

// --- 8. ARRANQUE: primero los productos y después lo que depende de ellos ---
const iniciar = async () => {
    try {
        pintarCarta(await leerCarta());
    } catch (error) {
        console.error(error);
        const mensaje = document.getElementById('sin-resultados');
        mensaje.textContent = 'No pudimos cargar los productos. Recarga la página o escríbenos por WhatsApp.';
        mensaje.hidden = false;
        return;
    }
    initIlustraciones();
    iniciarCarrito();
    initScrollSpy();
    initBuscador(); // Antes que la ventana: así el texto "Agregar" no entra en la búsqueda
    initModal();
    initAgotados();
    volverALaPosicion();
};
iniciar();
