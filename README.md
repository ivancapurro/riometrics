# riometrics

Página de la altura de los ríos Paraná, Paraguay y Uruguay en 13 ciudades del Litoral. Por defecto muestra Paso de la Patria. Cada ciudad tiene su página, `/ciudad/<slug>`, con la altura ya escrita en el HTML; `/?ciudad=<slug>` redirige ahí. En `/` se recuerda la última ciudad elegida en el navegador.

Muestra la altura en metros, con coma y dos decimales. El estado sale de los niveles de la ciudad, de `/a5/obs/puntual/estaciones`:

- Debajo del nivel de alerta, por debajo de 6,50 m en Paso de la Patria
- Sobre nivel de alerta, desde 6,50 m
- Sobre nivel de evacuación, desde 7,00 m

Una ciudad sin niveles muestra solo la altura, sin estado. Los niveles y los ids de serie están en `CITIES` (`web/src/lib/constants.ts`).

La medición va en la línea «Medido el DD/MM por la mañana, …» cuando la lectura tiene sello 00:00 ART, que es como el INA publica la lectura del día. Si tiene una hora real, va «Medido el DD/MM a las HH:MM, …». Con menos de 48 h dice `hace ~N h` (la hora más cercana). Desde las 48 h dice `hace N días`. Si el reloj del dispositivo marca una hora anterior a la de la lectura (las 06:00 ART de esa fecha), dice `recién`. Con más de 40 h, arriba avisa `Dato viejo: el INA no publicó la lectura de hoy, la altura real puede ser otra.` La página abierta vuelve a pedir todos los datos cada 30 minutos y al volver a la pestaña. La tendencia compara con la lectura anterior de 1 a 7 días: `Subió` o `Bajó` en cm, o `Igual desde el …` sin cm. Si esa base no es de ayer, agrega «(en N días)». Sin base en esa ventana, no hay línea de tendencia.

La tendencia del INA (14 días para Paraná de Corrientes a Rosario, 8 días para Formosa) sale del pronóstico de la estación. Paso de la Patria usa la de Corrientes. Río Uruguay no tiene tendencia: el INA no la publica.

Cada «Fuente:» nombra la sigla con su nombre completo, por ejemplo `Fuente: INA (Inst. Nacional del Agua), escala Paso de la Patria (serie 18).`. Al pie, «Fuentes y siglas» lista una línea por sigla que aparece en la página, armada desde los textos de las fuentes.

La tira «Aguas arriba» va justo debajo de la tarjeta de la altura en el teléfono y arriba en la computadora. Muestra los puertos de Prefectura río arriba de la ciudad, del más lejano al más cercano: altura, si sube o baja, variación y hora. En Paso de la Patria y Corrientes suma los puertos del río Paraguay hasta la Isla del Cerrito, donde se junta con el Paraná.

Debajo del gráfico, en cada ciudad, «Hoy contra otros años» compara la altura actual, la misma que muestra la página arriba (del INA o de Prefectura), con la misma fecha de 1983, 1992, 1998, 2014 y 2023. El navegador se las pide al INA, un día por año. Si ese año no tiene la fecha, la fila dice `sin dato`. El ranking «Picos anuales del INA» sale de la serie completa de esa ciudad y está en `web/src/lib/annual-peaks-ranked.json`. 2026 figura como `en curso`. Un año con más de 40 días seguidos sin lectura agrega `año incompleto: el pico real pudo ser mayor`. Si faltan años enteros o se dejó afuera una lectura que parece un error, la página lo dice. La nota sobre el cero de la escala se ve siempre, junto al ranking. La barra de 2026 también usa la altura actual y, si es de Prefectura, lo dice. Si hoy no hay una lectura nueva, compara la última y dice de qué fuente es. Si el INA no responde y tampoco hay lectura de Prefectura, el ranking sigue y la fila de hoy dice `Sin dato del INA`.

Debajo, la tarjeta «El Niño / La Niña» explica en palabras simples qué pasa con el océano Pacífico y qué suele pasar con el Paraná. Sale del aviso de NOAA (la agencia de clima de Estados Unidos) y se lee en el servidor cuando la página se regenera (cada 30 minutos como mucho). Si NOAA no responde, la tarjeta no se muestra. Dice si El Niño o La Niña están activos, si es fuerte, moderado o débil, cuál es la probabilidad de que sigan y hasta cuándo, y la fecha del dato y de la próxima actualización.

En seis ciudades del Paraná, «El río desde el satélite» compara dos imágenes de Copernicus Sentinel-2 en color real: una con el nivel normal del mes y la última despejada. Se arman en el build.

La tarjeta «Lluvia prevista (7 días)» muestra la lluvia prevista por día, en mm, para Paso de la Patria. El navegador la pide a Open-Meteo. Si no responde, dice `Sin pronóstico de lluvia`. No convierte esa lluvia en altura del río.

Es informativa: no reemplaza los avisos oficiales de Defensa Civil ni de Prefectura.

Si el INA no responde y este navegador ya vio una altura de la ciudad, muestra esa última altura con el aviso `El INA no responde. Mostramos la última altura que vimos en este dispositivo.`, el aviso `Dato viejo: …` y un botón **Reintentar**. Si no hay ninguna guardada, el texto es `INA no responde. No se pudo leer la altura del río.` con el mismo botón. Si la respuesta llega y no hay lecturas usables, dice `El INA no tiene lecturas recientes`. El detalle está en [docs/deploy-vercel.md](docs/deploy-vercel.md).

El navegador pide la serie de la ciudad elegida al INA directo, en `https://alerta.ina.gob.ar`, y la lluvia prevista de Paso de la Patria a `https://api.open-meteo.com`. Prefectura y el mapa de estaciones pasan por `riometrics-server` (`server/`), que guarda en Neon solo el historial de Prefectura. La página no tiene secretos. El diseño está en [docs/architecture.md](docs/architecture.md).

En un navegador con WebMCP, la página le ofrece a su asistente cuatro consultas de solo lectura: altura actual, puertos aguas arriba, historial y tendencia del INA. Responden con los mismos datos que se ven en la página. El detalle está en [specs/020-webmcp](specs/020-webmcp/spec.md).

Las mismas consultas se pueden hacer desde ChatGPT, Claude u otro cliente MCP con el servidor `https://riometrics.info/mcp`, público y de solo lectura. La altura actual sale además como una tarjeta en los chats que las muestran. Cómo conectarlo está en [docs/OPERATIONS.md](docs/OPERATIONS.md) y sus límites en [specs/021-servidor-mcp](specs/021-servidor-mcp/spec.md).

En vivo: <https://riometrics.info/>. La versión de prueba (dev) va en `riometrics.vercel.app` y pide un login de Vercel. Cómo se publica cada una está en [docs/OPERATIONS.md](docs/OPERATIONS.md#producción-y-dev).

## En local

Hace falta Node `^22.18.0`, el `engines` de `web/package.json`. Los scripts de esa carpeta son `lint`, `typecheck`, `test`, `test:export` y `build`.

```bash
cd web
npm ci
npm test
npm run build
npm run test:export
```

`npm test` no necesita build. `npm run test:export` lee `web/.next` y falla si no existe: antes corre `npm run build`. El job `web` de CI corre `npm run lint`, `npm run typecheck`, `npm run test`, `npm run build` y `npm run test:export`, en ese orden.

En las ciudades con estación de Prefectura Naval Argentina, la página consulta además `/api/prefectura/stations` en `riometrics-server`: si la lectura de Prefectura es al menos 3 h más nueva que la del INA (o el INA no tiene dato), pasa a ser la lectura principal con su fuente, estado y tendencia («Crece/Baja … en N h»); si no, el INA sigue como principal y Prefectura aparece en una línea aparte debajo. Todos los paneles muestran esa misma lectura como altura actual: el último punto del gráfico diario (la serie es del INA), «Hoy contra otros años», la barra de 2026 y la ciudad de la página en el mapa. Las lecturas de Prefectura tienen además su propio gráfico, de 7 o 30 días. La sección «Cómo viene el río arriba» consulta `GET /api/ina/stations` en `riometrics-server` y muestra el mapa de las 10 estaciones río arriba (MapLibre GL + OpenFreeMap Positron en diferido) junto a una lista accesible en texto.

## Revisión de PRs

- Tech Lead revisa cada PR.
- Tester lo prueba una vez, cuando el PR está listo para revisión.
- Tienen que pasar los checks de CI del repo: lint, typecheck, tests, build y `npm audit` (en `web` y `server`), `gitleaks`, y CodeQL (`.github/workflows/codeql.yml`).
- CodeRabbit no revisa por su cuenta, porque el repo tiene menos de 10 estrellas. Con el CI en verde se le pide la review en cada PR con un comentario que dice solo `@coderabbitai review`, y cada hallazgo se contrasta con el código.
- Ivan aprueba el merge sobre el SHA exacto del PR. Un OK anterior no cubre los pushes que vengan después.
- Los PRs se revisan con gitleaks en CI, alertas de Dependabot y el chequeo agy en WSL; sin Cursor Security Reviewer ni Bugbot.
