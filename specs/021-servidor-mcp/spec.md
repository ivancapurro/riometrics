# 021 Servidor MCP para ChatGPT y Claude

Estado: PR #172, sin issue. Pedido directo de Ivan del 21/12/2026 22:44 ART.

## Por qué

Con WebMCP (spec 020) solo consulta quien tiene la página abierta en un navegador compatible. Ivan quiere preguntarle por el río a ChatGPT o a Claude desde su propio chat. Para eso esos servicios se conectan a un servidor MCP remoto.

## Qué es

`POST https://riometrics.vercel.app/mcp`: un servidor MCP público, sin registro ni sesión, de solo lectura y con datos públicos. Ofrece las cuatro consultas de la spec 020, con los mismos nombres, descripciones y campos de respuesta. Ese contrato vive allá y no se repite acá.

La única diferencia es `ciudad`: acá es obligatoria, porque no hay una página abierta de donde tomarla.

## Criterios de aceptación

1. La altura sale de `resolvePrimaryRiverView`, la misma regla de la página: la más nueva entre INA y Prefectura, con preferencia por el INA si la diferencia es menor a 3 h.
2. Toda respuesta dice fuente, fecha, hora de Argentina, niveles, si el dato es viejo y «No es una alerta oficial».
3. Si las fuentes fallan, la respuesta es un error que dice que no hay dato. Nunca una altura inventada ni una guardada de antes sin avisar.
4. Los argumentos se validan contra el esquema antes de pedirle algo a una fuente. No hay texto libre que llegue a una URL.
5. Un pedido de más de 16 KiB responde 413. Un `Origin` mal formado responde 403.
6. Cada fuente se consulta como mucho una vez cada 5 minutos por instancia, aunque lleguen muchas preguntas juntas. Si falla dos veces seguidas, descansa 30 segundos.
7. Pasados los 5 minutos se vuelve a pedir y se espera la respuesta. No se sirve la anterior mientras tanto.
8. Timeout de 8 s y tope de 2 MiB por fuente. Prefectura va sin query string. No se loguean cuerpos ni argumentos, solo el nombre del error.
9. Funciona con la revisión 2026-07-28 de MCP y con las de 2025.
10. Es la única ruta de servidor de `web/`. Un test lo fija.

## De qué protege y de qué no

- **Protege a las fuentes.** Muchas preguntas sobre las mismas ciudades no se convierten en muchos pedidos al INA ni a Prefectura.
- **No limita por persona.** ChatGPT y Claude llaman desde sus propios servidores, así que muchas personas comparten dirección. Cualquiera puede llamar al servidor.
- **La memoria es de cada instancia.** Con muchas instancias a la vez, los pedidos a las fuentes suben en proporción.
- **El cupo de Vercel es compartido.** Hobby incluye por mes 1 M de invocaciones y 4 h de CPU para toda la cuenta. Quien mande tráfico de sobra gasta el mismo cupo que usan la página y `riometrics-server`. No genera un cobro: al pasarse, Vercel pausa.
- **Cómo cortarlo.** Una regla del firewall de Vercel sobre `/mcp` lo bloquea sin deploy. Hobby también permite una regla de límite por IP. Ninguna está puesta. Los pasos están en `docs/OPERATIONS.md`.
- **El modelo puede resumir mal.** Las instrucciones le piden decir fecha, fuente y aviso, pero lo que escribe el asistente no se controla desde acá. Cada respuesta trae el link a la página.

## No entra

App de ChatGPT, Custom GPT, publicarlo en un directorio o registro, herramientas que escriban algo, cambios en `server/`.

## Preguntas abiertas

- Falta probarlo conectado a ChatGPT y a Claude, que necesitan la dirección publicada.
- Falta decidir si se pone la regla de límite por IP en Vercel.
