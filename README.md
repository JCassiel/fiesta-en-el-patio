# Fiesta en el Patio · v2.0 (Gran Verbena 3D)

Juego fiesta 3D original en español, inspirado en la diversión de tablero y arenas físicas, con identidad propia (sin copiar personajes, nombres ni assets externos). Todo corre en el cliente sin tráfico dinámico ni servidor backend. La versión clásica (`clasico.html`) para 1–4 personas permanece disponible desde el menú de configuración.

## Qué trae la v2.0.0

- **Tablero 3D vivo**: patio colonial con anillo exterior de 36 casillas + 3 atajos interiores ramificados, fuente central con chorros de agua animados, guirnaldas de papel picado en movimiento, pétalos flotantes, faroles nocturnos y transición día → atardecer → noche de verbena.
- **Piñata Estelar itinerante y dado 3D**: la estrella dorada con haz vertical se muda entre 6 pedestales; el dado 3D gira sobre el jugador.
- **Tienda de objetos**: `Dado Turbo +4`, `Dado Doble (2×🎲)`, `Imán de Monedas` y `Cohete Bribón` (con animación 3D en el patio).
- **4 personajes originales con bots por dificultad** (`Relajado`, `Normal`, `Feroz`): Chispa (Atrevido), Lila (Estratega), Pipo (Saltarín) y Mimo (Caótico). En el tablero usan BFS para calcular la ruta más corta a la estrella.
- **5 minijuegos con física divertida** (22 s c/u):
  1. **¡Rey del Tablón!** — Knockout sumo en plataforma que se encoge en dos oleadas.
  2. **¡Piñata Explosiva!** — Papa caliente con bomba de mecha chispeante y postes rebotadores.
  3. **¡Baldosas Locas!** — Cuadrícula 7×7 de talavera colapsable con monedas y saltos.
  4. **¡Fiebre de Piñatas!** — Rompe piñatas colgantes para soltar lluvias de monedas y gemas.
  5. **¡Lluvia de Barriles y Corona!** — Corona móvil + barriles rodantes que se esquivan saltando.
- **Ceremonia de Premiación 3D**: podio nocturno escalonado, reflector, Estrellas Extra con redoble de tambor y fuegos artificiales.
- **Controles escritorio y móvil**: WASD / Flechas o palanca táctil izquierda; `Espacio` o `¡PUM!` para embestir; `Shift` / `E` o `Saltar` para brincar; `Esc` para pausa.

## Desarrollo y pruebas

```bash
npm ci
npm run build      # empaqueta src/main.js -> public/fiesta.js
```

Para probar en local:

```bash
python3 -m http.server 8173 --directory public
npm test           # ejecuta classic.mjs, test.mjs (escritorio) y mobile.mjs (5 minijuegos)
```

`chrome.mjs` detecta automáticamente Chromium o Google Chrome (también acepta `CHROME_PATH`). Las capturas se guardan en `/tmp/`.

## Despliegue

El Worker `fiesta-en-el-patio` y su dominio `fiesta.cassielrom.com` están definidos en `wrangler.toml`.

```bash
npx wrangler deploy --dry-run
npx wrangler deploy
curl -fsS https://fiesta.cassielrom.com/ | grep 'Festival 3D'
```

Licencias: Lilita One y Nunito bajo OFL; Three.js bajo MIT. Modelos, física, animaciones y audio procedural creados para esta edición.
