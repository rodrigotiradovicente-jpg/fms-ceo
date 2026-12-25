# Tu partida en cualquier aparato

Aprobado el 25 de diciembre de 2026.

## Para qué
Empezar una partida en un aparato y seguirla en otro sin pasar archivos. Hoy cada navegador guarda lo suyo.

## Qué hace
- Un enlace a una página privada de claude.ai. Dentro va el mismo juego que `index.html`.
- Las tres partidas, las fotos puestas, los competidores y jurados creados, los cambios de nivel y los logros se guardan solos en la cuenta y salen en cualquier aparato donde se abra el enlace.
- Si una partida avanza en dos aparatos por separado, se enseñan las dos y se elige. La otra queda como copia de seguridad.
- Si el móvil está de pie, el juego sale tumbado.
- Al actualizar el juego, el enlace es el mismo y las partidas siguen ahí.

## Qué no hace
- No funciona sin internet para abrirse. Para eso sigue `index.html`, que guarda aparte.
- No guarda las partidas de otras personas.

## Lo que nunca puede pasar
- Perder o pisar una partida sin preguntar.
- Que una descarga a medias sustituya a una partida buena.
- Que un fallo de la cuenta impida jugar: entonces se juega con lo guardado en el aparato y se sube después.

## Caminos que se miraron
1. **Página privada en claude.ai (elegido).** No hay que crear nada y ya guarda datos por persona. A cambio, solo sirve a quien tiene la cuenta.
2. **Web propia con un servicio de guardado aparte.** Serviría también a amigos, pero obliga a crear y mantener una cuenta en ese servicio.
3. **Exportar e importar a mano.** Ya existe y sigue, pero es justo lo que se quiere evitar.

## Decisiones técnicas
- La página (`cuenta/index.html`) contiene el juego y le presta un almacén con la misma forma que `localStorage`; el juego apenas cambia y el archivo suelto funciona igual que antes.
- Se guarda a la vez en el aparato y en la cuenta. Cada partida es un índice pequeño que apunta a trozos comprimidos con nombre según su contenido: el índice se escribe el último, así que siempre apunta a una partida completa.
- Cada documento admite 256 KB y el total 100 MB. Una partida ocupa entre 50 y 90 KB.
- El juego (10 MB) se descarga una vez por versión y se queda en el aparato si el navegador lo permite.
- Aviso de «juego hecho por fans» en la pantalla de carga.
