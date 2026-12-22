# 021 Servidor MCP para ChatGPT y Claude

Estado: PR #172, sin issue. Pedido directo de Ivan del 21/12/2026 22:44 ART. La tarjeta es el PR #176, pedido del 22/12/2026 00:01 ART. La cancelación de pedidos es el PR #178, pedido del 22/12/2026 11:57 ART.

## Por qué

Con WebMCP (spec 020) solo consulta quien tiene la página abierta en un navegador compatible. Ivan quiere preguntarle por el río a ChatGPT o a Claude desde su propio chat. Para eso esos servicios se conectan a un servidor MCP remoto.

## Qué es

`POST https://riometrics.info/mcp`: un servidor MCP público, sin registro ni sesión, de solo lectura y con datos públicos. Ofrece las cuatro consultas de la spec 020, con los mismos nombres, descripciones y campos de respuesta. Ese contrato vive allá y no se repite acá.

La única diferencia es `ciudad`: acá es obligatoria, porque no hay una página abierta de donde tomarla.

## La tarjeta de la altura

`consultar_altura_actual` trae además una tarjeta para los chats que saben mostrarla: Claude y ChatGPT, con [MCP Apps](https://modelcontextprotocol.io/extensions/apps/overview), revisión 2026-01-26. El servidor sirve un documento HTML fijo en `ui://riometrics/altura-v1.html`. El chat lo abre en un marco aislado y le pasa la respuesta por mensaje.

Muestra la ciudad y su río, la altura en grande, el estado frente a los niveles, cuánto varió según Prefectura y según el INA, la fuente con fecha y hora, el aviso de dato viejo si corresponde, el aviso de que no es una alerta oficial y el gráfico de los últimos 30 días con sus niveles.

Los colores claros, la letra y la escala del gráfico son los de la página. Los colores oscuros son propios de la tarjeta: la página no tiene modo oscuro.

La respuesta de texto (`content`) no cambia. La tarjeta viaja en `structuredContent`, que repite los campos del texto y suma `tarjeta`. Ese campo es solo para dibujar y no es parte del contrato de la spec 020: puede cambiar sin una decisión.

## Criterios de aceptación

1. La altura sale de `resolvePrimaryRiverView`, la misma regla de la página: la más nueva entre INA y Prefectura, con preferencia por el INA si la diferencia es menor a 3 h.
2. Toda respuesta dice fuente, fecha, hora de Argentina, niveles, si el dato es viejo y «No es una alerta oficial».
3. Si las fuentes fallan, la respuesta es un error que dice que no hay dato. Nunca una altura inventada ni una guardada de antes sin avisar.
4. Los argumentos se validan contra el esquema antes de pedirle algo a una fuente. No hay texto libre que llegue a una URL.
5. Un pedido de más de 16 KiB responde 413. Un `Origin` mal formado responde 403.
6. Una respuesta buena de una fuente se usa 5 minutos por instancia, contados desde que se pidió, y las preguntas simultáneas comparten el pedido. Si la fuente falla dos veces seguidas, descansa 30 segundos.
7. Pasados los 5 minutos se vuelve a pedir y se espera la respuesta. No se sirve la anterior mientras tanto.
8. Timeout de 8 s y tope de 2 MiB por fuente. Prefectura va sin query string. No se loguean cuerpos ni argumentos, solo el nombre del error.
9. Funciona con la revisión 2026-07-28 de MCP y con las de 2025.
10. Es la única ruta de servidor de `web/`. Un test lo fija.
11. La altura de la tarjeta es la del texto de la misma respuesta. Si el último punto del gráfico no es esa lectura, con su día y su altura, el gráfico no sale. La altura y el historial son dos direcciones del INA que se renuevan por separado, así que una puede traer una lectura más nueva que la otra.
12. La tarjeta nunca frena ni rompe la altura. El gráfico tiene 3 s desde que la altura está lista; si el historial falla o no llega, la tarjeta sale sin gráfico, dice por qué y da los niveles en palabras. El historial que no llegó a tiempo se cancela con la respuesta, salvo que otra pregunta lo esté esperando, y la pregunta siguiente lo pide de nuevo. Si la tarjeta no se puede armar, queda el texto.
13. Sin dato, la tarjeta muestra el error y el aviso, nunca una altura. También cuando el servidor falla de una forma que nadie esperaba.
14. Los datos entran a la tarjeta como texto, nunca como HTML. No pide nada a otros sitios: estilos, código y letras van adentro del documento.
15. Se lee desde 320 px de ancho, sigue el tema claro u oscuro del chat y el gráfico tiene descripción para lectores de pantalla. El aviso va antes del gráfico, por si un chat corta el final. Sin gráfico, ocupa todo el ancho. Si el chat bloquea la letra de la tarjeta, las etiquetas de los niveles se angostan y no se salen.
16. Leer la tarjeta no consulta a las fuentes.
17. Una pregunta que se va no corta a las otras que esperan el mismo pedido. El pedido a la fuente se corta cuando no lo espera nadie. Uno cortado así no se guarda ni cuenta como falla de la fuente.
18. Si a una pregunta se le terminan los 8 s, el pedido cuenta como falla para todas las que lo esperan, y el segundo intento lo comparten.
19. La tarjeta y su gráfico salen de una sola lectura de la altura actual: se pide y se interpreta una vez por pregunta.

## De qué protege y de qué no

- **Protege a las fuentes.** Muchas preguntas sobre las mismas ciudades no se convierten en muchos pedidos al INA ni a Prefectura.
- **No limita por persona.** ChatGPT y Claude llaman desde sus propios servidores, así que muchas personas comparten dirección. Cualquiera puede llamar al servidor.
- **La memoria es de cada instancia.** Con muchas instancias a la vez, los pedidos a las fuentes suben en proporción.
- **El cupo de Vercel es compartido.** Hobby incluye por mes 1 M de invocaciones y 4 h de CPU para toda la cuenta. Quien mande tráfico de sobra gasta el mismo cupo que usan la página y `riometrics-server`. No genera un cobro: al pasarse, Vercel pausa.
- **Cómo cortarlo.** Una regla del firewall de Vercel sobre `/mcp` lo bloquea sin deploy. Hobby también permite una regla de límite por IP. Ninguna está puesta. Los pasos están en `docs/OPERATIONS.md`.
- **La tarjeta suma un pedido al INA.** Cada pregunta por la altura pide también el historial, aunque el chat no muestre tarjetas. Vale la misma memoria de 5 minutos. Mientras el historial tarde más que la espera, cada pregunta lo pide y lo cancela.
- **El modelo puede resumir mal.** Las instrucciones le piden decir fecha, fuente y aviso, pero lo que escribe el asistente no se controla desde acá. Cada respuesta trae el link a la página.

## No entra

App de ChatGPT, Custom GPT, publicarlo en un directorio o registro, tarjetas para las otras tres consultas, botones en la tarjeta, herramientas que escriban algo, cambios en `server/`.

## Preguntas abiertas

- Falta probarlo conectado a ChatGPT y a Claude, que necesitan la dirección publicada.
- Falta ver la tarjeta en Claude y en ChatGPT reales.
- Falta decidir si se pone la regla de límite por IP en Vercel.
