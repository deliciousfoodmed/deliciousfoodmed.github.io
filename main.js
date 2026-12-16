// main.js se carga con "defer": cuando se ejecuta, el HTML ya está listo.

const PHONE_NUMBER = '573027569197';
const FALLBACK_IMG = 'img/logo.jpg';
const DEFAULT_DRINK_ICON = 'fas fa-glass-whiskey'; // Para sabores sin ícono propio (Mora, Mango...)

const whatsappLink = (mensaje) => `https://wa.me/${PHONE_NUMBER}?text=${encodeURIComponent(mensaje)}`;

// --- 1. FIX PARA IPHONE ---
// Necesario para que el efecto CSS :active funcione al tocar en iOS
document.body.addEventListener('touchstart', () => {}, { passive: true });

// --- 2. IMÁGENES ROTAS: mostrar el logo en su lugar ---
const ponerLogo = (img) => {
    if (img.classList.contains('img-fallback')) return; // Evita un bucle si el logo también falla
    img.classList.add('img-fallback');
    img.src = FALLBACK_IMG;
};

// Los errores de imagen no "burbujean", por eso se escuchan en fase de captura
document.addEventListener('error', (e) => {
    if (e.target instanceof HTMLImageElement) ponerLogo(e.target);
}, true);

// Imágenes que fallaron antes de que cargara este archivo
document.querySelectorAll('img[src]').forEach((img) => {
    if (img.complete && img.naturalHeight === 0) ponerLogo(img);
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
            if (posicion >= inicio && posicion < inicio + section.clientHeight) current = section.id;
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

// --- 4. VENTANA DE PRODUCTO ---
const obtenerOpciones = ({ dataset }) => {
    const opciones = [
        { label: 'Personal', price: dataset.pPersonal },
        { label: 'Grande', price: dataset.pGrande },
        { label: 'Familiar', price: dataset.pFamiliar },
    ];
    for (let i = 1; i <= 3; i++) {
        opciones.push({ label: dataset[`label-${i}`], price: dataset[`price-${i}`] });
    }
    return opciones.filter(({ label, price }) => label && price);
};

const initModal = () => {
    const modal = document.getElementById('product-modal');
    const dialog = modal.querySelector('.modal-content');
    const modalImg = document.getElementById('modal-img');
    const modalIcon = document.getElementById('modal-icon');
    const modalTitle = document.getElementById('modal-title');
    const modalDesc = document.getElementById('modal-desc');
    const modalPrice = document.getElementById('modal-price');
    const modalWs = document.getElementById('modal-whatsapp');
    const standardFooter = document.getElementById('modal-standard-footer');
    const multiOptions = document.getElementById('modal-multi-options');
    const optionsContainer = document.getElementById('options-container');
    let botonOrigen = null;

    const crearBotonOpcion = (title, { label, price }) => {
        const btn = document.createElement('a');
        btn.className = 'size-btn';
        btn.href = whatsappLink(`Hola, quiero pedir: ${title} - Opción: ${label} (${price})`);
        btn.target = '_blank';
        btn.rel = 'noopener';

        const precio = document.createElement('span');
        precio.className = 'btn-price';
        precio.textContent = price;

        btn.append(`${label} `, precio);
        return btn;
    };

    const abrirModal = (item) => {
        const title = item.dataset.title
            || item.querySelector('h3')?.innerText.trim()
            || item.innerText.trim().split('\n')[0];
        const desc = item.dataset.desc || item.querySelector('.desc')?.textContent.trim() || '';

        // Foto para los platos, ícono gigante para bebidas y sabores
        const usaIcono = item.matches('.drink-item, .flavor-tag');
        modalImg.hidden = usaIcono;
        modalIcon.hidden = !usaIcono;
        modalImg.removeAttribute('src'); // Evita ver por un instante la foto anterior
        if (usaIcono) {
            modalIcon.className = item.querySelector('i')?.className || DEFAULT_DRINK_ICON;
        } else {
            modalImg.classList.remove('img-fallback');
            modalImg.src = item.querySelector('img')?.src || FALLBACK_IMG;
            modalImg.alt = title;
        }

        modalTitle.textContent = title;
        modalDesc.textContent = desc;

        // Varios tamaños u opciones, o un solo precio
        const opciones = obtenerOpciones(item);
        const tieneOpciones = opciones.length > 0;
        standardFooter.hidden = tieneOpciones;
        multiOptions.hidden = !tieneOpciones;
        if (tieneOpciones) {
            optionsContainer.replaceChildren(...opciones.map((opcion) => crearBotonOpcion(title, opcion)));
        } else {
            modalPrice.textContent = item.querySelector('.price')?.textContent || 'Consultar';
            modalWs.href = whatsappLink(`Hola, me gustaría pedir: ${title}`);
        }

        botonOrigen = item.matches('button') ? item : item.querySelector('.card-btn');
        modal.classList.add('active');
        dialog.scrollTop = 0;
        dialog.focus({ preventScroll: true });
    };

    const cerrarModal = () => {
        modal.classList.remove('active');
        botonOrigen?.focus({ preventScroll: true });
    };

    // Mantiene el tabulador dentro de la ventana mientras está abierta
    const retenerFoco = (e) => {
        const controles = [...dialog.querySelectorAll('a[href], button')]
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

    document.querySelectorAll('.product-card, .pizza-card, .drink-item, .flavor-tag, .mini-card, .reference-card')
        .forEach((item) => item.addEventListener('click', () => abrirModal(item)));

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

initScrollSpy();
initModal();
