# 009 Eventos observados según la prensa

Estado: no se hace. Issue #29 cerrado sin construir.

## Por qué se había pedido

Story 6 de PO: una lista corta y fija de eventos de esta crecida según la prensa (altura, fecha, descripción y link), con un aviso de que no es oficial, y aparte el dato de la defensa del Huajó (8,50 m según la Provincia, según la prensa).

## Criterios que pedía el issue (no vigentes)

1. Cada evento tiene altura con coma y dos decimales, fecha, descripción y URL `https`. Un test falla si falta un campo.
2. El aviso de que no es información oficial ni indica qué hacer está antes de la lista y se ve sin tocar.
3. Sin verbos de instrucción («evacuá», «salí», «quedate»), sin predicciones («se va a inundar») y sin «récord», «máximo histórico» ni «alerta oficial».
4. El Huajó va separado y dice que es un dato de la Provincia según la prensa.
5. Los links abren en pestaña nueva con `rel="noopener noreferrer"`.
6. Si el INA no responde, el bloque se sigue viendo y no marca la altura de hoy (P-6.3, recomendación de PO, sin OK).
7. En 320 px y 360 px se lee sin scroll horizontal.
8. El texto final necesitaba OK escrito de Ivan y de PO antes del merge.

## Qué manda

No se publica. Ver `decisiones.md`.

## Preguntas abiertas

Si alguien reabre el issue, siguen sin decidir: P-6.1 (quién junta los links; PO recomendaba que Corrientes junte y PO valide), P-6.2 (si el aviso deriva a Defensa Civil y al Municipio, sin teléfonos), P-6.3, las URLs, y el OK del texto. El cierre del 18/11 no las responde: las deja sin efecto.
