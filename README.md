# Fiesta en el Patio

Juego local en español. La portada abre la edición 3D para una persona contra tres rivales. Desde Jugar también se puede abrir la versión clásica para 1–4 personas con sus tableros, logros y preferencias originales.

## Jugar

Elige personaje y duración (1, 3 u 8 rondas). Lanza el dado y elige entre los caminos exterior e interior. Al pasar por una estrella se canjean automáticamente 10 monedas. En las rondas pares las casillas de monedas pagan el doble. Las botas de la tienda se guardan hasta que decidas sumar tres pasos a una tirada. Al terminar gana quien tenga más estrellas y, en caso de empate, más monedas.

Cada ronda acaba en una arena de 20 segundos. Muévete con WASD, flechas o palanca táctil y pulsa espacio o Impulso para acelerar. En Arcade puedes practicar cualquiera de los tres retos por separado. Esc abre la pausa. El juego 3D necesita WebGL 2 y conserva la partida en memoria hasta salir o recargar.

## Desarrollo

El directorio public contiene una compilación lista para servir. Con Node 24, ejecuta npm ci y npm run build tras modificar src/main.js (interacción, turnos y simulación) o src/world.js (modelos y escenarios). Usa python3 -m http.server 8173 --directory public para jugar en http://localhost:8173.

Con el servidor activo y Chromium en /usr/bin/chromium, npm test recorre una partida exprés y prueba las otras dos arenas en vista móvil con Playwright. Las capturas se guardan en /tmp. El renderizado por software puede tardar varios minutos.

## Despliegue

Se mantiene el Worker fiesta-en-el-patio y su dominio personalizado en wrangler.toml. Comprueba el paquete con npx wrangler deploy --dry-run. Para publicar usa npx wrangler deploy con una sesión de Cloudflare autorizada para el Worker y el dominio cassielrom.com. Comprueba la edición publicada con curl -fsS https://fiesta.cassielrom.com/ | grep 'Festival 3D' y compara el SHA-256 de /fiesta.js con public/fiesta.js.

Lilita One y Nunito se distribuyen con sus licencias OFL. Three.js se distribuye bajo licencia MIT. Los modelos y los efectos son procedurales. La portada y sus retratos se generaron para esta edición.
