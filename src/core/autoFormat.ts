/**
 * Auto-formato de mapas generados (fuentes, JSON pegado, esquema pegado, IA
 * externa): aplica en UN paso un «Sorpréndeme» completo y deja el mapa en
 * disposición radial. Módulo PURO (sin React, DOM ni tienda).
 *
 * Reglas:
 *  - El escenario (tema × fondo vivo) se sortea entre TODO el catálogo con
 *    contraste válido, excluyendo «sin fondo» (`none`): el mapa generado nunca
 *    nace con fondo vacío/blanco.
 *  - La receta de diseño sortea estilos, paleta, nexos, efectos de raíz e
 *    intro (equivalente al botón «Sorpréndeme» completo), con semilla nueva e
 *    iconos ilustrados sólo en nodos sin icono.
 *  - La disposición final es SIEMPRE radial, también en mapas grandes, con la
 *    separación indicada (o la de la receta) y sin solapes.
 *  - Conserva títulos, notas, tareas, contenido, jerarquía y campos explícitos
 *    de los nodos; no toca actos ni guion.
 */
import { isEnramadaBackdrop, type EnramadaBackdrop } from "./backdrops";
import {
  DESIGN_PRESETS,
  applyPresetLookToDoc,
  findDesignPreset,
  pickSurprisePreset,
  type DesignPreset,
} from "./designPresets";
import { cleanEnramadaSpacing, isEnramadaLayout, recolocar, type EnramadaLayout } from "./layout";
import {
  cleanEnramadaColor,
  docToMap,
  isEnramadaTheme,
  randomEnramadaSeed,
  withDocMap,
  type EnramadaDoc,
  type EnramadaThemeName,
} from "./model";
import {
  cleanSurpriseRecent,
  pickSurprise,
  surpriseKey,
  type SurpriseRng,
} from "./surprise";
import { assignSurpriseIcons } from "./surpriseIcons";
import { WORLD_CRITTERS, worldOfTheme } from "./worlds";

export interface AutoFormatOptions {
  /** Últimas combinaciones escena (`tema|fondo`) o recetas usadas, para evitar repetir. */
  recent?: readonly string[];
  /** Generador aleatorio inyectable (por defecto `Math.random`); útil en pruebas. */
  rng?: SurpriseRng;
  /** Separación radial (0.5..2); si falta se usa la de la receta sorteada. */
  spacing?: number;
  /** Disposición solicitada (por defecto radial); "as-is" conserva las coordenadas de entrada. */
  layout?: EnramadaLayout | "as-is";
}

export interface AutoFormatResult {
  doc: EnramadaDoc;
  preset: DesignPreset;
  theme: EnramadaThemeName;
  backdrop: EnramadaBackdrop;
  seed: number;
  layout: EnramadaLayout | "as-is";
  spacing: number;
  /** Clave `tema|fondo` de la escena sorteada para la lista de recientes. */
  recentKey: string;
}

/**
 * Aplica el auto-formato a un documento generado. Devuelve `null` sólo si no
 * hay ninguna escena válida (imposible con el catálogo actual).
 */
export function autoFormatGeneratedDoc(doc: EnramadaDoc, opts: AutoFormatOptions = {}): AutoFormatResult | null {
  if (!doc || typeof doc !== "object" || !Array.isArray(doc.nodes) || doc.nodes.length === 0) return null;
  const recent = cleanSurpriseRecent(opts.recent ?? []);
  const sceneRecent = recent.map((key) => {
    const pr = findDesignPreset(key);
    return pr ? surpriseKey(pr.theme, pr.backdrop) : key;
  });
  const rng = typeof opts.rng === "function" ? opts.rng : Math.random;
  const pick = pickSurprise(
    { theme: doc.theme, backdrop: doc.backdrop, seed: doc.seed },
    "both",
    sceneRecent,
    rng,
    { allowNoneBackdrop: false },
  );
  if (!pick) return null;

  const recentLooks = recent
    .map((key) => {
      const byId = findDesignPreset(key);
      if (byId) return byId.id;
      const byScene = DESIGN_PRESETS.find((p) => surpriseKey(p.theme, p.backdrop) === key);
      return byScene ? byScene.id : "";
    })
    .filter((id) => id.length > 0);
  const look = pickSurprisePreset(recentLooks, rng);
  const preset: DesignPreset = { ...look, theme: pick.theme, backdrop: pick.backdrop };
  const seed = pick.seed ?? randomEnramadaSeed(doc.seed, opts.rng);

  let styled = applyPresetLookToDoc(doc, preset);
  if (styled.theme !== pick.theme) styled = { ...styled, theme: pick.theme };
  if (styled.backdrop !== pick.backdrop) styled = { ...styled, backdrop: pick.backdrop };
  const withIcons = assignSurpriseIcons(styled, preset, seed);
  const spacing = opts.spacing !== undefined ? cleanEnramadaSpacing(opts.spacing) : cleanEnramadaSpacing(preset.spacing);
  const layoutMode: EnramadaLayout | "as-is" =
    opts.layout === "as-is" || isEnramadaLayout(opts.layout) ? opts.layout : "radial";
  const map = docToMap(withIcons);
  const placed = layoutMode === "as-is" ? map : recolocar(map, layoutMode, { all: true, spacing });
  const outDoc = placed === map ? withIcons : withDocMap(withIcons, placed);
  const finalDoc: EnramadaDoc = outDoc.seed === seed ? outDoc : { ...outDoc, seed };

  return {
    doc: finalDoc,
    preset,
    theme: pick.theme,
    backdrop: pick.backdrop,
    seed,
    layout: layoutMode,
    spacing,
    recentKey: pick.key,
  };
}

export interface VisualLockInput {
  /** Tema del documento (`ENRAMADA_THEMES` o `ENRAMADA_WORLDS`); si falta se usa el de la receta base. */
  theme?: string;
  /** Fondo vivo pedido (`ENRAMADA_BACKDROPS`); `none` deja el documento sin fondo vivo. */
  backdrop?: string;
  /** Receta base (id de `DESIGN_PRESETS`) que aporta estilos por nivel, formas y efectos. */
  preset?: string;
  /** Paleta opcional de colores de rama (hex) cuando un mundo no tiene receta de su mismo tema. */
  colors?: readonly string[];
  rootColor?: string;
}









export function applyVisualLockToDoc(
  doc: EnramadaDoc,
  lock: VisualLockInput,
  opts: { spacing?: number; layout?: EnramadaLayout | "as-is" } = {},
): AutoFormatResult | null {
  if (!doc || typeof doc !== "object" || !Array.isArray(doc.nodes) || doc.nodes.length === 0) return null;
  const basePreset = (typeof lock.preset === "string" ? findDesignPreset(lock.preset) : undefined)
    ?? findDesignPreset("proyecto")
    ?? DESIGN_PRESETS[0];
  const theme: EnramadaThemeName = isEnramadaTheme(lock.theme)
    ? lock.theme
    : isEnramadaTheme(basePreset.theme) ? basePreset.theme : doc.theme;
  const backdrop: EnramadaBackdrop = isEnramadaBackdrop(lock.backdrop)
    ? lock.backdrop
    : isEnramadaBackdrop(basePreset.backdrop) ? basePreset.backdrop : "starfield";

  const colors = Array.isArray(lock.colors)
    ? lock.colors.map((c) => cleanEnramadaColor(c)).filter((c): c is string => !!c)
    : [];
  const rootColor = cleanEnramadaColor(lock.rootColor) ?? colors[0];
  const lookPreset: DesignPreset = {
    ...basePreset,
    theme,
    backdrop,
    ...(colors.length > 0 ? { colors, rootColor } : {}),
  };

  let styled = applyPresetLookToDoc(doc, lookPreset);
  styled = { ...styled, theme };
  if (backdrop === "none") {
    const copy: EnramadaDoc = { ...styled };
    delete copy.backdrop;
    styled = copy;
  } else if (styled.backdrop !== backdrop) {
    styled = { ...styled, backdrop };
  }
  const world = worldOfTheme(theme);
  if (world) {
    const critters: "off" | "vivo" = WORLD_CRITTERS[world] === "vivo" ? "vivo" : "off";
    if (styled.critters !== critters) styled = { ...styled, critters };
  }

  const seed = doc.seed;
  const withIcons = assignSurpriseIcons(styled, lookPreset, seed);
  const spacing = opts.spacing !== undefined ? cleanEnramadaSpacing(opts.spacing) : cleanEnramadaSpacing(lookPreset.spacing);
  const layoutMode: EnramadaLayout | "as-is" =
    opts.layout === "as-is" || isEnramadaLayout(opts.layout) ? opts.layout : "radial";
  const map = docToMap(withIcons);
  const placed = layoutMode === "as-is" ? map : recolocar(map, layoutMode, { all: true, spacing });
  const outDoc = placed === map ? withIcons : withDocMap(withIcons, placed);
  const finalDoc: EnramadaDoc = outDoc.seed === seed ? outDoc : { ...outDoc, seed };

  return {
    doc: finalDoc,
    preset: lookPreset,
    theme,
    backdrop,
    seed,
    layout: layoutMode,
    spacing,
    recentKey: surpriseKey(theme, backdrop),
  };
}
