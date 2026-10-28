# riometrics

Página de la altura del río Paraná en Paso de la Patria.

Muestra la altura en metros, con coma y dos decimales. El estado es uno de estos:

- Normal, por debajo de 6,50 m
- Alerta, desde 6,50 m
- Evacuación, desde 7,00 m

La antigüedad va en la línea «Lectura matinal del …». Con menos de 48 h dice `hace ~N h` (la hora más cercana). Desde las 48 h dice `hace N días`. Si el reloj del dispositivo marca una hora anterior a la de la lectura (las 06:00 ART de esa fecha), dice `recién`. Con más de 34 h, arriba avisa `Dato viejo: la última lectura del INA es del …`. La tendencia compara con la lectura anterior de 1 a 7 días: `sube` o `baja` en cm, o `igual` sin cm. Si esa base no es de ayer, agrega «(en N días)». Sin base en esa ventana, no hay línea de tendencia.

Es informativa: no reemplaza los avisos oficiales de Defensa Civil ni de Prefectura.

Si el INA no responde, el texto es `INA no responde. No se pudo leer la altura del río.` y hay un botón **Reintentar**. Si la respuesta llega y no hay lecturas usables, dice `El INA no tiene lecturas recientes`. El detalle está en [docs/deploy-vercel.md](docs/deploy-vercel.md).

El navegador pide la serie 18 del INA directo, en `https://alerta.ina.gob.ar`. No hay backend, no hay base de datos y no hay secretos. El diseño está en [docs/architecture.md](docs/architecture.md).

En vivo: <https://riometrics.vercel.app/>

## En local

Hace falta Node `^22.18.0`, el `engines` de `web/package.json`. Los scripts de esa carpeta son `lint`, `typecheck`, `test`, `test:export` y `build`.

```bash
cd web
npm ci
npm test
npm run build
npm run test:export
```

`npm test` no necesita build. `npm run test:export` lee `web/out` y falla si no existe: antes corre `npm run build`. El job `web` de CI corre `npm run lint`, `npm run typecheck`, `npm run test`, `npm run build` y `npm run test:export`, en ese orden.

Prefectura ahora es parte de las features nuevas (tanda 3). Las features están en los issues #24 a #33, en el tablero https://github.com/users/ivancapurro/projects/2.
