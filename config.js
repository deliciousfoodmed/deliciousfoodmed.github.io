/* =========================================================
   CONFIGURACIÓN DE LA CARTA
   Este es el único archivo que hay que tocar para cambiar el
   número de WhatsApp, las salsas, las adiciones y los pagos.
   (Los precios de los productos están en index.html)
   ========================================================= */
const CONFIG = {
    // Número que recibe los pedidos: 57 (Colombia) + celular, sin espacios ni signos
    whatsapp: '573027569197',

    // Enlace de Google Maps del local: lo usan la burbuja y el botón "Cómo llegar".
    // Vacío ('') = no se muestran. La dirección escrita está en index.html (sección "visitanos")
    ubicacion: 'https://maps.app.goo.gl/8Rn4PATpvCVAvwvr7',

    // Salsas que puede elegir el cliente. "secciones" es el "id" de cada sección en index.html.
    // botonTodas: true agrega arriba una casilla para marcarlas todas de una vez
    salsas: [
        {
            titulo: 'Salsas (elige las que quieras)',
            lista: ['Ajo', 'Rosada', 'Roja', 'BBQ', 'Maíz', 'Queso', 'Ahumada', 'Mostaza', 'Piña'],
            secciones: ['pepitos', 'picadas', 'chuzos', 'salchipapas', 'especiales', 'chilon-papa-ranch', 'maicito', 'burrito'],
            botonTodas: true,
        },
        {
            titulo: 'Salsas de la casa para la preparación',
            lista: ['Ajo', 'Rosada', 'Mostaza', 'Piña'],
            secciones: ['hamburguesas', 'perros', 'infantil'],
            botonTodas: false,
        },
    ],

    // Adiciones con costo, por sección. El precio va sin puntos.
    // combo: true = solo se puede elegir uno de los combos
    adiciones: {
        hamburguesas: [{ nombre: 'Papas a la francesa', precio: 7500 }],
        infantil: [
            { nombre: 'Combo Papitas + Gaseosa (250 ml)', precio: 10000, combo: true },
            { nombre: 'Combo Papitas + Hit Cajita (200 ml)', precio: 10000, combo: true },
        ],
    },

    // Sugerencias que aparecen justo antes de enviar el pedido
    papitas: { nombre: 'Papitas con queso mozzarella', precio: 7500 },
    // Si la bebida tiene varias presentaciones, "opcion" dice cuál se ofrece
    bebidasSugeridas: [
        { nombre: 'Gaseosa Coca Cola', opcion: '400 ml' },
        { nombre: 'Gaseosa Coca Cola', opcion: '1.5 lt' },
        { nombre: 'Gaseosa Colombiana', opcion: 'Mini 250 ml' },
        { nombre: 'Limonada Natural' },
        { nombre: 'Jugos Hit', opcion: 'Personal 400 ml' },
        { nombre: 'Agua sin gas' },
    ],

    // Formas de pago. Con "Efectivo" se pregunta además con cuánto paga
    formasDePago: ['Efectivo', 'Transferencia'],
};
