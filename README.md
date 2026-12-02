# Boutique de Pizzas · Pedidos por WhatsApp

Web para que los clientes de Boutique de Pizzas armen el pedido desde el celular y lo manden por WhatsApp ya ordenado. La primera versión no muestra precios: el local los confirma por WhatsApp junto con la demora.

HTML, CSS y JavaScript puro. Sin frameworks, sin dependencias y sin compilar: se sube tal cual.

## Archivos

```
index.html          estructura, SEO y Open Graph
css/styles.css      estilos (mobile first)
js/menu.js          LA CARTA: productos, horarios, WhatsApp, medios de pago
js/app.js           lógica: armado de pizzas, carrito, formulario y mensaje
img/                favicon, ícono de iPhone e imagen para compartir (og.png)
```

## Cómo subirla al servidor de Boutique

1. Entrar al administrador de archivos del hosting (cPanel) o por FTP.
2. Dentro de `public_html`, crear la carpeta `pedidos`.
3. Subir **todo** el contenido de este repo a esa carpeta, respetando las subcarpetas.
4. Queda en `https://boutiquedepizzas.com.ar/pedidos/`.

WordPress no se toca: una carpeta real dentro de `public_html` tiene prioridad sobre las páginas de WordPress.

Si se usa otra dirección, hay que actualizar las URL de `canonical` y `og:` en `index.html`.

## Qué se edita y dónde

Todo está en `js/menu.js`:

- **Número de WhatsApp** que recibe los pedidos: `whatsapp: "5491167273720"`. El formato es 549 + código de área sin 0 + número sin 15.
- **Horarios**: los usa el indicador "Abierto / Cerrado".
- **Medios de pago**: la lista del desplegable.
- **Productos**: agregar, sacar o renombrar. Cada producto tiene un `id` único.
- **Promos**: el campo `turno` muestra la etiqueta "Mediodía" o "Noche" y define el orden en que aparecen.

## Pizzas

- **Gigante**: entera, mitad y mitad, 3 gustos (½ + ¼ + ¼) o 4 gustos (¼ cada uno).
- **Chica**: entera o mitad y mitad.

Si se repite un gusto (por ejemplo, dos cuartos de muzzarella), el mensaje lo agrupa como ½.

## Precios (para más adelante)

La web ya está preparada para mostrarlos:

- en cada producto: `price: 4500`
- en pizzas, por tamaño: `prices: { G: 18000, CH: 12000 }`

Cuando todos los productos del pedido tienen precio, la web y el mensaje muestran el total estimado. En las pizzas por gustos se calcula según la fracción de cada gusto. Mientras falte algún precio, no se muestra nada.

Próximo paso: que los precios se actualicen subiendo un Excel.

## El mensaje de WhatsApp

Usa el formato propio de WhatsApp (`*negrita*`, `_cursiva_` y listas). Ejemplo:

```
*NUEVO PEDIDO · Boutique de Pizzas*
Pedido N.º 4778 · mié 02/12 21:14 h

*PIZZAS*
• *1 × Pizza gigante · 3 gustos*
    - ½ Muzzarella
    - ¼ Jamón
    - ¼ Fugazzeta
    _Aclaración: bien cocida_

*EMPANADAS*
• *2 × Empanada de pollo*

*ENTREGA:* Delivery
*Nombre:* …
*Teléfono:* …
*Dirección:* …
*Pago:* Efectivo
```

## Respuesta automática en WhatsApp Business

En WhatsApp Business: **Herramientas para la empresa → Mensaje de bienvenida**. Tiene un máximo de 200 caracteres:

> ¡Hola! Gracias por escribirnos 🍕 Armá tu pedido acá y te confirmamos precio y demora: boutiquedepizzas.com.ar/pedidos

Hay dos límites de la app (no de esta web):

- El mensaje de bienvenida solo sale la **primera vez** que alguien escribe o si pasaron **14 días** sin hablar. Para los clientes frecuentes conviene crear también una **respuesta rápida**, por ejemplo `/pedido`, con el mismo texto.
- La app no permite botones en estos mensajes, así que el link se manda como texto. Igual se puede tocar.

---

Diseñado por [Mapa Bianchi](https://mapabianchi.online)
