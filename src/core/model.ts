/**
 * Tropikal Enramada — MODELO PURO del mapa mental orgánico (núcleo portable).
 *
 * Portado de Tropikal Studio 0.1.378 (`src/lib/enramadaModel.ts`) sin React,
 * store ni DOM: parsea, normaliza, serializa y aplica operaciones inmutables
 * (añadir hijo/hermano, renombrar, borrar subárbol, mover, reparentar,
 * duplicar, plegar, estilo, nexo, ancho, nudos, tema y seed).
 *
 * Dos vistas del mismo dato:
 *   - `EnramadaMap` = `{ v: 1, theme, seed, nodes[] }`, la forma que comparte
 *     Tropikal Studio en `content.organicMap` y que consume el renderer.
 *   - `EnramadaDoc` = el archivo `.enramada` v1 de la app
 *     (`format: "tropikal.enramada.v1", version, meta, theme, seed, nodes[]`).
 *     `docToMap` / `withDocMap` convierten entre ambas sin duplicar nodos, y
 *     `parseEnramadaDoc` / `serializeEnramadaDoc` leen y escriben el formato
 *     tolerante de `docs/FORMATO.md` (acepta también `organicMap` de Studio).
 *
 * Nodos: `{ id, parentId: string|null, title, note?, style: "pod"|"card",
 *   link?: "trunk"|"cable"|"energy"|"vine"|"ribbon"|"chain"|"bolt",
 *   width?, knots?, collapsed?, x, y }`.
 *
 * `collapsed: true` (ausente = desplegado) pliega la rama: el renderer oculta
 * los nodos y nexos de su subárbol y pinta un badge con el número de
 * descendientes. `x`,`y` son el CENTRO del nodo en px del mundo. La raíz es el
 * primer nodo (`parentId: null`). `link` describe la arista HACIA su padre y
 * puede faltar: `inheritedLink` resuelve entonces la del padre o "trunk".
 * `width` (px) y `knots` (nº de jorobas) son opcionales y tolerantes.
 * `route` (trazado de la línea del nexo: direct|curve|elbow|zigzag) también es
 * opcional y tolerante: ausente = "auto" (trazado natural del nexo); "auto"
 * nunca se guarda y la raíz no lo lleva.
 */
import { APP_ID, DOC_FORMAT, DOC_VERSION, unwrapMapSource } from "./schema";
import type { EnramadaLayout } from "./layout";
import { cleanLook, type EnramadaLookId } from "./look";
import { cleanPresentCamera, samePresentCamera, type PresentCameraPref } from "./presentCamera";
import { cleanPresentTraceMode, samePresentTraceMode, type PresentTraceMode } from "./presentTrace";
import {
  cleanEnramadaTextArt,
  defaultEnramadaTextArt,
  serializeEnramadaTextArt,
  type EnramadaTextArt,
} from "./textArt";
import {
  cleanEnramadaMapElements,
  sameEnramadaMapElements,
  serializeEnramadaMapElements,
  type EnramadaMapElement,
} from "./mapElements";
export type { EnramadaMapElement, EnramadaMapElementKind } from "./mapElements";
import { mulberry32 } from "./organicTrunk";
import { isEnramadaBackdrop, type EnramadaBackdrop } from "./backdrops";

import { sanitizeRichHtml, htmlToPlain } from "./richtext";
import { cleanTimelineOverrides } from "./timeline";
import { cleanEnramadaCard, sameEnramadaCard, type EnramadaCard } from "./card";
export {
  ENRAMADA_CARD_OCCASIONS,
  ENRAMADA_CARD_DEFAULT_OCCASION,
  ENRAMADA_CARD_MAX_KICKER,
  ENRAMADA_CARD_MAX_TITLE,
  ENRAMADA_CARD_MAX_MESSAGE,
  ENRAMADA_CARD_MAX_SENDER,
  ENRAMADA_CARD_OCCASION_LABELS,
  ENRAMADA_CARD_KICKERS,
  cleanEnramadaCard,
  sameEnramadaCard,
  cardActive,
} from "./card";
export type { EnramadaCard, EnramadaCardOccasion } from "./card";
import { cleanSmartArt, smartArtSize, type SmartArt } from "./smartArt";
import { cleanTablero, defaultTablero, tableroSize, type Tablero } from "./tablero";
import {
  ENRAMADA_PICTURE_MIN_BOX_HEIGHT,
  cleanEnramadaPicture,
  pictureAutoBoxSize,
  type EnramadaPicture,
} from "./picture";
import { cleanEnramadaKeyword } from "./keyword";

import {
  cleanSceneMotion,
  cleanSceneRotation,
  cleanSceneSpinDir,
  cleanSceneSpinSpeed,
  type SceneMotion,
} from "./sceneObject";
import { sceneEmojiDef, sceneSafetyDef, sceneShapeDef } from "./sceneShapes";
import {
  normalizeNodeContent,
  legacyMirrorsFromContent,
  contentBlocksOf,
  contentToPlain,
  type NodeContentBlock,
} from "./content";
import {
  ambientModeOf,
  crittersModeOf,
  isEnramadaAmbient,
  isEnramadaCritters,
  type EnramadaAmbient,
  type EnramadaCritters,
} from "./critters";
import {
  cleanMotion,
  cleanRules,
  sameRules,
  type EnramadaMotion,
  type EnramadaRules,
} from "./rules";
import { cleanShowScript, type ShowScript } from "./show";
import { cleanNodeSensation, cleanNodeSensationStrength, type EnramadaSensationChoice } from "./sensations";
import { isIconArtId } from "./iconLibrary";
import { cleanEnramadaBreakdown, sameEnramadaBreakdown, type EnramadaBreakdownItem } from "./breakdownModel";
import { cleanEnramadaContext, sameEnramadaContext, type EnramadaContextItem } from "./context";

import {
  cleanEnramadaLinkText,
  cleanEnramadaLinkTextArt,
  cleanEnramadaLinkTextT,
  cleanEnramadaLinkTextSize,
  cleanEnramadaLinkTextMode,
  type EnramadaLinkTextArt,
  type EnramadaLinkTextMode,
} from "./linkText";
import { cleanTitleTextArt, type TitleTextArt } from "./titleTextArt";
import { cleanBackgroundImage } from "./backgroundImage";
import { cleanEnramadaGrowth, sameEnramadaGrowth, type EnramadaGrowth } from "./growth";
export type { EnramadaGrowth, EnramadaGrowthTendrils, ResolvedEnramadaGrowth } from "./growth";
export { cleanEnramadaGrowth, growthActive, growthOf, sameEnramadaGrowth } from "./growth";
import {
  cleanEnramadaLinkTextLayout,
  cleanLinkTextGraphic,
  sameLinkTextGraphic,
  type EnramadaLinkTextLayout,
} from "./linkTextGraphic";
import {
  cleanEnramadaRelationshipArrow,
  cleanEnramadaRelationshipBend,
  cleanEnramadaRelationshipBendPos,
  cleanEnramadaRelationshipLabelRepeat,
  cleanEnramadaRelationshipLabelT,
  cleanEnramadaRelationshipType,
  cleanEnramadaRelationshipWidth,
  type EnramadaRelationshipArrow,
  type EnramadaRelationshipType,
} from "./relationshipTypes";
import {
  cleanEnramadaAnalysis,
  cleanEnramadaStrengthValue,
  cleanEnramadaWeightValue,
  pruneEnramadaAnalysis,
  sameEnramadaAnalysis,
  type EnramadaAnalysis,
} from "./analysis";
export type { EnramadaLinkTextArt, EnramadaLinkTextStyleId, ResolvedLinkTextArt, EnramadaLinkTextMode } from "./linkText";
export type { TitleTextArt, TitleTextArtSize } from "./titleTextArt";
export type { EnramadaLinkTextLayout } from "./linkTextGraphic";
export {
  ENRAMADA_LINK_TEXT_ARTS,
  ENRAMADA_LINK_TEXT_ART_IDS,
  ENRAMADA_LINK_TEXT_THEMES,
  ENRAMADA_LINK_TEXT_ART_MIN_ZOOM,
  ENRAMADA_LINK_TEXT_MIN_ZOOM,
  ENRAMADA_MAX_LINK_TEXT,
  ENRAMADA_LINK_TEXT_ART_LABELS,
  ENRAMADA_LINK_TEXT_ART_CATALOG,
  cleanEnramadaLinkText,
  cleanEnramadaLinkTextArt,
  cleanEnramadaLinkTextT,
  isEnramadaLinkTextArt,
  isEnramadaLinkTextStyleId,
  resolveLinkTextArt,
  defaultArtForTheme,
  recommendedArtsForTheme,
  preferredArtForLink,
} from "./linkText";
export type { EnramadaBreakdownItem } from "./breakdownModel";
export { ENRAMADA_BREAKDOWN_MAX_ITEMS, ENRAMADA_BREAKDOWN_MAX_TEXT } from "./breakdownModel";
export {
  ENRAMADA_RELATIONSHIP_TYPES,
  ENRAMADA_RELATIONSHIP_TYPE_IDS,
  ENRAMADA_RELATIONSHIP_TYPE_DEFAULTS,
  ENRAMADA_RELATIONSHIP_ARROWS,
  ENRAMADA_RELATIONSHIP_WIDTH_MIN,
  ENRAMADA_RELATIONSHIP_WIDTH_MAX,
  ENRAMADA_RELATIONSHIP_BEND_MIN,
  ENRAMADA_RELATIONSHIP_BEND_MAX,
  ENRAMADA_RELATIONSHIP_BEND_POS_MIN,
  ENRAMADA_RELATIONSHIP_BEND_POS_MAX,
  ENRAMADA_RELATIONSHIP_LABEL_T_MIN,
  ENRAMADA_RELATIONSHIP_LABEL_T_MAX,
  ENRAMADA_RELATIONSHIP_LABEL_REPEAT_MIN,
  ENRAMADA_RELATIONSHIP_LABEL_REPEAT_MAX,
  isEnramadaRelationshipType,
  cleanEnramadaRelationshipType,
  relationshipTypeDef,
  relationshipTypeLabel,
  cleanEnramadaRelationshipArrow,
  cleanEnramadaRelationshipWidth,
  cleanEnramadaRelationshipBend,
  cleanEnramadaRelationshipBendPos,
  cleanEnramadaRelationshipLabelT,
  cleanEnramadaRelationshipLabelRepeat,
} from "./relationshipTypes";
export type {
  EnramadaRelationshipArrow,
  EnramadaRelationshipType,
  EnramadaRelationshipTypeDef,
} from "./relationshipTypes";
export { cleanEnramadaBreakdown, sameEnramadaBreakdown } from "./breakdownModel";
export type { EnramadaContextItem } from "./context";
export {
  ENRAMADA_CONTEXT_MAX_ITEMS,
  ENRAMADA_CONTEXT_MAX_DATA_URL,
  ENRAMADA_CONTEXT_MAX_URL,
  ENRAMADA_CONTEXT_MAX_TEXT,
  ENRAMADA_CONTEXT_IMAGE_MIMES,
  cleanContextText,
  cleanContextImageUrl,
  cleanContextImageSrc,
  cleanEnramadaContextItem,
  cleanEnramadaContext,
  sameEnramadaContext,
} from "./context";
export {
  ENRAMADA_ANALYSIS_MAX_BRIDGES,
  ENRAMADA_ANALYSIS_MAX_CONCLUSION,
  ENRAMADA_ANALYSIS_MAX_CONCLUSIONS,
  ENRAMADA_ANALYSIS_MAX_PERSPECTIVE_IDEA,
  ENRAMADA_ANALYSIS_MAX_PERSPECTIVE_NODES,
  ENRAMADA_ANALYSIS_MAX_PERSPECTIVE_TITLE,
  ENRAMADA_ANALYSIS_MAX_PERSPECTIVES,
  ENRAMADA_ANALYSIS_MAX_PIN_TEXT,
  ENRAMADA_ANALYSIS_MAX_PINS,
  ENRAMADA_ANALYSIS_MAX_REPORT_AUTHOR,
  ENRAMADA_ANALYSIS_MAX_REPORT_DATE,
  ENRAMADA_ANALYSIS_MAX_REPORT_NOTE,
  ENRAMADA_ANALYSIS_MAX_SUMMARY,
  ENRAMADA_ANALYSIS_MAX_WEIGHT_WHY,
  ENRAMADA_ANALYSIS_MAX_WEIGHTS,
  ENRAMADA_ANALYSIS_VISIBLE_BRIDGES,
  buildAnalysisMapPayload,
  cleanEnramadaAnalysis,
  cleanEnramadaAnalysisReportMeta,
  cleanEnramadaStrengthValue,
  cleanEnramadaWeightValue,
  parseEnramadaAnalysisJson,
  pruneEnramadaAnalysis,
  removeAnalysisBridge,
  removeAnalysisPin,
  removeAnalysisWeight,
  sameEnramadaAnalysis,
  updateAnalysisPinText,
} from "./analysis";
export type {
  AnalysisMapPayload,
  EnramadaAnalysis,
  EnramadaAnalysisBridge,
  EnramadaAnalysisPerspective,
  EnramadaAnalysisPin,
  EnramadaAnalysisPinKind,
  EnramadaAnalysisReportMeta,
  EnramadaAnalysisWeight,
} from "./analysis";



export { ambientModeOf, crittersModeOf, isEnramadaAmbient, isEnramadaCritters };
export type { EnramadaAmbient, EnramadaCritters };
export {
  ENRAMADA_MOTIONS,
  ENRAMADA_DEFAULT_MOTION,
  ENRAMADA_DEFAULT_RULES,
  ENRAMADA_RULE_KEYS,
  isEnramadaMotion,
  cleanMotion,
  cleanRules,
  resolveRules,
  sameRules,
  evaluateTaskRules,
} from "./rules";
export type {
  EnramadaMotion,
  EnramadaRules,
  EnramadaRuleKey,
  TaskRuleLike,
  TaskRuleOptions,
  TaskRuleResult,
} from "./rules";

export { APP_ID, DOC_FORMAT, DOC_VERSION };
export const ENRAMADA_VERSION = 1 as const;
export const ENRAMADA_SCENE_TYPE = "enramada" as const;
export const ENRAMADA_MAX_NODES = 500;
export const ENRAMADA_MAX_TITLE = 200;
export const ENRAMADA_MAX_NOTE = 4000;
/** Líneas máximas de nota que el auto-ajuste intenta mostrar (además de reducir
 *  la fuente): al agrandar la caja aparece más texto en vez de cortar a 6. */
export const ENRAMADA_NOTE_MAX_LINES = 16;
export const ENRAMADA_DEFAULT_SEED = 1337;
export const ENRAMADA_DEFAULT_TITLE = "Nueva idea";
/** Límites sanos del ancho (px) y los nudos de la arista hacia el padre. */
export const ENRAMADA_MIN_EDGE_WIDTH = 4;
export const ENRAMADA_MAX_EDGE_WIDTH = 120;
export const ENRAMADA_MAX_KNOTS = 6;
/** Límites sanos del ANCHO DE LA CAJA del nodo (`boxWidth`, px), distinto del
 *  grosor del nexo (`width`). `boxWidth` ausente = ancho automático. */
export const ENRAMADA_MIN_BOX_WIDTH = 88;
export const ENRAMADA_MAX_BOX_WIDTH = 720;





export const ENRAMADA_MIN_BOX_HEIGHT = 48;
export const ENRAMADA_MAX_BOX_HEIGHT = 1000;
export const ENRAMADA_MIN_SMARTART_BOX_HEIGHT = 100;
export const ENRAMADA_MIN_TABLERO_BOX_HEIGHT = 160;

export type EnramadaWorldId =
  | "alien"
  | "halloween"
  | "navidad"
  | "amor"
  | "guerra"
  | "terror"
  | "alegria"
  | "fiesta"
  | "accion"
  | "muertos";
export const ENRAMADA_WORLDS: readonly EnramadaWorldId[] = [
  "alien",
  "halloween",
  "navidad",
  "amor",
  "guerra",
  "terror",
  "alegria",
  "fiesta",
  "accion",
  "muertos",
] as const;
export type EnramadaThemeName =
  | "neon"
  | "aurora"
  | "plasma"
  | "abisal"
  | "nebulosa"
  | "solaris"
  | "espectro"
  | "tormenta"
  | "prisma"
  | "bosque"
  | "cobre"
  | "tinta"
  | "pizarra"
  | "consejo"
  | "fintech"
  | "editorial"
  | "rejilla"
  | "mecha"
  | EnramadaWorldId;
export type EnramadaLink =
  | "trunk"
  | "cable"
  | "energy"
  | "vine"
  | "ribbon"
  | "chain"
  | "bolt"
  | "tentacle"
  | "coral"
  | "nerve"
  | "spine"
  | "bark"
  | "liana"
  | "neon"
  | "crystal"
  | "articulado"
  | "estela"
  | "snake"
  | "transformer"
  | "pellets";
export type EnramadaNodeStyle = "pod" | "card" | "glass" | "capsule" | "bubble" | "medal" | "disco";

export const ENRAMADA_LINKS: readonly EnramadaLink[] = [
  "trunk",
  "cable",
  "energy",
  "vine",
  "ribbon",
  "chain",
  "bolt",
  "tentacle",
  "coral",
  "nerve",
  "spine",
  "bark",
  "liana",
  "neon",
  "crystal",
  "articulado",
  "estela",
  "snake",
  "transformer",
  "pellets",
] as const;
export const ENRAMADA_STYLES: readonly EnramadaNodeStyle[] = ["pod", "card", "glass", "capsule", "bubble", "medal", "disco"] as const;

/** Estilos «placa» (caja ancha con pie de tarea) frente a los redondos/orgánicos. */
export function isPlateStyle(style: EnramadaNodeStyle): boolean {
  return style === "card" || style === "glass" || style === "capsule";
}
export const ENRAMADA_THEMES: readonly EnramadaThemeName[] = [
  "neon",
  "aurora",
  "plasma",
  "abisal",
  "nebulosa",
  "solaris",
  "espectro",
  "tormenta",
  "prisma",
  "bosque",
  "cobre",
  "tinta",
  "pizarra",
  "consejo",
  "fintech",
  "editorial",
  "rejilla",
  "mecha",
] as const;
export const ENRAMADA_DEFAULT_THEME: EnramadaThemeName = "neon";

/** Etiquetas es/en de los nexos (HUD, Inspector, Recorrido, menú). */
export const ENRAMADA_LINK_LABELS: Record<EnramadaLink, { es: string; en: string; pt: string; fr: string; de: string }> = {
  trunk: { es: "Tronco", en: "Trunk", pt: "Tronco", fr: "Tronc", de: "Stamm" },
  cable: { es: "Cable", en: "Cable", pt: "Cabo", fr: "Câble", de: "Kabel" },
  energy: { es: "Energía", en: "Energy", pt: "Energia", fr: "Énergie", de: "Energie" },
  vine: { es: "Enredadera", en: "Vine", pt: "Trepadeira", fr: "Plante grimpante", de: "Ranke" },
  ribbon: { es: "Cinta", en: "Ribbon", pt: "Fita", fr: "Ruban", de: "Band" },
  chain: { es: "Cadena", en: "Chain", pt: "Corrente", fr: "Chaîne", de: "Kette" },
  bolt: { es: "Rayo", en: "Bolt", pt: "Raio", fr: "Éclair", de: "Blitz" },
  tentacle: { es: "Tentáculo", en: "Tentacle", pt: "Tentáculo", fr: "Tentacule", de: "Tentakel" },
  coral: { es: "Coral", en: "Coral", pt: "Coral", fr: "Corail", de: "Koralle" },
  nerve: { es: "Nervio", en: "Nerve", pt: "Nervo", fr: "Nerf", de: "Nerv" },
  spine: { es: "Vértebras", en: "Spine", pt: "Vértebras", fr: "Vertèbres", de: "Wirbel" },
  bark: { es: "Bosque", en: "Forest", pt: "Floresta", fr: "Forêt", de: "Wald" },
  liana: { es: "Liana", en: "Liana", pt: "Liana", fr: "Liane", de: "Liane" },
  neon: { es: "Luz viva", en: "Living light", pt: "Luz viva", fr: "Lumière vive", de: "Lebendiges Licht" },
  crystal: { es: "Cristal", en: "Crystal", pt: "Cristal", fr: "Cristal", de: "Kristall" },
  articulado: { es: "Articulado", en: "Articulated", pt: "Articulado", fr: "Articulé", de: "Gelenkig" },
  estela: { es: "Estela de luz", en: "Light trail", pt: "Rastro de luz", fr: "Traînée de lumière", de: "Lichtschweif" },
  snake: { es: "Serpiente", en: "Snake", pt: "Serpente", fr: "Serpent", de: "Schlange" },
  transformer: { es: "Transformador", en: "Transformer", pt: "Transformador", fr: "Transformateur", de: "Transformator" },
  pellets: { es: "Carril comecocos", en: "Pac lane", pt: "Pista comecome", fr: "Couloir Pac-Man", de: "Pac-Man-Spur" },
};

/**
 * Trazado (geometría) de la línea de nexo hacia el padre, independiente del
 * arte del nexo. `"auto"` = trazado natural de cada nexo (no se guarda en el
 * nodo: ausente equivale a auto).
 */
export type EnramadaRoute = "auto" | "direct" | "curve" | "elbow" | "zigzag";

export const ENRAMADA_ROUTES: readonly EnramadaRoute[] = ["auto", "direct", "curve", "elbow", "zigzag"] as const;

/** Etiquetas es/en de los trazados (Inspector, cinta, Recorrido). */
export const ENRAMADA_ROUTE_LABELS: Record<EnramadaRoute, { es: string; en: string; pt: string; fr: string; de: string }> = {
  auto: { es: "Auto", en: "Auto", pt: "Auto", fr: "Auto", de: "Auto" },
  direct: { es: "Directo", en: "Straight", pt: "Direto", fr: "Direct", de: "Direkt" },
  curve: { es: "Curva", en: "Curve", pt: "Curva", fr: "Courbe", de: "Kurve" },
  elbow: { es: "Codo 90°", en: "Elbow 90°", pt: "Cotovelo 90°", fr: "Coude 90°", de: "Ellbogen 90°" },
  zigzag: { es: "Zigzag", en: "Zigzag", pt: "Zigzag", fr: "Zigzag", de: "Zickzack" },
};

/** Etiquetas es/en de los temas de escena. */
export const ENRAMADA_THEME_LABELS: Record<EnramadaThemeName, { es: string; en: string; pt: string; fr: string; de: string }> = {
  neon: { es: "Neón", en: "Neon", pt: "Neon", fr: "Néon", de: "Neon" },
  aurora: { es: "Aurora", en: "Aurora", pt: "Aurora", fr: "Aurore", de: "Polarlicht" },
  plasma: { es: "Plasma", en: "Plasma", pt: "Plasma", fr: "Plasma", de: "Plasma" },
  abisal: { es: "Abisal", en: "Abyssal", pt: "Abissal", fr: "Abyssal", de: "Abyssal" },
  nebulosa: { es: "Nebulosa", en: "Nebula", pt: "Nebulosa", fr: "Nébuleuse", de: "Nebel" },
  solaris: { es: "Solaris", en: "Solaris", pt: "Solaris", fr: "Solaris", de: "Solaris" },
  espectro: { es: "Espectro", en: "Specter", pt: "Espectro", fr: "Spectre", de: "Spektrum" },
  tormenta: { es: "Tormenta", en: "Storm", pt: "Tempestade", fr: "Tempête", de: "Sturm" },
  prisma: { es: "Prisma", en: "Prism", pt: "Prisma", fr: "Prisme", de: "Prisma" },
  bosque: { es: "Bosque", en: "Forest", pt: "Floresta", fr: "Forêt", de: "Wald" },
  cobre: { es: "Cobre", en: "Copper", pt: "Cobre", fr: "Cuivre", de: "Kupfer" },
  tinta: { es: "Tinta", en: "Ink", pt: "Tinta", fr: "Encre", de: "Tinte" },
  pizarra: { es: "Pizarra", en: "Slate", pt: "Lousa", fr: "Ardoise", de: "Schiefer" },
  consejo: { es: "Sala de consejo", en: "Boardroom", pt: "Sala de conselho", fr: "Salle du conseil", de: "Vorstandssaal" },
  fintech: { es: "Fintech premium", en: "Fintech premium", pt: "Fintech premium", fr: "Fintech premium", de: "Fintech premium" },
  editorial: { es: "Editorial", en: "Editorial", pt: "Editorial", fr: "Éditorial", de: "Redaktionell" },
  rejilla: { es: "Rejilla TRON", en: "TRON grid", pt: "Grade TRON", fr: "Grille TRON", de: "TRON-Raster" },
  mecha: { es: "Taller mecha", en: "Mecha workshop", pt: "Oficina mecha", fr: "Atelier mecha", de: "Mecha-Werkstatt" },

  alien: { es: "Alien · 8.º pasajero", en: "Alien · 8th passenger", pt: "Alien · 8.º passageiro", fr: "Alien · 8e passager", de: "Alien · 8. Passagier" },
  halloween: { es: "Halloween", en: "Halloween", pt: "Halloween", fr: "Halloween", de: "Halloween" },
  navidad: { es: "Navidad", en: "Christmas", pt: "Natal", fr: "Noël", de: "Weihnachten" },
  amor: { es: "Amor y amistad", en: "Love & friendship", pt: "Amor e amizade", fr: "Amour et amitié", de: "Liebe & Freundschaft" },
  guerra: { es: "Guerra", en: "War", pt: "Guerra", fr: "Guerre", de: "Krieg" },
  terror: { es: "Terror / Miedo", en: "Terror / Fear", pt: "Terror / Medo", fr: "Terreur / Peur", de: "Terror / Angst" },
  alegria: { es: "Alegría", en: "Joy", pt: "Alegria", fr: "Joie", de: "Freude" },
  fiesta: { es: "Fiesta", en: "Party", pt: "Festa", fr: "Fête", de: "Party" },
  accion: { es: "Acción", en: "Action", pt: "Ação", fr: "Action", de: "Action" },
  muertos: { es: "Día de Muertos", en: "Day of the Dead", pt: "Dia dos Mortos", fr: "Jour des Morts", de: "Tag der Toten" },};

/* ------------------------------------------------------------------ */
/* Marcas ligeras y tareas (F2, opcionales y tolerantes)               */
/* ------------------------------------------------------------------ */

export type EnramadaIcon =
  | "idea"
  | "question"
  | "alert"
  | "check"
  | "flag"
  | "star"
  | "priority1"
  | "priority2"
  | "priority3"
  | "heart";

export const ENRAMADA_ICONS: readonly EnramadaIcon[] = [
  "idea",
  "question",
  "alert",
  "check",
  "flag",
  "star",
  "priority1",
  "priority2",
  "priority3",
  "heart",
] as const;

/** Etiquetas es/en de las marcas (iconos) por nodo. */
export const ENRAMADA_ICON_LABELS: Record<EnramadaIcon, { es: string; en: string; pt: string; fr: string; de: string }> = {
  idea: { es: "Idea", en: "Idea", pt: "Ideia", fr: "Idée", de: "Idee" },
  question: { es: "Pregunta", en: "Question", pt: "Pergunta", fr: "Question", de: "Frage" },
  alert: { es: "Alerta", en: "Alert", pt: "Alerta", fr: "Alarme", de: "Alarm" },
  check: { es: "Hecho", en: "Done", pt: "Feito", fr: "Fait", de: "Erledigt" },
  flag: { es: "Bandera", en: "Flag", pt: "Bandeira", fr: "Drapeau", de: "Flagge" },
  star: { es: "Estrella", en: "Star", pt: "Estrela", fr: "Étoile", de: "Stern" },
  priority1: { es: "Prioridad 1", en: "Priority 1", pt: "Prioridade 1", fr: "Priorité 1", de: "Priorität 1" },
  priority2: { es: "Prioridad 2", en: "Priority 2", pt: "Prioridade 2", fr: "Priorité 2", de: "Priorität 2" },
  priority3: { es: "Prioridad 3", en: "Priority 3", pt: "Prioridade 3", fr: "Priorité 3", de: "Priorität 3" },
  heart: { es: "Corazón", en: "Heart", pt: "Coração", fr: "Cœur", de: "Herz" },
};

/** Paleta accesible de acentos por nodo (10 colores; ausente = tema). */
export const ENRAMADA_NODE_COLORS: readonly string[] = [
  "#e5484d",
  "#f76b15",
  "#ffb224",
  "#30a46c",
  "#12a594",
  "#0090ff",
  "#3e63dd",
  "#8e4ec6",
  "#d6409f",
  "#8d8d86",
] as const;

export type EnramadaTaskStatus = "todo" | "doing" | "done" | "blocked";
export type EnramadaTaskPriority = "high" | "medium" | "low";

export const ENRAMADA_TASK_STATUSES: readonly EnramadaTaskStatus[] = ["todo", "doing", "done", "blocked"] as const;
export const ENRAMADA_TASK_PRIORITIES: readonly EnramadaTaskPriority[] = ["high", "medium", "low"] as const;

export const ENRAMADA_TASK_STATUS_LABELS: Record<EnramadaTaskStatus, { es: string; en: string; pt: string; fr: string; de: string }> = {
  todo: { es: "Pendiente", en: "To do", pt: "Pendente", fr: "À faire", de: "Offen" },
  doing: { es: "En curso", en: "Doing", pt: "Em andamento", fr: "En cours", de: "In Arbeit" },
  done: { es: "Hecho", en: "Done", pt: "Feito", fr: "Fait", de: "Erledigt" },
  blocked: { es: "Bloqueado", en: "Blocked", pt: "Bloqueado", fr: "Bloqué", de: "Blockiert" },
};

export const ENRAMADA_TASK_PRIORITY_LABELS: Record<EnramadaTaskPriority, { es: string; en: string; pt: string; fr: string; de: string }> = {
  high: { es: "Alta", en: "High", pt: "Alta", fr: "Haute", de: "Hoch" },
  medium: { es: "Media", en: "Medium", pt: "Média", fr: "Moyenne", de: "Mittel" },
  low: { es: "Baja", en: "Low", pt: "Baixa", fr: "Basse", de: "Niedrig" },
};

/** Colores de estado de tarea (punto/barra) compartidos por renderer y UI. */
export const ENRAMADA_TASK_STATUS_COLORS: Record<EnramadaTaskStatus, string> = {
  todo: "#9aa4b2",
  doing: "#38bdf8",
  done: "#34d399",
  blocked: "#f87171",
};

export interface EnramadaTask {
  status: EnramadaTaskStatus;
  /** 0..100 */
  progress: number;
  priority: EnramadaTaskPriority;
  /** Responsable (texto libre, ≤ 60). */
  owner: string;
  /** Fecha límite opcional: fecha local `YYYY-MM-DD` (vacía/ausente = sin fecha). */
  due?: string;
}

/** Parche de `setNodeTask`: cualquier campo de la tarea; `due: null | ""` borra la fecha. */
export type EnramadaTaskPatch = Partial<Omit<EnramadaTask, "due">> & { due?: string | null };

/* ------------------------------------------------------------------ */
/* Esquema comercial del nodo (rol + datos de producto/servicio)       */
/* ------------------------------------------------------------------ */

/** Rol comercial del nodo: página genérica, categoría, producto o documento. */
export type EnramadaNodeRole = "page" | "category" | "product" | "doc";
export const ENRAMADA_NODE_ROLES: readonly EnramadaNodeRole[] = ["page", "category", "product", "doc"] as const;
export const ENRAMADA_ROLE_LABELS: Record<EnramadaNodeRole, { es: string; en: string; pt: string; fr: string; de: string }> = {
  page: { es: "Página", en: "Page", pt: "Página", fr: "Page", de: "Seite" },
  category: { es: "Categoría", en: "Category", pt: "Categoria", fr: "Catégorie", de: "Kategorie" },
  product: { es: "Producto", en: "Product", pt: "Produto", fr: "Produit", de: "Produkt" },
  doc: { es: "Documento", en: "Document", pt: "Documento", fr: "Document", de: "Dokument" },
};
/** Topes del esquema comercial (saneado tolerante). */
export const ENRAMADA_MAX_PRICE = 999_999_999.99;
export const ENRAMADA_MAX_SKU = 40;
export const ENRAMADA_MAX_COMMERCE_ITEMS = 12;
export const ENRAMADA_MAX_COMMERCE_ITEM = 40;
export const ENRAMADA_MAX_CTA = 60;
export const ENRAMADA_MAX_CTA_URL = 500;

/**
 * Datos comerciales del nodo (todos opcionales; un objeto sin campos válidos
 * se descarta al sanear):
 *  - `price`: número finito ≥ 0 (redondeo a 2 decimales).
 *  - `currency`: código ISO de 3 letras mayúsculas (p. ej. "MXN", "EUR").
 *  - `sku`: texto ≤ 40.
 *  - `variants` / `tags`: hasta 12 textos ≤ 40 (sin vacíos ni duplicados).
 *  - `stock`: entero ≥ 0 (0 = agotado).
 *  - `cta`: texto del botón ≤ 60; `ctaUrl`: URL segura http(s) o mailto.
 */
export interface EnramadaCommerce {
  price?: number;
  currency?: string;
  sku?: string;
  variants?: string[];
  tags?: string[];
  stock?: number;
  cta?: string;
  ctaUrl?: string;
}

/** Efectos de énfasis escénico por nodo (se combinan con tema y Vivo/Sobrio). */
export const ENRAMADA_EMPHASES = ["pulse", "glow", "strobe", "float", "bounce", "orbit"] as const;
export type EnramadaEmphasis = (typeof ENRAMADA_EMPHASES)[number];
export const ENRAMADA_EMPHASIS_LABELS: Record<EnramadaEmphasis, { es: string; en: string; pt: string; fr: string; de: string }> = {
  pulse: { es: "Latido", en: "Pulse", pt: "Pulso", fr: "Pulsation", de: "Puls" },
  glow: { es: "Halo", en: "Glow", pt: "Halo", fr: "Halo", de: "Halo" },
  strobe: { es: "Estrobo", en: "Strobe", pt: "Estrobo", fr: "Strobe", de: "Stroboskop" },
  float: { es: "Flotar", en: "Float", pt: "Flutuar", fr: "Flottement", de: "Schweben" },
  bounce: { es: "Rebote", en: "Bounce", pt: "Quique", fr: "Rebond", de: "Hüpfen" },
  orbit: { es: "Órbita", en: "Orbit", pt: "Órbita", fr: "Orbite", de: "Orbit" },
};

export function isEnramadaEmphasis(v: unknown): v is EnramadaEmphasis {
  return typeof v === "string" && (ENRAMADA_EMPHASES as readonly string[]).includes(v);
}

export function cleanEmphasis(v: unknown): EnramadaEmphasis | undefined {
  return isEnramadaEmphasis(v) ? v : undefined;
}

export function cleanCluster(v: unknown): string | undefined {
  return typeof v === "string" && v.trim() ? v.trim().slice(0, 64) : undefined;
}

/** Formas de grupo: `contour` = contorno automático (contorno limpio en
 *  Ordenado/edición, hulla orgánica ajustada en Libre/Presentar/export); el
 *  resto son formas explícitas de caja envolvente. */
export const ENRAMADA_GROUP_SHAPES = ["contour", "round", "capsule", "band", "organic"] as const;
export type EnramadaGroupShape = (typeof ENRAMADA_GROUP_SHAPES)[number];
export const ENRAMADA_GROUP_LINES = ["solid", "dash", "double", "neon", "rope", "chain"] as const;
export type EnramadaGroupLine = (typeof ENRAMADA_GROUP_LINES)[number];
export const ENRAMADA_GROUP_LABELS_SHAPE: Record<EnramadaGroupShape, { es: string; en: string; pt: string; fr: string; de: string }> = {
  contour: { es: "Contorno", en: "Contour", pt: "Contorno", fr: "Contour", de: "Kontur" },
  round: { es: "Redondeado", en: "Rounded", pt: "Arredondado", fr: "Arrondi", de: "Abgerundet" },
  capsule: { es: "Cápsula", en: "Capsule", pt: "Cápsula", fr: "Capsule", de: "Kapsel" },
  band: { es: "Banda lateral", en: "Side band", pt: "Faixa lateral", fr: "Bande latérale", de: "Seitenband" },
  organic: { es: "Orgánico", en: "Organic", pt: "Orgânico", fr: "Organique", de: "Organisch" },
};
export const ENRAMADA_GROUP_LABELS_LINE: Record<EnramadaGroupLine, { es: string; en: string; pt: string; fr: string; de: string }> = {
  solid: { es: "Sólida", en: "Solid", pt: "Sólida", fr: "Pleine", de: "Durchgezogen" },
  dash: { es: "Discontinua", en: "Dashed", pt: "Tracejada", fr: "Tirets", de: "Gestrichelt" },
  double: { es: "Doble", en: "Double", pt: "Dupla", fr: "Double", de: "Doppelt" },
  neon: { es: "Neón", en: "Neon", pt: "Neon", fr: "Néon", de: "Neon" },
  rope: { es: "Cuerda", en: "Rope", pt: "Corda", fr: "Corde", de: "Seil" },
  chain: { es: "Cadena", en: "Chain", pt: "Corrente", fr: "Chaîne", de: "Kette" },
};

export interface EnramadaGroup {
  id: string;
  label: string;
  color?: string;
  shape?: EnramadaGroupShape;
  line?: EnramadaGroupLine;
  finish?: "vivo" | "sobrio";
  effect?: EnramadaEmphasis;
  collapsed?: boolean;
}

export function isEnramadaGroupShape(v: unknown): v is EnramadaGroupShape {
  return typeof v === "string" && (ENRAMADA_GROUP_SHAPES as readonly string[]).includes(v);
}
export function isEnramadaGroupLine(v: unknown): v is EnramadaGroupLine {
  return typeof v === "string" && (ENRAMADA_GROUP_LINES as readonly string[]).includes(v);
}

export function cleanGroup(raw: unknown): EnramadaGroup | undefined {
  if (!raw || typeof raw !== "object") return undefined;
  const r = raw as Record<string, unknown>;
  const id = typeof r.id === "string" ? r.id.trim().slice(0, 64) : "";
  if (!id || !/^[a-zA-Z0-9_-]+$/.test(id)) return undefined;
  const label = cleanEnramadaTitle(r.label).slice(0, 60) || "Grupo";
  const group: EnramadaGroup = { id, label };
  const color = cleanEnramadaColor(r.color);
  if (color) group.color = color;
  if (isEnramadaGroupShape(r.shape)) group.shape = r.shape;
  if (isEnramadaGroupLine(r.line)) group.line = r.line;
  if (r.finish === "sobrio" || r.finish === "vivo") group.finish = r.finish;
  const effect = cleanEmphasis(r.effect);
  if (effect) group.effect = effect;
  if (r.collapsed === true) group.collapsed = true;
  return group;
}

export function cleanGroups(raw: unknown): EnramadaGroup[] {
  if (!Array.isArray(raw)) return [];
  const out: EnramadaGroup[] = [];
  const seen = new Set<string>();
  for (const item of raw) {
    if (out.length >= 80) break;
    const g = cleanGroup(item);
    if (g && !seen.has(g.id)) {
      seen.add(g.id);
      out.push(g);
    }
  }
  return out;
}

/** Grupos con miembros visibles con ese `cluster` (incluye metadatos por defecto). */
export function groupsOf(map: EnramadaMap): EnramadaGroup[] {
  const declared = new Map<string, EnramadaGroup>();
  for (const g of cleanGroups(map.groups)) declared.set(g.id, g);
  const ids: string[] = [];
  const seen = new Set<string>();
  for (const n of map.nodes) {
    if (!n.cluster || seen.has(n.cluster)) continue;
    seen.add(n.cluster);
    ids.push(n.cluster);
  }
  return ids.map((id) => declared.get(id) ?? { id, label: nodeById(map, id)?.title?.slice(0, 60) || "Grupo" });
}

export function groupById(map: EnramadaMap, id: string): EnramadaGroup | undefined {
  return groupsOf(map).find((g) => g.id === id);
}

/** Miembros (ids) de un grupo. */
export function groupMemberIds(map: EnramadaMap, groupId: string): string[] {
  return map.nodes.filter((n) => n.cluster === groupId).map((n) => n.id);
}

/** Grupo del nodo (id) o undefined. */
export function nodeGroupId(node: Pick<EnramadaNode, "cluster"> | null | undefined): string | undefined {
  return cleanCluster(node?.cluster);
}

/** Grupos plegados: sus nodos quedan ocultos (salvo que se muestre el badge). */
export function hiddenByGroupIds(map: EnramadaMap): Set<string> {
  const out = new Set<string>();
  const collapsed = new Set(cleanGroups(map.groups).filter((g) => g.collapsed === true).map((g) => g.id));
  if (collapsed.size === 0) return out;
  for (const n of map.nodes) if (n.cluster && collapsed.has(n.cluster)) out.add(n.id);
  return out;
}

/** Caja del grupo (misma geometría que `paintNodeClusters`) para hit-test/arrastre. */
export function groupHullBox(map: EnramadaMap, groupId: string): EnramadaBox | null {
  const root = rootOf(map);
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity, count = 0;
  for (const n of map.nodes) {
    if (n.cluster !== groupId) continue;
    const b = enramadaNodeBox(n, n === root);
    x0 = Math.min(x0, b.x);
    y0 = Math.min(y0, b.y);
    x1 = Math.max(x1, b.x + b.w);
    y1 = Math.max(y1, b.y + b.h);
    count++;
  }
  if (count === 0) return null;
  const pad = 26;
  x0 -= pad; y0 -= pad + 14; x1 += pad; y1 += pad;
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0, r: Math.max(x1 - x0, y1 - y0) / 2 };
}

/** Rectángulo del badge de un grupo plegado (centrado en el centro de sus miembros). */
export function groupBadgeBox(map: EnramadaMap, groupId: string): EnramadaBox | null {
  const members = map.nodes.filter((n) => n.cluster === groupId);
  if (members.length === 0) return null;
  let cx = 0, cy = 0;
  for (const n of members) { cx += n.x; cy += n.y; }
  cx /= members.length;
  cy /= members.length;
  const g = groupById(map, groupId);
  const label = g?.label || "Grupo";
  const w = Math.min(240, Math.max(104, label.length * 7.2 + 58));
  const h = 36;
  return { x: cx - w / 2, y: cy - h / 2, w, h, r: w / 2 };
}


export function isEnramadaNodeRole(v: unknown): v is EnramadaNodeRole {
  return v === "page" || v === "category" || v === "product" || v === "doc";
}

/** Texto corto comercial (sin controles, espacios colapsados, tope `max`). */
function cleanCommerceText(raw: unknown, max: number): string | undefined {
  if (typeof raw !== "string" && typeof raw !== "number") return undefined;
  const s = String(raw)
    .replace(/[\u0000-\u001f\u007f]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!s) return undefined;
  const cut = s.slice(0, max).trim();
  return cut || undefined;
}

function cleanCommerceCurrency(raw: unknown): string | undefined {
  if (typeof raw !== "string") return undefined;
  const s = raw.trim().toUpperCase();
  return /^[A-Z]{3}$/.test(s) ? s : undefined;
}

/** Número comercial desde texto o número ("12,50" / "1.234,56" / "12.50" / 12.5). */
function parseCommerceNumberText(raw: string): number | undefined {
  let t = raw.trim().replace(/\s+/g, "");
  if (!t) return undefined;
  t = t.replace(/[€$£¥₡]/g, "").replace(/[A-Za-z]/g, "");
  if (!/^[+-]?\d[\d.,]*$/.test(t)) return undefined;
  const neg = t.startsWith("-");
  t = t.replace(/^[+-]/, "");
  const lastComma = t.lastIndexOf(",");
  const lastDot = t.lastIndexOf(".");
  if (lastComma >= 0 && lastDot >= 0) {
    if (lastComma > lastDot) t = t.replace(/\./g, "").replace(",", ".");
    else t = t.replace(/,/g, "");
  } else if (lastComma >= 0) {
    const parts = t.split(",");
    if (parts.length === 2 && parts[1].length >= 1 && parts[1].length <= 2) t = `${parts[0]}.${parts[1]}`;
    else t = t.replace(/,/g, "");
  } else if (lastDot >= 0) {
    const parts = t.split(".");
    if (parts.length > 2) t = parts.join("");
    else if (parts[1].length === 3 && parts[0].length >= 1 && parts[0].length <= 3) t = parts.join("");
  }
  const n = Number(t);
  if (!Number.isFinite(n)) return undefined;
  return neg ? -n : n;
}

function cleanCommercePrice(raw: unknown): number | undefined {
  let n: number | undefined;
  if (typeof raw === "number") n = Number.isFinite(raw) ? raw : undefined;
  else if (typeof raw === "string") n = parseCommerceNumberText(raw);
  if (n === undefined || !Number.isFinite(n) || n < 0) return undefined;
  const r = Math.round(n * 100) / 100;
  return Math.min(r, ENRAMADA_MAX_PRICE);
}

function cleanCommerceStock(raw: unknown): number | undefined {
  let n: number;
  if (typeof raw === "number") n = raw;
  else if (typeof raw === "string" && raw.trim() !== "") n = parseCommerceNumberText(raw) ?? NaN;
  else return undefined;
  if (!Number.isFinite(n) || n < 0) return undefined;
  return Math.min(Math.floor(n), 1_000_000_000);
}

/** Lista comercial (array o texto separado por comas): ≤ `maxItems`, textos ≤ `maxLen`, sin duplicados. */
function cleanCommerceList(raw: unknown, maxItems: number, maxLen: number): string[] | undefined {
  let items: unknown[];
  if (Array.isArray(raw)) items = raw;
  else if (typeof raw === "string") items = raw.split(/[,;|]+/);
  else return undefined;
  const out: string[] = [];
  const seen = new Set<string>();
  for (const item of items) {
    if (out.length >= maxItems) break;
    const s = cleanCommerceText(item, maxLen);
    if (!s) continue;
    const key = s.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(s);
  }
  return out.length > 0 ? out : undefined;
}

/**
 * URL segura para el CTA: sólo `http(s)://…` con host (≤ 500, sin espacios ni
 * controles) o `mailto:<email>` válido. Cualquier otro esquema (`javascript:`,
 * `data:`…) o basura → undefined.
 */
export function cleanCommerceUrl(raw: unknown): string | undefined {
  if (typeof raw !== "string") return undefined;
  const s = raw.trim();
  if (!s || s.length > ENRAMADA_MAX_CTA_URL) return undefined;
  if (/[\u0000-\u001f\u007f\s]/.test(s)) return undefined;
  if (/^mailto:/i.test(s)) {
    const rest = s.slice(7);
    const q = rest.indexOf("?");
    const addr = q >= 0 ? rest.slice(0, q) : rest;
    const query = q >= 0 ? rest.slice(q) : "";
    if (!/^[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+$/.test(addr)) return undefined;
    if (query && !/^\?[A-Za-z0-9._%+~@&=;,-]+$/.test(query)) return undefined;
    return `mailto:${addr}${query}`;
  }
  return cleanEnramadaHref(s);
}

/**
 * Sanea datos comerciales crudos (tolerante): precio finito ≥ 0, moneda de 3
 * letras mayúsculas, SKU ≤ 40, variantes/etiquetas (≤ 12 textos ≤ 40), stock
 * entero ≥ 0 y CTA (texto ≤ 60 + URL http(s)/mailto segura). Devuelve
 * `undefined` si no queda ningún campo válido. Inmutable: siempre objeto nuevo.
 */
export function cleanCommerce(raw: unknown): EnramadaCommerce | undefined {
  if (!isRec(raw)) return undefined;
  const out: EnramadaCommerce = {};
  const price = cleanCommercePrice(raw.price);
  if (price !== undefined) out.price = price;
  const currency = cleanCommerceCurrency(raw.currency);
  if (currency) out.currency = currency;
  const sku = cleanCommerceText(raw.sku, ENRAMADA_MAX_SKU);
  if (sku) out.sku = sku;
  const variants = cleanCommerceList(raw.variants, ENRAMADA_MAX_COMMERCE_ITEMS, ENRAMADA_MAX_COMMERCE_ITEM);
  if (variants) out.variants = variants;
  const tags = cleanCommerceList(raw.tags, ENRAMADA_MAX_COMMERCE_ITEMS, ENRAMADA_MAX_COMMERCE_ITEM);
  if (tags) out.tags = tags;
  const stock = cleanCommerceStock(raw.stock);
  if (stock !== undefined) out.stock = stock;
  const cta = cleanCommerceText(raw.cta, ENRAMADA_MAX_CTA);
  if (cta) out.cta = cta;
  const ctaUrl = cleanCommerceUrl(raw.ctaUrl);
  if (ctaUrl) out.ctaUrl = ctaUrl;
  return Object.keys(out).length > 0 ? out : undefined;
}

/** Monedas ISO reconocidas al detectar precios en texto libre. */
const COMMERCE_CURRENCY_CODES = [
  "EUR", "USD", "MXN", "ARS", "CLP", "COP", "PEN", "GBP", "BRL", "CAD", "AUD", "JPY", "CNY", "CHF",
  "UYU", "PYG", "BOB", "VES", "DOP", "GTQ", "HNL", "NIO", "CRC", "PAB", "INR", "RON",
] as const;
const COMMERCE_SYMBOL_CODE: Record<string, string> = { "€": "EUR", "£": "GBP", "$": "USD", "¥": "JPY", "₡": "CRC", "R$": "BRL" };
const CURRENCY_CODES_ALT = COMMERCE_CURRENCY_CODES.join("|");
const MONEY_NUM = String.raw`\d+(?:[.,]\d+)*`;
const MONEY_SYMBOL = String.raw`R?[$€£¥₡]`;

interface DetectedMoney {
  price: number;
  currency?: string;
  explicitCurrency: boolean;
}

/** Busca un importe monetario en un texto: `$120 MXN`, `15,50 €`, `120 MXN`, `USD 9`… */
function detectCommerceMoney(text: string): DetectedMoney | null {
  if (!text) return null;
  const tries: { re: RegExp; num: number; sym?: number; code?: number }[] = [
    { re: new RegExp(String.raw`(${MONEY_SYMBOL})\s*(${MONEY_NUM})(?:\s*(${CURRENCY_CODES_ALT})\b)?`, "i"), sym: 1, num: 2, code: 3 },
    { re: new RegExp(String.raw`(${MONEY_NUM})\s*(${MONEY_SYMBOL})(?:\s*(${CURRENCY_CODES_ALT})\b)?`, "i"), num: 1, sym: 2, code: 3 },
    { re: new RegExp(String.raw`\b(${CURRENCY_CODES_ALT})\s*(${MONEY_NUM})`, "i"), code: 1, num: 2 },
    { re: new RegExp(String.raw`(${MONEY_NUM})\s*(${CURRENCY_CODES_ALT})\b`, "i"), num: 1, code: 2 },
  ];
  for (const t of tries) {
    const m = t.re.exec(text);
    if (!m) continue;
    const rawNum = m[t.num] ?? "";
    const price = parseCommerceNumberText(rawNum);
    if (price === undefined) continue;
    const explicit = t.code !== undefined && !!m[t.code];
    let currency: string | undefined;
    if (explicit) currency = (m[t.code as number] as string).toUpperCase();
    else if (t.sym !== undefined && m[t.sym]) {
      const sym = (m[t.sym] as string).toUpperCase();
      currency = COMMERCE_SYMBOL_CODE[sym] ?? COMMERCE_SYMBOL_CODE[sym.replace(/^R/, "")];
    }
    return { price, currency, explicitCurrency: explicit };
  }
  return null;
}

/**
 * Detecta datos comerciales en el título + nota del nodo (migración automática):
 *  - Precio: `Precio: $120`, `$120 MXN`, `15,50 €`, `120 MXN`, `USD 9`, `Precio: 120`.
 *    `role` es una pista opcional: en `"page"`/`"doc"` sólo se aceptan importes
 *    con etiqueta (`Precio:`) o con código de moneda explícito (`$120 MXN`);
 *    un `$120` suelto en prosa no se toma por precio.
 *  - `SKU: ABC-1` (también Referencia / Código / Code / Modelo).
 *  - `Stock: 5` (también Existencias / Inventario / Unidades / Disponible);
 *    `Agotado` / `Sin stock` / `Sold out` ⇒ stock 0.
 *  - `Etiquetas: a, b` (Tags).
 *  - `Variantes: S, M, L` (Variants / Opciones).
 *  - `CTA: Comprar ahora https://…` (texto + URL http(s)/mailto; si la URL es
 *    `wa.me/…` se normaliza a `https://wa.me/…`; sin URL, sólo texto).
 * Devuelve `undefined` si no encuentra nada válido. Puro y tolerante.
 */
export function migrateCommerceFromNote(
  title: unknown,
  note: unknown,
  role?: EnramadaNodeRole | string | null,
): EnramadaCommerce | undefined {
  const t = typeof title === "string" ? title : "";
  const n = typeof note === "string" ? note : "";
  const text = `${t}\n${n}`;
  if (!text.trim()) return undefined;
  const roleHint: EnramadaNodeRole | undefined = isEnramadaNodeRole(role) ? role : undefined;
  const strictBare = roleHint === "page" || roleHint === "doc";

  /* Precio: etiqueta explícita primero; si no, importe suelto. */
  let money: DetectedMoney | null = null;
  const labeled = /(?:^|[\s(,;])(?:precio|price|pvp|costo|coste|cost|valor)\s*[:=]\s*([^\n;]{1,48})/i.exec(text);
  if (labeled && labeled[1]) {
    const chunk = labeled[1];
    money = detectCommerceMoney(chunk);
    if (!money) {
      const bare = /^\s*(\d+(?:[.,]\d+)*)/.exec(chunk);
      if (bare) {
        const p = parseCommerceNumberText(bare[1]);
        if (p !== undefined) money = { price: p, explicitCurrency: false };
      }
    }
  }
  if (!money) {
    const found = detectCommerceMoney(n) ?? detectCommerceMoney(t);
    if (found && (found.explicitCurrency || !strictBare)) money = found;
  }

  /* SKU */
  let sku: string | undefined;
  const skuMatch = /(?:^|[\s(,;])(?:sku|referencia|ref|c[oó]digo|code|modelo|model)\s*[:#=]\s*([A-Za-z0-9][A-Za-z0-9._/-]{0,49})/i.exec(text);
  if (skuMatch && skuMatch[1]) sku = skuMatch[1].replace(/[.,;:)\]]+$/, "");

  /* Stock */
  let stock: number | undefined;
  const stockMatch = /(?:^|[\s(,;])(?:stock|existencias|inventario|unidades|disponibles?)\s*[:=]\s*(\d{1,9})\b/i.exec(text);
  if (stockMatch && stockMatch[1]) stock = Number(stockMatch[1]);
  else if (/\b(?:agotado|agotada|sin\s+stock|out\s+of\s+stock|sold\s+out)\b/i.test(text)) stock = 0;

  /* Etiquetas y variantes (listas separadas por coma, punto y coma o barra). */
  const cleanList = (rawList: string, splitSlash: boolean): string[] =>
    rawList
      .split(splitSlash ? /[,;|·/]+/ : /[,;|·]+/)
      .map((s) => s.replace(/^[#\s]+/, "").replace(/\s+/g, " ").trim())
      .filter((s) => s.length > 0);
  const tagsMatch = /(?:^|[\s;(·|])(?:etiquetas?|tags?)\s*[:=]\s*([^\n·|]+)/i.exec(text);
  const tags = tagsMatch && tagsMatch[1] ? cleanList(tagsMatch[1], false) : [];
  const variantsMatch = /(?:^|[\s;(·|])(?:variantes?|variants?|opciones)\s*[:=]\s*([^\n·|]+)/i.exec(text);
  const variants = variantsMatch && variantsMatch[1] ? cleanList(variantsMatch[1], true) : [];

  /* CTA: texto + URL opcional. */
  let cta: string | undefined;
  let ctaUrl: string | undefined;
  const ctaMatch = /(?:^|[\s;(·|])(?:cta|llamada a la acci[oó]n|bot[oó]n|call to action)\s*[:=]\s*([^\n]+)/i.exec(text);
  if (ctaMatch && ctaMatch[1]) {
    const rawCta = ctaMatch[1].trim();
    const urlMatch = /(https?:\/\/[^\s<>"']+|mailto:[^\s<>"']+|wa\.me\/[^\s<>"']+)/i.exec(rawCta);
    if (urlMatch) {
      let u = urlMatch[0].replace(/[).,;:!?]+$/g, "");
      if (/^wa\.me\//i.test(u)) u = `https://${u}`;
      ctaUrl = u;
      const rest = `${rawCta.slice(0, urlMatch.index)} ${rawCta.slice(urlMatch.index + urlMatch[0].length)}`
        .replace(/^[\s|·\-–—:]+/, "")
        .replace(/[\s|·\-–—:,]+$/, "")
        .replace(/\s+/g, " ")
        .trim();
      if (rest) cta = rest;
    } else {
      cta = rawCta;
    }
  }

  const raw: Record<string, unknown> = {};
  if (money) {
    raw.price = money.price;
    if (money.currency) raw.currency = money.currency;
  }
  if (sku) raw.sku = sku;
  if (variants.length > 0) raw.variants = variants;
  if (tags.length > 0) raw.tags = tags;
  if (stock !== undefined) raw.stock = stock;
  if (cta) raw.cta = cta;
  if (ctaUrl) raw.ctaUrl = ctaUrl;
  return cleanCommerce(raw);
}

export const ENRAMADA_MAX_HREF = 500;
export const ENRAMADA_MAX_IMAGE = 420000;
export const ENRAMADA_MAX_OWNER = 60;
export const ENRAMADA_MAX_MAPFILE = 200;
/** Etiqueta visible del mapa enlazado (migas/insignia). */
export const ENRAMADA_MAX_MAPLABEL = 80;
/** Adjuntos por nodo (estilo MindManager). */
export const ENRAMADA_MAX_ATTACHMENTS = 6;
/** Tope (caracteres) del dataURL base64 embebido de un adjunto. */
export const ENRAMADA_MAX_ATTACHMENT_DATA = 4_000_000;
/** Tope (bytes) del archivo original que se embebe como dataURL (~2,9 MB). */
export const ENRAMADA_MAX_ATTACHMENT_BYTES = 2_900_000;
export const ENRAMADA_MAX_ATTACHMENT_NAME = 120;
export const ENRAMADA_MAX_ATTACHMENT_PATH = 400;

/**
 * Adjunto de un nodo: o bien un dataURL base64 embebido pequeño (`data`), o
 * bien una ruta absoluta local (sólo Tauri, para archivos grandes) en `path`.
 */
export interface EnramadaAttachment {
  id: string;
  name: string;
  mime?: string;
  /** Tamaño en bytes del archivo original. */
  size: number;
  /** Data URL `data:<mime>;base64,…` embebido si el archivo es pequeño (≤ ~4M chars). */
  data?: string;
  /** Ruta absoluta local (sólo Tauri) si el archivo es grande. */
  path?: string;
}

export const ENRAMADA_EFFECT_MS_MIN = 500;
export const ENRAMADA_EFFECT_MS_MAX = 4000;
export const ENRAMADA_EFFECT_MS_DEFAULT = 1800;

export type EnramadaEffectId =
  | "alien-egg"
  | "pumpkin"
  | "gift"
  | "heart-bloom"
  | "crypt"
  | "confetti"
  | "portal"
  | "blast"
  | "candle"
  | "chest"
  | "potion"
  | "relic"
  | "bloom"
  | "seed"
  | "butterfly"
  | "holo"
  | "rocket"
  | "teleport"
  | "dice"
  | "typewriter"
  | "cake"
  | "assembly"
  | "hammer"
  | "gears"
  | "bulb"
  | "scales"
  | "key"
  | "flag"
  | "shield"
  | "beacon"
  | "bridge"
  | "hourglass"
  | "bloque";
export const ENRAMADA_EFFECTS: readonly EnramadaEffectId[] = [
  "alien-egg",
  "pumpkin",
  "gift",
  "heart-bloom",
  "crypt",
  "confetti",
  "portal",
  "blast",
  "candle",
  "chest",
  "potion",
  "relic",
  "bloom",
  "seed",
  "butterfly",
  "holo",
  "rocket",
  "teleport",
  "dice",
  "typewriter",
  "cake",
  "assembly",
  "hammer",
  "gears",
  "bulb",
  "scales",
  "key",
  "flag",
  "shield",
  "beacon",
  "bridge",
  "hourglass",
  "bloque",
] as const;
export function isEnramadaEffect(v: unknown): v is EnramadaEffectId {
  return typeof v === "string" && (ENRAMADA_EFFECTS as readonly string[]).includes(v);
}

/* ------------------------------------------------------------------ */
/* Acto por item (propiedad opcional del nodo)                         */
/* ------------------------------------------------------------------ */

export type EnramadaActKind = "opening" | "act" | "climax" | "closing";

export const ENRAMADA_ACT_KINDS: readonly EnramadaActKind[] = ["opening", "act", "climax", "closing"] as const;

/** Etiquetas es/en de los tipos de acto (respaldo de título y UI). */
export const ENRAMADA_ACT_KIND_LABELS: Record<EnramadaActKind, { es: string; en: string; pt: string; fr: string; de: string }> = {
  opening: { es: "Obertura", en: "Opening", pt: "Abertura", fr: "Ouverture", de: "Eröffnung" },
  act: { es: "Acto", en: "Act", pt: "Ato", fr: "Acte", de: "Akt" },
  climax: { es: "Clímax", en: "Climax", pt: "Clímax", fr: "Climax", de: "Höhepunkt" },
  closing: { es: "Cierre", en: "Closing", pt: "Encerramento", fr: "Clôture", de: "Abschluss" },
};

export const ENRAMADA_ACT_IMAGE_MAX_BYTES = 2 * 1024 * 1024;
export const ENRAMADA_ACT_TITLE_MAX = 64;
export const ENRAMADA_ACT_SUBTITLE_MAX = 160;


const ENRAMADA_ACT_IMAGE_MIN_BYTES = 64;






export interface EnramadaNodeAct {
  title: string;
  kind: EnramadaActKind;
  color?: string;
  subtitle?: string;
  /** Imagen embebida data:image/(png|jpeg|jpg|webp|gif);base64,… ≤ 2 MB decodificados */
  image?: string;
}

export function isEnramadaActKind(v: unknown): v is EnramadaActKind {
  return v === "opening" || v === "act" || v === "climax" || v === "closing";
}

/** Texto de una línea para el acto: sin controles, espacios colapsados, ≤ `max`. */
function cleanActText(raw: unknown, max: number): string | undefined {
  if (typeof raw !== "string" && typeof raw !== "number") return undefined;
  const s = String(raw)
    .replace(/[\u0000-\u001f\u007f]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max)
    .trim();
  return s || undefined;
}

const ACT_IMAGE_DATA_RE = /^data:(image\/(?:png|jpeg|jpg|webp|gif));base64,([A-Za-z0-9+/=\s]+)$/i;
const ACT_B64_RE = /^[A-Za-z0-9+/]+={0,2}$/;

/**
 * Data URL base64 válido para un recurso del acto: MIME permitido, base64
 * canónico (sin espacios) y bytes decodificados en (minBytes, maxBytes].
 * Devuelve `data:<mime>;base64,<payload>` normalizado o undefined.
 */
function cleanActDataUrl(
  raw: unknown,
  re: RegExp,
  minBytes: number,
  maxBytes: number,
): string | undefined {
  if (typeof raw !== "string") return undefined;
  const s = raw.trim();
  if (!s || s.slice(0, 5).toLowerCase() !== "data:") return undefined;
  /* Tope de longitud ANTES de cualquier regex: base64 de maxBytes + cabecera. */
  const maxChars = Math.ceil(maxBytes / 3) * 4 + 96;
  if (s.length > maxChars) return undefined;
  const m = re.exec(s);
  if (!m) return undefined;
  const mime = m[1].toLowerCase();
  const payload = m[2].replace(/\s+/g, "");
  if (!payload || payload.length % 4 === 1) return undefined;
  if (!ACT_B64_RE.test(payload)) return undefined;
  const pad = payload.endsWith("==") ? 2 : payload.endsWith("=") ? 1 : 0;
  if (pad > 0 && payload.length % 4 !== 0) return undefined;
  const bytes = Math.floor((payload.length * 3) / 4) - pad;
  if (!(bytes > minBytes) || bytes > maxBytes) return undefined;
  return `data:${mime};base64,${payload}`;
}















export function cleanEnramadaNodeAct(raw: unknown): EnramadaNodeAct | undefined {
  if (!isRec(raw)) return undefined;
  const rawKind = raw.kind;
  const validKind = isEnramadaActKind(rawKind);
  const kind: EnramadaActKind = validKind ? rawKind : "act";
  const title = cleanActText(raw.title, ENRAMADA_ACT_TITLE_MAX);
  const color = cleanEnramadaColor(raw.color);
  const subtitle = cleanActText(raw.subtitle, ENRAMADA_ACT_SUBTITLE_MAX);
  const image = cleanActDataUrl(raw.image, ACT_IMAGE_DATA_RE, ENRAMADA_ACT_IMAGE_MIN_BYTES, ENRAMADA_ACT_IMAGE_MAX_BYTES);
  if (!validKind && !title && !color && !subtitle && !image) return undefined;
  const act: EnramadaNodeAct = {
    title: title || ENRAMADA_ACT_KIND_LABELS[kind].es,
    kind,
  };
  if (color) act.color = color;
  if (subtitle) act.subtitle = subtitle;
  if (image) act.image = image;
  return act;
}

/** Acto saneado de un nodo (`node.act`), o undefined si no tiene o es basura. */
export function nodeActOf(node: unknown): EnramadaNodeAct | undefined {
  if (!isRec(node)) return undefined;
  return cleanEnramadaNodeAct(node.act);
}

/**
 * Fija (o quita, con `null`/`undefined`) el acto del nodo. Inmutable: si no
 * hay nodo o el acto saneado no cambia (comparación JSON), devuelve el mismo
 * mapa; clona `nodes` y el nodo conservando el resto de campos.
 */
export function setNodeAct(
  map: EnramadaMap,
  nodeId: string,
  act: EnramadaNodeAct | null | undefined,
): EnramadaMap {
  const node = nodeById(map, nodeId);
  if (!node) return map;
  const clean = act == null ? undefined : cleanEnramadaNodeAct(act);
  const prev = node.act ? cleanEnramadaNodeAct(node.act) : undefined;
  if (JSON.stringify(prev ?? null) === JSON.stringify(clean ?? null)) return map;
  return {
    ...map,
    nodes: map.nodes.map((n) => {
      if (n.id !== nodeId) return n;
      const copy = { ...n };
      if (clean) copy.act = clean;
      else delete copy.act;
      return copy;
    }),
  };
}

/** Sensación saneada de un nodo (`node.sensation`), o undefined si no tiene o es basura. */
export function nodeSensationOf(node: unknown): EnramadaSensationChoice | undefined {
  if (!isRec(node)) return undefined;
  return cleanNodeSensation(node.sensation);
}

/**
 * Fija (o quita, con `null`/`undefined`/valor inválido) la sensación
 * cinematográfica del nodo (`node.sensation`). Inmutable: si no hay nodo o el
 * valor saneado no cambia, devuelve el mismo mapa; clona `nodes` y el nodo
 * conservando el resto de campos. `"auto"` y `"none"` son valores válidos.
 */
export function setNodeSensation(
  map: EnramadaMap,
  nodeId: string,
  sensation: EnramadaSensationChoice | null | undefined,
): EnramadaMap {
  const node = nodeById(map, nodeId);
  if (!node) return map;
  const clean = cleanNodeSensation(sensation);
  const prev = cleanNodeSensation(node.sensation);
  if (prev === clean && (clean !== undefined || node.sensation === undefined)) return map;
  return {
    ...map,
    nodes: map.nodes.map((n) => {
      if (n.id !== nodeId) return n;
      const copy = { ...n };
      if (clean) copy.sensation = clean;
      else delete copy.sensation;
      return copy;
    }),
  };
}


/**
 * Fija (o quita, con null/vacío) el «desglose rápido» del nodo (mini-lista
 * propia independiente de los hijos). Inmutable: si no cambia, devuelve el
 * mismo mapa.
 */
export function setNodeBreakdown(
  map: EnramadaMap,
  nodeId: string,
  items: readonly EnramadaBreakdownItem[] | null | undefined,
): EnramadaMap {
  const node = nodeById(map, nodeId);
  if (!node) return map;
  const clean = items == null ? undefined : cleanEnramadaBreakdown(items);
  const prev = node.breakdown ? cleanEnramadaBreakdown(node.breakdown) : undefined;
  if (sameEnramadaBreakdown(prev, clean) && (clean !== undefined || node.breakdown === undefined)) return map;
  return {
    ...map,
    nodes: map.nodes.map((n) => {
      if (n.id !== nodeId) return n;
      const copy = { ...n };
      if (clean) copy.breakdown = clean.map((it) => ({ ...it }));
      else delete copy.breakdown;
      return copy;
    }),
  };
}

/** Contexto visual saneado de un nodo (`node.context`), o [] si no tiene. */
export function nodeContextOf(node: unknown): EnramadaContextItem[] {
  if (!isRec(node)) return [];
  return cleanEnramadaContext(node.context) ?? [];
}

/**
 * Fija (o quita, con null/vacío/inválido) las imágenes de «Contexto» del nodo
 * (`node.context`: hasta 6, data URL o https). Inmutable: si el contexto
 * saneado no cambia, devuelve el mismo mapa; clona `nodes` y el nodo
 * conservando el resto de campos.
 */
export function setNodeContext(
  map: EnramadaMap,
  nodeId: string,
  items: readonly EnramadaContextItem[] | null | undefined,
): EnramadaMap {
  const node = nodeById(map, nodeId);
  if (!node) return map;
  const clean = items == null ? undefined : cleanEnramadaContext(items);
  const prev = cleanEnramadaContext(node.context);
  if (sameEnramadaContext(prev, clean) && (clean !== undefined || node.context === undefined)) return map;
  return {
    ...map,
    nodes: map.nodes.map((n) => {
      if (n.id !== nodeId) return n;
      const copy = { ...n };
      if (clean) copy.context = clean.map((it) => ({ ...it }));
      else delete copy.context;
      return copy;
    }),
  };
}







export interface EnramadaNode {
  id: string;
  parentId: string | null;
  title: string;
  note?: string;
  /** Notas del ponente (solo modo presentador; opcional, ≤ 600). */
  presenterNote?: string;
  /** Nota rica (HTML saneado de Tropikal Text); note guarda su texto plano. */
  richNote?: string;
  /** Peso real opcional del nodo (entero 1..5; ausente = sin peso). */
  weight?: number;
  style: EnramadaNodeStyle;
  link?: EnramadaLink;
  /** Trazado de la línea del nexo hacia el padre (direct|curve|elbow|zigzag);
   *  ausente = "auto" (trazado natural del nexo). Nunca se guarda "auto" ni en la raíz. */
  route?: EnramadaRoute;
  /** Ancho (px) del nexo hacia el padre; ausente = automático. */
  width?: number;
  /** Ancho (px) de la CAJA del nodo (88..720); ausente = automático según el
   *  título/estilo (los redondos crecen cómodos con títulos largos). No confundir
   *  con `width`, que es el grosor del nexo. */
  boxWidth?: number;
  



  boxHeight?: number;
  /** Nº de nudos/jorobas del tronco (0..6); ausente = automático. */
  knots?: number;
  /** Texto semántico del nexo hacia el padre (p. ej. "causa", "incluye"); ausente = sin rótulo. ≤ 60 caracteres, una línea, texto plano. */
  linkText?: string;
  /** Acabado del texto del nexo: ausente/"none" = etiqueta normal (default D1); "auto" = lo decide el tema/familia del nexo (D2); id explícito = override. Nunca en la raíz. */
  linkTextArt?: EnramadaLinkTextArt;
  /** Posición manual del rótulo a lo largo del nexo (0..1 por longitud de arco); ausente = posición automática (mejor tramo libre). Nunca en la raíz. */
  linkTextT?: number;
  /** Tamaño explícito del texto del nexo en px (entero 8..48); ausente = tamaño automático del acabado. Nunca en la raíz. */
  linkTextSize?: number;
  /** Modo de rótulo del nexo: `"badge"` (pastilla clásica) | `"organico"` (letras siguiendo la curva con altura decreciente). Ausente = badge. Nunca en la raíz. */
  linkTextMode?: EnramadaLinkTextMode;
  /** TextArt gráfico del TÍTULO del nodo (estilo + tamaño S/M/L); ausente = texto normal. Si hay `image`, la imagen gana. */
  titleTextArt?: TitleTextArt;
  /** TextArt gráfico del Hub en el nexo (`text` ≤ 60 caracteres, una línea). Gana a `linkTextArt` clásico y a `linkText` al pintar; editar el texto sincroniza ambos. Nunca en la raíz. */
  linkTextGraphic?: EnramadaTextArt;
  /** Modo de adaptación del rótulo del nexo: `"curve"` (letra a letra por arco) | `"plate"` (placa SVG con tangente local). Por defecto `"curve"` sin gráfico y `"plate"` con gráfico. */
  linkTextLayout?: EnramadaLinkTextLayout;
  /** Rama plegada: oculta su subárbol (ausente = desplegada). */
  collapsed?: boolean;
  /** Fijado a mano: «Recolocar» lo respeta; «Recolocar todo» lo suelta. */
  pinned?: boolean;
  /** Marca ligera (icono junto al título); ausente = sin marca. */
  icon?: EnramadaIcon;
  /** Icono ilustrado de la biblioteca (`/iconos`, id `coleccion/slug`, p. ej.
   *  "fluent3d/rocket"); se dibuja en la esquina superior izquierda del ítem.
   *  Ausente = sin icono ilustrado. La marca ligera sigue siendo `icon`. */
  iconArt?: string;
  /** Acento del nodo (#rrggbb de la paleta); ausente = tema. */
  color?: string;
  /** Color por rama: usa el color del tema y corta la herencia a su subárbol
   *  (sólo tiene efecto con `colorCascade` en el mapa). */
  colorOptOut?: boolean;
  /** Palabra clave del nodo (≤ 40 caracteres, una línea); ausente = se sugiere
   *  del título (`effectiveKeyword`). Es un asistente suave: el título manda. */
  keyword?: string;
  /** Enlace http/https (se abre con confirmación, nunca solo). */
  href?: string;
  /** Proyecto con escenas: acción al pulsar el nodo en Presentar/HTML (ir a
   *  escena, volver al Hub, anterior/siguiente, abrir URL); ausente = sin acción. */
  action?: EnramadaSceneAction;
  /** «Mapa de mapas»: ruta relativa (≤ 200) a otro `.enramada`, p. ej. `"sucursal.enramada"` o `"sub/detalle.enramada"`; sin `..`, sin absolutas. */
  mapFile?: string;
  /** «Mapa de mapas»: etiqueta visible del enlace (≤ 80); se muestra en migas e insignia del nodo. */
  mapLabel?: string;
  /** Adjuntos del nodo (tope 6): dataURL base64 embebido pequeño o ruta local Tauri. */
  attachments?: EnramadaAttachment[];
  







  content?: NodeContentBlock[];
  /** Imagen embebida pequeña (data:image/…;base64,…). */
  image?: string;
  /** Ítem-imagen: nodo hijo con foto (miniatura ≈220 px) y título opcional. */
  picture?: EnramadaPicture;
  /** Tarea ligera del nodo; ausente = sin tarea. */
  task?: EnramadaTask;
  /** Rol comercial del nodo (page | category | product | doc); ausente = página. */
  role?: EnramadaNodeRole;
  /** Datos comerciales del nodo (precio, moneda, SKU, variantes, etiquetas, stock, CTA); ausente = sin datos. */
  commerce?: EnramadaCommerce;
  /** Nodo SmartArt (layout + ítems propios + acabado vivo/sobrio); ausente = nodo de texto normal. */
  smartArt?: SmartArt;
  /** Tablero analítico (receta + filas/columnas + acabado vivo/sobrio); ausente = sin tablero. */
  tablero?: Tablero;
  /** Énfasis escénico opcional (animación/glow suave); ausente = sin énfasis. */
  emphasis?: EnramadaEmphasis;
  /** Agrupación visual: id del nodo ancla de la región (los nodos con el mismo id se envuelven juntos). */
  cluster?: string;
  /** Acto opcional del item: al llegar la presentación a este nodo se muestra su tarjeta. */
  act?: EnramadaNodeAct;
  
  sensation?: EnramadaSensationChoice;
  /** Override de fuerza de la sensación (`"soft"` | `"strong"`); ausente = hereda la intensidad global. */
  sensationStrength?: "soft" | "strong";
  /** Desglose rápido opcional: mini-lista propia (2–6 ítems con texto corto e icono) que se despliega como ramitas pegadas al nodo; independiente de los hijos. */
  breakdown?: EnramadaBreakdownItem[];
  /** Contexto visual opcional: imágenes de apoyo (hasta 6, data URL ≤ 900k o https ≤ 2000) que acompañan al nodo en la Ficha y en Presentar. */
  context?: EnramadaContextItem[];
  /** Efecto especial de apertura (huevo alien, calabaza, regalo…) que revela el contenido. */
  effect?: EnramadaEffectId;
  /** Duración de la apertura del efecto en ms (500..4000; ausente = 1800). */
  effectMs?: number;
  x: number;
  y: number;
}

/* ------------------------------------------------------------------ */
/* Intro de bienvenida (opcional; viaja en .enramada y exportaciones)  */
/* ------------------------------------------------------------------ */

export const ENRAMADA_MAX_INTRO_TITLE = 120;
export const ENRAMADA_MAX_INTRO_SUBTITLE = 160;
export const ENRAMADA_MAX_INTRO_AUTHOR = 60;
export const ENRAMADA_MAX_INTRO_LOGO = 160_000;
export const ENRAMADA_INTRO_MS_MIN = 2000;
export const ENRAMADA_INTRO_MS_MAX = 8000;
export const ENRAMADA_INTRO_MS_DEFAULT = 3200;

/**
 * Intro de bienvenida opcional del mapa (nivel documento): escena viva a
 * pantalla completa (~3 s) con logo/título/subtítulo/autor que se muestra al
 * abrir el mapa publicado o exportado. `enabled` siempre presente; el resto,
 * opcional. Viaja en `.enramada` (clave `"intro"`) y en las exportaciones.
 */
export interface EnramadaIntro {
  enabled: boolean;
  /** Título grande (≤ 120); ausente = título del mapa/documento. */
  title?: string;
  /** Subtítulo breve (≤ 160). */
  subtitle?: string;
  /** Autoría (≤ 60); se muestra como «por {author}». */
  author?: string;
  /** Logo/avatar: data URL `data:image/(png|jpeg|jpg|webp);base64,…` (≤ 160 000 chars). */
  logo?: string;
  /** Duración en ms (entero 2000..8000; ausente = 3200). */
  ms?: number;
  /** Sonido ambiental sintetizado opcional (arranca silencioso; ausente = sí). */
  sound?: boolean;
}

function cleanIntroText(raw: unknown, max: number): string | undefined {
  if (typeof raw !== "string") return undefined;
  const s = raw
    .replace(/[\u0000-\u001f\u007f]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max)
    .trim();
  return s || undefined;
}

/** Logo de la intro: sólo data URL de imagen raster (png/jpeg/jpg/webp) base64, ≤ 160 000 chars. */
export function cleanEnramadaIntroLogo(raw: unknown): string | undefined {
  if (typeof raw !== "string") return undefined;
  const s = raw.trim();
  if (!s || s.length > ENRAMADA_MAX_INTRO_LOGO) return undefined;
  if (!/^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=\s]+$/i.test(s)) return undefined;
  return s;
}

/**
 * Sanea la intro cruda (tolerante): exige objeto; `enabled` sólo si es `true`;
 * textos recortados (título ≤ 120, subtítulo ≤ 160, autor ≤ 60); logo validado
 * (data URL raster base64 ≤ 160 000); `ms` entero 2000..8000; `sound` sólo si
 * es booleano; el resto de claves se descarta. Devuelve `undefined` si no es
 * objeto; si lo es, devuelve `{ enabled, ...sólo campos válidos }`.
 */
export function cleanEnramadaIntro(raw: unknown): EnramadaIntro | undefined {
  if (!isRec(raw)) return undefined;
  const out: EnramadaIntro = { enabled: raw.enabled === true };
  const title = cleanIntroText(raw.title, ENRAMADA_MAX_INTRO_TITLE);
  if (title) out.title = title;
  const subtitle = cleanIntroText(raw.subtitle, ENRAMADA_MAX_INTRO_SUBTITLE);
  if (subtitle) out.subtitle = subtitle;
  const author = cleanIntroText(raw.author, ENRAMADA_MAX_INTRO_AUTHOR);
  if (author) out.author = author;
  const logo = cleanEnramadaIntroLogo(raw.logo);
  if (logo) out.logo = logo;
  if (typeof raw.ms === "number" && Number.isFinite(raw.ms)) {
    out.ms = Math.round(clamp(raw.ms, ENRAMADA_INTRO_MS_MIN, ENRAMADA_INTRO_MS_MAX));
  }
  if (typeof raw.sound === "boolean") out.sound = raw.sound;
  return out;
}

/** ¿El mapa lleva intro de bienvenida activa? (`intro.enabled === true`). */
export function introActive(map: { intro?: EnramadaIntro } | null | undefined): boolean {
  return !!map?.intro && map.intro.enabled === true;
}

/** Compara dos intros (o basura) por su forma canónica ya saneada. */
function sameIntro(a: unknown, b: unknown): boolean {
  return JSON.stringify(cleanEnramadaIntro(a) ?? null) === JSON.stringify(cleanEnramadaIntro(b) ?? null);
}

/**
 * Fija (o quita, con `null`/`undefined`) la intro de bienvenida del mapa.
 * Inmutable: si la intro saneada no cambia, devuelve el mismo mapa (no-op).
 */
export function setEnramadaIntro(map: EnramadaMap, intro: EnramadaIntro | null | undefined): EnramadaMap {
  const clean = intro == null ? undefined : cleanEnramadaIntro(intro);
  if (sameIntro(map.intro, clean)) return map;
  const next: EnramadaMap = { ...map };
  if (clean) next.intro = clean;
  else delete next.intro;
  return next;
}

/** Fija (o quita, con `null`/`undefined`) el sobre vivo (`card`) del mapa. Inmutable. */
export function setEnramadaCard(map: EnramadaMap, card: EnramadaCard | null | undefined): EnramadaMap {
  const clean = card == null ? undefined : cleanEnramadaCard(card);
  if (sameEnramadaCard(map.card, clean)) return map;
  const next: EnramadaMap = { ...map };
  if (clean) next.card = clean;
  else delete next.card;
  return next;
}

/* ------------------------------------------------------------------ */
/* Ficha y metadatos del proyecto (nivel documento, opcionales)        */
/* ------------------------------------------------------------------ */

export const ENRAMADA_MAX_PROJECT_NAME = 160;
export const ENRAMADA_MAX_PROJECT_TAGLINE = 160;
export const ENRAMADA_MAX_PROJECT_AUTHORS = 6;
export const ENRAMADA_MAX_PROJECT_AUTHOR = 80;
export const ENRAMADA_MAX_PROJECT_DESCRIPTION = 1200;
/** Portada 16:9: data URL raster (png/jpeg/webp) base64, ≤ 700 000 caracteres. */
export const ENRAMADA_MAX_PROJECT_COVER = 700_000;
/** Logo del proyecto: mismo patrón seguro que el logo de la intro (≤ 160 000). */
export const ENRAMADA_MAX_PROJECT_LOGO = ENRAMADA_MAX_INTRO_LOGO;
export const ENRAMADA_MAX_PROJECT_VERSION = 20;
export const ENRAMADA_MAX_PROJECT_TAGS = 12;
export const ENRAMADA_MAX_PROJECT_TAG = 30;
export const ENRAMADA_MAX_PROJECT_COPYRIGHT = 160;
export const ENRAMADA_MAX_PROJECT_BRAND = 80;
export const ENRAMADA_MAX_PROJECT_STARTUP = 64;
export const ENRAMADA_MAX_PROJECT_DATE = 10;
export const ENRAMADA_PROJECT_LANGUAGES = ["es", "en", "pt", "fr", "de"] as const;
export type EnramadaProjectLanguage = (typeof ENRAMADA_PROJECT_LANGUAGES)[number];

/**
 * Ficha/metadatos del proyecto (todos opcionales; clave `"project"` del
 * `.enramada`). `name` está sincronizado con `meta.title` (el nombre formal es
 * el título visible). `startupScene` es `"last"` (por defecto, se omite) o el
 * id de una escena existente: la entrada del paquete en export/presentar/visores.
 */
export interface EnramadaProjectMeta {
  /** Nombre formal (≤ 160); espejo canónico de `meta.title`. */
  name?: string;
  /** Tagline / subtítulo breve (≤ 160). */
  tagline?: string;
  /** Autores (hasta 6, cada uno ≤ 80). */
  authors?: string[];
  /** Descripción (texto plano multilínea, ≤ 1200). */
  description?: string;
  /** Portada 16:9: data URL `data:image/(png|jpeg|webp);base64,…` ≤ 700 000 chars. */
  cover?: string;
  /** Logo cuadrado: data URL raster ≤ 160 000 chars (patrón del logo de intro). */
  logo?: string;
  /** Idioma del proyecto (`es` | `en` | `pt` | `fr` | `de`). */
  language?: EnramadaProjectLanguage;
  /** Versión corta (≤ 20; p. ej. "1.0"). */
  version?: string;
  /** Etiquetas (hasta 12, cada una ≤ 30). */
  tags?: string[];
  /** Fecha ISO `YYYY-MM-DD`. */
  date?: string;
  /** Copyright / licencia (≤ 160). */
  copyright?: string;
  /** Texto de marca junto al logo en Presentar (≤ 80; opcional). */
  brandText?: string;
  /** Escena de arranque: `"last"` (defecto) o id válido de escena. */
  startupScene?: string;
}

function cleanProjectLine(raw: unknown, max: number): string | undefined {
  if (typeof raw !== "string") return undefined;
  const s = raw
    .replace(/[\u0000-\u001f\u007f]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max)
    .trim();
  return s || undefined;
}

function cleanProjectDescription(raw: unknown): string | undefined {
  if (typeof raw !== "string") return undefined;
  const s = raw
    .replace(/\r\n?/g, "\n")
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, " ")
    .replace(/\t/g, " ")
    .replace(/[ \u00a0]+$/gm, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
    .slice(0, ENRAMADA_MAX_PROJECT_DESCRIPTION)
    .trim();
  return s || undefined;
}

/** Portada del proyecto: sólo data URL raster (png/jpeg/jpg/webp) base64 ≤ 700 000 chars. */
export function cleanEnramadaProjectCover(raw: unknown): string | undefined {
  if (typeof raw !== "string") return undefined;
  const s = raw.trim();
  if (!s || s.length > ENRAMADA_MAX_PROJECT_COVER) return undefined;
  if (!/^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=\s]+$/i.test(s)) return undefined;
  /* Canonicaliza: sin espacios en el base64, MIME en minúsculas y jpg → jpeg. */
  const semi = s.indexOf(";");
  const comma = s.indexOf(",");
  const mime = s.slice(5, semi).toLowerCase().replace(/^image\/jpg$/, "image/jpeg");
  const b64 = s.slice(comma + 1).replace(/\s+/g, "");
  if (!b64) return undefined;
  return `data:${mime};base64,${b64}`;
}

/** Autores: array o texto separado por comas/punto y coma (máx. 6, ≤ 80, únicos). */
export function cleanEnramadaProjectAuthors(raw: unknown): string[] | undefined {
  let list: unknown[];
  if (Array.isArray(raw)) list = raw;
  else if (typeof raw === "string") list = raw.split(/[,;\n]+/);
  else return undefined;
  const out: string[] = [];
  for (const item of list) {
    const a = cleanProjectLine(item, ENRAMADA_MAX_PROJECT_AUTHOR);
    if (!a) continue;
    if (out.some((x) => x.toLowerCase() === a.toLowerCase())) continue;
    out.push(a);
    if (out.length >= ENRAMADA_MAX_PROJECT_AUTHORS) break;
  }
  return out.length > 0 ? out : undefined;
}

/** Etiquetas: array o texto separado por comas (máx. 12, ≤ 30, únicas, sin `#`). */
export function cleanEnramadaProjectTags(raw: unknown): string[] | undefined {
  let list: unknown[];
  if (Array.isArray(raw)) list = raw;
  else if (typeof raw === "string") list = raw.split(/[,\n;]+/);
  else return undefined;
  const out: string[] = [];
  for (const item of list) {
    if (typeof item !== "string" && typeof item !== "number") continue;
    const t = String(item)
      .replace(/[\u0000-\u001f\u007f]+/g, " ")
      .replace(/\s+/g, " ")
      .trim()
      .replace(/^#+/, "")
      .trim()
      .slice(0, ENRAMADA_MAX_PROJECT_TAG)
      .trim();
    if (!t) continue;
    const low = t.toLowerCase();
    if (out.some((x) => x.toLowerCase() === low)) continue;
    out.push(t);
    if (out.length >= ENRAMADA_MAX_PROJECT_TAGS) break;
  }
  return out.length > 0 ? out : undefined;
}

/** Idioma del proyecto: `es` | `en` | `pt` | `fr` | `de` (tolera `es-ES`, `pt-BR`, `fr-FR`, mayúsculas, etc.). */
export function cleanEnramadaProjectLanguage(raw: unknown): EnramadaProjectLanguage | undefined {
  if (typeof raw !== "string") return undefined;
  const s = raw.trim().toLowerCase();
  if (s === "es" || s === "en" || s === "pt" || s === "fr" || s === "de") return s;
  const base = s.split(/[-_]/)[0];
  return base === "es" || base === "en" || base === "pt" || base === "fr" || base === "de" ? base : undefined;
}

/** Escena de arranque: `"last"`/ausente = última activa (se omite); si no, id válido. */
export function cleanEnramadaProjectStartup(
  raw: unknown,
  sceneIds?: ReadonlySet<string> | readonly string[] | null,
): string | undefined {
  if (typeof raw !== "string") return undefined;
  const s = raw.replace(/[\u0000-\u001f\u007f\s]+/g, "").slice(0, ENRAMADA_MAX_PROJECT_STARTUP);
  if (!s || s === "last") return undefined;
  if (sceneIds) {
    const has = Array.isArray(sceneIds)
      ? (sceneIds as readonly string[]).includes(s)
      : (sceneIds as ReadonlySet<string>).has(s);
    if (!has) return undefined;
  } else if (!/^[A-Za-z0-9_.:-]+$/.test(s)) {
    return undefined;
  }
  return s;
}

export interface CleanProjectMetaOpts {
  /** Título de reserva para `name` (doc.meta.title). */
  title?: string | null;
  /** Ids de escena válidos para `startupScene` (si falta, no se valida contra escenas). */
  sceneIds?: ReadonlySet<string> | readonly string[] | null;
}

/**
 * Sanea la ficha del proyecto (tolerante): descarta tipos/claves inválidas,
 * recorta longitudes, valida data URLs raster (sin SVG/HTML), etiquetas/autores
 * únicos y la escena de arranque contra `sceneIds`. Devuelve `undefined` si no
 * queda ningún campo válido (el documento clásico no gana claves).
 */
export function cleanEnramadaProjectMeta(
  raw: unknown,
  opts: CleanProjectMetaOpts = {},
): EnramadaProjectMeta | undefined {
  if (!isRec(raw)) return undefined;
  /* Sanea cada campo del raw; `opts.title` sólo rellena `name` si la ficha ya
     trae algún otro campo válido (un `project: {}` o basura se descarta entero
     y los documentos antiguos no ganan claves). */
  const rawName = cleanProjectLine(raw.name, ENRAMADA_MAX_PROJECT_NAME);
  const tagline = cleanProjectLine(raw.tagline, ENRAMADA_MAX_PROJECT_TAGLINE);
  const authors = cleanEnramadaProjectAuthors(raw.authors);
  const description = cleanProjectDescription(raw.description);
  const cover = cleanEnramadaProjectCover(raw.cover);
  const logo = cleanEnramadaIntroLogo(raw.logo);
  const language = cleanEnramadaProjectLanguage(raw.language);
  const version = cleanProjectLine(raw.version, ENRAMADA_MAX_PROJECT_VERSION);
  const tags = cleanEnramadaProjectTags(raw.tags);
  const date = cleanEnramadaDue(raw.date);
  const copyright = cleanProjectLine(raw.copyright, ENRAMADA_MAX_PROJECT_COPYRIGHT);
  const brandText = cleanProjectLine(raw.brandText, ENRAMADA_MAX_PROJECT_BRAND);
  const startupScene = cleanEnramadaProjectStartup(raw.startupScene, opts.sceneIds);
  const hasOther = !!(
    tagline || authors || description || cover || logo || language || version || tags || date || copyright || brandText || startupScene
  );
  const name = rawName ?? (hasOther ? cleanProjectLine(opts.title, ENRAMADA_MAX_PROJECT_NAME) : undefined);
  if (!name && !hasOther) return undefined;
  const out: EnramadaProjectMeta = {};
  if (name) out.name = name;
  if (tagline) out.tagline = tagline;
  if (authors) out.authors = authors;
  if (description) out.description = description;
  if (cover) out.cover = cover;
  if (logo) out.logo = logo;
  if (language) out.language = language;
  if (version) out.version = version;
  if (tags) out.tags = tags;
  if (date) out.date = date;
  if (copyright) out.copyright = copyright;
  if (brandText) out.brandText = brandText;
  if (startupScene) out.startupScene = startupScene;
  return out;
}








/* ------------------------------------------------------------------ */
/* Relaciones cruzadas («Temas relacionados»)                          */
/* ------------------------------------------------------------------ */

/** Tope de relaciones cruzadas por mapa. */
export const ENRAMADA_MAX_RELATIONSHIPS = 120;
export const ENRAMADA_MAX_RELATIONSHIP_ID = 80;

export type EnramadaRelationshipStyle = "arc" | "dash" | "ribbon" | "energy" | "vine" | "dotted";

/** Procedencia de una relación cruzada: `"ai"` = puente aceptado desde el
 *  análisis IA (se distingue de las relaciones creadas a mano). */
export type EnramadaRelationshipOrigin = "ai";

export const ENRAMADA_RELATIONSHIP_STYLES: readonly EnramadaRelationshipStyle[] = [
  "arc",
  "dash",
  "ribbon",
  "energy",
  "vine",
  "dotted",
] as const;

export const ENRAMADA_RELATIONSHIP_STYLE_LABELS: Record<EnramadaRelationshipStyle, { es: string; en: string; pt: string; fr: string; de: string }> = {
  arc: { es: "Arco", en: "Arc", pt: "Arco", fr: "Arc", de: "Bogen" },
  dash: { es: "Discontinuo", en: "Dashed", pt: "Tracejado", fr: "Tirets", de: "Gestrichelt" },
  ribbon: { es: "Cinta", en: "Ribbon", pt: "Fita", fr: "Ruban", de: "Band" },
  energy: { es: "Energía", en: "Energy", pt: "Energia", fr: "Énergie", de: "Energie" },
  vine: { es: "Enredadera", en: "Vine", pt: "Trepadeira", fr: "Liane grimpante", de: "Ranke" },
  dotted: { es: "Punteado", en: "Dotted", pt: "Pontilhado", fr: "Pointillé", de: "Gepunktet" },
};

/** Relación cruzada entre dos nodos del mapa (`from` → `to`); etiqueta ≤ 60
 *  (mismo cleaner que `linkText`) y acabado text-art opcional.
 *
 *  Campos opcionales canónicos (la basura se descarta; ver `cleanRelationships`):
 *  - `type`: tipo semántico (`ENRAMADA_RELATIONSHIP_TYPES`).
 *  - `arrow`: `"both"` (ambas puntas) | `"none"` (sin flecha); `"end"` es el
 *    defecto y NO se guarda (ausente = flecha final).
 *  - `width`: multiplicador de grosor 0.5..3 (2 decimales); ausente/1 = normal
 *    (el 1 no se guarda).
 *  - `bend`: combadura manual en px de mundo -900..900 (1 decimal); ausente =
 *    curva automática por seed; `0` es válido (control sobre la cuerda).
 *  - `bendPos`: posición del punto de control a lo largo de la cuerda
 *    0.05..0.95 (2 decimales); sólo se guarda si hay `bend`.
 *  - `labelT`: posición de la etiqueta sobre la curva 0.02..0.98 (3 decimales);
 *    ausente = colocación automática en el tramo libre.
 *  - `labelRepeat`: etiqueta repetida N veces a lo largo de la curva (entero
 *    1..6); ausente/1 = una sola (el 1 no se guarda). */
export interface EnramadaRelationship {
  id: string;
  from: string;
  to: string;
  label?: string;
  style?: EnramadaRelationshipStyle;
  textArt?: EnramadaLinkTextArt;
  /** TextArt gráfico del Hub en la etiqueta de la relación (sincronizado con `label`, ≤ 60 caracteres). Gana a `label`/`textArt` al pintar. */
  linkTextGraphic?: EnramadaTextArt;
  /** Modo de adaptación del rótulo: `"curve"` | `"plate"` (default `"plate"` con gráfico). */
  linkTextLayout?: EnramadaLinkTextLayout;
  /** Tamaño explícito de la etiqueta en px (entero 8..48); ausente = tamaño automático. */
  linkTextSize?: number;
  /** Fuerza opcional de la relación (0.1..1, 2 decimales); ausente = 1. */
  strength?: number;
  /** Procedencia opcional: `"ai"` = puente aceptado desde el análisis IA. */
  origin?: EnramadaRelationshipOrigin;
  /** Tipo semántico opcional (catálogo `ENRAMADA_RELATIONSHIP_TYPES`). */
  type?: EnramadaRelationshipType;
  /** Flecha configurable: sólo `"both"` | `"none"` (`"end"` = ausente). */
  arrow?: EnramadaRelationshipArrow;
  /** Grosor relativo 0.5..3 (2 decimales); ausente/1 = normal. */
  width?: number;
  /** Combadura manual en px de mundo (-900..900, 1 decimal); ausente = automática. */
  bend?: number;
  /** Posición del punto de control (0.05..0.95); sólo con `bend`. */
  bendPos?: number;
  /** Posición de la etiqueta en la curva (0.02..0.98, 3 decimales); ausente = automática. */
  labelT?: number;
  /** Repetición de la etiqueta (entero 1..6); ausente/1 = una sola. */
  labelRepeat?: number;
}

/** Opciones de alta/actualización de una relación (tolerantes a basura). */
export interface EnramadaRelationshipOptions {
  label?: string | null;
  style?: EnramadaRelationshipStyle | string | null;
  textArt?: EnramadaLinkTextArt | string | null;
  /** TextArt gráfico del Hub; `null` lo quita conservando `label`. */
  linkTextGraphic?: EnramadaTextArt | null;
  /** Modo `"curve"` | `"plate"`; `null` vuelve al defecto del modo con/sin gráfico. */
  linkTextLayout?: EnramadaLinkTextLayout | string | null;
  /** Fuerza opcional (0.1..1, 2 decimales); `null` la quita. */
  strength?: number | null;
  /** Procedencia: sólo se acepta `"ai"`; `null` (u otro valor) la quita. */
  origin?: EnramadaRelationshipOrigin | string | null;
  /** Tipo semántico; `null` lo quita (un tipo inválido se ignora). */
  type?: EnramadaRelationshipType | string | null;
  /** Flecha (`"end"` equivale a ausente); `null` la quita (vuelve a "end"). */
  arrow?: EnramadaRelationshipArrow | string | null;
  /** Grosor 0.5..3; `null` o 1 lo normalizan (ausente). */
  width?: number | null;
  /** Combadura -900..900; `null` la quita junto con `bendPos`. */
  bend?: number | null;
  /** Posición del control 0.05..0.95 (sólo si hay `bend`); `null` la quita. */
  bendPos?: number | null;
  /** Posición de la etiqueta 0.02..0.98; `null` la quita (vuelve a automática). */
  labelT?: number | null;
  /** Repetición 1..6; `null` o 1 la normalizan (una sola). */
  labelRepeat?: number | null;
  /** Tamaño de la etiqueta en px (8..48); `null` vuelve a automático. */
  linkTextSize?: number | null;
}

export type EnramadaRelationshipPatch = EnramadaRelationshipOptions;

export function isEnramadaRelationshipStyle(v: unknown): v is EnramadaRelationshipStyle {
  return typeof v === "string" && (ENRAMADA_RELATIONSHIP_STYLES as readonly string[]).includes(v);
}

function cleanRelationshipStyle(raw: unknown): EnramadaRelationshipStyle {
  if (typeof raw !== "string") return "arc";
  const s = raw.trim().toLowerCase();
  return isEnramadaRelationshipStyle(s) ? s : "arc";
}

/** Procedencia de relación: sólo `"ai"` (tolerante a mayúsculas/espacios); resto → undefined. */
function cleanRelationshipOrigin(raw: unknown): EnramadaRelationshipOrigin | undefined {
  if (typeof raw !== "string") return undefined;
  return raw.trim().toLowerCase() === "ai" ? "ai" : undefined;
}

/** Ancho canónico para guardar: `undefined` si es 1 (normal) o inválido. */
function cleanRelationshipWidthValue(raw: unknown): number | undefined {
  const w = cleanEnramadaRelationshipWidth(raw);
  return w === undefined || w === 1 ? undefined : w;
}

/** Flecha canónica para guardar: `undefined` si es `"end"` (defecto) o inválida. */
function cleanRelationshipArrowValue(raw: unknown): EnramadaRelationshipArrow | undefined {
  const a = cleanEnramadaRelationshipArrow(raw);
  return a === undefined || a === "end" ? undefined : a;
}

/** Repetición canónica para guardar: `undefined` si es 1 (una sola) o inválida. */
function cleanRelationshipLabelRepeatValue(raw: unknown): number | undefined {
  const n = cleanEnramadaRelationshipLabelRepeat(raw);
  return n === undefined || n === 1 ? undefined : n;
}

/** Campos opcionales semánticos/visuales ya saneados y canonicalizados. */
interface RelationshipExtraFields {
  type?: EnramadaRelationshipType;
  arrow?: EnramadaRelationshipArrow;
  width?: number;
  bend?: number;
  bendPos?: number;
  labelT?: number;
  labelRepeat?: number;
  linkTextGraphic?: EnramadaTextArt;
  linkTextLayout?: EnramadaLinkTextLayout;
  linkTextSize?: number;
}

/**
 * Sanea los campos extra de una relación: tipo en catálogo, flecha canónica
 * (`"end"` fuera), ancho canónico (1 fuera), `bend` saneado, `bendPos` SÓLO si
 * hay `bend`, `labelT` y `labelRepeat` canónico (1 fuera). Basura → ausente.
 */
function cleanRelationshipExtras(raw: Record<string, unknown>): RelationshipExtraFields {
  const bend = cleanEnramadaRelationshipBend(raw.bend);
  const linkTextGraphic = cleanLinkTextGraphic(raw.linkTextGraphic);
  const linkTextLayout =
    cleanEnramadaLinkTextLayout(raw.linkTextLayout) ?? (linkTextGraphic ? "plate" : undefined);
  return {
    type: cleanEnramadaRelationshipType(raw.type),
    arrow: cleanRelationshipArrowValue(raw.arrow),
    width: cleanRelationshipWidthValue(raw.width),
    bend,
    bendPos: bend !== undefined ? cleanEnramadaRelationshipBendPos(raw.bendPos) : undefined,
    labelT: cleanEnramadaRelationshipLabelT(raw.labelT),
    labelRepeat: cleanRelationshipLabelRepeatValue(raw.labelRepeat),
    ...(linkTextGraphic ? { linkTextGraphic } : {}),
    ...(linkTextLayout ? { linkTextLayout } : {}),
    linkTextSize: cleanEnramadaLinkTextSize(raw.linkTextSize),
  };
}

/** Construye una relación canónica en orden fijo de campos (sin undefined). */
function buildRelationship(
  id: string,
  from: string,
  to: string,
  label: string | undefined,
  style: EnramadaRelationshipStyle,
  textArt: EnramadaLinkTextArt | undefined,
  strength: number | undefined,
  origin: EnramadaRelationshipOrigin | undefined,
  extras: RelationshipExtraFields,
): EnramadaRelationship {
  return {
    id,
    from,
    to,
    ...(label ? { label } : {}),
    style,
    ...(textArt ? { textArt } : {}),
    ...(strength !== undefined ? { strength } : {}),
    ...(origin ? { origin } : {}),
    ...(extras.type ? { type: extras.type } : {}),
    ...(extras.arrow ? { arrow: extras.arrow } : {}),
    ...(extras.width !== undefined ? { width: extras.width } : {}),
    ...(extras.bend !== undefined ? { bend: extras.bend } : {}),
    ...(extras.bendPos !== undefined ? { bendPos: extras.bendPos } : {}),
    ...(extras.labelT !== undefined ? { labelT: extras.labelT } : {}),
    ...(extras.labelRepeat !== undefined ? { labelRepeat: extras.labelRepeat } : {}),
    ...(extras.linkTextGraphic
      ? { linkTextGraphic: { ...extras.linkTextGraphic, colors: { ...extras.linkTextGraphic.colors } } }
      : {}),
    ...(extras.linkTextLayout ? { linkTextLayout: extras.linkTextLayout } : {}),
    ...(extras.linkTextSize !== undefined ? { linkTextSize: extras.linkTextSize } : {}),
  };
}

/** Id único y estable dentro de `used`: `rel-1`, `rel-2`… (si falta) o
 *  `base-2`… (si el id explícito está repetido). Nunca vacío. */
function uniqueRelationshipId(base: string, used: Set<string>): string {
  const trimmed = typeof base === "string" ? base.trim().slice(0, ENRAMADA_MAX_RELATIONSHIP_ID) : "";
  let id: string;
  if (!trimmed) {
    let n = 1;
    while (used.has(`rel-${n}`)) n++;
    id = `rel-${n}`;
  } else if (!used.has(trimmed)) {
    id = trimmed;
  } else {
    const stem = trimmed.slice(0, Math.max(1, ENRAMADA_MAX_RELATIONSHIP_ID - 4));
    let k = 2;
    while (used.has(`${stem}-${k}`)) k++;
    id = `${stem}-${k}`.slice(0, ENRAMADA_MAX_RELATIONSHIP_ID);
  }
  used.add(id);
  return id;
}

/**
 * Limpia una lista cruda de relaciones: tope 120, `from`/`to` existentes y
 * distintos (huérfanas fuera), ids únicos (genera estable si faltan), etiqueta
 * ≤ 60 con el cleaner de `linkText`, estilo en lista blanca (default "arc"),
 * text-art saneado y campos extra canonicalizados: `type` en catálogo, `arrow`
 * (`"end"` no se guarda), `width` 0.5..3 (1 no se guarda), `bend` ±900 y
 * `bendPos` 0.05..0.95 (sólo si hay `bend`), `labelT` 0.02..0.98 y
 * `labelRepeat` 1..6 (1 no se guarda). Cualquier basura se descarta. Array
 * vacío si no hay.
 */
export function cleanRelationships(raw: unknown, nodeIds: Iterable<string>): EnramadaRelationship[] {
  if (!Array.isArray(raw)) return [];
  const ids = nodeIds instanceof Set ? (nodeIds as ReadonlySet<string>) : new Set<string>(nodeIds);
  const used = new Set<string>();
  const out: EnramadaRelationship[] = [];
  for (const item of raw) {
    if (out.length >= ENRAMADA_MAX_RELATIONSHIPS) break;
    if (!isRec(item)) continue;
    const from = typeof item.from === "string" ? item.from.trim() : "";
    const to = typeof item.to === "string" ? item.to.trim() : "";
    if (!from || !to || from === to || !ids.has(from) || !ids.has(to)) continue;
    const rawId = typeof item.id === "string" ? item.id.trim() : "";
    const id = uniqueRelationshipId(rawId, used);
    const labelClean = cleanEnramadaLinkText(item.label);
    const textArt = cleanEnramadaLinkTextArt(item.textArt);
    const strength = cleanEnramadaStrengthValue(item.strength);
    const origin = cleanRelationshipOrigin(item.origin);
    const extras = cleanRelationshipExtras(item);
    const label = extras.linkTextGraphic?.text ?? labelClean;
    out.push(
      buildRelationship(
        id,
        from,
        to,
        label,
        cleanRelationshipStyle(item.style),
        extras.linkTextGraphic ? undefined : textArt,
        strength,
        origin,
        extras,
      ),
    );
  }
  return out;
}

/** Compara dos listas de relaciones por contenido normalizado (sin importar
 *  si son la misma referencia; `undefined` y `[]` son equivalentes). */
export function sameRelationships(a: unknown, b: unknown): boolean {
  const aa = Array.isArray(a) ? a : [];
  const bb = Array.isArray(b) ? b : [];
  if (aa.length !== bb.length) return false;
  for (let i = 0; i < aa.length; i++) {
    const x = aa[i];
    const y = bb[i];
    if (!isRec(x) || !isRec(y)) {
      if (x !== y) return false;
      continue;
    }
    if (x.id !== y.id || x.from !== y.from || x.to !== y.to) return false;
    const gx = cleanLinkTextGraphic(x.linkTextGraphic);
    const gy = cleanLinkTextGraphic(y.linkTextGraphic);
    if (((gx?.text ?? cleanEnramadaLinkText(x.label)) ?? "") !== ((gy?.text ?? cleanEnramadaLinkText(y.label)) ?? "")) return false;
    if (cleanRelationshipStyle(x.style) !== cleanRelationshipStyle(y.style)) return false;
    if (((gx ? undefined : cleanEnramadaLinkTextArt(x.textArt)) ?? "") !== ((gy ? undefined : cleanEnramadaLinkTextArt(y.textArt)) ?? "")) return false;
    if (cleanEnramadaStrengthValue(x.strength) !== cleanEnramadaStrengthValue(y.strength)) return false;
    if (cleanRelationshipOrigin(x.origin) !== cleanRelationshipOrigin(y.origin)) return false;
    if (cleanEnramadaRelationshipType(x.type) !== cleanEnramadaRelationshipType(y.type)) return false;
    if (cleanRelationshipArrowValue(x.arrow) !== cleanRelationshipArrowValue(y.arrow)) return false;
    if (cleanRelationshipWidthValue(x.width) !== cleanRelationshipWidthValue(y.width)) return false;
    const bendX = cleanEnramadaRelationshipBend(x.bend);
    const bendY = cleanEnramadaRelationshipBend(y.bend);
    if (bendX !== bendY) return false;
    const bendPosX = bendX !== undefined ? cleanEnramadaRelationshipBendPos(x.bendPos) : undefined;
    const bendPosY = bendY !== undefined ? cleanEnramadaRelationshipBendPos(y.bendPos) : undefined;
    if (bendPosX !== bendPosY) return false;
    if (cleanEnramadaRelationshipLabelT(x.labelT) !== cleanEnramadaRelationshipLabelT(y.labelT)) return false;
    if (cleanRelationshipLabelRepeatValue(x.labelRepeat) !== cleanRelationshipLabelRepeatValue(y.labelRepeat)) return false;
    if (!sameLinkTextGraphic(x.linkTextGraphic, y.linkTextGraphic)) return false;
    const lx = cleanEnramadaLinkTextLayout(x.linkTextLayout) ?? (gx ? "plate" : undefined);
    const ly = cleanEnramadaLinkTextLayout(y.linkTextLayout) ?? (gy ? "plate" : undefined);
    if (lx !== ly) return false;
    if (cleanEnramadaLinkTextSize(x.linkTextSize) !== cleanEnramadaLinkTextSize(y.linkTextSize)) return false;
  }
  return true;
}

/** Ids de nodo válidos de una lista cruda (tolera nodos nulos/basura). */
function relationshipNodeIdsOf(nodes: unknown): Set<string> {
  const ids = new Set<string>();
  if (Array.isArray(nodes)) {
    for (const n of nodes) {
      if (isRec(n) && typeof n.id === "string" && n.id) ids.add(n.id);
    }
  }
  return ids;
}

/** Campos serializables de una relación en orden fijo (sin undefined). */
function serializeRelationshipFields(rel: EnramadaRelationship): Record<string, unknown> {
  const out: Record<string, unknown> = {
    id: rel.id,
    from: rel.from,
    to: rel.to,
  };
  const label = cleanEnramadaLinkText(rel.label);
  if (label) out.label = label;
  out.style = cleanRelationshipStyle(rel.style);
  const textArt = cleanEnramadaLinkTextArt(rel.textArt);
  if (textArt) out.textArt = textArt;
  const strength = cleanEnramadaStrengthValue(rel.strength);
  if (strength !== undefined) out.strength = strength;
  const origin = cleanRelationshipOrigin(rel.origin);
  if (origin) out.origin = origin;
  const type = cleanEnramadaRelationshipType(rel.type);
  if (type) out.type = type;
  const arrow = cleanRelationshipArrowValue(rel.arrow);
  if (arrow) out.arrow = arrow;
  const width = cleanRelationshipWidthValue(rel.width);
  if (width !== undefined) out.width = width;
  const bend = cleanEnramadaRelationshipBend(rel.bend);
  if (bend !== undefined) {
    out.bend = bend;
    const bendPos = cleanEnramadaRelationshipBendPos(rel.bendPos);
    if (bendPos !== undefined) out.bendPos = bendPos;
  }
  const labelT = cleanEnramadaRelationshipLabelT(rel.labelT);
  if (labelT !== undefined) out.labelT = labelT;
  const labelRepeat = cleanRelationshipLabelRepeatValue(rel.labelRepeat);
  if (labelRepeat !== undefined) out.labelRepeat = labelRepeat;
  const linkTextGraphic = cleanLinkTextGraphic(rel.linkTextGraphic);
  if (linkTextGraphic) {
    out.label = linkTextGraphic.text;
    delete out.textArt;
    out.linkTextGraphic = serializeEnramadaTextArt(linkTextGraphic);
  }
  const linkTextLayout =
    cleanEnramadaLinkTextLayout(rel.linkTextLayout) ?? (linkTextGraphic ? "plate" : undefined);
  if (linkTextLayout) out.linkTextLayout = linkTextLayout;
  const linkTextSize = cleanEnramadaLinkTextSize(rel.linkTextSize);
  if (linkTextSize !== undefined) out.linkTextSize = linkTextSize;
  return out;
}

/** Relaciones del mapa (array vacío si no hay; nunca null). */
export function relationshipsOf(map: EnramadaMap | null | undefined): EnramadaRelationship[] {
  return map && Array.isArray(map.relationships) ? map.relationships : [];
}

/**
 * Añade una relación cruzada `from` → `to` (ambos deben existir y ser
 * distintos). Devuelve `null` si es inválida, si ya existe la misma pareja sin
 * etiqueta (o con la misma etiqueta) o si se alcanzó el tope de 120. Acepta
 * los campos extra (type/arrow/width/bend/bendPos/labelT/labelRepeat) con la
 * canonicalización de `cleanRelationships`. Inmutable.
 */
export function addRelationship(
  map: EnramadaMap,
  from: string,
  to: string,
  opts: EnramadaRelationshipOptions = {},
): EnramadaMap | null {
  const a = typeof from === "string" ? from.trim() : "";
  const b = typeof to === "string" ? to.trim() : "";
  if (!a || !b || a === b) return null;
  if (!nodeById(map, a) || !nodeById(map, b)) return null;
  const existing = cleanRelationships(map.relationships, relationshipNodeIdsOf(map.nodes));
  if (existing.length >= ENRAMADA_MAX_RELATIONSHIPS) return null;
  const o: Record<string, unknown> = isRec(opts) ? opts : {};
  const extras = cleanRelationshipExtras(o);
  const label = extras.linkTextGraphic?.text ?? (typeof o.label === "string" ? cleanEnramadaLinkText(o.label) : undefined);
  const style = cleanRelationshipStyle(o.style);
  const textArt = extras.linkTextGraphic ? undefined : cleanEnramadaLinkTextArt(o.textArt);
  const strength = o.strength !== null && o.strength !== undefined
    ? cleanEnramadaStrengthValue(o.strength)
    : undefined;
  const origin = cleanRelationshipOrigin(o.origin);
  for (const r of existing) {
    if (r.from !== a || r.to !== b) continue;
    /* Duplicado: misma pareja sin etiqueta en alguno de los dos lados, o misma etiqueta. */
    if (!label || !r.label || r.label === label) return null;
  }
  const used = new Set<string>(existing.map((r) => r.id));
  const id = uniqueRelationshipId("", used);
  const rel = buildRelationship(id, a, b, label, style, textArt, strength, origin, extras);
  return { ...map, relationships: [...existing, rel] };
}

/**
 * Actualiza etiqueta/estilo/text-art/fuerza/origen/tipo/flecha/grosor/curva/
 * etiqueta de una relación existente (por id). `null` en cualquier campo lo
 * limpia (etiqueta, textArt, strength, origin, type, arrow, width, bend — que
 * también quita `bendPos` —, bendPos, labelT, labelRepeat); `style: null`
 * vuelve a "arc". `arrow: "end"`, `width: 1` y `labelRepeat: 1` equivalen a
 * ausente y se omiten. `bendPos` sólo se guarda si hay `bend`. Valores
 * inválidos se ignoran y devuelve el mismo mapa si nada cambia. Inmutable.
 */
export function updateRelationship(map: EnramadaMap, id: string, patch: EnramadaRelationshipPatch): EnramadaMap {
  if (typeof id !== "string" || !id || !isRec(patch)) return map;
  const list = Array.isArray(map.relationships) ? map.relationships : [];
  const idx = list.findIndex((r) => isRec(r) && r.id === id);
  if (idx < 0) return map;
  const cur = list[idx];
  let next: EnramadaRelationship = { ...cur };
  let changed = false;
  const has = (key: string): boolean => Object.prototype.hasOwnProperty.call(patch, key);
  if (has("label")) {
    if (patch.label === null) {
      if (next.label !== undefined) {
        delete next.label;
        changed = true;
      }
    } else if (typeof patch.label === "string") {
      const clean = cleanEnramadaLinkText(patch.label);
      if (clean) {
        if (next.label !== clean) {
          next.label = clean;
          changed = true;
        }
      } else if (next.label !== undefined) {
        delete next.label;
        changed = true;
      }
    }
  }
  if (has("style")) {
    const st = patch.style === null ? "arc" : typeof patch.style === "string" && isEnramadaRelationshipStyle(patch.style.trim().toLowerCase()) ? (patch.style.trim().toLowerCase() as EnramadaRelationshipStyle) : undefined;
    if (st && cleanRelationshipStyle(next.style) !== st) {
      next.style = st;
      changed = true;
    }
  }
  if (has("textArt")) {
    if (patch.textArt === null) {
      if (next.textArt !== undefined) {
        delete next.textArt;
        changed = true;
      }
    } else {
      const art = cleanEnramadaLinkTextArt(patch.textArt);
      if (art) {
        if (next.textArt !== art) {
          next.textArt = art;
          changed = true;
        }
      }
    }
  }
  if (has("strength")) {
    if (patch.strength === null) {
      if (next.strength !== undefined) {
        delete next.strength;
        changed = true;
      }
    } else {
      const st = cleanEnramadaStrengthValue(patch.strength);
      if (st !== undefined && next.strength !== st) {
        next.strength = st;
        changed = true;
      }
    }
  }
  if (has("origin")) {
    const org = patch.origin === null ? undefined : cleanRelationshipOrigin(patch.origin);
    if (org === undefined) {
      if (next.origin !== undefined) {
        delete next.origin;
        changed = true;
      }
    } else if (cleanRelationshipOrigin(next.origin) !== org) {
      next.origin = org;
      changed = true;
    }
  }
  /* Campos extra: tipo semántico, flecha, grosor, curva manual y etiqueta. */
  const ex = cleanRelationshipExtras(cur as unknown as Record<string, unknown>);
  if (has("textArt") && !has("linkTextGraphic") && ex.linkTextGraphic) {
    if (patch.textArt === null || cleanEnramadaLinkTextArt(patch.textArt) !== undefined) {
      delete ex.linkTextGraphic;
      changed = true;
    }
  }
  if (has("type")) {
    if (patch.type === null) {
      if (ex.type !== undefined) {
        delete ex.type;
        changed = true;
      }
    } else {
      const t = cleanEnramadaRelationshipType(patch.type);
      if (t !== undefined && ex.type !== t) {
        ex.type = t;
        changed = true;
      }
    }
  }
  if (has("arrow")) {
    if (patch.arrow === null) {
      if (ex.arrow !== undefined) {
        delete ex.arrow;
        changed = true;
      }
    } else {
      const a = cleanEnramadaRelationshipArrow(patch.arrow);
      if (a !== undefined) {
        const nextArrow = a === "end" ? undefined : a;
        if (nextArrow === undefined) {
          if (ex.arrow !== undefined) {
            delete ex.arrow;
            changed = true;
          }
        } else if (nextArrow !== ex.arrow) {
          ex.arrow = nextArrow;
          changed = true;
        }
      }
    }
  }
  if (has("width")) {
    if (patch.width === null) {
      if (ex.width !== undefined) {
        delete ex.width;
        changed = true;
      }
    } else {
      const w = cleanEnramadaRelationshipWidth(patch.width);
      if (w !== undefined) {
        const nextW = w === 1 ? undefined : w;
        if (nextW === undefined) {
          if (ex.width !== undefined) {
            delete ex.width;
            changed = true;
          }
        } else if (nextW !== ex.width) {
          ex.width = nextW;
          changed = true;
        }
      }
    }
  }
  if (has("bend")) {
    if (patch.bend === null) {
      if (ex.bend !== undefined) {
        delete ex.bend;
        changed = true;
      }
      if (ex.bendPos !== undefined) {
        delete ex.bendPos;
        changed = true;
      }
    } else {
      const b = cleanEnramadaRelationshipBend(patch.bend);
      if (b !== undefined && b !== ex.bend) {
        ex.bend = b;
        changed = true;
      }
    }
  }
  if (has("bendPos")) {
    if (patch.bendPos === null) {
      if (ex.bendPos !== undefined) {
        delete ex.bendPos;
        changed = true;
      }
    } else {
      const bp = cleanEnramadaRelationshipBendPos(patch.bendPos);
      if (bp !== undefined && ex.bend !== undefined && bp !== ex.bendPos) {
        ex.bendPos = bp;
        changed = true;
      }
    }
  }
  if (has("labelT")) {
    if (patch.labelT === null) {
      if (ex.labelT !== undefined) {
        delete ex.labelT;
        changed = true;
      }
    } else {
      const t = cleanEnramadaRelationshipLabelT(patch.labelT);
      if (t !== undefined && t !== ex.labelT) {
        ex.labelT = t;
        changed = true;
      }
    }
  }
  if (has("labelRepeat")) {
    if (patch.labelRepeat === null) {
      if (ex.labelRepeat !== undefined) {
        delete ex.labelRepeat;
        changed = true;
      }
    } else {
      const n = cleanEnramadaRelationshipLabelRepeat(patch.labelRepeat);
      if (n !== undefined) {
        const nextN = n === 1 ? undefined : n;
        if (nextN === undefined) {
          if (ex.labelRepeat !== undefined) {
            delete ex.labelRepeat;
            changed = true;
          }
        } else if (nextN !== ex.labelRepeat) {
          ex.labelRepeat = nextN;
          changed = true;
        }
      }
    }
  }
  if (has("label") && ex.linkTextGraphic) {
    const cleanLabel = cleanEnramadaLinkText(next.label);
    if (cleanLabel) {
      if (ex.linkTextGraphic.text !== cleanLabel) {
        ex.linkTextGraphic = { ...ex.linkTextGraphic, text: cleanLabel };
        changed = true;
      }
    } else {
      delete ex.linkTextGraphic;
      changed = true;
    }
  }
  if (has("linkTextGraphic")) {
    const g = cleanLinkTextGraphic(patch.linkTextGraphic);
    if (!g) {
      if (ex.linkTextGraphic) {
        delete ex.linkTextGraphic;
        changed = true;
      }
    } else {
      if (!sameLinkTextGraphic(ex.linkTextGraphic, g)) {
        ex.linkTextGraphic = g;
        changed = true;
      }
      if (next.label !== g.text) {
        next.label = g.text;
        changed = true;
      }
      if (next.textArt !== undefined) {
        delete next.textArt;
        changed = true;
      }
      if (ex.linkTextLayout === undefined && !has("linkTextLayout")) {
        ex.linkTextLayout = "plate";
        changed = true;
      }
    }
  }
  if (has("linkTextLayout")) {
    if (patch.linkTextLayout === null) {
      const fallbackLayout = ex.linkTextGraphic ? "plate" : undefined;
      if (ex.linkTextLayout !== fallbackLayout) {
        ex.linkTextLayout = fallbackLayout;
        changed = true;
      }
    } else {
      const l = cleanEnramadaLinkTextLayout(patch.linkTextLayout);
      if (l !== undefined && ex.linkTextLayout !== l) {
        ex.linkTextLayout = l;
        changed = true;
      }
    }
  }
  if (has("linkTextSize")) {
    if (patch.linkTextSize === null) {
      if (ex.linkTextSize !== undefined) {
        delete ex.linkTextSize;
        changed = true;
      }
    } else {
      const sz = cleanEnramadaLinkTextSize(patch.linkTextSize);
      if (sz !== undefined && sz !== ex.linkTextSize) {
        ex.linkTextSize = sz;
        changed = true;
      }
    }
  }
  if (!changed) return map;
  const originOut = cleanRelationshipOrigin(next.origin);
  next = buildRelationship(
    next.id,
    next.from,
    next.to,
    next.label,
    cleanRelationshipStyle(next.style),
    next.textArt,
    next.strength,
    originOut,
    ex,
  );
  const relationships = list.map((r, i) => (i === idx ? next : r));
  return { ...map, relationships };
}

/** Quita la relación `id` (si era la última, elimina el campo del mapa).
 *  Inmutable: devuelve el mismo mapa si no existía. */
export function removeRelationship(map: EnramadaMap, id: string): EnramadaMap {
  const list = map.relationships;
  if (!Array.isArray(list) || list.length === 0 || typeof id !== "string" || !id) return map;
  const rest = list.filter((r) => !(isRec(r) && r.id === id));
  if (rest.length === list.length) return map;
  const next: EnramadaMap = { ...map };
  if (rest.length === 0) delete next.relationships;
  else next.relationships = rest;
  return next;
}

export interface EnramadaMap {
  v: 1;
  theme: EnramadaThemeName;
  seed: number;
  /** Numeración automática (chip aparte del título; raíz sin número). */
  numbering?: boolean;
  /** Configuración de la numeración (profundidad máxima 1..8 y formato/estilos
   *  por nivel). Ausente con `numbering: true` = legado arábigo completo. */
  numberingConfig?: EnramadaNumberingConfig;
  /** Fondo vivo de escena (efecto procedural; ausente = sólo fondo del tema). */
  backdrop?: EnramadaBackdrop;
  /** Bichos que caminan por los nexos; ausente = "sober" (sólo se guarda "off" | "vivo"). */
  critters?: EnramadaCritters;
  /** Efectos ambientales esporádicos; ausente = "on" (sólo se guarda "off"). */
  ambient?: EnramadaAmbient;
  /** Reglas de juego al completar tareas; ausente = defectos (abrir rama y celebrar sí, sonido no). */
  rules?: EnramadaRules;
  /** Animación de los nodos; ausente = "none". */
  motion?: EnramadaMotion;
  /** Grupos visuales (etiqueta/forma/línea/efecto/plegado) referenciados por `node.cluster`. */
  groups?: EnramadaGroup[];
  /** Relaciones cruzadas («Temas relacionados»): arcos con etiqueta entre dos nodos. */
  relationships?: EnramadaRelationship[];
  /** Objetos flotantes del mapa (rótulos TextArt independientes de los nodos).
   *  Orden del array = de abajo a arriba (z). Opcional y retrocompatible. */
  mapElements?: EnramadaMapElement[];
  /** Análisis IA del mapa (pins, puentes, pesos, conclusiones y perspectivas); opcional. */
  analysis?: EnramadaAnalysis;
  /** Guion del Espectáculo (actos/obertura/clímax/cierre) para Presentar. */
  show?: ShowScript;
  /** Intro de bienvenida opcional (escena viva a pantalla completa al abrir el mapa publicado/exportado). */
  intro?: EnramadaIntro;
  /** Sobre vivo opcional (portada de felicitación/postal antes del mapa publicado/demo). */
  card?: EnramadaCard;
  /** Tecleo gradual de título y nota en Presentar (estilo respuesta de IA). */
  typing?: boolean;
  
  backgroundImage?: string;
  /** Crecimiento orgánico de las ramas (A10: taper, zarcillos y hojas); ausente = dibujo clásico. */
  growth?: EnramadaGrowth;
  
  look?: EnramadaLookId;
  /** Interruptor «Papel» de acuarela/boceto/tinta (ausente/false = fondo del tema). */
  lookPaper?: boolean;
  
  presentCamera?: PresentCameraPref;
  /** Trazado de Presentar/exportaciones elegido para este mapa (`"free"` | `"structured"`).
   *  Ausente = sigue el modo de colocación del editor. */
  presentTrazado?: PresentTraceMode;
  /** Color por rama en cascada a hijos y nexos (opt-in; ausente = sólo color por nodo). */
  colorCascade?: boolean;
  /** Modo «mostrar sólo palabras clave»: la etiqueta visible usa `effectiveKeyword` (opt-in; ausente = título). */
  showOnlyKeywords?: boolean;
  nodes: EnramadaNode[];
}

/* ------------------------------------------------------------------ */
/* Métricas visuales compartidas (render, hit-test, layout, foco)      */
/* ------------------------------------------------------------------ */

export const ENRAMADA_ROOT_RADIUS = 62;
export const ENRAMADA_POD_RADIUS = 44;
export const ENRAMADA_CARD_W = 208;
export const ENRAMADA_CARD_H = 86;
export const ENRAMADA_ROOT_CARD_W = 236;
export const ENRAMADA_ROOT_CARD_H = 98;

export interface EnramadaBox {
  x: number;
  y: number;
  w: number;
  h: number;
  /** radio de referencia para foco de cámara y separación del layout. */
  r: number;
}

/** Entrada mínima de `enramadaNodeBox`/`enramadaAutoBoxWidth`: un nodo completo
 *  sirve, y los objetos parciales sin `title`/`boxWidth`/`boxHeight` conservan
 *  la caja base. */
export type EnramadaBoxNode = Pick<EnramadaNode, "style" | "x" | "y"> &
  Partial<Pick<EnramadaNode, "title" | "note" | "boxWidth" | "boxHeight" | "smartArt" | "tablero" | "picture">>;

/** Sanea un ancho de caja (px): entero/finito acotado a 88..720 con 1 decimal.
 *  Cualquier valor no finito/ausente → undefined (auto). */
export function cleanEnramadaBoxWidth(raw: unknown): number | undefined {
  if (raw == null) return undefined;
  const n = finiteOr(raw, NaN);
  if (!Number.isFinite(n)) return undefined;
  return round1(clamp(n, ENRAMADA_MIN_BOX_WIDTH, ENRAMADA_MAX_BOX_WIDTH));
}



export function enramadaMinBoxHeight(node: { smartArt?: unknown; tablero?: unknown; picture?: unknown } | null | undefined): number {
  if (node?.tablero) return ENRAMADA_MIN_TABLERO_BOX_HEIGHT;
  if (node?.smartArt) return ENRAMADA_MIN_SMARTART_BOX_HEIGHT;
  if (node?.picture) return ENRAMADA_PICTURE_MIN_BOX_HEIGHT;
  return ENRAMADA_MIN_BOX_HEIGHT;
}




export function cleanEnramadaBoxHeight(raw: unknown, min: number = ENRAMADA_MIN_BOX_HEIGHT): number | undefined {
  if (raw == null) return undefined;
  const n = finiteOr(raw, NaN);
  if (!Number.isFinite(n)) return undefined;
  const lo = Number.isFinite(min) ? Math.min(ENRAMADA_MAX_BOX_HEIGHT, Math.max(1, min)) : ENRAMADA_MIN_BOX_HEIGHT;
  return round1(clamp(n, lo, ENRAMADA_MAX_BOX_HEIGHT));
}














export const ENRAMADA_BOX_COMPACT_CHARS = 6;
export const ENRAMADA_ROUND_MIN_W = 152;
export const ENRAMADA_ROUND_ROOT_MIN_W = 176;
export const ENRAMADA_ROUND_MAX_W = 340;
export const ENRAMADA_ROUND_ROOT_MAX_W = 360;
export const ENRAMADA_ROUND_NOTE_MAX_W = 448;
export const ENRAMADA_ROUND_ROOT_NOTE_MAX_W = 480;
export const ENRAMADA_ROUND_NOTE_MAX_H = 336;
export const ENRAMADA_ROUND_ROOT_NOTE_MAX_H = 360;

/** Texto plano de nota para métricas de caja (espacios colapsados). */
function boxNoteText(node: Pick<EnramadaBoxNode, "note">): string {
  return typeof node.note === "string" ? node.note.replace(/\s+/g, " ").trim() : "";
}

/** Ancho histórico (sólo título) de un nodo redondo, sin nota. */
function roundTitleAutoWidth(
  node: Pick<EnramadaNode, "style"> & Partial<Pick<EnramadaNode, "title">>,
  isRoot: boolean,
): number {
  const base = (isRoot ? ENRAMADA_ROOT_RADIUS : ENRAMADA_POD_RADIUS) * 2;
  const title = typeof node.title === "string" ? node.title.replace(/\s+/g, " ").trim() : "";
  const len = title.length;
  if (len === 0 || len <= ENRAMADA_BOX_COMPACT_CHARS) return base;
  let longest = 0;
  for (const word of title.split(" ")) if (word.length > longest) longest = word.length;
  const fontPx = isRoot ? 21 : 15.5;
  const charW = fontPx * 0.56;
  const estTotal = len * charW;
  const estWord = longest * charW;
  const ideal = Math.max(estTotal / 2, estWord) + (isRoot ? 52 : 48);
  const minW = isRoot ? ENRAMADA_ROUND_ROOT_MIN_W : ENRAMADA_ROUND_MIN_W;
  const maxW = isRoot ? ENRAMADA_ROUND_ROOT_MAX_W : ENRAMADA_ROUND_MAX_W;
  const w = Math.max(minW, Math.min(maxW, ideal));
  return Math.round(w / 2) * 2;
}

/**
 * Caja AUTO de un nodo redondo CON nota (título + nota debajo). nulo si no hay
 * nota (se usa la caja histórica). `overrideWidth` (boxWidth) fija el ancho,
 * pero el alto se calcula igualmente para que la nota quepa.
 */
function roundNoteBoxSize(
  node: Pick<EnramadaBoxNode, "style" | "title" | "note">,
  isRoot: boolean,
  overrideWidth?: number,
): { w: number; h: number } | null {
  const note = boxNoteText(node);
  if (!note) return null;
  const baseW = (isRoot ? ENRAMADA_ROOT_RADIUS : ENRAMADA_POD_RADIUS) * 2;
  const title = typeof node.title === "string" ? node.title.replace(/\s+/g, " ").trim() : "";
  const titleAutoW = roundTitleAutoWidth(node, isRoot);
  const maxW = isRoot ? ENRAMADA_ROUND_ROOT_NOTE_MAX_W : ENRAMADA_ROUND_NOTE_MAX_W;
  const maxH = isRoot ? ENRAMADA_ROUND_ROOT_NOTE_MAX_H : ENRAMADA_ROUND_NOTE_MAX_H;
  const titleFont = isRoot ? 21 : 15.5;
  const noteFont = isRoot ? 13.5 : 12.8;
  const titleCharW = titleFont * 0.56;
  const noteCharW = noteFont * 0.52;
  const longestWord = (s: string): number => {
    let m = 0;
    for (const w of s.split(" ")) if (w.length > m) m = w.length;
    return m;
  };
  const noteTotal = note.length * noteCharW;
  const noteWordW = longestWord(note) * noteCharW;
  const titleTotal = title.length * titleCharW;
  const titleWordW = title ? longestWord(title) * titleCharW : 0;
  /* Objetivo: nota cómoda en ~4 líneas (respetando la palabra más larga) y
   * óvalo más bien vertical: crece en alto antes que ensancharse de más. El
   * alto puede crecer hasta el tope con notas largas (hasta 16 líneas). */
  const noteTargetW = Math.min(maxW - 48, Math.max(noteWordW, noteTotal / 4, 64));
  const titleTargetW = Math.min(maxW - 48, Math.max(titleWordW, title ? titleTotal / 2 : 0));
  const contentW = Math.max(40, titleTargetW, noteTargetW);
  const autoW = Math.min(maxW, Math.max(baseW, titleAutoW, Math.round((contentW * 1.06 + 24) / 2) * 2));
  const w = overrideWidth ?? autoW;
  /* Líneas estimadas con el ancho real de la caja (la elipse recorta bordes). */
  const wrapW = Math.max(24, w * 0.66);
  const estTitleLines = title ? Math.max(1, Math.min(4, Math.ceil(titleTotal / wrapW))) : 0;
  const estNoteLines = Math.max(1, Math.min(ENRAMADA_NOTE_MAX_LINES, Math.ceil(noteTotal / wrapW)));
  const titleLH = titleFont * 1.22;
  const noteLH = noteFont + 3.1;
  const contentH = estTitleLines * titleLH + (estTitleLines > 0 ? 4 : 0) + estNoteLines * noteLH;
  const rawH = Math.max(baseW + 8, contentH * 1.12 + 24);
  const h = Math.min(maxH, Math.max(baseW, Math.round(rawH / 2) * 2));
  return { w, h };
}

/** Ancho (px) AUTOMÁTICO de la caja de un nodo (sin contar `boxWidth`). */
export function enramadaAutoBoxWidth(
  node: Pick<EnramadaNode, "style"> & Partial<Pick<EnramadaNode, "title" | "note" | "smartArt" | "tablero" | "picture" | "boxWidth" | "boxHeight">>,
  isRoot: boolean,
): number {
  if (node.picture) return pictureAutoBoxSize(node, isRoot).w;
  if (node.tablero) return tableroSize(node.tablero, isRoot).w;
  if (node.smartArt) return smartArtSize(node.smartArt, isRoot).w;
  if (isPlateStyle(node.style)) return isRoot ? ENRAMADA_ROOT_CARD_W : ENRAMADA_CARD_W;
  const noteBox = roundNoteBoxSize(node, isRoot);
  if (noteBox) return noteBox.w;
  return roundTitleAutoWidth(node, isRoot);
}







export function enramadaAutoBoxHeight(
  node: Pick<EnramadaNode, "style"> & Partial<Pick<EnramadaNode, "title" | "note" | "boxWidth" | "smartArt" | "tablero" | "picture" | "boxHeight">>,
  isRoot: boolean,
): number {
  if (node.picture ) return pictureAutoBoxSize(node, isRoot).h;
  if (node.tablero) {
    const base = tableroSize(node.tablero, isRoot);
    return enramadaScaledBoxSize(base.w, base.h, node.boxWidth, ENRAMADA_MIN_TABLERO_BOX_HEIGHT).h;
  }
  if (node.smartArt) {
    const base = smartArtSize(node.smartArt, isRoot);
    return enramadaScaledBoxSize(base.w, base.h, node.boxWidth, 100).h;
  }
  if (isPlateStyle(node.style)) return isRoot ? ENRAMADA_ROOT_CARD_H : ENRAMADA_CARD_H;
  const baseH = (isRoot ? ENRAMADA_ROOT_RADIUS : ENRAMADA_POD_RADIUS) * 2;
  const overrideW = cleanEnramadaBoxWidth(node.boxWidth);
  const noteBox = roundNoteBoxSize(node, isRoot, overrideW);
  return noteBox ? noteBox.h : baseH;
}




export function enramadaScaledBoxSize(
  baseW: number,
  baseH: number,
  boxWidth: number | null | undefined,
  minH = 60,
): { w: number; h: number } {
  const clean = cleanEnramadaBoxWidth(boxWidth);
  if (clean == null) return { w: baseW, h: baseH };
  const raw = (baseH * clean) / Math.max(1, baseW);
  const h = round1(Math.max(minH, Math.min(1200, raw)));
  return { w: clean, h };
}












export function enramadaNodeBox(node: EnramadaBoxNode, isRoot: boolean): EnramadaBox {
  if (node.picture ) {
    const size = pictureAutoBoxSize(node, isRoot);
    return { x: node.x - size.w / 2, y: node.y - size.h / 2, w: size.w, h: size.h, r: Math.max(size.w, size.h) / 2 };
  }
  if (node.tablero) {
    const base = tableroSize(node.tablero, isRoot);
    const scaled = enramadaScaledBoxSize(base.w, base.h, node.boxWidth, ENRAMADA_MIN_TABLERO_BOX_HEIGHT);
    const w = scaled.w;
    const h = cleanEnramadaBoxHeight(node.boxHeight, ENRAMADA_MIN_TABLERO_BOX_HEIGHT) ?? scaled.h;
    return { x: node.x - w / 2, y: node.y - h / 2, w, h, r: Math.max(w, h) / 2 };
  }
  if (node.smartArt) {
    const base = smartArtSize(node.smartArt, isRoot);
    const scaled = enramadaScaledBoxSize(base.w, base.h, node.boxWidth, 100);
    const w = scaled.w;
    const h = cleanEnramadaBoxHeight(node.boxHeight, ENRAMADA_MIN_SMARTART_BOX_HEIGHT) ?? scaled.h;
    return { x: node.x - w / 2, y: node.y - h / 2, w, h, r: Math.max(w, h) / 2 };
  }
  if (isPlateStyle(node.style)) {
    const baseW = isRoot ? ENRAMADA_ROOT_CARD_W : ENRAMADA_CARD_W;
    const baseH = isRoot ? ENRAMADA_ROOT_CARD_H : ENRAMADA_CARD_H;
    const w = cleanEnramadaBoxWidth(node.boxWidth) ?? baseW;
    const h = cleanEnramadaBoxHeight(node.boxHeight, ENRAMADA_MIN_BOX_HEIGHT) ?? baseH;
    return { x: node.x - w / 2, y: node.y - h / 2, w, h, r: Math.max(w, h) / 2 };
  }
  const baseW = (isRoot ? ENRAMADA_ROOT_RADIUS : ENRAMADA_POD_RADIUS) * 2;
  const overrideW = cleanEnramadaBoxWidth(node.boxWidth);
  const overrideH = cleanEnramadaBoxHeight(node.boxHeight, ENRAMADA_MIN_BOX_HEIGHT);
  const noteBox = roundNoteBoxSize(node, isRoot, overrideW);
  if (noteBox) {
    const w = noteBox.w;
    const h = overrideH ?? noteBox.h;
    return { x: node.x - w / 2, y: node.y - h / 2, w, h, r: Math.max(w, h) / 2 };
  }
  const w = overrideW ?? roundTitleAutoWidth(node, isRoot);
  const h = overrideH ?? baseW;
  return { x: node.x - w / 2, y: node.y - h / 2, w, h, r: Math.max(w, h) / 2 };
}

/* ------------------------------------------------------------------ */
/* Utilidades tolerantes                                               */
/* ------------------------------------------------------------------ */

function isRec(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

const clamp = (v: number, a: number, b: number): number => (v < a ? a : v > b ? b : v);
const round1 = (v: number): number => Math.round(v * 10) / 10;
const WORLD_LIMIT = 20000;

function finiteOr(v: unknown, fallback: number): number {
  const n = typeof v === "number" ? v : typeof v === "string" && v.trim() !== "" ? Number(v) : NaN;
  return Number.isFinite(n) ? n : fallback;
}

/**
 * Sanea un título: espacios/tabs colapsados por línea, sin líneas vacías al
 * principio/fin y conservando los SALTOS DE LÍNEA explícitos (`\n`, también
 * `\r\n`/`\r`); recorta a `ENRAMADA_MAX_TITLE` (200) caracteres. Nunca
 * elimina un salto interior: el renderer, el esquema y las exportaciones lo
 * interpretan como corte de línea real.
 */
export function cleanEnramadaTitle(raw: unknown): string {
  const s = (typeof raw === "string" ? raw : raw == null ? "" : String(raw)).replace(/\r\n?/g, "\n");
  if (!s.includes("\n")) return s.replace(/\s+/g, " ").trim().slice(0, ENRAMADA_MAX_TITLE);
  const rawLines = s.split("\n").map((ln) => ln.replace(/[^\S\n]+/g, " ").trim());
  while (rawLines.length > 0 && rawLines[0] === "") rawLines.shift();
  while (rawLines.length > 0 && rawLines[rawLines.length - 1] === "") rawLines.pop();
  const out: string[] = [];
  for (const ln of rawLines) {
    /* Como mucho una línea en blanco seguida (evita títulos con huecos enormes). */
    if (ln === "" && out[out.length - 1] === "") continue;
    out.push(ln);
  }
  return out
    .join("\n")
    .slice(0, ENRAMADA_MAX_TITLE)
    .replace(/[ \t]+$/g, "")
    .replace(/\n+$/g, "")
    .trimEnd();
}

export function cleanEnramadaNote(raw: unknown): string {
  const s = typeof raw === "string" ? raw : "";
  return s.replace(/[ \t]+/g, " ").trim().slice(0, ENRAMADA_MAX_NOTE);
}

export function isEnramadaLink(v: unknown): v is EnramadaLink {
  return typeof v === "string" && (ENRAMADA_LINKS as readonly string[]).includes(v);
}

export function isEnramadaRoute(v: unknown): v is EnramadaRoute {
  return typeof v === "string" && (ENRAMADA_ROUTES as readonly string[]).includes(v);
}

/** Trazado explícito (no "auto") que afecta al nodo, o null si usa el natural.
 *  La raíz no tiene arista entrante: siempre null. */
export function edgeRouteOf(node: Pick<EnramadaNode, "route" | "parentId"> | null | undefined): EnramadaRoute | null {
  if (!node || node.parentId === null) return null;
  const r = node.route;
  return typeof r === "string" && r !== "auto" && isEnramadaRoute(r) ? r : null;
}

export function isEnramadaTheme(v: unknown): v is EnramadaThemeName {
  return typeof v === "string" && ((ENRAMADA_THEMES as readonly string[]).includes(v) || (ENRAMADA_WORLDS as readonly string[]).includes(v));
}

export function isEnramadaStyle(v: unknown): v is EnramadaNodeStyle {
  return typeof v === "string" && (ENRAMADA_STYLES as readonly string[]).includes(v);
}

export function isEnramadaIcon(v: unknown): v is EnramadaIcon {
  return typeof v === "string" && (ENRAMADA_ICONS as readonly string[]).includes(v);
}

export function isEnramadaTaskStatus(v: unknown): v is EnramadaTaskStatus {
  return v === "todo" || v === "doing" || v === "done" || v === "blocked";
}

export function isEnramadaTaskPriority(v: unknown): v is EnramadaTaskPriority {
  return v === "high" || v === "medium" || v === "low";
}

/** Color de acento válido (#rgb o #rrggbb) normalizado a #rrggbb minúsculas. */
export function cleanEnramadaColor(raw: unknown): string | undefined {
  if (typeof raw !== "string") return undefined;
  const s = raw.trim().toLowerCase();
  const m3 = /^#([0-9a-f]{3})$/.exec(s);
  if (m3) {
    const h = m3[1];
    return `#${h[0]}${h[0]}${h[1]}${h[1]}${h[2]}${h[2]}`;
  }
  return /^#[0-9a-f]{6}$/.test(s) ? s : undefined;
}

/** Enlace http/https válido (con host) o undefined. Rechaza otros esquemas. */
export function cleanEnramadaHref(raw: unknown): string | undefined {
  if (typeof raw !== "string") return undefined;
  const s = raw.trim();
  if (!s || s.length > ENRAMADA_MAX_HREF) return undefined;
  if (/[\u0000-\u001f\u007f\s]/.test(s)) return undefined;
  if (!/^https?:\/\//i.test(s)) return undefined;
  try {
    const u = new URL(s);
    if ((u.protocol === "http:" || u.protocol === "https:") && u.hostname) return s;
  } catch {
    // URL ilegible: se descarta.
  }
  return undefined;
}

/** ¿Es un href externo seguro para abrir (sólo http/https con host)? */
export function isSafeExternalHref(href: unknown): boolean {
  if (typeof href !== "string") return false;
  try {
    const u = new URL(href);
    return (u.protocol === "http:" || u.protocol === "https:") && !!u.hostname;
  } catch {
    return false;
  }
}

/** Host visible de un enlace (para el diálogo de confirmación). */
export function hrefHostOf(href: unknown): string {
  if (typeof href !== "string") return "";
  try {
    return new URL(href).hostname.toLowerCase();
  } catch {
    return "";
  }
}

/**
 * Ruta relativa a otro mapa `.enramada` (campo tolerante `mapFile`): separadores
 * `/` (las `\` se normalizan), sin `..`, sin rutas absolutas/unidades/UNC, sin
 * `:` ni caracteres prohibidos, con extensión `.enramada` (normalizada a
 * minúsculas) y ≤ 200 caracteres. Cualquier otra cosa → undefined.
 */
export function cleanEnramadaMapFile(raw: unknown): string | undefined {
  if (typeof raw !== "string") return undefined;
  let s = raw.trim();
  if (!s) return undefined;
  s = s.replace(/\\/g, "/");
  if (/[\u0000-\u001f\u007f:*?"<>|]/.test(s)) return undefined;
  if (s.startsWith("/") || /^[a-zA-Z]:/.test(s)) return undefined;
  const parts: string[] = [];
  for (const piece of s.split("/")) {
    const seg = piece.trim();
    if (!seg || seg === ".") continue;
    if (seg === "..") return undefined;
    parts.push(seg);
  }
  if (parts.length === 0) return undefined;
  const rel = parts.join("/");
  if (rel.length > ENRAMADA_MAX_MAPFILE) return undefined;
  const ext = ".enramada";
  if (!/\.enramada$/i.test(rel)) return undefined;
  const stem = rel.slice(0, rel.length - ext.length);
  if (!stem || stem.endsWith("/")) return undefined;
  const lastSeg = parts[parts.length - 1];
  const lastStem = lastSeg.slice(0, lastSeg.length - ext.length);
  if (!/[^.\s]/.test(lastStem)) return undefined;
  const clean = `${stem}${ext}`;
  return clean.length > ENRAMADA_MAX_MAPFILE ? undefined : clean;
}

/** Imagen embebida válida (data:image/(png|jpeg|webp|gif);base64,…) o undefined. */
export function cleanEnramadaImage(raw: unknown): string | undefined {
  if (typeof raw !== "string") return undefined;
  const s = raw.trim();
  if (!s || s.length > ENRAMADA_MAX_IMAGE) return undefined;
  if (!/^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=\s]+$/i.test(s)) return undefined;
  return s;
}

/** Etiqueta visible del mapa enlazado (`mapLabel`): texto plano ≤ 80, o undefined. */
export function cleanEnramadaMapLabel(raw: unknown): string | undefined {
  if (typeof raw !== "string") return undefined;
  const s = raw
    .replace(/[\u0000-\u001f\u007f]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, ENRAMADA_MAX_MAPLABEL)
    .trim();
  return s || undefined;
}

const ATTACHMENT_MIME_RE = /^[a-z0-9][a-z0-9!#$&^_.+-]{0,60}\/[a-z0-9][a-z0-9!#$&^_.+-]{0,60}$/;
const ATTACHMENT_DATAURL_RE =
  /^data:([a-z0-9][a-z0-9!#$&^_.+-]{0,60}\/[a-z0-9][a-z0-9!#$&^_.+-]{0,60});base64,([A-Za-z0-9+/=\s]+)$/i;
/** Tipos de dataURL que nunca se aceptan embebidos (HTML/SVG/JS/XML activo). */
const ATTACHMENT_UNSAFE_MIME_RE =
  /^(?:text\/html|application\/xhtml\+xml|image\/svg\+xml|text\/xml|application\/xml|(?:text|application)\/(?:javascript|ecmascript|x-javascript)|application\/x-shockwave-flash)$/i;

function cleanAttachmentId(raw: unknown): string | undefined {
  if (typeof raw !== "string") return undefined;
  const s = raw.replace(/[\u0000-\u001f\u007f\s]+/g, "").slice(0, 64);
  return s || undefined;
}

/** Nombre de adjunto seguro: sin rutas ni controles, ≤ 120. */
function cleanAttachmentName(raw: unknown): string {
  if (typeof raw !== "string") return "";
  const parts = raw.split(/[\\/]/);
  const last = parts[parts.length - 1] ?? "";
  return last
    .replace(/[\u0000-\u001f\u007f]+/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, ENRAMADA_MAX_ATTACHMENT_NAME)
    .trim();
}

function cleanAttachmentMime(raw: unknown): string | undefined {
  if (typeof raw !== "string") return undefined;
  const s = raw.trim().toLowerCase().slice(0, 120);
  return ATTACHMENT_MIME_RE.test(s) ? s : undefined;
}

/**
 * Data URL embebible de adjunto: `data:<mime>;base64,<payload>` con mime
 * seguro (nada de HTML/SVG/JS/XML activo), payload base64 válido y tope
 * `ENRAMADA_MAX_ATTACHMENT_DATA` caracteres. Devuelve el dataURL normalizado.
 */
export function cleanEnramadaDataUrl(raw: unknown): string | undefined {
  if (typeof raw !== "string") return undefined;
  const s = raw.trim();
  if (!s || s.length > ENRAMADA_MAX_ATTACHMENT_DATA) return undefined;
  const m = ATTACHMENT_DATAURL_RE.exec(s);
  if (!m) return undefined;
  if (ATTACHMENT_UNSAFE_MIME_RE.test(m[1])) return undefined;
  const payload = m[2].replace(/\s+/g, "");
  if (!payload || payload.length % 4 === 1) return undefined;
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(payload)) return undefined;
  return `data:${m[1].toLowerCase()};base64,${payload}`;
}

/** Ruta absoluta local válida (Windows `C:\…`, UNC `\\srv\share\…` o POSIX `/…`); sin `..`, URLs ni controles. */
function cleanAttachmentPath(raw: unknown): string | undefined {
  if (typeof raw !== "string") return undefined;
  const s = raw.trim();
  if (!s || s.length > ENRAMADA_MAX_ATTACHMENT_PATH) return undefined;
  if (/[\u0000-\u001f\u007f]/.test(s)) return undefined;
  if (s.includes("://") || /^file:/i.test(s)) return undefined;
  const win = /^[a-zA-Z]:[\\/]/.test(s);
  const unc = /^\\\\[^\\/]+[\\/][^\\/]+/.test(s);
  const posix = s.startsWith("/") && !s.startsWith("//");
  if (!win && !unc && !posix) return undefined;
  const segs = s.split(/[\\/]+/);
  if (segs.some((seg) => seg === "..")) return undefined;
  if (win && s.replace(/[\\/]+/g, "").length <= 2) return undefined;
  if ((posix || unc) && !segs.some((seg) => seg.length > 0)) return undefined;
  return s;
}

function normalizeAttachment(raw: unknown, id: string): EnramadaAttachment | undefined {
  if (!isRec(raw)) return undefined;
  const name = cleanAttachmentName(raw.name);
  if (!name) return undefined;
  const data = cleanEnramadaDataUrl(raw.data);
  const path = data ? undefined : cleanAttachmentPath(raw.path);
  if (!data && !path) return undefined;
  const mime =
    cleanAttachmentMime(raw.mime) ?? (data ? /^data:([^;]+);/i.exec(data)?.[1]?.toLowerCase() : undefined);
  const rawSize = finiteOr(raw.size, NaN);
  let size = Number.isFinite(rawSize) && rawSize >= 0 ? Math.round(rawSize) : 0;
  if (size === 0 && data) {
    const payload = data.slice(data.indexOf(",") + 1);
    const pad = payload.endsWith("==") ? 2 : payload.endsWith("=") ? 1 : 0;
    size = Math.max(0, Math.floor((payload.length * 3) / 4) - pad);
  }
  return {
    id,
    name,
    ...(mime ? { mime } : {}),
    size: Math.min(size, 1_000_000_000),
    ...(data ? { data } : {}),
    ...(!data && path ? { path } : {}),
  };
}

/**
 * Normaliza un adjunto crudo (tolerante): exige nombre y dataURL base64 seguro
 * (≤ 4M chars) o ruta absoluta local válida; el resto de campos se sanean.
 * Si falta el id usa `"att-1"` (las listas y `addNodeAttachment` asignan ids libres).
 */
export function cleanEnramadaAttachment(raw: unknown): EnramadaAttachment | undefined {
  if (!isRec(raw)) return undefined;
  return normalizeAttachment(raw, cleanAttachmentId(raw.id) ?? "att-1");
}

/** ¿Es un adjunto válido (nombre + dataURL seguro o ruta local)? */
export function isEnramadaAttachment(v: unknown): v is EnramadaAttachment {
  return cleanEnramadaAttachment(v) !== undefined;
}

/**
 * Lista de adjuntos normalizada: basura fuera, tope 6, ids únicos (los que
 * faltan o chocan se renombran `att-<k>` de forma determinista).
 */
export function cleanEnramadaAttachments(raw: unknown): EnramadaAttachment[] {
  if (!Array.isArray(raw)) return [];
  const used = new Set<string>();
  const out: EnramadaAttachment[] = [];
  for (const item of raw) {
    if (out.length >= ENRAMADA_MAX_ATTACHMENTS) break;
    if (!isRec(item)) continue;
    let id = cleanAttachmentId(item.id);
    if (!id || used.has(id)) {
      let k = out.length + 1;
      while (used.has(`att-${k}`)) k++;
      id = `att-${k}`;
    }
    const att = normalizeAttachment(item, id);
    if (!att) continue;
    used.add(att.id);
    out.push(att);
  }
  return out;
}

/** Id libre para un adjunto nuevo: respeta `preferred` si está libre; si no, `att-<k>` o `<preferred>-<k>`. */
function allocAttachmentId(existing: readonly EnramadaAttachment[], preferred?: string): string {
  const used = new Set(existing.map((a) => a.id));
  const want = cleanAttachmentId(preferred);
  if (want && !used.has(want)) return want;
  if (want) {
    let k = 2;
    while (used.has(`${want}-${k}`)) k++;
    return `${want}-${k}`.slice(0, 64);
  }
  let k = 1;
  while (used.has(`att-${k}`)) k++;
  return `att-${k}`;
}

/**
 * Fecha límite de tarea: acepta sólo `YYYY-MM-DD` (≤ 10) que sea una fecha
 * real del calendario (año 1900..2999, sin 30 de febrero ni desbordes de mes);
 * cualquier otra cosa → undefined.
 */
export function cleanEnramadaDue(raw: unknown): string | undefined {
  if (typeof raw !== "string") return undefined;
  const s = raw.trim();
  if (s.length > 10 || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return undefined;
  const y = Number(s.slice(0, 4));
  const m = Number(s.slice(5, 7));
  const d = Number(s.slice(8, 10));
  if (!(y >= 1900 && y <= 2999) || m < 1 || m > 12 || d < 1 || d > 31) return undefined;
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) return undefined;
  return s;
}

/** Fecha local de hoy como `YYYY-MM-DD` (para `due` y su estado). */
export function enramadaTodayYmd(now: Date = new Date()): string {
  const y = now.getFullYear();
  const m = now.getMonth() + 1;
  const d = now.getDate();
  return `${String(y).padStart(4, "0")}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

/**
 * Estado de una fecha límite respecto a hoy (`today` explícito o fecha local
 * actual): "overdue" (vencida), "today" (hoy), "future" (futura) o "" si la
 * fecha (o `today`) no es válida.
 */
export function enramadaDueStatus(due: string, today?: string): "overdue" | "today" | "future" | "" {
  const d = cleanEnramadaDue(due);
  if (!d) return "";
  const ref = today === undefined ? enramadaTodayYmd() : cleanEnramadaDue(today);
  if (!ref) return "";
  if (d < ref) return "overdue";
  if (d === ref) return "today";
  return "future";
}

/** Fecha límite corta para el renderer: `"dd/mm"` ("" si la fecha no es válida). */
export function enramadaDueShort(due: string): string {
  const d = cleanEnramadaDue(due);
  if (!d) return "";
  return `${d.slice(8, 10)}/${d.slice(5, 7)}`;
}

/** Normaliza una tarea cruda (basura → undefined; campos inválidos → valores sanos). */
export function normalizeEnramadaTask(raw: unknown): EnramadaTask | undefined {
  if (!isRec(raw)) return undefined;
  const status: EnramadaTaskStatus = isEnramadaTaskStatus(raw.status) ? raw.status : "todo";
  const progress = Math.round(clamp(finiteOr(raw.progress, status === "done" ? 100 : 0), 0, 100));
  const priority: EnramadaTaskPriority = isEnramadaTaskPriority(raw.priority) ? raw.priority : "medium";
  const owner =
    typeof raw.owner === "string" ? raw.owner.replace(/\s+/g, " ").trim().slice(0, ENRAMADA_MAX_OWNER) : "";
  const task: EnramadaTask = { status, progress, priority, owner };
  const due = cleanEnramadaDue(raw.due);
  if (due) task.due = due;
  return task;
}

/* ------------------------------------------------------------------ */
/* Parseo / normalización                                              */
/* ------------------------------------------------------------------ */

/** Normaliza un mapa crudo (basura → null). Topes, ids únicos, raíz única,
 *  ciclos rotos, títulos/notas recortados y posiciones finitas. */
export function normalizeEnramadaMap(raw: unknown): EnramadaMap | null {
  if (!isRec(raw)) return null;
  const rawNodes = Array.isArray(raw.nodes) ? raw.nodes : null;
  if (!rawNodes || rawNodes.length === 0) return null;

  const used = new Set<string>();
  const nodes: EnramadaNode[] = [];
  let missingPos = false;

  for (let i = 0; i < rawNodes.length && nodes.length < ENRAMADA_MAX_NODES; i++) {
    const item = rawNodes[i];
    if (!isRec(item)) continue;
    let id = typeof item.id === "string" ? item.id.trim().slice(0, 64) : "";
    if (!id) id = `n${i + 1}`;
    if (used.has(id)) {
      let k = 2;
      const base = id;
      while (used.has(`${base}-${k}`)) k++;
      id = `${base}-${k}`;
    }
    used.add(id);
    const picture = cleanEnramadaPicture(item.picture);
    const title = cleanEnramadaTitle(item.title) || (picture ? "" : ENRAMADA_DEFAULT_TITLE);
    const note = cleanEnramadaNote(item.note);
    const style: EnramadaNodeStyle = isEnramadaStyle(item.style) ? item.style : "card";
    const nx = finiteOr(item.x, NaN);
    const ny = finiteOr(item.y, NaN);
    if (!Number.isFinite(nx) || !Number.isFinite(ny)) missingPos = true;
    const x = Number.isFinite(nx) ? round1(clamp(nx, -WORLD_LIMIT, WORLD_LIMIT)) : 0;
    const y = Number.isFinite(ny) ? round1(clamp(ny, -WORLD_LIMIT, WORLD_LIMIT)) : 0;
    const node: EnramadaNode = {
      id,
      parentId: null,
      title,
      style,
      x,
      y,
    };
    if (note) node.note = note;
    const weight = cleanEnramadaWeightValue(item.weight);
    if (weight !== undefined) node.weight = weight;
    if (typeof item.richNote === "string") {
      const rich = sanitizeRichHtml(item.richNote);
      if (rich) {
        node.richNote = rich;
        if (!note) {
          const plainFromRich = cleanEnramadaNote(htmlToPlain(rich));
          if (plainFromRich) node.note = plainFromRich;
        }
      }
    }
    const presenterNote = cleanEnramadaNote(item.presenterNote);
    if (presenterNote) node.presenterNote = presenterNote;
    if (item.collapsed === true) node.collapsed = true;
    if (item.pinned === true) node.pinned = true;
    if (isEnramadaIcon(item.icon)) node.icon = item.icon;
    if (isIconArtId(item.iconArt)) node.iconArt = item.iconArt;
    const color = cleanEnramadaColor(item.color);
    if (color) node.color = color;
    if (item.colorOptOut === true || item.colorOptOut === false) node.colorOptOut = item.colorOptOut;
    const keyword = cleanEnramadaKeyword(item.keyword);
    if (keyword) node.keyword = keyword;
    const href = cleanEnramadaHref(item.href);
    if (href) node.href = href;
    const action = cleanEnramadaSceneAction(item.action);
    if (action) node.action = action;
    const mapFile = cleanEnramadaMapFile(item.mapFile);
    if (mapFile) {
      node.mapFile = mapFile;
      const mapLabel = cleanEnramadaMapLabel(item.mapLabel);
      if (mapLabel) node.mapLabel = mapLabel;
    }
    const attachments = cleanEnramadaAttachments(item.attachments);
    if (attachments.length > 0) node.attachments = attachments;
    const content = normalizeNodeContent(item.content);
    if (content && content.length > 0) node.content = content;
    const image = cleanEnramadaImage(item.image);
    if (image) node.image = image;
    if (picture) node.picture = picture;
    const task = normalizeEnramadaTask(item.task);
    if (task) node.task = task;
    if (isEnramadaNodeRole(item.role)) node.role = item.role;
    const commerce = cleanCommerce(item.commerce);
    if (commerce) node.commerce = commerce;
    const smartArt = cleanSmartArt(item.smartArt);
    if (smartArt) node.smartArt = smartArt;
    const tablero = cleanTablero(item.tablero);
    if (tablero) node.tablero = tablero;
    const titleTextArt = cleanTitleTextArt(item.titleTextArt);
    if (titleTextArt) node.titleTextArt = titleTextArt;
    const emphasis = cleanEmphasis(item.emphasis);
    if (emphasis) node.emphasis = emphasis;
    const cluster = cleanCluster(item.cluster);
    if (cluster) node.cluster = cluster;
    const act = cleanEnramadaNodeAct(item.act);
    if (act) node.act = act;
    const sensation = cleanNodeSensation(item.sensation);
    if (sensation) node.sensation = sensation;
    const sensationStrength = cleanNodeSensationStrength(item.sensationStrength);
    if (sensationStrength) node.sensationStrength = sensationStrength;
    const breakdown = cleanEnramadaBreakdown(item.breakdown);
    if (breakdown) node.breakdown = breakdown;
    const context = cleanEnramadaContext(item.context);
    if (context) node.context = context;
    if (isEnramadaEffect(item.effect) && item.effect !== "typewriter") node.effect = item.effect;
    const rawEffectMs = finiteOr(item.effectMs, NaN);
    if (Number.isFinite(rawEffectMs)) {
      node.effectMs = Math.round(clamp(rawEffectMs, ENRAMADA_EFFECT_MS_MIN, ENRAMADA_EFFECT_MS_MAX));
    }
    if (isEnramadaLink(item.link)) node.link = item.link;
    if (isEnramadaRoute(item.route) && item.route !== "auto") node.route = item.route;
    const rawWidth = finiteOr(item.width, NaN);
    if (Number.isFinite(rawWidth)) {
      node.width = round1(clamp(rawWidth, ENRAMADA_MIN_EDGE_WIDTH, ENRAMADA_MAX_EDGE_WIDTH));
    }
    const rawBoxWidth = finiteOr(item.boxWidth, NaN);
    if (Number.isFinite(rawBoxWidth)) {
      node.boxWidth = round1(clamp(rawBoxWidth, ENRAMADA_MIN_BOX_WIDTH, ENRAMADA_MAX_BOX_WIDTH));
    }
    const rawBoxHeight = finiteOr(item.boxHeight, NaN);
    if (Number.isFinite(rawBoxHeight)) {
      node.boxHeight = round1(clamp(rawBoxHeight, enramadaMinBoxHeight(node), ENRAMADA_MAX_BOX_HEIGHT));
    }
    const rawKnots = finiteOr(item.knots, NaN);
    if (Number.isFinite(rawKnots)) {
      node.knots = Math.round(clamp(rawKnots, 0, ENRAMADA_MAX_KNOTS));
    }
    const linkText = cleanEnramadaLinkText(item.linkText);
    if (linkText) node.linkText = linkText;
    const linkTextArt = cleanEnramadaLinkTextArt(item.linkTextArt);
    if (linkTextArt) node.linkTextArt = linkTextArt;
    const linkTextT = cleanEnramadaLinkTextT(item.linkTextT);
    if (linkTextT !== undefined) node.linkTextT = linkTextT;
    const linkTextSize = cleanEnramadaLinkTextSize(item.linkTextSize);
    if (linkTextSize !== undefined) node.linkTextSize = linkTextSize;
    const linkTextMode = cleanEnramadaLinkTextMode(item.linkTextMode);
    if (linkTextMode) node.linkTextMode = linkTextMode;
    const linkTextGraphic = cleanLinkTextGraphic(item.linkTextGraphic);
    if (linkTextGraphic) {
      node.linkTextGraphic = linkTextGraphic;
      node.linkText = linkTextGraphic.text;
      delete node.linkTextArt;
    }
    const linkTextLayout = cleanEnramadaLinkTextLayout(item.linkTextLayout) ?? (linkTextGraphic ? "plate" : undefined);
    if (linkTextLayout) node.linkTextLayout = linkTextLayout;
    if (typeof item.parentId === "string" && item.parentId.trim() !== "") {
      node.parentId = item.parentId.trim().slice(0, 64);
    }
    nodes.push(node);
  }
  if (nodes.length === 0) return null;

  /* Raíz = primer nodo; el resto cuelga de un padre existente o de la raíz. */
  const root = nodes[0];
  root.parentId = null;
  /* La raíz no tiene arista entrante: nunca lleva trazado ni rótulo de nexo. */
  delete root.route;
  delete root.linkText;
  delete root.linkTextArt;
  delete root.linkTextT;
  delete root.linkTextSize;
  delete root.linkTextMode;
  delete root.linkTextGraphic;
  delete root.linkTextLayout;
  const byId = new Map<string, EnramadaNode>();
  for (const n of nodes) byId.set(n.id, n);
  for (let i = 1; i < nodes.length; i++) {
    const n = nodes[i];
    const p = n.parentId ? byId.get(n.parentId) : null;
    if (!p || p === n) n.parentId = root.id;
  }
  /* Ciclos: si subir por los padres no llega a la raíz, el nodo cuelga de ella. */
  for (let i = 1; i < nodes.length; i++) {
    const n = nodes[i];
    let cur: EnramadaNode | undefined = n;
    let hops = 0;
    let reachesRoot = false;
    const seen = new Set<string>();
    while (cur && hops++ <= nodes.length) {
      if (cur.parentId === null) {
        reachesRoot = cur === root;
        break;
      }
      if (seen.has(cur.id)) break;
      seen.add(cur.id);
      cur = byId.get(cur.parentId);
    }
    if (!reachesRoot) n.parentId = root.id;
  }

  const seed = Math.floor(clamp(finiteOr(raw.seed, ENRAMADA_DEFAULT_SEED), -0x7fffffff, 0x7fffffff)) >>> 0;
  const rules = cleanRules(raw.rules);
  const motion = cleanMotion(raw.motion);
  const groups = cleanGroups(raw.groups);
  const show = cleanShowScript(raw.show);
  /* Migración de actos legados (`show.acts`): cada acto se asigna como `act`
     al PRIMER nodo existente de su `nodeIds` que aún no tenga `act` propio; si
     el nodo ya trae acto o no existe ninguno, se salta sin sobrescribir nada. */
  if (show) {
    for (const legacy of show.acts) {
      for (const nid of legacy.nodeIds) {
        const target = byId.get(nid);
        if (!target || target.act) continue;
        const migrated = cleanEnramadaNodeAct({ title: legacy.title, kind: legacy.kind, color: legacy.color });
        if (migrated) target.act = migrated;
        break;
      }
    }
  }
  const intro = cleanEnramadaIntro(raw.intro);
  const card = cleanEnramadaCard((raw as Record<string, unknown>).card);
  const typing = cleanTypingFlag(raw.typing);
  const backgroundImage = cleanBackgroundImage((raw as Record<string, unknown>).backgroundImage);
  const growth = cleanEnramadaGrowth((raw as Record<string, unknown>).growth);
  const look = cleanLook(raw.look);
  const lookPaper = (raw as Record<string, unknown>).lookPaper === true;
  const presentCamera = cleanPresentCamera((raw as Record<string, unknown>).presentCamera);
  const presentTrazado = cleanPresentTraceMode((raw as Record<string, unknown>).presentTrazado);
  const colorCascade = cleanTypingFlag((raw as Record<string, unknown>).colorCascade);
  const showOnlyKeywords = cleanTypingFlag((raw as Record<string, unknown>).showOnlyKeywords);
  const relationships = cleanRelationships((raw as Record<string, unknown>).relationships, byId.keys());
  const mapElements = cleanEnramadaMapElements((raw as Record<string, unknown>).mapElements);
  const analysis = cleanEnramadaAnalysis((raw as Record<string, unknown>).analysis, byId.keys());
  const numberingOn = raw.numbering === true;
  const numberingConfig = numberingOn ? cleanEnramadaNumberingConfig((raw as Record<string, unknown>).numberingConfig) : undefined;
  const map: EnramadaMap = {
    v: ENRAMADA_VERSION,
    theme: isEnramadaTheme(raw.theme) ? raw.theme : ENRAMADA_DEFAULT_THEME,
    seed: seed || ENRAMADA_DEFAULT_SEED,
    nodes,
    ...(numberingOn ? { numbering: true } : {}),
    ...(numberingConfig ? { numberingConfig } : {}),
    ...(isEnramadaBackdrop(raw.backdrop) && raw.backdrop !== "none" ? { backdrop: raw.backdrop } : {}),
    ...(isEnramadaCritters(raw.critters) && raw.critters !== "sober" ? { critters: raw.critters } : {}),
    ...(isEnramadaAmbient(raw.ambient) && raw.ambient !== "on" ? { ambient: raw.ambient } : {}),
    ...(rules ? { rules } : {}),
    ...(motion ? { motion } : {}),
    ...(groups.length > 0 ? { groups } : {}),
    ...(relationships.length > 0 ? { relationships } : {}),
    ...(mapElements.length > 0 ? { mapElements } : {}),
    ...(analysis ? { analysis } : {}),
    ...(intro ? { intro } : {}),
    ...(card ? { card } : {}),
    ...(typing === true ? { typing: true } : typing === false ? { typing: false } : {}),
    ...(backgroundImage ? { backgroundImage } : {}),
    ...(growth ? { growth } : {}),
    ...(look !== "normal" ? { look } : {}),
    ...(lookPaper ? { lookPaper: true } : {}),
    ...(presentCamera ? { presentCamera } : {}),
    ...(presentTrazado ? { presentTrazado } : {}),
    ...(colorCascade !== undefined ? { colorCascade } : {}),
    ...(showOnlyKeywords !== undefined ? { showOnlyKeywords } : {}),
  };
  return missingPos ? layoutRadial(map) : map;
}

/** Campos serializables de un nodo en orden fijo (sin undefined; basura fuera). */
function serializeNodeFields(n: EnramadaNode): Record<string, unknown> {
  const out: Record<string, unknown> = {
    id: n.id,
    parentId: n.parentId,
    title: n.title,
  };
  if (n.note) out.note = n.note;
  if (n.richNote) { const rich = sanitizeRichHtml(n.richNote); if (rich) out.richNote = rich; }
  const presenterNote = n.presenterNote ? cleanEnramadaNote(n.presenterNote) : "";
  if (presenterNote) out.presenterNote = presenterNote;
  out.style = n.style;
  if (n.link) out.link = n.link;
  if (n.parentId !== null) {
    const linkText = cleanEnramadaLinkText(n.linkText);
    if (linkText) out.linkText = linkText;
    const linkTextArt = cleanEnramadaLinkTextArt(n.linkTextArt);
    if (linkTextArt) out.linkTextArt = linkTextArt;
    const linkTextT = cleanEnramadaLinkTextT(n.linkTextT);
    if (linkTextT !== undefined) out.linkTextT = linkTextT;
    const linkTextSize = cleanEnramadaLinkTextSize(n.linkTextSize);
    if (linkTextSize !== undefined) out.linkTextSize = linkTextSize;
    const linkTextMode = cleanEnramadaLinkTextMode(n.linkTextMode);
    if (linkTextMode) out.linkTextMode = linkTextMode;
    const linkTextGraphic = cleanLinkTextGraphic(n.linkTextGraphic);
    if (linkTextGraphic) {
      out.linkText = linkTextGraphic.text;
      delete out.linkTextArt;
      out.linkTextGraphic = serializeEnramadaTextArt(linkTextGraphic);
    }
    const linkTextLayout = cleanEnramadaLinkTextLayout(n.linkTextLayout) ?? (linkTextGraphic ? "plate" : undefined);
    if (linkTextLayout) out.linkTextLayout = linkTextLayout;
  }
  if (n.parentId !== null && isEnramadaRoute(n.route) && n.route !== "auto") out.route = n.route;
  if (n.width != null) out.width = round1(clamp(n.width, ENRAMADA_MIN_EDGE_WIDTH, ENRAMADA_MAX_EDGE_WIDTH));
  if (n.boxWidth != null) out.boxWidth = round1(clamp(n.boxWidth, ENRAMADA_MIN_BOX_WIDTH, ENRAMADA_MAX_BOX_WIDTH));
  if (n.boxHeight != null) {
    const boxHeight = cleanEnramadaBoxHeight(n.boxHeight, enramadaMinBoxHeight(n));
    if (boxHeight != null) out.boxHeight = boxHeight;
  }
  if (n.knots != null) out.knots = Math.round(clamp(n.knots, 0, ENRAMADA_MAX_KNOTS));
  if (n.collapsed === true) out.collapsed = true;
  if (n.pinned === true) out.pinned = true;
  const weight = cleanEnramadaWeightValue(n.weight);
  if (weight !== undefined) out.weight = weight;
  if (isEnramadaIcon(n.icon)) out.icon = n.icon;
  if (isIconArtId(n.iconArt)) out.iconArt = n.iconArt;
  const color = n.color ? cleanEnramadaColor(n.color) : undefined;
  if (color) out.color = color;
  if (n.colorOptOut === true || n.colorOptOut === false) out.colorOptOut = n.colorOptOut;
  const keyword = n.keyword ? cleanEnramadaKeyword(n.keyword) : undefined;
  if (keyword) out.keyword = keyword;
  const href = n.href ? cleanEnramadaHref(n.href) : undefined;
  if (href) out.href = href;
  const action = n.action ? cleanEnramadaSceneAction(n.action) : undefined;
  if (action) out.action = serializeSceneActionFields(action);
  const mapFile = n.mapFile ? cleanEnramadaMapFile(n.mapFile) : undefined;
  if (mapFile) out.mapFile = mapFile;
  const mapLabel = mapFile && n.mapLabel ? cleanEnramadaMapLabel(n.mapLabel) : undefined;
  if (mapLabel) out.mapLabel = mapLabel;
  const image = n.image ? cleanEnramadaImage(n.image) : undefined;
  if (image) out.image = image;
  const picture = n.picture ? cleanEnramadaPicture(n.picture) : undefined;
  if (picture) out.picture = picture;
  const task = n.task ? normalizeEnramadaTask(n.task) : undefined;
  if (task) {
    out.task = {
      status: task.status,
      progress: task.progress,
      priority: task.priority,
      owner: task.owner,
      ...(task.due ? { due: task.due } : {}),
    };
  }
  const attachments = n.attachments ? cleanEnramadaAttachments(n.attachments) : [];
  if (attachments.length > 0) out.attachments = attachments;
  if (n.content && n.content.length > 0) {
    const content = normalizeNodeContent(n.content);
    if (content && content.length > 0) out.content = content;
  }
  if (isEnramadaNodeRole(n.role)) out.role = n.role;
  const commerce = n.commerce ? cleanCommerce(n.commerce) : undefined;
  if (commerce) out.commerce = commerce;
  const smartArt = n.smartArt ? cleanSmartArt(n.smartArt) : undefined;
  if (smartArt) out.smartArt = smartArt;
  const tablero = n.tablero ? cleanTablero(n.tablero) : undefined;
  if (tablero) out.tablero = tablero;
  const titleTextArt = cleanTitleTextArt(n.titleTextArt);
  if (titleTextArt) out.titleTextArt = titleTextArt;
  const emphasis = cleanEmphasis(n.emphasis);
  if (emphasis) out.emphasis = emphasis;
  const cluster = cleanCluster(n.cluster);
  if (cluster) out.cluster = cluster;
  const act = n.act ? cleanEnramadaNodeAct(n.act) : undefined;
  if (act) out.act = act;
  const sensation = cleanNodeSensation(n.sensation);
  if (sensation) out.sensation = sensation;
  const sensationStrength = cleanNodeSensationStrength(n.sensationStrength);
  if (sensationStrength) out.sensationStrength = sensationStrength;
  const breakdown = cleanEnramadaBreakdown(n.breakdown);
  if (breakdown) out.breakdown = breakdown;
  const context = cleanEnramadaContext(n.context);
  if (context) out.context = context;
  if (isEnramadaEffect(n.effect) && n.effect !== "typewriter") out.effect = n.effect;
  if (typeof n.effectMs === "number" && Number.isFinite(n.effectMs)) {
    out.effectMs = Math.round(clamp(n.effectMs, ENRAMADA_EFFECT_MS_MIN, ENRAMADA_EFFECT_MS_MAX));
  }
  out.x = round1(clamp(n.x, -WORLD_LIMIT, WORLD_LIMIT));
  out.y = round1(clamp(n.y, -WORLD_LIMIT, WORLD_LIMIT));
  return out;
}

/** Serializa a un objeto plano estable (orden de claves fijo, sin undefined). */
export function serializeEnramada(map: EnramadaMap): {
  v: 1;
  theme: EnramadaThemeName;
  seed: number;
  numbering?: boolean;
  numberingConfig?: EnramadaNumberingConfig;
  backdrop?: EnramadaBackdrop;
  critters?: EnramadaCritters;
  ambient?: EnramadaAmbient;
  rules?: EnramadaRules;
  motion?: EnramadaMotion;
  show?: ShowScript;
  intro?: EnramadaIntro;
  typing?: boolean;
  backgroundImage?: string;
  growth?: EnramadaGrowth;
  look?: EnramadaLookId;
  lookPaper?: boolean;
  presentCamera?: PresentCameraPref;
  presentTrazado?: PresentTraceMode;
  colorCascade?: boolean;
  showOnlyKeywords?: boolean;
  relationships?: Array<Record<string, unknown>>;
  mapElements?: Array<Record<string, unknown>>;
  analysis?: EnramadaAnalysis;
  nodes: Array<Record<string, unknown>>;
} {
  const normalized = normalizeEnramadaMap(map) ?? map;
  const rules = cleanRules(normalized.rules);
  const motion = cleanMotion(normalized.motion);
  const intro = cleanEnramadaIntro(normalized.intro);
  const card = cleanEnramadaCard((normalized as unknown as { card?: unknown }).card);
  const growth = cleanEnramadaGrowth(normalized.growth);
  const look = cleanLook(normalized.look);
  const presentCamera = cleanPresentCamera(normalized.presentCamera);
  const presentTrazado = cleanPresentTraceMode(normalized.presentTrazado);
  const colorCascade = cleanTypingFlag(normalized.colorCascade);
  const showOnlyKeywords = cleanTypingFlag(normalized.showOnlyKeywords);
  const relationships = cleanRelationships(normalized.relationships, relationshipNodeIdsOf(normalized.nodes));
  const mapElements = cleanEnramadaMapElements(normalized.mapElements);
  const analysis = cleanEnramadaAnalysis(normalized.analysis, relationshipNodeIdsOf(normalized.nodes));
  const numberingConfig = normalized.numbering === true ? cleanEnramadaNumberingConfig(normalized.numberingConfig) : undefined;
  return {
    v: ENRAMADA_VERSION,
    theme: normalized.theme,
    seed: normalized.seed,
    ...(normalized.numbering === true ? { numbering: true } : {}),
    ...(numberingConfig ? { numberingConfig } : {}),
    ...(normalized.backdrop ? { backdrop: normalized.backdrop } : {}),
    ...(isEnramadaCritters(normalized.critters) && normalized.critters !== "sober" ? { critters: normalized.critters } : {}),
    ...(isEnramadaAmbient(normalized.ambient) && normalized.ambient !== "on" ? { ambient: normalized.ambient } : {}),
    ...(rules ? { rules } : {}),
    ...(motion ? { motion } : {}),
    ...(cleanGroups(normalized.groups).length > 0 ? { groups: cleanGroups(normalized.groups) } : {}),
    ...(intro ? { intro } : {}),
    ...(card ? { card } : {}),
    ...(normalized.typing === true ? { typing: true } : normalized.typing === false ? { typing: false } : {}),
    ...(() => { const bi = cleanBackgroundImage((normalized as unknown as { backgroundImage?: unknown }).backgroundImage); return bi ? { backgroundImage: bi } : {}; })(),
    ...(growth ? { growth } : {}),
    ...(look !== "normal" ? { look } : {}),
    ...(normalized.lookPaper === true ? { lookPaper: true } : {}),
    ...(presentCamera ? { presentCamera } : {}),
    ...(presentTrazado ? { presentTrazado } : {}),
    ...(colorCascade !== undefined ? { colorCascade } : {}),
    ...(showOnlyKeywords !== undefined ? { showOnlyKeywords } : {}),
    ...(relationships.length > 0 ? { relationships: relationships.map((r) => serializeRelationshipFields(r)) } : {}),
    ...(mapElements.length > 0 ? { mapElements: serializeEnramadaMapElements(mapElements) } : {}),
    ...(analysis ? { analysis } : {}),
    nodes: normalized.nodes.map((n) => serializeNodeFields(n)),
  };
}

/** Mapa orgánico del contenido de una escena, o null si no hay/tolera basura. */
export function enramadaOf(content: unknown): EnramadaMap | null {
  if (!isRec(content)) return null;
  return normalizeEnramadaMap(content.organicMap);
}

/** ¿El contenido declara (o lleva) un mapa orgánico Enramada? */
export function isEnramadaContent(content: unknown): boolean {
  return enramadaOf(content) != null;
}

/** Devuelve una copia del contenido (plano) con `organicMap` normalizado y serializado. */
export function withEnramadaContent(
  content: Record<string, unknown> | null | undefined,
  map: EnramadaMap,
): Record<string, unknown> {
  const base: Record<string, unknown> = isRec(content) ? { ...content } : {};
  if (typeof base.scene_type !== "string" || base.scene_type === "") base.scene_type = ENRAMADA_SCENE_TYPE;
  base.organicMap = serializeEnramada(map);
  return base;
}

/* ------------------------------------------------------------------ */
/* Consultas puras                                                     */
/* ------------------------------------------------------------------ */

export function rootOf(map: EnramadaMap): EnramadaNode | null {
  return map.nodes.find((n) => n.parentId === null) ?? map.nodes[0] ?? null;
}

export function nodeById(map: EnramadaMap, id: string | null | undefined): EnramadaNode | null {
  if (!id) return null;
  return map.nodes.find((n) => n.id === id) ?? null;
}

/** Nº de saltos hasta la raíz (raíz = 0); -1 si el id no existe. */
export function depthOf(map: EnramadaMap, id: string): number {
  let cur = nodeById(map, id);
  if (!cur) return -1;
  let d = 0;
  const seen = new Set<string>();
  while (cur && cur.parentId !== null && d <= map.nodes.length) {
    if (seen.has(cur.id)) return d;
    seen.add(cur.id);
    const p = nodeById(map, cur.parentId);
    if (!p) break;
    cur = p;
    d++;
  }
  return d;
}

/** Nodos en orden BFS (raíz primero; hijos en el orden del array). */
export function orderedNodes(map: EnramadaMap): EnramadaNode[] {
  const root = rootOf(map);
  if (!root) return [];
  const children = new Map<string, EnramadaNode[]>();
  for (const n of map.nodes) {
    if (n.parentId === null) continue;
    const list = children.get(n.parentId);
    if (list) list.push(n);
    else children.set(n.parentId, [n]);
  }
  const out: EnramadaNode[] = [];
  const queue: EnramadaNode[] = [root];
  const seen = new Set<string>([root.id]);
  while (queue.length > 0 && out.length < map.nodes.length + 1) {
    const cur = queue.shift() as EnramadaNode;
    out.push(cur);
    for (const kid of children.get(cur.id) ?? []) {
      if (seen.has(kid.id)) continue;
      seen.add(kid.id);
      queue.push(kid);
    }
  }
  for (const n of map.nodes) if (!seen.has(n.id)) out.push(n);
  return out;
}

/* ------------------------------------------------------------------ */
/* Numeración automática configurable (chip aparte del título)          */
/* ------------------------------------------------------------------ */

/** Estilo de un nivel numerado. */
export type EnramadaNumberStyle = "arabic" | "roman" | "alpha";
/** Formato global de la numeración: un estilo fijo o "mixed" (estilo por nivel). */
export type EnramadaNumberingFormat = "arabic" | "roman" | "alpha" | "mixed";

/** Configuración persistente de la numeración (`doc.numberingConfig`).
 *  - `maxLevel`: profundidad máxima numerada (1..8); los niveles por encima
 *    (y sus descendientes) quedan SIN número. La raíz nunca lleva número.
 *  - `format`: estilo de todos los niveles o "mixed" (por nivel).
 *  - `levels`: estilos por nivel (sólo "mixed"; índice 0 = nivel 1). Se guarda
 *    con longitud `maxLevel`; los niveles ausentes usan el patrón por defecto
 *    (nivel 1 Romano, nivel 2 Letras, nivel 3+ Arábigo). */
export interface EnramadaNumberingConfig {
  maxLevel: number;
  format: EnramadaNumberingFormat;
  levels?: EnramadaNumberStyle[];
}

export const ENRAMADA_NUMBERING_STYLES: readonly EnramadaNumberStyle[] = ["arabic", "roman", "alpha"];
export const ENRAMADA_NUMBERING_FORMATS: readonly EnramadaNumberingFormat[] = ["arabic", "roman", "alpha", "mixed"];
export const ENRAMADA_NUMBERING_MIN_LEVEL = 1;
export const ENRAMADA_NUMBERING_MAX_LEVEL = 8;
/** Patrón por defecto del formato mixto: I, A, 1, 1… (nivel 3+ arábigo). */
export const ENRAMADA_NUMBERING_MIXED_LEVELS: readonly EnramadaNumberStyle[] = ["roman", "alpha", "arabic"];
/** Valores por defecto del formulario al activar NUMERAR (máx. 3, mixto). */
const DEFAULT_MIXED_LEVELS: EnramadaNumberStyle[] = ["roman", "alpha", "arabic"];
export const ENRAMADA_NUMBERING_DEFAULT_CONFIG: EnramadaNumberingConfig = Object.freeze({
  maxLevel: 3,
  format: "mixed",
  levels: DEFAULT_MIXED_LEVELS,
});
/** Compatibilidad: doc antiguo con `numbering: true` sin config → arábigo
 *  completo (hasta el tope de 8 niveles) como se veía antes. */
export const ENRAMADA_NUMBERING_LEGACY_CONFIG: EnramadaNumberingConfig = Object.freeze({
  maxLevel: ENRAMADA_NUMBERING_MAX_LEVEL,
  format: "arabic",
});

export function isEnramadaNumberStyle(v: unknown): v is EnramadaNumberStyle {
  return v === "arabic" || v === "roman" || v === "alpha";
}

export function isEnramadaNumberingFormat(v: unknown): v is EnramadaNumberingFormat {
  return v === "arabic" || v === "roman" || v === "alpha" || v === "mixed";
}

function defaultMixedStyle(level1: number): EnramadaNumberStyle {
  const n = Math.max(1, Math.floor(level1)) - 1;
  return ENRAMADA_NUMBERING_MIXED_LEVELS[Math.min(n, ENRAMADA_NUMBERING_MIXED_LEVELS.length - 1)] ?? "arabic";
}

/** Sanea una config de numeración (tolerante): máx 1..8, formato válido y
 *  `levels` normalizado a longitud `maxLevel` sólo en "mixed". */
export function cleanEnramadaNumberingConfig(raw: unknown): EnramadaNumberingConfig | undefined {
  if (!isRec(raw)) return undefined;
  const rawLevel = finiteOr(raw.maxLevel, NaN);
  const maxLevel = Number.isFinite(rawLevel)
    ? Math.round(clamp(rawLevel, ENRAMADA_NUMBERING_MIN_LEVEL, ENRAMADA_NUMBERING_MAX_LEVEL))
    : 3;
  const format: EnramadaNumberingFormat = isEnramadaNumberingFormat(raw.format) ? raw.format : "arabic";
  if (format !== "mixed") return { maxLevel, format };
  const src = Array.isArray(raw.levels) ? raw.levels : [];
  const levels: EnramadaNumberStyle[] = [];
  for (let i = 0; i < maxLevel; i++) {
    const v = src[i];
    levels.push(isEnramadaNumberStyle(v) ? v : defaultMixedStyle(i + 1));
  }
  return { maxLevel, format: "mixed", levels };
}

/** Config efectiva de un mapa/documento: la explícita o, si sólo trae
 *  `numbering: true` (legado), arábigo completo. `undefined` si no numera. */
export function enramadaNumberingConfigOf(
  source: { numbering?: boolean; numberingConfig?: unknown } | null | undefined,
): EnramadaNumberingConfig | undefined {
  if (!source) return undefined;
  const explicit = cleanEnramadaNumberingConfig(source.numberingConfig);
  if (explicit) return explicit;
  return source.numbering === true ? { ...ENRAMADA_NUMBERING_LEGACY_CONFIG } : undefined;
}

function sameNumberingConfig(a: EnramadaNumberingConfig | undefined, b: EnramadaNumberingConfig | undefined): boolean {
  const ca = cleanEnramadaNumberingConfig(a);
  const cb = cleanEnramadaNumberingConfig(b);
  if (!ca || !cb) return ca === cb;
  if (ca.maxLevel !== cb.maxLevel || ca.format !== cb.format) return false;
  const la = ca.levels ?? [];
  const lb = cb.levels ?? [];
  return la.length === lb.length && la.every((v, i) => v === lb[i]);
}

/** Estilo del nivel `level` (1 = hijos de la raíz) según la config. */
export function enramadaNumberStyleForLevel(config: EnramadaNumberingConfig, level: number): EnramadaNumberStyle {
  const lv = Math.max(1, Math.floor(level));
  if (config.format !== "mixed") return config.format;
  const v = config.levels?.[lv - 1];
  return isEnramadaNumberStyle(v) ? v : defaultMixedStyle(lv);
}

const ROMAN_TABLE: ReadonlyArray<[number, string]> = [
  [1000, "M"], [900, "CM"], [500, "D"], [400, "CD"], [100, "C"], [90, "XC"],
  [50, "L"], [40, "XL"], [10, "X"], [9, "IX"], [5, "V"], [4, "IV"], [1, "I"],
];

function toRoman(n: number): string {
  if (!Number.isFinite(n) || n < 1 || n > 3999) return String(Math.max(1, Math.round(n)));
  let rest = Math.round(n);
  let out = "";
  for (const [v, sym] of ROMAN_TABLE) {
    while (rest >= v) {
      out += sym;
      rest -= v;
    }
  }
  return out;
}

/** Letras mayúsculas biyectivas: 1=A … 26=Z, 27=AA, 28=AB… */
function toAlpha(n: number): string {
  if (!Number.isFinite(n) || n < 1) return "A";
  let rest = Math.round(n);
  let out = "";
  while (rest > 0) {
    rest -= 1;
    out = String.fromCharCode(65 + (rest % 26)) + out;
    rest = Math.floor(rest / 26);
  }
  return out;
}

/** Etiqueta de un segmento: `index` (1-based) en el estilo pedido. */
export function formatEnramadaNumber(index: number, style: EnramadaNumberStyle): string {
  const i = Math.max(1, Math.floor(Number.isFinite(index) ? index : 1));
  if (style === "roman") return toRoman(i);
  if (style === "alpha") return toAlpha(i);
  return String(i);
}

/** Etiqueta de un nivel completo (p. ej. nivel 3 arábigo → "1.2.3") para vistas
 *  previas y resúmenes; `config` se sanea y por defecto usa el mixto estándar. */
export function enramadaNumberSample(
  config: EnramadaNumberingConfig | null | undefined,
  segments: readonly number[],
): string {
  const cfg = cleanEnramadaNumberingConfig(config) ?? ENRAMADA_NUMBERING_DEFAULT_CONFIG;
  const scoped = cleanEnramadaNumberingConfig({ ...cfg, maxLevel: ENRAMADA_NUMBERING_MAX_LEVEL }) as EnramadaNumberingConfig;
  const parts: string[] = [];
  for (let i = 0; i < segments.length; i++) {
    if (i + 1 > cfg.maxLevel) break;
    parts.push(formatEnramadaNumber(segments[i], enramadaNumberStyleForLevel(scoped, i + 1)));
  }
  return parts.join(".");
}

/**
 * Numeración automática sobre todo el árbol (también nodos ocultos por
 * plegado, para que al desplegar conserven su número): la raíz no lleva
 * número; sus hijos son 1/I/A…; los hijos de 1 son 1.1/I.A… en el orden de
 * los hijos en el documento. Sin config explícita ni `map.numberingConfig`
 * usa el comportamiento legado (arábigo completo).
 *
 * - `config` opcional (p. ej. borrador del formulario) pisa a la del mapa.
 * - Niveles por encima de `maxLevel` (y sus descendientes) quedan sin número.
 */
export function enramadaNumbering(
  map: EnramadaMap,
  config?: EnramadaNumberingConfig | null,
): Map<string, string> {
  const out = new Map<string, string>();
  const root = rootOf(map);
  if (!root) return out;
  const cfg =
    cleanEnramadaNumberingConfig(config) ??
    cleanEnramadaNumberingConfig(map.numberingConfig) ??
    ENRAMADA_NUMBERING_LEGACY_CONFIG;
  const maxLevel = cfg.maxLevel;
  const byParent = new Map<string, EnramadaNode[]>();
  for (const n of map.nodes) {
    if (n.parentId === null || n.id === root.id) continue;
    const list = byParent.get(n.parentId);
    if (list) list.push(n);
    else byParent.set(n.parentId, [n]);
  }
  const visited = new Set<string>([root.id]);
  const walk = (parentId: string, depth: number, prefix: string): void => {
    if (depth > maxLevel) return;
    let idx = 0;
    for (const kid of byParent.get(parentId) ?? []) {
      if (visited.has(kid.id)) continue;
      visited.add(kid.id);
      idx++;
      const seg = formatEnramadaNumber(idx, enramadaNumberStyleForLevel(cfg, depth));
      const label = prefix ? `${prefix}.${seg}` : seg;
      out.set(kid.id, label);
      walk(kid.id, depth + 1, label);
    }
  };
  walk(root.id, 1, "");
  return out;
}

/**
 * Orden de recorrido numérico (preorden): raíz, luego 1, 1.1, 1.1.1…, 1.2…, 2…
 * Incluye todos los nodos del árbol (el filtrado de plegado lo hace el tour).
 */
export function enramadaNumberedOrder(map: EnramadaMap): EnramadaNode[] {
  const root = rootOf(map);
  if (!root) return [];
  const byParent = new Map<string, EnramadaNode[]>();
  for (const n of map.nodes) {
    if (n.parentId === null || n.id === root.id) continue;
    const list = byParent.get(n.parentId);
    if (list) list.push(n);
    else byParent.set(n.parentId, [n]);
  }
  const out: EnramadaNode[] = [];
  const visited = new Set<string>([root.id]);
  const walk = (cur: EnramadaNode): void => {
    out.push(cur);
    for (const kid of byParent.get(cur.id) ?? []) {
      if (visited.has(kid.id)) continue;
      visited.add(kid.id);
      walk(kid);
    }
  };
  walk(root);
  for (const n of map.nodes) if (!visited.has(n.id)) out.push(n);
  return out;
}

/**
 * Estilo de nexo efectivo del nodo (arista hacia su padre): el explícito o el
 * heredado del padre (recursivo) o "trunk". `map` es opcional: sin él, un nodo
 * sin `link` cae a "trunk".
 */
export function inheritedLink(
  node: Pick<EnramadaNode, "id" | "parentId" | "link">,
  map?: EnramadaMap | readonly EnramadaNode[] | null,
): EnramadaLink {
  if (node.link) return node.link;
  const list: readonly EnramadaNode[] | null = Array.isArray(map)
    ? (map as readonly EnramadaNode[])
    : map && isRec(map) && Array.isArray((map as EnramadaMap).nodes)
      ? (map as EnramadaMap).nodes
      : null;
  if (!list) return "trunk";
  let parentId = node.parentId;
  const seen = new Set<string>([node.id]);
  let hops = 0;
  while (parentId && hops++ < 64) {
    if (seen.has(parentId)) break;
    seen.add(parentId);
    const parent = list.find((n) => n.id === parentId);
    if (!parent) break;
    if (parent.link) return parent.link;
    parentId = parent.parentId;
  }
  return "trunk";
}

/** Siguiente id libre determinista (`n1`, `n2`…). */
export function nextNodeId(map: EnramadaMap): string {
  const used = new Set(map.nodes.map((n) => n.id));
  let k = map.nodes.length + 1;
  while (used.has(`n${k}`)) k++;
  return `n${k}`;
}

/** Hijos directos de `id` en el orden del array. */
export function childrenOf(map: EnramadaMap, id: string | null | undefined): EnramadaNode[] {
  if (!id) return [];
  return map.nodes.filter((n) => n.parentId === id);
}

/** Ids del subárbol de `id` (incluido él mismo); vacío si no existe. */
export function subtreeIds(map: EnramadaMap, id: string): Set<string> {
  const out = new Set<string>();
  if (!nodeById(map, id)) return out;
  const kids = new Map<string, string[]>();
  for (const n of map.nodes) {
    if (!n.parentId) continue;
    const list = kids.get(n.parentId);
    if (list) list.push(n.id);
    else kids.set(n.parentId, [n.id]);
  }
  const stack: string[] = [id];
  while (stack.length > 0) {
    const cur = stack.pop() as string;
    if (out.has(cur)) continue;
    out.add(cur);
    for (const kid of kids.get(cur) ?? []) if (!out.has(kid)) stack.push(kid);
  }
  return out;
}

/** Nº de descendientes (cualquier profundidad) de `id`; 0 si no existe. */
export function descendantCount(map: EnramadaMap, id: string): number {
  return Math.max(0, subtreeIds(map, id).size - 1);
}

/* ------------------------------------------------------------------ */
/* Tareas: roll-up derivado y filtro (no alteran el documento)         */
/* ------------------------------------------------------------------ */

export interface EnramadaTaskRollup {
  /** Descendientes (cualquier profundidad) con tarea propia. */
  total: number;
  done: number;
  doing: number;
  blocked: number;
  todo: number;
  /** % medio (0..100): los hechos cuentan 100. */
  progress: number;
  /** Estado agregado derivado. */
  status: EnramadaTaskStatus;
  /** Prioridad más alta entre las tareas agregadas. */
  priority: EnramadaTaskPriority;
}

/**
 * Roll-up DERIVADO de las tareas de los descendientes de `id` (nunca se guarda
 * ni pisa los datos propios de nadie). null si ningún descendiente tiene tarea.
 */
export function taskRollupOf(map: EnramadaMap, id: string | null | undefined): EnramadaTaskRollup | null {
  if (!id || !nodeById(map, id)) return null;
  const sub = subtreeIds(map, id);
  sub.delete(id);
  if (sub.size === 0) return null;
  let total = 0;
  let done = 0;
  let doing = 0;
  let blocked = 0;
  let todo = 0;
  let sum = 0;
  let priority: EnramadaTaskPriority = "low";
  for (const n of map.nodes) {
    if (!sub.has(n.id) || !n.task) continue;
    total++;
    const st = n.task.status;
    if (st === "done") {
      done++;
      sum += 100;
    } else {
      if (st === "doing") doing++;
      else if (st === "blocked") blocked++;
      else todo++;
      sum += clamp(finiteOr(n.task.progress, 0), 0, 100);
    }
    if (n.task.priority === "high") priority = "high";
    else if (n.task.priority === "medium" && priority !== "high") priority = "medium";
  }
  if (total === 0) return null;
  const progress = Math.round(sum / total);
  const status: EnramadaTaskStatus =
    done === total ? "done" : doing > 0 || done > 0 ? "doing" : blocked > 0 ? "blocked" : "todo";
  return { total, done, doing, blocked, todo, progress, status, priority };
}

export interface EnramadaTaskFilter {
  status?: EnramadaTaskStatus | "";
  priority?: EnramadaTaskPriority | "";
}

/** ¿El filtro de tareas está activo? (inactivo = todo visible, sin atenuar). */
export function taskFilterActive(filter: EnramadaTaskFilter | null | undefined): boolean {
  if (!filter) return false;
  return (
    (!!filter.status && isEnramadaTaskStatus(filter.status))
    || (!!filter.priority && isEnramadaTaskPriority(filter.priority))
  );
}

/** ¿El nodo cumple el filtro de tareas? (inactivo → siempre true; con tarea propia). */
export function nodeMatchesTaskFilter(
  node: Pick<EnramadaNode, "task">,
  filter: EnramadaTaskFilter | null | undefined,
): boolean {
  if (!taskFilterActive(filter) || !filter) return true;
  const t = node.task;
  if (!t) return false;
  if (filter.status && isEnramadaTaskStatus(filter.status) && t.status !== filter.status) return false;
  if (filter.priority && isEnramadaTaskPriority(filter.priority) && t.priority !== filter.priority) return false;
  return true;
}

/** Cuenta visible del filtro (nodos visibles que cumplen / visibles totales). */
export function taskFilterSummary(
  map: EnramadaMap,
  filter: EnramadaTaskFilter | null | undefined,
): { match: number; total: number; active: boolean } {
  const visible = visibleNodes(map);
  const active = taskFilterActive(filter);
  let match = 0;
  for (const n of visible) {
    if (active ? nodeMatchesTaskFilter(n, filter) : true) match++;
  }
  return { match, total: visible.length, active };
}

/** Ids visibles que NO cumplen el filtro (los que se atenúan); null si inactivo. */
export function dimmedNodeIds(map: EnramadaMap, filter: EnramadaTaskFilter | null | undefined): Set<string> | null {
  if (!taskFilterActive(filter)) return null;
  const out = new Set<string>();
  for (const n of map.nodes) {
    if (!nodeMatchesTaskFilter(n, filter)) out.add(n.id);
  }
  return out;
}

/** ¿El nodo está oculto por alguna rama plegada (`collapsed`) de sus ancestros? */
export function isNodeHidden(
  map: EnramadaMap,
  idOrNode: string | Pick<EnramadaNode, "id" | "parentId"> | null | undefined,
): boolean {
  const node = typeof idOrNode === "string" ? nodeById(map, idOrNode) : idOrNode ?? null;
  if (!node || node.parentId === null) return false;
  let cur: EnramadaNode | null = nodeById(map, node.id) ?? null;
  let hops = 0;
  const seen = new Set<string>([node.id]);
  while (cur && cur.parentId !== null && hops++ <= map.nodes.length) {
    const parent = nodeById(map, cur.parentId);
    if (!parent) break;
    if (parent.collapsed === true) return true;
    if (seen.has(parent.id)) break;
    seen.add(parent.id);
    cur = parent;
  }
  return false;
}

/** Ids de todos los nodos ocultos por ramas plegadas. */
export function hiddenNodeIds(map: EnramadaMap): Set<string> {
  const out = new Set<string>();
  const kids = new Map<string, string[]>();
  for (const n of map.nodes) {
    if (!n.parentId) continue;
    const list = kids.get(n.parentId);
    if (list) list.push(n.id);
    else kids.set(n.parentId, [n.id]);
  }
  const stack: string[] = [];
  for (const n of map.nodes) {
    if (n.collapsed === true) for (const kid of kids.get(n.id) ?? []) stack.push(kid);
  }
  while (stack.length > 0) {
    const cur = stack.pop() as string;
    if (out.has(cur)) continue;
    out.add(cur);
    for (const kid of kids.get(cur) ?? []) if (!out.has(kid)) stack.push(kid);
  }
  for (const id of hiddenByGroupIds(map)) out.add(id);
  return out;
}

/** Nodos visibles en orden BFS (excluye los ocultos por ramas plegadas). */
export function visibleNodes(map: EnramadaMap): EnramadaNode[] {
  const hidden = hiddenNodeIds(map);
  return orderedNodes(map).filter((n) => !hidden.has(n.id));
}

/** Rectángulo en coords de mundo (marquee): esquina + tamaño, en cualquier signo. */
export interface EnramadaRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/**
 * Selección por rectángulo (marquee): ids de los nodos cuya caja visual
 * (`enramadaNodeBox`) INTERSECTA el rectángulo (coords de mundo), en orden BFS
 * (raíz primero). Con `visibleOnly` (por defecto) ignora los ocultos por ramas
 * plegadas. El rectángulo se normaliza (da igual el sentido del arrastre) y
 * una caja que sólo toca el borde cuenta como intersección. No muta `map`.
 */
export function nodesInRect(
  map: EnramadaMap,
  rect: EnramadaRect,
  visibleOnly = true,
): string[] {
  const x0 = Math.min(rect.x, rect.x + rect.w);
  const x1 = Math.max(rect.x, rect.x + rect.w);
  const y0 = Math.min(rect.y, rect.y + rect.h);
  const y1 = Math.max(rect.y, rect.y + rect.h);
  if (![x0, x1, y0, y1].every((v) => Number.isFinite(v))) return [];
  const root = rootOf(map);
  const hidden = visibleOnly ? hiddenNodeIds(map) : null;
  const out: string[] = [];
  for (const n of orderedNodes(map)) {
    if (hidden && hidden.has(n.id)) continue;
    const b = enramadaNodeBox(n, n === root);
    if (b.x <= x1 && b.x + b.w >= x0 && b.y <= y1 && b.y + b.h >= y0) out.push(n.id);
  }
  return out;
}

/** Ancestro visible más cercano de `id` (o la raíz si todo falla). */
export function nearestVisibleAncestor(map: EnramadaMap, id: string | null | undefined): EnramadaNode | null {
  let cur: EnramadaNode | null = nodeById(map, id);
  let hops = 0;
  while (cur && hops++ <= map.nodes.length) {
    if (!isNodeHidden(map, cur)) return cur;
    cur = cur.parentId ? nodeById(map, cur.parentId) : null;
  }
  return rootOf(map);
}

/** Ancestros de `id`, de la raíz al padre (sin incluir el propio nodo). */
export function ancestorsOf(map: EnramadaMap, id: string): EnramadaNode[] {
  const out: EnramadaNode[] = [];
  const seen = new Set<string>([id]);
  let cur: EnramadaNode | null = nodeById(map, id);
  let hops = 0;
  while (cur && cur.parentId && !seen.has(cur.parentId) && hops++ <= map.nodes.length) {
    seen.add(cur.parentId);
    const p = nodeById(map, cur.parentId);
    if (!p) break;
    out.unshift(p);
    cur = p;
  }
  return out;
}

export type EnramadaNavDir = "left" | "right" | "up" | "down";

/**
 * Navegación estructural del teclado: ← padre, → primer hijo visible
 * (si la rama está plegada no baja), ↑/↓ hermano visible anterior/siguiente.
 */
export function navigateEnramadaNode(
  map: EnramadaMap,
  id: string | null | undefined,
  dir: EnramadaNavDir,
): EnramadaNode | null {
  const node = nodeById(map, id);
  if (!node) return null;
  if (dir === "left") {
    if (!node.parentId) return null;
    const p = nodeById(map, node.parentId);
    return p && !isNodeHidden(map, p) ? p : null;
  }
  if (dir === "right") {
    if (node.collapsed === true) return null;
    const kids = childrenOf(map, node.id).filter((n) => !isNodeHidden(map, n));
    return kids[0] ?? null;
  }
  const sibs = node.parentId ? childrenOf(map, node.parentId).filter((n) => !isNodeHidden(map, n)) : [node];
  const i = sibs.findIndex((n) => n.id === node.id);
  if (i < 0) return null;
  if (dir === "up") return i > 0 ? sibs[i - 1] : null;
  return i < sibs.length - 1 ? sibs[i + 1] : null;
}

/** Badge de plegado (esquina inferior derecha del nodo) con el contador de
 *  descendientes; null si el nodo no tiene descendientes. Misma geometría
 *  para el renderer y el hit-test de la capa. */
export function enramadaCollapseBadge(
  map: EnramadaMap,
  node: Pick<EnramadaNode, "id" | "style" | "x" | "y"> & Partial<Pick<EnramadaNode, "title" | "boxWidth" | "boxHeight" | "smartArt" | "tablero" >>,
  isRoot: boolean,
): { x: number; y: number; r: number; count: number } | null {
  const count = descendantCount(map, node.id);
  if (count <= 0) return null;
  const box = enramadaNodeBox(node, isRoot);
  const r = 13;
  if (node.style === "card") {
    return { x: box.x + box.w - 12, y: box.y + box.h - 12, r, count };
  }
  return { x: node.x + box.w * 0.36, y: node.y + box.h * 0.36, r, count };
}

/** Búsqueda tolerante por título, nota o rótulo del nexo (sin mayúsculas ni tildes), en BFS. */
export function searchEnramadaNodes(map: EnramadaMap, query: string): EnramadaNode[] {
  const norm = (s: string): string => {
    try {
      return s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
    } catch {
      return s.toLowerCase();
    }
  };
  const q = norm(typeof query === "string" ? query : "").trim();
  if (!q) return [];
  return orderedNodes(map).filter((n) => {
    if (norm(n.title).includes(q) || norm(n.note ?? "").includes(q) || norm(n.linkText ?? "").includes(q)) return true;
    if (n.content && n.content.length > 0 && norm(contentToPlain(n.content)).includes(q)) return true;
    return false;
  });
}

/* ------------------------------------------------------------------ */
/* Operaciones inmutables                                              */
/* ------------------------------------------------------------------ */

/** Añade un hijo a `parentId` (null si el padre no existe o tope de 80). */
export interface AddChildOptions {
  id?: string;
  title?: string;
  style?: EnramadaNodeStyle;
  link?: EnramadaLink;
  picture?: EnramadaPicture;
  keyword?: string;
  colorOptOut?: boolean;
}

export function addChildNode(map: EnramadaMap, parentId: string, opts: AddChildOptions = {}): EnramadaMap | null {
  if (map.nodes.length >= ENRAMADA_MAX_NODES) return null;
  const parent = nodeById(map, parentId);
  if (!parent) return null;
  const used = new Set(map.nodes.map((n) => n.id));
  let id = (opts.id ?? "").trim().slice(0, 64);
  if (!id) id = nextNodeId(map);
  if (used.has(id)) {
    let k = 2;
    const base = id;
    while (used.has(`${base}-${k}`)) k++;
    id = `${base}-${k}`;
  }
  const picture = opts.picture ? cleanEnramadaPicture(opts.picture) : undefined;
  const title = cleanEnramadaTitle(opts.title) || (picture ? "" : ENRAMADA_DEFAULT_TITLE);
  const style: EnramadaNodeStyle = isEnramadaStyle(opts.style) ? opts.style : "card";
  const pos = childPlacement(map, parent, style);
  const node: EnramadaNode = { id, parentId: parent.id, title, style, x: pos.x, y: pos.y, sensation: "none" };
  if (picture) node.picture = picture;
  if (isEnramadaLink(opts.link)) node.link = opts.link;
  const keyword = cleanEnramadaKeyword(opts.keyword);
  if (keyword) node.keyword = keyword;
  if (opts.colorOptOut === true || opts.colorOptOut === false) node.colorOptOut = opts.colorOptOut;
  return { ...map, nodes: [...map.nodes, node] };
}

/** Crea/actualiza los metadatos de un grupo (mantiene miembros por `cluster`). */
export function setGroupMeta(map: EnramadaMap, group: EnramadaGroup): EnramadaMap {
  const g = cleanGroup(group);
  if (!g) return map;
  const list = cleanGroups(map.groups);
  const i = list.findIndex((x) => x.id === g.id);
  if (i >= 0) {
    if (JSON.stringify(list[i]) === JSON.stringify(g)) return map;
    const next = list.slice();
    next[i] = g;
    return { ...map, groups: next };
  }
  return { ...map, groups: [...list, g] };
}

/** Quita el grupo: disuelve sus metadatos y limpia `cluster` de sus nodos. */
export function removeGroup(map: EnramadaMap, groupId: string): EnramadaMap {
  const list = cleanGroups(map.groups).filter((g) => g.id !== groupId);
  const hadMeta = list.length !== cleanGroups(map.groups).length;
  let changed = hadMeta;
  const nodes = map.nodes.map((n) => {
    if (n.cluster !== groupId) return n;
    changed = true;
    const copy = { ...n };
    delete copy.cluster;
    return copy;
  });
  if (!changed) return map;
  const out: EnramadaMap = { ...map, nodes };
  if (list.length > 0) out.groups = list;
  else delete out.groups;
  return out;
}

/** Aplica/quita énfasis al marco del grupo. */
export function setGroupEffect(map: EnramadaMap, groupId: string, effect: EnramadaEmphasis | null | undefined): EnramadaMap {
  const cur = groupById(map, groupId);
  if (!cur) return map;
  const next: EnramadaGroup = { ...cur };
  const clean = cleanEmphasis(effect);
  if (clean) next.effect = clean;
  else delete next.effect;
  return setGroupMeta(map, next);
}

/** Pliega/despliega un grupo (oculta o muestra sus nodos). */
export function toggleGroupCollapsed(map: EnramadaMap, groupId: string): EnramadaMap {
  const cur = groupById(map, groupId);
  if (!cur) return map;
  const next: EnramadaGroup = { ...cur };
  if (cur.collapsed === true) delete next.collapsed;
  else next.collapsed = true;
  return setGroupMeta(map, next);
}

/** Aplica (o quita con null) el énfasis escénico a un conjunto de nodos en UN changeset. */
export function setNodeEmphasis(map: EnramadaMap, ids: readonly string[], emphasis: EnramadaEmphasis | null | undefined): EnramadaMap {
  const set = new Set(ids);
  const clean = cleanEmphasis(emphasis);
  let changed = false;
  const nodes = map.nodes.map((n) => {
    if (!set.has(n.id)) return n;
    if (clean) {
      if (n.emphasis === clean) return n;
      changed = true;
      return { ...n, emphasis: clean };
    }
    if (n.emphasis === undefined) return n;
    changed = true;
    const copy = { ...n };
    delete copy.emphasis;
    return copy;
  });
  return changed ? { ...map, nodes } : map;
}

/** Asigna (o quita con null) la agrupación visual `cluster` a un conjunto de nodos. */
export function setNodeCluster(map: EnramadaMap, ids: readonly string[], cluster: string | null | undefined): EnramadaMap {
  const set = new Set(ids);
  const clean = cleanCluster(cluster);
  let changed = false;
  const nodes = map.nodes.map((n) => {
    if (!set.has(n.id)) return n;
    if (clean) {
      if (n.cluster === clean) return n;
      changed = true;
      return { ...n, cluster: clean };
    }
    if (n.cluster === undefined) return n;
    changed = true;
    const copy = { ...n };
    delete copy.cluster;
    return copy;
  });
  return changed ? { ...map, nodes } : map;
}

/** Fija o quita (null) el efecto especial de revelado de un nodo (al quitarlo también quita effectMs). */
export function setNodeEffect(map: EnramadaMap, id: string, effect: EnramadaEffectId | null | undefined): EnramadaMap {
  const clean = isEnramadaEffect(effect) ? effect : undefined;
  let changed = false;
  const nodes = map.nodes.map((n) => {
    if (n.id !== id) return n;
    if (clean) {
      if (n.effect === clean) return n;
      changed = true;
      return { ...n, effect: clean };
    }
    if (n.effect === undefined && n.effectMs === undefined) return n;
    changed = true;
    const copy = { ...n };
    delete copy.effect;
    delete copy.effectMs;
    return copy;
  });
  return changed ? { ...map, nodes } : map;
}

/** Fija (ms, 500..4000) o quita (null/undefined/inválido) la duración del efecto de un nodo. */
export function setNodeEffectMs(map: EnramadaMap, id: string, ms: number | null | undefined): EnramadaMap {
  const clean = typeof ms === "number" && Number.isFinite(ms)
    ? Math.round(clamp(ms, ENRAMADA_EFFECT_MS_MIN, ENRAMADA_EFFECT_MS_MAX))
    : undefined;
  let changed = false;
  const nodes = map.nodes.map((n) => {
    if (n.id !== id) return n;
    if (clean === undefined) {
      if (n.effectMs === undefined) return n;
      changed = true;
      const copy = { ...n };
      delete copy.effectMs;
      return copy;
    }
    if (n.effectMs === clean) return n;
    changed = true;
    return { ...n, effectMs: clean };
  });
  return changed ? { ...map, nodes } : map;
}

/** Fija, actualiza o quita (null) el SmartArt de un nodo en un solo changeset. */
export function setNodeSmartArt(map: EnramadaMap, id: string, art: SmartArt | null | undefined): EnramadaMap {
  const node = nodeById(map, id);
  if (!node) return map;
  const clean = art ? cleanSmartArt(art) : undefined;
  const prev = node.smartArt ? JSON.stringify(cleanSmartArt(node.smartArt) ?? null) : null;
  const nextKey = clean ? JSON.stringify(clean) : null;
  if (prev === nextKey) return map;
  return {
    ...map,
    nodes: map.nodes.map((n) => {
      if (n.id !== id) return n;
      const copy = { ...n };
      if (clean) copy.smartArt = clean;
      else delete copy.smartArt;
      return copy;
    }),
  };
}

/** Fija, actualiza o quita (null) el Tablero analítico de un nodo en un solo changeset. */
export function setNodeTablero(map: EnramadaMap, id: string, tab: Tablero | null | undefined): EnramadaMap {
  const node = nodeById(map, id);
  if (!node) return map;
  const clean = tab ? cleanTablero(tab) : undefined;
  const prev = node.tablero ? JSON.stringify(cleanTablero(node.tablero) ?? null) : null;
  const nextKey = clean ? JSON.stringify(clean) : null;
  if (prev === nextKey) return map;
  return {
    ...map,
    nodes: map.nodes.map((n) => {
      if (n.id !== id) return n;
      const copy = { ...n };
      if (clean) copy.tablero = clean;
      else delete copy.tablero;
      return copy;
    }),
  };
}


/** Renombra (recorta a 200; vacío o sin cambios devuelve el mismo mapa). */
export function renameNode(map: EnramadaMap, id: string, title: string): EnramadaMap {
  const clean = cleanEnramadaTitle(title);
  if (!clean) return map;
  const node = nodeById(map, id);
  if (!node || node.title === clean) return map;
  return { ...map, nodes: map.nodes.map((n) => (n.id === id ? { ...n, title: clean } : n)) };
}

/** Nota opcional de un nodo (vacía la quita). */
export function setNodeNote(map: EnramadaMap, id: string, note: string): EnramadaMap {
  const clean = cleanEnramadaNote(note);
  const node = nodeById(map, id);
  if (!node) return map;
  if ((node.note ?? "") === clean) return map;
  return {
    ...map,
    nodes: map.nodes.map((n) => {
      if (n.id !== id) return n;
      const next = { ...n };
      if (clean) next.note = clean;
      else delete next.note;
      return next;
    }),
  };
}

/** Nota rica HTML saneada + texto plano derivado en note (≤ ENRAMADA_MAX_NOTE). */
export function setNodeRichNote(map: EnramadaMap, id: string, html: string): EnramadaMap {
  const rich = sanitizeRichHtml(html);
  const plain = cleanEnramadaNote(htmlToPlain(rich));
  const node = nodeById(map, id);
  if (!node) return map;
  if ((node.richNote ?? "") === rich && (node.note ?? "") === plain) return map;
  return { ...map, nodes: map.nodes.map((n) => { if (n.id !== id) return n; const next = { ...n }; if (rich) next.richNote = rich; else delete next.richNote; if (plain) next.note = plain; else delete next.note; return next; }) };
}

/** Notas del ponente (opcional; vacía la quita). Solo se ven en modo presentador. */
export function setNodePresenterNote(map: EnramadaMap, id: string, text: string): EnramadaMap {
  const clean = cleanEnramadaNote(text);
  const node = nodeById(map, id);
  if (!node) return map;
  if ((node.presenterNote ?? "") === clean) return map;
  return {
    ...map,
    nodes: map.nodes.map((n) => {
      if (n.id !== id) return n;
      const next = { ...n };
      if (clean) next.presenterNote = clean;
      else delete next.presenterNote;
      return next;
    }),
  };
}

/** Borra el subárbol de `id` (la raíz no se borra: null). */
export function deleteSubtree(map: EnramadaMap, id: string): EnramadaMap | null {
  const root = rootOf(map);
  if (!root || id === root.id) return null;
  if (!nodeById(map, id)) return null;
  const doomed = new Set<string>([id]);
  let grew = true;
  while (grew) {
    grew = false;
    for (const n of map.nodes) {
      if (n.parentId && doomed.has(n.parentId) && !doomed.has(n.id)) {
        doomed.add(n.id);
        grew = true;
      }
    }
  }
  return pruneRelationshipsFor({ ...map, nodes: map.nodes.filter((n) => !doomed.has(n.id)) }, doomed);
}

/** Borra el subárbol de `id` y poda las relaciones cruzadas y el análisis IA
 *  que toquen cualquier nodo eliminado (si no queda nada, quita el campo). */
function pruneRelationshipsFor(map: EnramadaMap, doomed: ReadonlySet<string>): EnramadaMap {
  let next: EnramadaMap = map;
  let changed = false;
  const rels = map.relationships;
  if (Array.isArray(rels) && rels.length > 0) {
    const kept = rels.filter((r) => isRec(r) && !doomed.has(r.from) && !doomed.has(r.to));
    if (kept.length !== rels.length) {
      next = { ...next };
      changed = true;
      if (kept.length === 0) delete next.relationships;
      else next.relationships = kept;
    }
  }
  if (map.analysis) {
    const alive = map.nodes.filter((n) => !doomed.has(n.id)).map((n) => n.id);
    const pruned = pruneEnramadaAnalysis(map.analysis, alive);
    if (!sameEnramadaAnalysis(pruned, map.analysis)) {
      if (!changed) {
        next = { ...next };
        changed = true;
      }
      if (pruned) next.analysis = pruned;
      else delete next.analysis;
    }
  }
  return changed ? next : map;
}

/** Mueve un nodo a (x,y) en coords de mundo (redondeo 0.1, clamp sano). */
export function moveNode(map: EnramadaMap, id: string, x: number, y: number): EnramadaMap {
  if (!Number.isFinite(x) || !Number.isFinite(y)) return map;
  const nx = round1(clamp(x, -WORLD_LIMIT, WORLD_LIMIT));
  const ny = round1(clamp(y, -WORLD_LIMIT, WORLD_LIMIT));
  const node = nodeById(map, id);
  if (!node) return map;
  if (node.x === nx && node.y === ny) return map;
  return { ...map, nodes: map.nodes.map((n) => (n.id === id ? { ...n, x: nx, y: ny } : n)) };
}

/**
 * Desplaza en UN paso todos los nodos de `ids` por el mismo delta (dx, dy) en
 * coords de mundo (redondeo 0.1, clamp sano). Los ids inexistentes o repetidos
 * se ignoran; si nada cambia devuelve el mismo mapa. No toca parentId ni el
 * orden: es el gesto de arrastrar un grupo seleccionado. No muta `map`.
 */
export function moveNodesBy(
  map: EnramadaMap,
  ids: Iterable<string>,
  dx: number,
  dy: number,
): EnramadaMap {
  if (!Number.isFinite(dx) || !Number.isFinite(dy)) return map;
  const set = ids instanceof Set ? ids : new Set(ids);
  if (set.size === 0) return map;
  let changed = false;
  const nodes = map.nodes.map((n) => {
    if (!set.has(n.id)) return n;
    const nx = round1(clamp(n.x + dx, -WORLD_LIMIT, WORLD_LIMIT));
    const ny = round1(clamp(n.y + dy, -WORLD_LIMIT, WORLD_LIMIT));
    if (nx === n.x && ny === n.y) return n;
    changed = true;
    return { ...n, x: nx, y: ny };
  });
  return changed ? { ...map, nodes } : map;
}

/** Cambia el estilo del nodo (pod | card). */
export function setNodeStyle(map: EnramadaMap, id: string, style: EnramadaNodeStyle): EnramadaMap {
  if (!isEnramadaStyle(style)) return map;
  const node = nodeById(map, id);
  if (!node || node.style === style) return map;
  return { ...map, nodes: map.nodes.map((n) => (n.id === id ? { ...n, style } : n)) };
}

/** Aplica un estilo a todo el subárbol de `id` (incluido él) en UN paso. */
export function setSubtreeStyle(map: EnramadaMap, id: string, style: EnramadaNodeStyle): EnramadaMap {
  if (!isEnramadaStyle(style)) return map;
  if (!nodeById(map, id)) return map;
  const ids = subtreeIds(map, id);
  let changed = false;
  const nodes = map.nodes.map((n) => {
    if (!ids.has(n.id) || n.style === style) return n;
    changed = true;
    return { ...n, style };
  });
  return changed ? { ...map, nodes } : map;
}

/** Fija (o quita, con null) el estilo de nexo del nodo hacia su padre. La
 *  raíz no tiene arista entrante: se ignora. */
export function setNodeLink(map: EnramadaMap, id: string, link: EnramadaLink | null): EnramadaMap {
  const root = rootOf(map);
  const node = nodeById(map, id);
  if (!node || !root || node.id === root.id) return map;
  if (link !== null && !isEnramadaLink(link)) return map;
  if ((node.link ?? null) === link) return map;
  return {
    ...map,
    nodes: map.nodes.map((n) => {
      if (n.id !== id) return n;
      const next = { ...n };
      if (link === null) delete next.link;
      else next.link = link;
      return next;
    }),
  };
}

/** Aplica el MISMO tipo de enlace en cascada desde `sourceId` hacia abajo:
 *  el nodo fuente y todos sus descendientes (si es la raíz o falta, todo el
 *  modelo). Los nodos fuera de esa rama no cambian. Inmutable. */
export function setLinksCascade(map: EnramadaMap, sourceId: string | null | undefined, link: EnramadaLink): EnramadaMap {
  if (!isEnramadaLink(link)) return map;
  const root = rootOf(map);
  const src = sourceId ? nodeById(map, sourceId) : null;
  let targets: Set<string>;
  if (src && root && src.id !== root.id) {
    /* Hacia abajo puro: hijos y descendencia; nunca el nexo padre→src. */
    targets = new Set(subtreeIds(map, src.id));
    targets.delete(src.id);
  } else {
    targets = new Set<string>();
    for (const n of map.nodes) {
      if (n.parentId !== null && (!root || n.id !== root.id)) targets.add(n.id);
    }
  }
  let changed = false;
  const nodes = map.nodes.map((n) => {
    if (!targets.has(n.id) || n.parentId === null) return n;
    if (n.link === link) return n;
    changed = true;
    return { ...n, link };
  });
  return changed ? { ...map, nodes } : map;
}

/** Aplica `link` EXACTAMENTE a los nodos `ids` (nunca a la raíz ni a nodos sin
 *  padre) en UN paso; cualquier otro nodo queda intacto. Inmutable. */
export function setNodeLinks(map: EnramadaMap, ids: Iterable<string>, link: EnramadaLink): EnramadaMap {
  if (!isEnramadaLink(link)) return map;
  const root = rootOf(map);
  const targets = new Set<string>(ids);
  if (targets.size === 0) return map;
  let changed = false;
  const nodes = map.nodes.map((n) => {
    if (!targets.has(n.id) || n.parentId === null || (root && n.id === root.id)) return n;
    if (n.link === link) return n;
    changed = true;
    return { ...n, link };
  });
  return changed ? { ...map, nodes } : map;
}

/** Ámbito de un cambio de tipo de nexo: aristas seleccionadas, hijos y
 *  descendencia de los nodos seleccionados, o todo el mapa. */
export type LinkSelectionScope = "edges" | "descendants" | "all";

/** Nodos objetivo de un cambio de tipo de nexo según la selección actual:
 *  - `edgeIds` (aristas seleccionadas = nodos hijos): SOLO esos nodos.
 *  - `nodeIds` seleccionados: unión de sus descendientes, excluyendo el nexo
 *    entrante de cada nodo seleccionado; si alguno es la raíz, todo el modelo.
 *  - sin selección: todo el modelo (todos los nexos no raíz).
 *  Devuelve el ámbito y los ids en el orden del documento. Puro. */
export function linkTargetsForSelection(
  map: EnramadaMap,
  edgeIds: readonly string[] | null | undefined,
  nodeIds: readonly string[] | null | undefined,
): { scope: LinkSelectionScope; ids: string[] } {
  const root = rootOf(map);
  const rootId = root?.id ?? null;
  const valid = new Set(map.nodes.map((n) => n.id));
  const allTargets = (): string[] =>
    map.nodes.filter((n) => n.parentId !== null && n.id !== rootId).map((n) => n.id);
  const edgeSet = new Set<string>();
  for (const raw of edgeIds ?? []) {
    if (typeof raw !== "string" || edgeSet.has(raw) || !valid.has(raw)) continue;
    const n = nodeById(map, raw);
    if (!n || n.parentId === null || n.id === rootId) continue;
    if (!nodeById(map, n.parentId)) continue;
    edgeSet.add(raw);
  }
  if (edgeSet.size > 0) {
    return { scope: "edges", ids: map.nodes.filter((n) => edgeSet.has(n.id)).map((n) => n.id) };
  }
  const nodesSel: string[] = [];
  const seenSel = new Set<string>();
  for (const raw of nodeIds ?? []) {
    if (typeof raw !== "string" || seenSel.has(raw) || !valid.has(raw)) continue;
    seenSel.add(raw);
    nodesSel.push(raw);
  }
  if (nodesSel.length === 0 || (rootId && nodesSel.includes(rootId))) {
    return { scope: "all", ids: allTargets() };
  }
  const selectedSet = new Set(nodesSel);
  const targetSet = new Set<string>();
  for (const id of nodesSel) {
    for (const sid of subtreeIds(map, id)) {
      if (sid === id || selectedSet.has(sid)) continue;
      const n = nodeById(map, sid);
      if (n && n.parentId !== null && n.id !== rootId) targetSet.add(sid);
    }
  }
  return { scope: "descendants", ids: map.nodes.filter((n) => targetSet.has(n.id)).map((n) => n.id) };
}

/** Fija (o quita, con null o "auto") el trazado de la línea del nexo hacia el
 *  padre. La raíz no tiene arista entrante: se ignora. "auto" nunca se guarda
 *  (equivale a ausente); un valor inválido no cambia el mapa. Inmutable. */
export function setNodeRoute(map: EnramadaMap, id: string, route: EnramadaRoute | null): EnramadaMap {
  const root = rootOf(map);
  const node = nodeById(map, id);
  if (!node || !root || node.id === root.id) return map;
  let clean: EnramadaRoute | undefined;
  if (route !== null && route !== "auto") {
    if (!isEnramadaRoute(route)) return map;
    clean = route;
  }
  const cur = edgeRouteOf(node) ?? undefined;
  if (cur === clean) return map;
  return patchNode(map, id, (next) => {
    if (clean) next.route = clean;
    else delete next.route;
  });
}

/** Aplica un trazado en cascada: al nodo `sourceId` y todos sus descendientes
 *  (su arista entrante y las de su rama). Si la fuente es la raíz (o no hay
 *  fuente), se aplica a todo el modelo (todas las aristas no raíz). "auto"
 *  limpia el trazado propio. Inmutable: devuelve el mismo mapa si nada cambia. */
export function setRouteCascade(map: EnramadaMap, sourceId: string | null | undefined, route: EnramadaRoute): EnramadaMap {
  if (!isEnramadaRoute(route)) return map;
  const root = rootOf(map);
  if (!root) return map;
  const clean = route === "auto" ? undefined : route;
  const src = sourceId ? nodeById(map, sourceId) : null;
  let targets: Set<string>;
  if (src && src.id !== root.id) {
    /* Hacia abajo puro: hijos y descendencia; nunca el nexo padre→src. */
    targets = new Set(subtreeIds(map, src.id));
    targets.delete(src.id);
  } else {
    targets = new Set<string>();
    for (const n of map.nodes) {
      if (n.parentId !== null && n.id !== root.id) targets.add(n.id);
    }
  }
  let changed = false;
  const nodes = map.nodes.map((n) => {
    if (!targets.has(n.id) || n.parentId === null) return n;
    const cur = edgeRouteOf(n) ?? undefined;
    if (cur === clean) return n;
    changed = true;
    const next = { ...n };
    if (clean) next.route = clean;
    else delete next.route;
    return next;
  });
  return changed ? { ...map, nodes } : map;
}

/** Fija (o quita, con null) el ancho (px) del nexo hacia el padre. La raíz no
 *  tiene arista entrante: se ignora. Tolerante: NaN no cambia, se acota. */
export function setNodeWidth(map: EnramadaMap, id: string, width: number | null): EnramadaMap {
  const root = rootOf(map);
  const node = nodeById(map, id);
  if (!node || !root || node.id === root.id) return map;
  let clean: number | undefined;
  if (width !== null) {
    if (!Number.isFinite(width)) return map;
    const next = Math.round(width * 10) / 10;
    clean = clamp(next, ENRAMADA_MIN_EDGE_WIDTH, ENRAMADA_MAX_EDGE_WIDTH);
  }
  if (node.width === clean) return map;
  return {
    ...map,
    nodes: map.nodes.map((n) => {
      if (n.id !== id) return n;
      const next = { ...n };
      if (clean === undefined) delete next.width;
      else next.width = clean;
      return next;
    }),
  };
}

/** Fija (o quita, con null) el ANCHO (px) de la CAJA del nodo (`boxWidth`,
 *  88..720, redondeado a 0.1). Vale para cualquier nodo, raíz incluida; `null`
 *  vuelve al ancho automático. Tolerante: NaN no cambia. Inmutable. */
export function setNodeBoxWidth(map: EnramadaMap, id: string, width: number | null): EnramadaMap {
  const node = nodeById(map, id);
  if (!node) return map;
  let clean: number | undefined;
  if (width !== null) {
    if (!Number.isFinite(width)) return map;
    clean = round1(clamp(width, ENRAMADA_MIN_BOX_WIDTH, ENRAMADA_MAX_BOX_WIDTH));
  }
  if (node.boxWidth === clean) return map;
  return {
    ...map,
    nodes: map.nodes.map((n) => {
      if (n.id !== id) return n;
      const next = { ...n };
      if (clean === undefined) delete next.boxWidth;
      else next.boxWidth = clean;
      return next;
    }),
  };
}





export function setNodeBoxHeight(map: EnramadaMap, id: string, height: number | null): EnramadaMap {
  const node = nodeById(map, id);
  if (!node) return map;
  let clean: number | undefined;
  if (height !== null) {
    if (!Number.isFinite(height)) return map;
    clean = cleanEnramadaBoxHeight(height, enramadaMinBoxHeight(node));
  }
  if (node.boxHeight === clean) return map;
  return {
    ...map,
    nodes: map.nodes.map((n) => {
      if (n.id !== id) return n;
      const next = { ...n };
      if (clean === undefined) delete next.boxHeight;
      else next.boxHeight = clean;
      return next;
    }),
  };
}

/** Fija (o quita, con null) el nº de nudos/jorobas (0..6) del nexo hacia el
 *  padre. La raíz no tiene arista entrante: se ignora. */
export function setNodeKnots(map: EnramadaMap, id: string, knots: number | null): EnramadaMap {
  const root = rootOf(map);
  const node = nodeById(map, id);
  if (!node || !root || node.id === root.id) return map;
  let clean: number | undefined;
  if (knots !== null) {
    if (!Number.isFinite(knots)) return map;
    clean = Math.round(clamp(knots, 0, ENRAMADA_MAX_KNOTS));
  }
  if (node.knots === clean) return map;
  return {
    ...map,
    nodes: map.nodes.map((n) => {
      if (n.id !== id) return n;
      const next = { ...n };
      if (clean === undefined) delete next.knots;
      else next.knots = clean;
      return next;
    }),
  };
}

/** Fija (o quita, con null/"") el texto semántico del nexo hacia el padre
 *  (p. ej. "causa", "incluye"; ≤ 60, una línea, texto plano). Sincroniza
 *  `linkTextGraphic.text` si hay gráfico (vaciar quita el gráfico). La raíz no
 *  tiene arista entrante: se ignora. Inmutable: mismo mapa si no cambia. */
export function setNodeLinkText(map: EnramadaMap, id: string, text: string | null): EnramadaMap {
  const root = rootOf(map);
  const node = nodeById(map, id);
  if (!node || !root || node.id === root.id) return map;
  let clean: string | undefined;
  if (text !== null) {
    if (typeof text !== "string") return map;
    clean = cleanEnramadaLinkText(text);
  }
  const curG = cleanLinkTextGraphic(node.linkTextGraphic);
  if ((node.linkText ?? undefined) === clean && (!curG || curG.text === clean)) return map;
  return patchNode(map, id, (next) => {
    if (clean) next.linkText = clean;
    else delete next.linkText;
    const g = cleanLinkTextGraphic(next.linkTextGraphic);
    if (g) {
      if (clean) {
        if (g.text !== clean) next.linkTextGraphic = { ...g, text: clean, colors: { ...g.colors } };
      } else {
        delete next.linkTextGraphic;
      }
    }
  });
}

/** Fija (o quita, con null) el acabado clásico del texto del nexo
 *  ("none" | "auto" | id de estilo). Elegir acabado clásico (o Normal con null)
 *  quita `linkTextGraphic` y conserva el texto. La raíz se ignora. Inmutable. */
export function setNodeLinkTextArt(map: EnramadaMap, id: string, art: EnramadaLinkTextArt | null): EnramadaMap {
  const root = rootOf(map);
  const node = nodeById(map, id);
  if (!node || !root || node.id === root.id) return map;
  let clean: EnramadaLinkTextArt | undefined;
  if (art !== null) {
    clean = cleanEnramadaLinkTextArt(art);
    if (!clean) return map;
  }
  if ((node.linkTextArt ?? undefined) === clean && node.linkTextGraphic === undefined) return map;
  return patchNode(map, id, (next) => {
    if (clean) next.linkTextArt = clean;
    else delete next.linkTextArt;
    if (next.linkTextGraphic !== undefined) delete next.linkTextGraphic;
  });
}

/** Fija (o quita, con null) la POSICIÓN manual del rótulo del nexo hacia el
 *  padre: fracción 0..1 por longitud de arco (`linkTextT`, redondeada a 4
 *  decimales y limitada a [0,1]). `null` restablece la posición automática.
 *  La raíz no tiene arista entrante: se ignora. Inmutable: mismo mapa si no
 *  cambia. */
export function setNodeLinkTextT(map: EnramadaMap, id: string, t: number | null): EnramadaMap {
  const root = rootOf(map);
  const node = nodeById(map, id);
  if (!node || !root || node.id === root.id) return map;
  let clean: number | undefined;
  if (t !== null) {
    if (typeof t !== "number" || !Number.isFinite(t)) return map;
    clean = cleanEnramadaLinkTextT(t);
  }
  if ((node.linkTextT ?? undefined) === clean) return map;
  return patchNode(map, id, (next) => {
    if (clean !== undefined) next.linkTextT = clean;
    else delete next.linkTextT;
  });
}

/** Fija (o quita con `null` = Auto) el TAMAÑO explícito del texto del nexo en px
 *  (`linkTextSize`, entero 8..48). La raíz no tiene nexo entrante: se ignora.
 *  Inmutable: devuelve el mismo mapa si nada cambia o el valor no es válido. */
export function setNodeLinkTextSize(map: EnramadaMap, id: string, size: number | null): EnramadaMap {
  const root = rootOf(map);
  const node = nodeById(map, id);
  if (!node || !root || node.id === root.id) return map;
  let clean: number | undefined;
  if (size !== null) {
    clean = cleanEnramadaLinkTextSize(size);
    if (clean === undefined) return map;
  }
  if ((node.linkTextSize ?? undefined) === clean) return map;
  return patchNode(map, id, (next) => {
    if (clean !== undefined) next.linkTextSize = clean;
    else delete next.linkTextSize;
  });
}

/** Fija (o quita con `null`) el modo de rótulo del nexo (`linkTextMode`: "badge" | "organico"). La raíz se ignora. Inmutable. */
export function setNodeLinkTextMode(
  map: EnramadaMap,
  id: string,
  mode: EnramadaLinkTextMode | null,
): EnramadaMap {
  const root = rootOf(map);
  const node = nodeById(map, id);
  if (!node || !root || node.id === root.id) return map;
  const clean = mode === null ? undefined : cleanEnramadaLinkTextMode(mode);
  if (mode !== null && !clean) return map;
  if ((node.linkTextMode ?? undefined) === clean) return map;
  return patchNode(map, id, (next) => {
    if (clean) next.linkTextMode = clean;
    else delete next.linkTextMode;
  });
}

/** Fija (o quita con `null`) el TextArt del TÍTULO del nodo (`titleTextArt`). Inmutable. */
export function setNodeTitleTextArt(
  map: EnramadaMap,
  id: string,
  art: TitleTextArt | null,
): EnramadaMap {
  const node = nodeById(map, id);
  if (!node) return map;
  const clean = art === null ? undefined : cleanTitleTextArt(art);
  if (art !== null && !clean) return map;
  const cur = cleanTitleTextArt(node.titleTextArt);
  if (JSON.stringify(cur ?? null) === JSON.stringify(clean ?? null)) return map;
  return patchNode(map, id, (next) => {
    if (clean) next.titleTextArt = { ...clean };
    else delete next.titleTextArt;
  });
}

/** Fija (o quita, con `null`) el TextArt gráfico del Hub en el nexo. Al ponerlo
 *  sincroniza `linkText` con su texto, quita el acabado clásico `linkTextArt` y
 *  fija `linkTextLayout: "plate"` si no había modo elegido. Al quitarlo conserva
 *  `linkText` (si vuelve a Curva o conserva el modo explícito `"curve"`). La
 *  raíz se ignora. Inmutable: mismo mapa si no cambia. */
export function setNodeLinkTextGraphic(
  map: EnramadaMap,
  id: string,
  graphic: EnramadaTextArt | null,
): EnramadaMap {
  const root = rootOf(map);
  const node = nodeById(map, id);
  if (!node || !root || node.id === root.id) return map;
  const g = graphic === null ? undefined : cleanLinkTextGraphic(graphic);
  if (graphic !== null && !g) return map;
  const nextLayout = g ? (node.linkTextLayout ?? "plate") : node.linkTextLayout === "curve" ? "curve" : undefined;
  if (
    sameLinkTextGraphic(node.linkTextGraphic, g) &&
    (node.linkTextLayout ?? undefined) === nextLayout &&
    (!g || (node.linkText === g.text && node.linkTextArt === undefined))
  ) {
    return map;
  }
  return patchNode(map, id, (next) => {
    if (g) {
      next.linkTextGraphic = { ...g, colors: { ...g.colors } };
      next.linkText = g.text;
      delete next.linkTextArt;
      next.linkTextLayout = nextLayout ?? "plate";
    } else {
      if (next.linkTextGraphic !== undefined) delete next.linkTextGraphic;
      if (nextLayout) next.linkTextLayout = nextLayout;
      else delete next.linkTextLayout;
    }
  });
}

/** Fija el modo de adaptación del rótulo de nexo (`"curve"` | `"plate"`, `null`
 *  = defecto según haya gráfico o no). La raíz se ignora. Inmutable. */
export function setNodeLinkTextLayout(
  map: EnramadaMap,
  id: string,
  layout: EnramadaLinkTextLayout | null,
): EnramadaMap {
  const root = rootOf(map);
  const node = nodeById(map, id);
  if (!node || !root || node.id === root.id) return map;
  const clean = layout === null ? undefined : cleanEnramadaLinkTextLayout(layout);
  if (layout !== null && !clean) return map;
  const cur = cleanEnramadaLinkTextLayout(node.linkTextLayout);
  if (cur === clean) return map;
  return patchNode(map, id, (next) => {
    if (clean) next.linkTextLayout = clean;
    else delete next.linkTextLayout;
  });
}

/** Aplica el MISMO acabado de texto de nexo en cascada desde `sourceId` hacia
 *  abajo (hijos y descendencia; nunca el nexo padre→source; la raíz o ausente
 *  = todos los nodos no raíz). `null` limpia el acabado propio. Inmutable. */
export function setLinkTextArtCascade(
  map: EnramadaMap,
  sourceId: string | null | undefined,
  art: EnramadaLinkTextArt | null,
): EnramadaMap {
  let clean: EnramadaLinkTextArt | undefined;
  if (art !== null) {
    clean = cleanEnramadaLinkTextArt(art);
    if (!clean) return map;
  }
  const root = rootOf(map);
  const src = sourceId ? nodeById(map, sourceId) : null;
  let targets: Set<string>;
  if (src && root && src.id !== root.id) {
    targets = new Set(subtreeIds(map, src.id));
    targets.delete(src.id);
  } else {
    targets = new Set<string>();
    for (const n of map.nodes) {
      if (n.parentId !== null && (!root || n.id !== root.id)) targets.add(n.id);
    }
  }
  let changed = false;
  const nodes = map.nodes.map((n) => {
    if (!targets.has(n.id) || n.parentId === null) return n;
    if ((n.linkTextArt ?? undefined) === clean && n.linkTextGraphic === undefined) return n;
    changed = true;
    const next = { ...n };
    if (clean) next.linkTextArt = clean;
    else delete next.linkTextArt;
    if (next.linkTextGraphic !== undefined) delete next.linkTextGraphic;
    return next;
  });
  return changed ? { ...map, nodes } : map;
}

/** Aplica el MISMO tamaño de texto de nexo (`linkTextSize`, px 8..48 o `null` = Auto)
 *  en cascada HACIA ABAJO desde `sourceId`: sólo hijos y descendencia
 *  (`subtree(X) - X`, nunca el nexo entrante de `sourceId` ni el padre). La raíz o
 *  `sourceId` ausente = todos los nodos no raíz. Inmutable. */
export function setLinkTextSizeCascade(
  map: EnramadaMap,
  sourceId: string | null | undefined,
  size: number | null,
): EnramadaMap {
  let clean: number | undefined;
  if (size !== null) {
    clean = cleanEnramadaLinkTextSize(size);
    if (clean === undefined) return map;
  }
  const root = rootOf(map);
  const src = sourceId ? nodeById(map, sourceId) : null;
  let targets: Set<string>;
  if (src && root && src.id !== root.id) {
    targets = new Set(subtreeIds(map, src.id));
    targets.delete(src.id);
  } else {
    targets = new Set<string>();
    for (const n of map.nodes) {
      if (n.parentId !== null && (!root || n.id !== root.id)) targets.add(n.id);
    }
  }
  let changed = false;
  const nodes = map.nodes.map((n) => {
    if (!targets.has(n.id) || n.parentId === null) return n;
    if ((n.linkTextSize ?? undefined) === clean) return n;
    changed = true;
    const next = { ...n };
    if (clean !== undefined) next.linkTextSize = clean;
    else delete next.linkTextSize;
    return next;
  });
  return changed ? { ...map, nodes } : map;
}

/** Aplica el MISMO TextArt gráfico de nexo (y modo Curva/Placa) en cascada
 *  HACIA ABAJO desde `sourceId`: solo nexos de hijos y descendencia
 *  (`subtree(X) - X`, nunca el nexo entrante de `sourceId` ni la raíz; raíz o
 *  `sourceId` ausente = todos los nodos no raíz). Cada descendiente conserva su
 *  propio `linkText` si lo tiene (si está vacío recibe el texto de `graphic`),
 *  fija `linkText` sincronizado, quita el acabado clásico `linkTextArt` y usa
 *  `linkTextLayout` (`"plate"` por defecto). Inmutable: mismo mapa si no cambia. */
export function setLinkTextGraphicCascade(
  map: EnramadaMap,
  sourceId: string | null | undefined,
  graphic: EnramadaTextArt,
  layout?: EnramadaLinkTextLayout | null,
): EnramadaMap {
  const cleanG = cleanLinkTextGraphic(graphic);
  if (!cleanG) return map;
  const cleanLayout = layout != null ? cleanEnramadaLinkTextLayout(layout) : undefined;
  if (layout != null && !cleanLayout) return map;
  const root = rootOf(map);
  const src = sourceId ? nodeById(map, sourceId) : null;
  let targets: Set<string>;
  if (src && root && src.id !== root.id) {
    targets = new Set(subtreeIds(map, src.id));
    targets.delete(src.id);
  } else {
    targets = new Set<string>();
    for (const n of map.nodes) {
      if (n.parentId !== null && (!root || n.id !== root.id)) targets.add(n.id);
    }
  }
  const mode: EnramadaLinkTextLayout = cleanLayout ?? "plate";
  let changed = false;
  const nodes = map.nodes.map((n) => {
    if (!targets.has(n.id) || n.parentId === null) return n;
    const ownText = cleanEnramadaLinkText(n.linkText);
    const nextG: EnramadaTextArt = { ...cleanG, text: ownText ?? cleanG.text, colors: { ...cleanG.colors } };
    if (
      sameLinkTextGraphic(n.linkTextGraphic, nextG) &&
      n.linkTextArt === undefined &&
      n.linkText === nextG.text &&
      (cleanEnramadaLinkTextLayout(n.linkTextLayout) ?? "plate") === mode
    ) {
      return n;
    }
    changed = true;
    const next = { ...n };
    next.linkTextGraphic = nextG;
    next.linkText = nextG.text;
    delete next.linkTextArt;
    next.linkTextLayout = mode;
    return next;
  });
  return changed ? { ...map, nodes } : map;
}

/** Parche inmutable de un nodo (copia su nodo y aplica `patch`). */
function patchNode(map: EnramadaMap, id: string, patch: (next: EnramadaNode) => void): EnramadaMap {
  return {
    ...map,
    nodes: map.nodes.map((n) => {
      if (n.id !== id) return n;
      const next = { ...n };
      patch(next);
      return next;
    }),
  };
}

/** Fija (o quita, con null) la marca/icono ligero del nodo. */
export function setNodeIcon(map: EnramadaMap, id: string, icon: EnramadaIcon | null): EnramadaMap {
  const node = nodeById(map, id);
  if (!node) return map;
  if (icon !== null && !isEnramadaIcon(icon)) return map;
  if ((node.icon ?? null) === icon) return map;
  return patchNode(map, id, (next) => {
    if (icon === null) delete next.icon;
    else next.icon = icon;
  });
}

/** Fija (o quita, con null) el icono ilustrado del nodo (`iconArt`, id
 *  `coleccion/slug` de la biblioteca de `/iconos`); id inválido no cambia. */
export function setNodeIconArt(map: EnramadaMap, id: string, iconArt: string | null): EnramadaMap {
  const node = nodeById(map, id);
  if (!node) return map;
  if (iconArt !== null && !isIconArtId(iconArt)) return map;
  if ((node.iconArt ?? null) === iconArt) return map;
  return patchNode(map, id, (next) => {
    if (iconArt === null) delete next.iconArt;
    else next.iconArt = iconArt;
  });
}

/** Fija (o quita, con null) el color de acento del nodo; color inválido no cambia. */
export function setNodeColor(map: EnramadaMap, id: string, color: string | null): EnramadaMap {
  const node = nodeById(map, id);
  if (!node) return map;
  let clean: string | undefined;
  if (color !== null) {
    clean = cleanEnramadaColor(color);
    if (!clean) return map;
  }
  if (node.color === clean) return map;
  return patchNode(map, id, (next) => {
    if (clean) next.color = clean;
    else delete next.color;
  });
}

/** Fija (o quita, con null) el enlace del nodo; href inválido no cambia. */
export function setNodeHref(map: EnramadaMap, id: string, href: string | null): EnramadaMap {
  const node = nodeById(map, id);
  if (!node) return map;
  let clean: string | undefined;
  if (href !== null) {
    clean = cleanEnramadaHref(href);
    if (!clean) return map;
  }
  if (node.href === clean) return map;
  return patchNode(map, id, (next) => {
    if (clean) next.href = clean;
    else delete next.href;
  });
}

/** Fija (o quita, con null) el mapa `.enramada` enlazado del nodo; ruta inválida no cambia. */
export function setNodeMapFile(map: EnramadaMap, id: string, value: string | null): EnramadaMap {
  const node = nodeById(map, id);
  if (!node) return map;
  let clean: string | undefined;
  if (value !== null) {
    clean = cleanEnramadaMapFile(value);
    if (!clean) return map;
  }
  if (node.mapFile === clean) return map;
  return patchNode(map, id, (next) => {
    if (clean) next.mapFile = clean;
    else delete next.mapFile;
  });
}

/** Fija (o quita, con null/"" ) la etiqueta visible del mapa enlazado (`mapLabel`). */
export function setNodeMapLabel(map: EnramadaMap, id: string, value: string | null): EnramadaMap {
  const node = nodeById(map, id);
  if (!node) return map;
  let clean: string | undefined;
  if (value !== null) {
    if (typeof value !== "string") return map;
    clean = cleanEnramadaMapLabel(value);
  }
  if ((node.mapLabel ?? undefined) === clean) return map;
  return patchNode(map, id, (next) => {
    if (clean) next.mapLabel = clean;
    else delete next.mapLabel;
  });
}

/**
 * Fija la lista completa de adjuntos del nodo (inmutable): normaliza con
 * `cleanEnramadaAttachments` (tope 6, ids únicos, dataURL seguro o ruta local);
 * lista vacía/null quita el campo; si no cambia nada devuelve `map`.
 */
export function setNodeAttachments(
  map: EnramadaMap,
  id: string,
  attachments: readonly EnramadaAttachment[] | null | undefined,
): EnramadaMap {
  const node = nodeById(map, id);
  if (!node) return map;
  const clean = cleanEnramadaAttachments(attachments ?? []);
  const prev = node.attachments ?? [];
  if (JSON.stringify(prev) === JSON.stringify(clean)) return map;
  return patchNode(map, id, (next) => {
    if (clean.length > 0) next.attachments = clean;
    else delete next.attachments;
  });
}

/**
 * Añade un adjunto al nodo (inmutable y tolerante): si el nodo no existe, la
 * lista ya tiene 6 o el adjunto es inválido devuelve `map`; el id se respeta
 * si viene libre o se asigna uno nuevo (`att-<k>` / `<id>-<k>`).
 */
export function addNodeAttachment(map: EnramadaMap, id: string, att: unknown): EnramadaMap {
  const node = nodeById(map, id);
  if (!node) return map;
  const existing = node.attachments ?? [];
  if (existing.length >= ENRAMADA_MAX_ATTACHMENTS) return map;
  if (!isRec(att)) return map;
  const attId = allocAttachmentId(existing, typeof att.id === "string" ? att.id : undefined);
  const clean = normalizeAttachment(att, attId);
  if (!clean) return map;
  return patchNode(map, id, (next) => {
    next.attachments = [...existing, clean];
  });
}

/** Quita el adjunto `attachmentId` del nodo (inmutable); si era el último, elimina el campo. */
export function removeNodeAttachment(map: EnramadaMap, id: string, attachmentId: string): EnramadaMap {
  const node = nodeById(map, id);
  if (!node || !node.attachments || node.attachments.length === 0) return map;
  const target = typeof attachmentId === "string" ? attachmentId.trim() : "";
  if (!target) return map;
  const kept = node.attachments.filter((a) => a.id !== target);
  if (kept.length === node.attachments.length) return map;
  return patchNode(map, id, (next) => {
    if (kept.length > 0) next.attachments = kept;
    else delete next.attachments;
  });
}

/** Fija (o quita, con null) la imagen embebida del nodo; data URL inválida no cambia. */
export function setNodeImage(map: EnramadaMap, id: string, image: string | null): EnramadaMap {
  const node = nodeById(map, id);
  if (!node) return map;
  let clean: string | undefined;
  if (image !== null) {
    clean = cleanEnramadaImage(image);
    if (!clean) return map;
  }
  if (node.image === clean) return map;
  return patchNode(map, id, (next) => {
    if (clean) next.image = clean;
    else delete next.image;
  });
}

const MIRROR_MIME_RE = /^[a-z0-9][a-z0-9!#$&^_.+-]{0,60}\/[a-z0-9][a-z0-9!#$&^_.+-]{0,60}$/i;
















export function setNodeContent(
  map: EnramadaMap,
  id: string,
  blocks: NodeContentBlock[] | null | undefined,
): EnramadaMap {
  const node = nodeById(map, id);
  if (!node) return map;
  const canonical = blocks == null ? [] : normalizeNodeContent(blocks) ?? [];
  const current = contentBlocksOf(node);
  if (JSON.stringify(current) === JSON.stringify(canonical)) return map;
  const mirrors = legacyMirrorsFromContent(canonical);
  const legacyAttachments = mirrors.attachments && mirrors.attachments.length > 0
    ? cleanEnramadaAttachments(
        mirrors.attachments.map((a) => ({
          name: a.name,
          ...(MIRROR_MIME_RE.test(a.kind) ? { mime: a.kind } : {}),
          ...(a.size !== undefined ? { size: a.size } : {}),
          ...(a.dataUrl ? { data: a.dataUrl } : {}),
        })),
      )
    : [];
  return patchNode(map, id, (next) => {
    if (canonical.length > 0) next.content = canonical;
    else delete next.content;
    delete next.note;
    delete next.richNote;
    delete next.image;
    delete next.href;
    delete next.attachments;
    if (mirrors.note) next.note = mirrors.note;
    if (mirrors.richNote) next.richNote = mirrors.richNote;
    if (mirrors.image) next.image = mirrors.image;
    if (mirrors.href) next.href = mirrors.href;
    if (legacyAttachments.length > 0) next.attachments = legacyAttachments;
  });
}

/** Fija (true) o suelta (false) la posición manual del nodo (`pinned`). */
export function setNodePinned(map: EnramadaMap, id: string, pinned: boolean): EnramadaMap {
  const node = nodeById(map, id);
  if (!node) return map;
  const want = pinned === true;
  if ((node.pinned === true) === want) return map;
  return patchNode(map, id, (next) => {
    if (want) next.pinned = true;
    else delete next.pinned;
  });
}

/**
 * Edita la tarea ligera del nodo (fusión con la existente; null la quita).
 * Azúcar coherente: pasar a «hecho» pone progreso 100; a «pendiente» lo pone a
 * 0; llevar el progreso a 100 marca «hecho» (y bajarlo de 100 lo devuelve a
 * «en curso») salvo que el parche diga explícitamente el estado.
 */
export function setNodeTask(map: EnramadaMap, id: string, patch: EnramadaTaskPatch | null): EnramadaMap {
  const node = nodeById(map, id);
  if (!node) return map;
  if (patch === null) {
    if (!node.task) return map;
    return patchNode(map, id, (next) => {
      delete next.task;
    });
  }
  if (!isRec(patch)) return map;
  const base: EnramadaTask = node.task ?? { status: "todo", progress: 0, priority: "medium", owner: "" };
  const raw: Record<string, unknown> = { ...base, ...patch };
  /* `due`: null o "" borra la fecha; undefined (clave ausente o explícita) conserva la base. */
  if (patch.due === null || patch.due === "") {
    delete raw.due;
  } else if (patch.due === undefined) {
    if (base.due) raw.due = base.due;
    else delete raw.due;
  }
  if (patch.status !== undefined && patch.progress === undefined) {
    if (patch.status === "done") raw.progress = 100;
    else if (patch.status === "todo") raw.progress = 0;
  } else if (patch.progress !== undefined && patch.status === undefined) {
    const p = Number(patch.progress);
    if (Number.isFinite(p)) {
      if (p >= 100) raw.status = "done";
      else if (base.status === "done") raw.status = "doing";
    }
  }
  const task = normalizeEnramadaTask(raw);
  if (!task) return map;
  if (
    node.task
    && node.task.status === task.status
    && node.task.progress === task.progress
    && node.task.priority === task.priority
    && node.task.owner === task.owner
    && node.task.due === task.due
  ) {
    return map;
  }
  return patchNode(map, id, (next) => {
    next.task = task;
  });
}

/**
 * Fija (o quita, con null/undefined) el rol comercial del nodo (`role`),
 * inmutable: rol inválido no cambia el mapa; mismo valor devuelve el mismo mapa.
 */
export function setNodeRole(map: EnramadaMap, id: string, role: EnramadaNodeRole | null | undefined): EnramadaMap {
  const node = nodeById(map, id);
  if (!node) return map;
  if (role === null || role === undefined) {
    if (node.role === undefined) return map;
    return patchNode(map, id, (next) => {
      delete next.role;
    });
  }
  if (!isEnramadaNodeRole(role)) return map;
  if (node.role === role) return map;
  return patchNode(map, id, (next) => {
    next.role = role;
  });
}

/**
 * Fija (o quita, con null/undefined) los datos comerciales del nodo
 * (`commerce`), inmutable: sanea con `cleanCommerce`; un objeto sin campos
 * válidos (o null) quita el campo. Si el resultado no cambia, devuelve `map`.
 */
export function setNodeCommerce(
  map: EnramadaMap,
  id: string,
  commerce: EnramadaCommerce | null | undefined,
): EnramadaMap {
  const node = nodeById(map, id);
  if (!node) return map;
  const clean = commerce === null || commerce === undefined ? undefined : cleanCommerce(commerce);
  if (JSON.stringify(node.commerce ?? null) === JSON.stringify(clean ?? null)) return map;
  return patchNode(map, id, (next) => {
    if (clean) next.commerce = clean;
    else delete next.commerce;
  });
}

/** Id libre para un nodo nuevo: respeta `wanted` si está libre y no vacío. */
function allocNodeId(map: EnramadaMap, wanted?: string): string {  const used = new Set(map.nodes.map((n) => n.id));
  let id = (wanted ?? "").trim().slice(0, 64);
  if (!id) id = nextNodeId(map);
  if (used.has(id)) {
    let k = 2;
    const base = id;
    while (used.has(`${base}-${k}`)) k++;
    id = `${base}-${k}`;
  }
  return id;
}

/**
 * Colocación visual normal de un HERMANO nuevo: misma columna que el
 * hermano de referencia y apilado justo debajo (orden del documento: el nuevo
 * va inmediatamente después de la referencia). Busca el primer hueco libre sin
 * pisar a los nodos fijos (`ignore`: subárboles de hermanos posteriores, que
 * se empujan más abajo). Determinista.
 */
function siblingPlacement(
  map: EnramadaMap,
  ref: EnramadaNode,
  style: EnramadaNodeStyle,
  ignore: ReadonlySet<string>,
): { x: number; y: number } {
  const root = rootOf(map) ?? ref;
  const refBox = enramadaNodeBox(ref, ref === root);
  const size = enramadaNodeBox({ style, x: 0, y: 0 }, false);
  const cx = round1(clamp(ref.x, -WORLD_LIMIT, WORLD_LIMIT));
  let cy = round1(clamp(ref.y + refBox.h / 2 + PLACE_GAP_Y + size.h / 2, -WORLD_LIMIT, WORLD_LIMIT));
  let guard = 0;
  while (placementCollides(map, root, cx, cy, size.w, size.h, ignore) && guard++ < 240) {
    cy = round1(clamp(cy + size.h + PLACE_GAP_Y, -WORLD_LIMIT, WORLD_LIMIT));
    if (cy >= WORLD_LIMIT) break;
  }
  return { x: cx, y: cy };
}

/** ¿Se solapan dos cajas con `margin` de holgura? */
function boxesTooClose(a: EnramadaBox, b: EnramadaBox, margin: number): boolean {
  return (
    a.x < b.x + b.w + margin
    && a.x + a.w + margin > b.x
    && a.y < b.y + b.h + margin
    && a.y + a.h + margin > b.y
  );
}

/**
 * Empuja hacia abajo (en y) el grupo de nodos `group` lo mínimo necesario para
 * que ninguna de sus cajas quede a menos de `gap` de los nodos `blockers`
 * (que no se mueven). Mismo orden del array; determinista. Tope de seguridad.
 */
function pushSubtreeBelow(
  nodes: readonly EnramadaNode[],
  rootId: string,
  group: ReadonlySet<string>,
  blockers: readonly EnramadaNode[],
  gap: number,
): EnramadaNode[] {
  const out = nodes.slice();
  const idx = new Map<string, number>();
  out.forEach((n, i) => idx.set(n.id, i));
  for (let guard = 0; guard < 240; guard++) {
    let need = 0;
    for (const id of group) {
      const i = idx.get(id);
      if (i === undefined) continue;
      const tb = enramadaNodeBox(out[i], out[i].id === rootId);
      for (const b of blockers) {
        const bb = enramadaNodeBox(b, b.id === rootId);
        if (boxesTooClose(tb, bb, gap)) {
          const req = bb.y + bb.h + gap - tb.y;
          if (req > need) need = req;
        }
      }
    }
    if (need <= 0) break;
    for (const id of group) {
      const i = idx.get(id);
      if (i === undefined) continue;
      const n = out[i];
      const y = round1(clamp(n.y + need, -WORLD_LIMIT, WORLD_LIMIT));
      if (y !== n.y) out[i] = { ...n, y };
    }
  }
  return out;
}

/**
 * Añade un HERMANO de `id` (mismo padre; null en la raíz, si falta o tope 80).
 * Orden del documento: el nuevo nodo se inserta inmediatamente DESPUÉS de `id`
 * entre sus hermanos (toma el número siguiente y renumera a los posteriores).
 * Colocación (modo Libre), decisión: misma columna que `id` y justo debajo
 * (si un nodo fijo —p. ej. el padre o un hijo de la referencia— ocupa ese
 * hueco, baja al primer hueco libre); después, el conjunto de hermanos
 * posteriores (con sus subárboles) baja rígido lo justo para quedar POR DEBAJO
 * del nuevo, y se resuelven los solapes con los nodos fijos y los grupos ya
 * colocados. Así la posición visual (arriba → abajo) sigue al número y nunca
 * hay solapes nuevos. Determinista.
 */
export function addSiblingNode(map: EnramadaMap, id: string, opts: AddChildOptions = {}): EnramadaMap | null {
  if (map.nodes.length >= ENRAMADA_MAX_NODES) return null;
  const ref = nodeById(map, id);
  if (!ref || ref.parentId === null) return null;
  const parent = nodeById(map, ref.parentId);
  if (!parent) return null;
  const idNew = allocNodeId(map, opts.id);
  const title = cleanEnramadaTitle(opts.title) || ENRAMADA_DEFAULT_TITLE;
  const style: EnramadaNodeStyle = isEnramadaStyle(opts.style) ? opts.style : "card";
  /* Hermanos posteriores a la referencia (en orden del documento) y sus subárboles. */
  const siblings = childrenOf(map, parent.id);
  const refIdx = siblings.findIndex((s) => s.id === ref.id);
  const later = refIdx >= 0 ? siblings.slice(refIdx + 1) : [];
  const movable = new Set<string>();
  const groups = later.map((s) => {
    const g = subtreeIds(map, s.id);
    for (const gid of g) movable.add(gid);
    return g;
  });
  const pos = siblingPlacement(map, ref, style, movable);
  const node: EnramadaNode = { id: idNew, parentId: parent.id, title, style, x: pos.x, y: pos.y, sensation: "none" };
  if (isEnramadaLink(opts.link)) node.link = opts.link;
  const at = map.nodes.findIndex((n) => n.id === ref.id);
  const insAt = at >= 0 ? at + 1 : map.nodes.length;
  let nodes: EnramadaNode[] = [...map.nodes.slice(0, insAt), node, ...map.nodes.slice(insAt)];
  if (groups.length > 0) {
    const rootId = (rootOf(map) ?? parent).id;
    const nb = enramadaNodeBox(node, false);
    const floorTop = nb.y + nb.h + PLACE_GAP_Y;
    /* 1) los hermanos posteriores quedan por DEBAJO del nuevo: si alguno estaba
     *    a su altura o por encima, TODO el conjunto posterior (con sus
     *    subárboles) baja rígido lo justo (conserva su disposición interna). */
    let minTop = Infinity;
    for (const s of later) {
      const cur = nodes.find((n) => n.id === s.id);
      if (cur) minTop = Math.min(minTop, enramadaNodeBox(cur, cur.id === rootId).y);
    }
    if (Number.isFinite(minTop) && minTop < floorTop) {
      const shift = floorTop - minTop;
      nodes = nodes.map((n) => {
        if (!movable.has(n.id)) return n;
        return { ...n, y: round1(clamp(n.y + shift, -WORLD_LIMIT, WORLD_LIMIT)) };
      });
    }
    /* 2) resuelve solapes con los nodos fijos, el nuevo y los grupos ya resueltos. */
    const blockers: EnramadaNode[] = nodes.filter((n) => !movable.has(n.id));
    for (const group of groups) {
      nodes = pushSubtreeBelow(nodes, rootId, group, blockers, PLACE_GAP_Y);
      for (const n of nodes) if (group.has(n.id)) blockers.push(n);
    }
  }
  return { ...map, nodes };
}

/**
 * Reordena un nodo entre sus hermanos en el orden del documento: `delta` -1 lo
 * intercambia con el hermano anterior y +1 con el siguiente. Devuelve el mismo
 * mapa si no aplica (nodo inexistente, raíz, delta 0 o sin hermano en esa
 * dirección). Con `opts.swapPositions` (modo Libre) intercambia además las
 * posiciones (x, y) de ambos hermanos para que la colocación siga al orden,
 * siempre que el intercambio no cree solapes nuevos (si los creara, p. ej. por
 * cajas de distinto tamaño, sólo cambia el orden del documento).
 */
export function moveSiblingNode(
  map: EnramadaMap,
  id: string,
  delta: number,
  opts: { swapPositions?: boolean } = {},
): EnramadaMap {
  const node = nodeById(map, id);
  if (!node || node.parentId === null) return map;
  const step = delta < 0 ? -1 : delta > 0 ? 1 : 0;
  if (step === 0) return map;
  const siblings = childrenOf(map, node.parentId);
  const i = siblings.findIndex((s) => s.id === node.id);
  const j = i + step;
  if (i < 0 || j < 0 || j >= siblings.length) return map;
  const other = siblings[j];
  const ia = map.nodes.findIndex((n) => n.id === node.id);
  const ib = map.nodes.findIndex((n) => n.id === other.id);
  if (ia < 0 || ib < 0 || ia === ib) return map;
  let a: EnramadaNode = node;
  let b: EnramadaNode = other;
  if (opts.swapPositions === true) {
    const moveA: EnramadaNode = { ...node, x: other.x, y: other.y };
    const moveB: EnramadaNode = { ...other, x: node.x, y: node.y };
    const swapped = map.nodes.slice();
    swapped[ia] = moveA;
    swapped[ib] = moveB;
    if (countVisibleOverlaps(swapped) <= countVisibleOverlaps(map.nodes)) {
      a = moveA;
      b = moveB;
    }
  }
  /* Intercambio de orden: el hermano siguiente pasa al hueco del nodo y viceversa. */
  const nodes = map.nodes.slice();
  nodes[ia] = b;
  nodes[ib] = a;
  return { ...map, nodes };
}

/** Nº de pares de nodos VISIBLES con cajas solapadas (valida intercambios). */
function countVisibleOverlaps(nodes: readonly EnramadaNode[]): number {
  const root = nodes.find((n) => n.parentId === null) ?? nodes[0] ?? null;
  if (!root) return 0;
  const hidden = new Set<string>();
  const kids = new Map<string, EnramadaNode[]>();
  for (const n of nodes) {
    if (n.parentId === null) continue;
    const list = kids.get(n.parentId);
    if (list) list.push(n);
    else kids.set(n.parentId, [n]);
  }
  const mark = (pid: string): void => {
    for (const k of kids.get(pid) ?? []) {
      if (hidden.has(k.id)) continue;
      hidden.add(k.id);
      mark(k.id);
    }
  };
  for (const n of nodes) if (n.collapsed === true) mark(n.id);
  const vis = nodes.filter((n) => !hidden.has(n.id));
  const boxes = vis.map((n) => enramadaNodeBox(n, n.id === root.id));
  let count = 0;
  for (let a = 0; a < vis.length; a++) {
    for (let b = a + 1; b < vis.length; b++) {
      const ba = boxes[a];
      const bb = boxes[b];
      if (ba.x < bb.x + bb.w && ba.x + ba.w > bb.x && ba.y < bb.y + bb.h && ba.y + ba.h > bb.y) count++;
    }
  }
  return count;
}

/** Pliega/despliega la rama de `id` (campo tolerante `collapsed`). */
export function setNodeCollapsed(map: EnramadaMap, id: string, collapsed: boolean): EnramadaMap {
  const node = nodeById(map, id);
  if (!node) return map;
  const want = collapsed === true;
  if ((node.collapsed === true) === want) return map;
  return {
    ...map,
    nodes: map.nodes.map((n) => {
      if (n.id !== id) return n;
      const next = { ...n };
      if (want) next.collapsed = true;
      else delete next.collapsed;
      return next;
    }),
  };
}

/** Alterna el plegado de `id`. */
export function toggleCollapsed(map: EnramadaMap, id: string): EnramadaMap {
  const node = nodeById(map, id);
  if (!node) return map;
  return setNodeCollapsed(map, id, node.collapsed !== true);
}

/** Despliega todos los ancestros plegados de `id` (el propio nodo no cambia). */
export function expandAncestors(map: EnramadaMap, id: string): EnramadaMap {
  const node = nodeById(map, id);
  if (!node) return map;
  const toClear = new Set<string>();
  let cur: EnramadaNode | null = node;
  let hops = 0;
  const seen = new Set<string>([node.id]);
  while (cur && cur.parentId !== null && hops++ <= map.nodes.length) {
    const parent = nodeById(map, cur.parentId);
    if (!parent || seen.has(parent.id)) break;
    seen.add(parent.id);
    if (parent.collapsed === true) toClear.add(parent.id);
    cur = parent;
  }
  if (toClear.size === 0) return map;
  return {
    ...map,
    nodes: map.nodes.map((n) => {
      if (!toClear.has(n.id)) return n;
      const next = { ...n };
      delete next.collapsed;
      return next;
    }),
  };
}

/** Cambia el padre de `id` (sin ciclos; la raíz no se reparenta). Si se pasa
 *  `pos`, mueve el nodo a esas coordenadas en el mismo paso. Devuelve null si
 *  el movimiento no es válido. */
export function reparentNode(
  map: EnramadaMap,
  id: string,
  newParentId: string,
  pos?: { x?: number; y?: number },
): EnramadaMap | null {
  const root = rootOf(map);
  const node = nodeById(map, id);
  const parent = nodeById(map, newParentId);
  if (!root || !node || !parent) return null;
  if (node.id === root.id) return null;
  if (parent.id === node.id) return null;
  if (subtreeIds(map, node.id).has(parent.id)) return null;
  const nxRaw = pos && typeof pos.x === "number" && Number.isFinite(pos.x) ? pos.x : node.x;
  const nyRaw = pos && typeof pos.y === "number" && Number.isFinite(pos.y) ? pos.y : node.y;
  const x = round1(clamp(nxRaw, -WORLD_LIMIT, WORLD_LIMIT));
  const y = round1(clamp(nyRaw, -WORLD_LIMIT, WORLD_LIMIT));
  if (node.parentId === parent.id && node.x === x && node.y === y) return map;
  return {
    ...map,
    nodes: map.nodes.map((n) => {
      if (n.id === node.id) return { ...n, parentId: parent.id, x, y };
      if (n.id === parent.id && n.collapsed === true) {
        const next = { ...n };
        delete next.collapsed;
        return next;
      }
      return n;
    }),
  };
}

/**
 * Re-parenta en modo ORDENADO (MindManager): cambia el padre del nodo y lo
 * inserta como ÚLTIMO hijo en el orden del documento (al final de `nodes`),
 * de modo que la numeración preorden le asigna el número siguiente y el
 * layout ordenado le crea su espacio. Sin ciclos, raíz protegida y despliega
 * al padre destino si estaba plegado. No toca x/y: el host recoloca todo.
 */
export function reparentOrderedNode(
  map: EnramadaMap,
  id: string,
  newParentId: string,
): EnramadaMap | null {
  const root = rootOf(map);
  const node = nodeById(map, id);
  const parent = nodeById(map, newParentId);
  if (!root || !node || !parent) return null;
  if (node.id === root.id || node.parentId === null) return null;
  if (parent.id === node.id) return null;
  if (subtreeIds(map, node.id).has(parent.id)) return null;
  if (node.parentId === parent.id) return map;
  const moved: EnramadaNode = { ...node, parentId: parent.id };
  const rest: EnramadaNode[] = [];
  for (const n of map.nodes) {
    if (n.id === node.id) continue;
    if (n.id === parent.id && n.collapsed === true) {
      const copy = { ...n };
      delete copy.collapsed;
      rest.push(copy);
    } else {
      rest.push(n);
    }
  }
  rest.push(moved);
  return { ...map, nodes: rest };
}

/** Posición de inserción al reordenar entre hermanos: antes o después del destino. */
export type SiblingDropPlace = "before" | "after";

/**
 * Reordena `id` como hermano inmediatamente ANTES o DESPUÉS de `targetId` en
 * el orden del documento (si `targetId` es de otro padre, `id` pasa a ese
 * padre). Rechaza raíz, ciclos y destino raíz (la raíz no tiene hermanos).
 * Devuelve el mismo mapa si el orden de hermanos no cambia.
 */
export function reorderSiblingAt(
  map: EnramadaMap,
  id: string,
  targetId: string,
  place: SiblingDropPlace,
): EnramadaMap | null {
  const root = rootOf(map);
  const node = nodeById(map, id);
  const target = nodeById(map, targetId);
  if (!root || !node || !target) return null;
  if (node.id === root.id || node.parentId === null) return null;
  if (target.id === node.id || target.id === root.id || target.parentId === null) return null;
  if (subtreeIds(map, node.id).has(target.id)) return null;
  const newParentId = target.parentId;
  const parent = nodeById(map, newParentId);
  if (!parent) return null;
  const sameParent = node.parentId === newParentId;
  const oldOrder = sameParent ? childrenOf(map, newParentId).map((s) => s.id).join(",") : "";
  const rest: EnramadaNode[] = [];
  for (const n of map.nodes) {
    if (n.id === id) continue;
    if (n.id === newParentId && n.collapsed === true) {
      const copy = { ...n };
      delete copy.collapsed;
      rest.push(copy);
    } else {
      rest.push(n);
    }
  }
  const ti = rest.findIndex((n) => n.id === targetId);
  if (ti < 0) return null;
  const insAt = place === "before" ? ti : ti + 1;
  const moved: EnramadaNode = { ...node, parentId: newParentId };
  const nodes = [...rest.slice(0, insAt), moved, ...rest.slice(insAt)];
  const next: EnramadaMap = { ...map, nodes };
  if (sameParent && childrenOf(next, newParentId).map((s) => s.id).join(",") === oldOrder) return map;
  return next;
}

/** Raíces válidas de un arrastre ordenado (sin raíz, sin duplicados, sin
 *  descendientes de otro arrastrado) en el orden del documento. */
export function orderedDragRoots(map: EnramadaMap, ids: readonly string[]): EnramadaNode[] {
  const root = rootOf(map);
  if (!root) return [];
  const wanted = new Set<string>();
  for (const id of Array.isArray(ids) ? ids : []) {
    if (typeof id !== "string" || id === root.id) continue;
    if (nodeById(map, id)) wanted.add(id);
  }
  for (const id of [...wanted]) {
    let p = nodeById(map, id)?.parentId ?? null;
    let hops = 0;
    while (p && hops++ <= map.nodes.length) {
      if (wanted.has(p)) {
        wanted.delete(id);
        break;
      }
      p = nodeById(map, p)?.parentId ?? null;
    }
  }
  return map.nodes.filter((n) => wanted.has(n.id));
}

/**
 * Reordena (uno o varios) nodos como hermanos inmediatamente ANTES o DESPUÉS
 * de `targetId`, conservando su orden relativo y heredando el padre del
 * destino si venían de otro padre. Rechaza raíz, ciclos y destinos dentro del
 * grupo arrastrado. Devuelve el mismo mapa si el orden no cambia.
 */
export function reorderNodesAt(
  map: EnramadaMap,
  ids: readonly string[],
  targetId: string,
  place: "before" | "after",
): EnramadaMap {
  const moved = orderedDragRoots(map, ids);
  const target = nodeById(map, targetId);
  if (moved.length === 0 || !target) return map;
  if (target.parentId === null) return map;
  for (const m of moved) if (subtreeIds(map, m.id).has(target.id)) return map;
  const newParentId = target.parentId;
  const parent = nodeById(map, newParentId);
  if (!parent) return map;
  const oldOrder = childrenOf(map, newParentId).map((s) => s.id).join(",");
  const movedSet = new Set(moved.map((m) => m.id));
  const rest: EnramadaNode[] = [];
  for (const n of map.nodes) {
    if (movedSet.has(n.id)) continue;
    if (n.id === newParentId && n.collapsed === true) {
      const copy = { ...n };
      delete copy.collapsed;
      rest.push(copy);
    } else rest.push(n);
  }
  const ti = rest.findIndex((n) => n.id === targetId);
  if (ti < 0) return map;
  const insAt = place === "before" ? ti : ti + 1;
  const block = moved.map((m) => (m.parentId === newParentId ? m : { ...m, parentId: newParentId }));
  const next: EnramadaMap = { ...map, nodes: [...rest.slice(0, insAt), ...block, ...rest.slice(insAt)] };
  if (childrenOf(next, newParentId).map((s) => s.id).join(",") === oldOrder) return next === map ? map : (parent.collapsed === true ? next : map);
  return next;
}

/**
 * Reparenta (uno o varios) nodos como ÚLTIMOS hijos de `parentId` en el orden
 * del documento (bloque contiguo, conservando su orden relativo). Despliega
 * al padre si estaba plegado. Devuelve null si no aplica; mismo mapa si no cambia.
 */
export function appendNodesAsChildren(
  map: EnramadaMap,
  ids: readonly string[],
  parentId: string,
): EnramadaMap | null {
  const moved = orderedDragRoots(map, ids);
  const parent = nodeById(map, parentId);
  if (moved.length === 0 || !parent) return null;
  for (const m of moved) if (subtreeIds(map, m.id).has(parentId)) return null;
  const oldOrder = childrenOf(map, parentId).map((s) => s.id).join(",");
  const movedSet = new Set(moved.map((m) => m.id));
  const lastChild = [...map.nodes].reverse().find((n) => n.parentId === parentId && !movedSet.has(n.id)) ?? null;
  const rest: EnramadaNode[] = [];
  for (const n of map.nodes) {
    if (movedSet.has(n.id)) continue;
    if (n.id === parentId && n.collapsed === true) {
      const copy = { ...n };
      delete copy.collapsed;
      rest.push(copy);
    } else rest.push(n);
  }
  const pi = rest.findIndex((n) => n.id === parentId);
  if (pi < 0) return null;
  const refId = lastChild ? lastChild.id : parentId;
  const ri = rest.findIndex((n) => n.id === refId);
  if (ri < 0) return null;
  const insAt = ri + 1;
  const block = moved.map((m) => (m.parentId === parentId ? m : { ...m, parentId }));
  const next: EnramadaMap = { ...map, nodes: [...rest.slice(0, insAt), ...block, ...rest.slice(insAt)] };
  const changedOrder = childrenOf(next, parentId).map((s) => s.id).join(",") !== oldOrder;
  const changedCollapse = parent.collapsed === true;
  return changedOrder || changedCollapse ? next : map;
}

/** Duplica el subárbol de `id` (clon profundo con ids nuevos) como hermano
 *  SIGUIENTE del original (mismo padre, bloque de clones insertado justo
 *  después en `nodes`: número consecutivo) con desplazamiento visual dx/dy; la
 *  raíz no se duplica (null). Devuelve el mapa nuevo y el id de la copia. */
export function duplicateSubtree(
  map: EnramadaMap,
  id: string,
  opts: { dx?: number; dy?: number } = {},
): { map: EnramadaMap; newRootId: string } | null {
  const root = rootOf(map);
  const src = nodeById(map, id);
  if (!root || !src || src.parentId === null) return null;
  const parent = nodeById(map, src.parentId);
  if (!parent) return null;
  const ids = subtreeIds(map, src.id);
  if (map.nodes.length + ids.size > ENRAMADA_MAX_NODES) return null;
  const dx = typeof opts.dx === "number" && Number.isFinite(opts.dx) ? opts.dx : 52;
  const dy = typeof opts.dy === "number" && Number.isFinite(opts.dy) ? opts.dy : 46;
  const used = new Set(map.nodes.map((n) => n.id));
  let k = map.nodes.length + 1;
  const allocId = (): string => {
    while (used.has(`n${k}`)) k++;
    const out = `n${k}`;
    used.add(out);
    k++;
    return out;
  };
  const idMap = new Map<string, string>();
  /* Orden BFS desde la copia para que el id nuevo de la raíz sea el primero. */
  const srcOrder = orderedNodes(map).filter((n) => ids.has(n.id));
  if (srcOrder[0]?.id !== src.id) {
    srcOrder.splice(srcOrder.findIndex((n) => n.id === src.id), 1);
    srcOrder.unshift(src);
  }
  for (const n of srcOrder) idMap.set(n.id, allocId());
  const clones: EnramadaNode[] = [];
  for (const n of srcOrder) {
    const nid = idMap.get(n.id) as string;
    const sameParent = n.id === src.id;
    const pid = sameParent ? src.parentId : idMap.get(n.parentId ?? "") ?? src.parentId;
    const clone: EnramadaNode = {
      id: nid,
      parentId: pid,
      title: n.title,
      style: n.style,
      x: round1(clamp(n.x + dx, -WORLD_LIMIT, WORLD_LIMIT)),
      y: round1(clamp(n.y + dy, -WORLD_LIMIT, WORLD_LIMIT)),
    };
    if (n.note) clone.note = n.note;
    if (n.richNote) clone.richNote = n.richNote;
    if (n.presenterNote) clone.presenterNote = n.presenterNote;
    if (n.link) clone.link = n.link;
    /* Acción de escena del proyecto: viaja con el nodo duplicado. */
    const cloneAction = n.action ? cleanEnramadaSceneAction(n.action) : undefined;
    if (cloneAction) clone.action = cloneAction;
    const cloneLinkText = cleanEnramadaLinkText(n.linkText);
    if (cloneLinkText) clone.linkText = cloneLinkText;
    const cloneLinkTextArt = cleanEnramadaLinkTextArt(n.linkTextArt);
    if (cloneLinkTextArt) clone.linkTextArt = cloneLinkTextArt;
    const cloneLinkTextT = cleanEnramadaLinkTextT(n.linkTextT);
    if (cloneLinkTextT !== undefined) clone.linkTextT = cloneLinkTextT;
    const cloneLinkTextSize = cleanEnramadaLinkTextSize(n.linkTextSize);
    if (cloneLinkTextSize !== undefined) clone.linkTextSize = cloneLinkTextSize;
    const cloneLinkTextMode = cleanEnramadaLinkTextMode(n.linkTextMode);
    if (cloneLinkTextMode) clone.linkTextMode = cloneLinkTextMode;
    const cloneGraphic = cleanLinkTextGraphic(n.linkTextGraphic);
    if (cloneGraphic) clone.linkTextGraphic = { ...cloneGraphic, colors: { ...cloneGraphic.colors } };
    const cloneLayout = cleanEnramadaLinkTextLayout(n.linkTextLayout);
    if (cloneLayout) clone.linkTextLayout = cloneLayout;
    if (isEnramadaRoute(n.route) && n.route !== "auto") clone.route = n.route;
    if (n.width != null) clone.width = n.width;
    if (n.boxWidth != null) clone.boxWidth = cleanEnramadaBoxWidth(n.boxWidth);
    if (n.boxHeight != null) {
      const cloneBoxHeight = cleanEnramadaBoxHeight(n.boxHeight, enramadaMinBoxHeight(n));
      if (cloneBoxHeight != null) clone.boxHeight = cloneBoxHeight;
    }
    if (n.knots != null) clone.knots = n.knots;
    if (n.collapsed === true) clone.collapsed = true;
    if (n.icon) clone.icon = n.icon;
    if (isIconArtId(n.iconArt)) clone.iconArt = n.iconArt;
    if (n.color) clone.color = n.color;
    if (n.colorOptOut === true || n.colorOptOut === false) clone.colorOptOut = n.colorOptOut;
    if (n.keyword) {
      const kw = cleanEnramadaKeyword(n.keyword);
      if (kw) clone.keyword = kw;
    }
    if (n.href) clone.href = n.href;
    if (n.mapFile) clone.mapFile = n.mapFile;
    if (n.mapLabel) clone.mapLabel = n.mapLabel;
    if (n.image) clone.image = n.image;
    if (n.picture) {
      const pic = cleanEnramadaPicture(n.picture);
      if (pic) clone.picture = { ...pic };
    }
    if (n.task) clone.task = { ...n.task };
    if (n.attachments && n.attachments.length > 0) clone.attachments = n.attachments.map((a) => ({ ...a }));
    if (n.content && n.content.length > 0) {
      const content = normalizeNodeContent(n.content);
      if (content && content.length > 0) clone.content = content;
    }
    if (isEnramadaNodeRole(n.role)) clone.role = n.role;
    if (n.commerce) {
      const commerce = cleanCommerce(n.commerce);
      if (commerce) clone.commerce = commerce;
    }
    if (n.smartArt) {
      const art = cleanSmartArt(n.smartArt);
      if (art) clone.smartArt = { ...art, items: art.items.map((it) => ({ ...it })) };
    }
    if (n.tablero) {
      const tablero = cleanTablero(n.tablero);
      if (tablero) clone.tablero = JSON.parse(JSON.stringify(tablero)) as Tablero;
    }
    const cloneTitleArt = cleanTitleTextArt(n.titleTextArt);
    if (cloneTitleArt) clone.titleTextArt = { ...cloneTitleArt };
    const em = cleanEmphasis(n.emphasis);
    if (em) clone.emphasis = em;
    const cl = cleanCluster(n.cluster);
    if (cl) clone.cluster = cl;
    /* Ítem nuevo (duplicado): sin sensación automática; sólo se conserva una
     * sensación elegida explícitamente en el original. */
    const sn = cleanNodeSensation(n.sensation);
    if (sn && sn !== "auto" && sn !== "none") {
      clone.sensation = sn;
      const ss = cleanNodeSensationStrength(n.sensationStrength);
      if (ss) clone.sensationStrength = ss;
    } else {
      clone.sensation = "none";
    }
    const bd = cleanEnramadaBreakdown(n.breakdown);
    if (bd) clone.breakdown = bd.map((it) => ({ ...it }));
    const ctx = cleanEnramadaContext(n.context);
    if (ctx) clone.context = ctx.map((it) => ({ ...it }));
    clones.push(clone);
  }
  const newRootId = idMap.get(src.id) as string;
  const clearedParent = map.nodes.map((n) => {
    if (n.id !== parent.id || n.collapsed !== true) return n;
    const next = { ...n };
    delete next.collapsed;
    return next;
  });
  /* Orden del documento: el bloque de clones va inmediatamente DESPUÉS del
   * nodo fuente, así el duplicado es el hermano siguiente (número consecutivo). */
  const at = clearedParent.findIndex((n) => n.id === src.id);
  const insAt = at >= 0 ? at + 1 : clearedParent.length;
  return {
    map: { ...map, nodes: [...clearedParent.slice(0, insAt), ...clones, ...clearedParent.slice(insAt)] },
    newRootId,
  };
}

/** Tema de la escena. Un tema desconocido no cambia el mapa (tolerante para
 *  semillas/documentos de versiones futuras). */
export function setEnramadaTheme(map: EnramadaMap, theme: EnramadaThemeName | string): EnramadaMap {
  if (!ENRAMADA_THEMES.includes(theme as EnramadaThemeName)) return map;
  const next = theme as EnramadaThemeName;
  if (map.theme === next) return map;
  return { ...map, theme: next };
}

/** Fondo vivo de escena: inmutable; "none" quita el efecto. */
export function setEnramadaBackdrop(map: EnramadaMap, kind: EnramadaBackdrop | string | null | undefined): EnramadaMap {
  const clean = isEnramadaBackdrop(kind) && kind !== "none" ? kind : undefined;
  if ((map.backdrop ?? undefined) === clean) return map;
  const next: EnramadaMap = { ...map };
  if (clean) next.backdrop = clean;
  else delete next.backdrop;
  return next;
}

/** Bichos que caminan por los nexos: inmutable; "sober" (por defecto) quita el campo. */
export function setEnramadaCritters(map: EnramadaMap, kind: EnramadaCritters | string | null | undefined): EnramadaMap {
  const clean = isEnramadaCritters(kind) && kind !== "sober" ? kind : undefined;
  if ((map.critters ?? undefined) === clean) return map;
  const next: EnramadaMap = { ...map };
  if (clean) next.critters = clean;
  else delete next.critters;
  return next;
}

/** Ambiente esporádico on/off: inmutable; encendido (por defecto) quita el campo. */
export function setEnramadaAmbient(map: EnramadaMap, on: boolean | EnramadaAmbient | string | null | undefined): EnramadaMap {
  const off = typeof on === "boolean" ? !on : on === "off";
  const clean: EnramadaAmbient | undefined = off ? "off" : undefined;
  if ((map.ambient ?? undefined) === clean) return map;
  const next: EnramadaMap = { ...map };
  if (clean) next.ambient = clean;
  else delete next.ambient;
  return next;
}

/** Fija la seed de la escena (entero sano 0..0x7fffffff; 0 → la de fábrica). */
export function setEnramadaSeed(map: EnramadaMap, seed: number): EnramadaMap {
  if (!Number.isFinite(seed)) return map;
  const clean = Math.floor(clamp(seed, 0, 0x7fffffff));
  const next = clean || ENRAMADA_DEFAULT_SEED;
  if (next === map.seed) return map;
  return { ...map, seed: next };
}

/** Siguiente variante determinista de seed: entero 1..0x7fffffff distinto del
 *  actual (misma entrada ⇒ misma salida). */
export function nextEnramadaSeed(seed: number): number {
  const cur = (Math.floor(clamp(finiteOr(seed, ENRAMADA_DEFAULT_SEED), -0x7fffffff, 0x7fffffff)) >>> 0) || ENRAMADA_DEFAULT_SEED;
  let next = ((Math.imul(cur ^ 0x9e3779b9, 1664525) + 1013904223) >>> 0) & 0x7fffffff;
  if (next === 0 || next === cur) next = (next + 7919) & 0x7fffffff;
  if (next === 0 || next === cur) next = cur === 1 ? 2 : 1;
  return next >>> 0;
}

/**
 * Semilla entera 1..0x7fffffff realmente aleatoria y distinta de `previous`.
 * Usa Web Crypto (`crypto.getRandomValues`) cuando está disponible y cae a
 * `Math.random` si no; `rng` inyectable sólo para pruebas deterministas.
 */
export function randomEnramadaSeed(previous?: number, rng?: () => number): number {
  const cur = typeof previous === "number" && Number.isFinite(previous) ? Math.floor(previous) >>> 0 : 0;
  const draw = typeof rng === "function"
    ? rng
    : (): number => {
        try {
          const c = typeof globalThis !== "undefined" ? (globalThis as { crypto?: Crypto }).crypto : undefined;
          if (c && typeof c.getRandomValues === "function") {
            const buf = new Uint32Array(1);
            c.getRandomValues(buf);
            return buf[0] / 4294967296;
          }
        } catch {
          // sin Web Crypto: se usa Math.random
        }
        return Math.random();
      };
  for (let i = 0; i < 12; i++) {
    const raw = draw();
    if (typeof raw !== "number" || !Number.isFinite(raw)) continue;
    const r = raw <= 0 ? 0 : raw >= 1 ? 0.999999999 : raw;
    const next = 1 + Math.floor(r * 0x7ffffffe);
    if (next !== cur && next >= 1 && next <= 0x7fffffff) return next >>> 0;
  }
  return nextEnramadaSeed(cur || ENRAMADA_DEFAULT_SEED);
}

/** «Otra variante»: re-siembra el ruido (seed nueva determinista) SIN mover
 *  nodos ni tocar sus estilos. Un solo objeto nuevo para un changeset. */
export function reseedEnramada(map: EnramadaMap): EnramadaMap {
  return { ...map, seed: nextEnramadaSeed(map.seed) };
}

/* ------------------------------------------------------------------ */
/* Colocación de hijo nuevo                                            */
/* ------------------------------------------------------------------ */

const PLACE_GAP_X = 64;
const PLACE_GAP_Y = 26;
const PLACE_MARGIN = 18;

/** ¿La caja centrada en (cx, cy) de tamaño w×h pisa a algún nodo del mapa?
 *  `ignore`: ids que no cuentan como obstáculo (se reubican después). */
function placementCollides(
  map: EnramadaMap,
  root: EnramadaNode,
  cx: number,
  cy: number,
  w: number,
  h: number,
  ignore?: ReadonlySet<string>,
): boolean {
  const left = cx - w / 2;
  const top = cy - h / 2;
  for (const other of map.nodes) {
    if (ignore && ignore.has(other.id)) continue;
    const ob = enramadaNodeBox(other, other === root);
    if (
      left < ob.x + ob.w + PLACE_MARGIN
      && left + w + PLACE_MARGIN > ob.x
      && top < ob.y + ob.h + PLACE_MARGIN
      && top + h + PLACE_MARGIN > ob.y
    ) {
      return true;
    }
  }
  return false;
}

/** Lado natural de la rama: derecha, salvo que el padre viva a la izquierda de la raíz. */
function placementSide(root: EnramadaNode, parent: EnramadaNode): 1 | -1 {
  if (parent.id === root.id) return 1;
  return parent.x < root.x - 0.5 ? -1 : 1;
}

/**
 * Colocación visual normal de un HIJO nuevo: a la derecha del padre (o a la
 * izquierda si el padre vive a la izquierda de la raíz). En el orden del
 * documento el hijo nuevo es el ÚLTIMO hermano, así que se apila DEBAJO del
 * último hijo existente (o ligeramente abajo del padre si aún no hay hijos),
 * en el primer hueco libre. Los nodos existentes no se mueven. Determinista.
 */
function childPlacement(
  map: EnramadaMap,
  parent: EnramadaNode,
  style: EnramadaNodeStyle,
): { x: number; y: number } {
  const root = rootOf(map) ?? parent;
  const side = placementSide(root, parent);
  const pBox = enramadaNodeBox(parent, parent === root);
  const size = enramadaNodeBox({ style, x: 0, y: 0 }, false);
  const cx = round1(clamp(parent.x + side * (pBox.w / 2 + PLACE_GAP_X + size.w / 2), -WORLD_LIMIT, WORLD_LIMIT));
  const kids = childrenOf(map, parent.id);
  const lastKid = kids.length > 0 ? kids[kids.length - 1] : null;
  const lastBox = lastKid ? enramadaNodeBox(lastKid, false) : null;
  let cy = round1(
    clamp(
      lastKid && lastBox
        ? lastKid.y + lastBox.h / 2 + PLACE_GAP_Y + size.h / 2
        : parent.y + Math.max(24, size.h * 0.34),
      -WORLD_LIMIT,
      WORLD_LIMIT,
    ),
  );
  let guard = 0;
  while (placementCollides(map, root, cx, cy, size.w, size.h) && guard++ < 240) {
    cy = round1(clamp(cy + size.h + PLACE_GAP_Y, -WORLD_LIMIT, WORLD_LIMIT));
    if (cy >= WORLD_LIMIT) break;
  }
  return { x: cx, y: cy };
}

/* ------------------------------------------------------------------ */
/* Layout radial orgánico inicial (determinista por seed)              */
/* ------------------------------------------------------------------ */

export interface LayoutOptions {
  cx?: number;
  cy?: number;
  width?: number;
  height?: number;
  margin?: number;
}

/**
 * Colocación orgánica determinista: anillos por profundidad con reparto
 * angular proporcional al peso del subárbol, jitter por seed y relajación de
 * solapes. Nunca produce NaN y deja todos los nodos dentro del marco.
 */
export function layoutRadial(map: EnramadaMap, opts: LayoutOptions = {}): EnramadaMap {
  const width = Math.max(360, finiteOr(opts.width, 1600));
  const height = Math.max(240, finiteOr(opts.height, 900));
  const cx = finiteOr(opts.cx, width / 2);
  const cy = finiteOr(opts.cy, height / 2);
  const margin = Math.max(24, finiteOr(opts.margin, 70));
  const root = rootOf(map);
  if (!root) return map;
  const rnd = mulberry32((map.seed ^ 0x5bd1e995) >>> 0);
  const n = map.nodes.length;

  const children = new Map<string, EnramadaNode[]>();
  for (const node of map.nodes) {
    if (node.parentId === null) continue;
    const list = children.get(node.parentId);
    if (list) list.push(node);
    else children.set(node.parentId, [node]);
  }
  const weight = new Map<string, number>();
  const calcWeight = (id: string, guard: number): number => {
    const hit = weight.get(id);
    if (hit != null) return hit;
    if (guard > n + 2) return 1;
    const kids = children.get(id) ?? [];
    let w = 0;
    for (const kid of kids) w += calcWeight(kid.id, guard + 1);
    if (w <= 0) w = 1;
    weight.set(id, w);
    return w;
  };
  calcWeight(root.id, 0);

  const pos = new Map<string, { x: number; y: number }>();
  pos.set(root.id, { x: cx, y: cy });

  const squash = 0.64;
  const radiusAt = (depth: number, share: number): number => {
    const base = depth === 1 ? 252 : 252 + (depth - 1) * 166;
    return base * (0.9 + share * 0.2);
  };

  interface Slot { node: EnramadaNode; angle: number; span: number; depth: number }
  const rootSlot: Slot = { node: root, angle: -Math.PI / 2, span: Math.PI * 2, depth: 0 };
  const queue: Slot[] = [rootSlot];
  let guard = 0;
  while (queue.length > 0 && guard++ < n + 4) {
    const slot = queue.shift() as Slot;
    const kids = children.get(slot.node.id) ?? [];
    if (kids.length === 0) continue;
    const total = kids.reduce((sum, k) => sum + (weight.get(k.id) ?? 1), 0) || 1;
    const full = slot.depth === 0;
    const usable = full ? Math.PI * 2 : Math.min(Math.PI * 0.9, slot.span * 0.86);
    const start = full ? slot.angle + (rnd() - 0.5) * 0.3 : slot.angle - usable / 2;
    let acc = 0;
    for (const kid of kids) {
      const w = weight.get(kid.id) ?? 1;
      const frac = w / total;
      const share = frac;
      const mid = start + (acc + frac / 2) * usable;
      acc += frac;
      const depth = slot.depth + 1;
      const jitterA = (rnd() - 0.5) * (full ? 0.16 : 0.12);
      const jitterR = (rnd() - 0.5) * 0.12;
      const ang = mid + jitterA;
      const rad = radiusAt(depth, (rnd() - 0.5) * 0.5) * (1 + jitterR);
      const parentPos = pos.get(slot.node.id) ?? { x: cx, y: cy };
      const px = full ? cx + Math.cos(ang) * rad : parentPos.x + Math.cos(ang) * rad * 0.62;
      const py = full ? cy + Math.sin(ang) * rad * squash : parentPos.y + Math.sin(ang) * rad * 0.56;
      pos.set(kid.id, {
        x: clamp(px, margin, width - margin),
        y: clamp(py, margin, height - margin),
      });
      const childSlot: Slot = { node: kid, angle: ang, span: full ? Math.PI * 2 * share : usable * share, depth };
      queue.push(childSlot);
    }
  }

  /* Relajación de solapes (determinista, raíz anclada al centro). */
  const xs = map.nodes.map((node) => pos.get(node.id)?.x ?? cx);
  const ys = map.nodes.map((node) => pos.get(node.id)?.y ?? cy);
  const radii = map.nodes.map((node) => enramadaNodeBox(node, node === root).r + 22);
  const rootIndex = map.nodes.indexOf(root);
  const minX = margin, maxX = width - margin, minY = margin, maxY = height - margin;
  for (let iter = 0; iter < 36; iter++) {
    let moved = false;
    for (let i = 0; i < n; i++) {
      for (let j = i + 1; j < n; j++) {
        let dx = xs[j] - xs[i];
        let dy = ys[j] - ys[i];
        let d = Math.hypot(dx, dy);
        const minD = radii[i] + radii[j] + (i === rootIndex || j === rootIndex ? 18 : 6);
        if (d >= minD) continue;
        if (d < 0.001) {
          const a = ((i * 31 + j * 17 + map.seed) % 360) * (Math.PI / 180);
          dx = Math.cos(a);
          dy = Math.sin(a);
          d = 1;
        }
        const push = (minD - d) * 0.42;
        const ux = dx / d, uy = dy / d;
        if (i !== rootIndex) { xs[i] -= ux * push; ys[i] -= uy * push; }
        if (j !== rootIndex) { xs[j] += ux * push; ys[j] += uy * push; }
        moved = true;
      }
    }
    for (let i = 0; i < n; i++) {
      if (i === rootIndex) { xs[i] = clamp(xs[i], minX, maxX); ys[i] = clamp(ys[i], minY, maxY); continue; }
      xs[i] = clamp(xs[i], minX, maxX);
      ys[i] = clamp(ys[i], minY, maxY);
    }
    if (!moved) break;
  }

  return {
    ...map,
    nodes: map.nodes.map((node, i) => ({
      ...node,
      x: round1(clamp(Number.isFinite(xs[i]) ? xs[i] : cx, -WORLD_LIMIT, WORLD_LIMIT)),
      y: round1(clamp(Number.isFinite(ys[i]) ? ys[i] : cy, -WORLD_LIMIT, WORLD_LIMIT)),
    })),
  };
}

/* ------------------------------------------------------------------ */
/* Semilla demo: 7 nodos (raíz pod + 3 hijos + 3 nietos)               */
/* ------------------------------------------------------------------ */

/** Grafo demo de la escena Enramada: 1 raíz pod, 3 hijos y 3 nietos con los
 *  cuatro estilos de nexo (tronco, cable, energía y enredadera). */
export function demoEnramadaMap(): EnramadaMap {
  return {
    v: ENRAMADA_VERSION,
    theme: ENRAMADA_DEFAULT_THEME,
    seed: 1337,
    nodes: [
      {
        id: "raiz",
        parentId: null,
        title: "Idea central",
        note: "Todo brota de aquí: arrastra los nodos, renómbralos y añade ramas.",
        style: "pod",
        x: 800,
        y: 452,
      },
      {
        id: "ramas",
        parentId: "raiz",
        title: "Ramas",
        note: "Troncos con corteza, nudos y brote al crecer.",
        style: "pod",
        link: "trunk",
        x: 498,
        y: 262,
      },
      {
        id: "cables",
        parentId: "raiz",
        title: "Cables",
        note: "Catenaria viva: viento, pellizco y abrazaderas.",
        style: "card",
        link: "cable",
        x: 1118,
        y: 250,
      },
      {
        id: "energia",
        parentId: "raiz",
        title: "Energía",
        note: "Haz luminoso con pulso viajero y chispas.",
        style: "pod",
        link: "energy",
        x: 1136,
        y: 640,
      },
      {
        id: "nudos",
        parentId: "ramas",
        title: "Nudos",
        note: "Jorobas y anillos en la madera.",
        style: "pod",
        link: "trunk",
        x: 300,
        y: 470,
      },
      {
        id: "hojas",
        parentId: "cables",
        title: "Hojas",
        note: "Enredadera que brota hojas al crecer.",
        style: "card",
        link: "vine",
        x: 1372,
        y: 400,
      },
      {
        id: "chispas",
        parentId: "energia",
        title: "Chispas",
        note: "Destello en el destino.",
        style: "pod",
        link: "trunk",
        x: 1352,
        y: 752,
      },
    ],
  };
}

/* ------------------------------------------------------------------ */
/* Documento .enramada v1 (capa de archivo sobre el mismo modelo)      */
/* ------------------------------------------------------------------ */

/* ------------------------------------------------------------------ */
/* Proyecto con escenas: acciones, Hub y escenas embebidas             */
/* ------------------------------------------------------------------ */

/** Lienzo lógico del Hub (16:9): los botones viven en estas coordenadas. */
export const ENRAMADA_HUB_W = 1600;
export const ENRAMADA_HUB_H = 900;
export const ENRAMADA_MAX_HUB_BUTTONS = 24;
export const ENRAMADA_MAX_SCENES = 40;
export const ENRAMADA_MAX_SCENE_NAME = 80;
export const ENRAMADA_MAX_HUB_TITLE = 120;
export const ENRAMADA_MAX_HUB_SUBTITLE = 220;
export const ENRAMADA_MAX_ACTION_URL = 500;
export const ENRAMADA_HUB_BUTTON_MIN_W = 80;
export const ENRAMADA_HUB_BUTTON_MIN_H = 40;
/** Rejilla de diseño del Hub (sólo editor): paso por defecto y rango en px lógicos. */
export const ENRAMADA_HUB_GRID_STEP = 16;
export const ENRAMADA_HUB_GRID_MIN_STEP = 4;
export const ENRAMADA_HUB_GRID_MAX_STEP = 64;
/** Tope de guías manuales por eje guardadas en una escena Hub. */
export const ENRAMADA_MAX_HUB_MANUAL_GUIDES = 24;
/** Id de la escena Enramada implícita de un mapa clásico (sin `scenes[]`). */
export const ENRAMADA_MAIN_SCENE_ID = "s1";

export type EnramadaSceneType = "enramada" | "hub";

/** Acción de navegación de un nodo o de un botón del Hub. */
export type EnramadaSceneActionKind = "goto" | "hub" | "prev" | "next" | "url";
export const ENRAMADA_SCENE_ACTION_KINDS: readonly EnramadaSceneActionKind[] = ["goto", "hub", "prev", "next", "url"];

/** Acción configurable al terminar una escena Enramada (o override de un goto). */
export type EnramadaSceneEndKind = "hub" | "goto" | "finish" | "prev" | "next";
export const ENRAMADA_SCENE_END_KINDS: readonly EnramadaSceneEndKind[] = ["hub", "goto", "finish", "prev", "next"];

/**
 * «Al terminar esta escena» / «Al terminar la escena destino»:
 *  - `kind` ausente = comportamiento por defecto (volver al Hub si existe; si
 *    no, fin normal / pantalla final actual);
 *  - `auto: true` = saltar automáticamente al terminar (sin tarjeta).
 * Sólo se guardan campos con valor; `{}` equivale a ausente.
 */
export interface EnramadaSceneEnd {
  kind?: EnramadaSceneEndKind;
  /** Escena destino cuando kind === "goto" (id de escena existente). */
  sceneId?: string;
  auto?: boolean;
}

export interface EnramadaSceneAction {
  kind: EnramadaSceneActionKind;
  /** Escena destino cuando kind === "goto" (id de escena existente). */
  sceneId?: string;
  /** URL http/https/mailto cuando kind === "url". */
  url?: string;
  /** Sólo en `goto`: override de «Al terminar la escena destino» para este salto. */
  end?: EnramadaSceneEnd;
}

export const ENRAMADA_SCENE_END_LABELS: Record<EnramadaSceneEndKind | "normal", { es: string; en: string; pt: string; fr: string; de: string }> = {
  normal: { es: "Fin normal (por defecto)", en: "Normal finish (default)", pt: "Fim normal (padrão)", fr: "Fin normale (par défaut)", de: "Normales Ende (Standard)" },
  hub: { es: "Volver al Hub", en: "Back to Hub", pt: "Voltar ao Hub", fr: "Retour au Hub", de: "Zurück zum Hub" },
  goto: { es: "Ir a una escena", en: "Go to a scene", pt: "Ir para uma cena", fr: "Aller à une scène", de: "Zu einer Szene gehen" },
  finish: { es: "Terminar", en: "Finish", pt: "Terminar", fr: "Terminer", de: "Beenden" },
  prev: { es: "Escena anterior", en: "Previous scene", pt: "Cena anterior", fr: "Scène précédente", de: "Vorherige Szene" },
  next: { es: "Escena siguiente", en: "Next scene", pt: "Próxima cena", fr: "Scène suivante", de: "Nächste Szene" },
};

export const ENRAMADA_SCENE_ACTION_LABELS: Record<EnramadaSceneActionKind, { es: string; en: string; pt: string; fr: string; de: string }> = {
  goto: { es: "Ir a una escena", en: "Go to a scene", pt: "Ir para uma cena", fr: "Aller à une scène", de: "Zu einer Szene gehen" },
  hub: { es: "Volver al Hub", en: "Back to Hub", pt: "Voltar ao Hub", fr: "Retour au Hub", de: "Zurück zum Hub" },
  prev: { es: "Escena anterior", en: "Previous scene", pt: "Cena anterior", fr: "Scène précédente", de: "Vorherige Szene" },
  next: { es: "Escena siguiente", en: "Next scene", pt: "Próxima cena", fr: "Scène suivante", de: "Nächste Szene" },
  url: { es: "Abrir URL", en: "Open URL", pt: "Abrir URL", fr: "Ouvrir l’URL", de: "URL öffnen" },
};

export function isEnramadaSceneActionKind(v: unknown): v is EnramadaSceneActionKind {
  return typeof v === "string" && (ENRAMADA_SCENE_ACTION_KINDS as readonly string[]).includes(v);
}

/** URL segura de una acción: http/https (con host) o mailto:correo; nada más. */
export function cleanEnramadaActionUrl(raw: unknown): string | undefined {
  if (typeof raw !== "string") return undefined;
  const s = raw.trim();
  if (!s || s.length > ENRAMADA_MAX_ACTION_URL) return undefined;
  if (/[\u0000-\u001f\u007f\s]/.test(s)) return undefined;
  const http = cleanEnramadaHref(s);
  if (http) return http;
  if (/^mailto:/i.test(s)) {
    const addr = s.slice(7);
    if (addr.length <= 320 && /^[^\s@<>()",;:]+@[^\s@<>()",;:]+\.[^\s@<>()",;:]+$/.test(addr)) return `mailto:${addr}`;
  }
  return undefined;
}

/**
 * Sanea «Al terminar» (escena u override de goto). `knownSceneIds` valida el
 * destino de `goto`; sin él sólo se valida la forma (segunda pasada del parseo
 * y poda al borrar escenas). Devuelve undefined si no queda nada configurado.
 */
export function cleanEnramadaSceneEnd(
  raw: unknown,
  knownSceneIds?: ReadonlySet<string> | null,
): EnramadaSceneEnd | undefined {
  if (!isRec(raw)) return undefined;
  const out: EnramadaSceneEnd = {};
  const kind = raw.kind;
  if (kind === "hub" || kind === "finish" || kind === "prev" || kind === "next") {
    out.kind = kind;
  } else if (kind === "goto") {
    const sceneId = typeof raw.sceneId === "string" ? raw.sceneId.trim().slice(0, 64) : "";
    if (sceneId && (!knownSceneIds || knownSceneIds.has(sceneId))) {
      out.kind = "goto";
      out.sceneId = sceneId;
    }
  }
  if (raw.auto === true) out.auto = true;
  return out.kind !== undefined || out.auto === true ? out : undefined;
}

export function sameEnramadaSceneEnd(
  a: EnramadaSceneEnd | null | undefined,
  b: EnramadaSceneEnd | null | undefined,
): boolean {
  const ak = a?.kind ?? "";
  const bk = b?.kind ?? "";
  if (ak !== bk) return false;
  if (ak === "goto" && (a?.sceneId ?? "") !== (b?.sceneId ?? "")) return false;
  return (a?.auto === true) === (b?.auto === true);
}

/** Sanea una acción de escena. `knownSceneIds` (si se pasa) valida que el
 * destino de `goto` exista; sin él sólo se valida la forma (el parseo del
 * proyecto hace una segunda pasada con los ids reales). */
export function cleanEnramadaSceneAction(
  raw: unknown,
  knownSceneIds?: ReadonlySet<string> | null,
): EnramadaSceneAction | undefined {
  if (!isRec(raw)) return undefined;
  const kind = raw.kind;
  if (kind === "hub" || kind === "prev" || kind === "next") return { kind };
  if (kind === "goto") {
    const sceneId = typeof raw.sceneId === "string" ? raw.sceneId.trim().slice(0, 64) : "";
    if (!sceneId) return undefined;
    if (knownSceneIds && !knownSceneIds.has(sceneId)) return undefined;
    const end = cleanEnramadaSceneEnd(raw.end, knownSceneIds);
    return { kind: "goto", sceneId, ...(end ? { end } : {}) };
  }
  if (kind === "url") {
    const url = cleanEnramadaActionUrl(raw.url);
    return url ? { kind: "url", url } : undefined;
  }
  return undefined;
}

export function sameEnramadaSceneAction(
  a: EnramadaSceneAction | null | undefined,
  b: EnramadaSceneAction | null | undefined,
): boolean {
  const ak = a?.kind ?? "";
  const bk = b?.kind ?? "";
  if (ak !== bk) return false;
  if (!ak) return true;
  return (
    (a?.sceneId ?? "") === (b?.sceneId ?? "") &&
    (a?.url ?? "") === (b?.url ?? "") &&
    sameEnramadaSceneEnd(a?.end, b?.end)
  );
}

/** Orden estable de claves de «Al terminar» al serializar. */
export function serializeSceneEndFields(end: EnramadaSceneEnd): Record<string, unknown> {
  const clean = cleanEnramadaSceneEnd(end);
  if (!clean) return {};
  return {
    ...(clean.kind ? { kind: clean.kind } : {}),
    ...(clean.kind === "goto" && clean.sceneId ? { sceneId: clean.sceneId } : {}),
    ...(clean.auto === true ? { auto: true } : {}),
  };
}

function serializeSceneActionFields(action: EnramadaSceneAction): Record<string, unknown> {
  const end = action.kind === "goto" ? cleanEnramadaSceneEnd(action.end) : undefined;
  return {
    kind: action.kind,
    ...(action.kind === "goto" && action.sceneId ? { sceneId: action.sceneId } : {}),
    ...(action.kind === "url" && action.url ? { url: action.url } : {}),
    ...(end ? { end: serializeSceneEndFields(end) } : {}),
  };
}

/** Texto de una línea (título/subtítulo/etiqueta) sin controles ni saltos. */
function cleanHubLine(raw: unknown, max: number): string {
  if (typeof raw !== "string") return "";
  return raw
    .replace(/[\u0000-\u001f\u007f]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max)
    .trim();
}

/** Nombre visible de escena (≤ 80, una línea). */
export function cleanEnramadaSceneName(raw: unknown, fallback = "Escena"): string {
  return cleanHubLine(raw, ENRAMADA_MAX_SCENE_NAME) || fallback;
}

export type EnramadaHubButtonStyle = "solid" | "outline" | "ghost";
export const ENRAMADA_HUB_BUTTON_STYLES: readonly EnramadaHubButtonStyle[] = ["solid", "outline", "ghost"];

/** Topes de los textos ricos de una tarjeta/elemento del Hub. */
export const ENRAMADA_MAX_HUB_NOTE = 240;
export const ENRAMADA_MAX_HUB_TOOLTIP = 160;
/** Caja por defecto de una tarjeta/elemento del Hub (coordenadas del lienzo). */
export const ENRAMADA_HUB_CARD_DEFAULT_W = 440;
export const ENRAMADA_HUB_CARD_DEFAULT_H = 210;
/** Tope total de elementos colocables del Hub (botones + tarjetas). */
export const ENRAMADA_MAX_HUB_ELEMENTS = ENRAMADA_MAX_HUB_BUTTONS;

/** Efecto de hover/énfasis de un elemento del Hub (Presentar/export). */
export type EnramadaHubHover = "none" | "lift" | "glow" | "zoom" | "wobble";
export const ENRAMADA_HUB_HOVERS: readonly EnramadaHubHover[] = ["none", "lift", "glow", "zoom", "wobble"];
export const ENRAMADA_HUB_HOVER_LABELS: Record<EnramadaHubHover, { es: string; en: string; pt: string; fr: string; de: string }> = {
  none: { es: "Sin hover", en: "No hover", pt: "Sem hover", fr: "Sans survol", de: "Ohne Hover" },
  lift: { es: "Elevar", en: "Lift", pt: "Elevar", fr: "Soulever", de: "Anheben" },
  glow: { es: "Halo", en: "Glow", pt: "Halo", fr: "Halo", de: "Halo" },
  zoom: { es: "Acercar", en: "Zoom", pt: "Aproximar", fr: "Zoomer", de: "Vergrößern" },
  wobble: { es: "Balanceo", en: "Wobble", pt: "Balanço", fr: "Oscillation", de: "Wackeln" },
};
export function isEnramadaHubHover(v: unknown): v is EnramadaHubHover {
  return typeof v === "string" && (ENRAMADA_HUB_HOVERS as readonly string[]).includes(v);
}

/**
 * Campos ricos de una TARJETA/ELEMENTO del Hub (reutiliza el modelo visual de
 * los nodos de Enramada: estilo, color, icono de línea, icono ilustrado,
 * imagen embebida, efecto de revelado, énfasis, hover, sensación y tooltip).
 * Todos opcionales; se guardan sólo los válidos.
 */
export interface EnramadaHubCard {
  /** Estilo visual del nodo (card/glass/capsule/pod/bubble/medal/disco); ausente = card. */
  style?: EnramadaNodeStyle;
  /** Nota breve bajo el título (≤ 240, una línea). */
  note?: string;
  /** Marca ligera (icono de línea del catálogo de nodos). */
  icon?: EnramadaIcon;
  /** Icono ilustrado de la biblioteca (`/iconos`, id `coleccion/slug`). */
  iconArt?: string;
  /** Imagen embebida data:image/(png|jpeg|jpg|webp|gif);base64,… (≤ 2 MB). */
  image?: string;
  /** Efecto especial de revelado al entrar (catálogo de efectos de Enramada). */
  effect?: EnramadaEffectId;
  /** Énfasis continuo (latido, halo, estrobo, flotar, rebote, órbita). */
  emphasis?: EnramadaEmphasis;
  /** Efecto al pasar el cursor / enfocar (Presentar y HTML). */
  hover?: EnramadaHubHover;
  /** Sensación cinematográfica al pulsar (catálogo de sensaciones de Enramada). */
  sensation?: EnramadaSensationChoice;
  /** Descripción/tooltip opcional (≤ 160). */
  tooltip?: string;
}

/** Sanea los campos ricos de una tarjeta del Hub; undefined si no queda nada válido. */
export function cleanEnramadaHubCard(raw: unknown): EnramadaHubCard | undefined {
  if (!isRec(raw)) return undefined;
  const out: EnramadaHubCard = {};
  if (isEnramadaStyle(raw.style)) out.style = raw.style;
  const note = cleanHubLine(raw.note, ENRAMADA_MAX_HUB_NOTE);
  if (note) out.note = note;
  if (isEnramadaIcon(raw.icon)) out.icon = raw.icon;
  if (isIconArtId(raw.iconArt)) out.iconArt = raw.iconArt;
  const image = cleanActDataUrl(raw.image, ACT_IMAGE_DATA_RE, ENRAMADA_ACT_IMAGE_MIN_BYTES, ENRAMADA_ACT_IMAGE_MAX_BYTES);
  if (image) out.image = image;
  if (isEnramadaEffect(raw.effect)) out.effect = raw.effect;
  const emphasis = cleanEmphasis(raw.emphasis);
  if (emphasis) out.emphasis = emphasis;
  if (isEnramadaHubHover(raw.hover) && raw.hover !== "none") out.hover = raw.hover;
  const sensation = cleanNodeSensation(raw.sensation);
  if (sensation) out.sensation = sensation;
  const tooltip = cleanHubLine(raw.tooltip, ENRAMADA_MAX_HUB_TOOLTIP);
  if (tooltip) out.tooltip = tooltip;
  return Object.keys(out).length > 0 ? out : undefined;
}

/* ------------------------------------------------------------------ */

/* ------------------------------------------------------------------ */

export const ENRAMADA_HUB_MEDIA_KINDS = ["image", "shape", "icon", "qr", "textart", "emoji", "tablero", "trazado"] as const;
export type EnramadaHubMediaKind = (typeof ENRAMADA_HUB_MEDIA_KINDS)[number];
/** Tipos de elemento colocable del Hub (`"button"` = botón simple sin `kind`). */
export type EnramadaHubElementKind = "button" | "card" | EnramadaHubMediaKind;

export function isEnramadaHubMediaKind(v: unknown): v is EnramadaHubMediaKind {
  return typeof v === "string" && (ENRAMADA_HUB_MEDIA_KINDS as readonly string[]).includes(v);
}

/** Topes de los recursos multimedia del Hub. */
export const ENRAMADA_MAX_HUB_IMAGE_BYTES = 4 * 1024 * 1024;
export const ENRAMADA_MAX_HUB_MEDIA_ALT = 120;
export const ENRAMADA_MAX_HUB_QR_TEXT = 500;
/** Mínimo de bytes decodificados para aceptar un data URL embebido (evita basura). */
const ENRAMADA_HUB_MEDIA_MIN_BYTES = 16;
const ENRAMADA_HUB_ICON_DEFAULT_ART = "fluent3d/star";
/** Caja/etiqueta por defecto de cada tipo de elemento multimedia. */
export const ENRAMADA_HUB_MEDIA_DEFAULTS: Record<
  EnramadaHubMediaKind,
  { w: number; h: number; x: number; y: number; label: string; labelEn: string; labelPt: string; labelFr: string; labelDe: string }
> = {
  image: { w: 440, h: 300, x: 180, y: 290, label: "Imagen", labelEn: "Image", labelPt: "Imagem", labelFr: "Image", labelDe: "Bild" },
  shape: { w: 220, h: 160, x: 180, y: 340, label: "Forma", labelEn: "Shape", labelPt: "Forma", labelFr: "Forme", labelDe: "Form" },
  icon: { w: 160, h: 160, x: 180, y: 340, label: "Icono", labelEn: "Icon", labelPt: "Ícone", labelFr: "Icône", labelDe: "Symbol" },
  qr: { w: 240, h: 240, x: 180, y: 340, label: "QR", labelEn: "QR", labelPt: "QR", labelFr: "QR", labelDe: "QR" },
  textart: { w: 560, h: 260, x: 160, y: 300, label: "TextArt", labelEn: "TextArt", labelPt: "TextArt", labelFr: "TextArt", labelDe: "TextArt" },
  emoji: { w: 140, h: 140, x: 180, y: 340, label: "Emoji", labelEn: "Emoji", labelPt: "Emoji", labelFr: "Emoji", labelDe: "Emoji" },
  tablero: { w: 720, h: 460, x: 180, y: 220, label: "Tablero", labelEn: "Board", labelPt: "Painel", labelFr: "Tableau", labelDe: "Tafel" },
  trazado: { w: 260, h: 200, x: 180, y: 330, label: "Trazado", labelEn: "Path", labelPt: "Traçado", labelFr: "Tracé", labelDe: "Pfad" },
};

/** Formas geométricas dibujables de un elemento `shape`. */
export const ENRAMADA_HUB_SHAPES = ["rect", "round", "ellipse", "line", "triangle", "star", "arrow"] as const;
export type EnramadaHubShapeKind = (typeof ENRAMADA_HUB_SHAPES)[number];
export const ENRAMADA_HUB_SHAPE_LABELS: Record<EnramadaHubShapeKind, { es: string; en: string; pt: string; fr: string; de: string }> = {
  rect: { es: "Rectángulo", en: "Rectangle", pt: "Retângulo", fr: "Rectangle", de: "Rechteck" },
  round: { es: "Rectángulo redondeado", en: "Rounded rectangle", pt: "Retângulo arredondado", fr: "Rectangle arrondi", de: "Abgerundetes Rechteck" },
  ellipse: { es: "Elipse", en: "Ellipse", pt: "Elipse", fr: "Ellipse", de: "Ellipse" },
  line: { es: "Línea", en: "Line", pt: "Linha", fr: "Ligne", de: "Linie" },
  triangle: { es: "Triángulo", en: "Triangle", pt: "Triângulo", fr: "Triangle", de: "Dreieck" },
  star: { es: "Estrella", en: "Star", pt: "Estrela", fr: "Étoile", de: "Stern" },
  arrow: { es: "Flecha", en: "Arrow", pt: "Seta", fr: "Flèche", de: "Pfeil" },
};
export function isEnramadaHubShape(v: unknown): v is EnramadaHubShapeKind {
  return typeof v === "string" && (ENRAMADA_HUB_SHAPES as readonly string[]).includes(v);
}

/**
 * Campos saneados de un elemento multimedia del Hub. Un mismo sub-objeto
 * `media` sirve a los cinco tipos; `cleanEnramadaHubMedia` conserva sólo los
 * campos válidos del tipo pedido (el resto se descarta sin romper el elemento).
 */
export interface EnramadaHubMedia {
  
  src?: string;
  
  fit?: "cover" | "contain";
  
  radius?: number;
  /** Opacidad 0..1 (ausente = 1). */
  opacity?: number;
  
  borderColor?: string;
  borderWidth?: number;
  /** Texto alternativo breve de imagen (≤ 120). */
  alt?: string;
  /** Forma: geometría (ausente = rect). */
  shape?: EnramadaHubShapeKind;
  /** Forma: relleno #rrggbb (ausente = color del elemento o acento del tema). */
  fill?: string;
  /** Forma: segundo color #rrggbb para degradado lineal (opcional). */
  fillTo?: string;
  /** Forma: color de trazo #rrggbb (opcional). */
  stroke?: string;
  /** Forma: ancho de trazo 0..40 px. */
  strokeWidth?: number;
  /** Forma: rotación en grados -180..180 (ausente = 0). */
  rotation?: number;
  /** Icono: id ilustrado de `/iconos` (`coleccion/slug`). */
  iconArt?: string;
  /** Icono: marca ligera del catálogo Enramada. */
  icon?: EnramadaIcon;
  /** Icono: color de tinte #rrggbb (opcional). */
  tint?: string;
  /** Icono: tamaño del glifo 24..800 px; QR: lado máximo 64..900 px. */
  size?: number;
  /** QR: contenido (≤ 500, una línea). */
  text?: string;
  /** QR: color de módulos y fondo #rrggbb (ausentes = negro/blanco). */
  fg?: string;
  bg?: string;
  /** QR: zona silenciosa en módulos 0..8 (ausente = 4). */
  margin?: number;
  /** TextArt: rótulo vectorial editable (sólo `kind === "textart"`). */
  textArt?: EnramadaTextArt;
  /** Forma rica: id del catálogo de Studio (`shape-star`, `shape-safety-…`) o `custom-polygon`. */
  shapeId?: string;
  /** Forma rica: texto interior (opcional, ≤160). */
  shapeText?: string;
  /** Forma/trazado: vértices normalizados 0..1 dentro de la caja (mín. 3 forma, 2 trazado). */
  points?: Array<[number, number]>;
  /** Trazado: cerrar el contorno (ausente = true). */
  closed?: boolean;
  /** Forma: trazo discontinuo. */
  dash?: boolean;
  /** Emoji: glifo (hasta 8 code points) y id de catálogo opcional. */
  emoji?: string;
  emojiId?: string;
  /** Tablero analítico libre (receta + filas/columnas + acabado). */
  tablero?: Tablero;
  /** Rotación libre en grados (−3600..3600) para cualquier objeto (además de `rotation` legado). */
  rotationDeg?: number;
  /** Giro continuo opcional (grados/seg y sentido). */
  spin?: boolean;
  spinSpeed?: number;
  spinDir?: 1 | -1;
  /** Ruta de movimiento determinista (línea, rectángulo, círculo, ocho, zigzag, onda o puntos). */
  motion?: SceneMotion;
  flipX?: boolean;
  flipY?: boolean;
}

/** Número finito acotado y redondeado a `digits` decimales, o undefined. */
function cleanHubNumber(raw: unknown, lo: number, hi: number, digits = 0): number | undefined {
  if (typeof raw !== "number" || !Number.isFinite(raw)) return undefined;
  const k = 10 ** digits;
  return Math.round(Math.min(hi, Math.max(lo, raw)) * k) / k;
}

function cleanHubEmoji(raw: unknown): string | undefined {
  if (typeof raw !== "string") return undefined;
  const s = raw.trim();
  if (!s || /[\u0000-\u001f\u007f]/.test(s)) return undefined;
  const chars = Array.from(s);
  if (chars.length > 8) return undefined;
  return chars.join("");
}

function cleanHubNormPoints(raw: unknown, min: number): Array<[number, number]> | undefined {
  if (!Array.isArray(raw)) return undefined;
  const out: Array<[number, number]> = [];
  for (const item of raw.slice(0, 200)) {
    let x: unknown;
    let y: unknown;
    if (Array.isArray(item)) {
      x = item[0];
      y = item[1];
    } else if (isRec(item)) {
      x = item.x;
      y = item.y;
    }
    if (typeof x !== "number" || !Number.isFinite(x) || typeof y !== "number" || !Number.isFinite(y)) continue;
    out.push([Math.round(Math.min(1, Math.max(0, x)) * 100) / 100, Math.round(Math.min(1, Math.max(0, y)) * 100) / 100]);
    if (out.length >= 64) break;
  }
  return out.length >= min ? out : undefined;
}

function cleanHubRichShapeFields(raw: Record<string, unknown>): Partial<EnramadaHubMedia> | undefined {
  const out: Partial<EnramadaHubMedia> = {};
  if (typeof raw.shapeId === "string") {
    const id = raw.shapeId.trim();
    if (id === "custom-polygon") {
      const points = cleanHubNormPoints(raw.points, 3);
      if (points) {
        out.shapeId = "custom-polygon";
        out.points = points;
      }
    } else {
      const def = sceneShapeDef(id) ?? sceneSafetyDef(id);
      if (def) out.shapeId = def.id;
    }
  } else if (Array.isArray(raw.points)) {
    const points = cleanHubNormPoints(raw.points, 3);
    if (points) {
      out.shapeId = "custom-polygon";
      out.points = points;
    }
  }
  const text = cleanHubLine(raw.shapeText, 160);
  if (text) out.shapeText = text;
  if (raw.dash === true) out.dash = true;
  if (typeof raw.closed === "boolean") out.closed = raw.closed;
  return Object.keys(out).length > 0 ? out : undefined;
}

/** Sanea `media` según el tipo de elemento: sólo campos válidos y acotados de ese tipo. */
export function cleanEnramadaHubMedia(raw: unknown, kind: EnramadaHubMediaKind): EnramadaHubMedia | undefined {
  if (!isRec(raw)) return undefined;
  const out: EnramadaHubMedia = {};
  if (kind === "image") {
    const src = cleanActDataUrl(raw.src, ACT_IMAGE_DATA_RE, ENRAMADA_HUB_MEDIA_MIN_BYTES, ENRAMADA_MAX_HUB_IMAGE_BYTES);
    if (src) out.src = src;
    if (raw.fit === "cover" || raw.fit === "contain") out.fit = raw.fit;
    const radius = cleanHubNumber(raw.radius, 0, 80, 0);
    if (radius !== undefined) out.radius = radius;
    const opacity = cleanHubNumber(raw.opacity, 0, 1, 2);
    if (opacity !== undefined) out.opacity = opacity;
    const borderColor = cleanEnramadaColor(raw.borderColor);
    if (borderColor) out.borderColor = borderColor;
    const borderWidth = cleanHubNumber(raw.borderWidth, 0, 12, 0);
    if (borderWidth !== undefined) out.borderWidth = borderWidth;
    const alt = cleanHubLine(raw.alt, ENRAMADA_MAX_HUB_MEDIA_ALT);
    if (alt) out.alt = alt;
  }  else if (kind === "shape") {
    if (isEnramadaHubShape(raw.shape)) out.shape = raw.shape;
    const fill = cleanEnramadaColor(raw.fill);
    if (fill) out.fill = fill;
    const fillTo = cleanEnramadaColor(raw.fillTo);
    if (fillTo) out.fillTo = fillTo;
    const stroke = cleanEnramadaColor(raw.stroke);
    if (stroke) out.stroke = stroke;
    const strokeWidth = cleanHubNumber(raw.strokeWidth, 0, 40, 0);
    if (strokeWidth !== undefined) out.strokeWidth = strokeWidth;
    const radius = cleanHubNumber(raw.radius, 0, 300, 0);
    if (radius !== undefined) out.radius = radius;
    const opacity = cleanHubNumber(raw.opacity, 0, 1, 2);
    if (opacity !== undefined) out.opacity = opacity;
    const rotation = cleanHubNumber(raw.rotation, -180, 180, 1);
    if (rotation !== undefined) out.rotation = rotation;
    const richShape = cleanHubRichShapeFields(raw);
    if (richShape) Object.assign(out, richShape);
  } else if (kind === "icon") {
    if (isIconArtId(raw.iconArt)) out.iconArt = raw.iconArt;
    if (isEnramadaIcon(raw.icon)) out.icon = raw.icon;
    const tint = cleanEnramadaColor(raw.tint);
    if (tint) out.tint = tint;
    const size = cleanHubNumber(raw.size, 24, 800, 0);
    if (size !== undefined) out.size = size;
  } else if (kind === "qr") {
    const text = cleanHubLine(raw.text, ENRAMADA_MAX_HUB_QR_TEXT);
    if (text) out.text = text;
    const fg = cleanEnramadaColor(raw.fg);
    if (fg) out.fg = fg;
    const bg = cleanEnramadaColor(raw.bg);
    if (bg) out.bg = bg;
    const margin = cleanHubNumber(raw.margin, 0, 8, 0);
    if (margin !== undefined) out.margin = margin;
    const radius = cleanHubNumber(raw.radius, 0, 80, 0);
    if (radius !== undefined) out.radius = radius;
    const size = cleanHubNumber(raw.size, 64, 900, 0);
    if (size !== undefined) out.size = size;
  } else if (kind === "textart") {
    const textArt = cleanEnramadaTextArt(raw.textArt);
    if (textArt) out.textArt = textArt;
  } else if (kind === "emoji") {
    const edef = typeof raw.emojiId === "string" ? sceneEmojiDef(raw.emojiId) : undefined;
    const emoji = cleanHubEmoji(raw.emoji) ?? edef?.glyph;
    if (!emoji) return undefined;
    out.emoji = emoji;
    if (edef) out.emojiId = edef.id;
    const opacity = cleanHubNumber(raw.opacity, 0, 1, 2);
    if (opacity !== undefined) out.opacity = opacity;
  } else if (kind === "tablero") {
    const tablero = cleanTablero(raw.tablero);
    if (!tablero) return undefined;
    out.tablero = tablero;
    const opacity = cleanHubNumber(raw.opacity, 0, 1, 2);
    if (opacity !== undefined) out.opacity = opacity;
    const radius = cleanHubNumber(raw.radius, 0, 300, 0);
    if (radius !== undefined) out.radius = radius;
  }  else if (kind === "trazado") {
    const points = cleanHubNormPoints(raw.points, 2);
    if (!points) return undefined;
    out.shapeId = "custom-polygon";
    out.points = points;
    out.closed = raw.closed !== false;
    const fill = cleanEnramadaColor(raw.fill);
    if (fill) out.fill = fill;
    const fillTo = cleanEnramadaColor(raw.fillTo);
    if (fillTo) out.fillTo = fillTo;
    const stroke = cleanEnramadaColor(raw.stroke);
    if (stroke) out.stroke = stroke;
    const strokeWidth = cleanHubNumber(raw.strokeWidth, 0, 40, 0);
    if (strokeWidth !== undefined) out.strokeWidth = strokeWidth;
    const op = cleanHubNumber(raw.opacity, 0, 1, 2);
    if (op !== undefined) out.opacity = op;
    const shapeText = cleanHubLine(raw.shapeText ?? raw.text, 160);
    if (shapeText) out.shapeText = shapeText;
    if (raw.dash === true) out.dash = true;
  }
  /* Transformación libre (rotación en grados, giro y ruta) común a todo objeto. */
  const rotDeg = cleanSceneRotation(raw.rotationDeg);
  if (rotDeg !== undefined && rotDeg !== 0) out.rotationDeg = rotDeg;
  if (raw.spin === true) out.spin = true;
  const spinSpeed = cleanSceneSpinSpeed(raw.spinSpeed);
  if (spinSpeed !== undefined) out.spinSpeed = spinSpeed;
  const spinDir = cleanSceneSpinDir(raw.spinDir);
  if (spinDir === -1) out.spinDir = -1;
  const motion = cleanSceneMotion(raw.motion);
  if (motion) out.motion = motion;
  if (raw.flipX === true) out.flipX = true;
  if (raw.flipY === true) out.flipY = true;
  return Object.keys(out).length > 0 ? out : undefined;
}

/** Medios iniciales visibles al insertar un elemento multimedia (texto/estado por defecto). */
export function hubMediaDefaultOf(kind: EnramadaHubMediaKind): EnramadaHubMedia {
  if (kind === "image") return { fit: "cover", radius: 16, opacity: 1 };
  if (kind === "shape") return { shape: "round", radius: 24, opacity: 1, rotation: 0 };
  if (kind === "icon") return { iconArt: ENRAMADA_HUB_ICON_DEFAULT_ART, size: 140 };
  if (kind === "textart") return { textArt: defaultEnramadaTextArt() };
  if (kind === "emoji") return { emoji: "✨", opacity: 1 };
  if (kind === "tablero") return { tablero: defaultTablero("comparador", [], "es"), opacity: 1, radius: 16 };
  if (kind === "trazado")
    return { shapeId: "custom-polygon", points: [[0.1, 0.8], [0.35, 0.2], [0.65, 0.65], [0.9, 0.3]], closed: true, stroke: "#2dd4bf", strokeWidth: 4, opacity: 1 };
  return { text: "Enramada", fg: "#000000", bg: "#ffffff", margin: 4, radius: 12, size: 240 };
}

/** Serializa `media` con orden estable de claves (roundtrip exacto). */
function serializeHubMediaFields(m: EnramadaHubMedia): Record<string, unknown> {
  return {
    ...(m.src ? { src: m.src } : {}),
    ...(m.fit ? { fit: m.fit } : {}),
    ...(m.radius !== undefined ? { radius: m.radius } : {}),
    ...(m.opacity !== undefined ? { opacity: m.opacity } : {}),
    ...(m.borderColor ? { borderColor: m.borderColor } : {}),
    ...(m.borderWidth !== undefined ? { borderWidth: m.borderWidth } : {}),
    ...(m.alt ? { alt: m.alt } : {}),
    ...(m.shape ? { shape: m.shape } : {}),
    ...(m.fill ? { fill: m.fill } : {}),
    ...(m.fillTo ? { fillTo: m.fillTo } : {}),
    ...(m.stroke ? { stroke: m.stroke } : {}),
    ...(m.strokeWidth !== undefined ? { strokeWidth: m.strokeWidth } : {}),
    ...(m.rotation !== undefined ? { rotation: m.rotation } : {}),
    ...(m.shapeId ? { shapeId: m.shapeId } : {}),
    ...(m.shapeText ? { shapeText: m.shapeText } : {}),
    ...(m.points ? { points: m.points.map((p) => [p[0], p[1]]) } : {}),
    ...(m.closed !== undefined ? { closed: m.closed } : {}),
    ...(m.dash ? { dash: true } : {}),
    ...(m.emoji ? { emoji: m.emoji } : {}),
    ...(m.emojiId ? { emojiId: m.emojiId } : {}),
    ...(m.iconArt ? { iconArt: m.iconArt } : {}),
    ...(m.icon ? { icon: m.icon } : {}),
    ...(m.tint ? { tint: m.tint } : {}),
    ...(m.size !== undefined ? { size: m.size } : {}),
    ...(m.text ? { text: m.text } : {}),
    ...(m.fg ? { fg: m.fg } : {}),
    ...(m.bg ? { bg: m.bg } : {}),
    ...(m.margin !== undefined ? { margin: m.margin } : {}),
    ...(m.tablero ? { tablero: JSON.parse(JSON.stringify(m.tablero)) as Tablero } : {}),
    ...(m.rotationDeg !== undefined ? { rotationDeg: m.rotationDeg } : {}),
    ...(m.spin ? { spin: true } : {}),
    ...(m.spinSpeed !== undefined ? { spinSpeed: m.spinSpeed } : {}),
    ...(m.spinDir === -1 ? { spinDir: -1 } : {}),
    ...(m.motion
      ? {
          motion: {
            kind: m.motion.kind,
            mode: m.motion.mode,
            speed: m.motion.speed,
            phase: m.motion.phase,
            ...(m.motion.w !== undefined ? { w: m.motion.w } : {}),
            ...(m.motion.h !== undefined ? { h: m.motion.h } : {}),
            ...(m.motion.points ? { points: m.motion.points.map((p) => [p[0], p[1]]) } : {}),
            ...(m.motion.closed !== undefined ? { closed: m.motion.closed } : {}),
            ...(m.motion.smooth !== undefined ? { smooth: m.motion.smooth } : {}),
            ...(m.motion.autoOrient ? { autoOrient: true } : {}),
          },
        }
      : {}),
    ...(m.flipX ? { flipX: true } : {}),
    ...(m.flipY ? { flipY: true } : {}),
    ...(m.textArt
      ? {
          textArt: {
            presetId: m.textArt.presetId,
            text: m.textArt.text,
            locale: m.textArt.locale,
            fontSize: m.textArt.fontSize,
            width: m.textArt.width,
            colors: { ...m.textArt.colors },
            ...(m.textArt.align ? { align: m.textArt.align } : {}),
          },
        }
      : {}),
  };
}

/**
 * Configuración de REJILLA, SNAP y GUÍAS de diseño de una escena Hub.
 * Sólo afecta al EDITOR (nunca a Presentar, exportación, portada ni miniaturas).
 * Todos los campos son opcionales: los defaults (rejilla 16 px, snap y guías
 * ON, sin guías manuales) los resuelve `hubGuideConfigOf` (`src/core/hubGuides.ts`).
 * Un Hub sin `grid` se comporta como si lo tuviera por defecto y se serializa
 * sin el campo; sólo se guarda lo que difiere de los defaults.
 */
export interface EnramadaHubGrid {
  /** Rejilla sutil visible en edición (ausente = true). */
  on?: boolean;
  /** Paso de la rejilla en px lógicos (ausente = 16; rango 4..64). */
  size?: number;
  /** Imantar a rejilla/elementos/ejes/guías (ausente = true). */
  snap?: boolean;
  /** Guías inteligentes, reglas y guías manuales visibles (ausente = true). */
  guides?: boolean;
  /** Guías manuales por eje (0..1600 / 0..900; se conservan aunque `guides` esté en false). */
  manual?: { x?: number[]; y?: number[] };
}

/** Sanea las guías manuales de un eje: finitas, 0.1 px, dentro de 0..max, únicas y con tope. */
function cleanHubManualGuides(raw: unknown, max: number): number[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const out: number[] = [];
  for (const v of raw) {
    if (out.length >= ENRAMADA_MAX_HUB_MANUAL_GUIDES) break;
    if (typeof v !== "number" || !Number.isFinite(v)) continue;
    const n = Math.round(Math.min(max, Math.max(0, v)) * 10) / 10;
    if (!out.includes(n)) out.push(n);
  }
  return out.length > 0 ? out : undefined;
}

/**
 * Sanea la configuración de rejilla/snap/guías del Hub. Devuelve `undefined`
 * si no queda nada distinto de los defaults (un Hub antiguo no añade `grid` al
 * serializar; apagar y volver a encender todo vuelve a dejarlo sin campo).
 */
export function cleanEnramadaHubGrid(raw: unknown): EnramadaHubGrid | undefined {
  if (!isRec(raw)) return undefined;
  const out: EnramadaHubGrid = {};
  if (raw.on === false) out.on = false;
  if (typeof raw.size === "number" && Number.isFinite(raw.size)) {
    const size = Math.round(Math.min(ENRAMADA_HUB_GRID_MAX_STEP, Math.max(ENRAMADA_HUB_GRID_MIN_STEP, raw.size)));
    if (size !== ENRAMADA_HUB_GRID_STEP) out.size = size;
  }
  if (raw.snap === false) out.snap = false;
  if (raw.guides === false) out.guides = false;
  if (isRec(raw.manual)) {
    const x = cleanHubManualGuides(raw.manual.x, ENRAMADA_HUB_W);
    const y = cleanHubManualGuides(raw.manual.y, ENRAMADA_HUB_H);
    if (x || y) out.manual = { ...(x ? { x } : {}), ...(y ? { y } : {}) };
  }
  return Object.keys(out).length > 0 ? out : undefined;
}

/** Copia profunda de la config de rejilla/guías (duplicar escena, props inmutables). */
export function cloneEnramadaHubGrid(grid: EnramadaHubGrid | undefined): EnramadaHubGrid | undefined {
  return cleanEnramadaHubGrid(grid);
}

export interface EnramadaHubButton {
  id: string;
  label: string;
  /** Caja en coordenadas del lienzo del Hub (1600×900). */
  x: number;
  y: number;
  w: number;
  h: number;
  /** Color de acento #rrggbb (ausente = acento del tema). */
  color?: string;
  textColor?: string;
  style?: EnramadaHubButtonStyle;
  /** Efectos opcionales de un BOTÓN (las tarjetas usan `card`): revelado, énfasis, hover, sensación y tooltip. */
  effect?: EnramadaEffectId;
  emphasis?: EnramadaEmphasis;
  hover?: EnramadaHubHover;
  sensation?: EnramadaSensationChoice;
  tooltip?: string;
  
  kind?: "card" | EnramadaHubMediaKind;
  /** Campos ricos de la tarjeta (sólo si `kind === "card"`). */
  card?: EnramadaHubCard;
  
  media?: EnramadaHubMedia;
  /** Rotación libre en grados (−180..180) para botones y tarjetas; los medios usan `media.rotationDeg`. */
  rotationDeg?: number;
  action?: EnramadaSceneAction;
}

export function isEnramadaHubButtonStyle(v: unknown): v is EnramadaHubButtonStyle {
  return v === "solid" || v === "outline" || v === "ghost";
}

/** ¿El elemento del Hub es una tarjeta/elemento rico (no un botón simple)? */
export function isEnramadaHubCardElement(b: Pick<EnramadaHubButton, "kind"> | null | undefined): boolean {
  return !!b && b.kind === "card";
}


export function isEnramadaHubMediaElement(b: Pick<EnramadaHubButton, "kind"> | null | undefined): boolean {
  return !!b && isEnramadaHubMediaKind(b.kind);
}

/** Tipo efectivo de un elemento del Hub (`"button"` cuando no hay `kind`). */
export function hubElementKindOf(b: Pick<EnramadaHubButton, "kind"> | null | undefined): EnramadaHubElementKind {
  if (!b || !b.kind) return "button";
  return b.kind === "card" || isEnramadaHubMediaKind(b.kind) ? b.kind : "button";
}

/** Sanea un botón/elemento del Hub: id único, caja dentro del lienzo, tarjeta y acción válidas. */
export function cleanEnramadaHubButton(
  raw: unknown,
  index = 0,
  usedIds?: Set<string>,
  knownSceneIds?: ReadonlySet<string> | null,
): EnramadaHubButton | undefined {
  if (!isRec(raw)) return undefined;
  const used = usedIds ?? new Set<string>();
  let id = typeof raw.id === "string" ? raw.id.replace(/[\u0000-\u001f\u007f\s]+/g, "").slice(0, 64) : "";
  if (!id || used.has(id)) {
    let k = index + 1;
    while (used.has(`b${k}`)) k++;
    id = `b${k}`;
  }
  used.add(id);
  const card = raw.kind === "card";
  const mediaKind: EnramadaHubMediaKind | undefined = isEnramadaHubMediaKind(raw.kind) ? raw.kind : undefined;
  const isMedia = !!mediaKind;
  const mediaDef = mediaKind ? ENRAMADA_HUB_MEDIA_DEFAULTS[mediaKind] : null;
  const label = cleanHubLine(raw.label, 80) || (card ? "Tarjeta" : mediaDef ? mediaDef.label : "Botón");
  const defW = card ? ENRAMADA_HUB_CARD_DEFAULT_W : mediaDef ? mediaDef.w : 360;
  const defH = card ? ENRAMADA_HUB_CARD_DEFAULT_H : mediaDef ? mediaDef.h : 88;
  const w = round1(clamp(finiteOr(raw.w, defW), ENRAMADA_HUB_BUTTON_MIN_W, ENRAMADA_HUB_W));
  const h = round1(clamp(finiteOr(raw.h, defH), ENRAMADA_HUB_BUTTON_MIN_H, ENRAMADA_HUB_H));
  const x = round1(clamp(finiteOr(raw.x, 220), 0, ENRAMADA_HUB_W - w));
  const y = round1(clamp(finiteOr(raw.y, 320), 0, ENRAMADA_HUB_H - h));
  const color = cleanEnramadaColor(raw.color);
  const textColor = cleanEnramadaColor(raw.textColor);
  const style = isEnramadaHubButtonStyle(raw.style) ? raw.style : undefined;
  const effect = !card && !isMedia && isEnramadaEffect(raw.effect) ? raw.effect : undefined;
  const emphasis = card || isMedia ? undefined : cleanEmphasis(raw.emphasis);
  const hover = !card && !isMedia && isEnramadaHubHover(raw.hover) && raw.hover !== "none" ? raw.hover : undefined;
  const sensation = card || isMedia ? undefined : cleanNodeSensation(raw.sensation);
  const tooltip = card || isMedia ? undefined : cleanHubLine(raw.tooltip, ENRAMADA_MAX_HUB_TOOLTIP) || undefined;
  const action = cleanEnramadaSceneAction(raw.action, knownSceneIds);
  const rich = card ? cleanEnramadaHubCard(raw.card) ?? {} : undefined;
  const media = mediaKind ? cleanEnramadaHubMedia(raw.media, mediaKind) ?? {} : undefined;
  const rotationDeg = cleanSceneRotation(raw.rotationDeg);
  return {
    id,
    label,
    x,
    y,
    w,
    h,
    ...(color ? { color } : {}),
    ...(textColor ? { textColor } : {}),
    ...(style ? { style } : {}),
    ...(effect ? { effect } : {}),
    ...(emphasis ? { emphasis } : {}),
    ...(hover ? { hover } : {}),
    ...(sensation ? { sensation } : {}),
    ...(tooltip ? { tooltip } : {}),
    ...(card ? { kind: "card" as const, card: rich } : {}),
    ...(mediaKind ? { kind: mediaKind, media: media ?? {} } : {}),
    ...(rotationDeg !== undefined && rotationDeg !== 0 ? { rotationDeg } : {}),
    ...(action ? { action } : {}),
  };
}

/** Escena HUB: menú visual con título/subtítulo, tema, ambiente y elementos (botones/tarjetas). */
export interface EnramadaHubScene {
  id: string;
  name: string;
  type: "hub";
  title?: string;
  subtitle?: string;
  theme: EnramadaThemeName;
  backdrop?: EnramadaBackdrop;
  /** Semilla propia del Hub para fondo vivo/ambiente/bichos (ausente = 1337). */
  seed?: number;
  /** Bichos que pasean entre los elementos del Hub (ausente = "sober"). */
  critters?: EnramadaCritters;
  /** Efectos ambientales esporádicos; ausente = "on" (sólo se guarda "off"). */
  ambient?: EnramadaAmbient;
  /** Intro de bienvenida opcional de la escena Hub (Presentar/export). */
  intro?: EnramadaIntro;
  /** Rejilla, snap y guías de diseño (sólo editor; ausente = defaults). */
  grid?: EnramadaHubGrid;
  buttons: EnramadaHubButton[];
}

/** Campos de mapa/documento que vive dentro de una escena Enramada. */
export type EnramadaMapFields = Omit<EnramadaDoc, "format" | "version" | "meta" | "scenes" | "activeSceneId" | "project">;

/** Escena Enramada: mapa embebido (tema, semilla, nodos y ajustes del mapa). */
export interface EnramadaMapScene {
  id: string;
  name: string;
  type: "enramada";
  map: EnramadaMapFields;
  /** «Al terminar esta escena» (ausente = comportamiento por defecto). */
  end?: EnramadaSceneEnd;
}

export type EnramadaScene = EnramadaHubScene | EnramadaMapScene;

const SCENE_MAP_OPTIONAL_KEYS = [
  "numbering",
  "numberingConfig",
  "backdrop",
  "critters",
  "ambient",
  "rules",
  "motion",
  "timeline",
  "life",
  "groups",
  "relationships",
  "mapElements",
  "analysis",
  "intro",
  "card",
  "typing",
  "backgroundImage",
  "growth",
  "look",
  "lookPaper",
  "presentCamera",
  "presentTrazado",
  "colorCascade",
  "showOnlyKeywords",
] as const;

/** Extrae los campos de mapa/documento del nivel superior del doc (copia ligera). */
export function docMapFieldsOf(doc: EnramadaDoc): EnramadaMapFields {
  const out: Record<string, unknown> = { theme: doc.theme, seed: doc.seed, nodes: doc.nodes };
  const src = doc as unknown as Record<string, unknown>;
  for (const k of SCENE_MAP_OPTIONAL_KEYS) {
    if (src[k] !== undefined) out[k] = src[k];
  }
  return out as unknown as EnramadaMapFields;
}

/** Copia superficial segura de campos de mapa (nodos y listas nuevas). */
export function cloneEnramadaMapFields(fields: EnramadaMapFields): EnramadaMapFields {
  const out: Record<string, unknown> = {
    ...fields,
    nodes: fields.nodes.map((n) => ({ ...n })),
  };
  if (fields.growth) out.growth = { ...fields.growth };
  if (fields.groups) out.groups = fields.groups.map((g) => ({ ...g }));
  if (fields.relationships) out.relationships = fields.relationships.map((r) => ({ ...r }));
  if (fields.mapElements) {
    out.mapElements = fields.mapElements.map((el) => ({
      ...el,
      textArt: { ...el.textArt, colors: { ...el.textArt.colors } },
    }));
  }
  return out as unknown as EnramadaMapFields;
}

/** Documento con los campos de mapa reemplazados (conserva meta y escenas). */
export function withMapFieldsOnDoc(doc: EnramadaDoc, fields: EnramadaMapFields): EnramadaDoc {
  const next = { ...doc } as unknown as Record<string, unknown>;
  next.theme = fields.theme;
  next.seed = fields.seed;
  next.nodes = fields.nodes;
  const src = fields as unknown as Record<string, unknown>;
  for (const k of SCENE_MAP_OPTIONAL_KEYS) {
    if (src[k] === undefined) delete next[k];
    else next[k] = src[k];
  }
  delete next.show;
  return next as unknown as EnramadaDoc;
}

/** Sanea (parseo/serialización) una escena cruda; null si no es válida. */
function parseSceneObject(
  raw: unknown,
  index: number,
  usedIds: Set<string>,
  knownSceneIds?: ReadonlySet<string> | null,
): EnramadaScene | null {
  if (!isRec(raw)) return null;
  const type: EnramadaSceneType | null = raw.type === "hub" ? "hub" : raw.type === "enramada" ? "enramada" : null;
  if (!type) return null;
  let id = typeof raw.id === "string" ? raw.id.replace(/[\u0000-\u001f\u007f\s]+/g, "").slice(0, 64) : "";
  if (!id || usedIds.has(id)) {
    let k = index + 1;
    while (usedIds.has(`s${k}`)) k++;
    id = `s${k}`;
  }
  usedIds.add(id);
  const name = cleanEnramadaSceneName(raw.name, type === "hub" ? "Hub" : `Escena ${index + 1}`);
  if (type === "hub") {
    const clean = cleanEnramadaHubFields(raw as Partial<EnramadaHubScene>, knownSceneIds);
    return { id, name, type: "hub", ...clean };
  }
  /* Escena Enramada: el mapa embebido se normaliza con el mismo parser del doc. */
  const mapRaw = isRec(raw.map) ? raw.map : null;
  let parsed: EnramadaDoc | null = null;
  if (mapRaw && Array.isArray(mapRaw.nodes)) {
    const cleanMap: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(mapRaw)) {
      if (k === "scenes" || k === "activeSceneId" || k === "format" || k === "version" || k === "meta" || k === "project") continue;
      cleanMap[k] = v;
    }
    try {
      parsed = parseEnramadaDoc(
        JSON.stringify({ format: DOC_FORMAT, version: DOC_VERSION, meta: { title: name }, ...cleanMap }),
        { keepGotoActions: true },
      );
    } catch {
      parsed = null;
    }
  }
  if (!parsed) parsed = newEnramadaDoc(ENRAMADA_DEFAULT_THEME);
  const end = cleanEnramadaSceneEnd(raw.end, knownSceneIds);
  return { id, name, type: "enramada", map: docMapFieldsOf(parsed), ...(end ? { end } : {}) };
}

/** Normaliza la lista de escenas de un documento (ids únicos, acciones podadas). */
function normalizeDocScenes(
  rawScenes: unknown,
  rawActiveId: unknown,
  fallbackName: string,
): { scenes: EnramadaScene[]; activeSceneId: string } | null {
  if (!Array.isArray(rawScenes) || rawScenes.length === 0) return null;
  const used = new Set<string>();
  const scenes: EnramadaScene[] = [];
  for (let i = 0; i < rawScenes.length && scenes.length < ENRAMADA_MAX_SCENES; i++) {
    const scene = parseSceneObject(rawScenes[i], i, used, null);
    if (scene) scenes.push(scene);
  }
  if (scenes.length === 0) return null;
  const ids = new Set(scenes.map((s) => s.id));
  const pruned = scenes.map((s) => pruneSceneActions(s, ids));
  const activeRaw = typeof rawActiveId === "string" ? rawActiveId.trim() : "";
  const activeSceneId = activeRaw && ids.has(activeRaw) ? activeRaw : pruned[0].id;
  void fallbackName;
  return { scenes: pruned, activeSceneId };
}

/** Poda una acción `goto` inválida o su override `end` a escenas inexistentes. */
function pruneSceneActionOf<T extends { action?: EnramadaSceneAction }>(item: T, ids: ReadonlySet<string>): T {
  const action = item.action;
  if (!action || action.kind !== "goto") return item;
  if (!action.sceneId || !ids.has(action.sceneId)) {
    const { action: _a, ...rest } = item;
    return rest as T;
  }
  if (!action.end) return item;
  const end = cleanEnramadaSceneEnd(action.end, ids);
  if (sameEnramadaSceneEnd(action.end, end)) {
    /* Normaliza la forma (p. ej. quita campos vacíos) si hace falta. */
    if (end && Object.keys(end).length === Object.keys(action.end).length) return item;
    if (end) return { ...item, action: { ...action, end } } as T;
  }
  if (!end) {
    const { end: _e, ...restAction } = action;
    return { ...item, action: restAction } as T;
  }
  return { ...item, action: { ...action, end } } as T;
}

/** Quita acciones `goto` y overrides `end` que apunten a escenas inexistentes. */
function pruneSceneActions(scene: EnramadaScene, ids: ReadonlySet<string>): EnramadaScene {
  if (scene.type === "hub") {
    let changed = false;
    const buttons = scene.buttons.map((b) => {
      const next = pruneSceneActionOf(b, ids);
      if (next !== b) changed = true;
      return next as EnramadaHubButton;
    });
    return changed ? { ...scene, buttons } : scene;
  }
  let changed = false;
  const end = scene.end ? cleanEnramadaSceneEnd(scene.end, ids) : undefined;
  const endChanged = !sameEnramadaSceneEnd(scene.end, end);
  if (endChanged) changed = true;
  let nodes = scene.map.nodes;
  if (nodes.some((n) => n.action && n.action.kind === "goto")) {
    const nextNodes = nodes.map((n) => pruneSceneActionOf(n, ids) as EnramadaNode);
    if (nextNodes.some((n, i) => n !== nodes[i])) {
      nodes = nextNodes;
      changed = true;
    }
  }
  if (!changed) return scene;
  const nextScene: EnramadaMapScene = {
    id: scene.id,
    name: scene.name,
    type: "enramada",
    map: nodes === scene.map.nodes ? scene.map : { ...scene.map, nodes },
    ...(end ? { end } : {}),
  };
  return nextScene;
}

/** Poda acciones `goto` inválidas y overrides `end` en nodos del nivel superior. */
function pruneDocNodeActions(doc: EnramadaDoc, ids: ReadonlySet<string>): EnramadaDoc {
  if (!doc.nodes.some((n) => n.action && n.action.kind === "goto")) return doc;
  const nodes = doc.nodes.map((n) => pruneSceneActionOf(n, ids) as EnramadaNode);
  if (nodes.every((n, i) => n === doc.nodes[i])) return doc;
  return { ...doc, nodes };
}

/** Sanea los campos Hub de una escena (para ops del proyecto). */
export function cleanEnramadaHubFields(
  raw: Partial<EnramadaHubScene>,
  knownSceneIds?: ReadonlySet<string> | null,
): Pick<
  EnramadaHubScene,
  | "title"
  | "subtitle"
  | "theme"
  | "backdrop"
  | "seed"
  | "critters"
  | "ambient"
  | "intro"
  | "grid"
  | "buttons"
> {
  const title = cleanHubLine(raw.title, ENRAMADA_MAX_HUB_TITLE);
  const subtitle = cleanHubLine(raw.subtitle, ENRAMADA_MAX_HUB_SUBTITLE);
  const theme = isEnramadaTheme(raw.theme) ? raw.theme : ENRAMADA_DEFAULT_THEME;
  const grid = cleanEnramadaHubGrid(raw.grid);
  const backdrop = isEnramadaBackdrop(raw.backdrop) && raw.backdrop !== "none" ? raw.backdrop : undefined;
  const seedRaw = typeof raw.seed === "number" && Number.isFinite(raw.seed) ? Math.floor(raw.seed) : NaN;
  const seed = Number.isFinite(seedRaw) && seedRaw >= 1 && seedRaw <= 0x7ffffffe ? seedRaw : undefined;
  const critters = isEnramadaCritters(raw.critters) && raw.critters !== "sober" ? raw.critters : undefined;
  const ambient = isEnramadaAmbient(raw.ambient) && raw.ambient !== "on" ? raw.ambient : undefined;
  const intro = cleanEnramadaIntro(raw.intro);
  const usedButtons = new Set<string>();
  const buttons: EnramadaHubButton[] = [];
  const rawButtons = Array.isArray(raw.buttons) ? raw.buttons : [];
  for (const b of rawButtons) {
    if (buttons.length >= ENRAMADA_MAX_HUB_BUTTONS) break;
    const btn = cleanEnramadaHubButton(b, buttons.length, usedButtons, knownSceneIds);
    if (btn) buttons.push(btn);
  }
  return {
    ...(title ? { title } : {}),
    ...(subtitle ? { subtitle } : {}),
    theme,
    ...(backdrop ? { backdrop } : {}),
    ...(seed !== undefined ? { seed } : {}),
    ...(critters ? { critters } : {}),
    ...(ambient ? { ambient } : {}),
    ...(intro ? { intro } : {}),
    ...(grid ? { grid } : {}),
    buttons,
  };
}

/** Acción al pulsar un nodo (Presentar/HTML): `null` la quita. */
export function setNodeAction(map: EnramadaMap, id: string, action: EnramadaSceneAction | null): EnramadaMap {
  const node = map.nodes.find((n) => n.id === id);
  if (!node) return map;
  const clean = action ? cleanEnramadaSceneAction(action) : undefined;
  if (!clean) {
    if (node.action === undefined) return map;
    const next = map.nodes.map((n) => {
      if (n.id !== id) return n;
      const { action: _a, ...rest } = n;
      return rest as EnramadaNode;
    });
    return { ...map, nodes: next };
  }
  if (sameEnramadaSceneAction(node.action, clean)) return map;
  return { ...map, nodes: map.nodes.map((n) => (n.id === id ? { ...n, action: clean } : n)) };
}

/**
 * Sincroniza la escena Enramada activa con el mapa espejo del nivel superior
 * (el doc clásico siempre lleva el mapa activo en `theme/seed/nodes`). Si la
 * escena activa es un Hub, sincroniza la primera escena Enramada (espejo).
 * Sin `doc.scenes` devuelve el mismo doc (mapas clásicos: coste cero).
 */
export function syncDocScenes(doc: EnramadaDoc): EnramadaDoc {
  const scenes = doc.scenes;
  if (!scenes || scenes.length === 0) return doc;
  const activeId = doc.activeSceneId && scenes.some((s) => s.id === doc.activeSceneId) ? doc.activeSceneId : scenes[0].id;
  const active = scenes.find((s) => s.id === activeId) ?? scenes[0];
  const target = active.type === "enramada" ? active : scenes.find((s) => s.type === "enramada");
  if (!target || target.type !== "enramada") return doc;
  const fields = docMapFieldsOf(doc);
  if (sameMapFieldsLoose(target.map, fields)) return doc;
  const nextScenes = scenes.map((s) => (s === target ? ({ ...target, map: fields } as EnramadaScene) : s));
  return { ...doc, scenes: nextScenes, activeSceneId: active.id };
}

/** Igualdad barata (referencias) entre los campos de una escena y el espejo. */
function sameMapFieldsLoose(a: EnramadaMapFields, b: EnramadaMapFields): boolean {
  if (a.theme !== b.theme || a.seed !== b.seed || a.nodes !== b.nodes) return false;
  const ar = a as unknown as Record<string, unknown>;
  const br = b as unknown as Record<string, unknown>;
  for (const k of SCENE_MAP_OPTIONAL_KEYS) {
    if (ar[k] !== br[k]) return false;
  }
  return true;
}

/** Orden estable de claves de la tarjeta rica de un elemento del Hub al serializar. */
function serializeHubCardFields(card: EnramadaHubCard): Record<string, unknown> {
  return {
    ...(card.style ? { style: card.style } : {}),
    ...(card.note ? { note: card.note } : {}),
    ...(card.icon ? { icon: card.icon } : {}),
    ...(card.iconArt ? { iconArt: card.iconArt } : {}),
    ...(card.image ? { image: card.image } : {}),
    ...(card.effect ? { effect: card.effect } : {}),
    ...(card.emphasis ? { emphasis: card.emphasis } : {}),
    ...(card.hover ? { hover: card.hover } : {}),
    ...(card.sensation ? { sensation: card.sensation } : {}),
    ...(card.tooltip ? { tooltip: card.tooltip } : {}),
  };
}

/** Orden estable de claves de un botón/elemento del Hub al serializar. */
function serializeHubButtonFields(b: EnramadaHubButton): Record<string, unknown> {
  return {
    id: b.id,
    label: b.label,
    x: b.x,
    y: b.y,
    w: b.w,
    h: b.h,
    ...(b.color ? { color: b.color } : {}),
    ...(b.textColor ? { textColor: b.textColor } : {}),
    ...(b.style ? { style: b.style } : {}),
    ...(b.effect ? { effect: b.effect } : {}),
    ...(b.emphasis ? { emphasis: b.emphasis } : {}),
    ...(b.hover ? { hover: b.hover } : {}),
    ...(b.sensation ? { sensation: b.sensation } : {}),
    ...(b.tooltip ? { tooltip: b.tooltip } : {}),
    ...(b.kind === "card"
      ? { kind: "card", card: serializeHubCardFields(b.card ?? {}) }
      : isEnramadaHubMediaKind(b.kind)
        ? { kind: b.kind, media: serializeHubMediaFields(b.media ?? {}) }
        : {}),
    ...(typeof b.rotationDeg === "number" && b.rotationDeg !== 0 ? { rotationDeg: b.rotationDeg } : {}),
    ...(b.action ? { action: serializeSceneActionFields(b.action) } : {}),
  };
}

/** Orden estable de claves de la config de rejilla/guías del Hub al serializar. */
function serializeHubGridFields(g: EnramadaHubGrid): Record<string, unknown> {
  return {
    ...(g.on === false ? { on: false } : {}),
    ...(g.size !== undefined ? { size: g.size } : {}),
    ...(g.snap === false ? { snap: false } : {}),
    ...(g.guides === false ? { guides: false } : {}),
    ...(g.manual
      ? {
          manual: {
            ...(g.manual.x ? { x: [...g.manual.x] } : {}),
            ...(g.manual.y ? { y: [...g.manual.y] } : {}),
          },
        }
      : {}),
  };
}

/** Serializa una escena (Hub nativo o Enramada con su mapa embebido). */
function serializeSceneObject(scene: EnramadaScene, meta: EnramadaDocMeta, knownIds: ReadonlySet<string>, usedIds: Set<string>): Record<string, unknown> {
  let id = scene.id;
  if (!id || usedIds.has(id)) {
    let k = 1;
    while (usedIds.has(`s${k}`)) k++;
    id = `s${k}`;
  }
  usedIds.add(id);
  const name = cleanEnramadaSceneName(scene.name, scene.type === "hub" ? "Hub" : "Escena");
  if (scene.type === "hub") {
    const hub = cleanEnramadaHubFields(scene, knownIds);
    return {
      id,
      name,
      type: "hub",
      ...(hub.title ? { title: hub.title } : {}),
      ...(hub.subtitle ? { subtitle: hub.subtitle } : {}),
      theme: hub.theme,
      ...(hub.backdrop ? { backdrop: hub.backdrop } : {}),
      ...(hub.seed !== undefined ? { seed: hub.seed } : {}),
      ...(hub.critters ? { critters: hub.critters } : {}),
      ...(hub.ambient ? { ambient: hub.ambient } : {}),
      ...(hub.intro ? { intro: { ...hub.intro } } : {}),
      ...(hub.grid ? { grid: serializeHubGridFields(hub.grid) } : {}),
      buttons: hub.buttons.map((b) => serializeHubButtonFields(b)),
    };
  }
  const map = scene.map;
  const pseudo: EnramadaDoc = {
    format: DOC_FORMAT,
    version: DOC_VERSION,
    meta,
    ...map,
  };
  const out = JSON.parse(serializeEnramadaDoc(pseudo)) as Record<string, unknown>;
  delete out.format;
  delete out.version;
  delete out.meta;
  const end = cleanEnramadaSceneEnd(scene.end, knownIds);
  return {
    id,
    name,
    type: "enramada",
    ...(end ? { end: serializeSceneEndFields(end) } : {}),
    map: out,
  };
}

export interface EnramadaDocMeta {
  title: string;
  created: string;
  modified: string;
  app: string;
  /** `"template"` en archivos de plantilla (opcional, tolerante). */
  kind?: "template";
}

/** Preferencias de vida (Savia) guardadas opcionalmente dentro del `.enramada`. */
export interface EnramadaDocLife {
  vivacity: "calma" | "sobria" | "viva" | "explosiva";
  weather: "auto" | "despejado" | "brisa" | "aurora" | "tormenta" | "niebla";
  wind: number;
  sound: boolean;
}

function normalizeDocLife(raw: unknown): EnramadaDocLife | undefined {
  if (!isRec(raw)) return undefined;
  const v = raw.vivacity;
  const w = raw.weather;
  const vivacity: EnramadaDocLife["vivacity"] =
    v === "calma" || v === "sobria" || v === "viva" || v === "explosiva" ? v : "viva";
  const weather: EnramadaDocLife["weather"] =
    w === "auto" || w === "despejado" || w === "brisa" || w === "aurora" || w === "tormenta" || w === "niebla"
      ? w
      : "auto";
  const windRaw = typeof raw.wind === "number" && Number.isFinite(raw.wind) ? Math.round(raw.wind) : 50;
  return {
    vivacity,
    weather,
    wind: Math.max(0, Math.min(100, windRaw)),
    sound: raw.sound === true,
  };
}

/** Modo de colocación del editor que viaja con el proyecto (Libre/Estructurado/Ordenado). */
export type EnramadaDocPlacementMode = "free" | "hybrid" | "structured";

const ENRAMADA_DOC_LAYOUTS: readonly EnramadaLayout[] = ["auto", "radial", "right", "left", "both", "org", "tree", "cycle"];

function cleanDocLayout(raw: unknown): EnramadaLayout | undefined {
  return typeof raw === "string" && (ENRAMADA_DOC_LAYOUTS as readonly string[]).includes(raw)
    ? (raw as EnramadaLayout)
    : undefined;
}

function cleanDocPlacementMode(raw: unknown): EnramadaDocPlacementMode | undefined {
  if (raw === "free") return "free";
  if (raw === "hybrid") return "hybrid";
  if (raw === "structured" || raw === "ordered") return "structured";
  return undefined;
}

/** Archivo `.enramada` v1: `format`, `version`, `meta` + el mapa (`theme/seed/nodes`). */
export interface EnramadaDoc {
  format: typeof DOC_FORMAT;
  version: typeof DOC_VERSION;
  meta: EnramadaDocMeta;
  theme: EnramadaThemeName;
  seed: number;
  nodes: EnramadaNode[];
  /** Numeración automática visible (chip aparte del título) y orden de Presentar. */
  numbering?: boolean;
  /** Configuración de numeración (nivel máximo 1..8, formato, estilos por nivel). */
  numberingConfig?: EnramadaNumberingConfig;
  /** Fondo vivo de escena (efecto procedural; ausente = sólo tema). */
  backdrop?: EnramadaBackdrop;
  /** Bichos que caminan por los nexos; ausente = "sober" (sólo se guarda "off" | "vivo"). */
  critters?: EnramadaCritters;
  /** Efectos ambientales esporádicos; ausente = "on" (sólo se guarda "off"). */
  ambient?: EnramadaAmbient;
  /** Reglas de juego al completar tareas; ausente = defectos (abrir rama y celebrar sí, sonido no). */
  rules?: EnramadaRules;
  /** Animación de los nodos; ausente = "none". */
  motion?: EnramadaMotion;
  /** Duraciones propias del recorrido (Timeline ligera): nodeId → ms en
   *  [900, 20000]. Sólo guarda overrides; ausente = duración automática. */
  timeline?: Record<string, number>;
  /** Savia opcional del mapa (tolerante; ausente = preferencias de la app). */
  life?: EnramadaDocLife;
  /** Grupos visuales del mapa (opcional; `node.cluster` = id del grupo). */
  groups?: EnramadaGroup[];
  /** Relaciones cruzadas («Temas relacionados») del mapa (opcional, tope 120). */
  relationships?: EnramadaRelationship[];
  /** Objetos flotantes del mapa (rótulos TextArt; orden z = array). Opcional. */
  mapElements?: EnramadaMapElement[];
  /** Análisis IA del mapa (opcional; pins, puentes, pesos, conclusiones y perspectivas). */
  analysis?: EnramadaAnalysis;
  /** Guion del Espectáculo (opcional; actos/obertura/clímax/cierre). */
  show?: ShowScript;
  
  intro?: EnramadaIntro;
  /** Sobre vivo opcional (portada de felicitación/postal antes del mapa publicado/demo). */
  card?: EnramadaCard;
  /** Tecleo gradual de título y nota en Presentar (estilo respuesta de IA). */
  typing?: boolean;
  
  backgroundImage?: string;
  /** Crecimiento orgánico de las ramas (A10: taper, zarcillos y hojas); ausente = dibujo clásico. */
  growth?: EnramadaGrowth;
  
  look?: EnramadaLookId;
  /** Interruptor «Papel» de acuarela/boceto/tinta (ausente/false = fondo del tema). */
  lookPaper?: boolean;
  
  presentCamera?: PresentCameraPref;
  /** Trazado de Presentar/exportaciones elegido para este mapa (`"free"` | `"structured"`).
   *  Ausente = sigue el modo de colocación del editor. */
  presentTrazado?: PresentTraceMode;
  /** Color por rama en cascada a hijos y nexos (opt-in; ausente = sólo color por nodo). */
  colorCascade?: boolean;
  /** Modo «mostrar sólo palabras clave»: la etiqueta visible usa `effectiveKeyword` (opt-in; ausente = título). */
  showOnlyKeywords?: boolean;
  /** Proyecto con escenas: Hub y mapas embebidos (ausente = mapa clásico de
   *  una sola escena Enramada; el nivel superior espeja la escena activa). */
  scenes?: EnramadaScene[];
  /** Id de la escena activa cuando `scenes` existe (ausente/inválido = primera). */
  activeSceneId?: string;
  /** Disposición elegida en el editor (viaja con el proyecto y se restaura al abrir). */
  layout?: EnramadaLayout;
  /** Colocación elegida en el editor (libre | híbrido | ordenado). */
  placementMode?: EnramadaDocPlacementMode;
  /** Ficha y metadatos del proyecto (opcional; retrocompatible, viaja como `"project"`). */
  project?: EnramadaProjectMeta;
}

export function nowIso(): string {
  return new Date().toISOString();
}

/** Seed aleatoria sana (1..0x7ffffffe) para mapas nuevos. */
export function randomSeed(): number {
  return Math.floor(Math.random() * 0x7ffffffe) + 1;
}

const docMapCache = new WeakMap<EnramadaDoc, EnramadaMap>();

/** Vista `EnramadaMap` (compartida con Studio) del documento; cacheada por doc. */
export function docToMap(doc: EnramadaDoc): EnramadaMap {
  const numbering = doc.numbering === true;
  const numberingConfig = numbering ? cleanEnramadaNumberingConfig(doc.numberingConfig) : undefined;
  const backdrop = isEnramadaBackdrop(doc.backdrop) && doc.backdrop !== "none" ? doc.backdrop : undefined;
  const critters = isEnramadaCritters(doc.critters) && doc.critters !== "sober" ? doc.critters : undefined;
  const ambient = isEnramadaAmbient(doc.ambient) && doc.ambient !== "on" ? doc.ambient : undefined;
  const rules = cleanRules(doc.rules);
  const motion = cleanMotion(doc.motion);
  const groups = cleanGroups(doc.groups);
  const intro = cleanEnramadaIntro(doc.intro);
  const card = cleanEnramadaCard(doc.card);
  const typing = cleanTypingFlag(doc.typing);
  const backgroundImage = cleanBackgroundImage(doc.backgroundImage);
  const growth = cleanEnramadaGrowth(doc.growth);
  const look = cleanLook(doc.look);
  const lookPaper = doc.lookPaper === true;
  const presentCamera = cleanPresentCamera(doc.presentCamera);
  const presentTrazado = cleanPresentTraceMode(doc.presentTrazado);
  const colorCascade = cleanTypingFlag(doc.colorCascade);
  const showOnlyKeywords = cleanTypingFlag(doc.showOnlyKeywords);
  const relationships = cleanRelationships(doc.relationships, relationshipNodeIdsOf(doc.nodes));
  const mapElements = cleanEnramadaMapElements(doc.mapElements);
  const analysis = cleanEnramadaAnalysis(doc.analysis, relationshipNodeIdsOf(doc.nodes));
  const hit = docMapCache.get(doc);
  if (
    hit && hit.theme === doc.theme && hit.seed === doc.seed && hit.nodes === doc.nodes
    && (hit.numbering === true) === numbering && sameNumberingConfig(hit.numberingConfig, numberingConfig)
    && hit.backdrop === backdrop
    && hit.critters === critters && hit.ambient === ambient
    && sameRules(hit.rules, rules) && cleanMotion(hit.motion) === motion
    && JSON.stringify(cleanGroups(hit.groups)) === JSON.stringify(groups)
    && sameRelationships(hit.relationships, relationships)
    && sameEnramadaMapElements(hit.mapElements, mapElements)
    && sameEnramadaAnalysis(hit.analysis, analysis)
    && sameIntro(hit.intro, intro)
    && sameEnramadaCard(hit.card, card)
    && hit.typing === typing
    && hit.backgroundImage === backgroundImage
    && sameEnramadaGrowth(hit.growth, growth)
    && cleanLook(hit.look) === look
    && (hit.lookPaper === true) === lookPaper
    && samePresentCamera(hit.presentCamera, presentCamera)
    && samePresentTraceMode(hit.presentTrazado, presentTrazado)
    && hit.colorCascade === colorCascade
    && hit.showOnlyKeywords === showOnlyKeywords
  ) {
    return hit;
  }
  const map: EnramadaMap = {
    v: ENRAMADA_VERSION,
    theme: doc.theme,
    seed: doc.seed,
    nodes: doc.nodes,
    ...(numbering ? { numbering: true } : {}),
    ...(numberingConfig ? { numberingConfig } : {}),
    ...(backdrop ? { backdrop } : {}),
    ...(critters ? { critters } : {}),
    ...(ambient ? { ambient } : {}),
    ...(rules ? { rules } : {}),
    ...(motion ? { motion } : {}),
    ...(groups.length > 0 ? { groups } : {}),
    ...(relationships.length > 0 ? { relationships } : {}),
    ...(mapElements.length > 0 ? { mapElements } : {}),
    ...(analysis ? { analysis } : {}),
    ...(intro ? { intro } : {}),
    ...(card ? { card } : {}),
    ...(typing === true ? { typing: true } : typing === false ? { typing: false } : {}),
    ...(backgroundImage ? { backgroundImage } : {}),
    ...(growth ? { growth } : {}),
    ...(look !== "normal" ? { look } : {}),
    ...(lookPaper ? { lookPaper: true } : {}),
    ...(presentCamera ? { presentCamera } : {}),
    ...(presentTrazado ? { presentTrazado } : {}),
    ...(colorCascade !== undefined ? { colorCascade } : {}),
    ...(showOnlyKeywords !== undefined ? { showOnlyKeywords } : {}),
  };
  docMapCache.set(doc, map);
  return map;
}

/** Documento nuevo con el mapa resultante de una operación (conserva meta). */
export function withDocMap(doc: EnramadaDoc, map: EnramadaMap): EnramadaDoc {
  const numbering = doc.numbering === true || map.numbering === true;
  const numberingConfig = numbering
    ? cleanEnramadaNumberingConfig(map.numberingConfig) ?? cleanEnramadaNumberingConfig(doc.numberingConfig)
    : undefined;
  const backdrop = isEnramadaBackdrop(map.backdrop) && map.backdrop !== "none"
    ? map.backdrop
    : isEnramadaBackdrop(doc.backdrop) && doc.backdrop !== "none" ? doc.backdrop : undefined;
  const critters = isEnramadaCritters(map.critters) && map.critters !== "sober"
    ? map.critters
    : isEnramadaCritters(doc.critters) && doc.critters !== "sober" ? doc.critters : undefined;
  const ambient = isEnramadaAmbient(map.ambient) && map.ambient !== "on"
    ? map.ambient
    : isEnramadaAmbient(doc.ambient) && doc.ambient !== "on" ? doc.ambient : undefined;
  const rules = cleanRules(map.rules) ?? cleanRules(doc.rules);
  const motion = cleanMotion(map.motion) ?? cleanMotion(doc.motion);
  const groups = cleanGroups(map.groups);
  const intro = cleanEnramadaIntro(map.intro) ?? cleanEnramadaIntro(doc.intro);
  const card = cleanEnramadaCard(map.card) ?? cleanEnramadaCard(doc.card);
  const typing = cleanTypingFlag(doc.typing) ?? cleanTypingFlag(map.typing);
  const backgroundImage = cleanBackgroundImage(map.backgroundImage) ?? (map.backgroundImage === undefined ? cleanBackgroundImage(doc.backgroundImage) : undefined);
  const growth = map.growth !== undefined ? cleanEnramadaGrowth(map.growth) : cleanEnramadaGrowth(doc.growth);
  const look = map.look !== undefined ? cleanLook(map.look) : cleanLook(doc.look);
  const lookPaper = map.lookPaper !== undefined ? map.lookPaper === true : doc.lookPaper === true;
  const presentCamera = map.presentCamera !== undefined
    ? cleanPresentCamera(map.presentCamera)
    : cleanPresentCamera(doc.presentCamera);
  const presentTrazado = map.presentTrazado !== undefined
    ? cleanPresentTraceMode(map.presentTrazado)
    : cleanPresentTraceMode(doc.presentTrazado);
  /* colorCascade/showOnlyKeywords: el mapa es la fuente (como grupos/relaciones);
     ausentes en el mapa = desactivados (no se resucita el valor viejo del doc). */
  const colorCascade = cleanTypingFlag(map.colorCascade);
  const showOnlyKeywords = cleanTypingFlag(map.showOnlyKeywords);
  const relationships = cleanRelationships(map.relationships, relationshipNodeIdsOf(map.nodes));
  const mapElements = cleanEnramadaMapElements(map.mapElements);
  const analysis = cleanEnramadaAnalysis(map.analysis, relationshipNodeIdsOf(map.nodes));
  if (
    doc.theme === map.theme && doc.seed === map.seed && doc.nodes === map.nodes
    && (doc.numbering === true) === numbering && sameNumberingConfig(doc.numberingConfig, numberingConfig)
    && doc.backdrop === backdrop
    && doc.critters === critters && doc.ambient === ambient
    && sameRules(doc.rules, rules) && cleanMotion(doc.motion) === motion
    && JSON.stringify(cleanGroups(doc.groups)) === JSON.stringify(groups)
    && sameIntro(doc.intro, intro)
    && sameEnramadaCard(doc.card, card)
    && doc.typing === typing
    && cleanBackgroundImage(doc.backgroundImage) === backgroundImage
    && sameEnramadaGrowth(doc.growth, growth)
    && cleanLook(doc.look) === look
    && (doc.lookPaper === true) === lookPaper
    && samePresentCamera(doc.presentCamera, presentCamera)
    && samePresentTraceMode(doc.presentTrazado, presentTrazado)
    && doc.colorCascade === colorCascade
    && doc.showOnlyKeywords === showOnlyKeywords
    && sameRelationships(doc.relationships, relationships)
    && sameEnramadaMapElements(doc.mapElements, mapElements)
    && sameEnramadaAnalysis(doc.analysis, analysis)
  ) {
    return doc;
  }
  const next: EnramadaDoc = {
    ...doc,
    theme: map.theme,
    seed: map.seed,
    nodes: map.nodes,
    ...(numbering ? { numbering: true } : {}),
    ...(numberingConfig ? { numberingConfig } : {}),
    ...(backdrop ? { backdrop } : {}),
    ...(critters ? { critters } : {}),
    ...(ambient ? { ambient } : {}),
    ...(rules ? { rules } : {}),
    ...(motion ? { motion } : {}),
    ...(groups.length > 0 ? { groups } : {}),
    ...(relationships.length > 0 ? { relationships } : {}),
    ...(mapElements.length > 0 ? { mapElements } : {}),
    ...(analysis ? { analysis } : {}),
    ...(intro ? { intro } : {}),
    ...(card ? { card } : {}),
    ...(typing === true ? { typing: true } : typing === false ? { typing: false } : {}),
    ...(backgroundImage ? { backgroundImage } : {}),
    ...(growth ? { growth } : {}),
    ...(look !== "normal" ? { look } : {}),
    ...(lookPaper ? { lookPaper: true } : {}),
    ...(presentCamera ? { presentCamera } : {}),
    ...(presentTrazado ? { presentTrazado } : {}),
    ...(colorCascade !== undefined ? { colorCascade } : {}),
    ...(showOnlyKeywords !== undefined ? { showOnlyKeywords } : {}),
  };
  if (!intro) delete next.intro;
  if (!card) delete next.card;
  delete next.show;
  if (!numberingConfig) delete next.numberingConfig;
  if (relationships.length === 0) delete next.relationships;
  if (mapElements.length === 0) delete next.mapElements;
  if (!analysis) delete next.analysis;
  if (typing === undefined) delete next.typing;
  if (!backgroundImage) delete next.backgroundImage;
  if (!growth) delete next.growth;
  if (look === "normal") delete next.look;
  if (!lookPaper) delete next.lookPaper;
  if (!presentCamera) delete next.presentCamera;
  if (!presentTrazado) delete next.presentTrazado;
  if (colorCascade === undefined) delete next.colorCascade;
  if (showOnlyKeywords === undefined) delete next.showOnlyKeywords;
  /* Proyecto con escenas: el mapa editado se refleja en la escena Enramada activa. */
  return syncDocScenes(next);
}

function cleanTypingFlag(v: unknown): boolean | undefined {
  return v === true ? true : v === false ? false : undefined;
}

function finiteSeed(v: unknown): number {
  const n = typeof v === "number" ? v : typeof v === "string" && v.trim() !== "" ? Number(v) : NaN;
  return Number.isFinite(n) ? Math.floor(n) : ENRAMADA_DEFAULT_SEED;
}

function defaultRootNode(): EnramadaNode {
  return { id: "n-root", parentId: null, title: "Idea central", style: "card", x: 0, y: 0, sensation: "none" };
}

/**
 * Parseo tolerante del archivo `.enramada` v1 (o de un `organicMap` de Studio,
 * suelto o dentro de `content`). Lanza `Error("invalid-json")` si el texto no
 * es JSON y `Error("invalid-map")` si no parece un mapa; el resto se normaliza.
 */
export function parseEnramadaDoc(text: string, opts?: { keepGotoActions?: boolean }): EnramadaDoc {
  let raw: unknown;
  try {
    raw = JSON.parse(text) as unknown;
  } catch {
    throw new Error("invalid-json");
  }
  if (!isRec(raw)) throw new Error("invalid-map");
  const { meta } = unwrapMapSource(raw);
  const rawRec = raw as Record<string, unknown>;
  const rawScenes = Array.isArray(rawRec.scenes) ? (rawRec.scenes as unknown[]) : null;
  let source: Record<string, unknown> | null =
    isRec(raw.content) && isRec(raw.content.organicMap) && Array.isArray(raw.content.organicMap.nodes)
      ? raw.content.organicMap
      : isRec(raw.organicMap) && Array.isArray(raw.organicMap.nodes)
        ? raw.organicMap
        : Array.isArray(raw.nodes)
          ? raw
          : null;
  if (!source && rawScenes) {
    /* Proyecto sólo con Hubs (sin mapa espejo): se usa el primer mapa embebido. */
    for (const sc of rawScenes) {
      if (isRec(sc) && sc.type === "enramada" && isRec(sc.map) && Array.isArray(sc.map.nodes)) {
        source = sc.map;
        break;
      }
    }
  }
  if (!source || !Array.isArray(source.nodes)) throw new Error("invalid-map");
  const sourceMap: Record<string, unknown> = source;
  const now = nowIso();
  const normalized = normalizeEnramadaMap(sourceMap);
  const map: EnramadaMap = normalized ?? {
    v: ENRAMADA_VERSION,
    theme: isEnramadaTheme(sourceMap.theme) ? sourceMap.theme : ENRAMADA_DEFAULT_THEME,
    seed: Math.floor(clamp(finiteSeed(sourceMap.seed), -0x7fffffff, 0x7fffffff)) >>> 0 || ENRAMADA_DEFAULT_SEED,
    nodes: [defaultRootNode()],
  };
  const root = map.nodes[0];
  const rawTitle = meta && typeof meta.title === "string" ? meta.title.trim().slice(0, 160) : "";
  const docMeta: EnramadaDocMeta = {
    title: rawTitle || root.title.slice(0, 160),
    created: meta && typeof meta.created === "string" && meta.created ? meta.created : now,
    modified: meta && typeof meta.modified === "string" && meta.modified ? meta.modified : now,
    app: APP_ID,
  };
  if (meta && meta.kind === "template") docMeta.kind = "template";
  const life = normalizeDocLife(source.life);
  const numbering = map.numbering === true || source.numbering === true;
  const numberingConfig = numbering
    ? cleanEnramadaNumberingConfig(map.numberingConfig) ??
      cleanEnramadaNumberingConfig((source as Record<string, unknown>).numberingConfig) ??
      cleanEnramadaNumberingConfig((raw as Record<string, unknown>).numberingConfig)
    : undefined;
  const backdrop = isEnramadaBackdrop(map.backdrop) && map.backdrop !== "none"
    ? map.backdrop
    : isEnramadaBackdrop(source.backdrop) && source.backdrop !== "none" ? source.backdrop : undefined;
  const critters = isEnramadaCritters(map.critters) && map.critters !== "sober"
    ? map.critters
    : isEnramadaCritters(source.critters) && source.critters !== "sober" ? source.critters : undefined;
  const ambient = isEnramadaAmbient(map.ambient) && map.ambient !== "on"
    ? map.ambient
    : isEnramadaAmbient(source.ambient) && source.ambient !== "on" ? source.ambient : undefined;
  const rules = cleanRules(map.rules) ?? cleanRules(source.rules) ?? cleanRules((raw as Record<string, unknown>).rules);
  const motion = cleanMotion(map.motion) ?? cleanMotion(source.motion) ?? cleanMotion((raw as Record<string, unknown>).motion);
  const timelineRaw = source.timeline !== undefined ? source.timeline : (raw as Record<string, unknown>).timeline;
  const timeline = cleanTimelineOverrides(timelineRaw);
  const groups = cleanGroups(map.groups ?? (source as Record<string, unknown>).groups);
  const intro = cleanEnramadaIntro(
    map.intro ?? source.intro ?? (raw as Record<string, unknown>).intro,
  );
  const card = cleanEnramadaCard(
    (map as unknown as { card?: unknown }).card ??
      (source as Record<string, unknown>).card ??
      rawRec.card,
  );
  const typing = cleanTypingFlag(map.typing) ?? cleanTypingFlag(source.typing) ?? cleanTypingFlag((raw as Record<string, unknown>).typing);
  const backgroundImage = cleanBackgroundImage(
    (map as unknown as { backgroundImage?: unknown }).backgroundImage ??
      (source as unknown as { backgroundImage?: unknown }).backgroundImage ??
      (raw as Record<string, unknown>).backgroundImage,
  );
  const growth = cleanEnramadaGrowth(
    (map as unknown as { growth?: unknown }).growth ??
      (source as unknown as { growth?: unknown }).growth ??
      (raw as Record<string, unknown>).growth,
  );
  const relationships = cleanRelationships(
    map.relationships ?? (source as Record<string, unknown>).relationships ?? (raw as Record<string, unknown>).relationships,
    relationshipNodeIdsOf(map.nodes),
  );
  const mapElements = cleanEnramadaMapElements(
    map.mapElements ??
      (source as Record<string, unknown>).mapElements ??
      (raw as Record<string, unknown>).mapElements,
  );
  const analysis = cleanEnramadaAnalysis(
    map.analysis ?? (source as Record<string, unknown>).analysis ?? (raw as Record<string, unknown>).analysis,
    relationshipNodeIdsOf(map.nodes),
  );
  const look = cleanLook(map.look ?? source.look ?? (raw as Record<string, unknown>).look);
  const lookPaper = ((map as unknown as Record<string, unknown>).lookPaper ?? (source as Record<string, unknown>).lookPaper ?? (raw as Record<string, unknown>).lookPaper) === true;
  const presentCamera = cleanPresentCamera(map.presentCamera ?? source.presentCamera ?? (raw as Record<string, unknown>).presentCamera);
  const presentTrazado = cleanPresentTraceMode(map.presentTrazado ?? source.presentTrazado ?? (raw as Record<string, unknown>).presentTrazado);
  const layout = cleanDocLayout(rawRec.layout) ?? cleanDocLayout(source.layout) ?? cleanDocLayout((map as unknown as Record<string, unknown>).layout);
  const placementMode = cleanDocPlacementMode(rawRec.placementMode) ?? cleanDocPlacementMode(source.placementMode) ?? cleanDocPlacementMode((map as unknown as Record<string, unknown>).placementMode);
  const colorCascade = cleanTypingFlag(map.colorCascade) ?? cleanTypingFlag(source.colorCascade) ?? cleanTypingFlag((raw as Record<string, unknown>).colorCascade);
  const showOnlyKeywords = cleanTypingFlag(map.showOnlyKeywords) ?? cleanTypingFlag(source.showOnlyKeywords) ?? cleanTypingFlag((raw as Record<string, unknown>).showOnlyKeywords);
  const parsedScenes = rawScenes ? normalizeDocScenes(rawScenes, rawRec.activeSceneId, docMeta.title) : null;
  const knownIds = new Set<string>(
    parsedScenes ? parsedScenes.scenes.map((s) => s.id) : [ENRAMADA_MAIN_SCENE_ID],
  );
  /* Ficha de proyecto (opcional, retrocompatible): sólo si el archivo trae
     `project`; los documentos antiguos no ganan claves. `project.name` es el
     nombre formal canónico y se refleja en `meta.title`. La escena de arranque
     sólo tiene sentido con escenas reales (`scenes[]`): en un mapa de 1 escena
     se descarta (comportamiento clásico intacto). */
  const project = cleanEnramadaProjectMeta(rawRec.project, {
    title: docMeta.title,
    sceneIds: parsedScenes ? knownIds : [],
  });
  if (project?.name && project.name !== docMeta.title) docMeta.title = project.name;
  const baseDoc: EnramadaDoc = {
    format: DOC_FORMAT,
    version: DOC_VERSION,
    meta: docMeta,
    theme: map.theme,
    seed: map.seed,
    nodes: map.nodes,
    ...(numbering ? { numbering: true } : {}),
    ...(numberingConfig ? { numberingConfig } : {}),
    ...(backdrop ? { backdrop } : {}),
    ...(critters ? { critters } : {}),
    ...(ambient ? { ambient } : {}),
    ...(rules ? { rules } : {}),
    ...(motion ? { motion } : {}),
    ...(Object.keys(timeline).length > 0 ? { timeline } : {}),
    ...(life ? { life } : {}),
    ...(groups.length > 0 ? { groups } : {}),
    ...(relationships.length > 0 ? { relationships } : {}),
    ...(mapElements.length > 0 ? { mapElements } : {}),
    ...(analysis ? { analysis } : {}),
    ...(intro ? { intro } : {}),
    ...(card ? { card } : {}),
    ...(typing === true ? { typing: true } : typing === false ? { typing: false } : {}),
    ...(backgroundImage ? { backgroundImage } : {}),
    ...(growth ? { growth } : {}),
    ...(look !== "normal" ? { look } : {}),
    ...(lookPaper ? { lookPaper: true } : {}),
    ...(presentCamera ? { presentCamera } : {}),
    ...(presentTrazado ? { presentTrazado } : {}),
    ...(layout ? { layout } : {}),
    ...(placementMode ? { placementMode } : {}),
    ...(colorCascade !== undefined ? { colorCascade } : {}),
    ...(showOnlyKeywords !== undefined ? { showOnlyKeywords } : {}),
    ...(parsedScenes ? { scenes: parsedScenes.scenes, activeSceneId: parsedScenes.activeSceneId } : {}),
    ...(project ? { project } : {}),
  };
  /* Acciones `goto` sólo valen si la escena destino existe (también en nodos).
     Al parsear el mapa de una escena embebida se conservan hasta conocer los
     ids reales del proyecto (segunda pasada en `normalizeDocScenes`). */
  if (opts && opts.keepGotoActions) return baseDoc;
  const prunedTop = pruneDocNodeActions(baseDoc, knownIds);
  if (parsedScenes) {
    /* En un proyecto con escenas, `scenes[]` manda: el espejo del nivel
       superior se reconstruye desde la escena activa (o la 1ª Enramada). */
    return mirrorTopFromScenes(prunedTop, parsedScenes.scenes, parsedScenes.activeSceneId);
  }
  return prunedTop;
}

/** Doc con `scenes` y el espejo superior = escena Enramada activa (o 1ª). */
function mirrorTopFromScenes(doc: EnramadaDoc, scenes: EnramadaScene[], activeSceneId: string): EnramadaDoc {
  const active = scenes.find((s) => s.id === activeSceneId) ?? scenes[0];
  if (!active) return { ...doc, scenes, activeSceneId };
  const enr = active.type === "enramada" ? active : scenes.find((s) => s.type === "enramada");
  const next = enr && enr.type === "enramada" ? withMapFieldsOnDoc(doc, enr.map) : { ...doc };
  next.scenes = scenes;
  next.activeSceneId = active.id;
  return next;
}

/** Serialización estable del `.enramada` v1: claves en orden fijo, sin undefined, 2 espacios. */
export function serializeEnramadaDoc(doc: EnramadaDoc): string {
  const base = docToMap(doc);
  /* Un doc legado con `show` se normaliza con él para migrar sus actos a node.act
   * antes de serializar (el formato nuevo ya no escribe `show`). */
  const legacyShow = (doc as unknown as { show?: unknown }).show;
  const norm = normalizeEnramadaMap(legacyShow ? { ...base, show: legacyShow } : base) ?? base;
  const now = nowIso();
  const meta = isRec(doc.meta) ? doc.meta : ({} as Partial<EnramadaDocMeta>);
  const metaOut: Record<string, unknown> = {
    title: typeof meta.title === "string" ? meta.title.slice(0, 160) : "",
    created: typeof meta.created === "string" && meta.created ? meta.created : now,
    modified: typeof meta.modified === "string" && meta.modified ? meta.modified : now,
    app: APP_ID,
  };
  if (meta.kind === "template") metaOut.kind = "template";
  /* Ficha del proyecto (opcional): el nombre formal manda en `meta.title` para
     no duplicar nombres divergentes. Sin `doc.project` no se escribe nada. */
  const rawProject = isRec(doc.project) ? (doc.project as unknown as Record<string, unknown>) : null;
  if (rawProject) {
    const formal = cleanProjectLine(rawProject.name, ENRAMADA_MAX_PROJECT_NAME);
    if (formal) metaOut.title = formal;
  }
  const life = normalizeDocLife(doc.life);
  const numbering = doc.numbering === true || norm.numbering === true;
  const numberingConfig = numbering
    ? cleanEnramadaNumberingConfig(doc.numberingConfig) ?? cleanEnramadaNumberingConfig(norm.numberingConfig)
    : undefined;
  const backdrop = isEnramadaBackdrop(doc.backdrop) && doc.backdrop !== "none"
    ? doc.backdrop
    : isEnramadaBackdrop(norm.backdrop) && norm.backdrop !== "none" ? norm.backdrop : undefined;
  const critters = isEnramadaCritters(doc.critters) && doc.critters !== "sober"
    ? doc.critters
    : isEnramadaCritters(norm.critters) && norm.critters !== "sober" ? norm.critters : undefined;
  const ambient = isEnramadaAmbient(doc.ambient) && doc.ambient !== "on"
    ? doc.ambient
    : isEnramadaAmbient(norm.ambient) && norm.ambient !== "on" ? norm.ambient : undefined;
  const rules = cleanRules(doc.rules) ?? cleanRules(norm.rules);
  const motion = cleanMotion(doc.motion) ?? cleanMotion(norm.motion);
  const timeline = cleanTimelineOverrides(doc.timeline);
  const groups = cleanGroups(doc.groups ?? norm.groups);
  const intro = cleanEnramadaIntro(doc.intro) ?? cleanEnramadaIntro(norm.intro);
  const card = cleanEnramadaCard(doc.card) ?? cleanEnramadaCard((norm as unknown as { card?: unknown }).card);
  const typing = cleanTypingFlag(doc.typing) ?? cleanTypingFlag(norm.typing);
  const backgroundImage = cleanBackgroundImage(doc.backgroundImage) ?? cleanBackgroundImage(norm.backgroundImage);
  const growth = cleanEnramadaGrowth(doc.growth) ?? cleanEnramadaGrowth(norm.growth);
  const look = cleanLook(doc.look ?? norm.look);
  const lookPaper = (doc.lookPaper ?? norm.lookPaper) === true;
  const presentCamera = cleanPresentCamera(doc.presentCamera ?? norm.presentCamera);
  const presentTrazado = cleanPresentTraceMode(doc.presentTrazado ?? norm.presentTrazado);
  const layout = cleanDocLayout(doc.layout) ?? cleanDocLayout((norm as unknown as Record<string, unknown>).layout);
  const placementMode = cleanDocPlacementMode(doc.placementMode) ?? cleanDocPlacementMode((norm as unknown as Record<string, unknown>).placementMode);
  const colorCascade = cleanTypingFlag(norm.colorCascade) ?? cleanTypingFlag(doc.colorCascade);
  const showOnlyKeywords = cleanTypingFlag(norm.showOnlyKeywords) ?? cleanTypingFlag(doc.showOnlyKeywords);
  const relationships = cleanRelationships(norm.relationships ?? doc.relationships, relationshipNodeIdsOf(norm.nodes));
  const mapElements = cleanEnramadaMapElements(norm.mapElements ?? doc.mapElements);
  const analysis = cleanEnramadaAnalysis(norm.analysis ?? doc.analysis, relationshipNodeIdsOf(norm.nodes));
  /* Proyecto con escenas: se escriben `scenes[]` + `activeSceneId` (con la
     escena Enramada activa sincronizada con el espejo del nivel superior). */
  let scenesOut: Record<string, unknown>[] | null = null;
  let activeSceneOut: string | undefined;
  if (Array.isArray(doc.scenes) && doc.scenes.length > 0) {
    const synced = syncDocScenes(doc);
    const srcScenes = synced.scenes ?? doc.scenes;
    const knownIds = new Set(srcScenes.map((s) => s.id));
    const usedScenes = new Set<string>();
    const sceneMeta: EnramadaDocMeta = {
      title: typeof metaOut.title === "string" ? metaOut.title : "",
      created: typeof metaOut.created === "string" ? metaOut.created : now,
      modified: typeof metaOut.modified === "string" ? metaOut.modified : now,
      app: APP_ID,
    };
    const list: Record<string, unknown>[] = [];
    for (const sc of srcScenes) {
      if (list.length >= ENRAMADA_MAX_SCENES) break;
      list.push(serializeSceneObject(pruneSceneActions(sc, knownIds), sceneMeta, knownIds, usedScenes));
    }
    if (list.length > 0) {
      scenesOut = list;
      const ids = new Set(list.map((s) => String(s.id)));
      const wanted = synced.activeSceneId ?? doc.activeSceneId ?? "";
      activeSceneOut = ids.has(wanted) ? wanted : String(list[0].id);
    }
  }
  const projectSceneIds = scenesOut ? new Set(scenesOut.map((s) => String(s.id))) : new Set<string>();
  const project = rawProject
    ? cleanEnramadaProjectMeta(rawProject, {
        title: typeof metaOut.title === "string" ? metaOut.title : "",
        sceneIds: projectSceneIds,
      })
    : undefined;
  if (project?.name) metaOut.title = project.name;
  const out = {
    format: DOC_FORMAT,
    version: DOC_VERSION,
    meta: metaOut,
    theme: norm.theme,
    seed: Math.trunc(norm.seed),
    ...(life ? { life } : {}),
    ...(numbering ? { numbering: true } : {}),
    ...(numberingConfig ? { numberingConfig } : {}),
    ...(backdrop ? { backdrop } : {}),
    ...(critters ? { critters } : {}),
    ...(ambient ? { ambient } : {}),
    ...(rules ? { rules } : {}),
    ...(motion ? { motion } : {}),
    ...(Object.keys(timeline).length > 0 ? { timeline } : {}),
    ...(groups.length > 0 ? { groups } : {}),
    ...(relationships.length > 0 ? { relationships: relationships.map((r) => serializeRelationshipFields(r)) } : {}),
    ...(mapElements.length > 0 ? { mapElements: serializeEnramadaMapElements(mapElements) } : {}),
    ...(analysis ? { analysis } : {}),
    ...(intro ? { intro } : {}),
    ...(card ? { card } : {}),
    ...(project ? { project } : {}),
    ...(typing === true ? { typing: true } : typing === false ? { typing: false } : {}),
    ...(backgroundImage ? { backgroundImage } : {}),
    ...(growth ? { growth } : {}),
    ...(look !== "normal" ? { look } : {}),
    ...(lookPaper ? { lookPaper: true } : {}),
    ...(presentCamera ? { presentCamera } : {}),
    ...(presentTrazado ? { presentTrazado } : {}),
    ...(layout ? { layout } : {}),
    ...(placementMode ? { placementMode } : {}),
    ...(colorCascade !== undefined ? { colorCascade } : {}),
    ...(showOnlyKeywords !== undefined ? { showOnlyKeywords } : {}),
    nodes: norm.nodes.map((n) => serializeNodeFields(n)),
    ...(scenesOut ? { scenes: scenesOut, activeSceneId: activeSceneOut } : {}),
  };
  return JSON.stringify(out, null, 2) + "\n";
}

/** `organicMap` compatible con Tropikal Studio (`{ v, theme, seed, nodes }`). */
export function docToOrganicMap(doc: EnramadaDoc): ReturnType<typeof serializeEnramada> {
  return serializeEnramada(docToMap(doc));
}

/** Acepta documento `.enramada`, `organicMap`, contenido con `organicMap` o mapa crudo. */
export function mapOfAny(input: unknown): EnramadaMap | null {
  if (!isRec(input)) return null;
  return (
    normalizeEnramadaMap(input) ??
    normalizeEnramadaMap(input.organicMap) ??
    (isRec(input.content)
      ? normalizeEnramadaMap(input.content.organicMap) ?? normalizeEnramadaMap(input.content)
      : null)
  );
}

/* ------------------------------------------------------------------ */
/* Geometría de mundo, variantes y filas visibles                      */
/* ------------------------------------------------------------------ */

export interface EnramadaBounds {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Caja del mundo que envuelve los nodos (visibles por defecto) + margen. */
export function enramadaBounds(map: EnramadaMap, visibleOnly = true, pad = 60): EnramadaBounds {
  const root = rootOf(map);
  const hidden = visibleOnly ? hiddenNodeIds(map) : new Set<string>();
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const n of map.nodes) {
    if (hidden.has(n.id)) continue;
    const box = enramadaNodeBox(n, n === root);
    minX = Math.min(minX, box.x);
    minY = Math.min(minY, box.y);
    maxX = Math.max(maxX, box.x + box.w);
    maxY = Math.max(maxY, box.y + box.h);
  }
  for (const el of map.mapElements ?? []) {
    minX = Math.min(minX, el.x);
    minY = Math.min(minY, el.y);
    maxX = Math.max(maxX, el.x + el.w);
    maxY = Math.max(maxY, el.y + el.h);
  }
  if (!Number.isFinite(minX)) return { x: 0, y: 0, w: 1600, h: 900 };
  const p = Math.max(0, finiteOr(pad, 60));
  const x = Math.floor(minX - p);
  const y = Math.floor(minY - p);
  return {
    x,
    y,
    w: Math.max(120, Math.ceil(maxX + p) - x),
    h: Math.max(100, Math.ceil(maxY + p) - y),
  };
}

/** Traslada todos los nodos (dx, dy) en un mapa nuevo; usado al exportar. */
export function shiftEnramadaMap(map: EnramadaMap, dx: number, dy: number): EnramadaMap {
  if (!Number.isFinite(dx) || !Number.isFinite(dy) || (dx === 0 && dy === 0)) return map;
  return {
    ...map,
    ...(map.mapElements && map.mapElements.length > 0
      ? {
          mapElements: map.mapElements.map((el) => ({
            ...el,
            x: round1(clamp(el.x + dx, -WORLD_LIMIT, WORLD_LIMIT)),
            y: round1(clamp(el.y + dy, -WORLD_LIMIT, WORLD_LIMIT)),
          })),
        }
      : {}),
    nodes: map.nodes.map((n) => ({
      ...n,
      x: round1(clamp(n.x + dx, -WORLD_LIMIT, WORLD_LIMIT)),
      y: round1(clamp(n.y + dy, -WORLD_LIMIT, WORLD_LIMIT)),
    })),
  };
}

export interface VisibleTreeRow {
  node: EnramadaNode;
  depth: number;
}

/** Filas visibles en orden de árbol (preorden, respeta ramas plegadas) con profundidad. */
export function visibleTreeRows(map: EnramadaMap): VisibleTreeRow[] {
  const root = rootOf(map);
  if (!root) return [];
  const kids = new Map<string, EnramadaNode[]>();
  for (const n of map.nodes) {
    if (n.parentId === null) continue;
    const list = kids.get(n.parentId);
    if (list) list.push(n);
    else kids.set(n.parentId, [n]);
  }
  const out: VisibleTreeRow[] = [];
  const seen = new Set<string>();
  const walk = (node: EnramadaNode, depth: number): void => {
    if (seen.has(node.id) || out.length > 500) return;
    seen.add(node.id);
    out.push({ node, depth });
    if (node.collapsed === true) return;
    for (const kid of kids.get(node.id) ?? []) walk(kid, depth + 1);
  };
  walk(root, 0);
  return out;
}

/* ------------------------------------------------------------------ */
/* Utilidades de documento: Markdown, demo y documento nuevo           */
/* ------------------------------------------------------------------ */

/** Exportación Markdown: lista indentada (`- título`, 2 espacios por nivel) y notas como cita. */
export function docToMarkdown(doc: EnramadaDoc): string {
  const map = docToMap(doc);
  const root = rootOf(map);
  if (!root) return "";
  const heading = (doc.meta.title || root.title || "Mapa").replace(/\s+/g, " ").trim();
  const lines: string[] = [`# ${heading}`, ""];
  const seen = new Set<string>();
  const walk = (node: EnramadaNode, depth: number): void => {
    if (seen.has(node.id)) return;
    seen.add(node.id);
    const indent = "  ".repeat(depth);
    lines.push(`${indent}- ${node.title.replace(/\s*\n\s*/g, " ").trim() || "(sin título)"}`);
    const note = (node.note ?? "").trim();
    if (note) {
      for (const nl of note.split(/\r?\n/)) lines.push(`${indent}  > ${nl.trim()}`);
    }
    for (const c of childrenOf(map, node.id)) walk(c, depth + 1);
  };
  walk(root, 0);
  return lines.join("\n") + "\n";
}

export const DEMO_TITLE = "Mapa demo de Enramada";

/**
 * Documento demo espectacular y editable (F2): 23 nodos con los once nexos
 * (tronco, cable, energía, enredadera, cinta, cadena, rayo, tentáculo, coral,
 * nervio y vértebras), marcas, colores, tareas con avance/responsable, notas
 * ricas con saltos de línea y enlaces. Todo es dato editable: nada de texto muerto.
 */
export function demoEnramadaDoc(seed: number = ENRAMADA_DEFAULT_SEED): EnramadaDoc {
  const now = nowIso();
  const nodes: EnramadaNode[] = [
    {
      id: "raiz",
      parentId: null,
      title: "Tropikal Enramada",
      note: "Un mapa que se siente vivo: ramas que son troncos, cables con viento y haces de luz.\nArrastra los nodos, renómbralos con doble clic y añade ramas con Tab y Enter.",
      style: "pod",
      icon: "idea",
      x: 800,
      y: 450,
    },
    {
      id: "presentar",
      parentId: "raiz",
      title: "Presentar",
      note: "Recorrido guiado con vuelo de cámara y ficha grande.",
      style: "card",
      link: "bolt",
      x: 800,
      y: 186,
    },
    {
      id: "recorrido",
      parentId: "presentar",
      title: "Recorrido guiado",
      note: "Siguiente / anterior con Espacio y flechas; Esc para salir.",
      style: "card",
      link: "trunk",
      icon: "check",
      color: "#3e63dd",
      task: { status: "done", progress: 100, priority: "medium", owner: "Ana" },
      x: 800,
      y: 66,
    },
    {
      id: "cables",
      parentId: "raiz",
      title: "Cables vivos",
      note: "Catenaria con viento, pellizco del ratón y abrazaderas.\nCada nexo tiene su propia física y su pulso.",
      style: "card",
      link: "cable",
      href: "https://developer.mozilla.org/es/docs/Web/API/Canvas_API",
      x: 1068,
      y: 318,
    },
    {
      id: "coral",
      parentId: "cables",
      title: "Coral",
      note: "Coral vivo: ramas calcáreas con pólipos que abren y se mecen con el viento.",
      style: "pod",
      link: "coral",
      icon: "heart",
      color: "#ff6fe0",
      x: 1135,
      y: 130,
    },
    {
      id: "cinta",
      parentId: "cables",
      title: "Cinta",
      note: "Cinta que ondea con el viento.",
      style: "card",
      link: "ribbon",
      width: 30,
      x: 1350,
      y: 230,
    },
    {
      id: "hojas",
      parentId: "cables",
      title: "Hojas",
      note: "Hojas que se mecen al crecer.",
      style: "card",
      link: "vine",
      icon: "priority3",
      color: "#d6409f",
      task: { status: "doing", progress: 60, priority: "medium", owner: "Ana" },
      x: 1350,
      y: 430,
    },
    {
      id: "energia",
      parentId: "raiz",
      title: "Energía",
      note: "Haz luminoso con pulso viajero y chispas en el destino.",
      style: "pod",
      link: "energy",
      icon: "flag",
      color: "#f76b15",
      x: 1068,
      y: 582,
    },
    {
      id: "chispas",
      parentId: "energia",
      title: "Chispas",
      note: "Destello en el destino.",
      style: "pod",
      link: "energy",
      icon: "star",
      color: "#ffb224",
      x: 1330,
      y: 620,
    },
    {
      id: "nervio",
      parentId: "energia",
      title: "Nervio",
      note: "Fibra nerviosa con vainas y un pulso que salta de nodo en nodo.",
      style: "pod",
      link: "nerve",
      icon: "alert",
      color: "#2ef2ff",
      x: 1490,
      y: 640,
    },
    {
      id: "cadena",
      parentId: "energia",
      title: "Cadena",
      note: "Eslabones metálicos con vaivén.",
      style: "pod",
      link: "chain",
      color: "#e5484d",
      task: { status: "blocked", progress: 35, priority: "high", owner: "Luis" },
      x: 1180,
      y: 820,
    },
    {
      id: "tareas",
      parentId: "raiz",
      title: "Tareas",
      note: "Rama con tareas ligeras: el nodo resume a sus hijos (roll-up) sin pisar sus datos.",
      style: "card",
      link: "ribbon",
      icon: "check",
      color: "#30a46c",
      task: { status: "doing", progress: 50, priority: "high", owner: "Fer" },
      x: 800,
      y: 710,
    },
    {
      id: "t1",
      parentId: "tareas",
      title: "Diseñar portada",
      style: "card",
      link: "trunk",
      icon: "check",
      color: "#30a46c",
      task: { status: "done", progress: 100, priority: "high", owner: "Ana" },
      x: 520,
      y: 850,
    },
    {
      id: "t2",
      parentId: "tareas",
      title: "Escribir guion",
      style: "card",
      link: "trunk",
      icon: "priority1",
      color: "#f76b15",
      task: { status: "doing", progress: 60, priority: "medium", owner: "Luis" },
      x: 770,
      y: 885,
    },
    {
      id: "t3",
      parentId: "tareas",
      title: "Revisar ideas",
      style: "card",
      link: "trunk",
      icon: "priority2",
      task: { status: "todo", progress: 0, priority: "low", owner: "Fer" },
      x: 1010,
      y: 838,
    },
    {
      id: "apuntes",
      parentId: "raiz",
      title: "Apuntes",
      note: "Notas ricas con saltos de línea.\nLas marcas, colores, imágenes y enlaces son opcionales y tolerantes.",
      style: "card",
      link: "vine",
      href: "https://es.wikipedia.org/wiki/Mapa_mental",
      x: 532,
      y: 582,
    },
    {
      id: "pendiente",
      parentId: "apuntes",
      title: "Pendiente",
      note: "Una idea por pulir: prioridad alta y dueño claro.",
      style: "pod",
      link: "trunk",
      icon: "question",
      color: "#e5484d",
      task: { status: "todo", progress: 0, priority: "high", owner: "Fer" },
      x: 200,
      y: 600,
    },
    {
      id: "vertebras",
      parentId: "apuntes",
      title: "Vértebras",
      note: "Columna orgánica: placas, espinas y discos de luz entre segmentos.",
      style: "pod",
      link: "spine",
      icon: "priority2",
      color: "#ffd27a",
      x: 230,
      y: 790,
    },
    {
      id: "ramas",
      parentId: "raiz",
      title: "Ramas y troncos",
      note: "Troncos con corteza, nudos y brotes que crecen por profundidad.",
      style: "pod",
      link: "trunk",
      icon: "star",
      x: 532,
      y: 318,
    },
    {
      id: "rayo",
      parentId: "ramas",
      title: "Rayo",
      note: "Relámpago que parpadea por instantes.",
      style: "pod",
      link: "bolt",
      width: 30,
      icon: "alert",
      color: "#ffb224",
      x: 560,
      y: 95,
    },
    {
      id: "nudos",
      parentId: "ramas",
      title: "Nudos",
      note: "Jorobas y anillos en la madera.",
      style: "pod",
      link: "trunk",
      x: 209,
      y: 362,
    },
    {
      id: "tentaculo",
      parentId: "ramas",
      title: "Tentáculo",
      note: "Nexo alien bioluminiscente: ventosas que pulsan y una punta que te busca.",
      style: "pod",
      link: "tentacle",
      icon: "star",
      color: "#b388ff",
      x: 350,
      y: 245,
    },
    {
      id: "brotes",
      parentId: "ramas",
      title: "Brotes",
      note: "Enredadera que brota hojas al crecer.",
      style: "card",
      link: "vine",
      icon: "heart",
      color: "#30a46c",
      x: 341,
      y: 122,
    },
  ];
  return {
    format: DOC_FORMAT,
    version: DOC_VERSION,
    meta: { title: DEMO_TITLE, created: now, modified: now, app: APP_ID },
    theme: ENRAMADA_DEFAULT_THEME,
    seed: Number.isFinite(seed) && seed > 0 ? Math.floor(seed) : ENRAMADA_DEFAULT_SEED,
    numbering: true,
    backdrop: "aurora",
    nodes,
  };
}

/** Documento nuevo mínimo: sólo la idea central (el usuario captura con Tab/Enter). */
export function newEnramadaDoc(theme: EnramadaThemeName = ENRAMADA_DEFAULT_THEME, seed?: number): EnramadaDoc {
  const now = nowIso();
  const cleanTheme = isEnramadaTheme(theme) ? theme : ENRAMADA_DEFAULT_THEME;
  const cleanSeed = typeof seed === "number" && Number.isFinite(seed) && seed > 0 ? Math.floor(seed) : randomSeed();
  return {
    format: DOC_FORMAT,
    version: DOC_VERSION,
    meta: { title: "", created: now, modified: now, app: APP_ID },
    theme: cleanTheme,
    seed: cleanSeed,
    nodes: [defaultRootNode()],
  };
}

/** Reexportes i18n locales para módulos puros cuyo contrato de pureza solo admite importar de `./model`. */
export { cxLabels, cxPick, cxTf, isNewSixLang, normLang } from "./i18nLocal";
export type { Lang, Lang5 } from "./i18nLocal";
