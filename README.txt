BRICK’S BAKED BITES — sitio web
================================

ARCHIVOS
- index.html: estructura, textos, SEO y datos locales de negocio.
- styles.css: identidad visual y diseño responsive.
- app.js: filtros, carrito y envío del pedido por WhatsApp.
- assets/logo-bricks.webp: logotipo/personaje proporcionado.
- assets/referencia-identidad.webp: tablero de identidad visual de referencia.

PARA PUBLICAR
1. Descomprime el ZIP.
2. Abre index.html localmente para revisar.
3. Sube todos los archivos y la carpeta assets a la raíz de tu repositorio GitHub.
4. En GitHub: Settings > Pages > Deploy from a branch > main > /(root).
5. Guarda y espera a que GitHub Pages publique el sitio.

CAMBIOS OBLIGATORIOS ANTES DE VENDER
1. En app.js, revisa WHATSAPP_NUMBER y los productos/precios dentro de PRODUCTS.
   El teléfono está configurado como 526391342577, tomando el número visible en el logotipo.
2. Los nombres, descripciones y precios del menú son ejemplos demostrativos. Sustitúyelos por tu catálogo real.
3. Confirma horarios, disponibilidad, métodos de pago, punto de entrega, cobertura y costo de envío.
4. En index.html, actualiza el texto de ubicación si deseas mostrar una dirección física.
5. Reemplaza las ilustraciones CSS de galletas por fotografías reales de producto cuando las tengas.
6. Añade URL final del sitio y una imagen social optimizada para compartir cuando publiques el dominio.

FUNCIONALIDAD
- Diseño adaptable a móvil, tablet y escritorio.
- Filtros por categoría.
- Carrito con cantidades y subtotal.
- Notas del pedido.
- Enlace de checkout a WhatsApp con resumen automático.
- Metadatos SEO y datos estructurados básicos.

LIMITACIONES IMPORTANTES
Esta entrega es una tienda front-end estática. No procesa pagos, no guarda pedidos en un servidor, no administra inventario y no confirma entregas automáticamente. WhatsApp recibe el pedido como mensaje para que el negocio lo confirme manualmente. Para pagos en línea, inventario multiusuario, cuentas, panel administrativo y seguimiento de pedidos se necesita backend y una pasarela de pago.
