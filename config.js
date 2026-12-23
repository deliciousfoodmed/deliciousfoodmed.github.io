/* =========================================================
   CONFIGURACIÓN DE LA CARTA
   Este es el único archivo que hay que tocar para cambiar el
   número de WhatsApp, las salsas, las adiciones y los pagos.
   (Los productos y sus precios están en data/productos.json)
   ========================================================= */
const CONFIG = {
    // Número que recibe los pedidos: 57 (Colombia) + celular, sin espacios ni signos
    whatsapp: '573027569197',

    // Enlace de Google Maps del local: lo usan la burbuja y el botón "Cómo llegar".
    // Vacío ('') = no se muestran. La dirección escrita está en index.html (sección "visitanos")
    ubicacion: 'https://maps.app.goo.gl/8Rn4PATpvCVAvwvr7',

    // Salsas que van ENCIMA del producto. "secciones" es el "id" de cada sección en index.html.
    // "ayuda" es la frase corta debajo del título; "enMensaje" es como sale en el WhatsApp.
    // botonTodas: true agrega arriba una casilla para marcarlas todas de una vez
    salsas: [
        {
            titulo: 'Salsas para agregarle encima a tu pedido',
            ayuda: 'Las servimos encima de tu comida. Elige las que quieras, o ninguna.',
            enMensaje: 'Salsas encima',
            lista: ['Ajo', 'Rosada', 'Roja', 'BBQ', 'Maíz', 'Queso', 'Ahumada', 'Mostaza', 'Piña'],
            secciones: ['pepitos', 'picadas', 'chuzos', 'salchipapas', 'especiales', 'chilon-papa-ranch', 'maicito', 'burrito'],
            botonTodas: true,
        },
        {
            titulo: 'Salsas de la casa para agregarle a tu pedido',
            ayuda: 'Se las ponemos a tu comida al prepararla. Elige las que quieras, o ninguna.',
            enMensaje: 'Salsas de la casa (en la preparación)',
            lista: ['Ajo', 'Rosada', 'Mostaza', 'Piña'],
            secciones: ['hamburguesas', 'perros', 'infantil'],
            botonTodas: false,
        },
    ],

    // Salsas para llevar (gratis): van APARTE, no encima. Se muestran plegadas, con la opción "Ninguna".
    // "cantidad" dice cuántas puede elegir el cliente por cada unidad, según la sección
    salsasParaLlevar: {
        lista: ['Ajo', 'Rosada', 'Maíz', 'Queso', 'BBQ', 'Roja', 'Mostaza', 'Piña artesanal', 'Ahumada'],
        cantidad: {
            hamburguesas: 2, perros: 2, pepitos: 2, chuzos: 2, infantil: 2,
            picadas: 4, salchipapas: 4, especiales: 4, 'chilon-papa-ranch': 4, maicito: 4, burrito: 4,
        },
    },

    // Secciones donde el cliente escribe una observación para cada unidad ("sin cebolla", "partida"...).
    // "unidad" es el nombre de cada una: "Hamburguesa 1", "Hamburguesa 2"... "ejemplo" sale en gris dentro del cuadro
    observaciones: {
        entradas: { unidad: 'Entrada', ejemplo: 'sin guacamole' },
        hamburguesas: { unidad: 'Hamburguesa', ejemplo: 'partida, sin cebolla' },
        perros: { unidad: 'Perro', ejemplo: 'sin cebolla, sin ripio' },
        pepitos: { unidad: 'Pepito', ejemplo: 'sin vegetales' },
        picadas: { unidad: 'Picada', ejemplo: 'sin chorizo' },
        chuzos: { unidad: 'Unidad', ejemplo: 'bien asado' },
        salchipapas: { unidad: 'Salchipapa', ejemplo: 'sin cebolla caramelizada' },
        especiales: { unidad: 'Sándwich', ejemplo: 'sin cebolla caramelizada' },
        'chilon-papa-ranch': { unidad: 'Unidad', ejemplo: 'sin cebolla, sin jalapeño' },
        maicito: { unidad: 'Maicito', ejemplo: 'sin tocineta' },
        burrito: { unidad: 'Burrito', ejemplo: 'sin vegetales' },
        infantil: { unidad: 'Unidad', ejemplo: 'sin tomate' },
        pizzas: { unidad: 'Pizza', ejemplo: 'sin cebolla, sin champiñones' },
    },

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
    papitas: { id: 'papitas-queso-mozzarella', nombre: 'Papitas con queso mozzarella', precio: 7500 },
    // "id" es el de data/productos.json. Si la bebida tiene varias presentaciones, "opcion" dice cuál se ofrece
    bebidasSugeridas: [
        { id: 'gaseosa-coca-cola', opcion: '400 ml' },
        { id: 'gaseosa-coca-cola', opcion: '1.5 lt' },
        { id: 'gaseosa-colombiana', opcion: 'Mini 250 ml' },
        { id: 'limonada-natural' },
        { id: 'jugos-hit', opcion: 'Personal 400 ml' },
        { id: 'agua-sin-gas' },
    ],

    // Formas de pago. Con "Efectivo" se pregunta además con cuánto paga
    formasDePago: ['Efectivo', 'Transferencia'],
};
