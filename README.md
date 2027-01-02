# Fiesta en el Patio · v3.0.1 (Gran Verbena 3D)

Juego fiesta 3D 100% original en español, con identidad propia (sin copiar personajes, nombres ni assets externos). Todo corre localmente en el cliente con texturas y música procedurales, **cero tráfico dinámico**. La versión clásica (`clasico.html`) para 1–4 personas permanece disponible desde el menú de configuración.

## Novedades v3.0.0

- **3 mapas 3D seleccionables con identidad y trazado propio**:
  1. **Patio Colonial** (`patio`) — Anillo soleado + 3 atajos por la fuente de talavera animada, casas costeras, guirnaldas de papel picado y transición Día → Atardecer → Noche.
  2. **Mercado Nocturno** (`mercado`) — Circuito figura-8 con dos plazas unidas por el Puente de Faroles, puestos con toldos rayados, brasero central y luciérnagas nocturnas.
  3. **Azotea de la Feria** (`azotea`) — Terraza elevada con puentes de feria, carpas coloridas y una Rueda de la Fortuna 3D giratoria.
- **9 minijuegos jugables con física 3D** (20 s c/u, disponibles tras cada ronda y en **Arcade**):
  1. **¡Rey del Tablón!** — Knockout sumo en madera que se encoge.
  2. **¡Piñata Explosiva!** — Papa caliente con bomba chispeante y postes rebotadores.
  3. **¡Baldosas Locas!** — Cuadrícula 7×7 de talavera colapsable.
  4. **¡Fiebre de Piñatas!** — Rompe piñatas colgantes en lluvias físicas de monedas y gemas.
  5. **¡Lluvia de Barriles y Corona!** — Corona móvil + barriles rodantes saltables.
  6. *(Nuevo)* **¡Carrera de Trampolines!** — Pista circular elevada con arcos checkpoint, bandas turbo y barras giratorias.
  7. *(Nuevo)* **¡Ritmo del Patio!** — 4 losas musicales luminosas con nota y gong.
  8. *(Nuevo)* **¡Cañón de Confeti!** — Galería de tiro 3D con mira, dianas móviles, globos dorados y bombas de humo.
  9. *(Nuevo)* **¡Atrapaluz!** — Persecución nocturna de luciérnagas y Luciérnaga Reina entre setos saltables.
- **Texturas y música 100% procedurales**: talavera, cantera, madera, césped, agua animada, papel picado, peluche, toldos rayados y 6 pistas musicales Web Audio (`menu`, `patio`, `mercado`, `azotea`, `minigame`, `ceremony`) con botón de silencio.
- **Menú principal 3D en vivo**: los 4 personajes (`Chispa`, `Lila`, `Pipo`, `Mimo`) bailan sobre el mapa seleccionado con cambio de escenario en tiempo real.
- **Ceremonia de Premiación 3D**: podio nocturno texturizado, reflector, Estrellas Extra y fuegos artificiales.

## Desarrollo y pruebas

```bash
npm ci
npm run build   # esbuild src/main.js -> public/fiesta.js
python3 -m http.server 8173 --directory public
npm test        # classic.mjs, test.mjs (3 mapas + Exprés completo) y mobile.mjs (9 minijuegos)
```

Para verificar directamente contra producción: `BASE_URL=https://fiesta.cassielrom.com npm test`.

## Despliegue

El Worker `fiesta-en-el-patio` y el dominio `fiesta.cassielrom.com` están configurados en `wrangler.toml`. El repositorio se despliega automáticamente en Cloudflare Workers Builds al hacer push a `main` (sin workflow en `.github/workflows`).
