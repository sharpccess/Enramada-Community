# Créditos de la biblioteca de iconos

Biblioteca de iconos ilustrados para ítems de Enramada, generada por `tool/build_icon_library.mjs`
en `public/iconos/`. El catálogo (`catalogo.json`) y los archivos de cada colección se regeneran con:

```bash
node tool/build_icon_library.mjs          # reutiliza lo ya descargado y los iconos existentes
node tool/build_icon_library.mjs --force  # vuelve a descargar fuentes e iconos
```

Las fuentes crudas (árbol del repo, XML de CLDR, `emoji-test.txt`, HTML/JSON/JS de Isocons y
`metadata.json`) se cachean en `.qoder/iconos-cache/` (ignorada por git).

## Colecciones y licencias

### Fluent Emoji 3D — `fluent3d` (1076 iconos)

- **Fuente:** Microsoft Fluent Emoji, <https://github.com/microsoft/fluentui-emoji> — PNG 3D
  (`assets/<emoji>/3D/<archivo>_3d.png`, 256×256 RGBA) de los grupos Unicode *Animals & Nature*,
  *Food & Drink*, *Travel & Places*, *Activities*, *Objects* y *Symbols*.
- **Licencia:** MIT — Copyright (c) Microsoft Corporation. Texto completo de la licencia en
  `public/iconos/LICENSE-fluentui-emoji.txt`.
- **Nombres y palabras clave:** CLDR de Unicode (`common/annotations` y `annotationsDerived` en
  español e inglés, <https://github.com/unicode-org/cldr>), con `emoji-test.txt` de Unicode
  (<https://unicode.org/Public/emoji/latest/emoji-test.txt>) para clasificar cada secuencia por grupo.
  Si faltara español se usa el inglés.
- **Excluidos:** Smileys & Emotion, People & Body, Component y Flags (caras, personas, tonos de
  piel/componentes y banderas), según el contrato de la biblioteca.
- **Omitidos en la última generación:**

  - ninguno

### Isocons — `iso` (1007 iconos)

- **Fuente:** Isocons, <https://isocons.app> — variante `sharp-left`, datos JSON
  `/icons/sharp-left/<categoría>.<hash>.json` (categorías: ui-actions, social,
  privacy-and-security, business-and-payments, transportation y maps).
- **Autor:** Isocons (<https://isocons.app>).
- **Licencia:** Creative Commons Attribution 4.0 International (CC BY 4.0),
  <https://creativecommons.org/licenses/by/4.0/>.
- **Atribución exigida (CC BY 4.0):** «Iconos isométricos por Isocons (<https://isocons.app>),
  bajo licencia CC BY 4.0». Cualquier redistribución o trabajo derivado debe mantener esta
  atribución e indicar si hubo cambios.
- **Cambios realizados:** se normalizó el color de trazo `#000` / `#000000` a `#0f172a`, se
  validó cada SVG y se guardó como `iso/<slug>.svg` (fondo transparente, `fill="none"`); no se
  modificó la geometría. La aplicación adapta además el color del trazo al pintarlo: claro
  (`#f8fafc`) sobre superficies oscuras y oscuro (`#0f172a`) sobre superficies claras, sin
  añadir fondo ni placa (lienzo/Presentar/exportaciones horneadas y selector/Ficha).
- **Categorías no descubiertas/omitidas en la última generación:** ninguna.

## Conteos

| Grupo | Español | English | Iconos |
| --- | --- | --- | ---: |
| `naturaleza` | Animales y naturaleza | Animals & nature | 158 |
| `comida` | Comida y bebida | Food & drink | 130 |
| `viajes` | Viajes y lugares | Travel & places | 218 |
| `actividades` | Actividades | Activities | 85 |
| `objetos` | Objetos | Objects | 262 |
| `simbolos` | Símbolos | Symbols | 223 |
| `iso-ui` | Isocons · UI y acciones | Isocons · UI & actions | 375 |
| `iso-social` | Isocons · Social | Isocons · Social | 316 |
| `iso-privacidad` | Isocons · Privacidad y seguridad | Isocons · Privacy & security | 36 |
| `iso-negocios` | Isocons · Negocios y pagos | Isocons · Business & payments | 153 |
| `iso-transporte` | Isocons · Transporte | Isocons · Transportation | 70 |
| `iso-mapas` | Isocons · Mapas | Isocons · Maps | 57 |
| **Total** | | | **2083** |

| Colección | Nombre | Licencia | Iconos |
| --- | --- | --- | ---: |
| `fluent3d` | Fluent Emoji 3D | MIT | 1076 |
| `iso` | Isocons | CC-BY-4.0 | 1007 |
| **Total** | | | **2083** |
