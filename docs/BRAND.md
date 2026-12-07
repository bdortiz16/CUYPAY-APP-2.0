# Identidad visual Neo (`neo`)

Identidad oficial de marca para la app iOS, la web y las comunicaciones de **Neo**.

## Paleta principal

| Nombre | HEX | Rol en el producto | Token iOS (`Theme`) | Token Web (CSS) |
|---|---|---|---|---|
| **Azul Neo** | `#2B3BFF` | **Acción principal**: botones primarios, tinte del sistema (`AccentColor`), estados activos y semicírculo izquierdo del isotipo | `Theme.blue` · `Theme.blueSolid` | `--blue` |
| **Naranja Neo** | `#FF6A3D` | **Acento de energía**: resaltados, badges clave, barra actual de gráficas y semicírculo derecho del isotipo | `Theme.orange` · `Theme.orangeSolid` | `--orange` |
| **Tinta Neo** | `#0B1238` | **Principal oscuro**: tipografía principal en modo claro, superficies oscuras, pantalla de lanzamiento, tarjetas virtuales y back-office | `Theme.inkDeep` · `Theme.ink` | `--ink` |
| **Superficie Tinta** | `#141E52` | Superficies oscuras elevadas y degradados en modo oscuro / comprobantes | `Theme.inkSurface` | `--ink-surface` |
| **Azul Suave** | `#8FA0FF` | Tinte interactivo sobre fondos oscuros (`#0B1238`) y destellos ambientales | `Theme.blueSoft` | `--blue-soft` |
| **Bruma Índigo** | `#EEF1FA` | Final del degradado de fondo en modo claro (`#FFFFFF` → `#EEF1FA`) | `Theme.canvas` | `--mist` |
| **Lienzo Claro** | `#F6F8FF` | Fondo de secciones suaves en web y formularios | `Color.white` | `--canvas` |
| **Blanco** | `#FFFFFF` | Fondo principal, ícono de app, texto sobre azul y tinta | `Color.white` | `--white` |
| **Carmesí** | `#E11D48` | Errores, rechazos y alertas destructivas (separado del naranja de acento) | `Theme.negative` | `--negative` |

## Tipografía

- **Principal y títulos:** **Plus Jakarta Sans** (`Regular`, `Medium`, `SemiBold`, `Bold`, `ExtraBold`).
  - En iOS: archivos `.ttf` embebidos en `ios/CuyPay/Resources/Fonts/` y registrados vía `UIAppFonts` en `ios/project.yml`. Helpers en `Theme.font(...)` y `Theme.fixedFont(...)`.
  - En Web: cargada con `next/font/google` (`--font-jakarta`).
- **Monoespaciada (cifras, referencias, PAN):** **JetBrains Mono** (`Regular`, `Medium`, `SemiBold`, `Bold`).
  - En iOS: `Theme.mono(...)` y `Theme.fixedMono(...)`.
  - En Web: `--font-mono`.

## Nombre e Isotipo

- **Wordmark:** `neo` en minúsculas con **Plus Jakarta Sans ExtraBold** y tracking compacto (`-0.03em` / `-0.04em`).
- **En textos y nombre visible de la app (`CFBundleDisplayName`):** `Neo`.
- **Isotipo:** dos semicírculos enfrentados y desplazados verticalmente sobre una grilla `100×100`:
  - Semicírculo izquierdo (`#2B3BFF`): centro `(46, 43)`, radio `42` (`M46 1A42 42 0 0 0 46 85Z`).
  - Semicírculo derecho (`#FF6A3D`): centro `(54, 57)`, radio `42` (`M54 15A42 42 0 0 1 54 99Z`).
- **Archivos vectoriales y raster:**
  - `docs/brand/neo-isotipo.svg` · `web/public/brand/neo-isotipo.svg` (bicolor oficial)
  - `docs/brand/neo-isotipo-white.svg` · `web/public/brand/neo-isotipo-white.svg` (monocromo blanco)
  - `docs/brand/neo-isotipo-ink.svg` · `web/public/brand/neo-isotipo-ink.svg` (monocromo tinta)
  - `ios/CuyPay/Resources/Assets.xcassets/AppIcon.appiconset/AppIcon-1024.png` (1024×1024 sobre blanco `#FFFFFF`)

## Reglas de uso

- **Cero negro puro y cero verde anterior:** toda la identidad gira en torno a `#2B3BFF`, `#FF6A3D` y `#0B1238`.
- **Botones principales:** fondo `#2B3BFF` con texto blanco `#FFFFFF`.
- **Modo oscuro:** degradado de `#141E52` a `#0B1238` con destellos sutiles en `#2B3BFF` y `#FF6A3D`. Los elementos interactivos suben a `#7B8AFF` / `#8FA0FF` para mantener alto contraste.
- **Compatibilidad técnica:** se mantiene `PRODUCT_BUNDLE_IDENTIFIER = com.cuypay.app`, los endpoints y certificados de firma para no interrumpir TestFlight ni los despliegues en producción.
