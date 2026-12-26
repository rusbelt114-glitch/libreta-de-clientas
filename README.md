# Vicky Nails · Tu libreta de clientas

App web (instalable como PWA en el celular) pensada para manicuristas y estudios de uñas: anota tus clientas, sus colores de esmalte, alergias, diseños y cuándo les toca retoque.

- **Libreta de la dueña:** https://rusbelt114-glitch.github.io/libreta-de-clientas/
- **Página para clientas (Reservar):** https://rusbelt114-glitch.github.io/libreta-de-clientas/reservar.html
- **Cotizador de uñas:** https://rusbelt114-glitch.github.io/libreta-de-clientas/cotizador.html

## Funciones principales

- **Mi agenda (`Inicio`)**:
  - Resumen con citas de la semana, ingresos del mes y total de clientas.
  - Próximas citas agrupadas por día con botones **Cambiar** y **Ya vino** (al marcar una cita realizada, se actualiza su historial, se suma 1 sello y se calcula automáticamente la fecha del próximo retoque).
  - Lista automática **Les toca retoque** (clientas atrasadas o próximas sin cita agendada), con recordatorio directo por **WhatsApp** y botón para agendar.
- **Mis clientas (`Clientas`)**:
  - Ficha completa con nombre, teléfono/WhatsApp, forma y largo de uña, técnica habitual, alergias destacadas, notas, colores usados y fecha de próximo retoque.
  - Búsqueda y filtros (`Todas`, `Les toca pronto`, `Atrasadas`, `Con alergias`).
  - **Tarjeta de puntos (10 sellos)** por clienta con envío por WhatsApp.
  - **Historial de visitas** y registro de visitas pasadas.
  - Herramientas **Tu libreta**: borrar ejemplos, personalizar datos del estudio, instalar en la pantalla del celular, copiar respaldo, descargar `.json` y restaurar respaldo.
- **Mis esmaltes (`Esmaltes`)**:
  - Inventario visual con botellas ilustradas que cambian dinámicamente al color exacto de cada esmalte.
  - Control de stock (`Disponible`, `Poco`, `Agotado`), marca, código y acabado (`Gel`, `Semipermanente`, `Tradicional`, `Rubber Base`, etc.).
  - Muestra qué clientas usan cada color.
- **Mis diseños (`Diseños`)**:
  - Galería visual de trabajos con precio, duración, categoría y colores vinculados para mostrarle opciones a tus clientas.
  - Permite subir fotos directamente desde la galería o cámara del celular (optimizadas automáticamente) y agendar en un toque.

## Privacidad y respaldo

Todos los datos se guardan localmente en el navegador del dispositivo (`localStorage`), sin necesidad de crear cuentas ni pagar servidores. Usa **Copiar respaldo** o **Descargar .json** dentro de la sección *Tu libreta* para guardar una copia de seguridad.

## Uso como app en el celular

1. Abre https://rusbelt114-glitch.github.io/libreta-de-clientas/ en el navegador de tu teléfono.
2. En **iPhone (Safari)**: toca *Compartir* → *Agregar a pantalla de inicio*.
3. En **Android (Chrome)**: toca el menú *⋮* → *Agregar a pantalla principal* o *Instalar app*.
