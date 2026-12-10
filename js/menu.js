/*
 * Carta de Boutique de Pizzas.
 * Para editar: cambiar nombres, descripciones o agregar ítems acá.
 * Precios: cada ítem acepta `price` (número) o, en las pizzas, `prices: { G: 0, CH: 0 }`.
 * Si un precio está en null no se muestra en la web (primera versión sin precios).
 */
window.BOUTIQUE = {
  nombre: "Boutique de Pizzas",
  // En la demo (vercel.app) los pedidos van al WhatsApp de Mapa (+54 9 11 5644-8492)
  // para no llenar de mensajes de prueba a Boutique. Instalada en su dominio, va al de Boutique.
  whatsapp: /\.vercel\.app$/.test(location.hostname) ? "5491156448492" : "5491167273720", // Boutique: +54 9 11 6727-3720
  telefono: "4546-2400",
  direccion: "Ciudad de la Paz 3206, CABA",
  web: "https://boutiquedepizzas.com.ar",

  // 0 = domingo … 6 = sábado. Horas en formato "HH:MM". "24:00" = medianoche.
  horarios: [
    { dias: [1, 2, 3, 4, 5, 6], desde: "12:00", hasta: "15:30", turno: "mediodia" },
    { dias: [1, 2, 3, 4], desde: "19:00", hasta: "23:30", turno: "noche" },
    { dias: [5, 6, 0], desde: "19:00", hasta: "24:00", turno: "noche" }
  ],

  // Cards que se muestran siempre en "Tu pedido" (ids de la carta)
  sugeridos: ["b1", "b5", "po4", "b2", "b6", "po1", "b7", "po5"],

  pagos: ["Efectivo", "Mercado Pago (QR)", "Tarjeta de débito", "Tarjeta de crédito"],

  categorias: [
    {
      id: "promos",
      nombre: "Promos",
      items: [
        { id: "pm1", nombre: "Tarta individual con mix de verdes", turno: "mediodia",
          grupos: [{ id: "sabor", label: "Elegí el sabor de la tarta", msg: "Sabor", tipo: "select", requerido: true,
            opciones: ["Jamón y muzzarella", "Panceta y puerro a la crema", "Verdura, salsa blanca y muzzarella", "Zapallo y hongos", "Brócoli a los 4 quesos"] }] },
        { id: "pm2", nombre: "Ensalada a elegir", turno: "mediodia",
          grupos: [{ id: "ensalada", label: "Elegí la ensalada", msg: "Ensalada", tipo: "radio", requerido: true,
            opciones: ["Clásica", "Caesar", "Capresse", "Azul", "Tuna", "Crocante"] }] },
        { id: "pm3", nombre: "3 empanadas o canastitas", turno: "mediodia",
          grupos: [{ id: "empas", label: "Elegí 3 gustos", tipo: "cantidad", total: 3, desdeCategorias: ["empanadas", "canastitas"] }] },
        { id: "pm4", nombre: "Hamburguesa completa con papas fritas", turno: "mediodia" },

        { id: "pn5", nombre: "Pizza chica de jamón y morrones + 2 fainá", turno: "noche", comen: "2" },
        { id: "pn6", nombre: "Pizza gigante de muzzarella + 2 fainá", turno: "noche", comen: "3 a 4" },
        { id: "pn7", nombre: "Pizza gigante de muzzarella + Coca-Cola 1,5 L", turno: "noche", comen: "3 a 4" },
        { id: "pn8", nombre: "Pizza gigante de muzzarella + 6 empanadas o canastitas", turno: "noche", comen: "4 a 5",
          grupos: [{ id: "empas", label: "Elegí 6 gustos", tipo: "cantidad", total: 6, desdeCategorias: ["empanadas", "canastitas"] }] },
        { id: "pn9", nombre: "Pizza gigante de muzzarella + pizza gigante de jamón", turno: "noche", comen: "6 a 8" },
        { id: "pn10", nombre: "Pizza gigante de muzzarella + 1 docena de empanadas o canastitas", turno: "noche", comen: "6 a 8",
          grupos: [{ id: "empas", label: "Elegí 12 gustos", tipo: "cantidad", total: 12, desdeCategorias: ["empanadas", "canastitas"] }] }
      ]
    },
    {
      id: "pizzas",
      nombre: "Pizzas",
      tipo: "pizza",
      nota: "Gigante: 10 porciones, hasta 4 gustos. Chica: 6 porciones, hasta 2 gustos.",
      items: [
        { id: "p1", nombre: "Muzzarella" },
        { id: "p2", nombre: "Provenzal", desc: "Con muzzarella" },
        { id: "p3", nombre: "Muzzarella y rúcula" },
        { id: "p4", nombre: "Muzzarella y huevo" },
        { id: "p5", nombre: "Jamón" },
        { id: "p6", nombre: "Jamón y huevo" },
        { id: "p7", nombre: "Jamón y morrón" },
        { id: "p8", nombre: "Jamón y palmitos", desc: "Con salsa golf" },
        { id: "p9", nombre: "Jamón y ananá" },
        { id: "p10", nombre: "Jamón crudo y rúcula", desc: "Con parmesano y muzzarella" },
        { id: "p11", nombre: "Napolitana", desc: "Muzzarella, tomate en rodajas y ajo" },
        { id: "p12", nombre: "Napolitana y jamón" },
        { id: "p13", nombre: "Napolitana, jamón y huevo duro" },
        { id: "p14", nombre: "Provolone", desc: "Muzzarella, provolone y salsa de tomate" },
        { id: "p15", nombre: "Provolone y jamón" },
        { id: "p16", nombre: "4 quesos", desc: "Muzzarella, provolone, queso azul y parmesano" },
        { id: "p17", nombre: "4 quesos y jamón" },
        { id: "p18", nombre: "Margarita", desc: "Muzzarella, tomate y albahaca" },
        { id: "p19", nombre: "Peperoni" },
        { id: "p20", nombre: "Anchoas" },
        { id: "p21", nombre: "Fugazzeta", desc: "Muzzarella, cebolla y verdeo" },
        { id: "p22", nombre: "Fugazzeta con jamón" },
        { id: "p23", nombre: "Mix de hongos" },
        { id: "p24", nombre: "Cancha", desc: "Salsa de tomate con ajo" },
        { id: "p25", nombre: "Pizzaiola", desc: "Salsa de tomate, ajo y tomate en rodajas" },
        { id: "p26", nombre: "Panceta y ciruela" },
        { id: "p27", nombre: "Salteado de vegetales" },
        { id: "p28", nombre: "Espinaca a la crema" },
        { id: "p29", nombre: "Americana", desc: "Panceta, muzzarella, cheddar y huevos revueltos" },
        { id: "p30", nombre: "Pollo", desc: "Con cebolla de verdeo" },
        { id: "p31", nombre: "Lomo", desc: "Con cebolla y morrones" },
        { id: "p32", nombre: "Especial de lomo", desc: "Lomo, panceta, barbacoa y cheddar" },
        { id: "p33", nombre: "Salchichas", desc: "Salchichas alemanas y papas pay" }
      ]
    },
    {
      id: "rellenas",
      nombre: "Fugazzetas rellenas",
      items: [
        { id: "fr1", nombre: "Jamón y muzzarella", grupos: "tamanio" },
        { id: "fr2", nombre: "Especial", desc: "Muzzarella, jamón, huevo y morrones", grupos: "tamanio" },
        { id: "fr3", nombre: "Vegetariana", desc: "Muzzarella, tomate y albahaca", grupos: "tamanio" }
      ]
    },
    {
      id: "faina",
      nombre: "Fainá",
      items: [
        { id: "fa1", nombre: "Clásica" },
        { id: "fa2", nombre: "Fugazzeta con jamón" },
        { id: "fa3", nombre: "Capresse", desc: "Muzzarella, tomate y albahaca" },
        { id: "fa4", nombre: "Jamón crudo, tomate y rúcula" },
        { id: "fa5", nombre: "Jamón crudo, muzzarella, tomate y rúcula" },
        { id: "fa6", nombre: "Americana", desc: "Muzzarella, panceta, cheddar y huevos revueltos" },
        { id: "fa7", nombre: "Rellena", desc: "Muzzarella, jamón, tomate y verdeo" }
      ]
    },
    {
      id: "calzones",
      nombre: "Calzones",
      items: [
        { id: "ca1", nombre: "Super Calzone de jamón y morrón", grupos: "personas" },
        { id: "ca2", nombre: "Super Calzone de hongos y vegetales", grupos: "personas" },
        { id: "ca3", nombre: "Super Calzone de huevo, cebolla y jamón", grupos: "personas" }
      ]
    },
    {
      id: "empanadas",
      nombre: "Empanadas",
      prefijo: "Empanada de",
      items: [
        { id: "em1", nombre: "Carne suave" },
        { id: "em2", nombre: "Carne picante" },
        { id: "em3", nombre: "Carne dulce" },
        { id: "em4", nombre: "Pollo" },
        { id: "em5", nombre: "Jamón y queso" }
      ]
    },
    {
      id: "canastitas",
      nombre: "Canastitas",
      prefijo: "Canastita de",
      items: [
        { id: "cn1", nombre: "Roquefort", desc: "Muzzarella, jamón y nuez" },
        { id: "cn2", nombre: "Humita" },
        { id: "cn3", nombre: "Espinaca", desc: "Tomate, cebolla glaseada y muzzarella" },
        { id: "cn4", nombre: "Cebolla", desc: "Verdeo y muzzarella" },
        { id: "cn5", nombre: "Capresse", desc: "Muzzarella, tomate, aceitunas negras y albahaca" },
        { id: "cn6", nombre: "Jamón y palmitos", desc: "Salsa golf y muzzarella" },
        { id: "cn7", nombre: "Jamón y ananá" },
        { id: "cn8", nombre: "Jamón y provolone", desc: "Con muzzarella" },
        { id: "cn9", nombre: "Calabresa" },
        { id: "cn10", nombre: "Lomo a la barbacoa", desc: "Panceta, muzzarella y cheddar" },
        { id: "cn11", nombre: "Panceta", desc: "Muzzarella y ciruela" },
        { id: "cn12", nombre: "Jamón crudo", desc: "Muzzarella y rúcula" },
        { id: "cn13", nombre: "Hongos", desc: "Verdeo, tomate y muzzarella" },
        { id: "cn14", nombre: "Zapallo", desc: "Morrones, cebolla y champiñones" },
        { id: "cn15", nombre: "Brócoli a los 4 quesos" },
        { id: "cn16", nombre: "Puerro y panceta a la crema" },
        { id: "cn17", nombre: "Americana", desc: "Panceta, muzzarella, huevos revueltos y cheddar" },
        { id: "cn18", nombre: "Salteado de vegetales", desc: "Con muzzarella" },
        { id: "cn19", nombre: "Carbonara", desc: "Muzzarella, panceta, verdeo y yema" },
        { id: "cn20", nombre: "Pizzina", desc: "Muzzarella, salsa de pizza y orégano" },
        { id: "cn21", nombre: "Pollo al verdeo" },
        { id: "cn22", nombre: "4 quesos" },
        { id: "cn23", nombre: "Hambu", desc: "Carne, ketchup, panceta ahumada y cheddar", nuevo: true }
      ]
    },
    {
      id: "papas",
      nombre: "Papas y rabas",
      items: [
        { id: "pa1", nombre: "Papas fritas", grupos: "papas" },
        { id: "pa2", nombre: "Papas a la provenzal", grupos: "papas" },
        { id: "pa3", nombre: "Papas cheddar", desc: "Cheddar fundido y jamón crudo crocante", grupos: "papas" },
        { id: "pa4", nombre: "Papas Boutique", desc: "Huevos revueltos, verdeo y cheddar fundido", grupos: "papas" },
        { id: "ra1", nombre: "Rabas",
          grupos: [{ id: "porcion", label: "Porción", tipo: "radio", requerido: true, opciones: ["½ porción", "Porción entera"] }] }
      ]
    },
    {
      id: "hamburguesas",
      nombre: "Hamburguesas",
      nota: "En pan de papa, con papas fritas.",
      items: [
        { id: "h1", nombre: "Con queso", grupos: "hamburguesa" },
        { id: "h2", nombre: "Con jamón y queso", grupos: "hamburguesa" },
        { id: "h3", nombre: "Lechuga y tomate", grupos: "hamburguesa" },
        { id: "h4", nombre: "Completa", desc: "Jamón, queso, lechuga, tomate y huevo", grupos: "hamburguesa" },
        { id: "h5", nombre: "Con panceta y cheddar", grupos: "hamburguesa" },
        { id: "h6", nombre: "Boutique", desc: "Panceta, cheddar, barbacoa y cebollas caramelizadas", grupos: "hamburguesa" }
      ]
    },
    {
      id: "sandwiches",
      nombre: "Sándwiches",
      nota: "Acompañados de papas fritas.",
      items: [
        { id: "s1", nombre: "Especial de pollo", desc: "Pechuga grillada, muzzarella, tomate, huevo duro y mayonesa de verdeo" },
        { id: "s2", nombre: "Lomito", desc: "Lomo, panceta grillada, cheddar, huevo frito y salsa barbacoa" },
        { id: "s3", nombre: "Milanesa", desc: "Provolone, tomate, crocante de jamón crudo y mostaza dulce" },
        { id: "s4", nombre: "Suprema de pollo", desc: "Muzzarella, jamón y mayonesa de aceitunas" }
      ]
    },
    {
      id: "wraps",
      nombre: "Wraps",
      items: [
        { id: "w1", nombre: "Wrap 1", desc: "Jamón, provolone, tomate y huevo con mayonesa de aceitunas" },
        { id: "w2", nombre: "Wrap 2", desc: "Jamón crudo, rúcula, tomate, parmesano y queso crema" },
        { id: "w3", nombre: "Wrap 3", desc: "Varitas de pollo, lechuga, cheddar y mostaza dulce" },
        { id: "w4", nombre: "Wrap 4", desc: "Salmón ahumado, rúcula, cebolla colorada, tomate y queso crema" }
      ]
    },
    {
      id: "ensaladas",
      nombre: "Ensaladas",
      items: [
        { id: "en1", nombre: "Clásica", desc: "Lechuga francesa, zanahoria, tomate, provolone y huevo duro", grupos: "ensalada" },
        { id: "en2", nombre: "Caesar", desc: "Lechuga francesa, croutons, parmesano, aderezo caesar y pollo", grupos: "ensalada" },
        { id: "en3", nombre: "Caesar con varitas de pollo crocantes", grupos: "ensalada" },
        { id: "en4", nombre: "Azul", desc: "Rúcula, champiñones, queso azul, ananá y nueces", grupos: "ensalada" },
        { id: "en5", nombre: "Tuna", desc: "Arroz, atún, palmitos, zanahoria, aceitunas negras y choclo", grupos: "ensalada" },
        { id: "en6", nombre: "Crocante", desc: "Lechuga francesa, crocante de jamón crudo, tomate, croutons y cheddar", grupos: "ensalada" },
        { id: "en7", nombre: "Salmón ahumado", desc: "Rúcula, cebolla colorada, tomate, huevo y aderezo de queso crema al verdeo", grupos: "ensalada" }
      ]
    },
    {
      id: "platos",
      nombre: "Platos Boutique",
      nota: "Con la guarnición que elijas.",
      items: [
        { id: "pl1", nombre: "Pastel de papa", grupos: "guarnicion" },
        { id: "pl2", nombre: "Gratinada con salsa blanca", grupos: "guarnicion" },
        { id: "pl3", nombre: "Tortilla de papa", grupos: "guarnicion" },
        { id: "pl4", nombre: "Churrasquito a la barbacoa", grupos: "guarnicion" },
        { id: "pl5", nombre: "Pechuga al champiñón", grupos: "guarnicion" },
        { id: "pl6", nombre: "Milanesa de ternera", grupos: "guarnicion" },
        { id: "pl7", nombre: "Suprema de pollo", grupos: "guarnicion" },
        { id: "pl8", nombre: "Milanesa a la napolitana", grupos: "guarnicion" },
        { id: "pl9", nombre: "Milanesa a la suiza", grupos: "guarnicion" },
        { id: "pl10", nombre: "Suprema a la napolitana", grupos: "guarnicion" },
        { id: "pl11", nombre: "Suprema a la suiza", grupos: "guarnicion" },
        { id: "pl12", nombre: "Milanesa Boutique", desc: "Muzzarella, panceta, barbacoa, cebollas caramelizadas y cheddar", grupos: "guarnicion" },
        { id: "pl13", nombre: "Suprema Boutique", desc: "Muzzarella, panceta, barbacoa, cebollas caramelizadas y cheddar", grupos: "guarnicion" },
        { id: "pl14", nombre: "Varitas de pollo crocantes", desc: "Con mostaza dulce", grupos: "guarnicion" }
      ]
    },
    {
      id: "pastas",
      nombre: "Pastas artesanales",
      items: [
        { id: "pt1", nombre: "Cintas al huevo", desc: "Salsa rosa, jamón, champiñones y provolone", grupos: "salsa" },
        { id: "pt2", nombre: "Ñoquis de papa", desc: "Salsa fileto con pesto y cheddar", grupos: "salsa" },
        { id: "pt3", nombre: "Raviolones de espinaca", desc: "Parmesano, salsa rosa, juliana de lomo y panceta", grupos: "salsa" },
        { id: "pt4", nombre: "Sorrentinos de muzzarella y jamón", desc: "Tomate natural salteado, albahaca, aceitunas negras y aceite de oliva", grupos: "salsa" },
        { id: "pt5", nombre: "Wok", desc: "Vegetales salteados con hongos y arroz",
          grupos: [{ id: "prot", label: "¿Le sumamos algo?", tipo: "radio", requerido: false, opciones: ["Solo vegetales", "Con carne", "Con pollo"] }] }
      ]
    },
    {
      id: "postres",
      nombre: "Postres",
      items: [
        { id: "po1", unidad: "unidad", nombre: "Copa mousse de chocolate", desc: "Corazón de dulce de leche, nueces y merenguitos" },
        { id: "po2", unidad: "unidad", nombre: "Flan casero",
          grupos: [{ id: "con", label: "¿Con qué?", tipo: "radio", requerido: false, opciones: ["Solo", "Con crema", "Con dulce de leche", "Mixto"] }] },
        { id: "po4", unidad: "porción", nombre: "Chocotorta" },
        { id: "po5", unidad: "porción", nombre: "Almendrado", desc: "Con salsa Charlotte" }
      ]
    },
    {
      id: "bebidas",
      nombre: "Bebidas",
      
      items: [
        { id: "b1", nombre: "Coca-Cola", grupos: "gaseosa" },
        { id: "b2", nombre: "Coca-Cola Zero", grupos: "gaseosa" },
        { id: "b3", nombre: "Aquarius", grupos: "gaseosa" },
        { id: "b4", nombre: "Bonaqua", grupos: "gaseosa" },
        { id: "b5", nombre: "Cerveza Stella Artois", grupos: "cerveza" },
        { id: "b6", nombre: "Cerveza Quilmes", grupos: "cerveza" },
        { id: "b7", nombre: "Cerveza Corona", grupos: "cerveza" }
      ]
    }
  ],

  // Grupos de opciones reutilizables
  plantillas: {
    tamanio: [{ id: "tam", label: "Tamaño", tipo: "radio", requerido: true, opciones: ["Gigante (10 porciones)", "Chica (6 porciones)"] }],
    personas: [{ id: "per", label: "Tamaño", tipo: "radio", requerido: true, opciones: ["Para 2 personas", "Para 3 personas"] }],
    papas: [{ id: "por", label: "Porción", tipo: "radio", requerido: true, opciones: ["Simple", "Doble"] }],
    hamburguesa: [{ id: "extra", label: "Extra", tipo: "check", opciones: ["Doble carne"] }],
    ensalada: [{ id: "extra", label: "¿Le agregamos algo?", tipo: "check", opciones: ["Pollo", "Atún", "Varitas de pollo crocantes"] }],
    guarnicion: [{ id: "guar", label: "Guarnición", tipo: "radio", requerido: true, opciones: ["Papas noisette", "Puré", "Arroz blanco", "Papas bastón", "Ensalada de 3 gustos"] }],
    gaseosa: [{ id: "tam", label: "Tamaño", enNombre: true, tipo: "radio", requerido: true, opciones: ["Lata", "1 L", "1,5 L"] }],
    cerveza: [{ id: "tam", label: "Tamaño", enNombre: true, tipo: "radio", requerido: true, opciones: ["Lata", "1 L"] }],
    salsa: [{ id: "salsa", label: "Salsa", tipo: "radio", requerido: false, opciones: ["La de la receta", "Fileto", "Blanca", "Rosa", "Oliva", "Manteca", "Boloñesa", "4 quesos", "Salteado de vegetales"] }]
  }
};
