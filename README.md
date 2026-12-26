# ¡Fiesta en el Patio!

Juego de tablero en español para 1–4 personas en un dispositivo. Los bots completan cuatro plazas. La partida se juega en memoria. Los logros, relatos, modos y preferencias se conservan en localStorage.

## Ejecutar

Desde la raíz usa `python3 -m http.server 8173 --directory public` y abre http://localhost:8173/. Sin build ni servicios externos. También puedes abrir public/index.html directamente.

Usa toque, ratón o Tab y Enter. Durante los retos, pulsa espacio para la primera opción y 1–4 para las demás según su posición. En Logros encontrarás pistas para los modos especiales.

## Cloudflare

Con Wrangler autenticado y permisos de Workers y dominio personalizado para cassielrom.com, ejecuta `npx wrangler deploy`. El archivo wrangler.toml publica únicamente public/ en fiesta.cassielrom.com. Comprueba con `curl -fsS https://fiesta.cassielrom.com/ | grep 'Fiesta en el Patio'`.

Las fuentes Lilita One y Nunito incluyen sus licencias OFL en public/.
