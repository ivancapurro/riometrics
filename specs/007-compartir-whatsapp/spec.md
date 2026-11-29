# 007 Compartir por WhatsApp e instalar como app

Estado: no se hace. Issue #27 cerrado sin construir.

## Por qué se había pedido

Story 4 de PO: mandar la altura de hoy por WhatsApp y tener la página en la pantalla de inicio.

## Alcance que pedía el issue (no vigente)

Botón «Compartir por WhatsApp» con altura, estado, fecha, fuente y link. Vista previa con imagen fija, sin altura. Página instalable (manifest e íconos). El link provisorio era https://riometrics.vercel.app hasta que existiera `riometrics.ar` (P-4.1).

## Criterios que pedía el issue (no vigentes)

1. Con lectura del día, WhatsApp se abre con el mensaje armado y se puede editar antes de mandar.
2. Si el dato tiene más de 34 h, el mensaje dice «(dato viejo)» junto a la fecha.
3. Sin lectura, o si el INA no responde, el mensaje lleva solo el link, nunca «0 m».
4. La vista previa no trae altura ni estado.
5. La app instalada vuelve a leer. Sin conexión muestra el error de siempre y nunca una altura guardada como si fuera de hoy.
6. El botón entra en 320 px y no tapa la altura.

Fuera de ese pedido: imagen con la altura del día, push, offline e otras redes.

## Qué manda

No se construye. Ver `decisiones.md`.

## Preguntas abiertas

Ninguna mientras el issue siga cerrado. Si Ivan lo reabre, los criterios de arriba vuelven a ser un borrador, no una aprobación.
