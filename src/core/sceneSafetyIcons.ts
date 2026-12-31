/* Colección PROPIA de iconos de seguridad (S23.SG1).
 *
 * Set vectorial dibujado para el estudio con la semántica ESTÁNDAR de
 * señalética —verde de salvamento/evacuación, rojo de equipo contra incendios,
 * amarillo de advertencia y rojo de prohibición— sin copiar archivos ISO/NOM
 * ni arte de terceros: cada placa y cada glifo se traza aquí.
 *
 * Módulo puro y determinista (sin DOM, sin React, sin red): Node puede
 * probarlo. Cada icono es una cadena SVG EN LÍNEA con `viewBox` 24×24, trazo
 * y relleno planos y coherentes; no lleva `<script>`, atributos `on*` ni
 * referencias externas, así que puede viajar como `data:image/svg+xml` en
 * `properties.src` de un objeto normal del lienzo (seleccionable, exportable
 * y editable como cualquier otro), sin código especial en los diseñadores.
 */
type LocalizedText = { es: string; en: string };

/** Familias semánticas de la señalética (mismas cuatro de la ficha S23). */
export type SafetyIconCategory = "evacuacion" | "equipo" | "riesgo" | "prohibicion";

export const SAFETY_ICON_CATEGORIES: readonly SafetyIconCategory[] = [
  "evacuacion",
  "equipo",
  "riesgo",
  "prohibicion",
];

export const SAFETY_ICON_CATEGORY_LABELS: Record<SafetyIconCategory, LocalizedText> = {
  evacuacion: { es: "Evacuación", en: "Evacuation" },
  equipo: { es: "Equipo de emergencia", en: "Emergency equipment" },
  riesgo: { es: "Riesgo", en: "Hazard" },
  prohibicion: { es: "Prohibición", en: "Prohibition" },
};

/** Icono del set propio: datos completos, listos para catálogo e inserción. */
export interface SafetyIcon {
  /** Id estable en kebab-case; el catálogo lo usa para `shape-safety-<id>`. */
  id: string;
  name: LocalizedText;
  /** SVG completo en línea (raíz `<svg viewBox="0 0 24 24">`). */
  svg: string;
  category: SafetyIconCategory;
}

export const SAFETY_ICON_VIEWBOX = "0 0 24 24";
export const SAFETY_ICONS_MIN = 20;

/* --------------------------------------------------------------- paleta
 *
 * Colores planos con la semántica estándar de señalética:
 *  - salvamento/evacuación: verde;  - equipo contra incendios: rojo;
 *  - advertencia: amarillo con borde oscuro;  - prohibición: blanco con aro y
 *  barra rojos;  - obligación (EPP): azul.
 */
const GREEN = "#15803d";
const RED = "#b91c1c";
const BLUE = "#1d4ed8";
const YELLOW = "#facc15";
const INK = "#1f2937";
const WHITE = "#ffffff";

const OPEN = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">`;

/** Placa cuadrada de salvamento/equipo con el glifo blanco en línea. */
function plate(fill: string, glyph: string): string {
  return `${OPEN}<rect width="24" height="24" rx="3.5" fill="${fill}"/>${glyph}</svg>`;
}

/** Triángulo de advertencia amarillo con borde y glifo oscuros. */
function warn(glyph: string): string {
  return (
    `${OPEN}<path d="M12 2.6 22 20.6H2Z" fill="${YELLOW}" stroke="${INK}" ` +
    `stroke-width="2" stroke-linejoin="round"/>${glyph}</svg>`
  );
}

/** Prohibición: disco blanco, aro y barra rojos y glifo oscuro. */
function ban(glyph: string): string {
  return (
    `${OPEN}<circle cx="12" cy="12" r="11" fill="${WHITE}"/>` +
    `<circle cx="12" cy="12" r="9.6" fill="none" stroke="#dc2626" stroke-width="2.4"/>` +
    `<path d="M4.7 4.7 19.3 19.3" stroke="#dc2626" stroke-width="2.4" stroke-linecap="round"/>` +
    `${glyph}</svg>`
  );
}

const stroke = (d: string, width = 1.8): string =>
  `<path d="${d}" fill="none" stroke="${WHITE}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`;

/* ------------------------------------------------------------------ set */

export const SAFETY_ICONS: readonly SafetyIcon[] = [
  /* ------------------------------------------------- evacuación (verde) */
  {
    id: "exit-right",
    name: { es: "Salida a la derecha", en: "Exit right" },
    category: "evacuacion",
    svg: plate(
      GREEN,
      `<path d="M4.6 4.6h5.6v14.8H4.6z" fill="none" stroke="${WHITE}" stroke-width="1.8" stroke-linejoin="round"/>` +
        stroke("M13.2 12h6.6", 2) +
        stroke("M16.6 8.6 20 12l-3.4 3.4", 2),
    ),
  },
  {
    id: "exit-left",
    name: { es: "Salida a la izquierda", en: "Exit left" },
    category: "evacuacion",
    svg: plate(
      GREEN,
      `<path d="M13.8 4.6h5.6v14.8h-5.6z" fill="none" stroke="${WHITE}" stroke-width="1.8" stroke-linejoin="round"/>` +
        stroke("M10.8 12H4.2", 2) +
        stroke("M7.4 8.6 4 12l3.4 3.4", 2),
    ),
  },
  {
    id: "exit-up",
    name: { es: "Salida arriba", en: "Exit up" },
    category: "evacuacion",
    svg: plate(
      GREEN,
      `<path d="M4.6 14.4h14.8v5h-14.8z" fill="none" stroke="${WHITE}" stroke-width="1.8" stroke-linejoin="round"/>` +
        stroke("M12 10.8V4.2", 2) +
        stroke("M8.6 7.4 12 4l3.4 3.4", 2),
    ),
  },
  {
    id: "exit-down",
    name: { es: "Salida abajo", en: "Exit down" },
    category: "evacuacion",
    svg: plate(
      GREEN,
      `<path d="M4.6 4.6h14.8v5H4.6z" fill="none" stroke="${WHITE}" stroke-width="1.8" stroke-linejoin="round"/>` +
        stroke("M12 13.2v6.6", 2) +
        stroke("M8.6 16.6 12 20l3.4-3.4", 2),
    ),
  },
  {
    id: "assembly-point",
    name: { es: "Punto de reunión", en: "Assembly point" },
    category: "evacuacion",
    svg: plate(
      GREEN,
      [[7.4, 8.4], [16.6, 8.4], [7.4, 16.6], [16.6, 16.6]]
        .map(
          ([x, y]) =>
            `<circle cx="${x}" cy="${y - 1.9}" r="1.5" fill="${WHITE}"/>` +
            `<path d="M${x - 2.4} ${y + 2.6}a2.4 2.4 0 0 1 4.8 0z" fill="${WHITE}"/>`,
        )
        .join(""),
    ),
  },
  {
    id: "evacuation-route",
    name: { es: "Ruta de evacuación", en: "Evacuation route" },
    category: "evacuacion",
    svg: plate(
      GREEN,
      `<path d="M4.4 12h8.2" fill="none" stroke="${WHITE}" stroke-width="2.6" stroke-linecap="round" stroke-dasharray="3 2.4"/>` +
        `<path d="M12.2 6.8 19.6 12l-7.4 5.2z" fill="${WHITE}" stroke-linejoin="round"/>`,
    ),
  },
  {
    id: "stairs",
    name: { es: "Escalera de evacuación", en: "Evacuation stairs" },
    category: "evacuacion",
    svg: plate(
      GREEN,
      `<path d="M6.2 19.4h3.4v-3.6h3.4v-3.6h3.4V8.6h3" fill="none" stroke="${WHITE}" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/>` +
        stroke("M4.2 4.8v6.4", 1.8) +
        stroke("M2.6 9.6 4.2 11.6l1.6-2", 1.8),
    ),
  },
  {
    id: "generic-sign",
    name: { es: "Letrero de señal", en: "Sign board" },
    category: "evacuacion",
    svg: plate(
      GREEN,
      `<rect x="4.4" y="4.6" width="15.2" height="10.2" rx="1.6" fill="none" stroke="${WHITE}" stroke-width="1.8"/>` +
        stroke("M12 14.8v4.6", 1.8) +
        stroke("M8.6 20.4h6.8", 1.8) +
        stroke("M7.8 8.1h8.4", 1.5) +
        stroke("M7.8 11.3h5.6", 1.5),
    ),
  },

  /* ------------------------------------------- equipo de emergencia (rojo) */
  {
    id: "extinguisher",
    name: { es: "Extintor", en: "Fire extinguisher" },
    category: "equipo",
    svg: plate(
      RED,
      `<rect x="8.6" y="4" width="6.8" height="1.7" rx=".85" fill="${WHITE}"/>` +
        `<rect x="10.9" y="5.7" width="2.2" height="2.3" fill="${WHITE}"/>` +
        `<path d="M8.9 8.4c-1.7.2-2.8 1-3.2 2.4" fill="none" stroke="${WHITE}" stroke-width="1.5" stroke-linecap="round"/>` +
        `<rect x="8.8" y="7.8" width="6.4" height="12" rx="1.7" fill="${WHITE}"/>` +
        `<rect x="8.8" y="11.4" width="6.4" height="2.1" fill="${RED}" opacity=".85"/>`,
    ),
  },
  {
    id: "first-aid",
    name: { es: "Botiquín de primeros auxilios", en: "First aid kit" },
    category: "equipo",
    svg: plate(
      GREEN,
      `<path d="M9.5 8V6.7c0-.7.6-1.3 1.3-1.3h2.4c.7 0 1.3.6 1.3 1.3V8" fill="none" stroke="${WHITE}" stroke-width="1.7" stroke-linejoin="round"/>` +
        `<rect x="4.6" y="8" width="14.8" height="10.4" rx="1.9" fill="${WHITE}"/>` +
        `<path d="M10.9 10.5h2.2v2h2v2.2h-2v2h-2.2v-2h-2v-2.2h2z" fill="${GREEN}"/>`,
    ),
  },
  {
    id: "hydrant",
    name: { es: "Hidrante", en: "Fire hydrant" },
    category: "equipo",
    svg: plate(
      RED,
      `<rect x="10.6" y="3.4" width="2.8" height="2.8" rx="1.2" fill="${WHITE}"/>` +
        `<path d="M8.5 9.6c0-2 1.6-3.6 3.5-3.6s3.5 1.6 3.5 3.6v.8h-7z" fill="${WHITE}"/>` +
        `<rect x="8.7" y="10.2" width="6.6" height="8" rx="1.2" fill="${WHITE}"/>` +
        `<rect x="5.8" y="11.3" width="2.9" height="2.6" rx="1.2" fill="${WHITE}"/>` +
        `<rect x="15.3" y="11.3" width="2.9" height="2.6" rx="1.2" fill="${WHITE}"/>` +
        `<rect x="7.3" y="18.2" width="9.4" height="2.3" rx="1" fill="${WHITE}"/>`,
    ),
  },
  {
    id: "alarm",
    name: { es: "Alarma de emergencia", en: "Emergency alarm" },
    category: "equipo",
    svg: plate(
      RED,
      `<path d="M12 4.4c3.2 0 5.3 2.3 5.3 5.5v3l1.5 2.2H5.2l1.5-2.2v-3c0-3.2 2.1-5.5 5.3-5.5z" fill="${WHITE}" stroke-linejoin="round"/>` +
        `<circle cx="12" cy="17.3" r="1.6" fill="${WHITE}"/>` +
        `<path d="M3.4 9.4c-.4-1.8.1-3.4 1.3-4.7M20.6 9.4c.4-1.8-.1-3.4-1.3-4.7" fill="none" stroke="${WHITE}" stroke-width="1.4" stroke-linecap="round"/>`,
    ),
  },
  {
    id: "camera",
    name: { es: "Cámara de vigilancia", en: "Security camera" },
    category: "equipo",
    svg: plate(
      GREEN,
      stroke("M12 3v2.2", 1.8) +
        `<path d="M6.4 11.4c0-3.1 2.5-5.6 5.6-5.6s5.6 2.5 5.6 5.6z" fill="${WHITE}"/>` +
        `<circle cx="12" cy="8.9" r="1.8" fill="${GREEN}"/>` +
        `<circle cx="12" cy="8.9" r=".7" fill="${WHITE}"/>` +
        stroke("M9 13.4 7.2 18.4", 1.5) +
        stroke("M15 13.4l1.8 5", 1.5),
    ),
  },
  {
    id: "electric-panel",
    name: { es: "Tablero eléctrico", en: "Electrical panel" },
    category: "equipo",
    svg: plate(
      RED,
      `<rect x="6" y="4.2" width="12" height="15.6" rx="1.4" fill="none" stroke="${WHITE}" stroke-width="1.8"/>` +
        `<path d="M12 4.2v15.6" fill="none" stroke="${WHITE}" stroke-width="1.1" opacity=".65"/>` +
        `<circle cx="9" cy="12" r=".95" fill="${WHITE}"/>` +
        `<path d="M15.9 8.2 13.2 12.1h1.7l-1.3 3.7 3.5-4.8h-1.7z" fill="${WHITE}" stroke-linejoin="round"/>`,
    ),
  },
  {
    id: "emergency-phone",
    name: { es: "Teléfono de emergencia", en: "Emergency phone" },
    category: "equipo",
    svg: plate(
      GREEN,
      `<path d="M6.1 5.1c-.9.9-1.3 2.3-.8 3.9 1 3.1 4.4 6.6 7.6 7.7 1.6.5 3 .1 3.9-.8l.6-.6c.6-.6.5-1.6-.2-2.2l-1.7-1.3c-.6-.5-1.5-.4-2 .2l-.6.6c-1.6-.9-3.3-2.6-4.2-4.2l.6-.6c.6-.6.7-1.4.2-2l-1.3-1.7c-.6-.7-1.6-.8-2.2-.2z" fill="${WHITE}" stroke-linejoin="round"/>`,
    ),
  },
  {
    id: "helmet",
    name: { es: "Casco de protección", en: "Safety helmet" },
    category: "equipo",
    svg: plate(
      BLUE,
      `<path d="M5.6 15.2c.3-4.6 2.9-8 6.4-8s6.1 3.4 6.4 8z" fill="${WHITE}"/>` +
        `<rect x="3.8" y="15" width="16.4" height="2.4" rx="1.2" fill="${WHITE}"/>` +
        `<path d="M12 7.4c-.3 2.7-.3 5.2 0 7.8" fill="none" stroke="${BLUE}" stroke-width="1.3"/>`,
    ),
  },
  {
    id: "smoke-detector",
    name: { es: "Detector de humo", en: "Smoke detector" },
    category: "equipo",
    svg: plate(
      RED,
      `<circle cx="12" cy="14.4" r="5.2" fill="${WHITE}"/>` +
        `<circle cx="12" cy="14.4" r="1.7" fill="${RED}"/>` +
        `<path d="M9.1 12.6h5.8M9.1 16.2h5.8" fill="none" stroke="${RED}" stroke-width="1.2" stroke-linecap="round"/>` +
        `<path d="M9.3 7.4c0-1.2.9-1.4.9-2.6M12 7.2c0-1.4 1-1.6 1-3M14.7 7.4c0-1.1.8-1.3.8-2.4" fill="none" stroke="${WHITE}" stroke-width="1.4" stroke-linecap="round"/>`,
    ),
  },
  {
    id: "sprinkler",
    name: { es: "Aspersor contra incendios", en: "Fire sprinkler" },
    category: "equipo",
    svg: plate(
      RED,
      `<rect x="10.1" y="4" width="3.8" height="1.7" rx=".85" fill="${WHITE}"/>` +
        stroke("M12 5.9v4.6", 1.8) +
        `<path d="M9.2 10.7h5.6l-1.1 2.5h-3.4z" fill="${WHITE}" stroke-linejoin="round"/>` +
        `<g fill="${WHITE}"><circle cx="6.3" cy="16.6" r="1.1"/><circle cx="9.8" cy="18.8" r="1.1"/><circle cx="14.2" cy="18.8" r="1.1"/><circle cx="17.7" cy="16.6" r="1.1"/></g>` +
        stroke("M7.5 13.6 5.7 15.1", 1.3) +
        stroke("M16.5 13.6l1.8 1.5", 1.3),
    ),
  },

  /* ---------------------------------------------------- riesgo (amarillo) */
  {
    id: "electrical-hazard",
    name: { es: "Riesgo eléctrico", en: "Electrical hazard" },
    category: "riesgo",
    svg: warn(
      `<path d="M13.5 6.6 9.8 12.2h2.2L10.6 17.4l4.3-6.3h-2.2z" fill="${INK}" stroke-linejoin="round"/>`,
    ),
  },
  {
    id: "flammable",
    name: { es: "Material inflamable", en: "Flammable material" },
    category: "riesgo",
    svg: warn(
      `<path d="M12.6 6.2c.4 2.2 2.6 3.3 2.6 5.9a3.8 3.8 0 0 1-7.6 0c0-1.7 1-2.5 1.8-3.8.5 1 1 1.4 1.5 1.8.2-1.5.8-2.7 1.7-3.9z" fill="${INK}" stroke-linejoin="round"/>`,
    ),
  },

  /* ---------------------------------------------- prohibición (aro rojo) */
  {
    id: "no-smoking",
    name: { es: "Prohibido fumar", en: "No smoking" },
    category: "prohibicion",
    svg: ban(
      `<rect x="5.6" y="14.4" width="9.2" height="2.4" rx=".4" fill="${INK}"/>` +
        `<rect x="14.9" y="14.4" width="1.7" height="2.4" fill="#dc2626"/>` +
        `<path d="M8.7 12.2c0-1.4 1-1.6 1-2.8M12 12.2c0-1.6 1.1-1.8 1.1-3.2" fill="none" stroke="${INK}" stroke-width="1.3" stroke-linecap="round"/>`,
    ),
  },
  {
    id: "restricted-zone",
    name: { es: "Zona restringida", en: "Restricted area" },
    category: "prohibicion",
    svg: ban(
      `<circle cx="9.4" cy="7.8" r="1.7" fill="${INK}"/>` +
        `<path d="M9.4 9.8c-1.9 0-3.1 1.2-3.1 3.1v2.2h1.6v4.4h3v-4.4h1.6v-2.2c0-1.9-1.2-3.1-3.1-3.1z" fill="${INK}" stroke-linejoin="round"/>` +
        `<path d="M14.7 10.6h4.4M14.7 13.3h4.4M15.4 10.6v6.6M18.4 10.6v6.6" fill="none" stroke="${INK}" stroke-width="1.4" stroke-linecap="round"/>`,
    ),
  },
];

/** Icono por id; `undefined` si no existe (nunca lanza). */
export function safetyIconById(id: string): SafetyIcon | undefined {
  return SAFETY_ICONS.find((icon) => icon.id === id);
}

/** data URL del icono para `properties.src` de un objeto-imagen normal. */
export function safetyIconDataUrl(icon: Pick<SafetyIcon, "svg"> | string): string {
  const svg = typeof icon === "string" ? icon : icon.svg;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

/* ----------------------------------------------------------- validación
 *
 * Reglas del set, en una función pura que comparten las sondas y la
 * integridad del catálogo: SVG bien formado, plano y sin nada ejecutable ni
 * remoto. Lista vacía = icono sano.
 */

const FORBIDDEN: readonly [RegExp, string][] = [
  [/<\s*script\b/i, "<script>"],
  [/<\s*foreignObject\b/i, "<foreignObject>"],
  [/<\s*image\b/i, "<image>"],
  [/\son[a-z]+\s*=/i, "atributo on*"],
  [/(?:xlink:)?href\s*=\s*"(?!#)/i, "href externo"],
  [/javascript:/i, "javascript:"],
];

/** Problemas del SVG de un icono (etiquetas desbalanceadas, raíz o viewBox
 *  incorrectos, contenido ejecutable o remoto). */
export function safetySvgProblems(svg: string): string[] {
  const problems: string[] = [];
  const value = svg.trim();
  if (!value.startsWith("<svg ")) problems.push("no empieza por <svg>");
  if (!value.endsWith("</svg>")) problems.push("no termina en </svg>");
  if (!value.includes('xmlns="http://www.w3.org/2000/svg"')) problems.push("sin xmlns del estándar");
  if (!value.includes(`viewBox="${SAFETY_ICON_VIEWBOX}"`)) problems.push("viewBox distinto de 0 0 24 24");

  /* Etiquetas balanceadas: pila sobre los tokens `<…>` (el set no usa texto
   * con «<», así que el tokenizador simple basta y es determinista). */
  const stack: string[] = [];
  const tokens = value.match(/<[^<>]*>/g) ?? [];
  if (tokens.length === 0) problems.push("sin etiquetas");
  for (const token of tokens) {
    if (token.startsWith("</")) {
      const name = token.slice(2, -1).trim();
      const open = stack.pop();
      if (open !== name) {
        problems.push(`cierre inesperado </${name}>`);
        break;
      }
    } else if (token.startsWith("<!") || token.startsWith("<?")) {
      problems.push("declaración no permitida");
      break;
    } else if (token.endsWith("/>")) {
      /* autocerrada: no apila */
    } else {
      const name = /^<\s*([A-Za-z][\w:-]*)/.exec(token)?.[1];
      if (!name) {
        problems.push("etiqueta ilegible");
        break;
      }
      stack.push(name);
    }
  }
  if (stack.length > 0) problems.push(`sin cerrar: ${stack.join(", ")}`);

  for (const [pattern, label] of FORBIDDEN) {
    if (pattern.test(value)) problems.push(label);
  }
  return problems;
}