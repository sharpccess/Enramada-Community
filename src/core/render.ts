/**
 * Tropikal Enramada — RENDERER procedural (Canvas 2D, determinista, sin libs).
 * Núcleo portable portado de Tropikal Studio 0.1.378 sin cambios de API.
 *
 * Un solo motor para el lienzo (`Stage`) y el recorrido guiado (`Present`):
 * misma escena, distinta cámara. Los once estilos de nexo se construyen
 * proceduralmente:
 *   trunk  — tronco de madera (reutiliza `organicTrunk`: raíz, corteza, brote)
 *   cable  — catenaria con física verlet ligera, viento y pellizco del ratón
 *   energy — haz aditivo con glow, pulso viajero A→B y chispas en el destino
 *   vine   — enredadera 2.0: tallo trenzado leñoso con savia neón, zarcillos,
 *            hojas con nervios, flores y espinas que brotan y se mecen
 *   ribbon — cinta con pliegues y ondeo; chain — eslabones con vaivén; ambas con
 *            física verlet propia (cinta ligera/flexible, cadena pesada) que se
 *            engancha al puntero y rebota, igual que el cable;
 *   bolt   — rayo aditivo con parpadeo determinista y ramas cortas;
 *   tentacle — tentáculo alien con ventosas bioluminiscentes;
 *   coral  — coral vivo con ramitas y pólipos; nerve — fibra con vainas de
 *            mielina y pulso saltatorio; spine — vértebras con discos de luz.
 * Nodos híbridos: `pod` (madera con anillos) y `card` (tarjeta con marco de
 * madera/latón); el texto SIEMPRE se pinta encima del arte con halo oscuro.
 * Temas: bosque, cobre, neón, tinta y pizarra (paleta, partículas y ambiente).
 *
 * Rendimiento: la madera (troncos + cuerpos de nodo + etiquetas) se hornea en
 * dos capas offscreen (bajo/encima) y sólo se rehornea al cambiar la geometría
 * o durante el crecimiento; el viento, cables, pulsos y partículas van en la
 * pasada ligera por frame. La corteza se cachea en `organicTrunk`.
 * La capa estática cubre la caja de los nodos (esté donde esté el mundo).
 */
import {
  DEFAULT_TRUNK_PALETTE,
  drawOrganicPod,
  drawOrganicTrunk,
  drawTrunkRibbon,
  growthAt,
  mixTrunkRibbons,
  mulberry32,
  resolvePalette,
  trunkPath,
  trunkRibbon,
  valueNoise1D,
  type Point,
  type TrunkPalette,
  type TrunkRibbon,
} from "./organicTrunk";
import { branchCurve, drawBranchFamily, type BranchFamily } from "./branchStyles";
import { lanePathFor, treeSkeletonPathFor, type TreeSkeletonOrientation } from "./edgeLanes";
import { WORLD_THEMES, WORLD_FONT, isEnramadaWorld, worldOfTheme } from "./worlds";
import { drawWorldBranchDress, drawWorldNodeDecor, drawWorldParticles, worldFamilyOfLink } from "./worldDress";
import { biomeForEdge } from "./gameSpirit";
import { drawBiomeAura } from "./biomeArt";
import { pictureInnerRect } from "./picture";
import { effectiveLinkColor, isBranchColorCascade, resolveBranchColors, type BranchColorMap } from "./branchColor";
import {
  relationshipCurvePoints,
  relationshipLabelAnchors,
  relationshipStyleOf,
} from "./relationshipPaths";
import {
  isEnramadaRelationshipType,
  relationshipTypeColor,
  relationshipTypeDef,
} from "./relationshipTypes";
import { effectiveKeyword } from "./keyword";
import { drawEffectShell, effectDurationMs, EFFECT_RESIDUAL_MS } from "./effects";
import {
  breakdownArmPoint,
  breakdownEaseOutBack,
  breakdownEaseOutCubic,
  breakdownLayoutForNode,
  breakdownRevealMs,
  breakdownRowProgress,
  estimateBreakdownTextWidth,
  nodeBreakdownOf,
  BREAKDOWN_FONT_SIZE,
  BREAKDOWN_FONT_STACK,
  type BreakdownArm,
  type BreakdownLayout,
} from "./breakdown";
import { breakdownIconOf, type BreakdownIconId } from "./breakdownIcons";
import {
  ENRAMADA_SEED_MORPH_MS,
  blendPhase01,
  blendPointPaths,
  seedMorphAt,
  type SeedMorphFrame,
  type SeedMorphState,
} from "./seedMorph";
import {
  ENRAMADA_NOTE_MAX_LINES,
  ENRAMADA_ROOT_RADIUS,
  ENRAMADA_POD_RADIUS,
  ENRAMADA_TASK_STATUS_COLORS,
  cleanEnramadaDue,
  depthOf,
  edgeRouteOf,
  enramadaDueShort,
  enramadaDueStatus,
  enramadaNumbering,
  enramadaTodayYmd,
  enramadaBounds,
  enramadaCollapseBadge,
  enramadaNodeBox,
  enramadaAutoBoxHeight,
  hiddenNodeIds,
  inheritedLink,
  isEnramadaLink,
  isEnramadaRoute,
  isEnramadaStyle,
  isPlateStyle,
  nodeById,
  orderedNodes,
  rootOf,
  nextEnramadaSeed,
  taskRollupOf,
  type EnramadaIcon,
  type EnramadaLink,
  type EnramadaMap,
  type EnramadaNode,
  type EnramadaNodeStyle,
  type EnramadaRelationship,
  type EnramadaRelationshipStyle,
  type EnramadaRoute,
  type EnramadaTaskRollup,
  type EnramadaThemeName,
} from "./model";
import {
  iconArtCollectionOf,
  iconArtIsoStrokeFor,
  iconArtSvgDataUrl,
  iconArtUrl,
  isIconArtId,
  tintIconArtSvg,
  type IconArtTone,
} from "./iconLibrary";
import {
  TRAZO_APPROACH,
  TRAZO_FONT_SPEC,
  TRAZO_FONT_STACK,
  TRAZO_HAND_FADE_IN,
  TRAZO_HAND_FADE_OUT,
  TRAZO_HAND_PX,
  TRAZO_HAND_ROT,
  TRAZO_HAND_TIP,
  TRAZO_HAND_URL,
  trazoStrokeFrac,
  type TrazoNodePhase,
} from "./trazo";
import { paintRevealArt, type RevealArtNode, type RevealArtPoint } from "./revealArt";
import {
  drawNumberChip,
  measureNumberChip,
  numberChipColors,
  type NumberChipMetrics,
} from "./numberChip";
import { drawLivingBackdrop, drawLivingGrain, isEnramadaBackdrop, type EnramadaBackdrop } from "./backdrops";
import {
  TASK_FOOTER_POD_IMG_DX,
  TASK_FOOTER_POD_PILL_DY,
  cardFooterGeometry,
} from "./hit";
import { drawSmartArtBody } from "./smartArt";
import type { SmartArtRect } from "./smartArt";
import { textArtDataUrl, type EnramadaTextArt } from "./textArt";
import { drawTableroBody } from "./tableroRender";
import type { TableroRevealFrame } from "./tableroRender";
import { trimPolylineOutsideBoxes } from "./tableroInline";
import type { SmartArtScene } from "./smartArtPhysics";
import { SmartArtLiveRuntime } from "./smartArtLive";
import { applyRemaster, NEW_THEMES } from "./themeRemaster";
import { applyLook } from "./lookFx";
import { withCjkFonts } from "../i18n/fonts";

import { cleanLook, isLookFx, type EnramadaLookId } from "./look";
import { drawTronGridBackdrop, drawLightTrail, drawLightDiscNode } from "./tronArt";
import type { EnramadaAnalysisBridge } from "./analysis";
import {
  ANALYSIS_LENS_NODE_DIM_ALPHA,
  analysisBridgePalette,
  analysisVeilColor,
  buildAnalysisBridgeItems,
  drawAnalysisBridges,
  drawAnalysisLensRings,
  isDarkAnalysisBackdrop,
  type AnalysisBridgeItem,
  type AnalysisRenderView,
} from "./analysisRender";
import { drawMechLink, mechLinkPath } from "./mechLinkArt";
import { drawSnakeLink, snakeLinkPath } from "./snakeLinkArt";
import { drawTransformerLink, transformerLinkPath } from "./transformerLinkArt";
import { drawPelletsLink, pelletsLinkPath, pelletsPlugDepth } from "./pelletsLinkArt";
import {
  cleanEmphasis,
  groupBadgeBox,
  groupHullBox,
  groupsOf,
  type EnramadaEmphasis,
  type EnramadaGroupLine,
  type EnramadaGroupShape,
} from "./model";
import { groupContourGeometry, type ContourPoint } from "./groupContour";
import { ambientModeOf, crittersModeOf, drawAmbientFX, drawCritters } from "./critters";
import { cleanMotion, resolveRules, type EnramadaMotion } from "./rules";
import {
  ENRAMADA_LINK_TEXT_ART_MIN_ZOOM,
  ENRAMADA_LINK_TEXT_MIN_ZOOM,
  ENRAMADA_ORGANIC_FONT_FACTOR, ENRAMADA_ORGANIC_MAX_FRAC,
  cleanEnramadaLinkText,
  cleanEnramadaLinkTextArt,
  cleanEnramadaLinkTextMode,
  cleanEnramadaLinkTextT,
  estimateLinkTextAdvance,
  organicLinkLabelEligible,
  planOrganicLinkRun,
  hitTestPolyline,
  linkTextBandLine,
  linkTextBandPointAt,
  cleanEnramadaLinkTextSize,
  linkTextBandPolygon,
  linkTextGlyphRun,
  linkTextHash,
  linkTextPaletteFor,
  linkTextRunClearance,
  linkTextSeed,
  linkTextStyleMetrics,
  linkTextUnit,
  planLinkTextRun,
  polylineArc,
  polylineLength,
  resolveLinkTextArt,
  traceSmoothPolyline,
  type EnramadaLinkTextArt,
  type LinkTextAdvanceFn,
  type LinkTextBand,
  type LinkTextBandOptions,
  type LinkTextBox,
  type LinkTextGlyphRun,
  type LinkTextPalette,
  type OrganicLinkRun,
  type PlannedLinkTextRun,
  type PolylineArc,
  type ResolvedLinkTextArt,
} from "./linkText";
import { TITLE_TEXT_ART_SCALE, cleanTitleTextArt, type TitleTextArt, type TitleTextArtSize } from "./titleTextArt";
import { cleanBackgroundImage } from "./backgroundImage";
import {
  GROWTH_TAPER_ATTENUATED_FLOOR,
  growthLeavesForNodes,
  growthOf,
  growthTendrilsForEdge,
  growthWidthMul,
  type GrowthLeafNode,
  type GrowthLeafPlacement,
  type GrowthRect,
  type GrowthTaperSpec,
  type ResolvedEnramadaGrowth,
} from "./growth";
import { drawGrowthLeafPlacement, drawGrowthTendril, strokePolylineTapered } from "./growthArt";
import {
  chooseLinkTextCurveGraphic,
  cleanLinkTextGraphic,
  linkTextGraphicCssFont,
  linkTextGraphicCurveMetrics,
  linkTextGraphicCurveText,
  linkTextGraphicSolidColor,
  linkTextPlateDataUrl,
  linkTextPlateMeasure,
  linkTextPlateSyntheticRun,
  planLinkTextPlate,
  presetForGraphic,
  resolveEnramadaLinkTextLayout,
  type EnramadaLinkTextLayout,
  type LinkTextPlatePlan,
} from "./linkTextGraphic";
import {
  PERF_BACKDROP_REFRESH_MS,
  PERF_CULL_MARGIN_PX,
  PERF_ECO_BACKDROP_REFRESH_MS,
  PERF_ECO_MAX_BACKDROP_PIXELS,
  PERF_ECO_MORPH_UNDER_MS,
  PERF_MAX_BACKDROP_PIXELS,
  PERF_MAX_LAYER_PIXELS,
  cleanPerfProfile,
  clampLayerPixels,
  editSavingsFor,
  expandBox,
  isBoxInViewport,
  particleBudgetScaleFor,
  shouldAnimateAmbient,
  shouldAnimateCritters,
  visibleWorldViewport,
  type BoxLike,
  type PerfContext,
  type PerfProfile,
  type WorldViewport,
} from "./perf";
import {
  DEFAULT_LIFE,
  LIFE_VIVACITY,
  cleanLifeSettings,
  lifeDrivesOf,
  lifeRouteEdgeIds,
  lifeStateColor,
  lifeSummaryOf,
  resolveLifeWeather,
  type EnramadaLifeSettings,
  type LifeNodeDrive,
  type LifeVivacityProfile,
  type LifeWeatherName,
} from "./life";

/* ------------------------------------------------------------------ */
/* Temas: bosque (clásico), cobre, neón, tinta y pizarra               */
/* ------------------------------------------------------------------ */

export type EnramadaParticleKind =
  | "bosque"
  | "cobre"
  | "neon"
  | "tinta"
  | "pizarra"
  | "aurora"
  | "plasma"
  | "abisal"
  | "nebulosa"
  | "solaris"
  | "espectro"
  | "tormenta"
  | "prisma"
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

export interface EnramadaTheme {
  name: EnramadaThemeName;
  particleKind: EnramadaParticleKind;
  bgTop: string; bgMid: string; bgBottom: string;
  backdropGlowA: string; backdropGlowB: string;
  grainLight: string; grainDark: string;
  trunk: TrunkPalette;
  cableDark: string; cableMid: string; cableLight: string; clamp: string; clampHi: string;
  energyCore: string; energyGlow: string; energyTail: string; spark: string;
  vineStem: string; vineStemHi: string; leafLight: string; leafDark: string; leafVein: string; flower: string;
  leafMid: string; leafStroke: string;
  ribbonLight: string; ribbonMid: string; ribbonDark: string; ribbonShade: string;
  chainDark: string; chainMid: string; chainLight: string; chainHi: string;
  boltCore: string; boltGlow: string; boltTail: string; boltSpark: string;
  cardFrameLight: string; cardFrameMid: string; cardFrameDark: string; cardPlate: string; cardRim: string;
  textMain: string; textNote: string; textHalo: string;
  pollen: string; firefly: string;
  accent: string;
}

export const ENRAMADA_BOSQUE: EnramadaTheme = {
  name: "bosque",
  particleKind: "bosque",
  bgTop: "#241a12",
  bgMid: "#17110c",
  bgBottom: "#0b0806",
  backdropGlowA: "rgba(96,70,44,0.42)",
  backdropGlowB: "rgba(52,38,26,0.22)",
  grainLight: "rgba(255,220,170,0.02)",
  grainDark: "rgba(0,0,0,0.045)",
  trunk: DEFAULT_TRUNK_PALETTE,
  cableDark: "#1c130b", cableMid: "#8a6a3c", cableLight: "#e2c283", clamp: "#6d4a24", clampHi: "#f0cf8e",
  energyCore: "#e9fffb", energyGlow: "#4fe3d0", energyTail: "#1f8f9c", spark: "#aefcf3",
  vineStem: "#3f7d3a", vineStemHi: "#8fce62", leafLight: "#c8ef74", leafDark: "#2f7d32", leafVein: "#ecfbc0", flower: "#ffe08a",
  leafMid: "#5fae3a", leafStroke: "rgba(16,40,14,0.62)",
  ribbonLight: "#ffe6ab", ribbonMid: "#d9953f", ribbonDark: "#7a4a1c", ribbonShade: "rgba(56,32,12,0.62)",
  chainDark: "#221910", chainMid: "#8a7a5c", chainLight: "#e6d4a8", chainHi: "#fff6dc",
  boltCore: "#ffffff", boltGlow: "#7df0ff", boltTail: "#3a7fd0", boltSpark: "#c9f7ff",
  cardFrameLight: "#c99757", cardFrameMid: "#7a5230", cardFrameDark: "#34200f",
  cardPlate: "#1b130d", cardRim: "rgba(255,222,166,0.16)",
  textMain: "#fff7ea", textNote: "#e6d5bb", textHalo: "rgba(16,10,6,0.88)",
  pollen: "#ffd690", firefly: "#e8ff9a",
  accent: "#ffd27a",
};

/** Cobre: metal cálido con pátina verdigris, ascuas y chispas de fragua. */
export const ENRAMADA_COBRE: EnramadaTheme = {
  name: "cobre",
  particleKind: "cobre",
  bgTop: "#2c1a12",
  bgMid: "#1a0f0a",
  bgBottom: "#0a0504",
  backdropGlowA: "rgba(150,84,40,0.4)",
  backdropGlowB: "rgba(80,44,22,0.22)",
  grainLight: "rgba(255,196,140,0.025)",
  grainDark: "rgba(0,0,0,0.05)",
  trunk: {
    base: "#8a4b24", mid: "#6f3a1c", light: "#b86a34", highlight: "#ffc27a",
    crack: "#3a1e0e", deep: "#180b05", moss: "#3f9a8c",
    podLight: "#e0a05a", podMid: "#8f5226", podDark: "#3d2110", podRing: "#22120a",
    leafLight: "#8fe3d2", leafDark: "#1f7a72", leafVein: "#d8fff6", glow: "#ffb066",
  },
  cableDark: "#2a160c", cableMid: "#a05a2c", cableLight: "#ffc98a", clamp: "#7a4a22", clampHi: "#ffe0b0",
  energyCore: "#fff6e0", energyGlow: "#ff9a4a", energyTail: "#b3451e", spark: "#ffd27a",
  vineStem: "#2e7d76", vineStemHi: "#7fe0d0", leafLight: "#a8f0df", leafDark: "#1f6f6a", leafVein: "#e8fffa", flower: "#ffcf8a",
  leafMid: "#3fae9e", leafStroke: "rgba(10,42,40,0.62)",
  ribbonLight: "#ffe0b8", ribbonMid: "#e8803c", ribbonDark: "#7c3414", ribbonShade: "rgba(52,20,8,0.62)",
  chainDark: "#2a1a12", chainMid: "#a86a3c", chainLight: "#ffc890", chainHi: "#fff0d6",
  boltCore: "#fffaf0", boltGlow: "#ffb257", boltTail: "#c0501e", boltSpark: "#ffe2a8",
  cardFrameLight: "#e0a05a", cardFrameMid: "#8a4b24", cardFrameDark: "#2c160b",
  cardPlate: "#1a0f0a", cardRim: "rgba(255,200,140,0.18)",
  textMain: "#fff6ea", textNote: "#f0d9bf", textHalo: "rgba(18,9,5,0.9)",
  pollen: "#ffb066", firefly: "#ffd27a",
  accent: "#ffb066",
};

/** Neón: azul profundo con cian y magenta, líneas de escaneo tenues. */
export const ENRAMADA_NEON: EnramadaTheme = {
  name: "neon",
  particleKind: "neon",
  bgTop: "#150c30",
  bgMid: "#0b0720",
  bgBottom: "#050312",
  backdropGlowA: "rgba(78,42,170,0.42)",
  backdropGlowB: "rgba(30,90,160,0.24)",
  grainLight: "rgba(160,230,255,0.03)",
  grainDark: "rgba(0,0,0,0.06)",
  trunk: {
    base: "#3a2a7a", mid: "#2a1d5c", light: "#5b45b8", highlight: "#9ef7ff",
    crack: "#140a38", deep: "#080418", moss: "#ff4fd8",
    podLight: "#6a55e0", podMid: "#38288a", podDark: "#160d3c", podRing: "#0c0624",
    leafLight: "#9ef7ff", leafDark: "#1f7fd8", leafVein: "#f0ffff", glow: "#ff5ce1",
  },
  cableDark: "#160c3a", cableMid: "#5b6cff", cableLight: "#b8f4ff", clamp: "#3a2a8a", clampHi: "#e0fdff",
  energyCore: "#ffffff", energyGlow: "#2ef2ff", energyTail: "#8a3cff", spark: "#ff7df0",
  vineStem: "#1f9b8a", vineStemHi: "#5ff7e0", leafLight: "#7ef9ff", leafDark: "#1f6fd8", leafVein: "#ffffff", flower: "#ff6fe0",
  leafMid: "#35c8e8", leafStroke: "rgba(8,20,60,0.62)",
  ribbonLight: "#ffd6fb", ribbonMid: "#ff5ce1", ribbonDark: "#7a1f8a", ribbonShade: "rgba(30,8,60,0.64)",
  chainDark: "#160c3a", chainMid: "#7f6bff", chainLight: "#d4e6ff", chainHi: "#ffffff",
  boltCore: "#ffffff", boltGlow: "#ff5ce1", boltTail: "#7a3cff", boltSpark: "#ffd6fb",
  cardFrameLight: "#8f7bff", cardFrameMid: "#4a36b8", cardFrameDark: "#140b34",
  cardPlate: "#0c0724", cardRim: "rgba(120,230,255,0.22)",
  textMain: "#f4f6ff", textNote: "#c9d4ff", textHalo: "rgba(6,3,20,0.9)",
  pollen: "#7df9ff", firefly: "#ff7df0",
  accent: "#2ef2ff",
};

/*
 * Familia «neón alien» (lo que hace especial a Neón, repetido con identidad
 * propia): base espacial oscura y SATURADA (nunca marrón/gris), dos luces de
 * alta croma con núcleo blanco, madera alien teñida (cuerpo del color base +
 * highlight de la luz primaria + musgo/glow de la secundaria) y atmósfera
 * animada aditiva propia (partículas + backdrop).
 */

/** Aurora: noche polar con cortinas verdes y violeta suspendidas. */
export const ENRAMADA_AURORA: EnramadaTheme = {
  name: "aurora",
  particleKind: "aurora",
  bgTop: "#051a1c",
  bgMid: "#031014",
  bgBottom: "#010709",
  backdropGlowA: "rgba(30,190,140,0.42)",
  backdropGlowB: "rgba(110,70,220,0.26)",
  grainLight: "rgba(160,255,220,0.03)",
  grainDark: "rgba(0,0,0,0.06)",
  trunk: {
    base: "#1f5a5a", mid: "#164246", light: "#2f9a86", highlight: "#b6ffe6",
    crack: "#062420", deep: "#021210", moss: "#7c5cff",
    podLight: "#33b89a", podMid: "#1c6f66", podDark: "#0a2e2c", podRing: "#041a19",
    leafLight: "#9dffd6", leafDark: "#1f8f8a", leafVein: "#f2fffb", glow: "#a78bff",
  },
  cableDark: "#062a28", cableMid: "#2ec9a4", cableLight: "#c8fff0", clamp: "#1a5a52", clampHi: "#e6fff8",
  energyCore: "#ffffff", energyGlow: "#4dffb8", energyTail: "#6d4dff", spark: "#c9b8ff",
  vineStem: "#1f9a7a", vineStemHi: "#7dffcf", leafLight: "#b6ffe0", leafDark: "#1f8a7e", leafVein: "#ffffff", flower: "#b388ff",
  leafMid: "#3fd6a4", leafStroke: "rgba(4,30,28,0.62)",
  ribbonLight: "#d6ffe9", ribbonMid: "#7c5cff", ribbonDark: "#3a2a8a", ribbonShade: "rgba(8,12,40,0.62)",
  chainDark: "#08262a", chainMid: "#5fd6b8", chainLight: "#d6fff0", chainHi: "#ffffff",
  boltCore: "#ffffff", boltGlow: "#9dffb8", boltTail: "#6d4dff", boltSpark: "#e0ffd0",
  cardFrameLight: "#6fd6b8", cardFrameMid: "#2a7a70", cardFrameDark: "#08282a",
  cardPlate: "#04161a", cardRim: "rgba(140,255,220,0.22)",
  textMain: "#f2fff9", textNote: "#c4ece0", textHalo: "rgba(2,12,14,0.9)",
  pollen: "#66ffc4", firefly: "#b388ff",
  accent: "#3dffb0",
};

/** Plasma: magenta fucsia y naranja incandescente sobre ciruela profunda. */
export const ENRAMADA_PLASMA: EnramadaTheme = {
  name: "plasma",
  particleKind: "plasma",
  bgTop: "#220a24",
  bgMid: "#14061a",
  bgBottom: "#08020c",
  backdropGlowA: "rgba(230,40,150,0.42)",
  backdropGlowB: "rgba(255,130,40,0.26)",
  grainLight: "rgba(255,200,220,0.03)",
  grainDark: "rgba(0,0,0,0.06)",
  trunk: {
    base: "#7a2a6a", mid: "#5a1c52", light: "#c43a8a", highlight: "#ffd6a8",
    crack: "#2e0a2a", deep: "#14040f", moss: "#ff9a3c",
    podLight: "#c44a9a", podMid: "#7a2a6e", podDark: "#2a0c28", podRing: "#170618",
    leafLight: "#ffb86a", leafDark: "#b83a6a", leafVein: "#fff3e0", glow: "#ff7a3c",
  },
  cableDark: "#2a0a28", cableMid: "#e0459a", cableLight: "#ffd0e8", clamp: "#6a2258", clampHi: "#ffe6f2",
  energyCore: "#ffffff", energyGlow: "#ff9a3c", energyTail: "#ff2f9a", spark: "#ffd27a",
  vineStem: "#b03a7a", vineStemHi: "#ff8ac4", leafLight: "#ffd0a0", leafDark: "#a82a6a", leafVein: "#ffffff", flower: "#ffb04a",
  leafMid: "#f05a9a", leafStroke: "rgba(40,8,30,0.62)",
  ribbonLight: "#ffe0c4", ribbonMid: "#ff6a8a", ribbonDark: "#8a1f4a", ribbonShade: "rgba(40,8,24,0.62)",
  chainDark: "#260a22", chainMid: "#e05a9a", chainLight: "#ffd6e8", chainHi: "#ffffff",
  boltCore: "#ffffff", boltGlow: "#ffb347", boltTail: "#ff2f9a", boltSpark: "#fff0c4",
  cardFrameLight: "#ff7ab0", cardFrameMid: "#8a2a6a", cardFrameDark: "#220a20",
  cardPlate: "#140618", cardRim: "rgba(255,150,200,0.22)",
  textMain: "#fff4fa", textNote: "#f2cfe0", textHalo: "rgba(16,3,12,0.9)",
  pollen: "#ff8a4a", firefly: "#ff5ac8",
  accent: "#ff7a4a",
};

/** Abisal: fosa oceánica con plancton turquesa y burbujas bioluminiscentes. */
export const ENRAMADA_ABISAL: EnramadaTheme = {
  name: "abisal",
  particleKind: "abisal",
  bgTop: "#03202e",
  bgMid: "#02141f",
  bgBottom: "#01080e",
  backdropGlowA: "rgba(10,140,150,0.42)",
  backdropGlowB: "rgba(70,200,90,0.18)",
  grainLight: "rgba(140,255,230,0.03)",
  grainDark: "rgba(0,0,0,0.06)",
  trunk: {
    base: "#0f4a5a", mid: "#0a3542", light: "#1e8a8a", highlight: "#b9fff2",
    crack: "#02202a", deep: "#010c12", moss: "#a6ff4a",
    podLight: "#1e9a96", podMid: "#0f5a62", podDark: "#03252c", podRing: "#02161c",
    leafLight: "#9dffe0", leafDark: "#147a80", leafVein: "#f0ffff", glow: "#a6ff4a",
  },
  cableDark: "#04222c", cableMid: "#1ea8b8", cableLight: "#c4fff6", clamp: "#0f4a56", clampHi: "#e0fffa",
  energyCore: "#ffffff", energyGlow: "#35f0d0", energyTail: "#2a9cff", spark: "#c8ff7a",
  vineStem: "#12806a", vineStemHi: "#5fffc4", leafLight: "#a8ffb0", leafDark: "#147a6a", leafVein: "#ffffff", flower: "#d4ff5a",
  leafMid: "#2fd6a0", leafStroke: "rgba(2,24,28,0.62)",
  ribbonLight: "#d0fff0", ribbonMid: "#2fd6c0", ribbonDark: "#0f5a6a", ribbonShade: "rgba(2,16,24,0.62)",
  chainDark: "#04202a", chainMid: "#3ab8c4", chainLight: "#ccfff6", chainHi: "#ffffff",
  boltCore: "#ffffff", boltGlow: "#8affc4", boltTail: "#2a9cff", boltSpark: "#d8ffb0",
  cardFrameLight: "#4fd6c8", cardFrameMid: "#146a70", cardFrameDark: "#03202a",
  cardPlate: "#02141c", cardRim: "rgba(140,255,230,0.2)",
  textMain: "#f0fffb", textNote: "#b8e8de", textHalo: "rgba(1,10,14,0.9)",
  pollen: "#5af7e0", firefly: "#b4ff5a",
  accent: "#2ff0c8",
};

/** Nebulosa: campo de estrellas que titilan y polvo rosa/azul a la deriva. */
export const ENRAMADA_NEBULOSA: EnramadaTheme = {
  name: "nebulosa",
  particleKind: "nebulosa",
  bgTop: "#1a0c34",
  bgMid: "#0e0722",
  bgBottom: "#05020f",
  backdropGlowA: "rgba(160,60,220,0.42)",
  backdropGlowB: "rgba(50,110,220,0.28)",
  grainLight: "rgba(200,200,255,0.03)",
  grainDark: "rgba(0,0,0,0.06)",
  trunk: {
    base: "#4a2a8a", mid: "#35206a", light: "#7a4fd0", highlight: "#d6e8ff",
    crack: "#1a0c3a", deep: "#080418", moss: "#ff6ab8",
    podLight: "#8a5fe0", podMid: "#4a2f92", podDark: "#1c0f40", podRing: "#0e0726",
    leafLight: "#a8e0ff", leafDark: "#3a6fd8", leafVein: "#ffffff", glow: "#ff7ac8",
  },
  cableDark: "#180c3a", cableMid: "#6a7aff", cableLight: "#cfe4ff", clamp: "#3a2a8a", clampHi: "#e8f2ff",
  energyCore: "#ffffff", energyGlow: "#ff6ac8", energyTail: "#5a7aff", spark: "#ffd0f0",
  vineStem: "#5a4fc0", vineStemHi: "#b8a8ff", leafLight: "#d0f0ff", leafDark: "#4a6fd8", leafVein: "#ffffff", flower: "#ff8ad8",
  leafMid: "#8aa8ff", leafStroke: "rgba(12,10,50,0.62)",
  ribbonLight: "#ffe0f4", ribbonMid: "#ff6ac8", ribbonDark: "#8a2a8a", ribbonShade: "rgba(24,8,50,0.62)",
  chainDark: "#160c34", chainMid: "#8a9aff", chainLight: "#e0ecff", chainHi: "#ffffff",
  boltCore: "#ffffff", boltGlow: "#ff8ad8", boltTail: "#6a7aff", boltSpark: "#ffe0f8",
  cardFrameLight: "#9a8aff", cardFrameMid: "#4f3ab8", cardFrameDark: "#160b38",
  cardPlate: "#0c0624", cardRim: "rgba(150,200,255,0.22)",
  textMain: "#f6f4ff", textNote: "#d0ccff", textHalo: "rgba(6,3,20,0.9)",
  pollen: "#8ad8ff", firefly: "#ff8ad8",
  accent: "#ff7ad8",
};

/** Solaris: corona dorada y cian sobre noche espacial, con viento solar. */
export const ENRAMADA_SOLARIS: EnramadaTheme = {
  name: "solaris",
  particleKind: "solaris",
  bgTop: "#0c1230",
  bgMid: "#070b1c",
  bgBottom: "#02040c",
  backdropGlowA: "rgba(240,170,40,0.34)",
  backdropGlowB: "rgba(30,150,220,0.28)",
  grainLight: "rgba(255,230,180,0.03)",
  grainDark: "rgba(0,0,0,0.06)",
  trunk: {
    base: "#3a3a7a", mid: "#28285c", light: "#5a5ab8", highlight: "#ffe9a8",
    crack: "#14143a", deep: "#060818", moss: "#ffb347",
    podLight: "#6a66d0", podMid: "#38388a", podDark: "#14143c", podRing: "#0a0a24",
    leafLight: "#ffe0a0", leafDark: "#3a78c8", leafVein: "#fffaf0", glow: "#ffc65a",
  },
  cableDark: "#12163a", cableMid: "#5a78e0", cableLight: "#cfeaff", clamp: "#2f3a8a", clampHi: "#fff0d0",
  energyCore: "#ffffff", energyGlow: "#ffc65a", energyTail: "#3a8cff", spark: "#ffe9b8",
  vineStem: "#3a6ab0", vineStemHi: "#9ad0ff", leafLight: "#ffe6b0", leafDark: "#3a6ab8", leafVein: "#ffffff", flower: "#ffd06a",
  leafMid: "#7aa8f0", leafStroke: "rgba(10,14,44,0.62)",
  ribbonLight: "#fff0cc", ribbonMid: "#ffc65a", ribbonDark: "#a06a1c", ribbonShade: "rgba(30,18,8,0.62)",
  chainDark: "#10142f", chainMid: "#8a9ae0", chainLight: "#e8ecff", chainHi: "#ffffff",
  boltCore: "#ffffff", boltGlow: "#ffd27a", boltTail: "#3a8cff", boltSpark: "#fff3d0",
  cardFrameLight: "#ffe0a0", cardFrameMid: "#6a66c8", cardFrameDark: "#12143a",
  cardPlate: "#0a0e2a", cardRim: "rgba(255,220,150,0.22)",
  textMain: "#fffaf0", textNote: "#e6d9b8", textHalo: "rgba(6,8,24,0.9)",
  pollen: "#ffd27a", firefly: "#8ad0ff",
  accent: "#ffc65a",
};

/** Espectro: verde fantasma y ultravioleta entre jirones que se elevan. */
export const ENRAMADA_ESPECTRO: EnramadaTheme = {
  name: "espectro",
  particleKind: "espectro",
  bgTop: "#0a1c18",
  bgMid: "#06120f",
  bgBottom: "#010605",
  backdropGlowA: "rgba(40,200,140,0.36)",
  backdropGlowB: "rgba(120,70,220,0.24)",
  grainLight: "rgba(160,255,220,0.03)",
  grainDark: "rgba(0,0,0,0.06)",
  trunk: {
    base: "#1e5a4a", mid: "#144238", light: "#2f9a7a", highlight: "#d0ffe8",
    crack: "#06221c", deep: "#02100c", moss: "#9a6bff",
    podLight: "#34b890", podMid: "#1c6f5c", podDark: "#0a2e26", podRing: "#041a15",
    leafLight: "#b8ffe0", leafDark: "#1f8a70", leafVein: "#ffffff", glow: "#b388ff",
  },
  cableDark: "#062620", cableMid: "#2fd6a0", cableLight: "#d6fff0", clamp: "#1a5a4a", clampHi: "#f0fff8",
  energyCore: "#ffffff", energyGlow: "#6dffc8", energyTail: "#8a5cff", spark: "#e0d0ff",
  vineStem: "#1f8a6a", vineStemHi: "#7dffd0", leafLight: "#c4ffe6", leafDark: "#1f7a70", leafVein: "#ffffff", flower: "#b388ff",
  leafMid: "#45d6a8", leafStroke: "rgba(4,26,22,0.62)",
  ribbonLight: "#e0fff0", ribbonMid: "#9a7aff", ribbonDark: "#4a2a9a", ribbonShade: "rgba(10,8,36,0.62)",
  chainDark: "#08221e", chainMid: "#5fd6b0", chainLight: "#e0fff4", chainHi: "#ffffff",
  boltCore: "#ffffff", boltGlow: "#b8ffe0", boltTail: "#8a5cff", boltSpark: "#f0e8ff",
  cardFrameLight: "#6fd6b0", cardFrameMid: "#2a7a62", cardFrameDark: "#08281f",
  cardPlate: "#041612", cardRim: "rgba(160,255,220,0.22)",
  textMain: "#f0fff8", textNote: "#c0e8d8", textHalo: "rgba(2,12,10,0.9)",
  pollen: "#7dffd0", firefly: "#b388ff",
  accent: "#5cffc0",
};

/** Tormenta: lluvia eléctrica azul con chispas ácidas sobre noche de tormenta. */
export const ENRAMADA_TORMENTA: EnramadaTheme = {
  name: "tormenta",
  particleKind: "tormenta",
  bgTop: "#0c1a30",
  bgMid: "#081222",
  bgBottom: "#03070f",
  backdropGlowA: "rgba(60,130,230,0.42)",
  backdropGlowB: "rgba(240,220,60,0.18)",
  grainLight: "rgba(190,230,255,0.03)",
  grainDark: "rgba(0,0,0,0.06)",
  trunk: {
    base: "#254a7a", mid: "#1a355a", light: "#3a6ab8", highlight: "#eaf6ff",
    crack: "#0a1a30", deep: "#030a16", moss: "#ffe83a",
    podLight: "#4a7ad6", podMid: "#254a8a", podDark: "#0c1c3c", podRing: "#061224",
    leafLight: "#eaf6ff", leafDark: "#2a6ac8", leafVein: "#ffffff", glow: "#ffe83a",
  },
  cableDark: "#0a1830", cableMid: "#4a8aff", cableLight: "#d6ecff", clamp: "#254a8a", clampHi: "#ffffff",
  energyCore: "#ffffff", energyGlow: "#6ab8ff", energyTail: "#2a5cff", spark: "#fff09a",
  vineStem: "#2a6a9a", vineStemHi: "#8ad0ff", leafLight: "#eaf8ff", leafDark: "#2a6ab0", leafVein: "#ffffff", flower: "#ffe83a",
  leafMid: "#5aa8f0", leafStroke: "rgba(6,16,36,0.62)",
  ribbonLight: "#e6f2ff", ribbonMid: "#6ab8ff", ribbonDark: "#2a4a9a", ribbonShade: "rgba(6,14,36,0.62)",
  chainDark: "#0a162c", chainMid: "#6a9ae0", chainLight: "#e0f0ff", chainHi: "#ffffff",
  boltCore: "#ffffff", boltGlow: "#fff06a", boltTail: "#4a8aff", boltSpark: "#fffac4",
  cardFrameLight: "#8ac0ff", cardFrameMid: "#2a5aa8", cardFrameDark: "#0a1c3c",
  cardPlate: "#061224", cardRim: "rgba(160,220,255,0.22)",
  textMain: "#f4f9ff", textNote: "#c8dcf0", textHalo: "rgba(3,8,18,0.9)",
  pollen: "#8ad0ff", firefly: "#fff06a",
  accent: "#ffe83a",
};

/** Prisma: holograma iridiscente cian/rosa/lima sobre grafito violáceo. */
export const ENRAMADA_PRISMA: EnramadaTheme = {
  name: "prisma",
  particleKind: "prisma",
  bgTop: "#14122a",
  bgMid: "#0c0a1c",
  bgBottom: "#050410",
  backdropGlowA: "rgba(120,220,255,0.3)",
  backdropGlowB: "rgba(255,120,200,0.24)",
  grainLight: "rgba(220,240,255,0.03)",
  grainDark: "rgba(0,0,0,0.06)",
  trunk: {
    base: "#4a4a8a", mid: "#34346a", light: "#6a6ab8", highlight: "#ffffff",
    crack: "#1c1a44", deep: "#0a081c", moss: "#7dffb0",
    podLight: "#8a8ad8", podMid: "#4a4a92", podDark: "#1e1c44", podRing: "#0e0c24",
    leafLight: "#d0f6ff", leafDark: "#6a5ad8", leafVein: "#ffffff", glow: "#ff9ad8",
  },
  cableDark: "#1a1838", cableMid: "#6aa8ff", cableLight: "#e0f6ff", clamp: "#4a4a8a", clampHi: "#ffffff",
  energyCore: "#ffffff", energyGlow: "#6ae8ff", energyTail: "#ff7ad8", spark: "#e0ffb8",
  vineStem: "#3a8aa8", vineStemHi: "#a0ffe0", leafLight: "#d0fff0", leafDark: "#4a7ad8", leafVein: "#ffffff", flower: "#ffb0e0",
  leafMid: "#7ad8f0", leafStroke: "rgba(10,12,40,0.62)",
  ribbonLight: "#f0f8ff", ribbonMid: "#b0a0ff", ribbonDark: "#5a4a9a", ribbonShade: "rgba(12,10,36,0.62)",
  chainDark: "#16142e", chainMid: "#9aa8e8", chainLight: "#e8f4ff", chainHi: "#ffffff",
  boltCore: "#ffffff", boltGlow: "#ff9ad8", boltTail: "#6ae8ff", boltSpark: "#d0ffb8",
  cardFrameLight: "#b0e8ff", cardFrameMid: "#6a6ac0", cardFrameDark: "#1a1840",
  cardPlate: "#0c0a22", cardRim: "rgba(200,230,255,0.24)",
  textMain: "#f8f8ff", textNote: "#d0d0f0", textHalo: "rgba(6,5,18,0.9)",
  pollen: "#6ae8ff", firefly: "#ffb0e8",
  accent: "#ff9ad8",
};

/** Tinta: azul tinta y sepia sobre papel oscuro, motas que flotan. */
export const ENRAMADA_TINTA: EnramadaTheme = {
  name: "tinta",
  particleKind: "tinta",
  bgTop: "#18222e",
  bgMid: "#0f161f",
  bgBottom: "#070b11",
  backdropGlowA: "rgba(70,86,110,0.36)",
  backdropGlowB: "rgba(120,98,62,0.2)",
  grainLight: "rgba(232,214,170,0.025)",
  grainDark: "rgba(0,0,0,0.05)",
  trunk: {
    base: "#263a5c", mid: "#1d2c47", light: "#3a5580", highlight: "#d9c9a3",
    crack: "#0c1320", deep: "#05080e", moss: "#b08b4f",
    podLight: "#3f5a86", podMid: "#243a5c", podDark: "#0f1828", podRing: "#070c15",
    leafLight: "#e6d6ae", leafDark: "#8a6a3a", leafVein: "#f5ecd2", glow: "#e8c27a",
  },
  cableDark: "#0a1220", cableMid: "#5b7290", cableLight: "#d9c9a3", clamp: "#3a4a60", clampHi: "#f0e2c0",
  energyCore: "#fffaf0", energyGlow: "#e8c27a", energyTail: "#8a6a3a", spark: "#ffe9b8",
  vineStem: "#5a4a34", vineStemHi: "#b89a66", leafLight: "#e6d6ae", leafDark: "#6a5432", leafVein: "#fbf4e0", flower: "#d9a45a",
  leafMid: "#a8915e", leafStroke: "rgba(28,20,10,0.62)",
  ribbonLight: "#f5ecd2", ribbonMid: "#c9b088", ribbonDark: "#6a5636", ribbonShade: "rgba(22,16,8,0.62)",
  chainDark: "#0c121c", chainMid: "#7d8fa6", chainLight: "#e3dcc6", chainHi: "#fffaf0",
  boltCore: "#fffdf6", boltGlow: "#f0d08a", boltTail: "#a07a40", boltSpark: "#fff0cc",
  cardFrameLight: "#b89a66", cardFrameMid: "#3a4a60", cardFrameDark: "#101722",
  cardPlate: "#0d131c", cardRim: "rgba(230,214,174,0.2)",
  textMain: "#f7f2e6", textNote: "#dcd3c0", textHalo: "rgba(5,8,14,0.9)",
  pollen: "#e6d6ae", firefly: "#f5ecd2",
  accent: "#e8c27a",
};

/** Pizarra: gris azulado de aula, tiza blanca y polvo suspendido. */
export const ENRAMADA_PIZARRA: EnramadaTheme = {
  name: "pizarra",
  particleKind: "pizarra",
  bgTop: "#26333f",
  bgMid: "#17212a",
  bgBottom: "#0b1117",
  backdropGlowA: "rgba(86,104,122,0.4)",
  backdropGlowB: "rgba(48,62,74,0.22)",
  grainLight: "rgba(230,240,250,0.03)",
  grainDark: "rgba(0,0,0,0.05)",
  trunk: {
    base: "#5a6b7a", mid: "#46545f", light: "#73879a", highlight: "#eef3f7",
    crack: "#222d36", deep: "#0c1218", moss: "#c9a25a",
    podLight: "#8fa4b8", podMid: "#4f6377", podDark: "#1d2a35", podRing: "#101920",
    leafLight: "#eef7ff", leafDark: "#4f7ea0", leafVein: "#ffffff", glow: "#ffd27a",
  },
  cableDark: "#16212a", cableMid: "#8fa4b8", cableLight: "#f2f6fa", clamp: "#4f6377", clampHi: "#ffffff",
  energyCore: "#ffffff", energyGlow: "#ffd27a", energyTail: "#c98f3a", spark: "#fff0c8",
  vineStem: "#5f7f90", vineStemHi: "#cfe6f2", leafLight: "#eef7ff", leafDark: "#4f7ea0", leafVein: "#ffffff", flower: "#ffd27a",
  leafMid: "#8fb8d0", leafStroke: "rgba(12,26,38,0.62)",
  ribbonLight: "#ffffff", ribbonMid: "#c8d4de", ribbonDark: "#6a7c8c", ribbonShade: "rgba(14,22,30,0.62)",
  chainDark: "#101820", chainMid: "#9aa9b8", chainLight: "#eef3f7", chainHi: "#ffffff",
  boltCore: "#ffffff", boltGlow: "#ffe2a8", boltTail: "#c99446", boltSpark: "#fff6de",
  cardFrameLight: "#c8d4de", cardFrameMid: "#5a6b7a", cardFrameDark: "#1a242d",
  cardPlate: "#101820", cardRim: "rgba(230,240,250,0.18)",
  textMain: "#f8fafc", textNote: "#d7e0e8", textHalo: "rgba(8,13,18,0.88)",
  pollen: "#e8f0f7", firefly: "#ffe2a8",
  accent: "#ffd27a",
};

const ENRAMADA_THEME_TABLE: Record<string, EnramadaTheme> = {
  bosque: ENRAMADA_BOSQUE,
  cobre: ENRAMADA_COBRE,
  neon: ENRAMADA_NEON,
  aurora: ENRAMADA_AURORA,
  plasma: ENRAMADA_PLASMA,
  abisal: ENRAMADA_ABISAL,
  nebulosa: ENRAMADA_NEBULOSA,
  solaris: ENRAMADA_SOLARIS,
  espectro: ENRAMADA_ESPECTRO,
  tormenta: ENRAMADA_TORMENTA,
  prisma: ENRAMADA_PRISMA,
  tinta: ENRAMADA_TINTA,
  pizarra: ENRAMADA_PIZARRA,
};
/* Remaster de psicología del color (contraste/legibilidad) sobre los 13 base
 * y alta de los 5 temas nuevos, sin duplicar tablas. */
for (const key of Object.keys(ENRAMADA_THEME_TABLE)) {
  const base = ENRAMADA_THEME_TABLE[key];
  if (base) ENRAMADA_THEME_TABLE[key] = applyRemaster(base);
}
ENRAMADA_THEME_TABLE.consejo = NEW_THEMES.consejo;
ENRAMADA_THEME_TABLE.fintech = NEW_THEMES.fintech;
ENRAMADA_THEME_TABLE.editorial = NEW_THEMES.editorial;
ENRAMADA_THEME_TABLE.rejilla = NEW_THEMES.rejilla;
ENRAMADA_THEME_TABLE.mecha = NEW_THEMES.mecha;

/** Tema por nombre; desconocido o ausente cae a «neón» (el predeterminado). */
export function enramadaThemeOf(name?: string | null): EnramadaTheme {
  if (typeof name === "string" && isEnramadaWorld(name)) return WORLD_THEMES[name];
  if (typeof name === "string" && Object.prototype.hasOwnProperty.call(ENRAMADA_THEME_TABLE, name)) {
    return ENRAMADA_THEME_TABLE[name];
  }
  return ENRAMADA_NEON;
}

/* ------------------------------------------------------------------ */
/* Tiempos de crecimiento                                              */
/* ------------------------------------------------------------------ */

export const ENRAMADA_LEVEL_MS = 420;   // por nivel de profundidad (350–500)
export const ENRAMADA_NEW_EDGE_MS = 760; // arista de un hijo recién añadido (brota desde el padre)
export const ENRAMADA_POP_MS = 420;      // rebote de nacimiento del nodo
/** Brote de un nodo nuevo en caliente: crece, se desliza desde su padre y se asienta. */
export const ENRAMADA_SPROUT_MS = 1050;
export const ENRAMADA_MOVE_MS = 520;     // onda de «recién movido» al cambiar de sitio
export const ENRAMADA_NEVER = -1e9;
/** Semilla viva (deriva constante entre variantes): cada 5 s por defecto
 *  (morph ~3 s + ~2 s de calma) y configurable (2..60 s). */
export const ENRAMADA_SEED_VIVA_INTERVAL_MS = 5000;
export const ENRAMADA_SEED_VIVA_PAUSE_MS = 2000;
export const ENRAMADA_SEED_VIVA_MORPH_MS = 3000;
/** Ritmo más notorio para Presentar y clip vivo. */
export const ENRAMADA_SEED_VIVA_SHOW_PAUSE_MS = 1800;
export const ENRAMADA_SEED_VIVA_SHOW_MORPH_MS = 3200;

const clamp = (v: number, a: number, b: number): number => (v < a ? a : v > b ? b : v);
const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
const fract = (v: number): number => v - Math.floor(v);
const TAU = Math.PI * 2;

/** Hash estable de una cadena + seed a uint32 (para seeds por arista/nodo). */
export function enramadaHash(seed: number, key: string): number {
  let h = (seed ^ 0x811c9dc5) >>> 0;
  for (let i = 0; i < key.length; i++) {
    h ^= key.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  h ^= h >>> 13;
  h = Math.imul(h, 0x5bd1e995) >>> 0;
  return (h ^ (h >>> 15)) >>> 0;
}

/* ------------------------------------------------------------------ */
/* Metamorfosis de semilla: contexto de mezcla por arista (adornos)    */
/* ------------------------------------------------------------------ */

/** Contexto de morph para adornos/fases de una arista: semilla vieja (e=0) → nueva (e=1). */
export interface EdgeMorph {
  seedA: number;
  e: number;
}

/** Avance 0..1 de un contexto de morph (no finito ⇒ 1). */
function morphE(m: EdgeMorph | null | undefined): number {
  return m ? (Number.isFinite(m.e) ? clamp(m.e, 0, 1) : 1) : 1;
}

/** Ángulo (rad) interpolado por el camino más corto (e=0 → A; e=1 → B). */
function blendAngle(a: number, b: number, e: number): number {
  let d = (b - a) % TAU;
  if (d > Math.PI) d -= TAU;
  else if (d < -Math.PI) d += TAU;
  return a + d * e;
}

/** Escalar A→B; sin morph → B exacto; e=0 → A exacto. */
function blendAB(m: EdgeMorph | null | undefined, a: number, b: number): number {
  if (!m) return b;
  const e = morphE(m);
  if (e >= 1) return b;
  if (e <= 0) return a;
  return a + (b - a) * e;
}

/** Fase 0..1 (vueltas) por el camino más corto; sin morph → B exacto. */
function blendPhaseAB(m: EdgeMorph | null | undefined, a: number, b: number): number {
  if (!m) return b;
  const e = morphE(m);
  if (e >= 1) return b;
  if (e <= 0) return a;
  return blendPhase01(a, b, e);
}

/** Ángulo (rad) por el camino más corto; sin morph → B exacto. */
function blendAngleAB(m: EdgeMorph | null | undefined, a: number, b: number): number {
  if (!m) return b;
  const e = morphE(m);
  if (e >= 1) return b;
  if (e <= 0) return a;
  return blendAngle(a, b, e);
}

/** Entero módulo `period` (p. ej. seed % 17) mezclado como fase cíclica. */
function blendModAB(m: EdgeMorph | null | undefined, a: number, b: number, period: number): number {
  if (!m) return b;
  const e = morphE(m);
  if (e >= 1) return b;
  if (e <= 0) return a;
  const p = period > 0 ? period : 1;
  const fa = (((a % p) + p) % p) / p;
  const fb = (((b % p) + p) % p) / p;
  return blendPhase01(fa, fb, e) * p;
}

/** Contexto de morph activo (e < 1) o null si no hay morph / ya terminó. */
function activeMorph(m: EdgeMorph | null | undefined): EdgeMorph | null {
  if (!m) return null;
  return morphE(m) < 1 ? m : null;
}

/* ------------------------------------------------------------------ */
/* Runtime: tiempos por nodo, cables verlet, pinza                     */
/* ------------------------------------------------------------------ */

export interface NodeTiming {
  edgeStart: number;
  edgeMs: number;
  bornAt: number;
  /** Nodo creado en caliente: animación de brote (escala + deslizamiento desde el padre). */
  sprout?: boolean;
  /** Duración del brote en ms (por defecto ENRAMADA_SPROUT_MS). */
  sproutMs?: number;
}

/** Tipo de cuerda simulada: cable (catenaria), cadena (pesada) o cinta (ligera). */
export type RopeKind = "cable" | "chain" | "ribbon";

export interface CableState {
  id: string;
  kind: RopeKind;
  n: number;
  pts: Point[];
  prev: Point[];
  phase: number;
  seg: number;
  /** Cinta: signo (+1/-1) y fase del arco base de reposo (0 para cable/cadena). */
  bowSign: number;
  bowPh: number;
}

export interface EnramadaPointer {
  x: number;
  y: number;
  active: boolean;
}

export type EffectsMode = "open" | "closed" | "auto";

export interface EffectAnimState {
  value: number;
  from: number;
  to: number;
  start: number;
  dur: number;
}




export type GroupContourMode = "mind" | "organic";

export interface EnramadaRuntime {
  seed: number;
  /** Metamorfosis de semilla en curso (null = sin morph). */
  seedMorph: SeedMorphState | null;
  /** Efectos especiales de revelado: modo (abierto, cerrado en editor, auto al revelarse). */
  effectsMode: EffectsMode;
  effectsStartAt: number | null;
  effectStates: Map<string, EffectAnimState>;
  effectSeen: Set<string>;
  /** Semilla viva: deriva visual entre variantes (no toca el documento). */
  seedViva: boolean;
  /** Semilla que se dibuja en reposo (inicialmente map.seed; cambia con la deriva). */
  visualSeed: number;
  vivaPauseMs: number;
  vivaMorphMs: number;
  /** Momento (ms) de la próxima deriva; 0 = por programar. */
  vivaNextAt: number;
  /** Momento (ms) en que se congeló por interacción; 0 = activa. */
  vivaPausedAt: number;
  vivaCount: number;
  startedAt: number;
  /** Revelado de nodos añadidos en caliente (Presentar): retardo y duraciones propias. */
  revealDelayMs: number;
  revealEdgeMs: number;
  revealSproutMs: number;
  /** Nacimiento del nodo nuevo medido desde el inicio de su arista (ms).
   *  `null` = fórmula heredada (42 % de la arista con duración personalizada,
   *  220 ms en edición con la duración por defecto); Presentar lo fija al
   *  final de la arista (`edgeMs`) para que el nodo y su efecto aparezcan
   *  SOLO cuando el nexo entrante ha llegado. */
  revealBornMs: number | null;
  /** Retardo (ms) del efecto de revelado respecto al nacimiento del nodo (Presentar lo alinea con el aterrizaje de cámara). */
  revealEffectDelayMs: number;
  /** Multiplicador del viento (Savia: 0..2; 1 = brisa normal). */
  windScale: number;
  skipGrowth: boolean;
  reducedMotion: boolean;
  timings: Map<string, NodeTiming>;
  cables: Map<string, CableState>;
  /** Física propia de cadenas y cintas (misma simulación verlet que los cables). */
  chains: Map<string, CableState>;
  ribbons: Map<string, CableState>;
  /** Última posición vista por nodo: detecta nodos movidos para la onda. */
  positions: Map<string, { x: number; y: number }>;
  /** Nodos recién movidos (onda expansiva temporal, no altera la geometría). */
  moves: Map<string, { at: number; ms: number }>;
  /** Micro-celebración al marcar una tarea como «hecho» (florecer/brillo). */
  celebrations: Map<string, { at: number; ms: number }>;
  /** Nodos vistos con tarea «hecho» en la última sincronización. */
  seenDone: Set<string>;
  /** Movimiento de nodos pedido por el mapa ("none" | "pop" | "pulse" | "float"). */
  motion: EnramadaMotion;
  /** ¿Se permite animar el movimiento? (perfil Ahorro ⇒ no). */
  motionAllowed: boolean;
  growthEnd: number;
  lastMs: number | null;
  accumMs: number;
  pinchX: number;
  pinchY: number;
  pinchGlow: number;
  cableIds: string;
  chainIds: string;
  ribbonIds: string;
  /** Esqueleto de árbol en edición ordenada (null = trazado orgánico normal). */
  treeSkeleton: TreeSkeletonOrientation | null;
  /** Mapa completo para planificar carriles (Presentar/export): el mapa
   *  visible puede ser parcial durante el revelado y no debe cambiar las rutas. */
  laneMap: EnramadaMap | null;
  /** Contorno de los grupos `contour`: "mind" (edición ordenada) u "organic". */
  groupContour: GroupContourMode;
  /** Idioma de las etiquetas propias del Tablero analítico (por defecto "es"). */
  lang: string;
}

export const ENRAMADA_CELEBRATE_MS = 1500;

/* ------------------------------------------------------------------ */
/* Luz del foco de Presentar: tono global (blanco neutro por defecto)  */
/* ------------------------------------------------------------------ */

export type EnramadaFocusTone = "white" | "warm" | "cool" | "accent" | "mint";
export const ENRAMADA_FOCUS_TONES: readonly EnramadaFocusTone[] = ["white", "warm", "cool", "accent", "mint"] as const;
export const ENRAMADA_FOCUS_TONE_KEY = "enramada.present.focusTone";
export const ENRAMADA_FOCUS_TONE_DEFAULT: EnramadaFocusTone = "white";

/** Sanea un tono de luz (desconocido → blanco neutro). */
export function cleanFocusTone(v: unknown): EnramadaFocusTone {
  return v === "warm" || v === "cool" || v === "accent" || v === "mint" || v === "white" ? v : ENRAMADA_FOCUS_TONE_DEFAULT;
}

/** Lee el tono de luz guardado en el dispositivo (tolerante, sin DOM → blanco). */
export function readFocusTone(): EnramadaFocusTone {
  try {
    if (typeof localStorage === "undefined") return ENRAMADA_FOCUS_TONE_DEFAULT;
    return cleanFocusTone(localStorage.getItem(ENRAMADA_FOCUS_TONE_KEY));
  } catch {
    return ENRAMADA_FOCUS_TONE_DEFAULT;
  }
}

/** Guarda el tono de luz en el dispositivo y lo devuelve saneado. */
export function writeFocusTone(v: unknown): EnramadaFocusTone {
  const tone = cleanFocusTone(v);
  try {
    if (typeof localStorage !== "undefined") localStorage.setItem(ENRAMADA_FOCUS_TONE_KEY, tone);
  } catch {
    // sin almacenamiento
  }
  return tone;
}

export interface FocusLightColors {
  top: [number, number, number];
  mid: [number, number, number];
  main: [number, number, number];
  low: [number, number, number];
  edge: [number, number, number];
  ring: [number, number, number];
  shadow: [number, number, number];
  veil: [number, number, number];
}

function parseHexRgb(hex: unknown): [number, number, number] | null {
  if (typeof hex !== "string") return null;
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return null;
  const n = parseInt(m[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function mixRgb(a: readonly [number, number, number], b: readonly [number, number, number], t: number): [number, number, number] {
  const k = clamp(t, 0, 1);
  return [
    Math.round(a[0] + (b[0] - a[0]) * k),
    Math.round(a[1] + (b[1] - a[1]) * k),
    Math.round(a[2] + (b[2] - a[2]) * k),
  ];
}

const FOCUS_WHITE = [255, 255, 255] as const;
const FOCUS_BLACK = [0, 0, 0] as const;
const FOCUS_VEIL: [number, number, number] = [7, 7, 7];

/**
 * Paleta de luz del foco para un tono: el blanco neutro suma R=G=B (no tiñe
 * los colores originales); los demás tonos dan carácter sin tocar el velo.
 */
export function focusTonePalette(tone: unknown, accent?: unknown): FocusLightColors {
  const t = cleanFocusTone(tone);
  if (t === "warm") {
    return {
      top: [255, 236, 204], mid: [255, 220, 166], main: [255, 204, 140], low: [255, 180, 108],
      edge: [255, 150, 70], ring: [255, 224, 168], shadow: [255, 196, 110], veil: FOCUS_VEIL,
    };
  }
  if (t === "cool") {
    return {
      top: [224, 242, 255], mid: [184, 224, 255], main: [132, 198, 255], low: [92, 166, 250],
      edge: [60, 132, 240], ring: [186, 228, 255], shadow: [104, 176, 255], veil: FOCUS_VEIL,
    };
  }
  if (t === "mint") {
    return {
      top: [224, 255, 240], mid: [176, 248, 212], main: [118, 234, 178], low: [76, 208, 152],
      edge: [44, 172, 122], ring: [156, 242, 202], shadow: [86, 222, 162], veil: FOCUS_VEIL,
    };
  }
  if (t === "accent") {
    const a = parseHexRgb(accent);
    if (a) {
      return {
        top: mixRgb(a, FOCUS_WHITE, 0.72),
        mid: mixRgb(a, FOCUS_WHITE, 0.48),
        main: a,
        low: mixRgb(a, FOCUS_BLACK, 0.2),
        edge: mixRgb(a, FOCUS_BLACK, 0.38),
        ring: mixRgb(a, FOCUS_WHITE, 0.55),
        shadow: a,
        veil: FOCUS_VEIL,
      };
    }
  }
  return {
    top: [255, 255, 255], mid: [255, 255, 255], main: [255, 255, 255], low: [255, 255, 255],
    edge: [255, 255, 255], ring: [255, 255, 255], shadow: [255, 255, 255], veil: FOCUS_VEIL,
  };
}

function focusRgb(c: readonly [number, number, number], alpha: number): string {
  const a = Math.max(0, Math.min(1, alpha));
  return `rgba(${c[0]},${c[1]},${c[2]},${a.toFixed(3)})`;
}

export interface RuntimeOptions {
  nowMs?: number;
  reducedMotion?: boolean;
  skipGrowth?: boolean;
  /** Aviso cuando termina de cargar una imagen embebida (para repintar). */
  onAssets?: () => void;
  /** Vida semántica (Savia): vivacidad y clima. Por defecto Viva + automático. */
  life?: Partial<EnramadaLifeSettings>;
  /** Perfil de rendimiento ("auto" | "high" | "saver"). Por defecto "auto". */
  perfProfile?: PerfProfile;
  /** Contexto de render: "edit" (edición/creación: ahorro en Auto) o "view" (visualización). Por defecto "edit". */
  perfContext?: PerfContext;
  /** Permite animación ambiental (fondo vivo, ambiente, bichos). Por defecto según perfil. */
  ambientAllowed?: boolean;
  /** Semilla viva: deriva constante entre variantes (visual; no toca el documento). */
  seedViva?: boolean;
  seedVivaPauseMs?: number;
  seedVivaMorphMs?: number;
  /** Retardo (ms desde nowMs) de la primera deriva; por defecto la pausa completa. */
  seedVivaStartMs?: number;
  /** Efectos de revelado: "open" (por defecto, export/estático), "closed" (editor) o "auto" (Presentar/clip). */
  effectsMode?: EffectsMode;
  /** Momento absoluto (ms) a partir del cual se abren solos (auto); p. ej. clip. */
  effectsStartAt?: number;
  /** Retardo (ms) antes de iniciar el crecimiento inicial (p. ej. tras la cámara de Presentar). */
  growthDelayMs?: number;
  /** Nodos añadidos en caliente (revelado de Presentar): retardo y duraciones más pausadas. */
  revealDelayMs?: number;
  revealEdgeMs?: number;
  revealSproutMs?: number;
  /** Nacimiento del nodo nuevo desde el inicio de la arista (ms); si falta,
   *  se usa la fórmula heredada (42 % de la arista / 220 ms en edición). */
  revealBornMs?: number | null;
  /** Retardo (ms) del efecto de revelado desde `bornAt` (por defecto 140). */
  revealEffectDelayMs?: number;
  /** Texto vectorial en cada frame: las etiquetas y marcas de nodo no se hornean en
   *  la capa estática; se dibujan frescas a la resolución real de pantalla (Presentar). */
  crispText?: boolean;
  /** Tono de la luz del foco en Presentar (blanco neutro por defecto). */
  focusTone?: EnramadaFocusTone | string;
  

  disableLayers?: boolean;
  

  cpuCanvases?: boolean;
  

  noBackdropCache?: boolean;
  /** Física orgánica del SmartArt (PoC): anima al crear/editar y asienta.
   *  Sólo Stage/Presentar lo activan; exportaciones usan la escena canónica. */
  smartArtMotion?: boolean;
  /** Mapa completo para planificar los carriles de nexos aunque el mapa pintado
   *  sea parcial (Presentar revela nodos por pasos y las rutas no deben cambiar). */
  laneMap?: EnramadaMap | null;
  /** Esqueleto de árbol en edición ordenada: tronco/carril limpio en vez de combas orgánicas. */
  treeSkeleton?: TreeSkeletonOrientation | null;
  /** Contorno de grupos `shape: "contour"`: "mind" en edición ordenada; "organic" por defecto. */
  groupContour?: GroupContourMode | null;
  /** Idioma de las etiquetas propias del Tablero analítico ("es"|"en"|"pt"|"fr"|"de"); por defecto "es". */
  lang?: string;
}

function cableLinkOf(map: EnramadaMap, node: EnramadaNode): EnramadaLink {
  return node.parentId ? inheritedLink(node, map) : "trunk";
}

/** Parámetros físicos por tipo de cuerda (masa, amortiguación, resorte, viento, pinza). */
interface RopeSpec {
  n: number;
  sagScale: number;
  sagMin: number;
  sagMax: number;
  /** Holgura del límite de estiramiento por segmento (1 = la del cable). */
  segSlack: number;
  damp: number;
  mass: number;
  spring: number;
  gravity: number;
  windX: number;
  windY: number;
  pinchR: number;
  pinchK: number;
  boundsK: number;
  boundsPad: number;
  /** Ondeo viajero de la cinta con el viento (0 = sin ondeo). */
  flutter: number;
  passes: number;
}

const ROPE_SPECS: Record<RopeKind, RopeSpec> = {
  /* cable: catenaria ligera con rebote y pinza (valores originales) */
  cable: { n: 22, sagScale: 0.15, sagMin: 24, sagMax: 110, segSlack: 1, damp: 0.972, mass: 1, spring: 95, gravity: 70, windX: 1050, windY: 260, pinchR: 92, pinchK: 620, boundsK: 0.6, boundsPad: 80, flutter: 0, passes: 2 },
  /* cadena: pesada (más masa), más amortiguación (menos rebote) y vaivén lento */
  chain: { n: 25, sagScale: 0.09, sagMin: 14, sagMax: 76, segSlack: 1, damp: 0.951, mass: 1.9, spring: 74, gravity: 150, windX: 620, windY: 170, pinchR: 98, pinchK: 470, boundsK: 0.5, boundsPad: 70, flutter: 0, passes: 2 },
  /* cinta: ligera y flexible (más puntos, holgura y amortiguación baja: rebota más) */
  ribbon: { n: 27, sagScale: 0, sagMin: 0, sagMax: 0, segSlack: 1.14, damp: 0.981, mass: 0.62, spring: 86, gravity: 40, windX: 1500, windY: 300, pinchR: 112, pinchK: 720, boundsK: 0.7, boundsPad: 96, flutter: 1, passes: 2 },
};

/** Forma de reposo de una cuerda para una semilla (catenaria con flecha/comba propias o arco de cinta). */
interface RopeShape {
  /** Multiplicador de la flecha de la catenaria (cable/cadena). */
  sagMul: number;
  /** Asimetría de la flecha (punto más bajo desplazado hacia a/b; -1..1). */
  skew: number;
  /** Desvío lateral firmado en el punto medio (px; cable/cadena). */
  bend: number;
  /** Fase del perfil de comba lateral (rad). */
  bendPh: number;
  /** Cinta: signo (+1/-1) del arco base. */
  bowSign: number;
  /** Cinta: amplitud del arco base (px). */
  bowAmp: number;
  /** Cinta: fase del arco base (rad). */
  bowPh: number;
}

/** Sal por tipo de cuerda para derivar su forma de reposo de la semilla de la arista. */
const ROPE_SALT: Record<RopeKind, number> = { cable: 0xcab1e50, chain: 0xc4a1a0, ribbon: 0x7243b0 };

/**
 * Parámetros de reposo deterministas de una cuerda según su semilla (id + seed):
 * el cable y la cadena varían su flecha (±20 %/±16 %), su asimetría (el punto
 * más bajo se corre hacia un extremo) y su comba lateral firmada (hasta
 * ±8.5 %/±5.5 % de la longitud); la cinta varía signo, amplitud y fase del arco
 * base. Así cada semilla tiene una silueta propia reconocible.
 */
function ropeShape(kind: RopeKind, len: number, seed: number): RopeShape {
  const L = Number.isFinite(len) && len > 1e-3 ? len : 1;
  const sd = Math.floor(Number.isFinite(seed) ? seed : 0) >>> 0;
  const rnd = mulberry32((sd ^ ROPE_SALT[kind]) >>> 0);
  if (kind === "ribbon") {
    /* mismo orden de sorteo que la versión clásica: signo, fase y (nuevo) amplitud */
    const bowSign = rnd() < 0.5 ? -1 : 1;
    const bowPh = rnd() * TAU;
    const bowAmp = Math.min(30, L * 0.11) * (0.78 + rnd() * 0.44);
    return { sagMul: 1, skew: 0, bend: 0, bendPh: 0, bowSign, bowAmp, bowPh };
  }
  const sign = rnd() < 0.5 ? -1 : 1;
  const sagMul = kind === "cable" ? 0.8 + rnd() * 0.44 : 0.84 + rnd() * 0.36;
  const bendMag = L * (kind === "cable" ? 0.035 + rnd() * 0.05 : 0.03 + rnd() * 0.03);
  const bendPh = rnd() * TAU;
  const skew = (rnd() * 2 - 1) * (kind === "cable" ? 0.18 : 0.26);
  return { sagMul, skew, bend: sign * bendMag, bendPh, bowSign: 0, bowAmp: 0, bowPh: 0 };
}

/** Mezcla las formas de reposo A→B (e=0 → A exacta; e=1 → B exacta). */
function blendRopeShapes(a: RopeShape, b: RopeShape, e: number): RopeShape {
  if (e <= 0) return a;
  if (e >= 1) return b;
  return {
    sagMul: lerp(a.sagMul, b.sagMul, e),
    skew: lerp(a.skew, b.skew, e),
    bend: lerp(a.bend, b.bend, e),
    bendPh: blendAngle(a.bendPh, b.bendPh, e),
    bowSign: lerp(a.bowSign, b.bowSign, e),
    bowAmp: lerp(a.bowAmp, b.bowAmp, e),
    bowPh: blendAngle(a.bowPh, b.bowPh, e),
  };
}

/** Punto de reposo (t∈[0,1]) de cable/cadena: catenaria con flecha, asimetría y comba propias. */
function ropeCatenaryPoint(kind: "cable" | "chain", a: Point, b: Point, shape: RopeShape, t: number): Point {
  const spec = ROPE_SPECS[kind];
  const dx = b.x - a.x, dy = b.y - a.y;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len, ny = dx / len;
  /* envolvente polinómica exacta en los extremos (4·t·(1-t)) para no mover anclas */
  const env = 4 * t * (1 - t);
  const sag = clamp(len * spec.sagScale, spec.sagMin, spec.sagMax) * shape.sagMul;
  const off = shape.bend * env * (0.64 + 0.36 * Math.sin(t * Math.PI * 2 + shape.bendPh));
  const skew = 1 + shape.skew * (2 * t - 1);
  return { x: lerp(a.x, b.x, t) + nx * off, y: lerp(a.y, b.y, t) + ny * off + sag * env * skew };
}

/** Punto del arco base de la cinta (t∈[0,1], sin ondeo viajero). */
function ropeBowPoint(a: Point, b: Point, shape: RopeShape, t: number): Point {
  const dx = b.x - a.x, dy = b.y - a.y;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len, ny = dx / len;
  const env = Math.sin(t * Math.PI);
  const base = shape.bowSign * shape.bowAmp * env * (0.7 + 0.3 * Math.sin(t * Math.PI * 1.4 + shape.bowPh));
  return { x: lerp(a.x, b.x, t) + nx * base, y: lerp(a.y, b.y, t) + ny * base };
}

/** Puntos de reposo de una cuerda (catenaria del cable/cadena o arco base de la cinta). */
function ropeRestPoints(kind: RopeKind, a: Point, b: Point, seed: number, n: number): Point[] {
  if (kind === "ribbon") {
    const pts = ribbonPath(a, b, seed, 0, true, n - 1);
    if (pts.length >= 2) {
      pts[0] = { x: a.x, y: a.y };
      pts[pts.length - 1] = { x: b.x, y: b.y };
    }
    return pts;
  }
  const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
  const shape = ropeShape(kind, len, seed);
  const out: Point[] = [];
  for (let i = 0; i < n; i++) out.push(ropeCatenaryPoint(kind, a, b, shape, i / (n - 1)));
  out[0] = { x: a.x, y: a.y };
  out[n - 1] = { x: b.x, y: b.y };
  return out;
}

function createRopeState(node: EnramadaNode, parent: EnramadaNode, seed: number, kind: RopeKind): CableState {
  const spec = ROPE_SPECS[kind];
  const n = spec.n;
  const pts = ropeRestPoints(kind, parent, node, seed, n);
  const prev = pts.map((p) => ({ x: p.x, y: p.y }));
  const phase = (enramadaHash(seed, node.id) % 6283) / 1000;
  const len = Math.hypot(node.x - parent.x, node.y - parent.y) || 1;
  const shape = ropeShape(kind, len, seed);
  let seg: number;
  if (kind === "ribbon") {
    seg = (arcLengths(pts).total / (n - 1)) * spec.segSlack;
  } else {
    const sag = clamp(len * spec.sagScale, spec.sagMin, spec.sagMax) * shape.sagMul;
    seg = ((len + sag * 2.4) / (n - 1)) * spec.segSlack;
  }
  return { id: node.id, kind, n, pts, prev, phase, seg, bowSign: shape.bowSign, bowPh: shape.bowPh };
}

/** Crea/elimina/reasigna los estados de un tipo de cuerda (chain/ribbon) según la topología. */
function syncRopeStates(
  prev: Map<string, CableState>,
  prevKey: string,
  kind: "chain" | "ribbon",
  map: EnramadaMap,
  parentOf: Map<string, EnramadaNode>,
  firstSync: boolean,
  seed: number,
): { states: Map<string, CableState>; key: string } {
  const ids: string[] = [];
  for (const node of map.nodes) {
    if (parentOf.has(node.id) && cableLinkOf(map, node) === kind) ids.push(node.id);
  }
  const key = ids.join(",");
  if (key === prevKey && !firstSync) return { states: prev, key };
  const next = new Map<string, CableState>();
  for (const node of map.nodes) {
    if (!ids.includes(node.id)) continue;
    const parent = parentOf.get(node.id);
    if (!parent) continue;
    const old = prev.get(node.id);
    next.set(node.id, old && old.kind === kind ? old : createRopeState(node, parent, linkSeedFor(seed, node.id, kind), kind));
  }
  return { states: next, key };
}

const finMs = (v: unknown, fallback: number): number =>
  typeof v === "number" && Number.isFinite(v) ? v : fallback;

/** Crea el runtime de una escena (los nodos iniciales crecen por profundidad). */
export function createEnramadaRuntime(map: EnramadaMap, opts: RuntimeOptions = {}): EnramadaRuntime {
  const nowMs = opts.nowMs ?? 0;
  const reducedOpt = opts.reducedMotion === true;
  const skipOpt = opts.skipGrowth === true;
  const vivaOn = opts.seedViva === true && !reducedOpt && !skipOpt;
  const vivaPauseMs = Math.max(600, Math.min(120000, Math.round(finMs(opts.seedVivaPauseMs, ENRAMADA_SEED_VIVA_PAUSE_MS))));
  const vivaMorphMs = Math.max(600, Math.min(30000, Math.round(finMs(opts.seedVivaMorphMs, ENRAMADA_SEED_VIVA_MORPH_MS))));
  const vivaStartMs = Math.max(0, Math.round(finMs(opts.seedVivaStartMs, vivaPauseMs)));
  const effMode: EffectsMode = opts.effectsMode === "closed" || opts.effectsMode === "auto" ? opts.effectsMode : "open";
  const growthDelay = Math.max(0, Math.round(finMs(opts.growthDelayMs, 0)));
  const startAt = nowMs + growthDelay;
  const revealDelayMs = Math.max(0, Math.round(finMs(opts.revealDelayMs, 0)));
  const revealEdgeMs = Math.max(60, Math.round(finMs(opts.revealEdgeMs, ENRAMADA_NEW_EDGE_MS)));
  const revealSproutMs = Math.max(120, Math.round(finMs(opts.revealSproutMs, ENRAMADA_SPROUT_MS)));
  const revealBornRaw = opts.revealBornMs;
  const revealBornMs =
    typeof revealBornRaw === "number" && Number.isFinite(revealBornRaw) ? Math.max(0, Math.round(revealBornRaw)) : null;
  const revealEffectDelayMs = Math.max(0, Math.round(finMs(opts.revealEffectDelayMs, 140)));
  const rt: EnramadaRuntime = {
    seed: map.seed,
    seedMorph: null,
    treeSkeleton: opts.treeSkeleton === "horizontal" || opts.treeSkeleton === "vertical" || opts.treeSkeleton === "radial" ? opts.treeSkeleton : null,
    laneMap: opts.laneMap ?? null,
    groupContour: opts.groupContour === "mind" ? "mind" : "organic",
    effectsMode: effMode,
    effectsStartAt: typeof opts.effectsStartAt === "number" && Number.isFinite(opts.effectsStartAt) ? opts.effectsStartAt : null,
    effectStates: new Map(),
    effectSeen: new Set(),
    seedViva: vivaOn,
    visualSeed: map.seed,
    vivaPauseMs,
    vivaMorphMs,
    vivaNextAt: vivaOn ? nowMs + vivaStartMs : 0,
    vivaPausedAt: 0,
    vivaCount: 0,
    startedAt: startAt,
    revealDelayMs,
    revealEdgeMs,
    revealSproutMs,
    revealBornMs,
    revealEffectDelayMs,
    windScale: 1,
    skipGrowth: opts.skipGrowth === true,
    reducedMotion: opts.reducedMotion === true,
    timings: new Map(),
    cables: new Map(),
    chains: new Map(),
    ribbons: new Map(),
    positions: new Map(),
    moves: new Map(),
    celebrations: new Map(),
    seenDone: new Set(),
    motion: cleanMotion(map.motion) ?? "none",
    motionAllowed: cleanPerfProfile(opts.perfProfile) !== "saver",
    growthEnd: ENRAMADA_NEVER,
    lastMs: null,
    accumMs: 0,
    pinchX: 0,
    pinchY: 0,
    pinchGlow: 0,
    cableIds: "",
    chainIds: "",
    ribbonIds: "",
    lang: typeof opts.lang === "string" && opts.lang.trim().length > 0 ? opts.lang.trim() : "es",
  };
  if (rt.skipGrowth) rt.startedAt = ENRAMADA_NEVER;
  syncEnramadaRuntime(rt, map, nowMs);
  rt.startedAt = rt.skipGrowth ? ENRAMADA_NEVER : startAt;
  return rt;
}

/** Sincroniza runtime ↔ mapa: nodos nuevos (brotan), borrados y cables. */
export function syncEnramadaRuntime(rt: EnramadaRuntime, map: EnramadaMap, nowMs: number): void {
  const wasEmpty = rt.timings.size === 0;
  const prevSeed = rt.seed;
  const prevVisual = rt.visualSeed;
  rt.seed = map.seed;
  /* Metamorfosis de semilla: si la semilla del documento cambia con el mapa ya
   * vivo (y sin reduced-motion ni skipGrowth) se interpola la geometría ~2 s
   * desde la semilla que se está dibujando (visualSeed) hasta la nueva. */
  if (map.seed !== prevSeed) {
    if (!wasEmpty && Number.isFinite(prevVisual) && Number.isFinite(map.seed) && !rt.skipGrowth && !rt.reducedMotion) {
      rt.seedMorph = { from: prevVisual, to: map.seed, start: nowMs, duration: ENRAMADA_SEED_MORPH_MS };
      rt.visualSeed = map.seed;
      if (rt.seedViva) rt.vivaNextAt = nowMs + ENRAMADA_SEED_MORPH_MS + rt.vivaPauseMs;
    } else {
      rt.seedMorph = null;
      rt.visualSeed = map.seed;
    }
  } else if (wasEmpty || rt.skipGrowth || rt.reducedMotion) {
    rt.seedMorph = null;
    rt.visualSeed = map.seed;
  }
  rt.motion = cleanMotion(map.motion) ?? "none";
  /* Reglas de juego: la celebración al marcar «hecho» respeta `rules.celebrate`. */
  const rulesOn = resolveRules(map.rules);
  const alive = new Set<string>();
  const parentOf = new Map<string, EnramadaNode>();
  for (const node of map.nodes) {
    alive.add(node.id);
    if (node.parentId) {
      const p = nodeById(map, node.parentId);
      if (p) parentOf.set(node.id, p);
    }
    /* ¿Se movió de sitio desde la última sincronización? → onda de mover. */
    const prevPos = rt.positions.get(node.id);
    if (prevPos && (Math.abs(prevPos.x - node.x) > 0.5 || Math.abs(prevPos.y - node.y) > 0.5)) {
      rt.moves.set(node.id, { at: nowMs, ms: ENRAMADA_MOVE_MS });
    }
    rt.positions.set(node.id, { x: node.x, y: node.y });
    /* ¿La tarea acaba de pasar a «hecho»? → micro-celebración del nodo. */
    const wasKnown = rt.timings.has(node.id);
    const isDone = node.task?.status === "done";
    if (isDone) {
      if (!rt.seenDone.has(node.id) && wasKnown && !wasEmpty && !rt.skipGrowth && !rt.reducedMotion && rulesOn.celebrate) {
        rt.celebrations.set(node.id, { at: nowMs, ms: ENRAMADA_CELEBRATE_MS });
      }
      rt.seenDone.add(node.id);
    } else {
      rt.seenDone.delete(node.id);
    }
    if (!rt.timings.has(node.id)) {
      const depth = Math.max(0, depthOf(map, node.id));
      const timing: NodeTiming = rt.skipGrowth
        ? { edgeStart: ENRAMADA_NEVER, edgeMs: 1, bornAt: ENRAMADA_NEVER }
        /* primera sincronización: coreografía por profundidad (orden BFS) */
        : wasEmpty
          ? { edgeStart: rt.startedAt + Math.max(0, depth - 1) * ENRAMADA_LEVEL_MS, edgeMs: ENRAMADA_LEVEL_MS, bornAt: rt.startedAt + depth * ENRAMADA_LEVEL_MS }
          /* nodo añadido en caliente: brota con su arista; en Presentar espera a la cámara y va más pausado.
           * El nacimiento se mide desde el inicio de la arista (`revealBornMs`):
           * Presentar lo fija al 100 % (la arista llega antes de que nazca el
           * nodo y su efecto); sin él se conserva la fórmula heredada. */
          : (() => {
              const edgeStart = nowMs + rt.revealDelayMs;
              const legacyBorn = rt.revealEdgeMs !== ENRAMADA_NEW_EDGE_MS ? Math.round(rt.revealEdgeMs * 0.42) : 220;
              const bornOffset = rt.revealBornMs != null ? rt.revealBornMs : legacyBorn;
              return {
                edgeStart,
                edgeMs: rt.revealEdgeMs,
                bornAt: edgeStart + bornOffset,
                sprout: true as const,
                ...(rt.revealSproutMs !== ENRAMADA_SPROUT_MS ? { sproutMs: rt.revealSproutMs } : {}),
              };
            })();
      rt.timings.set(node.id, timing);
    }
  }
  const firstSync = wasEmpty;
  for (const id of [...rt.timings.keys()]) if (!alive.has(id)) rt.timings.delete(id);
  for (const id of [...rt.positions.keys()]) if (!alive.has(id)) rt.positions.delete(id);
  for (const id of [...rt.moves.keys()]) if (!alive.has(id)) rt.moves.delete(id);
  for (const id of [...rt.celebrations.keys()]) if (!alive.has(id)) rt.celebrations.delete(id);
  for (const id of [...rt.seenDone]) if (!alive.has(id)) rt.seenDone.delete(id);

  /* Efectos especiales de revelado: estado inicial según el modo del motor. */
  for (const node of map.nodes) {
    if (!node.effect) {
      rt.effectStates.delete(node.id);
      rt.effectSeen.delete(node.id);
      continue;
    }
    if (rt.effectSeen.has(node.id)) continue;
    rt.effectSeen.add(node.id);
    if (rt.effectsMode === "closed") {
      rt.effectStates.set(node.id, { value: 0, from: 0, to: 0, start: nowMs, dur: 0 });
    } else if (rt.effectsMode === "auto") {
      if (rt.reducedMotion) {
        rt.effectStates.set(node.id, { value: 1, from: 1, to: 1, start: nowMs, dur: 0 });
      } else {
        const tm = rt.timings.get(node.id);
        const startAt = rt.effectsStartAt != null
          ? Math.max(nowMs + 40, rt.effectsStartAt)
          : Math.max(nowMs + 60, (tm ? tm.bornAt : nowMs) + rt.revealEffectDelayMs);
        rt.effectStates.set(node.id, { value: 0, from: 0, to: 1, start: startAt, dur: effectDurationMs(node.effectMs) });
      }
    } else {
      rt.effectStates.delete(node.id);
    }
  }
  for (const id of [...rt.effectSeen]) if (!alive.has(id)) { rt.effectSeen.delete(id); rt.effectStates.delete(id); }

  /* Cables: se crean/recrean si cambia la topología (ids con enlace cable).
   * La forma de reposo (semilla) sale de la semilla visual vigente (visualSeed),
   * la misma que usa la física en reposo; en morph se mezcla A→B en `stepRope`. */
  const ropeSeed = Number.isFinite(rt.visualSeed) ? rt.visualSeed : map.seed;
  const cableIds: string[] = [];
  for (const node of map.nodes) {
    const parent = parentOf.get(node.id);
    if (!parent) continue;
    if (cableLinkOf(map, node) === "cable") cableIds.push(node.id);
  }
  const key = cableIds.join(",");
  if (key !== rt.cableIds || firstSync) {
    const prev = rt.cables;
    const next = new Map<string, CableState>();
    for (const node of map.nodes) {
      if (!cableIds.includes(node.id)) continue;
      const parent = parentOf.get(node.id);
      if (!parent) continue;
      const old = prev.get(node.id);
      next.set(node.id, old && old.kind === "cable" ? old : createRopeState(node, parent, linkSeedFor(ropeSeed, node.id, "cable"), "cable"));
    }
    rt.cables = next;
    rt.cableIds = key;
  }

  /* Cadenas y cintas: misma física verlet con su propio estado y parámetros. */
  const chainSync = syncRopeStates(rt.chains, rt.chainIds, "chain", map, parentOf, firstSync, ropeSeed);
  rt.chains = chainSync.states;
  rt.chainIds = chainSync.key;
  const ribbonSync = syncRopeStates(rt.ribbons, rt.ribbonIds, "ribbon", map, parentOf, firstSync, ropeSeed);
  rt.ribbons = ribbonSync.states;
  rt.ribbonIds = ribbonSync.key;

  let end = ENRAMADA_NEVER;
  for (const t of rt.timings.values()) end = Math.max(end, t.bornAt + (t.sprout ? (t.sproutMs ?? ENRAMADA_SPROUT_MS) : ENRAMADA_POP_MS));
  rt.growthEnd = end;
}

/** Progreso 0..1 de la arista entrante del nodo (easeOutCubic). */
export function edgeProgressAt(rt: EnramadaRuntime, node: EnramadaNode, nowMs: number): number {
  if (rt.skipGrowth) return 1;
  if (!node.parentId) return 1;
  const t = rt.timings.get(node.id);
  if (!t) return 1;
  return growthAt(nowMs - t.edgeStart, t.edgeMs);
}

/**
 * ¿El nodo ya ha nacido en el runtime? (antes de `bornAt` no existe: ni nodo,
 * ni etiqueta, ni efecto). Sin crecimiento activo (skipGrowth/reduced) o sin
 * timing (mapa externo) todos los nodos cuentan como nacidos.
 */
export function nodeBornAt(rt: EnramadaRuntime, node: EnramadaNode, nowMs: number): boolean {
  if (rt.skipGrowth) return true;
  const t = rt.timings.get(node.id);
  if (!t) return true;
  return nowMs >= t.bornAt;
}

/* ------------------------------------------------------------------ */
/* Movimiento de nodos (motion): "pop" · "pulse" · "float"             */
/* ------------------------------------------------------------------ */

/** Rebote extra de nacimiento con `motion: "pop"` (rebote + asentamiento). */
export const ENRAMADA_MOTION_POP_MS = 640;
/** Periodo del latido de escala con `motion: "pulse"` (~1.0–1.04). */
export const ENRAMADA_MOTION_PULSE_MS = 2800;
export const ENRAMADA_MOTION_PULSE_AMP = 0.035;
/** Periodo y amplitud (px) de la flotación vertical con `motion: "float"`. */
export const ENRAMADA_MOTION_FLOAT_MS = 4200;
export const ENRAMADA_MOTION_FLOAT_AMP = 2.5;

export interface MotionEnv {
  /** Movimiento reducido del sistema (sin animación). */
  reduced?: boolean;
  /** Perfil Ahorro (sin animación continua). */
  saver?: boolean;
}

export interface MotionPose {
  /** Escala extra de la pose (1 = sin cambio). */
  scale: number;
  /** Desplazamiento vertical en px (0 = sin cambio). */
  dy: number;
}

/** ¿Procede animar `motion` con este entorno? ("none"/inválido, reduced o ahorro ⇒ no). */
export function isMotionActive(motion: unknown, env: MotionEnv = {}): boolean {
  const m = cleanMotion(motion);
  if (!m) return false;
  return env.reduced !== true && env.saver !== true;
}

/** Fase determinista 0..1 por nodo (desfase estable de pulse/float). */
export function motionPhaseOf(seed: number, id: string): number {
  const s = Number.isFinite(seed) ? Math.trunc(seed) : 0;
  const key = typeof id === "string" ? id : String(id ?? "");
  return (enramadaHash(s, `${key}:motion`) % 1000) / 1000;
}

/**
 * Factor de escala del rebote `pop` según la edad del nodo (ms desde `bornAt`):
 * 1 antes/después, y durante ~640 ms un sobreimpulso (+~14 %) que rebota por
 * debajo y se asienta en 1 exactamente al final. Determinista y sin NaN.
 */
export function motionPopAt(ageMs: number): number {
  if (!Number.isFinite(ageMs) || ageMs <= 0 || ageMs >= ENRAMADA_MOTION_POP_MS) return 1;
  const u = ageMs / ENRAMADA_MOTION_POP_MS;
  const k = 1 - u;
  const v = 1 + 0.22 * Math.sin(u * Math.PI * 2.5) * k * k;
  return Number.isFinite(v) ? v : 1;
}

/** Latido suave de escala (1.0–1.035) desfasado por `phase` (0..1). */
export function motionPulseAt(phase: number, nowMs: number): number {
  const t = Number.isFinite(nowMs) ? nowMs : 0;
  const ph = Number.isFinite(phase) ? phase : 0;
  const cyc = 0.5 - 0.5 * Math.cos(TAU * (t / ENRAMADA_MOTION_PULSE_MS + ph));
  return 1 + ENRAMADA_MOTION_PULSE_AMP * cyc;
}

/** Flotación vertical suave (±2.5 px) desfasada por `phase` (0..1). */
export function motionFloatAt(phase: number, nowMs: number): number {
  const t = Number.isFinite(nowMs) ? nowMs : 0;
  const ph = Number.isFinite(phase) ? phase : 0;
  return -ENRAMADA_MOTION_FLOAT_AMP * Math.sin(TAU * (t / ENRAMADA_MOTION_FLOAT_MS + ph));
}

/** Pose (escala + desplazamiento vertical) de un nodo según `motion` y el tiempo. */
export function motionPoseAt(
  motion: unknown,
  seed: number,
  id: string,
  nowMs: number,
  env: MotionEnv = {},
): MotionPose {
  if (!isMotionActive(motion, env)) return { scale: 1, dy: 0 };
  const m = cleanMotion(motion);
  const phase = motionPhaseOf(seed, id);
  if (m === "pulse") return { scale: motionPulseAt(phase, nowMs), dy: 0 };
  if (m === "float") return { scale: 1, dy: motionFloatAt(phase, nowMs) };
  /* "pop": el rebote lo aplica nodeScaleAt con la edad de nacimiento. */
  return { scale: 1, dy: 0 };
}

/** ¿El runtime está animando el movimiento? (motion ≠ none, sin reduced, fuera de Ahorro). */
export function isMotionLive(rt: EnramadaRuntime): boolean {
  return rt.motion !== "none" && !rt.reducedMotion && rt.motionAllowed;
}

/** Escala de nacimiento del nodo (rebote elástico suave, 1 en reposo).
 *  Con `motion: "pop"` añade un rebote extra con sobreimpulso; con `"pulse"` un
 *  latido suave 1.0–1.04 desfasado por nodo. `"float"` no cambia la escala. */
export function nodeScaleAt(rt: EnramadaRuntime, node: EnramadaNode, nowMs: number): number {
  if (rt.skipGrowth) return 1;
  const t = rt.timings.get(node.id);
  if (!t) return 1;
  const dt = nowMs - t.bornAt;
  if (dt < 0) return 0;
  if (!Number.isFinite(dt)) return 1;
  let scale = 1;
  if (t.sprout && !rt.reducedMotion) {
    /* Brote: nace pequeño (~0.14), crece con easeOut amplio, sobreimpulso
     * suave al 72–100 % y se asienta exactamente en 1 a los sproutMs. */
    const sproutMs = t.sproutMs ?? ENRAMADA_SPROUT_MS;
    const u = Math.min(1, dt / sproutMs);
    if (dt < sproutMs) {
      const growU = Math.min(1, u / 0.72);
      const grow = 1 - Math.pow(1 - growU, 2.4);
      const bump = u <= 0.72 ? 0 : Math.sin(((u - 0.72) / 0.28) * Math.PI) * 0.14 * (1 - (u - 0.72) / 0.28);
      scale = 0.14 + 0.86 * grow + bump;
    }
  } else if (dt < ENRAMADA_POP_MS) {
    const u = dt / ENRAMADA_POP_MS;
    scale = 1 + 0.2 * Math.sin(u * Math.PI) * (1 - u * 0.55);
  }
  if (isMotionLive(rt)) {
    if (rt.motion === "pop") scale *= motionPopAt(dt);
    else if (rt.motion === "pulse") scale *= motionPulseAt(motionPhaseOf(rt.seed, node.id), nowMs);
  }
  return Number.isFinite(scale) ? scale : 1;
}

/** Progreso 0..1 de la onda de «recién movido» (-1 si no aplica). */
export function movePulseAt(rt: EnramadaRuntime, id: string, nowMs: number): number {
  if (rt.reducedMotion) return -1;
  const m = rt.moves.get(id);
  if (!m) return -1;
  const dt = nowMs - m.at;
  if (dt < 0 || dt >= m.ms) return -1;
  return dt / m.ms;
}

/** ¿Hay ondas de movimiento activas? (mantiene vivos los frames un momento) */
export function movesActiveAt(rt: EnramadaRuntime, nowMs: number): boolean {
  if (rt.reducedMotion) return false;
  for (const m of rt.moves.values()) {
    if (nowMs >= m.at && nowMs < m.at + m.ms) return true;
  }
  return false;
}

/** Progreso 0..1 de la micro-celebración del nodo (-1 si no está activa). */
export function celebrationAt(rt: EnramadaRuntime, id: string, nowMs: number): number {
  if (rt.reducedMotion) return -1;
  const c = rt.celebrations.get(id);
  if (!c) return -1;
  const dt = nowMs - c.at;
  if (dt < 0 || dt >= c.ms) return -1;
  return dt / c.ms;
}

/** ¿Hay micro-celebraciones activas? (mantiene vivos los frames) */
export function celebrationsActiveAt(rt: EnramadaRuntime, nowMs: number): boolean {
  if (rt.reducedMotion) return false;
  for (const c of rt.celebrations.values()) {
    if (nowMs >= c.at && nowMs < c.at + c.ms) return true;
  }
  return false;
}

/* ------------------------------------------------------------------ */
/* Viento                                                              */
/* ------------------------------------------------------------------ */

function windAt(timeMs: number, phase: number, seed: number): number {
  const t = timeMs * 0.001;
  const p = phase + (seed % 97) * 0.013;
  return (
    Math.sin(t * 1.05 + p) * 0.62 +
    Math.sin(t * 2.35 + p * 1.7) * 0.28 +
    Math.sin(t * 4.1 + p * 0.6 + seed * 0.001) * 0.12
  );
}

const windAt0 = (phase: number, seed: number): number => {
  const p = phase + (seed % 97) * 0.013;
  return Math.sin(p) * 0.62 + Math.sin(p * 1.7) * 0.28 + Math.sin(p * 0.6 + seed * 0.001) * 0.12;
};

/* ------------------------------------------------------------------ */
/* Avance: cuerdas verlet (cable/cadena/cinta) + pinza + decaimiento */
/* ------------------------------------------------------------------ */

function stepRope(
  c: CableState,
  a: Point,
  b: Point,
  dt: number,
  timeMs: number,
  wind: number,
  shape: RopeShape,
  pointer: EnramadaPointer | null,
  rt: EnramadaRuntime,
): void {
  const spec = ROPE_SPECS[c.kind];
  const n = c.n;
  const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
  const dt2 = dt * dt;
  const damp = spec.damp;
  const invMass = 1 / spec.mass;
  const kRest = spec.spring * invMass;
  const pinchK = spec.pinchK * invMass;
  let pinched = 0;
  for (let i = 1; i < n - 1; i++) {
    const t = i / (n - 1);
    const env = Math.sin(t * Math.PI);
    /* reposo (catenaria con flecha/comba propias o arco base de la cinta): en
     * morph la forma ya llega mezclada A→B, así la física se asienta deslizando */
    const rest = c.kind === "ribbon" ? ropeBowPoint(a, b, shape, t) : ropeCatenaryPoint(c.kind, a, b, shape, t);
    const rx = rest.x;
    const ry = rest.y;
    /* fuerza externa: viento + gravedad + ondeo viajero de la cinta (la masa la atenúa) */
    let fx = wind * spec.windX;
    let fy = spec.gravity + wind * spec.windY;
    if (spec.flutter > 0) {
      const flut = Math.sin(timeMs * 0.0021 + t * 7.4 + c.phase * 2.3) * spec.flutter;
      fx += wind * flut * 520;
      fy += wind * flut * 230;
    }
    const p = c.pts[i], q = c.prev[i];
    const vx = (p.x - q.x) * damp;
    const vy = (p.y - q.y) * damp;
    /* muelle suave hacia el reposo + viento + gravedad leve */
    let ax = (rx - p.x) * kRest + fx * invMass * env;
    let ay = (ry - p.y) * kRest + fy * invMass * env;
    if (pointer && pointer.active) {
      const dx = pointer.x - p.x, dy = pointer.y - p.y;
      const d = Math.hypot(dx, dy);
      if (d < spec.pinchR) {
        const w = 1 - d / spec.pinchR;
        const k = w * w * pinchK * env;
        ax += dx * k;
        ay += dy * k;
        pinched = Math.max(pinched, w * env);
      }
    }
    q.x = p.x; q.y = p.y;
    p.x += vx + ax * dt2;
    p.y += vy + ay * dt2;
  }
  /* extremos anclados a los pods + límite de estiramiento por segmento */
  c.pts[0].x = a.x; c.pts[0].y = a.y;
  c.pts[n - 1].x = b.x; c.pts[n - 1].y = b.y;
  const padX = len * spec.boundsK + spec.boundsPad, padY = len * spec.boundsK + spec.boundsPad;
  const loX = Math.min(a.x, b.x) - padX, hiX = Math.max(a.x, b.x) + padX;
  const loY = Math.min(a.y, b.y) - padY, hiY = Math.max(a.y, b.y) + padY;
  for (let pass = 0; pass < spec.passes; pass++) {
    for (let i = 1; i < n - 1; i++) {
      const p = c.pts[i];
      const pr = c.pts[i - 1], nx = c.pts[i + 1];
      const dl = Math.hypot(pr.x - p.x, pr.y - p.y) || 1e-4;
      if (dl > c.seg) { const k = ((dl - c.seg) / dl) * 0.5; p.x -= (p.x - pr.x) * k; p.y -= (p.y - pr.y) * k; }
      const dr = Math.hypot(nx.x - p.x, nx.y - p.y) || 1e-4;
      if (dr > c.seg) { const k = ((dr - c.seg) / dr) * 0.5; p.x -= (p.x - nx.x) * k; p.y -= (p.y - nx.y) * k; }
      p.x = clamp(p.x, loX, hiX);
      p.y = clamp(p.y, loY, hiY);
    }
  }
  if (pinched > 0) rt.pinchGlow = Math.max(rt.pinchGlow, pinched);
}

/** Avanza la simulación (dt acotado, subpasos fijos para determinismo). */
export function stepEnramadaRuntime(rt: EnramadaRuntime, map: EnramadaMap, nowMs: number, pointer: EnramadaPointer | null): void {
  const last = rt.lastMs ?? nowMs;
  const dt = clamp((nowMs - last) / 1000, 0, 0.05);
  rt.lastMs = nowMs;
  rt.pinchGlow = Math.max(0, rt.pinchGlow - dt * 2.4);
  if (rt.reducedMotion || (rt.cables.size === 0 && rt.chains.size === 0 && rt.ribbons.size === 0)) return;
  if (pointer && pointer.active) { rt.pinchX = pointer.x; rt.pinchY = pointer.y; }
  rt.accumMs += dt * 1000;
  const stepMs = 1000 / 120;
  /* Metamorfosis de semilla: la forma de reposo de las cuerdas se mezcla entre
   * la semilla vieja y la nueva con el MISMO fotograma que usa el dibujo
   * (congelado por interacción con vivaPausedAt). En reposo manda visualSeed
   * (Semilla viva). El viento también mezcla su fase entre ambas semillas. */
  const morphNow = rt.vivaPausedAt > 0 ? rt.vivaPausedAt : nowMs;
  const mf = seedMorphAt(rt.seedMorph, morphNow);
  const morphOn = !!mf && mf.active && mf.e < 1;
  const seedB = Number.isFinite(rt.visualSeed) ? rt.visualSeed : map.seed;
  const seedA = morphOn && mf ? mf.from : seedB;
  const me = morphOn && mf ? clamp(mf.e, 0, 1) : 1;
  const mctx: EdgeMorph | null = morphOn ? { seedA, e: me } : null;
  /* Prepara por cuerda su forma de reposo y viento (una vez por frame, no por substep). */
  const jobs: { rope: CableState; parent: EnramadaNode; node: EnramadaNode; shape: RopeShape; wind: number }[] = [];
  for (const ropes of [rt.cables, rt.chains, rt.ribbons]) {
    for (const [id, rope] of ropes) {
      const node = nodeById(map, id);
      if (!node || !node.parentId) continue;
      const parent = nodeById(map, node.parentId);
      if (!parent) continue;
      const kb = linkSeedFor(seedB, id, rope.kind);
      const len = Math.hypot(node.x - parent.x, node.y - parent.y) || 1;
      let shape: RopeShape;
      let wind: number;
      if (mctx) {
        const ka = linkSeedFor(seedA, id, rope.kind);
        shape = blendRopeShapes(ropeShape(rope.kind, len, ka), ropeShape(rope.kind, len, kb), me);
        wind = blendAB(mctx, windAt(nowMs, rope.phase, ka), windAt(nowMs, rope.phase, kb));
      } else {
        shape = ropeShape(rope.kind, len, kb);
        wind = windAt(nowMs, rope.phase, kb);
      }
      jobs.push({ rope, parent, node, shape, wind: wind * (rt.windScale ?? 1) });
    }
  }
  let guard = 0;
  while (rt.accumMs >= stepMs && guard++ < 6) {
    rt.accumMs -= stepMs;
    const sub = stepMs / 1000;
    for (const j of jobs) stepRope(j.rope, j.parent, j.node, sub, nowMs, j.wind, j.shape, pointer, rt);
  }
}

/* ------------------------------------------------------------------ */
/* Geometría de aristas procedurales (energía / enramadera)            */
/* ------------------------------------------------------------------ */

function energyPath(a: Point, b: Point, seed: number, samples = 26): Point[] {
  const rnd = mulberry32(seed);
  const dx = b.x - a.x, dy = b.y - a.y;
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len, uy = dy / len;
  const nx = -uy, ny = ux;
  const sign = rnd() < 0.5 ? -1 : 1;
  const bend = len * (0.085 + rnd() * 0.05) * sign;
  const ph = rnd() * TAU;
  const out: Point[] = [];
  for (let i = 0; i <= samples; i++) {
    const t = i / samples;
    const env = Math.sin(t * Math.PI);
    const off = bend * env + Math.sin(t * Math.PI * 2.2 + ph) * len * 0.035 * env;
    out.push({ x: a.x + ux * len * t + nx * off, y: a.y + uy * len * t + ny * off });
  }
  return out;
}

function vinePath(a: Point, b: Point, seed: number, samples = 22): Point[] {
  const dx = b.x - a.x, dy = b.y - a.y;
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len, uy = dy / len;
  const nx = -uy, ny = ux;
  const amp = Math.min(24, len * 0.085);
  const nseed = (seed ^ 0x2f7d32) >>> 0;
  const rnd = mulberry32(seed);
  const sign = rnd() < 0.5 ? -1 : 1;
  const out: Point[] = [];
  for (let i = 0; i <= samples; i++) {
    const t = i / samples;
    const env = Math.sin(t * Math.PI);
    const wob = (valueNoise1D(t * 3.2 + 4.1, nseed) - 0.5) * 2;
    const off = sign * amp * env * (0.75 + 0.25 * Math.sin(t * Math.PI * 1.6)) + wob * amp * 0.45 * env;
    out.push({ x: a.x + ux * len * t + nx * off, y: a.y + uy * len * t + ny * off });
  }
  return out;
}

function arcLengths(pts: Point[]): { s: number[]; total: number } {
  const s: number[] = [0];
  for (let i = 1; i < pts.length; i++) s.push(s[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y));
  const total = s[s.length - 1] || 1;
  return { s, total };
}

function pointAtArc(pts: Point[], s: number[], total: number, dist: number): { p: Point; tan: Point } {
  const d = clamp(dist, 0, total);
  let i = 0;
  while (i < s.length - 2 && s[i + 1] < d) i++;
  const seg = Math.max(1e-6, s[i + 1] - s[i]);
  const f = clamp((d - s[i]) / seg, 0, 1);
  const p = { x: lerp(pts[i].x, pts[i + 1].x, f), y: lerp(pts[i].y, pts[i + 1].y, f) };
  const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 2)];
  const tx = b.x - a.x, ty = b.y - a.y;
  const m = Math.hypot(tx, ty) || 1;
  return { p, tan: { x: tx / m, y: ty / m } };
}

/* ------------------------------------------------------------------ */
/* Dibujo: cables                                                      */
/* ------------------------------------------------------------------ */

function traceSmooth(ctx: CanvasRenderingContext2D, pts: Point[]): void {
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length - 1; i++) {
    const mx = (pts[i].x + pts[i + 1].x) * 0.5;
    const my = (pts[i].y + pts[i + 1].y) * 0.5;
    ctx.quadraticCurveTo(pts[i].x, pts[i].y, mx, my);
  }
  const last = pts[pts.length - 1];
  ctx.lineTo(last.x, last.y);
}

/** Traza una polilínea recta (quiebres vivos: codo 90° y zigzag). */
function tracePolyline(ctx: CanvasRenderingContext2D, pts: Point[]): void {
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
}

function drawGlowDot(ctx: CanvasRenderingContext2D, p: Point, r: number, core: string, glow: string, alpha = 1): void {
  const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r * 4.2);
  g.addColorStop(0, core);
  g.addColorStop(0.28, glow);
  g.addColorStop(1, "rgba(0,0,0,0)");
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(p.x, p.y, r * 4.2, 0, TAU);
  ctx.fill();
  ctx.restore();
}

function drawClamp(ctx: CanvasRenderingContext2D, at: Point, dir: Point, theme: EnramadaTheme): void {
  const ang = Math.atan2(dir.y, dir.x);
  ctx.save();
  ctx.translate(at.x, at.y);
  ctx.rotate(ang);
  ctx.shadowColor = "rgba(0,0,0,0.5)";
  ctx.shadowBlur = 6;
  ctx.shadowOffsetY = 2;
  const g = ctx.createLinearGradient(0, -9, 0, 9);
  g.addColorStop(0, theme.clampHi);
  g.addColorStop(0.45, theme.clamp);
  g.addColorStop(1, "#2a1a0d");
  ctx.fillStyle = g;
  roundRectPath(ctx, -6, -9, 12, 18, 4);
  ctx.fill();
  ctx.shadowColor = "transparent";
  ctx.fillStyle = "rgba(30,18,8,0.85)";
  ctx.beginPath(); ctx.arc(0, -5, 1.6, 0, TAU); ctx.arc(0, 5, 1.6, 0, TAU); ctx.fill();
  ctx.strokeStyle = "rgba(255,236,190,0.35)";
  ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(-2.5, -7.5); ctx.lineTo(2.5, -7.5); ctx.stroke();
  ctx.restore();
}

function rimDistance(box: { w: number; h: number; r: number }, ux: number, uy: number): number {
  if (Math.abs(box.w - box.h) < 0.5) return box.r;
  const tx = Math.abs(ux) > 1e-3 ? (box.w / 2) / Math.abs(ux) : 1e9;
  const ty = Math.abs(uy) > 1e-3 ? (box.h / 2) / Math.abs(uy) : 1e9;
  return Math.min(tx, ty);
}

/** Halo/aro de un nodo redondo: círculo histórico sobre `box.w/2` y, si la
 *  caja creció en alto (óvalo con nota), elipse que sigue el contorno real. */
function roundHaloPath(ctx: CanvasRenderingContext2D, cx: number, cy: number, box: { w: number; h: number }, grow: number): void {
  ctx.beginPath();
  if (box.h > box.w + 0.5) ctx.ellipse(cx, cy, box.w / 2 + grow, box.h / 2 + grow, 0, 0, TAU);
  else ctx.arc(cx, cy, box.w / 2 + grow, 0, TAU);
}

/** Recorte de entrada/salida (px) para que serpiente y transformador nazcan y
 *  mueran en el borde de los nodos (con hueco para la cabeza y la lengua). */
function linkRimInsets(
  parent: EnramadaNode,
  node: EnramadaNode,
  root: EnramadaNode | null,
  a: Point,
  b: Point,
): { a: number; b: number } {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const dl = Math.hypot(dx, dy) || 1;
  const ux = dx / dl;
  const uy = dy / dl;
  const ra = rimDistance(enramadaNodeBox(parent, parent === root), ux, uy);
  const rb = rimDistance(enramadaNodeBox(node, node === root), ux, uy);
  return { a: ra + 5, b: rb + 12 };
}




function pelletsInsideNode(pt: Point, box: { x: number; y: number; w: number; h: number }, round: boolean, tuck: number): boolean {
  const dx = pt.x - (box.x + box.w / 2);
  const dy = pt.y - (box.y + box.h / 2);
  const hw = box.w / 2 - tuck;
  const hh = box.h / 2 - tuck;
  if (!(hw > 0.25) || !(hh > 0.25)) return false;
  if (round) {
    const u = dx / hw;
    const v = dy / hh;
    return u * u + v * v <= 1;
  }
  const rc = Math.min(20, box.w / 2, box.h / 2);
  const rcs = Math.max(0, rc - tuck);
  const qx = Math.max(Math.abs(dx) - (hw - rcs), 0);
  const qy = Math.max(Math.abs(dy) - (hh - rcs), 0);
  return qx * qx + qy * qy <= rcs * rcs + 1e-9;
}

/**
 * Inset (px de mundo desde el centro del nodo) del carril comecocos para que
 * nazca y muera DENTRO de la silueta de ambos nodos, con `pelletsPlugDepth(w)`
 * px de solape bajo el borde: los nodos tapan el extremo del carril y el
 * collar queda enchufado sin hueco. Recorre la polilínea real (aunque curve)
 * desde cada centro hasta salir de la silueta encogida; acotado al 32 % del
 * tramo (el dibujo garantiza al menos el 36 % visible).
 */
export function pelletsPlugInsets(
  path: ReadonlyArray<Point> | null | undefined,
  parent: EnramadaNode,
  node: EnramadaNode,
  root: EnramadaNode | null,
  widthScale = 1,
): { a: number; b: number } {
  const w = clamp(Number.isFinite(widthScale) ? widthScale : 1, 0.2, 4);
  const tuck = pelletsPlugDepth(w);
  const boxP = enramadaNodeBox(parent, parent === root);
  const boxB = enramadaNodeBox(node, node === root);
  const roundP = !isPlateStyle(parent.style) && !parent.smartArt && !parent.tablero && !parent.picture;
  const roundB = !isPlateStyle(node.style) && !node.smartArt && !node.tablero && !node.picture;
  const pts: Point[] = [];
  if (path && typeof path.length === "number") {
    for (let i = 0; i < path.length && pts.length < 256; i++) {
      const q = path[i];
      if (q && Number.isFinite(q.x) && Number.isFinite(q.y)) pts.push(q);
    }
  }
  if (pts.length < 2) {
    /* Sin polilínea: borde del nodo en la dirección padre→hijo menos solape. */
    const dx = node.x - parent.x;
    const dy = node.y - parent.y;
    const dl = Math.hypot(dx, dy) || 1;
    const ra = rimDistance(boxP, dx / dl, dy / dl);
    const rb = rimDistance(boxB, dx / dl, dy / dl);
    return { a: Math.max(0, ra - tuck * 1.5), b: Math.max(0, rb - tuck * 1.5) };
  }
  const arcs: number[] = [0];
  for (let i = 1; i < pts.length; i++) {
    arcs.push(arcs[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y));
  }
  const total = arcs[arcs.length - 1] ?? 0;
  if (!(total > 1)) return { a: 0, b: 0 };
  const cap = total * 0.32;
  const scan = (box: { x: number; y: number; w: number; h: number }, round: boolean, fromStart: boolean): number => {
    const n = pts.length;
    const at = (k: number): Point => (fromStart ? pts[k] : pts[n - 1 - k]);
    const arc = (k: number): number => (fromStart ? arcs[k] : total - arcs[n - 1 - k]);
    if (!pelletsInsideNode(at(0), box, round, tuck)) return 0;
    for (let k = 1; k < n; k++) {
      const pa = at(k - 1);
      const pb = at(k);
      const sa = arc(k - 1);
      const sb = arc(k);
      if (pelletsInsideNode(pb, box, round, tuck)) continue;
      /* Cruce de la silueta dentro del segmento: bisección (12 pasos bastan). */
      let lo = 0;
      let hi = 1;
      for (let it = 0; it < 14; it++) {
        const mid = (lo + hi) * 0.5;
        const q = { x: pa.x + (pb.x - pa.x) * mid, y: pa.y + (pb.y - pa.y) * mid };
        if (pelletsInsideNode(q, box, round, tuck)) lo = mid;
        else hi = mid;
      }
      return sa + (sb - sa) * lo;
    }
    return total;
  };
  return {
    a: clamp(scan(boxP, roundP, true), 0, cap),
    b: clamp(scan(boxB, roundB, false), 0, cap),
  };
}

/** Ancho opcional de arista (node.width, px) → factor de grosor para los nexos
 *  que no son tronco (cable/energía/enredadera). Ausente = 1 (dibujo intacto). */
function edgeWidthScale(width?: number): number {
  if (width == null || !Number.isFinite(width)) return 1;
  return clamp(width / 28, 0.35, 3);
}

/** Spec de taper A10 para un nexo (null si el mapa no activa growth.taper). */
function growthTaperSpecFor(g: ResolvedEnramadaGrowth, level: number, link?: EnramadaLink | null): GrowthTaperSpec | null {
  if (!g.taper) return null;
  const lv = Math.max(1, Number.isFinite(level) ? Math.floor(level) : 1);
  if (link === "crystal" || link === "cable") return { level: lv, floor: GROWTH_TAPER_ATTENUATED_FLOOR };
  return { level: lv };
}

/** Firma barata de `growth` para invalidar capas/cachés de dibujo. */
function growthCacheKeyOf(map: EnramadaMap): string {
  const g = growthOf(map.growth);
  if (!g.taper && g.tendrils === "none" && !g.leaves) return "";
  return `${g.taper ? 1 : 0}:${g.tendrils}:${g.leaves ? 1 : 0}`;
}

/* ------------------------------------------------------------------ */
/* Familias de rama (bosque, liana, luz viva, cristal) y grosor vivo   */
/* ------------------------------------------------------------------ */

/** Familias de rama dibujadas por `branchStyles.ts` (null si no es familia). */
function branchFamilyOfLink(link: EnramadaLink): BranchFamily | null {
  return link === "bark" || link === "liana" || link === "neon" || link === "crystal" ? link : null;
}








function branchAutoWidthPx(
  map: EnramadaMap,
  node: EnramadaNode,
  link: EnramadaLink,
  depth: number,
  parentIsRoot: boolean,
): number {
  let kids = 0;
  for (const n of map.nodes) if (n.parentId === node.id) kids++;
  const titleLen = (node.title ?? "").trim().length;
  const noteLen = (node.note ?? "").trim().length;
  const task = node.task;
  const progress = task ? (task.status === "done" ? 100 : Math.max(0, Math.min(100, task.progress || 0))) : 0;
  const content =
    0.82
    + Math.min(1, titleLen / 26) * 0.22
    + Math.min(1, noteLen / 90) * 0.26
    + Math.min(4, kids) * 0.055
    + (task ? (task.status === "done" ? 0.2 : (progress / 100) * 0.14) : 0)
    + (node.smartArt || node.tablero ? 0.22 : 0);
  const cf = clamp(content, 0.8, 1.62);
  if (link === "trunk") {
    const base = depth === 1 ? (parentIsRoot ? 44 : 38) : depth === 2 ? 28 : 19;
    const hf = depth === 1 ? 1 : depth === 2 ? 0.86 : depth === 3 ? 0.74 : 0.64;
    return clamp(base * Math.max(0.86, cf) * hf, 10, 84);
  }
  const base = 22;
  const hf = depth === 1 ? 1.18 : depth === 2 ? 0.9 : depth === 3 ? 0.72 : 0.58;
  return clamp(base * cf * hf, 8, 52);
}

function drawCable(
  ctx: CanvasRenderingContext2D,
  c: CableState,
  a: Point,
  b: Point,
  progress: number,
  timeMs: number,
  theme: EnramadaTheme,
  reduced: boolean,
  insetA = 26,
  insetB = 26,
  widthScale = 1,
  pathOverride?: Point[] | null,
  taper?: GrowthTaperSpec | null,
): void {
  if (progress <= 0.003) return;
  const source = pathOverride && pathOverride.length >= 2 ? pathOverride : c.pts;
  const n = source.length;
  let fullTotal = 0;
  for (let i = 1; i < n; i++) fullTotal += Math.hypot(source[i].x - source[i - 1].x, source[i].y - source[i - 1].y);
  const cableTaperOpts = { totalLength: fullTotal || undefined, roundCap: true };
  const reach = progress * (n - 1);
  const k = Math.min(n - 1, Math.floor(reach));
  const f = reach - k;
  const pts: Point[] = [];
  for (let i = 0; i <= k; i++) pts.push(source[i]);
  if (k < n - 1 && f > 0.001) {
    pts.push({ x: lerp(source[k].x, source[k + 1].x, f), y: lerp(source[k].y, source[k + 1].y, f) });
  }
  if (pts.length < 2) pts.push({ ...pts[0] });
  const done = progress >= 0.999;
  const dirAB = { x: b.x - a.x, y: b.y - a.y };
  const m = Math.hypot(dirAB.x, dirAB.y) || 1;
  const unit = { x: dirAB.x / m, y: dirAB.y / m };
  let unitA = unit;
  let unitB = unit;
  if (pathOverride && pathOverride.length >= 2) {
    const p0 = pathOverride[0];
    const p1 = pathOverride[1];
    const da = Math.hypot(p1.x - p0.x, p1.y - p0.y);
    if (da > 1e-6) unitA = { x: (p1.x - p0.x) / da, y: (p1.y - p0.y) / da };
    const pn = pathOverride[pathOverride.length - 1];
    const pn1 = pathOverride[pathOverride.length - 2];
    const db = Math.hypot(pn.x - pn1.x, pn.y - pn1.y);
    if (db > 1e-6) unitB = { x: (pn.x - pn1.x) / db, y: (pn.y - pn1.y) / db };
  }

  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  /* sombra de contacto */
  ctx.save();
  ctx.translate(3, 6);
  if (taper) {
    strokePolylineTapered(ctx, pts, "rgba(0,0,0,0.4)", 8 * widthScale, taper, cableTaperOpts);
  } else {
    ctx.strokeStyle = "rgba(0,0,0,0.4)";
    ctx.lineWidth = 8 * widthScale;
    traceSmooth(ctx, pts);
    ctx.stroke();
  }
  ctx.restore();
  /* cuerpo */
  if (taper) {
    strokePolylineTapered(ctx, pts, theme.cableDark, 9 * widthScale, taper, cableTaperOpts);
  } else {
    traceSmooth(ctx, pts);
    ctx.strokeStyle = theme.cableDark;
    ctx.lineWidth = 9 * widthScale;
    ctx.stroke();
  }
  const grad = ctx.createLinearGradient(a.x, a.y, b.x, b.y);
  grad.addColorStop(0, theme.cableMid);
  grad.addColorStop(0.5, theme.cableLight);
  grad.addColorStop(1, theme.cableMid);
  if (taper) {
    strokePolylineTapered(ctx, pts, grad, 6.2 * widthScale, taper, cableTaperOpts);
  } else {
    traceSmooth(ctx, pts);
    ctx.strokeStyle = grad;
    ctx.lineWidth = 6.2 * widthScale;
    ctx.stroke();
  }
  /* trenzado: trazos cortos que corren a lo largo */
  ctx.save();
  ctx.setLineDash([2.6, 4.6]);
  ctx.lineDashOffset = reduced ? 0 : -timeMs * 0.018;
  traceSmooth(ctx, pts);
  ctx.strokeStyle = "rgba(34,22,10,0.55)";
  ctx.lineWidth = 3.4 * widthScale;
  ctx.stroke();
  ctx.lineDashOffset = reduced ? 2 : 2 - timeMs * 0.018;
  ctx.strokeStyle = "rgba(255,238,196,0.32)";
  ctx.lineWidth = 1.4 * widthScale;
  ctx.stroke();
  ctx.restore();
  /* brillo superior */
  ctx.save();
  ctx.translate(0, -1.2);
  if (taper) {
    strokePolylineTapered(ctx, pts, "rgba(255,240,205,0.28)", 1.4 * widthScale, taper, cableTaperOpts);
  } else {
    traceSmooth(ctx, pts);
    ctx.strokeStyle = "rgba(255,240,205,0.28)";
    ctx.lineWidth = 1.4 * widthScale;
    ctx.stroke();
  }
  ctx.restore();

  if (!done) {
    const tip = pts[pts.length - 1];
    drawGlowDot(ctx, tip, 5, "rgba(255,248,220,0.95)", "rgba(255,205,120,0.55)");
    ctx.fillStyle = theme.clampHi;
    ctx.beginPath(); ctx.arc(tip.x, tip.y, 3.4, 0, TAU); ctx.fill();
  } else {
    /* abrazaderas en los bordes de los pods/tarjetas (no bajo el arte) */
    drawClamp(ctx, { x: a.x + unitA.x * insetA, y: a.y + unitA.y * insetA }, unitA, theme);
    drawClamp(ctx, { x: b.x - unitB.x * insetB, y: b.y - unitB.y * insetB }, unitB, theme);
  }
  ctx.restore();
}

/* ------------------------------------------------------------------ */
/* Dibujo: energía (haz aditivo + pulso viajero + chispas)             */
/* ------------------------------------------------------------------ */

function drawEnergy(
  ctx: CanvasRenderingContext2D,
  a: Point,
  b: Point,
  seed: number,
  progress: number,
  timeMs: number,
  theme: EnramadaTheme,
  reduced: boolean,
  sparkBudget: number,
  widthScale = 1,
  pathOverride?: Point[] | null,
  morph?: EdgeMorph | null,
  taper?: GrowthTaperSpec | null,
): void {
  if (progress <= 0.003) return;
  const mm = activeMorph(morph);
  const all = pathOverride && pathOverride.length >= 2
    ? pathOverride
    : mm ? blendPointPaths(energyPath(a, b, mm.seedA, 26), energyPath(a, b, seed, 26), morphE(mm)) : energyPath(a, b, seed, 26);
  const { s, total } = arcLengths(all);
  const sCut = progress * total;
  const vis: Point[] = [];
  for (let i = 0; i < all.length; i++) {
    if (s[i] <= sCut) vis.push(all[i]);
    else {
      vis.push(pointAtArc(all, s, total, sCut).p);
      break;
    }
  }
  if (vis.length < 2) return;
  const done = progress >= 0.999;
  const t = reduced ? 0 : timeMs;

  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  const grad = ctx.createLinearGradient(a.x, a.y, b.x, b.y);
  grad.addColorStop(0, theme.energyTail);
  grad.addColorStop(0.5, theme.energyGlow);
  grad.addColorStop(1, theme.energyGlow);
  /* halo ancho */
  if (taper) {
    strokePolylineTapered(ctx, vis, grad, 20 * widthScale, taper, { alpha: 0.12, totalLength: total, roundCap: true });
    strokePolylineTapered(ctx, vis, grad, 10 * widthScale, taper, { alpha: 0.24, totalLength: total, roundCap: true });
    strokePolylineTapered(ctx, vis, grad, 3.6 * widthScale, taper, { alpha: 0.85, totalLength: total, roundCap: true });
    strokePolylineTapered(ctx, vis, theme.energyCore, 1.4 * widthScale, taper, { alpha: 0.95, totalLength: total, roundCap: true });
  } else {
    traceSmooth(ctx, vis);
    ctx.strokeStyle = grad;
    ctx.globalAlpha = 0.12;
    ctx.lineWidth = 20 * widthScale;
    ctx.stroke();
    ctx.globalAlpha = 0.24;
    ctx.lineWidth = 10 * widthScale;
    ctx.stroke();
    ctx.globalAlpha = 0.85;
    ctx.lineWidth = 3.6 * widthScale;
    ctx.stroke();
    ctx.globalAlpha = 0.95;
    ctx.strokeStyle = theme.energyCore;
    ctx.lineWidth = 1.4 * widthScale;
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  if (!done) {
    const tip = vis[vis.length - 1];
    drawGlowDot(ctx, tip, 8, theme.energyCore, theme.energyGlow, 1);
    drawGlowDot(ctx, tip, 3.5, "#ffffff", theme.spark, 1);
  } else {
    /* pulso viajero A→B (cometa de luz): en morph la fase mezcla vieja→nueva */
    const cycle = 1900;
    const phaseB = (enramadaHash(seed, "pulse") % 1000) / 1000;
    const phase = mm ? blendPhaseAB(mm, (enramadaHash(mm.seedA, "pulse") % 1000) / 1000, phaseB) : phaseB;
    const u = reduced ? 0.62 : fract(t / cycle + phase);
    const headDist = u * total;
    const comet: Point[] = [];
    const tail = 0.26;
    const steps = 14;
    for (let j = 0; j <= steps; j++) {
      const q = j / steps;
      const d = headDist - (1 - q) * tail * total;
      if (d < 0) continue;
      comet.push(pointAtArc(all, s, total, d).p);
    }
    for (let j = 0; j < comet.length; j++) {
      const q = j / Math.max(1, comet.length - 1);
      const rr = 2 + 9 * q * q;
      drawGlowDot(ctx, comet[j], rr, theme.energyCore, theme.energyGlow, 0.1 + 0.6 * q * q);
    }
    const head = pointAtArc(all, s, total, headDist).p;
    drawGlowDot(ctx, head, 6.5, "#ffffff", theme.energyGlow, 1);
    /* chispas en el destino (presupuesto fijo, deterministas por seed+tiempo):
     * en morph cada chispa mezcla ángulo (camino corto), velocidad y desfase */
    const count = Math.min(sparkBudget, 9);
    const rndB = mulberry32((seed ^ 0x51a4c0de) >>> 0);
    const rndA = mm ? mulberry32((mm.seedA ^ 0x51a4c0de) >>> 0) : null;
    for (let i = 0; i < count; i++) {
      const angB = rndB() * TAU;
      const spB = 0.7 + rndB() * 0.9;
      const offB = rndB() * 0.9;
      let ang = angB, sp = spB, off = offB;
      if (rndA) {
        const angA = rndA() * TAU;
        const spA = 0.7 + rndA() * 0.9;
        const offA = rndA() * 0.9;
        ang = blendAngleAB(mm, angA, angB);
        sp = blendAB(mm, spA, spB);
        off = blendPhaseAB(mm, offA, offB);
      }
      const life = fract(t * 0.00105 * sp + off);
      if (life < 0.06) continue;
      const dist = 12 + life * 46 * sp;
      const p = {
        x: b.x + Math.cos(ang) * dist,
        y: b.y + Math.sin(ang) * dist * 0.82 + 10 * life * life,
      };
      const al = Math.pow(1 - life, 1.6) * 0.9;
      drawGlowDot(ctx, p, 1.5 + 1.6 * (1 - life), theme.spark, theme.energyGlow, al);
    }
    /* núcleo latente en el destino */
    const beat = 0.5 + 0.5 * Math.sin(t * 0.004 + phase * 9);
    drawGlowDot(ctx, b, 4 + beat * 2, theme.energyCore, theme.energyGlow, 0.55 + 0.3 * beat);
  }
  ctx.restore();
}

/* ------------------------------------------------------------------ */
/* Dibujo: enredadera 2.0 (trenzada leñosa + savia neón + zarcillos,   */
/* hojas con venas, flores, espinas; hojas que brotan y se mecen)       */
/* ------------------------------------------------------------------ */

function drawLeaf(ctx: CanvasRenderingContext2D, len: number, wid: number, theme: EnramadaTheme, glow = 0, detail = 2): void {
  const lite = detail < 2;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.bezierCurveTo(len * 0.2, -wid, len * 0.66, -wid * 0.9, len, 0);
  ctx.bezierCurveTo(len * 0.68, wid * 0.82, len * 0.24, wid * 0.96, 0, 0);
  ctx.closePath();
  if (lite) {
    ctx.fillStyle = theme.leafMid;
  } else {
    const g = ctx.createLinearGradient(0, -wid, len, wid * 0.7);
    g.addColorStop(0, theme.leafLight);
    g.addColorStop(0.5, theme.leafMid);
    g.addColorStop(1, theme.leafDark);
    ctx.fillStyle = g;
  }
  ctx.fill();
  ctx.strokeStyle = theme.leafStroke;
  ctx.lineWidth = 1.15;
  ctx.stroke();
  if (lite) return;
  /* nervio central */
  ctx.beginPath();
  ctx.moveTo(len * 0.04, 0);
  ctx.quadraticCurveTo(len * 0.5, -wid * 0.12, len * 0.94, 0);
  ctx.strokeStyle = theme.leafVein;
  ctx.globalAlpha = 0.62;
  ctx.lineWidth = Math.max(1, len * 0.055);
  ctx.lineCap = "round";
  ctx.stroke();
  /* nervaduras laterales */
  ctx.globalAlpha = 0.34;
  ctx.lineWidth = Math.max(0.8, len * 0.03);
  for (let k = 1; k <= 3; k++) {
    const x = len * (0.18 + k * 0.18);
    const span = wid * 0.62 * (1 - k * 0.14);
    ctx.beginPath();
    ctx.moveTo(x, -wid * 0.02);
    ctx.quadraticCurveTo(x + len * 0.08, -span * 0.7, x + len * 0.14, -span);
    ctx.moveTo(x, wid * 0.02);
    ctx.quadraticCurveTo(x + len * 0.08, span * 0.62, x + len * 0.13, span * 0.9);
    ctx.stroke();
  }
  /* brillo de haz */
  ctx.globalAlpha = 0.32;
  ctx.strokeStyle = theme.leafLight;
  ctx.lineWidth = Math.max(0.8, len * 0.05);
  ctx.beginPath();
  ctx.moveTo(len * 0.12, -wid * 0.3);
  ctx.quadraticCurveTo(len * 0.42, -wid * 0.62, len * 0.72, -wid * 0.32);
  ctx.stroke();
  ctx.globalAlpha = 1;
  if (!lite && glow > 0) drawGlowDot(ctx, { x: len * 0.5, y: 0 }, len * 0.08, theme.leafLight, theme.flower, glow);
}

function drawVineFlower(
  ctx: CanvasRenderingContext2D,
  r: number,
  open: number,
  timeMs: number,
  phase: number,
  theme: EnramadaTheme,
  reduced: boolean,
  windScale = 1,
  glow = 0,
): void {
  if (open <= 0.02 || r <= 0.2) return;
  const petals = 5;
  ctx.save();
  for (let i = 0; i < petals; i++) {
    const a = (i / petals) * TAU + 0.3 + phase;
    const swing = reduced ? 0 : 0.08 * windScale * Math.sin(timeMs * 0.002 + i * 1.7 + phase);
    ctx.save();
    ctx.rotate(a + swing);
    const pl = r * (0.5 + 0.5 * open);
    const g = ctx.createLinearGradient(0, 0, pl, 0);
    g.addColorStop(0, theme.flower);
    g.addColorStop(1, theme.vineStemHi);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(pl * 0.58, 0, pl * 0.56, pl * 0.3 * (0.5 + 0.5 * open), 0, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = theme.leafStroke;
    ctx.lineWidth = 0.8;
    ctx.stroke();
    ctx.restore();
  }
  drawGlowDot(ctx, { x: 0, y: 0 }, r * 0.36, theme.leafVein, theme.flower, 0.9);
  if (glow > 0) drawGlowDot(ctx, { x: 0, y: 0 }, r * (0.8 + glow * 0.9), theme.flower, theme.vineStemHi, 0.6 * glow);
  ctx.restore();
}

/** Flor plana (LOD ligero): pétalos en una sola ruta, sin gradientes ni brillos. */
function drawVineFlowerLite(
  ctx: CanvasRenderingContext2D,
  r: number,
  open: number,
  timeMs: number,
  phase: number,
  theme: EnramadaTheme,
  reduced: boolean,
  windScale = 1,
): void {
  if (open <= 0.02 || r <= 0.2) return;
  const petals = 5;
  const pl = r * (0.5 + 0.5 * open);
  ctx.save();
  ctx.fillStyle = theme.flower;
  ctx.beginPath();
  for (let i = 0; i < petals; i++) {
    const a = (i / petals) * TAU + 0.3 + phase;
    const swing = reduced ? 0 : 0.08 * windScale * Math.sin(timeMs * 0.002 + i * 1.7 + phase);
    const ang = a + swing;
    ctx.ellipse(Math.cos(ang) * pl * 0.58, Math.sin(ang) * pl * 0.58, pl * 0.56, pl * 0.3 * (0.5 + 0.5 * open), ang, 0, TAU);
  }
  ctx.fill();
  ctx.fillStyle = theme.leafVein;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.24, 0, TAU);
  ctx.fill();
  ctx.restore();
}

function drawTendril(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  ang: number,
  len: number,
  side: number,
  timeMs: number,
  reduced: boolean,
  windScale: number,
  theme: EnramadaTheme,
): void {
  if (len <= 1) return;
  const sway = reduced ? 0 : 0.16 * windScale * Math.sin(timeMs * 0.0024 + x * 0.01 + len);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang + sway);
  ctx.scale(side, 1);
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.bezierCurveTo(len * 0.5, -len * 0.45, len * 0.95, len * 0.12, len * 0.62, len * 0.36);
  ctx.bezierCurveTo(len * 0.36, len * 0.52, len * 0.1, len * 0.3, len * 0.24, len * 0.08);
  ctx.bezierCurveTo(len * 0.32, -len * 0.06, len * 0.44, len * 0.02, len * 0.37, len * 0.15);
  ctx.strokeStyle = theme.trunk.deep;
  ctx.globalAlpha = 0.6;
  ctx.lineWidth = 2.6;
  ctx.stroke();
  ctx.strokeStyle = theme.vineStemHi;
  ctx.globalAlpha = 0.95;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  drawGlowDot(ctx, { x: len * 0.37, y: len * 0.15 }, 1.9, theme.leafLight, theme.flower, 0.75);
  ctx.restore();
}

function drawThorn(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  ang: number,
  side: number,
  size: number,
  theme: EnramadaTheme,
): void {
  if (size <= 1) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang + side * Math.PI * 0.5);
  ctx.beginPath();
  ctx.moveTo(0, -size * 0.3);
  ctx.quadraticCurveTo(size * 0.55, -size * 0.1, size, 0);
  ctx.quadraticCurveTo(size * 0.5, size * 0.16, 0, size * 0.3);
  ctx.closePath();
  ctx.fillStyle = theme.trunk.crack;
  ctx.fill();
  ctx.strokeStyle = theme.trunk.light;
  ctx.globalAlpha = 0.45;
  ctx.lineWidth = 0.9;
  ctx.stroke();
  ctx.restore();
}

function braidedPoints(
  all: Point[],
  sArr: number[],
  total: number,
  sCut: number,
  phase: number,
  seedPh: number,
  amp: number,
): Point[] {
  const n = Math.max(6, Math.min(30, Math.ceil(sCut / 12)));
  const out: Point[] = [];
  for (let i = 0; i <= n; i++) {
    const d = (sCut * i) / n;
    const at = pointAtArc(all, sArr, total, d);
    const env = Math.sin(Math.PI * clamp(d / Math.max(1, total), 0, 1));
    const off = Math.sin(d * 0.15 + phase + seedPh) * amp * (0.35 + 0.65 * env);
    out.push({ x: at.p.x - at.tan.y * off, y: at.p.y + at.tan.x * off });
  }
  return out;
}

/** Parámetros de una hoja de enredadera para una semilla (lado ±1, ángulo base, vuelo, etc.). */
function vineLeafParams(seed: number, idx: number, tanAng: number, timeMs: number, reduced: boolean, windScale: number): {
  side: number;
  baseAng: number;
  swing: number;
  swing2: number;
  ang: number;
  ang2: number;
} {
  const side0 = mulberry32((seed ^ 0x77aa11) >>> 0)() < 0.5 ? 1 : -1;
  const side = idx % 2 === 0 ? side0 : -side0;
  const baseAng = tanAng + side * (1.02 + 0.12 * Math.sin(idx * 2.1 + seed));
  const swing = reduced
    ? windAt0(idx * 1.3 + seed * 0.01, seed)
    : windAt(timeMs, idx * 1.3 + seed * 0.01, seed) * windScale;
  const wave = 0.05 * Math.sin(timeMs * 0.002 + idx);
  const ang = baseAng + side * (0.24 * swing + wave);
  const swing2 = reduced ? 0 : windAt(timeMs, idx * 2.1 + seed * 0.02, seed) * windScale;
  const ang2 = baseAng + side * 0.5 + side * 0.18 * swing2;
  return { side, baseAng, swing, swing2, ang, ang2 };
}

function drawVineLeaves(
  ctx: CanvasRenderingContext2D,
  pts: Point[],
  sArr: number[],
  total: number,
  seed: number,
  progress: number,
  timeMs: number,
  theme: EnramadaTheme,
  reduced: boolean,
  windScale = 1,
  celebration = -1,
  leafScale = 1,
  leafMorph?: EdgeMorph | null,
  lite = false,
): void {
  if (progress <= 0.003) return;
  const sCut = progress * total;
  const lm = activeMorph(leafMorph);
  const spacing = 33;
  const first = 18;
  const ls = clamp(Number.isFinite(leafScale) ? leafScale : 1, 0.1, 2);
  let idx = 0;
  for (let d = first; d < sCut + spacing; d += spacing, idx++) {
    if (d >= sCut - 2) break;
    const { p, tan } = pointAtArc(pts, sArr, total, d);
    const localGrow = clamp((sCut - d) / Math.max(20, total * 0.09), 0, 1);
    const back = localGrow < 1 ? 1 - Math.pow(1 - localGrow, 3) : 1;
    const along = d / total;
    const len = (24 + (idx % 3) * 3.2) * (1 - along * 0.3) * back * ls;
    const wid = len * 0.42;
    const tanAng = Math.atan2(tan.y, tan.x);
    /* sin morph: fórmula clásica exacta; con morph: lado ±1 numérico y ángulos
     * (base, hoja y hoja secundaria) mezclados por el camino más corto, así la
     * hoja gira hacia el otro lado en vez de saltar */
    let ang: number;
    let ang2: number;
    if (lm) {
      const la = vineLeafParams(lm.seedA, idx, tanAng, timeMs, reduced, windScale);
      const lb = vineLeafParams(seed, idx, tanAng, timeMs, reduced, windScale);
      ang = blendAngleAB(lm, la.ang, lb.ang);
      ang2 = blendAngleAB(lm, la.ang2, lb.ang2);
    } else {
      const lb = vineLeafParams(seed, idx, tanAng, timeMs, reduced, windScale);
      ang = lb.ang;
      ang2 = lb.ang2;
    }
    const pulse = reduced ? 0 : 0.16 + 0.14 * Math.sin(timeMs * 0.0022 + idx * 1.1);
    const celGlow = celebration >= 0 ? 0.35 * (1 - celebration) * (1 - celebration) : 0;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(ang);
    drawLeaf(ctx, len, wid, theme, !lite && localGrow >= 1 ? Math.max(pulse, celGlow) : 0, lite ? 1 : 2);
    ctx.restore();
    /* hojas secundarias en algunos nudos para dar densidad */
    if (idx % 3 === 1 && back > 0.6) {
      const len2 = len * 0.6;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(ang2);
      drawLeaf(ctx, len2, len2 * 0.42, theme, 0, lite ? 1 : 2);
      ctx.restore();
    }
  }
}

function drawVine(
  ctx: CanvasRenderingContext2D,
  a: Point,
  b: Point,
  seed: number,
  progress: number,
  timeMs: number,
  theme: EnramadaTheme,
  reduced: boolean,
  widthScale = 1,
  windScale = 1,
  celebration = -1,
  pathOverride?: Point[] | null,
  leafScale = 1,
  leafMorph?: EdgeMorph | null,
  taper?: GrowthTaperSpec | null,
  lite = false,
): void {
  if (progress <= 0.003) return;
  const all = pathOverride && pathOverride.length >= 2 ? pathOverride : vinePath(a, b, seed, 26);
  const { s, total } = arcLengths(all);
  const sCut = progress * total;
  const vis = cutPolyline(all, progress);
  if (vis.length < 2 || sCut < 1) return;
  const w = widthScale;
  const lm = activeMorph(leafMorph);
  const t = reduced ? 0 : timeMs;
  const done = progress >= 0.999;
  const cel = celebration >= 0 ? 1 - celebration : 0;
  const gt = taper ?? null;
  const vineTaperOpts = { totalLength: total, roundCap: true };
  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  /* sombra de contacto */
  ctx.save();
  ctx.translate(2.4, 5);
  if (gt && !lite) {
    strokePolylineTapered(ctx, vis, "rgba(0,0,0,0.3)", 11 * w, gt, vineTaperOpts);
  } else {
    traceSmooth(ctx, vis);
    ctx.strokeStyle = "rgba(0,0,0,0.3)";
    ctx.lineWidth = 11 * w;
    ctx.stroke();
  }
  ctx.restore();

  /* núcleo leñoso oscuro */
  if (gt && !lite) {
    strokePolylineTapered(ctx, vis, theme.trunk.deep, 9.4 * w, gt, { alpha: 0.92, ...vineTaperOpts });
  } else {
    traceSmooth(ctx, vis);
    ctx.strokeStyle = theme.trunk.deep;
    ctx.lineWidth = 9.4 * w;
    ctx.globalAlpha = 0.92;
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  /* tres hebras trenzadas como el tronco (fase de trenzado mezclada A→B en morph) */
  const braidPhB = ((seed % 97) / 97) * TAU;
  const braidPh = lm ? blendAngleAB(lm, ((lm.seedA % 97) / 97) * TAU, braidPhB) : braidPhB;
  for (let k = 0; k < 3; k++) {
    const strand = braidedPoints(all, s, total, sCut, (k / 3) * TAU, braidPh, 3.3 * w);
    if (strand.length < 2) continue;
    if (lite) {
      traceSmooth(ctx, strand);
      ctx.strokeStyle = theme.trunk.mid;
      ctx.lineWidth = 4.9 * w;
      ctx.stroke();
      continue;
    }
    if (gt) {
      strokePolylineTapered(ctx, strand, theme.trunk.mid, 4.9 * w, gt, vineTaperOpts);
      strokePolylineTapered(ctx, strand, k === 1 ? theme.trunk.light : theme.trunk.base, 3.0 * w, gt, vineTaperOpts);
      strokePolylineTapered(ctx, strand, theme.trunk.highlight, 1.05 * w, gt, { alpha: 0.4, ...vineTaperOpts });
    } else {
      traceSmooth(ctx, strand);
      ctx.strokeStyle = theme.trunk.mid;
      ctx.lineWidth = 4.9 * w;
      ctx.stroke();
      traceSmooth(ctx, strand);
      ctx.strokeStyle = k === 1 ? theme.trunk.light : theme.trunk.base;
      ctx.lineWidth = 3.0 * w;
      ctx.stroke();
      traceSmooth(ctx, strand);
      ctx.strokeStyle = theme.trunk.highlight;
      ctx.globalAlpha = 0.4;
      ctx.lineWidth = 1.05 * w;
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
  }

  /* savia neón corriendo por la ranura central */
  if (gt && !lite) {
    strokePolylineTapered(ctx, vis, theme.vineStemHi, 7 * w, gt, { alpha: 0.16, ...vineTaperOpts });
  } else {
    traceSmooth(ctx, vis);
    ctx.strokeStyle = theme.vineStemHi;
    ctx.globalAlpha = 0.16;
    ctx.lineWidth = 7 * w;
    ctx.stroke();
  }
  traceSmooth(ctx, vis);
  ctx.strokeStyle = theme.vineStemHi;
  ctx.globalAlpha = 0.85;
  ctx.setLineDash([7 * w, 12 * w]);
  ctx.lineDashOffset = reduced ? 0 : -t * 0.03;
  traceSmooth(ctx, vis);
  ctx.lineWidth = 2.1 * w;
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.globalAlpha = 1;

  if (!lite) {
    /* nudos leñosos */
    for (let k = 0; k < 2; k++) {
      const d = total * (0.3 + k * 0.34);
      if (d > sCut - 8) continue;
      const at = pointAtArc(all, s, total, d);
      const kr = (5.6 - k * 0.8) * w;
      const ang = Math.atan2(at.tan.y, at.tan.x);
      ctx.save();
      ctx.translate(at.p.x, at.p.y);
      ctx.rotate(ang);
      ctx.beginPath();
      ctx.ellipse(0, 0, kr * 1.35, kr, 0, 0, TAU);
      ctx.fillStyle = theme.trunk.crack;
      ctx.globalAlpha = 0.75;
      ctx.fill();
      ctx.globalAlpha = 0.7;
      ctx.strokeStyle = theme.trunk.light;
      ctx.lineWidth = 1.1 * w;
      ctx.stroke();
      ctx.restore();
    }

    /* espinas suaves */
    for (let k = 0; k < 3; k++) {
      const d = total * (0.22 + k * 0.3);
      if (d > sCut - 4) continue;
      const at = pointAtArc(all, s, total, d);
      const side = k % 2 === 0 ? 1 : -1;
      const off = 4.2 * w * side;
      drawThorn(
        ctx,
        at.p.x - at.tan.y * off,
        at.p.y + at.tan.x * off,
        Math.atan2(at.tan.y, at.tan.x),
        side,
        8.5 * w,
        theme,
      );
    }

    /* zarcillos en espiral */
    for (let k = 0; k < 3; k++) {
      const d = total * (0.18 + k * 0.33);
      if (d > sCut - 6) continue;
      const at = pointAtArc(all, s, total, d);
      const side = k % 2 === 0 ? -1 : 1;
      const ang = Math.atan2(at.tan.y, at.tan.x) + side * 1.05;
      drawTendril(ctx, at.p.x, at.p.y, ang, 22 * w, side, timeMs, reduced, windScale, theme);
    }
  }


  /* hojas con nervios que brotan y se mecen */
  drawVineLeaves(ctx, all, s, total, seed, progress, timeMs, theme, reduced, windScale, celebration, leafScale, leafMorph ?? null, lite);

  /* flores que abren con el crecimiento y brillan al celebrar (vaivén y fase
   * de pétalos mezclados A→B en morph: nada salta al cambiar la semilla) */
  for (let k = 0; k < 2; k++) {
    const d = total * (0.42 + k * 0.3);
    if (sCut <= d + 4) continue;
    const at = pointAtArc(all, s, total, d);
    const side = k === 0 ? 1 : -1;
    const open = clamp((sCut - d) / (34 * w), 0, 1);
    const r = (11.5 - k * 1.2) * w;
    const bob = reduced
      ? 0
      : Math.sin(timeMs * 0.002 + k * 2 + blendAB(lm, lm ? lm.seedA * 0.01 : 0, seed * 0.01)) * 0.1 * windScale;
    const off = (r + 5 * w) * side;
    ctx.save();
    ctx.translate(at.p.x - at.tan.y * off, at.p.y + at.tan.x * off);
    ctx.rotate(Math.atan2(at.tan.y, at.tan.x) + side * 0.35 + bob);
    const fph = blendAB(lm, lm ? k * 1.3 + (lm.seedA % 10) * 0.1 : 0, k * 1.3 + (seed % 10) * 0.1);
    if (lite) {
      drawVineFlowerLite(ctx, r, open, timeMs, fph, theme, reduced, windScale);
    } else {
      drawVineFlower(ctx, r, open, timeMs, fph, theme, reduced, windScale, cel > 0 ? cel : 0);
    }
    ctx.restore();
  }

  /* savia viajera (pulso de luz a lo largo del tallo) */
  if (done && !reduced && !lite) {
    const cyc = 2400;
    const phB = ((seed % 1000) / 1000 + 0.37) % 1;
    const ph = lm ? blendPhaseAB(lm, ((lm.seedA % 1000) / 1000 + 0.37) % 1, phB) : phB;
    const u = fract(t / cyc + ph);
    const hd = u * total;
    for (let j = 0; j < 5; j++) {
      const q = j / 4;
      const dd = hd - (1 - q) * 0.16 * total;
      if (dd < 0) continue;
      const pt = pointAtArc(all, s, total, dd).p;
      drawGlowDot(ctx, pt, 1.4 + 2.6 * q, theme.energyCore, theme.vineStemHi, 0.22 + 0.55 * q * q);
    }
  }

  /* punta viva */
  if (!done) {
    const tip = vis[vis.length - 1];
    drawGlowDot(ctx, tip, 6.2 * w, "rgba(255,250,224,0.95)", theme.vineStemHi, 0.9);
    const { tan } = pointAtArc(all, s, total, sCut);
    const ang = Math.atan2(tan.y, tan.x);
    ctx.save();
    ctx.translate(tip.x, tip.y);
    ctx.rotate(ang + 0.6);
    drawLeaf(ctx, 14 * w, 5.8 * w, theme, 0, lite ? 1 : 2);
    ctx.rotate(-1.2);
    drawLeaf(ctx, 12 * w, 5.0 * w, theme, 0, lite ? 1 : 2);
    ctx.restore();
  } else if (cel > 0 && !lite) {
    const end = pointAtArc(all, s, total, total).p;
    drawGlowDot(ctx, end, (8 + 6 * cel) * w, theme.leafVein, theme.flower, 0.55 * cel);
  }

  ctx.restore();
}

/* ------------------------------------------------------------------ */
/* Nexos orgánicos nuevos: tentáculo, coral, nervio y vértebras        */
/* ------------------------------------------------------------------ */

/** Polígono afilado a lo largo de una polilínea (cuerpo orgánico). */
function taperPoints(
  pts: Point[],
  sArr: number[],
  total: number,
  sCut: number,
  halfWidth: (u: number) => number,
): { left: Point[]; right: Point[] } {
  const n = Math.max(2, Math.min(40, Math.ceil(sCut / 9)));
  const left: Point[] = [];
  const right: Point[] = [];
  for (let i = 0; i <= n; i++) {
    const d = (sCut * i) / n;
    const at = pointAtArc(pts, sArr, total, d);
    const hw = Math.max(0.25, halfWidth(clamp(d / Math.max(1, total), 0, 1)));
    const nx = -at.tan.y;
    const ny = at.tan.x;
    left.push({ x: at.p.x + nx * hw, y: at.p.y + ny * hw });
    right.push({ x: at.p.x - nx * hw, y: at.p.y - ny * hw });
  }
  return { left, right };
}

function fillTaperShape(ctx: CanvasRenderingContext2D, left: Point[], right: Point[]): void {
  ctx.beginPath();
  ctx.moveTo(left[0].x, left[0].y);
  for (let i = 1; i < left.length; i++) ctx.lineTo(left[i].x, left[i].y);
  for (let i = right.length - 1; i >= 0; i--) ctx.lineTo(right[i].x, right[i].y);
  ctx.closePath();
}

/** Tentáculo alien: ondulación viva, punta que se curva hacia atrás. */
function tentaclePath(a: Point, b: Point, seed: number, timeMs: number, reduced: boolean, samples = 28): Point[] {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len;
  const uy = dy / len;
  const nx = -uy;
  const ny = ux;
  const rnd = mulberry32((seed ^ 0x7e47ac1e) >>> 0);
  const sign = rnd() < 0.5 ? -1 : 1;
  const ph = rnd() * TAU;
  const t = reduced ? 0 : timeMs;
  const amp = Math.min(30, len * 0.115);
  const out: Point[] = [];
  for (let i = 0; i <= samples; i++) {
    const u = i / samples;
    const env = Math.sin(u * Math.PI);
    const wave =
      Math.sin(u * Math.PI * 1.8 + ph + t * 0.0014) * 0.62
      + Math.sin(u * Math.PI * 3.5 - t * 0.0011 + ph * 1.7) * 0.24;
    let off = sign * amp * env * (0.5 + 0.5 * wave);
    /* la punta se enrosca hacia un lado */
    const curl = Math.pow(Math.max(0, (u - 0.68) / 0.32), 1.7);
    off += sign * curl * Math.min(42, len * 0.24);
    out.push({ x: a.x + ux * len * u + nx * off, y: a.y + uy * len * u + ny * off });
  }
  return out;
}

function coralPath(a: Point, b: Point, seed: number, samples = 22): Point[] {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len;
  const uy = dy / len;
  const nx = -uy;
  const ny = ux;
  const rnd = mulberry32((seed ^ 0xc0a1f15) >>> 0);
  const sign = rnd() < 0.5 ? -1 : 1;
  const ph = rnd() * TAU;
  const amp = Math.min(24, len * 0.095);
  const out: Point[] = [];
  for (let i = 0; i <= samples; i++) {
    const u = i / samples;
    const env = Math.sin(u * Math.PI);
    const off = sign * amp * env * (0.82 + 0.22 * Math.sin(u * Math.PI * 1.5 + ph));
    out.push({ x: a.x + ux * len * u + nx * off, y: a.y + uy * len * u + ny * off });
  }
  return out;
}

function nervePath(a: Point, b: Point, seed: number, samples = 26): Point[] {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len;
  const uy = dy / len;
  const nx = -uy;
  const ny = ux;
  const rnd = mulberry32((seed ^ 0x4e2a7e5) >>> 0);
  const sign = rnd() < 0.5 ? -1 : 1;
  const ph = rnd() * TAU;
  const bend = len * (0.06 + rnd() * 0.04) * sign;
  const out: Point[] = [];
  for (let i = 0; i <= samples; i++) {
    const u = i / samples;
    const env = Math.sin(u * Math.PI);
    const off = bend * env + Math.sin(u * Math.PI * 2.4 + ph) * len * 0.03 * env + Math.sin(u * Math.PI * 5 + ph * 1.7) * len * 0.011 * env;
    out.push({ x: a.x + ux * len * u + nx * off, y: a.y + uy * len * u + ny * off });
  }
  return out;
}

function spinePath(a: Point, b: Point, seed: number, samples = 24): Point[] {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len;
  const uy = dy / len;
  const nx = -uy;
  const ny = ux;
  const rnd = mulberry32((seed ^ 0x591e) >>> 0);
  const sign = rnd() < 0.5 ? -1 : 1;
  const ph = rnd() * TAU;
  const amp = Math.min(15, len * 0.055) * sign;
  const sag = clamp(len * 0.075, 10, 60);
  const out: Point[] = [];
  for (let i = 0; i <= samples; i++) {
    const u = i / samples;
    const env = Math.sin(u * Math.PI);
    const off = amp * env * Math.sin(u * Math.PI * 1.25 + ph * 0.4);
    out.push({
      x: a.x + ux * len * u + nx * off,
      y: a.y + uy * len * u + ny * off + sag * 4 * u * (1 - u),
    });
  }
  return out;
}

function drawTentacle(
  ctx: CanvasRenderingContext2D,
  a: Point,
  b: Point,
  seed: number,
  progress: number,
  timeMs: number,
  theme: EnramadaTheme,
  reduced: boolean,
  widthScale = 1,
  windScale = 1,
  celebration = -1,
  pathOverride?: Point[] | null,
  morph?: EdgeMorph | null,
  taper?: GrowthTaperSpec | null,
): void {
  if (progress <= 0.003) return;
  const mm = activeMorph(morph);
  const all = pathOverride && pathOverride.length >= 2
    ? pathOverride
    : mm
      ? blendPointPaths(tentaclePath(a, b, mm.seedA, reduced ? 0 : timeMs, reduced, 28), tentaclePath(a, b, seed, reduced ? 0 : timeMs, reduced, 28), morphE(mm))
      : tentaclePath(a, b, seed, reduced ? 0 : timeMs, reduced, 28);
  const { s, total } = arcLengths(all);
  const sCut = progress * total;
  if (sCut < 1.5) return;
  const vis = cutPolyline(all, progress);
  if (vis.length < 2) return;
  const w = widthScale;
  const t = reduced ? 0 : timeMs;
  const done = progress >= 0.999;
  const cel = celebration >= 0 ? 1 - celebration : 0;
  const phB = ((seed % 628) / 100) % TAU;
  const ph = mm ? blendAngleAB(mm, ((mm.seedA % 628) / 100) % TAU, phB) : phB;
  const sway = reduced ? 0 : Math.sin(t * 0.0017 + ph) * 0.06 * windScale;
  const widthAt = (u: number): number => {
    const base = (13.2 * (1 - 0.7 * u) + 1.8) * w;
    if (!taper) return base;
    return Math.max(0.6, base * growthWidthMul(clamp(u, 0, 1), taper.level, taper.floor ?? 0.3));
  };

  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  /* sombra de contacto */
  ctx.save();
  ctx.translate(2.6, 5.2);
  traceSmooth(ctx, vis);
  ctx.strokeStyle = "rgba(0,0,0,0.3)";
  ctx.lineWidth = 15 * w;
  ctx.stroke();
  ctx.restore();

  /* cuerpo taper con degradado y ondulación del viento */
  const { left, right } = taperPoints(all, s, total, sCut, widthAt);
  if (sway !== 0) {
    for (let i = 0; i < left.length; i++) {
      const u = i / Math.max(1, left.length - 1);
      const dx = Math.sin(t * 0.0017 + ph + u * 2.1) * sway * 10 * w * u;
      left[i].x += dx;
      right[i].x += dx;
    }
  }
  fillTaperShape(ctx, left, right);
  const bodyGrad = ctx.createLinearGradient(a.x, a.y, b.x, b.y);
  bodyGrad.addColorStop(0, theme.cableDark);
  bodyGrad.addColorStop(0.3, theme.energyTail);
  bodyGrad.addColorStop(0.62, theme.energyTail);
  bodyGrad.addColorStop(0.86, theme.energyGlow);
  bodyGrad.addColorStop(1, theme.energyGlow);
  ctx.fillStyle = bodyGrad;
  ctx.fill();
  ctx.strokeStyle = theme.cableDark;
  ctx.lineWidth = 1.5 * w;
  ctx.stroke();

  /* cresta dorsal iluminada (doble línea bioluminiscente) */
  const ridge: Point[] = [];
  const ridge2: Point[] = [];
  const rn = Math.max(4, Math.min(26, Math.ceil(sCut / 10)));
  for (let i = 0; i <= rn; i++) {
    const d = (sCut * i) / rn;
    const at = pointAtArc(all, s, total, d);
    const hw = widthAt(clamp(d / Math.max(1, total), 0, 1));
    ridge.push({ x: at.p.x - at.tan.y * hw * 0.46, y: at.p.y + at.tan.x * hw * 0.46 });
    ridge2.push({ x: at.p.x + at.tan.y * hw * 0.3, y: at.p.y - at.tan.x * hw * 0.3 });
  }
  traceSmooth(ctx, ridge);
  ctx.strokeStyle = theme.cableLight;
  ctx.globalAlpha = 0.78;
  ctx.lineWidth = 2.1 * w;
  ctx.stroke();
  traceSmooth(ctx, ridge2);
  ctx.strokeStyle = theme.energyGlow;
  ctx.globalAlpha = 0.45;
  ctx.lineWidth = 1.3 * w;
  ctx.stroke();
  ctx.globalAlpha = 1;

  /* anillos musculares */
  const ringStep = Math.max(18 * w, 16);
  const rings = Math.min(18, Math.floor(sCut / ringStep));
  for (let i = 0; i < rings; i++) {
    const d = (i + 0.85) * ringStep;
    const at = pointAtArc(all, s, total, d);
    const hw = widthAt(clamp(d / Math.max(1, total), 0, 1)) * 0.86;
    ctx.beginPath();
    ctx.moveTo(at.p.x - at.tan.y * hw, at.p.y + at.tan.x * hw);
    ctx.lineTo(at.p.x + at.tan.y * hw, at.p.y - at.tan.x * hw);
    ctx.strokeStyle = "rgba(0,0,0,0.3)";
    ctx.lineWidth = 1.5 * w;
    ctx.stroke();
    ctx.strokeStyle = theme.energyGlow;
    ctx.globalAlpha = 0.22;
    ctx.lineWidth = 0.9 * w;
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  /* ventosas bioluminiscentes alternando lados */
  const suckerStep = Math.max(20 * w, 18);
  const suckers = Math.min(18, Math.ceil(sCut / suckerStep));
  for (let i = 0; i < suckers; i++) {
    const d = 14 * w + i * suckerStep;
    if (d > sCut - 6) break;
    const at = pointAtArc(all, s, total, d);
    const u = clamp(d / Math.max(1, total), 0, 1);
    const side = i % 2 === 0 ? 1 : -1;
    const hl = widthAt(u) * 0.56 * side;
    const px = at.p.x - at.tan.y * hl;
    const py = at.p.y + at.tan.x * hl;
    const grow = clamp((sCut - d) / (24 * w), 0, 1);
    const r = (4.8 * (1 - 0.5 * u) + 1.6) * w * (0.4 + 0.6 * grow);
    const beat = reduced ? 0.78 : 0.6 + 0.4 * Math.sin(t * 0.0034 + i * 1.15 + ph);
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(Math.atan2(at.tan.y, at.tan.x));
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.55, r, 0, 0, TAU);
    ctx.fillStyle = theme.cableDark;
    ctx.globalAlpha = 0.72;
    ctx.fill();
    ctx.globalAlpha = Math.min(1, 0.95 * beat);
    ctx.strokeStyle = theme.spark;
    ctx.lineWidth = 1.5 * w;
    ctx.stroke();
    ctx.restore();
    drawGlowDot(ctx, { x: px, y: py }, r * 0.95, theme.energyCore, theme.energyGlow, Math.min(1, (0.5 + 0.5 * beat) * (0.55 + 0.45 * grow)));
    drawGlowDot(ctx, { x: px, y: py }, r * 0.32, "#ffffff", theme.spark, 0.9 * grow * beat);
  }

  /* pulso bioluminiscente viajero (fase mezclada A→B en morph) */
  if (!reduced) {
    const cyc = 2200;
    const svB = (seed % 1000) / 1000;
    const sv = mm ? blendPhaseAB(mm, (mm.seedA % 1000) / 1000, svB) : svB;
    const u = fract(t / cyc + sv);
    const hd = u * sCut;
    for (let j = 0; j < 6; j++) {
      const q = j / 5;
      const dd = hd - (1 - q) * 0.2 * sCut;
      if (dd < 0) continue;
      drawGlowDot(ctx, pointAtArc(all, s, total, dd).p, 1.6 + 3.0 * q, theme.energyCore, theme.energyGlow, 0.18 + 0.55 * q * q);
    }
  }

  /* punta / bulbo terminal */
  const tip = pointAtArc(all, s, total, sCut).p;
  if (!done) {
    drawGlowDot(ctx, tip, 7 * w, theme.energyCore, theme.energyGlow, 0.95);
  } else {
    const beat = reduced ? 0.65 : 0.5 + 0.5 * Math.sin(t * 0.0038 + ph);
    drawGlowDot(ctx, tip, (4.4 + 2.2 * beat) * w, theme.energyCore, theme.energyGlow, 0.55 + 0.35 * beat);
    drawGlowDot(ctx, tip, 1.6 * w, "#ffffff", theme.spark, 0.9);
    if (cel > 0) drawGlowDot(ctx, tip, (9 + 8 * cel) * w, theme.spark, theme.energyGlow, 0.6 * cel);
  }
  ctx.restore();
}

function drawCoralPolyp(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  timeMs: number,
  phase: number,
  theme: EnramadaTheme,
  reduced: boolean,
  windScale = 1,
  glow = 0,
): void {
  if (r <= 0.25) return;
  const wob = reduced ? 0 : Math.sin(timeMs * 0.0022 + phase) * 0.22 * windScale;
  const beat = reduced ? 0.75 : 0.6 + 0.35 * Math.sin(timeMs * 0.003 + phase * 1.7);
  ctx.save();
  ctx.translate(x, y);
  ctx.beginPath();
  for (let k = 0; k < 6; k++) {
    const ang = (k / 6) * TAU + wob + phase * 0.3;
    const len = r * (1.55 + 0.25 * Math.sin(timeMs * 0.002 + k * 1.4 + phase));
    ctx.moveTo(Math.cos(ang) * r * 0.35, Math.sin(ang) * r * 0.35);
    ctx.lineTo(Math.cos(ang + wob * 0.4) * len, Math.sin(ang + wob * 0.4) * len);
  }
  ctx.strokeStyle = theme.vineStemHi;
  ctx.globalAlpha = 0.9;
  ctx.lineWidth = Math.max(0.9, r * 0.34);
  ctx.lineCap = "round";
  ctx.stroke();
  ctx.globalAlpha = 1;
  drawGlowDot(ctx, { x: 0, y: 0 }, r * 0.9 * beat, theme.leafVein, theme.flower, 0.85);
  if (glow > 0) drawGlowDot(ctx, { x: 0, y: 0 }, r * (1.4 + glow * 1.6), theme.flower, theme.spark, 0.65 * glow);
  ctx.restore();
}

function drawCoral(
  ctx: CanvasRenderingContext2D,
  a: Point,
  b: Point,
  seed: number,
  progress: number,
  timeMs: number,
  theme: EnramadaTheme,
  reduced: boolean,
  widthScale = 1,
  windScale = 1,
  celebration = -1,
  pathOverride?: Point[] | null,
  morph?: EdgeMorph | null,
  taper?: GrowthTaperSpec | null,
): void {
  if (progress <= 0.003) return;
  const mm = activeMorph(morph);
  const all = pathOverride && pathOverride.length >= 2
    ? pathOverride
    : mm ? blendPointPaths(coralPath(a, b, mm.seedA, 24), coralPath(a, b, seed, 24), morphE(mm)) : coralPath(a, b, seed, 24);
  const { s, total } = arcLengths(all);
  const sCut = progress * total;
  if (sCut < 1.5) return;
  const vis = cutPolyline(all, progress);
  if (vis.length < 2) return;
  const w = widthScale;
  const cel = celebration >= 0 ? 1 - celebration : 0;
  const widthAt = (u: number): number => {
    const base = (11.2 * (1 - 0.58 * u) + 2.0) * w;
    if (!taper) return base;
    return Math.max(0.6, base * growthWidthMul(clamp(u, 0, 1), taper.level, taper.floor ?? 0.3));
  };

  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  /* sombra de contacto */
  ctx.save();
  ctx.translate(2.2, 4.8);
  traceSmooth(ctx, vis);
  ctx.strokeStyle = "rgba(0,0,0,0.28)";
  ctx.lineWidth = 12 * w;
  ctx.stroke();
  ctx.restore();

  /* tronco calcáreo */
  const { left, right } = taperPoints(all, s, total, sCut, widthAt);
  fillTaperShape(ctx, left, right);
  const bodyGrad = ctx.createLinearGradient(a.x, a.y, b.x, b.y);
  bodyGrad.addColorStop(0, theme.vineStem);
  bodyGrad.addColorStop(0.55, theme.leafMid);
  bodyGrad.addColorStop(1, theme.vineStemHi);
  ctx.fillStyle = bodyGrad;
  ctx.fill();
  ctx.strokeStyle = theme.leafStroke;
  ctx.lineWidth = 1.25 * w;
  ctx.stroke();

  /* poros del coral */
  const poreStep = Math.max(17 * w, 14);
  const pores = Math.min(20, Math.floor(sCut / poreStep));
  for (let i = 0; i < pores; i++) {
    const d = (i + 0.6) * poreStep;
    const at = pointAtArc(all, s, total, d);
    const hw = widthAt(clamp(d / Math.max(1, total), 0, 1)) * 0.5 * (i % 2 === 0 ? 1 : -1);
    const px = at.p.x - at.tan.y * hw;
    const py = at.p.y + at.tan.x * hw;
    const pr = (1.3 + 0.7 * (i % 3)) * w * 0.7;
    ctx.beginPath();
    ctx.arc(px, py, pr, 0, TAU);
    ctx.fillStyle = i % 3 === 0 ? theme.vineStemHi : theme.leafDark;
    ctx.globalAlpha = 0.45;
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  /* ramitas laterales con pólipos (crecen con el nexo) */
  for (let k = 0; k < 6; k++) {
    const u0 = 0.16 + k * 0.12;
    const d0 = u0 * total;
    if (d0 > sCut - 5) continue;
    const at = pointAtArc(all, s, total, d0);
    const side = k % 2 === 0 ? -1 : 1;
    const rseedB = mulberry32((seed ^ Math.imul(k + 3, 0x9e3779b1)) >>> 0);
    const warmB = 0.55 + rseedB() * 0.45;
    /* "warm" (largo/curvatura de la ramita) mezcla la semilla vieja y la nueva */
    const warm = mm ? blendAB(mm, 0.55 + mulberry32((mm.seedA ^ Math.imul(k + 3, 0x9e3779b1)) >>> 0)() * 0.45, warmB) : warmB;
    const blen = (22 + (k % 3) * 5) * w * (0.85 + 0.25 * warm);
    const grow = clamp((sCut - d0) / Math.max(16, blen), 0, 1);
    if (grow <= 0.01) continue;
    const e = 1 - Math.pow(1 - grow, 2);
    const nx = -at.tan.y;
    const ny = at.tan.x;
    const hw0 = widthAt(u0) * 0.45;
    const p0 = { x: at.p.x + nx * side * hw0, y: at.p.y + ny * side * hw0 };
    const p1 = {
      x: p0.x + nx * side * blen * e * 0.78 + at.tan.x * blen * e * 0.12,
      y: p0.y + ny * side * blen * e * 0.78 + at.tan.y * blen * e * 0.12,
    };
    const p2 = {
      x: p0.x + nx * side * blen * e * 0.62 + at.tan.x * blen * e * 0.72,
      y: p0.y + ny * side * blen * e * 0.62 + at.tan.y * blen * e * 0.72,
    };
    const bpts: Point[] = [];
    for (let j = 0; j <= 8; j++) {
      const v = j / 8;
      const a0 = (1 - v) * (1 - v);
      const a1 = 2 * (1 - v) * v;
      const a2 = v * v;
      bpts.push({ x: a0 * p0.x + a1 * p1.x + a2 * p2.x, y: a0 * p0.y + a1 * p1.y + a2 * p2.y });
    }
    ctx.save();
    traceSmooth(ctx, bpts);
    ctx.strokeStyle = "rgba(0,0,0,0.28)";
    ctx.lineWidth = 7.2 * w;
    ctx.stroke();
    traceSmooth(ctx, bpts);
    ctx.strokeStyle = theme.vineStem;
    ctx.lineWidth = 4.8 * w;
    ctx.stroke();
    traceSmooth(ctx, bpts);
    ctx.strokeStyle = theme.vineStemHi;
    ctx.globalAlpha = 0.65;
    ctx.lineWidth = 1.7 * w;
    ctx.stroke();
    ctx.globalAlpha = 1;
    const subAt = bpts[5];
    const subEnd = {
      x: subAt.x + nx * side * blen * 0.24 + at.tan.x * blen * 0.18,
      y: subAt.y + ny * side * blen * 0.24 + at.tan.y * blen * 0.18,
    };
    ctx.beginPath();
    ctx.moveTo(subAt.x, subAt.y);
    ctx.lineTo(subEnd.x, subEnd.y);
    ctx.strokeStyle = theme.vineStem;
    ctx.lineWidth = 2.8 * w;
    ctx.stroke();
    ctx.restore();
    if (e > 0.62) {
      const bloom = clamp((e - 0.62) / 0.38, 0, 1);
      drawCoralPolyp(
        ctx, p2.x, p2.y, (5.4 + (k % 2)) * w * bloom, timeMs,
        blendAB(mm, mm ? k * 1.7 + mm.seedA * 0.01 : 0, k * 1.7 + seed * 0.01),
        theme, reduced, windScale, cel,
      );
      drawCoralPolyp(ctx, subEnd.x, subEnd.y, 3.4 * w * bloom, timeMs, k * 2.3 + 1, theme, reduced, windScale, cel);
    }
  }

  /* pólipos a lo largo del tallo */
  const stepP = Math.max(31 * w, 26);
  const countP = Math.min(12, Math.ceil(sCut / stepP));
  for (let i = 0; i < countP; i++) {
    const d = 24 * w + i * stepP;
    if (d > sCut - 4) break;
    const at = pointAtArc(all, s, total, d);
    const u = clamp(d / Math.max(1, total), 0, 1);
    const side = i % 2 === 0 ? 1 : -1;
    const hw = widthAt(u) * 0.78 * side;
    const px = at.p.x - at.tan.y * hw;
    const py = at.p.y + at.tan.x * hw;
    const grow = clamp((sCut - d) / (22 * w), 0, 1);
    drawCoralPolyp(
      ctx, px, py, (3.9 + 0.8 * (i % 2)) * w * grow, timeMs,
      blendAB(mm, mm ? i * 1.3 + mm.seedA * 0.02 : 0, i * 1.3 + seed * 0.02),
      theme, reduced, windScale, cel,
    );
  }

  if (progress < 0.999) {
    const tip = pointAtArc(all, s, total, sCut).p;
    drawGlowDot(ctx, tip, 6 * w, theme.leafVein, theme.vineStemHi, 0.9);
  } else {
    const tip = pointAtArc(all, s, total, total).p;
    drawCoralPolyp(ctx, tip.x, tip.y, 5.8 * w, timeMs, blendAB(mm, mm ? mm.seedA * 0.01 : 0, seed * 0.01), theme, reduced, windScale, cel);
  }
  ctx.restore();
}

function drawNerve(
  ctx: CanvasRenderingContext2D,
  a: Point,
  b: Point,
  seed: number,
  progress: number,
  timeMs: number,
  theme: EnramadaTheme,
  reduced: boolean,
  widthScale = 1,
  windScale = 1,
  celebration = -1,
  pathOverride?: Point[] | null,
  morph?: EdgeMorph | null,
  taper?: GrowthTaperSpec | null,
): void {
  if (progress <= 0.003) return;
  const mm = activeMorph(morph);
  const all = pathOverride && pathOverride.length >= 2
    ? pathOverride
    : mm ? blendPointPaths(nervePath(a, b, mm.seedA, 26), nervePath(a, b, seed, 26), morphE(mm)) : nervePath(a, b, seed, 26);
  const { s, total } = arcLengths(all);
  const sCut = progress * total;
  if (sCut < 1.5) return;
  const vis = cutPolyline(all, progress);
  if (vis.length < 2) return;
  const w = widthScale;
  const t = reduced ? 0 : timeMs;
  const done = progress >= 0.999;
  const cel = celebration >= 0 ? 1 - celebration : 0;

  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  /* axón luminoso */
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  const axGrad = ctx.createLinearGradient(a.x, a.y, b.x, b.y);
  axGrad.addColorStop(0, theme.energyTail);
  axGrad.addColorStop(0.5, theme.energyGlow);
  axGrad.addColorStop(1, theme.energyGlow);
  if (taper) {
    const nerveOpts = { totalLength: total, roundCap: true };
    strokePolylineTapered(ctx, vis, axGrad, 15 * w, taper, { alpha: 0.14, ...nerveOpts });
    strokePolylineTapered(ctx, vis, axGrad, 6.5 * w, taper, { alpha: 0.3, ...nerveOpts });
    strokePolylineTapered(ctx, vis, axGrad, 2.3 * w, taper, { alpha: 0.85, ...nerveOpts });
    strokePolylineTapered(ctx, vis, theme.energyCore, 1.0 * w, taper, { alpha: 0.95, ...nerveOpts });
  } else {
    traceSmooth(ctx, vis);
    ctx.strokeStyle = axGrad;
    ctx.globalAlpha = 0.14;
    ctx.lineWidth = 15 * w;
    ctx.stroke();
    ctx.globalAlpha = 0.3;
    ctx.lineWidth = 6.5 * w;
    ctx.stroke();
    ctx.globalAlpha = 0.85;
    ctx.lineWidth = 2.3 * w;
    ctx.stroke();
    ctx.globalAlpha = 0.95;
    ctx.strokeStyle = theme.energyCore;
    ctx.lineWidth = 1.0 * w;
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  ctx.restore();

  /* vainas de mielina (cápsulas) */
  const step = Math.max(25 * w, total / 13);
  const segCount = Math.min(13, Math.max(1, Math.ceil(total / step)));
  const segLen = step * 0.64;
  for (let i = 0; i < segCount; i++) {
    const dCenter = (i + 0.5) * step;
    if (dCenter - segLen * 0.5 > sCut - 2) break;
    const u = clamp(dCenter / Math.max(1, total), 0, 1);
    const at = pointAtArc(all, s, total, Math.min(dCenter, sCut));
    const grow = clamp((sCut - (dCenter - segLen * 0.5)) / Math.max(8, segLen * 0.7), 0, 1);
    if (grow <= 0.02) continue;
    const L = segLen * (0.4 + 0.6 * grow);
    const Hbase = (11.4 * (1 - 0.26 * u) + 1.5) * w;
    const H = taper ? Math.max(0.7, Hbase * growthWidthMul(u, taper.level, taper.floor ?? 0.3)) : Hbase;
    ctx.save();
    ctx.translate(at.p.x, at.p.y);
    ctx.rotate(Math.atan2(at.tan.y, at.tan.x));
    roundRectPath(ctx, -L * 0.5, -H * 0.5, L, H, H * 0.48);
    ctx.fillStyle = theme.cableDark;
    ctx.globalAlpha = 0.82;
    ctx.fill();
    ctx.globalAlpha = 1;
    const sg = ctx.createLinearGradient(0, -H * 0.5, 0, H * 0.5);
    sg.addColorStop(0, theme.cableLight);
    sg.addColorStop(0.45, theme.cableMid);
    sg.addColorStop(1, theme.cableDark);
    roundRectPath(ctx, -L * 0.46, -H * 0.38, L * 0.92, H * 0.76, H * 0.36);
    ctx.fillStyle = sg;
    ctx.globalAlpha = 0.78;
    ctx.fill();
    ctx.globalAlpha = 1;
    roundRectPath(ctx, -L * 0.5, -H * 0.5, L, H, H * 0.48);
    ctx.strokeStyle = theme.cableLight;
    ctx.globalAlpha = 0.45;
    ctx.lineWidth = 1.0 * w;
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.beginPath();
    ctx.moveTo(-L * 0.34, -H * 0.24);
    ctx.lineTo(L * 0.34, -H * 0.24);
    ctx.strokeStyle = "rgba(255,255,255,0.32)";
    ctx.lineWidth = 1.0 * w;
    ctx.stroke();
    ctx.restore();
  }

  /* nodos de Ranvier encendidos entre vainas */
  for (let k = 1; k < segCount; k++) {
    const d = k * step;
    if (d > sCut - 2) break;
    const at = pointAtArc(all, s, total, d);
    const pulse = reduced ? 0.7 : 0.55 + 0.45 * Math.sin(t * 0.004 + k * 1.3 + blendAB(mm, mm ? mm.seedA * 0.001 : 0, seed * 0.001));
    drawGlowDot(ctx, at.p, (3.0 + 1.1 * pulse) * w, theme.energyCore, theme.energyGlow, 0.5 + 0.3 * pulse);
  }

  /* dendritas laterales */
  for (let k = 0; k < 3; k++) {
    const d = total * (0.28 + k * 0.25);
    if (d > sCut - 6) continue;
    const at = pointAtArc(all, s, total, d);
    const side = k % 2 === 0 ? -1 : 1;
    const len = (15 + (k % 2) * 5) * w;
    const sway = reduced ? 0 : Math.sin(t * 0.0025 + k) * 0.2 * windScale;
    const ang = Math.atan2(at.tan.y, at.tan.x) + side * (0.95 + sway);
    const ex = at.p.x + Math.cos(ang) * len;
    const ey = at.p.y + Math.sin(ang) * len;
    const fLen = len * 0.55;
    const fx = ex + Math.cos(ang + side * 0.5) * fLen;
    const fy = ey + Math.sin(ang + side * 0.5) * fLen;
    ctx.save();
    ctx.globalAlpha = 0.78;
    ctx.strokeStyle = theme.energyGlow;
    ctx.lineWidth = 1.6 * w;
    ctx.beginPath();
    ctx.moveTo(at.p.x, at.p.y);
    ctx.lineTo(ex, ey);
    ctx.lineTo(fx, fy);
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.restore();
    drawGlowDot(ctx, { x: ex, y: ey }, 1.9 * w, theme.energyCore, theme.energyGlow, 0.8);
    drawGlowDot(ctx, { x: fx, y: fy }, 1.5 * w, theme.energyCore, theme.spark, 0.75);
  }

  /* pulso saltatorio viajero (fase mezclada A→B en morph) */
  if (!reduced) {
    const cyc = 1700;
    const svB = (seed % 1000) / 1000;
    const sv = mm ? blendPhaseAB(mm, (mm.seedA % 1000) / 1000, svB) : svB;
    const u = fract(t / cyc + sv);
    const hd = u * sCut;
    for (let j = 0; j < 6; j++) {
      const q = j / 5;
      const dd = hd - (1 - q) * 0.12 * sCut;
      if (dd < 0) continue;
      drawGlowDot(ctx, pointAtArc(all, s, total, dd).p, 1.4 + 2.4 * q, theme.energyCore, theme.energyGlow, 0.15 + 0.5 * q * q);
    }
    drawGlowDot(ctx, pointAtArc(all, s, total, hd).p, 4.6 * w, "#ffffff", theme.energyGlow, 0.95);
  }

  /* botón terminal */
  const tip = pointAtArc(all, s, total, sCut).p;
  if (!done) {
    drawGlowDot(ctx, tip, 5.5 * w, theme.energyCore, theme.energyGlow, 0.9);
  } else {
    const beatPh = mm ? blendModAB(mm, mm.seedA % 17, seed % 17, 17) : seed % 17;
    const beat = reduced ? 0.65 : 0.5 + 0.5 * Math.sin(t * 0.004 + beatPh);
    drawGlowDot(ctx, tip, (4.2 + 1.8 * beat) * w, theme.energyCore, theme.energyGlow, 0.6 + 0.3 * beat);
    if (cel > 0) drawGlowDot(ctx, tip, (9 + 8 * cel) * w, theme.spark, theme.energyGlow, 0.6 * cel);
  }
  ctx.restore();
}

function drawSpine(
  ctx: CanvasRenderingContext2D,
  a: Point,
  b: Point,
  seed: number,
  progress: number,
  timeMs: number,
  theme: EnramadaTheme,
  reduced: boolean,
  widthScale = 1,
  windScale = 1,
  celebration = -1,
  pathOverride?: Point[] | null,
  morph?: EdgeMorph | null,
  taper?: GrowthTaperSpec | null,
): void {
  if (progress <= 0.003) return;
  const mm = activeMorph(morph);
  const all = pathOverride && pathOverride.length >= 2
    ? pathOverride
    : mm ? blendPointPaths(spinePath(a, b, mm.seedA, 26), spinePath(a, b, seed, 26), morphE(mm)) : spinePath(a, b, seed, 26);
  const { s, total } = arcLengths(all);
  const sCut = progress * total;
  if (sCut < 1.5) return;
  const w = widthScale;
  const t = reduced ? 0 : timeMs;
  const done = progress >= 0.999;
  const cel = celebration >= 0 ? 1 - celebration : 0;
  const phB = ((seed % 628) / 100) % TAU;
  const ph = mm ? blendAngleAB(mm, ((mm.seedA % 628) / 100) % TAU, phB) : phB;
  const step = Math.max(24 * w, total / 14);
  const count = Math.min(14, Math.max(1, Math.ceil(total / step)));

  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  /* discos de luz entre vértebras */
  for (let i = 1; i < count; i++) {
    const d = i * step;
    if (d > sCut - 2) break;
    const at = pointAtArc(all, s, total, d);
    const beat = reduced ? 0.65 : 0.5 + 0.5 * Math.sin(t * 0.0036 + i * 0.9 + ph);
    drawGlowDot(ctx, at.p, (3.4 + 1.3 * beat) * w, theme.energyCore, theme.energyGlow, 0.5 + 0.35 * beat);
    ctx.save();
    ctx.translate(at.p.x, at.p.y);
    ctx.rotate(Math.atan2(at.tan.y, at.tan.x));
    ctx.beginPath();
    ctx.ellipse(0, 0, 3.0 * w, 5.6 * w, 0, 0, TAU);
    ctx.fillStyle = theme.energyGlow;
    ctx.globalAlpha = 0.55 + 0.3 * beat;
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.restore();
    if (cel > 0) drawGlowDot(ctx, at.p, (7 + 5 * cel) * w, theme.energyCore, theme.energyGlow, 0.5 * cel);
  }

  /* vértebras */
  for (let i = 0; i < count; i++) {
    const dCenter = (i + 0.5) * step;
    if (dCenter - step * 0.35 > sCut - 1) break;
    const grow = clamp((sCut - (dCenter - step * 0.5)) / (step * 0.7), 0, 1);
    if (grow <= 0.02) continue;
    const u = clamp(dCenter / Math.max(1, total), 0, 1);
    const at = pointAtArc(all, s, total, Math.min(dCenter, sCut));
    const sway = reduced ? 0 : Math.sin(t * 0.0015 + i * 0.65 + ph) * 0.04 * windScale;
    const sizeBase = (1 - 0.28 * u) * w * (0.5 + 0.5 * grow);
    const size = taper ? Math.max(0.22 * w, sizeBase * growthWidthMul(u, taper.level, taper.floor ?? 0.3)) : sizeBase;
    const bw = step * 0.68;
    const bh = 16 * size;
    ctx.save();
    ctx.translate(at.p.x, at.p.y);
    ctx.rotate(Math.atan2(at.tan.y, at.tan.x) + sway);

    /* apófisis espinosa (aleta) */
    ctx.beginPath();
    ctx.moveTo(-bw * 0.36, -bh * 0.25);
    ctx.quadraticCurveTo(-bw * 0.52, -bh * 1.25, -bw * 0.12, -bh * 1.5);
    ctx.quadraticCurveTo(bw * 0.1, -bh * 1.05, bw * 0.32, -bh * 0.25);
    ctx.closePath();
    const finG = ctx.createLinearGradient(0, -bh * 1.5, 0, -bh * 0.2);
    finG.addColorStop(0, theme.chainMid);
    finG.addColorStop(0.6, theme.chainMid);
    finG.addColorStop(1, theme.chainDark);
    ctx.fillStyle = finG;
    ctx.fill();
    ctx.strokeStyle = theme.chainLight;
    ctx.globalAlpha = 0.55;
    ctx.lineWidth = 1.0 * w;
    ctx.stroke();
    ctx.globalAlpha = 1;

    /* apófisis transversas */
    ctx.beginPath();
    ctx.arc(-bw * 0.34, bh * 0.06, bh * 0.25, 0, TAU);
    ctx.fillStyle = theme.chainMid;
    ctx.fill();
    ctx.strokeStyle = theme.chainDark;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(bw * 0.34, bh * 0.06, bh * 0.25, 0, TAU);
    ctx.fillStyle = theme.chainMid;
    ctx.fill();
    ctx.stroke();

    /* cuerpo vertebral (placa con bisel) */
    roundRectPath(ctx, -bw * 0.46, -bh * 0.5, bw * 0.92, bh, bh * 0.34);
    const bg = ctx.createLinearGradient(0, -bh * 0.5, 0, bh * 0.5);
    bg.addColorStop(0, theme.chainLight);
    bg.addColorStop(0.35, theme.chainMid);
    bg.addColorStop(1, theme.chainDark);
    ctx.fillStyle = bg;
    ctx.fill();
    ctx.strokeStyle = theme.chainDark;
    ctx.lineWidth = 1.35 * w;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-bw * 0.26, -bh * 0.3);
    ctx.lineTo(bw * 0.24, -bh * 0.3);
    ctx.strokeStyle = theme.chainHi;
    ctx.globalAlpha = 0.55;
    ctx.lineWidth = 1.2 * w;
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.restore();
  }

  if (!done) {
    const tip = pointAtArc(all, s, total, Math.min(sCut, total)).p;
    drawGlowDot(ctx, tip, 5.5 * w, theme.energyCore, theme.energyGlow, 0.9);
  }
  ctx.restore();
}

/* ------------------------------------------------------------------ */
/* Nexos 0.1.378: cinta (ribbon), cadena (chain) y rayo (bolt)         */
/* ------------------------------------------------------------------ */

function cutPolyline(pts: Point[], progress: number): Point[] {
  if (pts.length < 2) return pts.slice();
  const { s, total } = arcLengths(pts);
  const sCut = clamp(progress, 0, 1) * total;
  const vis: Point[] = [];
  for (let i = 0; i < pts.length; i++) {
    if (s[i] <= sCut) vis.push(pts[i]);
    else {
      vis.push(pointAtArc(pts, s, total, sCut).p);
      break;
    }
  }
  if (vis.length < 2) vis.push({ ...vis[0] });
  return vis;
}

/** Semilla determinista por arista para una semilla de mapa dada (tronco: id; resto: id:nexo). */
function linkSeedFor(seed: number, nodeId: string, link: EnramadaLink): number {
  if (link === "trunk") return enramadaHash(seed, nodeId);
  return enramadaHash(seed, `${nodeId}:${link}`);
}

/** Semilla determinista por arista (tronco: id; resto: id:nexo). */
function linkSeed(map: EnramadaMap, nodeId: string, link: EnramadaLink): number {
  return linkSeedFor(map.seed, nodeId, link);
}

/* ------------------------------------------------------------------ */
/* Trazado de las líneas de nexo (independiente del arte del nexo)     */
/* ------------------------------------------------------------------ */

/**
 * Polilínea base del TRAZADO de una arista (independiente del arte del nexo).
 *   - direct: recta `[a, b]`
 *   - curve : Bézier cuadrática suave (curvatura determinista por seed)
 *   - elbow : ortogonal a 90° (H-V-H si |dx| ≥ |dy|; V-H-V si no)
 *   - zigzag: 5–6 segmentos alternando la normal, amplitud ~min(22, len·0.1) y env
 *   - auto  : recta `[a, b]` (cada nexo resuelve su trazado natural)
 * Pura y determinista; sin NaN (entradas no finitas → 0; a≈b → recta).
 */
export function routePath(a: Point, b: Point, route: EnramadaRoute, seed = 1): Point[] {
  const ax = Number.isFinite(a?.x) ? a.x : 0;
  const ay = Number.isFinite(a?.y) ? a.y : 0;
  const bx = Number.isFinite(b?.x) ? b.x : 0;
  const by = Number.isFinite(b?.y) ? b.y : 0;
  const dx = bx - ax;
  const dy = by - ay;
  const len = Math.hypot(dx, dy);
  const sd = (Number.isFinite(seed) ? Math.floor(seed) : 1) >>> 0;
  if (!(len > 1e-6) || route === "direct" || route === "auto") {
    return [{ x: ax, y: ay }, { x: bx, y: by }];
  }
  const ux = dx / len;
  const uy = dy / len;
  const nx = -uy;
  const ny = ux;
  if (route === "curve") {
    const rnd = mulberry32((sd ^ 0x3c6ef372) >>> 0);
    const sign = rnd() < 0.5 ? -1 : 1;
    const bend = len * (0.14 + rnd() * 0.08) * sign;
    const cx = ax + dx * 0.5 + nx * bend * 2;
    const cy = ay + dy * 0.5 + ny * bend * 2;
    const out: Point[] = [];
    const samples = 12;
    for (let i = 0; i <= samples; i++) {
      const t = i / samples;
      const u = 1 - t;
      out.push({
        x: u * u * ax + 2 * u * t * cx + t * t * bx,
        y: u * u * ay + 2 * u * t * cy + t * t * by,
      });
    }
    return out;
  }
  if (route === "elbow") {
    const pts: Point[] = [{ x: ax, y: ay }];
    if (Math.abs(dx) >= Math.abs(dy)) {
      const mx = (ax + bx) * 0.5;
      pts.push({ x: mx, y: ay }, { x: mx, y: by });
    } else {
      const my = (ay + by) * 0.5;
      pts.push({ x: ax, y: my }, { x: bx, y: my });
    }
    pts.push({ x: bx, y: by });
    const out: Point[] = [pts[0]];
    for (let i = 1; i < pts.length; i++) {
      const prev = out[out.length - 1];
      if (Math.hypot(pts[i].x - prev.x, pts[i].y - prev.y) > 0.25) out.push(pts[i]);
    }
    if (out.length < 2) out.push({ x: bx, y: by });
    return out;
  }
  /* zigzag / serpenteo */
  const rnd = mulberry32((sd ^ 0x5bd1e995) >>> 0);
  const sign = rnd() < 0.5 ? -1 : 1;
  const segs = rnd() < 0.5 ? 5 : 6;
  const amp = Math.min(22, len * 0.1);
  const out: Point[] = [{ x: ax, y: ay }];
  for (let i = 1; i < segs; i++) {
    const t = i / segs;
    const env = Math.sin(t * Math.PI);
    const alt = i % 2 === 1 ? 1 : -1;
    const off = sign * alt * amp * env;
    out.push({ x: ax + dx * t + nx * off, y: ay + dy * t + ny * off });
  }
  out.push({ x: bx, y: by });
  return out;
}

/**
 * Densifica una polilínea de trazado conservando sus vértices (los codos de
 * `elbow`/`zigzag` quedan exactos) hasta ~`target` tramos: así los adornos del
 * nexo (trenzas, hojas, vainas, vértebras, pliegues, corteza...) tienen puntos
 * suficientes también en curvas de pocos puntos. Determinista y acotada.
 */
function densifyPolyline(pts: Point[], target = 36): Point[] {
  if (pts.length < 2) return pts.map((p) => ({ x: p.x, y: p.y }));
  const { s } = arcLengths(pts);
  const real = s[s.length - 1];
  const lastPt = pts[pts.length - 1];
  if (!(real > 1e-3) || !Number.isFinite(real)) return [{ x: pts[0].x, y: pts[0].y }, { x: lastPt.x, y: lastPt.y }];
  const targetN = Math.max(2, Math.min(96, Math.floor(target)));
  const maxSeg = Math.max(real / targetN, real / 96);
  const out: Point[] = [{ x: pts[0].x, y: pts[0].y }];
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i];
    const p1 = pts[i + 1];
    const len = Math.hypot(p1.x - p0.x, p1.y - p0.y);
    if (!(len > 1e-6)) continue;
    const parts = Math.max(1, Math.min(64, Math.ceil(len / maxSeg)));
    for (let j = 1; j <= parts; j++) {
      if (j === parts) out.push({ x: p1.x, y: p1.y });
      else {
        const f = j / parts;
        out.push({ x: p0.x + (p1.x - p0.x) * f, y: p0.y + (p1.y - p0.y) * f });
      }
    }
  }
  if (out.length < 2) out.push({ x: lastPt.x, y: lastPt.y });
  return out;
}

/** Hueco de caché de geometría de una arista con trazado explícito. */
interface EdgeGeomSlot {
  key: string;
  base?: Point[];
  dense?: Point[];
  rib?: TrunkRibbon;
}

/**
 * Dibuja el ARTE del nexo siguiendo una polilínea de trazado explícita
 * (`routePath`). El trazado sólo cambia la FORMA: cada nexo conserva su arte
 * real (tronco orgánico con corteza, energía, enredadera, cinta, cadena,
 * rayo, tentáculo, coral, nervio, vértebras o cable) siguiendo la polilínea
 * densificada. `progress` recorta con `cutPolyline` (crecimiento), `widthScale`
 * escala grosores y `reduced` fija la animación.
 * Determinista, sin NaN, bucles acotados. Sólo se usa cuando el nodo tiene
 * `route` explícito (o en las miniaturas de nexo).
 */
function drawRoutedEdge(
  ctx: CanvasRenderingContext2D,
  all: Point[],
  route: EnramadaRoute,
  link: EnramadaLink,
  seed: number,
  progress: number,
  timeMs: number,
  theme: EnramadaTheme,
  reduced: boolean,
  widthScale = 1,
  windScale = 1,
  celebration = -1,
  insetA = 26,
  insetB = 26,
  leafScale = 1,
  morph: EdgeMorph | null = null,
  morphPathA: Point[] | null = null,
  transformPulse = 0,
  energize = 0,
  geom?: EdgeGeomSlot | null,
  growthTaper?: GrowthTaperSpec | null,
  lite = false,
): void {
  if (progress <= 0.003 || all.length < 2) return;
  const prog = clamp(progress, 0, 1);
  /* Longitud total (el array de longitudes sólo lo necesita el arte de cable). */
  let totalLen = 0;
  for (let i = 1; i < all.length; i++) totalLen += Math.hypot(all[i].x - all[i - 1].x, all[i].y - all[i - 1].y);
  if (!(totalLen > 0.5)) return;
  const w = clamp(widthScale, 0.2, 4);
  const t = reduced ? 0 : timeMs;
  const a = all[0];
  const b = all[all.length - 1];
  const mm = activeMorph(morph);
  /* Polilínea densificada (mismos extremos y codos) para el arte real. La
   * geometría se reutiliza entre frames mientras sólo cambie `progress`. */
  const dense = geom ? (geom.dense ??= densifyPolyline(all, 36)) : densifyPolyline(all, 36);

  if (link === "trunk") {
    /* Rama orgánica real (corteza, volumen, nudos, raíz ancha, punta fina y
     * brote al crecer) siguiendo el trazado: antes el tronco enrutado perdía
     * su identidad de madera y parecía otro nexo.
     * En morph se mezcla la cinta de la semilla vieja (sobre su trazado A) con
     * la nueva (sobre el trazado mezclado) punto a punto: corteza, bultos y
     * borde rugoso se metamorfosean igual que el tronco automático. */
    const depth1 = w >= 1.4;
    const ribOpts = {
      width: 28 * w,
      rootScale: depth1 ? 2.05 : 1.75,
      rootSpan: 0.15,
      tipScale: depth1 ? 0.36 : 0.3,
      roughness: 2.8,
      bulges: depth1 ? 3 : 2,
      ...(growthTaper ? { growthTaper } : {}),
    };
    let rib = geom ? (geom.rib ??= trunkRibbon(dense, { ...ribOpts, seed })) : trunkRibbon(dense, { ...ribOpts, seed });
    if (mm && morphPathA && morphPathA.length >= 2) {
      const denseA = densifyPolyline(morphPathA, 36);
      const ribA = trunkRibbon(denseA, { ...ribOpts, seed: mm.seedA });
      rib = mixTrunkRibbons(ribA, rib, morphE(mm));
    }
    drawTrunkRibbon(ctx, rib, { seed, progress: prog, palette: theme.trunk });
    return;
  }
  const fam = branchFamilyOfLink(link);
  if (fam) {
    /* Familias de rama: arte real de `branchStyles` siguiendo la polilínea del trazado. */
    drawBranchFamily(fam, {
      ctx,
      a,
      b,
      seed,
      progress: prog,
      timeMs,
      theme,
      reduced,
      widthScale: w,
      windScale,
      celebrate: celebration >= 0 ? 1 - celebration : 0,
      path: dense,
      morph: mm ? { seedA: mm.seedA, e: morphE(mm) } : null,
      ...(growthTaper ? { growthTaper } : {}),
    });
    return;
  }
  /* Resto de nexos: su arte real (adornos, brillos, animación) sobre la
   * polilínea del trazado en lugar de una versión simplificada. */
  if (link === "energy") {
    drawEnergy(ctx, a, b, seed, prog, timeMs, theme, reduced, 9, w, dense, mm, growthTaper ?? null);
    return;
  }
  if (link === "vine") {
    drawVine(ctx, a, b, seed, prog, timeMs, theme, reduced, w, windScale, celebration, dense, leafScale, mm, growthTaper ?? null, lite);
    return;
  }
  if (link === "ribbon") {
    drawRibbon(ctx, a, b, seed, prog, timeMs, theme, reduced, w, dense, growthTaper ?? null);
    return;
  }
  if (link === "chain") {
    drawChain(ctx, a, b, seed, prog, timeMs, theme, reduced, w, dense, mm, growthTaper ?? null);
    return;
  }
  if (link === "bolt") {
    drawBolt(ctx, a, b, seed, prog, timeMs, theme, reduced, w, dense, mm, growthTaper ?? null);
    return;
  }
  if (link === "estela") {
    drawLightTrail(ctx, dense, prog, timeMs, theme as unknown as { accent?: string; accent2?: string }, {
      widthScale: w,
      reduced,
      ...(growthTaper ? { taper: growthTaper } : {}),
    });
    return;
  }
  if (link === "articulado") {
    drawMechLink(ctx, a, b, seed, prog, timeMs, theme as unknown as { accent?: string; accent2?: string }, {
      reduced,
      widthScale: w,
      pathOverride: dense,
      celebrate: celebration >= 0 ? 1 - celebration : 0,
      ...(growthTaper ? { taper: growthTaper } : {}),
    });
    return;
  }
  if (link === "snake") {
    drawSnakeLink(ctx, a, b, seed, prog, timeMs, theme, {
      reduced,
      widthScale: w,
      windScale,
      celebrate: celebration >= 0 ? 1 - celebration : 0,
      insetA,
      insetB,
      pathOverride: dense,
      morph: mm ? { seedA: mm.seedA, e: morphE(mm) } : null,
      ...(growthTaper ? { taper: growthTaper } : {}),
    });
    return;
  }
  if (link === "transformer") {
    drawTransformerLink(ctx, a, b, seed, prog, timeMs, theme, {
      reduced,
      widthScale: w,
      celebrate: celebration >= 0 ? 1 - celebration : 0,
      transform: transformPulse,
      energize,
      insetA,
      insetB,
      pathOverride: dense,
      morph: mm ? { seedA: mm.seedA, e: morphE(mm) } : null,
      ...(growthTaper ? { taper: growthTaper } : {}),
    });
    return;
  }
  if (link === "pellets") {
    drawPelletsLink(ctx, a, b, seed, prog, timeMs, theme, {
      reduced,
      widthScale: w,
      windScale,
      celebrate: celebration >= 0 ? 1 - celebration : 0,
      insetA,
      insetB,
      pathOverride: dense,
      morph: mm ? { seedA: mm.seedA, e: morphE(mm) } : null,
      ...(growthTaper ? { taper: growthTaper } : {}),
    });
    return;
  }
  if (link === "tentacle") {
    drawTentacle(ctx, a, b, seed, prog, timeMs, theme, reduced, w, windScale, celebration, dense, mm, growthTaper ?? null);
    return;
  }
  if (link === "coral") {
    drawCoral(ctx, a, b, seed, prog, timeMs, theme, reduced, w, windScale, celebration, dense, mm, growthTaper ?? null);
    return;
  }
  if (link === "nerve") {
    drawNerve(ctx, a, b, seed, prog, timeMs, theme, reduced, w, windScale, celebration, dense, mm, growthTaper ?? null);
    return;
  }
  if (link === "spine") {
    drawSpine(ctx, a, b, seed, prog, timeMs, theme, reduced, w, windScale, celebration, dense, mm, growthTaper ?? null);
    return;
  }

  /* cable: su arte real depende de la física verlet; aquí se dibuja el mismo
   * cable (cuerpo, trenzado, brillo y abrazaderas) sobre el trazado. */
  const { s, total } = arcLengths(all);
  const vis = cutPolyline(all, prog);
  if (vis.length < 2) return;
  const done = prog >= 0.999;
  /* Codo y zigzag: quiebres rectos (empalmes redondeados); recta/curva: suave. */
  const sharp = route === "elbow" || route === "zigzag";
  const trace = (pts: Point[]): void => {
    if (sharp) tracePolyline(ctx, pts);
    else traceSmooth(ctx, pts);
  };
  const tip = vis[vis.length - 1];

  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  ctx.save();
  ctx.translate(3, 6);
  trace(vis);
  ctx.strokeStyle = "rgba(0,0,0,0.4)";
  ctx.lineWidth = 8 * w;
  ctx.stroke();
  ctx.restore();
  trace(vis);
  ctx.strokeStyle = theme.cableDark;
  ctx.lineWidth = 9 * w;
  ctx.stroke();
  const grad = ctx.createLinearGradient(a.x, a.y, b.x, b.y);
  grad.addColorStop(0, theme.cableMid);
  grad.addColorStop(0.5, theme.cableLight);
  grad.addColorStop(1, theme.cableMid);
  trace(vis);
  ctx.strokeStyle = grad;
  ctx.lineWidth = 6.2 * w;
  ctx.stroke();
  ctx.save();
  ctx.setLineDash([2.6, 4.6]);
  ctx.lineDashOffset = reduced ? 0 : -t * 0.018;
  trace(vis);
  ctx.strokeStyle = "rgba(34,22,10,0.55)";
  ctx.lineWidth = 3.4 * w;
  ctx.stroke();
  ctx.lineDashOffset = reduced ? 2 : 2 - t * 0.018;
  ctx.strokeStyle = "rgba(255,238,196,0.32)";
  ctx.lineWidth = 1.4 * w;
  ctx.stroke();
  ctx.restore();
  ctx.save();
  ctx.translate(0, -1.2);
  trace(vis);
  ctx.strokeStyle = "rgba(255,240,205,0.28)";
  ctx.lineWidth = 1.4 * w;
  ctx.stroke();
  ctx.restore();
  if (!done) {
    drawGlowDot(ctx, tip, 5, "rgba(255,248,220,0.95)", "rgba(255,205,120,0.55)");
    ctx.fillStyle = theme.clampHi;
    ctx.beginPath();
    ctx.arc(tip.x, tip.y, 3.4, 0, TAU);
    ctx.fill();
  } else {
    const t0 = pointAtArc(all, s, total, 0).tan;
    const t1 = pointAtArc(all, s, total, total).tan;
    drawClamp(ctx, { x: a.x + t0.x * insetA, y: a.y + t0.y * insetA }, t0, theme);
    drawClamp(ctx, { x: b.x - t1.x * insetB, y: b.y - t1.y * insetB }, t1, theme);
  }
  ctx.restore();
}

function ribbonPath(a: Point, b: Point, seed: number, timeMs: number, reduced: boolean, samples = 26): Point[] {
  const dx = b.x - a.x, dy = b.y - a.y;
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len, uy = dy / len;
  const nx = -uy, ny = ux;
  /* signo, amplitud y fase del arco base salen de la semilla (vía ropeShape) */
  const sh = ropeShape("ribbon", len, seed);
  const sign = sh.bowSign;
  const amp = sh.bowAmp;
  const ph = sh.bowPh;
  const t = reduced ? 0 : timeMs;
  const out: Point[] = [];
  for (let i = 0; i <= samples; i++) {
    const s = i / samples;
    const env = Math.sin(s * Math.PI);
    const base = sign * amp * env * (0.7 + 0.3 * Math.sin(s * Math.PI * 1.4 + ph));
    const flutter = amp * 0.3 * env * Math.sin(s * Math.PI * 2.6 + ph * 1.7 + t * 0.0019);
    const off = base + flutter;
    out.push({ x: a.x + ux * len * s + nx * off, y: a.y + uy * len * s + ny * off });
  }
  return out;
}

function chainPath(a: Point, b: Point, samples = 24): Point[] {
  const sag = clamp(Math.hypot(b.x - a.x, b.y - a.y) * 0.09, 14, 76);
  const out: Point[] = [];
  for (let i = 0; i <= samples; i++) {
    const t = i / samples;
    out.push({ x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t) + sag * 4 * t * (1 - t) });
  }
  return out;
}

function boltPath(a: Point, b: Point, seed: number, samples = 14): Point[] {
  const dx = b.x - a.x, dy = b.y - a.y;
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len, uy = dy / len;
  const nx = -uy, ny = ux;
  const rnd = mulberry32((seed ^ 0xb017) >>> 0);
  const amp = Math.min(34, len * 0.14);
  const out: Point[] = [{ x: a.x, y: a.y }];
  for (let i = 1; i < samples; i++) {
    const t = i / samples;
    const env = Math.sin(t * Math.PI);
    const zig = (i % 2 === 0 ? -1 : 1) * (0.35 + rnd() * 0.65);
    const off = zig * amp * env;
    out.push({ x: a.x + ux * len * t + nx * off, y: a.y + uy * len * t + ny * off });
  }
  out.push({ x: b.x, y: b.y });
  return out;
}

function drawRibbon(
  ctx: CanvasRenderingContext2D,
  a: Point,
  b: Point,
  seed: number,
  progress: number,
  timeMs: number,
  theme: EnramadaTheme,
  reduced: boolean,
  widthScale = 1,
  simPts?: Point[] | null,
  taper?: GrowthTaperSpec | null,
): void {
  if (progress <= 0.003) return;
  const all = simPts && simPts.length >= 2 ? simPts : ribbonPath(a, b, seed, timeMs, reduced, 26);
  const vis = cutPolyline(all, progress);
  if (vis.length < 2) return;
  const w = 15 * widthScale;
  const { s, total } = arcLengths(all);
  const ribbonTaperOpts = { totalLength: total, roundCap: true };
  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  /* sombra de contacto */
  ctx.save();
  ctx.translate(2, 5);
  if (taper) {
    strokePolylineTapered(ctx, vis, "rgba(0,0,0,0.36)", w, taper, ribbonTaperOpts);
  } else {
    traceSmooth(ctx, vis);
    ctx.strokeStyle = "rgba(0,0,0,0.36)";
    ctx.lineWidth = w;
    ctx.stroke();
  }
  ctx.restore();
  /* canto oscuro */
  if (taper) {
    strokePolylineTapered(ctx, vis, theme.ribbonDark, w + 3, taper, ribbonTaperOpts);
  } else {
    traceSmooth(ctx, vis);
    ctx.strokeStyle = theme.ribbonDark;
    ctx.lineWidth = w + 3;
    ctx.stroke();
  }
  /* cuerpo con degradado a lo largo */
  const grad = ctx.createLinearGradient(a.x, a.y, b.x, b.y);
  grad.addColorStop(0, theme.ribbonMid);
  grad.addColorStop(0.5, theme.ribbonLight);
  grad.addColorStop(1, theme.ribbonMid);
  if (taper) {
    strokePolylineTapered(ctx, vis, grad, w, taper, ribbonTaperOpts);
  } else {
    traceSmooth(ctx, vis);
    ctx.strokeStyle = grad;
    ctx.lineWidth = w;
    ctx.stroke();
  }
  /* pliegue central */
  if (taper) {
    strokePolylineTapered(ctx, vis, theme.ribbonShade, Math.max(1.2, w * 0.12), taper, { alpha: 0.55, ...ribbonTaperOpts });
  } else {
    traceSmooth(ctx, vis);
    ctx.strokeStyle = theme.ribbonShade;
    ctx.globalAlpha = 0.55;
    ctx.lineWidth = Math.max(1.2, w * 0.12);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  /* brillo superior */
  ctx.save();
  ctx.translate(0, -w * 0.22);
  if (taper) {
    strokePolylineTapered(ctx, vis, "rgba(255,255,255,0.22)", Math.max(1, w * 0.14), taper, ribbonTaperOpts);
  } else {
    traceSmooth(ctx, vis);
    ctx.strokeStyle = "rgba(255,255,255,0.22)";
    ctx.lineWidth = Math.max(1, w * 0.14);
    ctx.stroke();
  }
  ctx.restore();
  /* pliegues transversales (presupuesto fijo ≤ 14) */
  const sCut = progress * total;
  const step = Math.max(w * 3.2, total / 14);
  let k = 0;
  for (let d = step * 0.6; d < sCut - 2 && k < 14; d += step, k++) {
    const pt = pointAtArc(all, s, total, d);
    const nx = -pt.tan.y, ny = pt.tan.x;
    ctx.beginPath();
    ctx.moveTo(pt.p.x - nx * w * 0.5, pt.p.y - ny * w * 0.5);
    ctx.lineTo(pt.p.x + nx * w * 0.5, pt.p.y + ny * w * 0.5);
    ctx.strokeStyle = theme.ribbonShade;
    ctx.lineWidth = Math.max(1.2, w * 0.1);
    ctx.stroke();
  }
  /* punta viva */
  if (progress < 0.999) {
    const tip = vis[vis.length - 1];
    drawGlowDot(ctx, tip, 5, "rgba(255,250,236,0.95)", "rgba(255,210,140,0.55)");
  }
  ctx.restore();
}

function drawChain(
  ctx: CanvasRenderingContext2D,
  a: Point,
  b: Point,
  seed: number,
  progress: number,
  timeMs: number,
  theme: EnramadaTheme,
  reduced: boolean,
  widthScale = 1,
  simPts?: Point[] | null,
  morph?: EdgeMorph | null,
  taper?: GrowthTaperSpec | null,
): void {
  if (progress <= 0.003) return;
  const all = simPts && simPts.length >= 2 ? simPts : chainPath(a, b, 24);
  const { s, total } = arcLengths(all);
  const sCut = progress * total;
  const t = reduced ? 0 : timeMs;
  const mm = activeMorph(morph);
  const swayPh = blendAB(mm, mm ? mm.seedA * 0.001 : 0, seed * 0.001);
  const linkLen = 19 * widthScale;
  const step = Math.max(linkLen * 0.82, total / 16);
  const count = Math.min(16, Math.max(1, Math.ceil(sCut / step)));
  const vis = cutPolyline(all, progress);
  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  /* sombra suave del tendido */
  ctx.save();
  ctx.translate(2, 5);
  traceSmooth(ctx, vis);
  ctx.strokeStyle = "rgba(0,0,0,0.3)";
  ctx.lineWidth = 6 * widthScale;
  ctx.stroke();
  ctx.restore();
  for (let i = 0; i < count; i++) {
    const d = (i + 0.5) * step;
    if (d > sCut + step * 0.4) break;
    const { p, tan } = pointAtArc(all, s, total, Math.min(d, total));
    const sway = reduced ? 0 : Math.sin(t * 0.0016 + i * 0.7 + swayPh) * 0.05;
    const ang = Math.atan2(tan.y, tan.x) + sway;
    const grow = clamp((sCut - d) / (step * 0.8) + 1, 0.35, 1);
    const L = linkLen * grow;
    const gK = taper ? Math.max(0.32, growthWidthMul(clamp(d / Math.max(1e-6, total), 0, 1), taper.level, taper.floor ?? 0.3)) : 1;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(ang);
    if (i % 2 === 0) {
      /* eslabón frontal: óvalo hueco alargado */
      ctx.beginPath();
      ctx.ellipse(0, 0, L * 0.62, L * 0.36 * gK, 0, 0, TAU);
      ctx.strokeStyle = theme.chainDark;
      ctx.lineWidth = 4.6 * widthScale * gK;
      ctx.stroke();
      ctx.strokeStyle = theme.chainMid;
      ctx.lineWidth = 2.8 * widthScale * gK;
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(-L * 0.06, -L * 0.07 * gK, L * 0.5, L * 0.24 * gK, 0, Math.PI * 1.05, Math.PI * 1.85);
      ctx.strokeStyle = theme.chainLight;
      ctx.lineWidth = 1.1 * widthScale * gK;
      ctx.stroke();
    } else {
      /* eslabón de canto: barra corta */
      ctx.beginPath();
      ctx.moveTo(-L * 0.34, 0);
      ctx.lineTo(L * 0.34, 0);
      ctx.strokeStyle = theme.chainDark;
      ctx.lineWidth = 5.4 * widthScale * gK;
      ctx.stroke();
      ctx.strokeStyle = theme.chainMid;
      ctx.lineWidth = 3.2 * widthScale * gK;
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-L * 0.26, -0.9 * widthScale * gK);
      ctx.lineTo(L * 0.26, -0.9 * widthScale * gK);
      ctx.strokeStyle = theme.chainHi;
      ctx.lineWidth = 1.1 * widthScale * gK;
      ctx.stroke();
    }
    ctx.restore();
  }
  if (progress < 0.999) {
    const tip = vis[vis.length - 1];
    drawGlowDot(ctx, tip, 4.5, "rgba(255,250,236,0.95)", "rgba(220,200,150,0.5)");
  }
  ctx.restore();
}

function drawBolt(
  ctx: CanvasRenderingContext2D,
  a: Point,
  b: Point,
  seed: number,
  progress: number,
  timeMs: number,
  theme: EnramadaTheme,
  reduced: boolean,
  widthScale = 1,
  pathOverride?: Point[] | null,
  morph?: EdgeMorph | null,
  taper?: GrowthTaperSpec | null,
): void {
  if (progress <= 0.003) return;
  /* parpadeo determinista por bucket de ~110 ms (sin Math.random) */
  const bucket = reduced ? 0 : Math.floor(timeMs / 110);
  const bk = Math.imul(bucket + 1, 0x9e3779b1);
  const frameSeed = (seed ^ bk) >>> 0;
  const mm = activeMorph(morph);
  const seedA0 = mm ? Math.floor(Number.isFinite(mm.seedA) ? mm.seedA : 0) >>> 0 : 0;
  const frameSeedA = mm ? (seedA0 ^ bk) >>> 0 : frameSeed;
  /* sin trazado explícito, el rayo también se mezcla (mismo bucket de parpadeo) */
  const all = pathOverride && pathOverride.length >= 2
    ? pathOverride
    : mm ? blendPointPaths(boltPath(a, b, frameSeedA, 14), boltPath(a, b, frameSeed, 14), morphE(mm)) : boltPath(a, b, frameSeed, 14);
  const { s, total } = arcLengths(all);
  const vis = cutPolyline(all, progress);
  if (vis.length < 2) return;
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  const grad = ctx.createLinearGradient(a.x, a.y, b.x, b.y);
  grad.addColorStop(0, theme.boltTail);
  grad.addColorStop(0.5, theme.boltGlow);
  grad.addColorStop(1, theme.boltGlow);
  if (taper) {
    const boltOpts = { totalLength: total, roundCap: true };
    strokePolylineTapered(ctx, vis, grad, 18 * widthScale, taper, { alpha: 0.14, ...boltOpts });
    strokePolylineTapered(ctx, vis, grad, 8 * widthScale, taper, { alpha: 0.3, ...boltOpts });
    strokePolylineTapered(ctx, vis, grad, 2.8 * widthScale, taper, { alpha: 0.9, ...boltOpts });
    strokePolylineTapered(ctx, vis, theme.boltCore, 1.1 * widthScale, taper, { alpha: 0.95, ...boltOpts });
  } else {
    traceSmooth(ctx, vis);
    ctx.strokeStyle = grad;
    ctx.globalAlpha = 0.14;
    ctx.lineWidth = 18 * widthScale;
    ctx.stroke();
    ctx.globalAlpha = 0.3;
    ctx.lineWidth = 8 * widthScale;
    ctx.stroke();
    ctx.globalAlpha = 0.9;
    ctx.lineWidth = 2.8 * widthScale;
    ctx.stroke();
    ctx.globalAlpha = 0.95;
    ctx.strokeStyle = theme.boltCore;
    ctx.lineWidth = 1.1 * widthScale;
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  /* dos ramas cortas (presupuesto fijo) cuando ya casi ha crecido.
   * En morph cada rama mezcla origen (a lo largo del rayo), ángulo y longitud
   * entre la semilla vieja y la nueva; si una aún no ha crecido, se despliega
   * suavemente en vez de aparecer de golpe. */
  if (progress > 0.55) {
    const rndB = mulberry32((frameSeed ^ 0x51a7) >>> 0);
    const rndA = mm ? mulberry32((frameSeedA ^ 0x51a7) >>> 0) : null;
    const lim = progress * total - 8;
    for (let bIdx = 0; bIdx < 2; bIdx++) {
      const dB = total * (0.42 + bIdx * 0.2 + rndB() * 0.08);
      const side = bIdx === 0 ? -1 : 1;
      const angOffB = 0.55 + rndB() * 0.35;
      const lenB = 26 + rndB() * 20;
      let d = dB, angOff = angOffB, lenRaw = lenB, grow = 1;
      if (rndA) {
        const dA = total * (0.42 + bIdx * 0.2 + rndA() * 0.08);
        const angOffA = 0.55 + rndA() * 0.35;
        const lenA = 26 + rndA() * 20;
        const e = morphE(mm);
        const gA = clamp((lim - dA) / 12, 0, 1), gB = clamp((lim - dB) / 12, 0, 1);
        grow = gA + (gB - gA) * e;
        if (grow <= 0.02) continue;
        d = dA + (dB - dA) * e;
        angOff = angOffA + (angOffB - angOffA) * e;
        lenRaw = lenA + (lenB - lenA) * e;
      } else if (dB > lim) continue;
      const at = pointAtArc(all, s, total, clamp(d, 0, total));
      const ang = Math.atan2(at.tan.y, at.tan.x) + side * angOff;
      const len = lenRaw * widthScale * (rndA ? grow : 1);
      ctx.beginPath();
      ctx.moveTo(at.p.x, at.p.y);
      ctx.lineTo(at.p.x + Math.cos(ang) * len * 0.55 + side * 7, at.p.y + Math.sin(ang) * len * 0.55);
      ctx.lineTo(at.p.x + Math.cos(ang) * len, at.p.y + Math.sin(ang) * len);
      ctx.strokeStyle = grad;
      ctx.globalAlpha = 0.55 * (rndA ? Math.min(1, grow * 1.5) : 1);
      ctx.lineWidth = 1.6 * widthScale;
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
  }
  /* punta viva al crecer / núcleo latente en el destino (fase mezclada A→B) */
  const pulsePh = mm ? blendModAB(mm, seedA0 % 17, seed % 17, 17) : seed % 17;
  const pulse = reduced ? 0.6 : 0.5 + 0.5 * Math.sin(timeMs * 0.006 + pulsePh);
  if (progress < 0.999) {
    const tip = vis[vis.length - 1];
    drawGlowDot(ctx, tip, 7, theme.boltCore, theme.boltGlow, 1);
  } else {
    drawGlowDot(ctx, b, 5 + pulse * 3, theme.boltCore, theme.boltGlow, 0.5 + 0.35 * pulse);
    drawGlowDot(ctx, a, 3.4, theme.boltCore, theme.boltGlow, 0.35 + 0.25 * pulse);
  }
  ctx.restore();
}

/**
 * Polilínea REAL de una arista visible (misma geometría que usan hover, ruta
 * de selección, savia y los bichos de `critters.ts`): tronco, cable/cinta/
 * cadena con su física, energía, enredadera, tentáculo, coral, nervio,
 * vértebras, rayo o el trazado explícito del nodo.
 */
export function edgePathPoints(
  map: EnramadaMap,
  rt: EnramadaRuntime,
  parent: EnramadaNode,
  child: EnramadaNode,
  link: EnramadaLink,
  timeMs: number,
  reduced: boolean,
): Point[] | null {
  const a = { x: parent.x, y: parent.y };
  const b = { x: child.x, y: child.y };
  const seed = linkSeed(map, child.id, link);
  /* Metamorfosis de semilla: la polilínea sigue la mezcla vigente (mismo
   * fotograma que el dibujo: congelada por interacción con vivaPausedAt), así
   * savia, bichos, hover y selección recorren la arista que se está formando. */
  const mnow = rt.vivaPausedAt > 0 ? rt.vivaPausedAt : timeMs;
  const mf = !reduced ? seedMorphAt(rt.seedMorph, mnow) : null;
  const mctx: EdgeMorph | null = mf && mf.active && mf.e < 1 ? { seedA: linkSeedFor(mf.from, child.id, link), e: clamp(mf.e, 0, 1) } : null;
  const P = (make: (sd: number) => Point[]): Point[] =>
    mctx ? blendPointPaths(make(mctx.seedA), make(seed), morphE(mctx)) : make(seed);
  /* Trazado explícito del nodo: hover, ruta de selección y savia lo siguen. */
  const laneMap = rt.laneMap ?? map;
  const route = edgeRouteOf(child);
  const skelWins = !!rt.treeSkeleton && rt.treeSkeleton !== "radial";
  if (rt.treeSkeleton && !skelWins && !route) {
    const skel = treeSkeletonPathFor(laneMap, child, rt.treeSkeleton);
    if (skel && skel.length >= 2) return skel;
  } else if (rt.treeSkeleton) {
    const skel = treeSkeletonPathFor(laneMap, child, rt.treeSkeleton);
    if (skel && skel.length >= 2 && skelWins) return skel;
  }
  if (route) return P((sd) => routePath(a, b, route, sd));
  const lane = lanePathFor(laneMap, child, link);
  if (lane && lane.length >= 2) return lane;
  const famEdge = branchFamilyOfLink(link);
  if (famEdge) return P((sd) => branchCurve(a, b, sd, famEdge));
  if (link === "trunk") return P((sd) => trunkPath(a, b, sd, { samples: 28 }));
  if (link === "cable") {
    const c = rt.cables.get(child.id);
    return c ? c.pts : null;
  }
  if (link === "energy") return P((sd) => energyPath(a, b, sd, 20));
  if (link === "vine") return P((sd) => vinePath(a, b, sd, 18));
  if (link === "tentacle") return P((sd) => tentaclePath(a, b, sd, 0, true, 20));
  if (link === "coral") return P((sd) => coralPath(a, b, sd, 18));
  if (link === "nerve") return P((sd) => nervePath(a, b, sd, 18));
  if (link === "spine") return P((sd) => spinePath(a, b, sd, 18));
  if (link === "estela") return P((sd) => routePath(a, b, "curve", sd));
  if (link === "articulado") return P((sd) => mechLinkPath(a, b, sd, 24));
  if (link === "snake") return P((sd) => snakeLinkPath(a, b, sd, 0, true, 24));
  if (link === "transformer") return P((sd) => transformerLinkPath(a, b, sd, 0, true, 24));
  if (link === "pellets") return P((sd) => pelletsLinkPath(a, b, sd, 0, true, 24));
  if (link === "ribbon") {
    const rope = reduced ? undefined : rt.ribbons.get(child.id);
    return rope ? rope.pts : P((sd) => ribbonPath(a, b, sd, timeMs, reduced, 20));
  }
  if (link === "chain") {
    const rope = reduced ? undefined : rt.chains.get(child.id);
    return rope ? rope.pts : chainPath(a, b, 20);
  }
  return P((sd) => boltPath(a, b, sd, 12));
}

/* ------------------------------------------------------------------ */
/* Partículas ambientales (polen / luciérnagas; presupuesto ≤ 120)     */
/* ------------------------------------------------------------------ */

function drawParticles(
  ctx: CanvasRenderingContext2D,
  map: EnramadaMap,
  timeMs: number,
  theme: EnramadaTheme,
  reduced: boolean,
  budget: number,
): void {
  const wldP = worldOfTheme(theme.name);
  if (wldP) {
    drawWorldParticles(ctx, map, timeMs, theme, reduced, budget);
    return;
  }
  const root = rootOf(map);
  const w = 1700, h = 990;
  const t = reduced ? 0 : timeMs;
  const ambient = Math.min(clamp(map.nodes.length * 5 + 16, 18, 76), Math.max(0, budget));
  if (ambient <= 0) return;
  const cx = root?.x ?? 800, cy = root?.y ?? 450;

  if (theme.particleKind === "cobre") {
    /* ascuas y chispas que suben lentamente */
    const rnd = mulberry32((map.seed ^ 0xc0b4e5) >>> 0);
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    for (let i = 0; i < ambient; i++) {
      const bx = rnd() * w;
      const speed = 0.5 + rnd() * 1.2;
      const phase = rnd() * TAU;
      const size = 0.9 + rnd() * 1.5;
      const seedY = rnd();
      const u = fract(t * 0.000055 * speed + seedY);
      const x = cx - w / 2 + (((bx + Math.sin(t * 0.0008 * speed + phase) * 30) % w) + w) % w;
      const y = cy + h / 2 - u * h + Math.sin(t * 0.0011 * speed + phase) * 16;
      const fade = Math.sin(Math.min(1, Math.max(0, u)) * Math.PI);
      const flick = 0.6 + 0.4 * Math.sin(t * 0.006 * speed + phase * 5);
      const alpha = Math.max(0, fade * flick * 0.72);
      if (alpha < 0.035) continue;
      drawGlowDot(ctx, { x, y }, size * 0.85, "#fff3dc", i % 3 === 0 ? theme.firefly : theme.pollen, alpha);
    }
    ctx.restore();
    return;
  }

  if (theme.particleKind === "neon") {
    /* líneas de escaneo tenues (≤ 7) + motas de luz cian/magenta */
    const rnd = mulberry32((map.seed ^ 0xae04) >>> 0);
    ctx.save();
    const lines = Math.min(7, ambient);
    for (let i = 0; i < lines; i++) {
      const y = cy - h / 2 + ((((i * (h / 7)) + t * 0.012 * (1 + (i % 3))) % h) + h) % h;
      const a = 0.035 + 0.03 * (0.5 + 0.5 * Math.sin(t * 0.0012 + i * 1.7));
      ctx.fillStyle = theme.accent;
      ctx.globalAlpha = Math.max(0, a);
      ctx.fillRect(cx - w / 2, y, w, 2);
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "lighter";
    const dots = Math.max(0, ambient - lines);
    for (let i = 0; i < dots; i++) {
      const bx = rnd() * w, by = rnd() * h;
      const speed = 0.5 + rnd() * 0.9;
      const phase = rnd() * TAU;
      const size = 0.8 + rnd() * 1.1;
      const x = cx - w / 2 + ((((bx + t * 0.005 * speed) % w) + w) % w);
      const y = cy - h / 2 + ((((by - t * 0.004 * speed) % h) + h) % h);
      const blink = 0.5 + 0.5 * Math.sin(t * 0.002 * speed + phase * 3.1);
      const alpha = 0.12 + 0.42 * blink;
      drawGlowDot(ctx, { x, y }, size, "#ffffff", i % 4 === 0 ? theme.firefly : theme.pollen, alpha);
    }
    ctx.restore();
    return;
  }

  if (theme.particleKind === "aurora") {
    /* cortinas de aurora: columnas de luz ondulantes + motas verdes/violeta */
    const rnd = mulberry32((map.seed ^ 0xa0a0a) >>> 0);
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    const curtains = 4;
    for (let c = 0; c < curtains; c++) {
      const baseX = cx - w / 2 + ((c + 0.5 + (rnd() - 0.5) * 0.5) / curtains) * w;
      const width = 120 + rnd() * 120;
      const phase = rnd() * TAU;
      const speed = 0.00022 + rnd() * 0.00022;
      const hue = c % 2 === 0 ? theme.pollen : theme.firefly;
      for (let s = 0; s < 5; s++) {
        const sway = Math.sin(t * speed + phase + s * 0.6) * 46;
        const x = baseX + (s - 2) * width * 0.24 + sway;
        const hgt = h * (0.62 + 0.16 * Math.sin(t * speed * 1.7 + phase + s));
        const g = ctx.createLinearGradient(0, cy - h / 2, 0, cy - h / 2 + hgt);
        g.addColorStop(0, "rgba(0,0,0,0)");
        g.addColorStop(0.35, hue);
        g.addColorStop(1, "rgba(0,0,0,0)");
        ctx.globalAlpha = 0.055 + 0.03 * (0.5 + 0.5 * Math.sin(t * 0.0009 + c * 1.3 + s));
        ctx.fillStyle = g;
        ctx.fillRect(x, cy - h / 2, width * 0.16, hgt);
      }
    }
    const dots = Math.min(ambient, 40);
    for (let i = 0; i < dots; i++) {
      const bx = rnd() * w, by = rnd() * h;
      const speed = 0.5 + rnd() * 0.9;
      const phase = rnd() * TAU;
      const size = 0.8 + rnd() * 1.2;
      const x = cx - w / 2 + (((bx + Math.sin(t * 0.0006 * speed + phase) * 30) % w) + w) % w;
      const y = cy - h / 2 + ((((by - t * 0.004 * speed) % h) + h) % h);
      const blink = 0.5 + 0.5 * Math.sin(t * 0.0019 * speed + phase * 3.1);
      drawGlowDot(ctx, { x, y }, size, "#ffffff", i % 3 === 0 ? theme.firefly : theme.pollen, 0.14 + 0.5 * blink);
    }
    ctx.restore();
    return;
  }

  if (theme.particleKind === "plasma") {
    /* ascuas de plasma ascendentes + ondas de calor tenues */
    const rnd = mulberry32((map.seed ^ 0x91a5) >>> 0);
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    for (let i = 0; i < ambient; i++) {
      const bx = rnd() * w;
      const speed = 0.6 + rnd() * 1.4;
      const phase = rnd() * TAU;
      const size = 0.8 + rnd() * 1.6;
      const seedY = rnd();
      const u = fract(t * 0.00006 * speed + seedY);
      const x = cx - w / 2 + (((bx + Math.sin(t * 0.0009 * speed + phase) * 26) % w) + w) % w;
      const y = cy + h / 2 - u * h;
      const fade = Math.sin(Math.min(1, Math.max(0, u)) * Math.PI);
      const flick = 0.65 + 0.35 * Math.sin(t * 0.007 * speed + phase * 4);
      const alpha = Math.max(0, fade * flick * 0.75);
      if (alpha < 0.03) continue;
      drawGlowDot(ctx, { x, y }, size, "#fff4e0", i % 3 === 0 ? theme.firefly : theme.pollen, alpha);
    }
    for (let k = 0; k < 3; k++) {
      const y = cy + Math.sin(t * 0.0007 + k * 2.1) * h * 0.3;
      const g = ctx.createLinearGradient(cx - w / 2, y, cx + w / 2, y);
      g.addColorStop(0, "rgba(0,0,0,0)");
      g.addColorStop(0.5, theme.firefly);
      g.addColorStop(1, "rgba(0,0,0,0)");
      ctx.globalAlpha = 0.05 + 0.03 * Math.sin(t * 0.0012 + k);
      ctx.fillStyle = g;
      ctx.fillRect(cx - w / 2, y, w, 2.5);
    }
    ctx.restore();
    return;
  }

  if (theme.particleKind === "abisal") {
    /* plancton bioluminiscente a la deriva + burbujas que suben */
    const rnd = mulberry32((map.seed ^ 0xab15a1) >>> 0);
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    const dots = Math.min(ambient, 46);
    for (let i = 0; i < dots; i++) {
      const bx = rnd() * w, by = rnd() * h;
      const speed = 0.35 + rnd() * 0.8;
      const phase = rnd() * TAU;
      const size = 0.8 + rnd() * 1.2;
      const x = cx - w / 2 + (((bx + t * 0.003 * speed + Math.sin(t * 0.0007 * speed + phase) * 24) % w) + w) % w;
      const y = cy - h / 2 + (((by + Math.sin(t * 0.0009 * speed + phase) * 22 - t * 0.002 * speed) % h) + h) % h;
      const blink = 0.5 + 0.5 * Math.sin(t * 0.0018 * speed + phase * 3.3);
      drawGlowDot(ctx, { x, y }, size, "#ffffff", i % 4 === 0 ? theme.firefly : theme.pollen, 0.12 + 0.48 * blink);
    }
    const bubbles = Math.min(7, ambient);
    for (let i = 0; i < bubbles; i++) {
      const bx = rnd() * w;
      const speed = 0.5 + rnd() * 0.8;
      const phase = rnd() * TAU;
      const seedY = rnd();
      const r = 4 + rnd() * 7;
      const u = fract(t * 0.000045 * speed + seedY);
      const x = cx - w / 2 + (((bx + Math.sin(t * 0.001 * speed + phase) * 18) % w) + w) % w;
      const y = cy + h / 2 - u * h;
      const a = Math.sin(u * Math.PI) * 0.35;
      if (a < 0.03) continue;
      ctx.globalAlpha = a;
      ctx.strokeStyle = theme.pollen;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, TAU);
      ctx.stroke();
      ctx.globalAlpha = a * 0.8;
      ctx.fillStyle = theme.firefly;
      ctx.beginPath();
      ctx.arc(x - r * 0.3, y - r * 0.3, r * 0.22, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
    return;
  }

  if (theme.particleKind === "nebulosa") {
    /* campo de estrellas que titilan + polvo de nebulosa que respira */
    const rnd = mulberry32((map.seed ^ 0x9eb0) >>> 0);
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    for (let i = 0; i < ambient; i++) {
      const bx = rnd() * w, by = rnd() * h;
      const speed = 0.6 + rnd() * 1.2;
      const phase = rnd() * TAU;
      const size = 0.6 + rnd() * 1.1;
      const x = cx - w / 2 + (((bx + Math.sin(t * 0.0002 * speed + phase) * 10) % w) + w) % w;
      const y = cy - h / 2 + (((by + Math.cos(t * 0.00018 * speed + phase) * 8) % h) + h) % h;
      const twinkle = 0.25 + 0.75 * Math.pow(0.5 + 0.5 * Math.sin(t * 0.0024 * speed + phase * 4), 2);
      drawGlowDot(ctx, { x, y }, size, "#ffffff", i % 5 === 0 ? theme.firefly : theme.pollen, twinkle);
      if (i % 11 === 0) {
        const s = size * 5;
        ctx.globalAlpha = twinkle * 0.5;
        ctx.strokeStyle = theme.pollen;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(x - s, y);
        ctx.lineTo(x + s, y);
        ctx.moveTo(x, y - s);
        ctx.lineTo(x, y + s);
        ctx.stroke();
      }
    }
    for (let k = 0; k < 3; k++) {
      const bx = rnd() * w, by = rnd() * h;
      const x = cx - w / 2 + bx, y = cy - h / 2 + by;
      const r = 120 + rnd() * 120;
      const breath = 0.5 + 0.5 * Math.sin(t * 0.00035 + k * 1.9);
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, k % 2 === 0 ? theme.firefly : theme.pollen);
      g.addColorStop(1, "rgba(0,0,0,0)");
      ctx.globalAlpha = 0.05 + 0.04 * breath;
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
    return;
  }

  if (theme.particleKind === "solaris") {
    /* viento solar: estelas doradas en diagonal + chispas */
    const rnd = mulberry32((map.seed ^ 0x501a) >>> 0);
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    const streaks = Math.min(ambient, 34);
    for (let i = 0; i < streaks; i++) {
      const phase = rnd();
      const speed = 0.4 + rnd() * 0.9;
      const len = 26 + rnd() * 70;
      const size = 0.7 + rnd() * 1.2;
      const u = fract(t * 0.00005 * speed + phase);
      const x = cx - w / 2 + u * w;
      const y = cy + h / 2 - u * h * 0.85 - phase * h * 0.2;
      const a = Math.sin(u * Math.PI) * 0.5;
      if (a < 0.03) continue;
      const g = ctx.createLinearGradient(x, y, x - len, y + len * 0.85);
      g.addColorStop(0, theme.pollen);
      g.addColorStop(1, "rgba(0,0,0,0)");
      ctx.globalAlpha = a;
      ctx.strokeStyle = g;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x - len, y + len * 0.85);
      ctx.stroke();
      if (i % 3 === 0) drawGlowDot(ctx, { x, y }, size, "#ffffff", theme.pollen, a);
    }
    ctx.restore();
    return;
  }

  if (theme.particleKind === "espectro") {
    /* jirones espectrales que se elevan + motas verde fantasma */
    const rnd = mulberry32((map.seed ^ 0xe5b0) >>> 0);
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    const wisps = 5;
    for (let k = 0; k < wisps; k++) {
      const bx = cx - w / 2 + ((k + 0.5) / wisps + (rnd() - 0.5) * 0.2) * w;
      const phase = rnd() * TAU;
      const speed = 0.00018 + rnd() * 0.00018;
      const riseSpeed = 0.6 + rnd() * 0.6;
      const rise = ((t * 0.000035 * riseSpeed + rnd()) % 1) * h;
      const y0 = cy + h / 2 - rise;
      const amp = 26 + rnd() * 28;
      ctx.globalAlpha = 0.16 + 0.08 * Math.sin(t * 0.0011 + phase);
      ctx.strokeStyle = k % 2 === 0 ? theme.pollen : theme.firefly;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(bx - amp, y0);
      ctx.quadraticCurveTo(bx, y0 - 46 - Math.sin(t * speed + phase) * 20, bx + amp, y0 - 8);
      ctx.stroke();
    }
    const dots = Math.min(ambient, 36);
    for (let i = 0; i < dots; i++) {
      const bx = rnd() * w, by = rnd() * h;
      const speed = 0.4 + rnd() * 0.8;
      const phase = rnd() * TAU;
      const size = 0.8 + rnd() * 1.2;
      const x = cx - w / 2 + (((bx + Math.sin(t * 0.0008 * speed + phase) * 28) % w) + w) % w;
      const y = cy - h / 2 + (((by - t * 0.005 * speed) % h) + h) % h;
      const blink = 0.5 + 0.5 * Math.sin(t * 0.0016 * speed + phase * 2.9);
      drawGlowDot(ctx, { x, y }, size, "#eafff6", i % 4 === 0 ? theme.firefly : theme.pollen, 0.12 + 0.42 * blink);
    }
    ctx.restore();
    return;
  }

  if (theme.particleKind === "tormenta") {
    /* lluvia eléctrica en diagonal + chispas ácidas intermitentes */
    const rnd = mulberry32((map.seed ^ 0x570a) >>> 0);
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    const drops = Math.min(ambient, 52);
    for (let i = 0; i < drops; i++) {
      const bx = rnd() * w;
      const speed = 1.2 + rnd() * 1.8;
      const phase = rnd() * TAU;
      const len = 12 + rnd() * 22;
      const u = fract(t * 0.00016 * speed + rnd());
      const x = cx - w / 2 + (((bx - u * 220) % w) + w) % w;
      const y = cy - h / 2 + (((u * h) % h) + h) % h;
      const flick = 0.35 + 0.65 * Math.pow(0.5 + 0.5 * Math.sin(t * 0.004 * speed + phase), 3);
      ctx.globalAlpha = 0.12 + 0.3 * flick;
      ctx.strokeStyle = i % 6 === 0 ? theme.firefly : theme.pollen;
      ctx.lineWidth = i % 6 === 0 ? 1.8 : 1.1;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x - len * 0.42, y + len);
      ctx.stroke();
    }
    const sparks = Math.min(10, Math.max(4, ambient >> 2));
    for (let i = 0; i < sparks; i++) {
      const bx = rnd() * w, by = rnd() * h;
      const phase = rnd() * TAU;
      const flick = Math.max(0, Math.sin(t * 0.0045 + phase * 5) - 0.72) / 0.28;
      if (flick < 0.08) continue;
      const x = cx - w / 2 + bx, y = cy - h / 2 + by;
      drawGlowDot(ctx, { x, y }, 1.4 + flick * 1.2, "#ffffff", theme.firefly, flick * 0.9);
    }
    ctx.restore();
    return;
  }

  if (theme.particleKind === "prisma") {
    /* destellos holográficos cian/rosa/lima en cruz */
    const rnd = mulberry32((map.seed ^ 0x9a15) >>> 0);
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    const tints = [theme.pollen, theme.firefly, theme.vineStemHi] as const;
    for (let i = 0; i < ambient; i++) {
      const bx = rnd() * w, by = rnd() * h;
      const speed = 0.5 + rnd() * 0.9;
      const phase = rnd() * TAU;
      const size = 0.8 + rnd() * 1.4;
      const x = cx - w / 2 + ((((bx + Math.sin(t * 0.0006 * speed + phase) * 24 + t * 0.004 * speed) % w) + w) % w);
      const y = cy - h / 2 + ((((by + Math.cos(t * 0.0005 * speed + phase) * 18 - t * 0.003 * speed) % h) + h) % h);
      const blink = 0.5 + 0.5 * Math.sin(t * 0.0022 * speed + phase * 3.3);
      const col = tints[i % tints.length];
      drawGlowDot(ctx, { x, y }, size, "#ffffff", col, 0.15 + 0.55 * blink);
      if (i % 5 === 0) {
        const s = size * (4.5 + 2.5 * blink);
        ctx.globalAlpha = 0.35 + 0.35 * blink;
        ctx.strokeStyle = col;
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(x - s, y);
        ctx.lineTo(x + s, y);
        ctx.moveTo(x, y - s);
        ctx.lineTo(x, y + s);
        ctx.stroke();
      }
    }
    ctx.restore();
    return;
  }

  if (theme.particleKind === "tinta") {
    /* motas de tinta/papel que caen con vaivén (sin glow) */
    const rnd = mulberry32((map.seed ^ 0x717a) >>> 0);
    ctx.save();
    for (let i = 0; i < ambient; i++) {
      const bx = rnd() * w;
      const speed = 0.35 + rnd() * 0.7;
      const phase = rnd() * TAU;
      const size = 0.9 + rnd() * 1.6;
      const seedY = rnd();
      const u = fract(t * 0.00004 * speed + seedY);
      const x = cx - w / 2 + ((((bx + Math.sin(t * 0.0006 * speed + phase) * 26 + t * 0.002 * speed) % w) + w) % w);
      const y = cy - h / 2 + u * h;
      const fade = Math.sin(Math.min(1, Math.max(0, u)) * Math.PI);
      const alpha = Math.max(0, fade * (i % 5 === 0 ? 0.42 : 0.22));
      if (alpha < 0.03) continue;
      ctx.globalAlpha = alpha;
      ctx.fillStyle = i % 5 === 0 ? theme.firefly : theme.pollen;
      ctx.beginPath();
      ctx.ellipse(x, y, size * (1 + (i % 3) * 0.25), size * 0.72, phase, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
    return;
  }

  if (theme.particleKind === "pizarra") {
    /* polvo de tiza suspendido y alguna mota más brillante */
    const rnd = mulberry32((map.seed ^ 0x912a) >>> 0);
    ctx.save();
    for (let i = 0; i < ambient; i++) {
      const bx = rnd() * w, by = rnd() * h;
      const speed = 0.3 + rnd() * 0.8;
      const phase = rnd() * TAU;
      const size = 0.8 + rnd() * 1.5;
      const x = cx - w / 2 + ((((bx + t * 0.0045 * speed + Math.sin(t * 0.0005 * speed + phase) * 20) % w) + w) % w);
      const y = cy - h / 2 + ((((by + Math.sin(t * 0.0007 * speed + phase) * 14) % h) + h) % h);
      const blink = 0.5 + 0.5 * Math.sin(t * 0.0013 * speed + phase * 2.7);
      const alpha = 0.06 + 0.2 * blink;
      if (i % 6 === 0) {
        drawGlowDot(ctx, { x, y }, size * 0.8, "#ffffff", theme.firefly, alpha * 1.5);
      } else {
        ctx.globalAlpha = alpha;
        ctx.fillStyle = theme.pollen;
        ctx.beginPath();
        ctx.arc(x, y, size, 0, TAU);
        ctx.fill();
      }
    }
    ctx.restore();
    return;
  }

  /* bosque (clásico): polen dorado + luciérnagas */
  const rnd = mulberry32((map.seed ^ 0xbee5f00d) >>> 0);
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  for (let i = 0; i < ambient; i++) {
    const bx = rnd() * w, by = rnd() * h;
    const speed = 0.6 + rnd() * 1.1;
    const phase = rnd() * TAU;
    const isFly = rnd() < 0.24;
    const size = isFly ? 1.9 + rnd() * 1.1 : 0.9 + rnd() * 1.3;
    const x = cx - w / 2 + ((((bx + t * 0.007 * speed + Math.sin(t * 0.00042 * speed + phase) * 42) % w) + w) % w);
    const y = cy - h / 2 + ((((by - t * 0.0045 * speed + Math.cos(t * 0.0005 * speed + phase) * 24) % h) + h) % h);
    const blink = 0.5 + 0.5 * Math.sin(t * 0.0017 * speed + phase * 3.1);
    const alpha = (isFly ? 0.18 + 0.62 * blink : 0.14 + 0.34 * blink);
    if (isFly) {
      const g = ctx.createRadialGradient(x, y, 0, x, y, size * 7);
      g.addColorStop(0, `rgba(255,255,235,${(alpha * 0.9).toFixed(3)})`);
      g.addColorStop(0.3, `rgba(232,255,154,${(alpha * 0.55).toFixed(3)})`);
      g.addColorStop(1, "rgba(180,230,90,0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, size * 7, 0, TAU);
      ctx.fill();
    } else {
      ctx.fillStyle = `rgba(255,214,144,${alpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(x, y, size, 0, TAU);
      ctx.fill();
    }
  }
  ctx.restore();
}

/* ------------------------------------------------------------------ */
/* Texto y nodos híbridos                                              */
/* ------------------------------------------------------------------ */

function roundRectPath(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  const rr = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

/** Recorta dejando visible sólo el exterior del rectángulo redondeado interior
 *  (anillo entre el rectángulo exterior y el hueco redondeado). */
function clipOutsideRoundRectPath(
  ctx: CanvasRenderingContext2D,
  ox: number,
  oy: number,
  ow: number,
  oh: number,
  ix: number,
  iy: number,
  iw: number,
  ih: number,
  ir: number,
): void {
  const r = Math.max(0, Math.min(ir, iw / 2, ih / 2));
  ctx.beginPath();
  ctx.rect(ox, oy, ow, oh);
  ctx.moveTo(ix + r, iy);
  ctx.arcTo(ix + iw, iy, ix + iw, iy + ih, r);
  ctx.arcTo(ix + iw, iy + ih, ix, iy + ih, r);
  ctx.arcTo(ix, iy + ih, ix, iy, r);
  ctx.arcTo(ix, iy, ix + iw, iy, r);
  ctx.closePath();
  ctx.clip("evenodd");
}

const FONT_STACK = withCjkFonts('"Segoe UI", system-ui, -apple-system, "Helvetica Neue", Arial, sans-serif');

/** Recorta un texto con «…» para que quepa en `maxW` con la fuente actual del ctx. */
function fitEllipsisText(ctx: CanvasRenderingContext2D, text: string, maxW: number): string {
  if (!(maxW > 0) || ctx.measureText(text).width <= maxW) return text;
  let lo = 0;
  let hi = text.length;
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2);
    if (ctx.measureText(text.slice(0, mid) + "…").width <= maxW) lo = mid;
    else hi = mid - 1;
  }
  return lo <= 0 ? "…" : text.slice(0, lo).trimEnd() + "…";
}

/** Píldora oscura con borde/acento: etiquetas del arrastre ordenado (número
 *  destino del fantasma y chip «Hijo de …»). `cy` es su centro vertical y
 *  `maxTextW` recorta títulos largos con «…». Devuelve la caja dibujada. */
function drawDropPill(
  ctx: CanvasRenderingContext2D,
  text: string,
  cx: number,
  cy: number,
  style: {
    font: string;
    height: number;
    accent: string;
    textColor: string;
    padX?: number;
    minW?: number;
    glow?: number;
    fill?: string;
    maxTextW?: number;
    lineWidth?: number;
  },
): { x: number; y: number; w: number; h: number } {
  const padX = style.padX ?? 8;
  ctx.save();
  ctx.font = style.font;
  const shown = style.maxTextW ? fitEllipsisText(ctx, text, style.maxTextW) : text;
  const tw = ctx.measureText(shown).width;
  const w = Math.max(style.minW ?? 24, tw + padX * 2);
  const h = style.height;
  const x = cx - w / 2;
  const y = cy - h / 2;
  ctx.fillStyle = style.fill ?? "rgba(8,6,5,0.9)";
  ctx.strokeStyle = style.accent;
  ctx.lineWidth = style.lineWidth ?? 1.6;
  ctx.shadowColor = style.accent;
  ctx.shadowBlur = style.glow ?? 12;
  roundRectPath(ctx, x, y, w, h, h / 2);
  ctx.fill();
  ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.fillStyle = style.textColor;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(shown, cx, cy + 0.5);
  ctx.restore();
  return { x, y, w, h };
}

/** Tipografía del mundo temático activo (o la del sistema para temas clásicos). */
function fontStackFor(theme: EnramadaTheme, body = false): string {
  const w = worldOfTheme(theme.name);
  if (!w) return FONT_STACK;
  const f = WORLD_FONT[w];
  return withCjkFonts(body ? f.body : f.display);
}

interface WrapResult {
  lines: string[];
  truncated: boolean;
  /** Alguna palabra no cabe entera en `maxWidth` (solo si no se permite partir). */
  overflow?: boolean;
}

/**
 * Parte el texto en líneas. Por defecto NUNCA parte una palabra por la mitad:
 * si una palabra no cabe en el ancho, devuelve `overflow: true` para que el
 * auto-ajuste reduzca la fuente o ensanche en vez de deformar letras
 * («Marketin / g genera»). `breakLongWords` queda solo para casos extremos
 * de notas donde se prefiera partir antes que perder texto.
 */
export function wrapLinesEx(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number,
  breakLongWords = false,
): WrapResult {
  const src = String(text ?? "").replace(/\r\n?/g, "\n");
  const limit = Math.max(1, Math.floor(maxLines));
  const overflowRef = { v: false };
  const wrapParagraph = (paragraph: string): string[] => {
    const rawWords = paragraph.replace(/\s+/g, " ").trim().split(" ").filter(Boolean);
    if (rawWords.length === 0) return [];
    const words: string[] = [];
    for (const w of rawWords) {
      if (maxWidth <= 1 || ctx.measureText(w).width <= maxWidth) {
        words.push(w);
        continue;
      }
      if (!breakLongWords) {
        overflowRef.v = true;
        words.push(w);
        continue;
      }
      let rest = w;
      while (rest.length > 0) {
        let n = rest.length;
        while (n > 1 && ctx.measureText(rest.slice(0, n)).width > maxWidth) n--;
        words.push(rest.slice(0, n));
        rest = rest.slice(n);
      }
    }
    const out: string[] = [];
    let cur = "";
    for (const word of words) {
      const candidate = cur ? `${cur} ${word}` : word;
      if (!cur || ctx.measureText(candidate).width <= maxWidth) {
        cur = candidate;
        continue;
      }
      out.push(cur);
      cur = word;
    }
    if (cur) out.push(cur);
    return out;
  };
  const clipLast = (line: string): string => {
    if (ctx.measureText(`${line}…`).width <= maxWidth) return `${line}…`;
    const parts = line.split(" ").filter(Boolean);
    while (parts.length > 1 && ctx.measureText(`${parts.join(" ")}…`).width > maxWidth) parts.pop();
    const out = `${parts.join(" ")}…`;
    if (ctx.measureText(out).width <= maxWidth) return out;
    if (breakLongWords) {
      let last = parts[0] ?? line;
      while (last.length > 1 && ctx.measureText(`${last}…`).width > maxWidth) last = last.slice(0, -1);
      return `${last.replace(/[\s.,;:]+$/, "")}…`;
    }
    return "…";
  };

  /* Sin saltos explícitos: mismo camino y resultado que siempre (una línea de
   * palabras que se ajusta al ancho). Con `\n`: cada párrafo es una línea dura
   * que puede a su vez partirse por palabras; las líneas en blanco explícitas
   * se conservan (p. ej. un título con `Mayús+Enter` dos veces). */
  if (!src.includes("\n")) {
    const rawWords = src.replace(/\s+/g, " ").trim().split(" ").filter(Boolean);
    if (rawWords.length === 0) return { lines: [], truncated: false };
    const all = wrapParagraph(src);
    if (all.length === 0) return { lines: [], truncated: false };
    if (all.length > limit) {
      const kept = all.slice(0, limit);
      kept[kept.length - 1] = clipLast(kept[kept.length - 1]);
      return { lines: kept, truncated: true, overflow: overflowRef.v };
    }
    return { lines: all, truncated: false, overflow: overflowRef.v };
  }
  const paragraphs = src.split("\n");
  let anyWord = false;
  for (const p of paragraphs) if (p.trim() !== "") { anyWord = true; break; }
  if (!anyWord) return { lines: [], truncated: false };
  const rawLines: string[] = [];
  for (const p of paragraphs) {
    const wrapped = wrapParagraph(p);
    if (wrapped.length === 0) {
      /* Párrafo vacío: línea en blanco real (salvo el último si no hay nada
       * detrás; el texto llega saneado o en edición). */
      rawLines.push("");
      continue;
    }
    for (const ln of wrapped) rawLines.push(ln);
  }
  if (rawLines.length > limit) {
    const kept = rawLines.slice(0, limit);
    kept[kept.length - 1] = clipLast(kept[kept.length - 1]);
    return { lines: kept, truncated: true, overflow: overflowRef.v };
  }
  return { lines: rawLines, truncated: false, overflow: overflowRef.v };
}

/* --- Ajuste automático de título (auto-fit + más líneas; elipsis solo en textos enormes) --- */
/** Topes de crecimiento tipográfico por ALTO de caja (respecto al tamaño base):
 *  el título puede crecer hasta 2× y la nota hasta 1.75× al agrandar el nodo
 *  verticalmente (el auto-fit sigue bajando si no cabe en el ancho disponible). */
export const NODE_TITLE_MAX_GROW = 2;
export const NODE_NOTE_MAX_GROW = 1.75;
/** Con notas más largas que esto, el alto extra de la caja se dedica a mostrar
 *  más líneas (hasta ENRAMADA_NOTE_MAX_LINES) en vez de agrandar la letra. */
export const NODE_NOTE_GROW_LIMIT_CHARS = 220;

/** Factor de crecimiento (1..maxGrow) del texto según el alto real de la caja
 *  frente a su alto automático: en Auto (o al encoger) = 1 (comportamiento
 *  histórico intacto); al agrandar verticalmente crece de forma proporcional.
 *  Con notas largas no crece: prioriza mostrar el texto completo. */
function nodeTextGrow(node: EnramadaNode, isRoot: boolean, box: { h: number }, maxGrow: number): number {
  const autoH = enramadaAutoBoxHeight(node, isRoot);
  if (!(autoH > 0) || !(box.h > 0)) return 1;
  const noteLen = typeof node.note === "string" ? node.note.replace(/\s+/g, " ").trim().length : 0;
  if (noteLen > NODE_NOTE_GROW_LIMIT_CHARS) return 1;
  return Math.max(1, Math.min(maxGrow, box.h / autoH));
}

interface TitleFit {
  lines: string[];
  fontSize: number;
  lineH: number;
  maxW: number;
  truncated: boolean;
}

export interface FitTitleOpts {
  keyPrefix: string;
  text: string;
  baseSize: number;
  minSize: number;
  maxLines: number;
  maxH: number;
  font: string;
  weight: number;
  lineHFor: (size: number) => number;
  /** Ancho disponible por número de líneas (pod redondo) o fijo (plato). */
  maxWFor: (lineCount: number, lineH: number) => number;
}

/* Caché por contexto (WeakMap): dos ctx distintos miden exactamente lo mismo y
 * una capa/canvas liberado se lleva su caché; no hay estado global compartido. */
const titleFitCaches = new WeakMap<CanvasRenderingContext2D, Map<string, TitleFit>>();
const TITLE_FIT_CACHE_MAX = 2048;

function fitCacheOf(ctx: CanvasRenderingContext2D): Map<string, TitleFit> {
  let map = titleFitCaches.get(ctx);
  if (!map) {
    map = new Map();
    titleFitCaches.set(ctx, map);
  }
  return map;
}

/* --- Ajuste de la nota de placa (auto-fit) con caché por contexto ----------
 * Antes se probaba un tamaño de fuente tras otro (midiendo cada palabra con
 * `measureText`) en CADA frame y para CADA nodo con nota: en Presentar (texto
 * vectorial por frame, mapa grande) eran miles de medidas por frame. El
 * resultado sólo depende de (fuente, texto, ancho, alto disponible), así que
 * se cachea por contexto igual que el título. */
interface NoteFit {
  lines: string[];
  size: number;
  lineH: number;
}
const noteFitCaches = new WeakMap<CanvasRenderingContext2D, Map<string, NoteFit>>();
const NOTE_FIT_CACHE_MAX = 2048;
export function fitNote(
  ctx: CanvasRenderingContext2D,
  familyBody: string,
  noteText: string,
  maxW: number,
  remH: number,
  noteSize: number,
  /* Alturas de línea históricas: (tamaño + 3.1) en el rango cómodo y
   * (tamaño + 2.7) en el rango de emergencia; el orden de intentos no cambia. */
): NoteFit {
  let cache = noteFitCaches.get(ctx);
  if (!cache) {
    cache = new Map();
    noteFitCaches.set(ctx, cache);
  }
  const key = `${familyBody}|${maxW}|${remH}|${noteSize}|${noteText}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const test = (sz: number, lh: number): string[] | null => {
    const maxL = Math.min(ENRAMADA_NOTE_MAX_LINES, Math.max(1, Math.floor(remH / lh)));
    /* Fijar la fuente ANTES de medir: si el título vino de caché, ctx.font
     * podía quedar con un tamaño viejo y las líneas se salían de la tarjeta. */
    ctx.font = `400 ${sz}px ${familyBody}`;
    const wrap = wrapLinesEx(ctx, noteText, maxW, maxL, false);
    if (!wrap.truncated && !wrap.overflow && wrap.lines.length > 0 && wrap.lines.length * lh <= remH + 0.01) return wrap.lines;
    return null;
  };
  let out: NoteFit | null = null;
  for (let sz = noteSize; sz >= 7.2 - 0.001; sz -= 0.4) {
    const lh = sz + 3.1;
    const lines = test(sz, lh);
    if (lines) {
      out = { lines, size: sz, lineH: lh };
      break;
    }
  }
  if (!out) {
    for (let sz = 7.2; sz >= 4.6 - 0.001; sz -= 0.4) {
      const lh = sz + 2.7;
      const lines = test(sz, lh);
      if (lines) {
        out = { lines, size: sz, lineH: lh };
        break;
      }
    }
  }
  if (!out) {
    const size = 7.2;
    const lineH = size + 2.7;
    const maxL = Math.min(ENRAMADA_NOTE_MAX_LINES, Math.max(1, Math.floor(remH / lineH)));
    ctx.font = `400 ${size}px ${familyBody}`;
    const wrapped = wrapLinesEx(ctx, noteText, maxW, maxL, false).lines;
    /* Último recurso: una palabra gigantesca que no cabe ni al tamaño mínimo
     * se recorta con elipsis (nunca desborda la caja). */
    const lines = wrapped.map((ln) => (ctx.measureText(ln).width > maxW + 0.75 ? fitCanvasText(ctx, ln, maxW) : ln));
    out = { lines, size, lineH };
  }
  if (cache.size >= NOTE_FIT_CACHE_MAX) cache.clear();
  cache.set(key, out);
  return out;
}

export function fitTitle(ctx: CanvasRenderingContext2D, o: FitTitleOpts): TitleFit {
  const cache = fitCacheOf(ctx);
  const key = [o.keyPrefix, o.weight, o.font, o.baseSize, o.minSize, o.maxLines, Math.round(o.maxH * 10) / 10, o.text].join("|");
  const hit = cache.get(key);
  if (hit) return hit;
  let out: TitleFit | null = null;
  const trySize = (size: number, allowTruncated = false): TitleFit | null => {
    const lineH = o.lineHFor(size);
    ctx.font = `${o.weight} ${size}px ${o.font}`;
    for (let n = 1; n <= o.maxLines; n++) {
      const blockH = n * lineH;
      if (blockH > o.maxH + 0.01) break;
      const w = o.maxWFor(n, lineH);
      if (w < 22) continue;
      const wrap = wrapLinesEx(ctx, o.text, w, n, false);
      /* Nunca partir una palabra por la mitad: si una palabra no cabe entera,
       * se prueba una fuente menor o se trunca por palabras completas. */
      if (wrap.lines.length === 0) continue;
      if ((wrap.truncated || wrap.overflow) && !allowTruncated) continue;
      let widest = 0;
      for (const ln of wrap.lines) widest = Math.max(widest, ctx.measureText(ln).width);
      if (widest > w + 0.75) {
        if (!allowTruncated) continue;
        /* Último recurso: se recorta la palabra completa con elipsis. */
        const fixed = wrap.lines.map((ln) => (ctx.measureText(ln).width > w + 0.75 ? "…" : ln));
        return { lines: fixed, fontSize: size, lineH, maxW: w, truncated: true };
      }
      return { lines: wrap.lines, fontSize: size, lineH, maxW: w, truncated: wrap.truncated };
    }
    return null;
  };
  for (let size = o.baseSize; size >= o.minSize - 0.001; size -= 0.5) {
    out = trySize(size);
    if (out) break;
  }
  if (!out) {
    /* Reducción extra (por debajo del mínimo cómodo) antes que partir letras. */
    for (let size = Math.max(4.5, o.minSize - 0.5); size >= 4.5 - 0.001; size -= 0.5) {
      out = trySize(size);
      if (out) break;
    }
  }
  if (!out) {
    out = trySize(4.5, true) ?? trySize(o.minSize, true) ?? {
      lines: [o.text.trim().slice(0, 1) + "…"],
      fontSize: 4.5,
      lineH: o.lineHFor(4.5),
      maxW: 22,
      truncated: true,
    };
  }
  if (cache.size >= TITLE_FIT_CACHE_MAX) cache.clear();
  cache.set(key, out);
  return out;
}

function drawFitLines(
  ctx: CanvasRenderingContext2D,
  fit: TitleFit,
  o: { x: number; top: number; align: "center" | "left"; weight: number; font: string; color: string; halo: string; haloW?: number },
): number {
  ctx.save();
  ctx.font = `${o.weight} ${fit.fontSize}px ${o.font}`;
  ctx.textBaseline = "middle";
  ctx.textAlign = o.align === "center" ? "center" : "left";
  ctx.lineJoin = "round";
  for (let i = 0; i < fit.lines.length; i++) {
    const y = o.top + fit.lineH / 2 + i * fit.lineH;
    if (o.haloW !== 0) {
      ctx.strokeStyle = o.halo;
      ctx.lineWidth = o.haloW ?? 4;
      ctx.strokeText(fit.lines[i], o.x, y);
    }
    ctx.fillStyle = o.color;
    ctx.fillText(fit.lines[i], o.x, y);
  }
  ctx.restore();
  return o.top + fit.lines.length * fit.lineH;
}

/* ------------------------------------------------------------------ */
/* Imágenes embebidas, marcas, color y tareas por nodo (F2)            */
/* ------------------------------------------------------------------ */

interface CachedImage {
  status: "loading" | "ok" | "error";
  img?: HTMLImageElement;
}


const ENRAMADA_ASSET_TIMEOUT_MS = 6000;
const ENRAMADA_PRELOAD_TIMEOUT_MS = 8000;

const enramadaImageCache = new Map<string, CachedImage>();
const enramadaImageWaiters = new Map<string, Array<() => void>>();

function flushImageWaiters(src: string): void {
  const list = enramadaImageWaiters.get(src);
  enramadaImageWaiters.delete(src);
  if (!list) return;
  for (const fn of list) {
    try {
      fn();
    } catch {
      // un oyente roto no debe romper la carga de los demás
    }
  }
}

/** Tope de imágenes decodificadas en caché (memoria estable con muchas pestañas). */
const ENRAMADA_IMAGE_CACHE_MAX = 64;

/** Pide cargar una imagen embebida (data URL); `onSettled` avisa al acabar. */
function ensureImage(src: string | undefined, onSettled?: () => void): void {
  if (!src) return;
  const hit = enramadaImageCache.get(src);
  if (hit) {
    /* LRU: marcar como recién usada. */
    enramadaImageCache.delete(src);
    enramadaImageCache.set(src, hit);
    if (hit.status === "loading" && onSettled) {
      const list = enramadaImageWaiters.get(src) ?? [];
      list.push(onSettled);
      enramadaImageWaiters.set(src, list);
    }
    return;
  }
  /* LRU acotada: al superar el tope se sueltan las imágenes más viejas ya resueltas. */
  if (enramadaImageCache.size >= ENRAMADA_IMAGE_CACHE_MAX) {
    for (const [key, val] of enramadaImageCache) {
      if (enramadaImageCache.size < ENRAMADA_IMAGE_CACHE_MAX) break;
      if (key === src || val.status === "loading") continue;
      enramadaImageCache.delete(key);
      enramadaImageWaiters.delete(key);
    }
  }
  const entry: CachedImage = { status: "loading" };
  enramadaImageCache.set(src, entry);
  enramadaImageWaiters.set(src, onSettled ? [onSettled] : []);
  if (typeof Image === "undefined") {
    entry.status = "error";
    flushImageWaiters(src);
    return;
  }
  let timer: ReturnType<typeof setTimeout> | null = null;
  const finish = (status: "ok" | "error", img?: HTMLImageElement): void => {
    if (entry.status !== "loading") return;
    if (timer !== null) {
      clearTimeout(timer);
      timer = null;
    }
    entry.status = status;
    if (img) entry.img = img;
    flushImageWaiters(src);
  };
  try {
    const img = new Image();
    img.onload = () => finish("ok", img);
    img.onerror = () => finish("error");
    timer = setTimeout(() => finish("error"), ENRAMADA_ASSET_TIMEOUT_MS);
    img.src = src;
  } catch {
    finish("error");
  }
}

function imageOf(src: string | undefined): HTMLImageElement | null {
  if (!src) return null;
  const hit = enramadaImageCache.get(src);
  return hit && hit.status === "ok" && hit.img ? hit.img : null;
}

/* ------------------------------------------------------------------ */
/* Iconos ilustrados (/iconos): caché propia, pequeña y con tope LRU    */
/* para no competir con las imágenes embebidas de los nodos.           */
/* Los PNG de Fluent se cargan tal cual; los SVG de línea de Isocons    */
/* se tiñen al vuelo (data URL con el trazo claro/oscuro según el tono  */
/* de la superficie) con caché por id+tono.                            */
/* ------------------------------------------------------------------ */

const enramadaIconArtCache = new Map<string, CachedImage>();
const enramadaIconArtWaiters = new Map<string, Array<() => void>>();
/** Texto crudo de los SVG de Isocons ya descargados (id → promesa). */
const enramadaIconArtSvgText = new Map<string, Promise<string | null>>();
/** Tope de iconos decodificados en memoria (256×256 RGBA ≈ 0.25 MB cada uno). */
const ENRAMADA_ICON_ART_CACHE_MAX = 96;

/** Clave de caché: los PNG no dependen del tono; los Isocons sí (id+tono). */
function iconArtCacheKey(id: string, tone: IconArtTone): string {
  return iconArtCollectionOf(id) === "iso" ? `${id}|${tone}` : id;
}

function flushIconArtWaiters(key: string): void {
  const list = enramadaIconArtWaiters.get(key);
  enramadaIconArtWaiters.delete(key);
  if (!list) return;
  for (const fn of list) {
    try {
      fn();
    } catch {
      // un oyente roto no debe romper la carga de los demás
    }
  }
}

/** Descarga (y cachea) el texto SVG de un icono de Isocons; null si falla. */
function fetchIconArtSvgText(id: string): Promise<string | null> {
  const hit = enramadaIconArtSvgText.get(id);
  if (hit) return hit;
  const url = iconArtUrl(id);
  let p: Promise<string | null>;
  if (!url || typeof fetch !== "function") {
    p = Promise.resolve(null);
  } else {
    p = (async (): Promise<string | null> => {
      const ctl = typeof AbortController !== "undefined" ? new AbortController() : null;
      let timer: ReturnType<typeof setTimeout> | null = null;
      let timedOut = false;
      try {
        const timeoutP = new Promise<null>((resolve) => {
          timer = setTimeout(() => {
            timedOut = true;
            try {
              ctl?.abort();
            } catch {
              // nada
            }
            resolve(null);
          }, ENRAMADA_ASSET_TIMEOUT_MS);
        });
        const fetchP = fetch(url, ctl ? { signal: ctl.signal } : undefined)
          .then((res) => (res && res.ok ? res.text() : null))
          .then((text) => (typeof text === "string" && text.includes("<svg") ? text : null))
          .catch(() => null);
        const text = await Promise.race([fetchP, timeoutP]);
        if (timedOut) return null;
        return text;
      } finally {
        if (timer !== null) clearTimeout(timer);
      }
    })();
  }
  p = p.then((text) => {
    if (!text) enramadaIconArtSvgText.delete(id);
    return text;
  });
  enramadaIconArtSvgText.set(id, p);
  return p;
}

/** Pide cargar el icono ilustrado `id` (`coleccion/slug`) para una superficie
 *  `tone` (`dark`/`light`); `onSettled` avisa al acabar. */
function ensureIconArt(id: string | undefined, tone: IconArtTone = "dark", onSettled?: () => void): void {
  if (!id || !isIconArtId(id)) return;
  const key = iconArtCacheKey(id, tone);
  const hit = enramadaIconArtCache.get(key);
  if (hit) {
    enramadaIconArtCache.delete(key);
    enramadaIconArtCache.set(key, hit);
    if (hit.status === "loading" && onSettled) {
      const list = enramadaIconArtWaiters.get(key) ?? [];
      list.push(onSettled);
      enramadaIconArtWaiters.set(key, list);
    }
    return;
  }
  if (enramadaIconArtCache.size >= ENRAMADA_ICON_ART_CACHE_MAX) {
    for (const [k, val] of enramadaIconArtCache) {
      if (enramadaIconArtCache.size < ENRAMADA_ICON_ART_CACHE_MAX) break;
      if (k === key || val.status === "loading") continue;
      enramadaIconArtCache.delete(k);
      enramadaIconArtWaiters.delete(k);
    }
  }
  const entry: CachedImage = { status: "loading" };
  enramadaIconArtCache.set(key, entry);
  enramadaIconArtWaiters.set(key, onSettled ? [onSettled] : []);
  let timer: ReturnType<typeof setTimeout> | null = null;
  let done = false;
  const settle = (ok: boolean, img?: HTMLImageElement): void => {
    if (done) return;
    done = true;
    if (timer !== null) {
      clearTimeout(timer);
      timer = null;
    }
    if (ok && img) {
      entry.status = "ok";
      entry.img = img;
    } else {
      entry.status = "error";
    }
    flushIconArtWaiters(key);
  };
  const fail = (): void => settle(false);
  if (typeof Image === "undefined") {
    fail();
    return;
  }
  timer = setTimeout(fail, ENRAMADA_ASSET_TIMEOUT_MS);
  const loadFrom = (src: string): void => {
    try {
      const img = new Image();
      img.onload = () => settle(true, img);
      img.onerror = () => settle(false);
      img.src = src;
    } catch {
      fail();
    }
  };
  if (iconArtCollectionOf(id) === "iso") {
    fetchIconArtSvgText(id)
      .then((text) => {
        if (!text) {
          fail();
          return;
        }
        loadFrom(iconArtSvgDataUrl(tintIconArtSvg(text, iconArtIsoStrokeFor(tone))));
      })
      .catch(fail);
  } else {
    loadFrom(iconArtUrl(id));
  }
}

function iconArtImageOf(id: string | undefined, tone: IconArtTone = "dark"): HTMLImageElement | null {
  if (!id) return null;
  const hit = enramadaIconArtCache.get(iconArtCacheKey(id, tone));
  return hit && hit.status === "ok" && hit.img ? hit.img : null;
}

/* ------------------------------------------------------------------ */
/* «Trazo a mano»: sprite de la mano con rotulador (tintado por tinta)  */
/* ------------------------------------------------------------------ */

interface TrazoHandEntry {
  status: "idle" | "loading" | "ok" | "error";
  img?: HTMLImageElement;
  waiters: Array<() => void>;
  tinted: Map<string, HTMLCanvasElement>;
}
const trazoHandCache: TrazoHandEntry = { status: "idle", waiters: [], tinted: new Map() };

function flushTrazoHandWaiters(): void {
  const list = trazoHandCache.waiters.splice(0, trazoHandCache.waiters.length);
  for (const fn of list) {
    try {
      fn();
    } catch {
      // un oyente roto no debe romper la carga de los demás
    }
  }
}

/** Pide cargar el sprite de la mano (idempotente). `onSettled` avisa al acabar (o fallar). */
function ensureTrazoHand(onSettled?: () => void): void {
  const c = trazoHandCache;
  if (c.status === "ok" || c.status === "error") {
    if (onSettled) {
      try {
        onSettled();
      } catch {
        // sin oyente
      }
    }
    return;
  }
  if (onSettled) c.waiters.push(onSettled);
  if (c.status === "loading") return;
  c.status = "loading";
  if (typeof Image === "undefined") {
    c.status = "error";
    flushTrazoHandWaiters();
    return;
  }
  let timer: ReturnType<typeof setTimeout> | null = null;
  const finish = (ok: boolean, img?: HTMLImageElement): void => {
    if (c.status !== "loading") return;
    if (timer !== null) {
      clearTimeout(timer);
      timer = null;
    }
    c.status = ok && img ? "ok" : "error";
    if (ok && img) c.img = img;
    flushTrazoHandWaiters();
  };
  try {
    const img = new Image();
    img.onload = () => finish(true, img);
    img.onerror = () => finish(false);
    const override = (() => {
      try {
        const v = typeof window !== "undefined" ? (window as unknown as { __ENRAMADA_TRAZO_HAND_URL__?: unknown }).__ENRAMADA_TRAZO_HAND_URL__ : "";
        return typeof v === "string" && v.length > 0 ? v : "";
      } catch {
        return "";
      }
    })();
    timer = setTimeout(() => finish(false), ENRAMADA_ASSET_TIMEOUT_MS);
    img.src = override || TRAZO_HAND_URL;
  } catch {
    finish(false);
  }
}

/** Sprite de la mano tintado con la tinta `ink` (cacheado por color). */
function trazoHandSprite(ink: string): HTMLCanvasElement | HTMLImageElement | null {
  const c = trazoHandCache;
  if (c.status !== "ok" || !c.img) return null;
  const img = c.img;
  const tint = /^#[0-9a-f]{6}$/i.test(ink) ? ink : "#fff7ea";
  const hit = c.tinted.get(tint);
  if (hit) return hit;
  if (typeof document === "undefined") return img;
  try {
    const w = img.naturalWidth || img.width || 1;
    const h = img.naturalHeight || img.height || 1;
    const cv = document.createElement("canvas");
    cv.width = w;
    cv.height = h;
    const g = cv.getContext("2d");
    if (!g) return img;
    g.drawImage(img, 0, 0, w, h);
    g.globalCompositeOperation = "source-in";
    g.fillStyle = tint;
    g.fillRect(0, 0, w, h);
    c.tinted.set(tint, cv);
    return cv;
  } catch {
    return img;
  }
}


export function preloadTrazoAssets(): Promise<void> {
  const fonts = typeof document !== "undefined"
    ? (document as unknown as { fonts?: { load?: (spec: string, text?: string) => Promise<unknown> } }).fonts
    : undefined;
  const fontP: Promise<unknown> =
    fonts && typeof fonts.load === "function"
      ? fonts.load(TRAZO_FONT_SPEC, "AaÁéíóúñ¿¡").catch(() => null)
      : Promise.resolve(null);
  const handP = new Promise<void>((resolve) => {
    if (typeof Image === "undefined") {
      resolve();
      return;
    }
    ensureTrazoHand(() => resolve());
  });
  return new Promise<void>((resolve) => {
    let settled = false;
    const finish = (): void => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve();
    };
    const timer = setTimeout(finish, ENRAMADA_PRELOAD_TIMEOUT_MS);
    Promise.all([fontP, handP]).then(finish, finish);
  });
}

/** Caché de data URLs SVG de los TextArt flotantes (misma spec → mismo src). */
const mapTextArtSrcCache = new WeakMap<EnramadaTextArt, string>();
function mapTextArtSrc(art: EnramadaTextArt): string {
  const hit = mapTextArtSrcCache.get(art);
  if (hit) return hit;
  const src = textArtDataUrl(art);
  mapTextArtSrcCache.set(art, src);
  return src;
}

/** Precarga las imágenes embebidas y los iconos ilustrados del mapa (para hornear PNG/HTML con ellas). */
export function preloadEnramadaImages(map: EnramadaMap): Promise<void> {
  const srcs = new Set<string>();
  const iconIds = new Set<string>();
  for (const n of map.nodes) {
    if (n.image) srcs.add(n.image);
    if (n.picture?.src) srcs.add(n.picture.src);
    if (n.iconArt && isIconArtId(n.iconArt)) iconIds.add(n.iconArt);
    if (n.parentId) {
      const lg = cleanLinkTextGraphic(n.linkTextGraphic);
      if (lg) srcs.add(linkTextPlateDataUrl(lg));
    }
  }
    const bgImg = cleanBackgroundImage(map.backgroundImage);
    if (bgImg) srcs.add(bgImg);

  for (const rel of map.relationships ?? []) {
    const lg = cleanLinkTextGraphic(rel && rel.linkTextGraphic);
    if (lg) srcs.add(linkTextPlateDataUrl(lg));
  }
  for (const el of map.mapElements ?? []) srcs.add(mapTextArtSrc(el.textArt));
  const pending: Promise<void>[] = [];
  for (const src of srcs) {
    const hit = enramadaImageCache.get(src);
    if (hit && hit.status !== "loading") continue;
    pending.push(
      new Promise<void>((resolve) => {
        ensureImage(src, resolve);
        const cur = enramadaImageCache.get(src);
        if (cur && cur.status !== "loading") resolve();
      }),
    );
  }
  for (const id of iconIds) {
    /* Isocons se tiñen según la superficie: se preparan ambos tonos para que
     * cualquier exportación (tema claro u oscuro) tenga su variante lista. */
    const tones: IconArtTone[] = iconArtCollectionOf(id) === "iso" ? ["dark", "light"] : ["dark"];
    for (const tone of tones) {
      const key = iconArtCacheKey(id, tone);
      const hit = enramadaIconArtCache.get(key);
      if (hit && hit.status !== "loading") continue;
      pending.push(
        new Promise<void>((resolve) => {
          ensureIconArt(id, tone, resolve);
          const cur = enramadaIconArtCache.get(key);
          if (cur && cur.status !== "loading") resolve();
        }),
      );
    }
  }
  return new Promise<void>((resolve) => {
    let settled = false;
    const finish = (): void => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve();
    };
    const timer = setTimeout(finish, ENRAMADA_PRELOAD_TIMEOUT_MS);
    Promise.all(pending).then(finish, finish);
  });
}

/** Tono de la superficie de un tema (por la luminancia de su placa): los temas
 *  claros (p. ej. Editorial) piden trazo oscuro; los oscuros, trazo claro. */
export function iconArtSurfaceToneOf(theme: EnramadaTheme): IconArtTone {
  const rgb = hexRgb(theme.cardPlate) ?? hexRgb(theme.bgMid);
  if (!rgb) return "dark";
  const lum = (0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2]) / 255;
  return lum >= 0.55 ? "light" : "dark";
}

function hexRgb(hex: string): [number, number, number] | null {
  const m = /^#([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return null;
  const n = parseInt(m[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function mixHex(a: string, b: string, t: number): string {
  const ca = hexRgb(a);
  const cb = hexRgb(b);
  if (!ca || !cb) return a;
  const k = clamp(t, 0, 1);
  const c = (i: number): number => Math.round(ca[i] + (cb[i] - ca[i]) * k);
  return `#${((1 << 24) | (c(0) << 16) | (c(1) << 8) | c(2)).toString(16).slice(1)}`;
}

function hexAlpha(hex: string, alpha: number): string {
  const c = hexRgb(hex);
  if (!c) return hex;
  return `rgba(${c[0]},${c[1]},${c[2]},${clamp(alpha, 0, 1).toFixed(3)})`;
}

/** Paleta del pod teñida hacia el acento del nodo (sobria: cuerpo + glow). */
function podPalette(pal: TrunkPalette, accent: string | undefined): TrunkPalette {
  if (!accent) return pal;
  return {
    ...pal,
    podLight: mixHex(pal.podLight, accent, 0.62),
    podMid: mixHex(pal.podMid, accent, 0.45),
    podDark: mixHex(pal.podDark, accent, 0.22),
    glow: accent,
  };
}

function iconAccent(icon: EnramadaIcon): string {
  switch (icon) {
    case "idea": return "#ffd27a";
    case "question": return "#7cc4ff";
    case "alert": return "#ffb224";
    case "check": return "#34d399";
    case "flag": return "#fb7185";
    case "star": return "#ffd166";
    case "priority1": return "#e5484d";
    case "priority2": return "#f76b15";
    case "priority3": return "#0090ff";
    case "heart": return "#f472b6";
    default: return "#ffd27a";
  }
}

/** Glifo vectorial de cada marca (sin fuentes de emoji: determinista). */
function drawIconGlyph(ctx: CanvasRenderingContext2D, icon: EnramadaIcon, cx: number, cy: number, r: number): void {
  const col = iconAccent(icon);
  ctx.save();
  ctx.translate(cx, cy);
  /* fondo oscuro + aro del color */
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, TAU);
  ctx.fillStyle = "rgba(10,7,5,0.86)";
  ctx.fill();
  ctx.strokeStyle = col;
  ctx.lineWidth = 1.5;
  ctx.shadowColor = col;
  ctx.shadowBlur = 6;
  ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = col;
  ctx.fillStyle = col;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  const u = r * 0.56;
  switch (icon) {
    case "idea": {
      ctx.lineWidth = u * 0.34;
      ctx.beginPath();
      ctx.arc(0, -u * 0.2, u * 0.62, Math.PI * 0.82, Math.PI * 2.18);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-u * 0.32, u * 0.55);
      ctx.lineTo(u * 0.32, u * 0.55);
      ctx.moveTo(-u * 0.2, u * 0.86);
      ctx.lineTo(u * 0.2, u * 0.86);
      ctx.stroke();
      break;
    }
    case "question": {
      ctx.font = `900 ${Math.round(r * 1.35)}px ${FONT_STACK}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("?", 0, r * 0.08);
      break;
    }
    case "alert": {
      ctx.beginPath();
      ctx.moveTo(0, -u * 0.92);
      ctx.lineTo(u * 0.98, u * 0.8);
      ctx.lineTo(-u * 0.98, u * 0.8);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#1b1208";
      ctx.fillRect(-u * 0.13, -u * 0.34, u * 0.26, u * 0.62);
      ctx.beginPath();
      ctx.arc(0, u * 0.56, u * 0.17, 0, TAU);
      ctx.fill();
      break;
    }
    case "check": {
      ctx.lineWidth = u * 0.42;
      ctx.beginPath();
      ctx.moveTo(-u * 0.72, u * 0.05);
      ctx.lineTo(-u * 0.16, u * 0.6);
      ctx.lineTo(u * 0.78, -u * 0.55);
      ctx.stroke();
      break;
    }
    case "flag": {
      ctx.lineWidth = u * 0.26;
      ctx.beginPath();
      ctx.moveTo(-u * 0.5, -u * 0.85);
      ctx.lineTo(-u * 0.5, u * 0.9);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-u * 0.42, -u * 0.78);
      ctx.lineTo(u * 0.82, -u * 0.38);
      ctx.lineTo(-u * 0.42, u * 0.02);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case "star": {
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const rad = i % 2 === 0 ? u * 0.98 : u * 0.44;
        const a = -Math.PI / 2 + (i * Math.PI) / 5;
        const px = Math.cos(a) * rad;
        const py = Math.sin(a) * rad + u * 0.06;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      break;
    }
    case "priority1":
    case "priority2":
    case "priority3": {
      ctx.font = `900 ${Math.round(r * 1.15)}px ${FONT_STACK}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(icon === "priority1" ? "1" : icon === "priority2" ? "2" : "3", 0, r * 0.06);
      break;
    }
    case "heart": {
      ctx.beginPath();
      ctx.moveTo(0, u * 0.86);
      ctx.bezierCurveTo(-u * 1.35, -u * 0.05, -u * 0.62, -u * 1.0, 0, -u * 0.38);
      ctx.bezierCurveTo(u * 0.62, -u * 1.0, u * 1.35, -u * 0.05, 0, u * 0.86);
      ctx.closePath();
      ctx.fill();
      break;
    }
    default:
      break;
  }
  ctx.restore();
}

/** Glifo discreto de enlace (cadena) para nodos con `href`. */
function drawLinkGlyph(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, TAU);
  ctx.fillStyle = "rgba(10,7,5,0.82)";
  ctx.fill();
  ctx.strokeStyle = "rgba(160,210,255,0.7)";
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.rotate(-Math.PI / 4);
  ctx.strokeStyle = "#cfe6ff";
  ctx.lineWidth = Math.max(1.3, r * 0.15);
  const w = r * 0.78;
  const h = r * 0.62;
  roundRectPath(ctx, -w, -h / 2, w * 1.18, h, h * 0.48);
  ctx.stroke();
  roundRectPath(ctx, -w * 0.18, -h / 2, w * 1.18, h, h * 0.48);
  ctx.stroke();
  ctx.restore();
}

/** Pie de tarea en tarjetas: punto de estado + barra de avance + % o roll-up. */
function drawCardFooter(
  ctx: CanvasRenderingContext2D,
  node: EnramadaNode,
  isRoot: boolean,
  theme: EnramadaTheme,
  rollup: EnramadaTaskRollup | null,
): void {
  const own = node.task;
  if (!own && !rollup) return;
  /* geometría compartida con hit.ts (`cardFooterGeometry` / `taskFooterBoxOf`),
   * con la caja REAL del nodo (respeta `boxWidth`; en Auto = 208/236). */
  const box = enramadaNodeBox(node, isRoot);
  const geo = cardFooterGeometry(isRoot, box.w, box.h);
  const w = geo.w;
  const color = own ? ENRAMADA_TASK_STATUS_COLORS[own.status] : theme.accent;
  const pct = own ? (own.status === "done" ? 100 : own.progress) : rollup ? rollup.progress : 0;
  const y = geo.footerY;
  ctx.save();
  /* punto de estado (sustituye al remache inferior izquierdo) */
  ctx.beginPath();
  ctx.arc(-w / 2 + 15, y, 5.2, 0, TAU);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.lineWidth = 1.2;
  ctx.strokeStyle = "rgba(0,0,0,0.55)";
  ctx.stroke();
  /* barra de progreso */
  const bx0 = geo.barX0;
  const bx1 = geo.barX1;
  const bw = Math.max(20, bx1 - bx0);
  roundRectPath(ctx, bx0, y - 2.2, bw, 4.4, 2.2);
  ctx.fillStyle = "rgba(255,255,255,0.14)";
  ctx.fill();
  const fw = clamp(pct / 100, 0, 1) * bw;
  if (fw > 0.6) {
    roundRectPath(ctx, bx0, y - 2.2, fw, 4.4, 2.2);
    ctx.fillStyle = color;
    ctx.fill();
  }
  /* etiqueta: % propio o hechos/total del roll-up */
  const label = own ? `${pct}%` : rollup ? `${rollup.done}/${rollup.total}` : "";
  if (label) {
    ctx.font = `800 9.6px ${FONT_STACK}`;
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    ctx.fillStyle = color;
    ctx.fillText(label, w / 2 - 19, y + 0.4);
  }
  ctx.restore();
}

/** Píldora de tarea bajo el pod: punto de estado + % propio o roll-up. */
function drawTaskPill(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  label: string,
  color: string,
  dot: boolean,
  theme: EnramadaTheme,
): void {
  if (!label) return;
  ctx.save();
  ctx.font = `800 10px ${FONT_STACK}`;
  const tw = ctx.measureText(label).width;
  const dotW = dot ? 9 : 0;
  const w = tw + dotW + 14;
  const h = 17;
  roundRectPath(ctx, cx - w / 2, cy - h / 2, w, h, 8.5);
  ctx.fillStyle = "rgba(8,6,5,0.84)";
  ctx.fill();
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.25;
  ctx.stroke();
  let tx = cx - w / 2 + 7;
  if (dot) {
    ctx.beginPath();
    ctx.arc(tx + 3.4, cy, 3.2, 0, TAU);
    ctx.fillStyle = color;
    ctx.fill();
    tx += dotW;
  }
  ctx.fillStyle = theme.textMain;
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText(label, tx, cy + 0.5);
  ctx.restore();
}

/** Tamaño del chip de fecha límite (bajo el pie, fuera del contenido). */
const DUE_CHIP_W = 46;
const DUE_CHIP_H_CARD = 14;
const DUE_CHIP_H_POD = 13;

/**
 * Insignia de fecha límite bajo el pie de tarea: chip oscuro con calendario
 * vectorial + `dd/mm`. Sólo si `node.task.due` es válido. Colores: vencida y
 * no hecha → rojo; hoy → ámbar; futura/hecha → gris-acento del tema.
 */
function drawTaskDueBadge(
  ctx: CanvasRenderingContext2D,
  node: EnramadaNode,
  isRoot: boolean,
  theme: EnramadaTheme,
  today?: string,
): void {
  const own = node.task;
  if (!own || node.smartArt || node.tablero || node.picture) return;
  const due = cleanEnramadaDue(own.due);
  if (!due) return;
  const txt = enramadaDueShort(due);
  if (!txt) return;
  const st = enramadaDueStatus(due, today);
  const done = own.status === "done";
  const border = st === "overdue" && !done
    ? "#f87171"
    : st === "today" && !done
      ? "#ffd27a"
      : mixHex("#9aa4b2", theme.accent, 0.3);
  const box = enramadaNodeBox(node, isRoot);
  const plate = isPlateStyle(node.style);
  /* card: bajo el borde inferior derecho de la caja real; pod: bajo la píldora
   * (misma geometría que hit.ts; el radio vertical base = box.h/2). */
  let ccx: number;
  let ccy: number;
  if (plate) {
    ccx = box.w / 2 - 30;
    ccy = box.h / 2 + 12;
  } else {
    const rx = box.w / 2;
    const ry = box.h / 2;
    ccx = node.image ? rx * TASK_FOOTER_POD_IMG_DX : 0;
    ccy = ry * TASK_FOOTER_POD_PILL_DY + 17;
  }
  const cw = DUE_CHIP_W;
  const ch = plate ? DUE_CHIP_H_CARD : DUE_CHIP_H_POD;
  ctx.save();
  roundRectPath(ctx, ccx - cw / 2, ccy - ch / 2, cw, ch, ch / 2);
  ctx.fillStyle = "rgba(8,6,5,0.86)";
  ctx.fill();
  ctx.strokeStyle = border;
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.font = `800 8px ${FONT_STACK}`;
  const tw = ctx.measureText(txt).width;
  const iconW = 8;
  const gap = 3;
  const startX = ccx - (iconW + gap + tw) / 2;
  const ix = startX + iconW / 2;
  const iy = ccy;
  /* icono de calendario: marco redondeado + banda superior + 2 anillas + 2 puntos */
  ctx.strokeStyle = border;
  ctx.lineWidth = 1;
  roundRectPath(ctx, ix - 4, iy - 3.4, iconW, 7.2, 1.5);
  ctx.stroke();
  ctx.fillStyle = border;
  ctx.fillRect(ix - 3.3, iy - 2.7, 6.6, 1.6);
  ctx.beginPath();
  ctx.moveTo(ix - 2, iy - 4.7);
  ctx.lineTo(ix - 2, iy - 3);
  ctx.moveTo(ix + 2, iy - 4.7);
  ctx.lineTo(ix + 2, iy - 3);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(ix - 1.7, iy + 1.2, 0.75, 0, TAU);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(ix + 1.7, iy + 1.2, 0.75, 0, TAU);
  ctx.fill();
  ctx.fillStyle = theme.textMain;
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText(txt, startX + iconW + gap, ccy + 0.4);
  ctx.restore();
}

/** Radio del glifo de icono/marca en platos y ancho de su hueco. */
const PLATE_ICON_R = 10.5;
/** Margen interior horizontal de los platos (el sticker de esquina sólo pisa
 *  este margen; el texto aprovecha todo el ancho restante). */
function platePadX(node: EnramadaNode, isRoot: boolean): number {
  return node.style === "capsule" ? 34 : isRoot ? 16 : 14;
}

/** Geometría de la miniatura de imagen de un plato: usa el alto/alto útil de la
 *  tarjeta (crece al agrandarla) y deja más ancho para el título en 208×86. */
interface PlateImageLayout {
  size: number;
  cx: number;
  cy: number;
  left: number;
  right: number;
  radius: number;
}
function plateImageLayout(
  node: EnramadaNode,
  isRoot: boolean,
  box: { w: number; h: number },
  hasFooter: boolean,
): PlateImageLayout {
  const w = box.w;
  const h = box.h;
  const marginR = node.style === "capsule" ? 20 : 12;
  const bandTop = -h / 2 + 8;
  const bandBottom = h / 2 - (hasFooter ? 22 : 8);
  const bandH = Math.max(20, bandBottom - bandTop);
  const minSide = isRoot ? 46 : 44;
  const desired = Math.min(
    bandH,
    Math.max(minSide, h * 0.52, Math.min(w * 0.21, h * 0.66)),
  );
  const size = Math.max(16, Math.min(88, desired));
  const cx = w / 2 - marginR - size / 2;
  const cy = (bandTop + bandBottom) / 2;
  return { size, cx, cy, left: cx - size / 2, right: cx + size / 2, radius: Math.min(12, Math.max(6, size * 0.2)) };
}

/** Miniatura de imagen embebida (tarjeta: rectángulo; pod: círculo). */
function drawNodeImageThumb(
  ctx: CanvasRenderingContext2D,
  node: EnramadaNode,
  isRoot: boolean,
  theme: EnramadaTheme,
  img: HTMLImageElement | null,
  hasFooter = false,
): void {
  if (!node.image) return;
  const ring = node.color ?? theme.cardFrameLight;
  const box = enramadaNodeBox(node, isRoot);
  if (isPlateStyle(node.style)) {
    const lay = plateImageLayout(node, isRoot, box, hasFooter);
    const cx = lay.cx;
    const cy = lay.cy;
    const size = lay.size;
    const rad = lay.radius;
    ctx.save();
    roundRectPath(ctx, cx - size / 2, cy - size / 2, size, size, rad);
    ctx.fillStyle = "rgba(0,0,0,0.35)";
    ctx.fill();
    if (img) {
      ctx.save();
      roundRectPath(ctx, cx - size / 2, cy - size / 2, size, size, rad);
      ctx.clip();
      ctx.drawImage(img, cx - size / 2, cy - size / 2, size, size);
      ctx.restore();
    }
    roundRectPath(ctx, cx - size / 2, cy - size / 2, size, size, rad);
    ctx.strokeStyle = ring;
    ctx.lineWidth = 1.8;
    ctx.stroke();
    ctx.restore();
    return;
  }
  /* Miniatura en el borde inferior izquierdo del óvalo (en círculo: ±0.72r). */
  const rx = box.w / 2;
  const ry = box.h / 2;
  const cx = -rx * 0.72;
  const cy = ry * 0.72;
  const rad = Math.min(21, Math.max(14, ry * 0.42));
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, rad, 0, TAU);
  ctx.fillStyle = "rgba(0,0,0,0.45)";
  ctx.fill();
  if (img) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, rad - 1.2, 0, TAU);
    ctx.clip();
    ctx.drawImage(img, cx - rad, cy - rad, rad * 2, rad * 2);
    ctx.restore();
  }
  ctx.beginPath();
  ctx.arc(cx, cy, rad, 0, TAU);
  ctx.strokeStyle = ring;
  ctx.lineWidth = 2.2;
  ctx.shadowColor = node.color ?? "transparent";
  ctx.shadowBlur = node.color ? 8 : 0;
  ctx.stroke();
  ctx.restore();
}

function drawCardBody(ctx: CanvasRenderingContext2D, node: EnramadaNode, isRoot: boolean, theme: EnramadaTheme): void {
  const box = enramadaNodeBox(node, isRoot);
  const w = box.w;
  const h = box.h;
  const rad = 20;
  ctx.save();
  /* sombra */
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,0.55)";
  ctx.shadowBlur = 20;
  ctx.shadowOffsetX = 4;
  ctx.shadowOffsetY = 9;
  roundRectPath(ctx, -w / 2, -h / 2, w, h, rad);
  ctx.fillStyle = theme.cardFrameDark;
  ctx.fill();
  ctx.restore();
  /* marco de madera/latón (teñido si el nodo tiene color de acento) */
  const accent = node.color;
  const fg = ctx.createLinearGradient(0, -h / 2, 0, h / 2);
  fg.addColorStop(0, accent ? mixHex(theme.cardFrameLight, accent, 0.62) : theme.cardFrameLight);
  fg.addColorStop(0.45, accent ? mixHex(theme.cardFrameMid, accent, 0.58) : theme.cardFrameMid);
  fg.addColorStop(1, accent ? mixHex(theme.cardFrameDark, accent, 0.26) : theme.cardFrameDark);
  roundRectPath(ctx, -w / 2, -h / 2, w, h, rad);
  ctx.fillStyle = fg;
  ctx.fill();
  /* veta sutil del marco (surcos horizontales) */
  ctx.save();
  roundRectPath(ctx, -w / 2, -h / 2, w, h, rad);
  ctx.clip();
  ctx.strokeStyle = "rgba(38,22,10,0.28)";
  ctx.lineWidth = 1;
  for (let i = 0; i < 3; i++) {
    const yy = -h / 2 + 4.5 + i * 3;
    ctx.beginPath();
    ctx.moveTo(-w / 2 + 14, yy);
    ctx.lineTo(w / 2 - 14, yy);
    ctx.stroke();
  }
  ctx.restore();
  /* placa oscura interior (contraste del texto) */
  roundRectPath(ctx, -w / 2 + 8, -h / 2 + 8, w - 16, h - 16, rad - 8);
  ctx.fillStyle = theme.cardPlate;
  ctx.globalAlpha = 0.94;
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.strokeStyle = accent ? hexAlpha(accent, 0.62) : theme.cardRim;
  ctx.lineWidth = 1.2;
  ctx.stroke();
  /* remaches de latón en las esquinas */
  const bx = w / 2 - 15, by = h / 2 - 15;
  for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) {
    ctx.beginPath();
    ctx.arc(sx * bx, sy * by, 2.6, 0, TAU);
    ctx.fillStyle = theme.cardFrameLight;
    ctx.fill();
    ctx.beginPath();
    ctx.arc(sx * bx - 0.6, sy * by - 0.6, 1, 0, TAU);
    ctx.fillStyle = "rgba(255,244,214,0.7)";
    ctx.fill();
  }
  /* brillo superior del marco */
  const hl = ctx.createLinearGradient(0, -h / 2, 0, -h / 2 + 18);
  hl.addColorStop(0, "rgba(255,236,196,0.32)");
  hl.addColorStop(1, "rgba(255,236,196,0)");
  roundRectPath(ctx, -w / 2 + 2, -h / 2 + 2, w - 4, 20, rad - 2);
  ctx.fillStyle = hl;
  ctx.fill();
  /* aro de acento sobrio si el nodo tiene color propio */
  if (accent) {
    ctx.save();
    ctx.globalAlpha = 0.75;
    ctx.strokeStyle = accent;
    ctx.shadowColor = accent;
    ctx.shadowBlur = 12;
    ctx.lineWidth = 2.2;
    roundRectPath(ctx, -w / 2 + 1, -h / 2 + 1, w - 2, h - 2, rad - 1);
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}

function drawGlassBody(ctx: CanvasRenderingContext2D, node: EnramadaNode, isRoot: boolean, theme: EnramadaTheme): void {
  const box = enramadaNodeBox(node, isRoot);
  const w = box.w;
  const h = box.h;
  const rad = 18;
  const accent = node.color ?? theme.accent;
  ctx.save();
  /* resplandor exterior */
  ctx.save();
  ctx.shadowColor = hexAlpha(accent, 0.55);
  ctx.shadowBlur = 22;
  roundRectPath(ctx, -w / 2, -h / 2, w, h, rad);
  ctx.fillStyle = hexAlpha(theme.cardPlate, 0.94);
  ctx.fill();
  ctx.restore();
  /* cuerpo de cristal: base oscura + placas translúcidas */
  const base = ctx.createLinearGradient(-w / 2, -h / 2, w / 2, h / 2);
  base.addColorStop(0, hexAlpha(mixHex(theme.cardFrameMid, accent, 0.35), 0.55));
  base.addColorStop(0.45, hexAlpha(theme.cardPlate, 0.9));
  base.addColorStop(1, hexAlpha(mixHex(theme.cardFrameDark, accent, 0.25), 0.82));
  roundRectPath(ctx, -w / 2, -h / 2, w, h, rad);
  ctx.fillStyle = base;
  ctx.fill();
  /* reflejo diagonal (barrido holográfico) y líneas de escaneo */
  ctx.save();
  roundRectPath(ctx, -w / 2, -h / 2, w, h, rad);
  ctx.clip();
  ctx.globalCompositeOperation = "lighter";
  const sheen = ctx.createLinearGradient(-w / 2, -h / 2, w / 2, h / 2);
  sheen.addColorStop(0, "rgba(255,255,255,0)");
  sheen.addColorStop(0.42, "rgba(255,255,255,0)");
  sheen.addColorStop(0.5, hexAlpha(theme.textMain, 0.16));
  sheen.addColorStop(0.58, "rgba(255,255,255,0)");
  sheen.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = sheen;
  ctx.fillRect(-w / 2, -h / 2, w, h);
  ctx.globalAlpha = 0.2;
  ctx.fillStyle = accent;
  const step = Math.max(4, Math.round(h / 9));
  for (let y = -h / 2 + 4; y < h / 2 - 3; y += step * 2) ctx.fillRect(-w / 2, y, w, 1);
  ctx.restore();
  /* doble borde neón + remate de esquinas */
  ctx.save();
  ctx.strokeStyle = hexAlpha(accent, 0.9);
  ctx.shadowColor = accent;
  ctx.shadowBlur = 14;
  ctx.lineWidth = 2.2;
  roundRectPath(ctx, -w / 2 + 1, -h / 2 + 1, w - 2, h - 2, rad - 1);
  ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = hexAlpha(theme.textMain, 0.22);
  ctx.lineWidth = 1;
  roundRectPath(ctx, -w / 2 + 6, -h / 2 + 6, w - 12, h - 12, rad - 5);
  ctx.stroke();
  /* esquinas holográficas */
  ctx.save();
  ctx.strokeStyle = hexAlpha(theme.textMain, 0.7);
  ctx.lineWidth = 1.8;
  const c = 10;
  for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) {
    const x0 = sx * (w / 2 - 5);
    const y0 = sy * (h / 2 - 5);
    ctx.beginPath();
    ctx.moveTo(x0 - sx * c, y0);
    ctx.lineTo(x0, y0);
    ctx.lineTo(x0, y0 - sy * c);
    ctx.stroke();
  }
  ctx.restore();
  ctx.restore();
}

function drawCapsuleBody(ctx: CanvasRenderingContext2D, node: EnramadaNode, isRoot: boolean, theme: EnramadaTheme): void {
  const box = enramadaNodeBox(node, isRoot);
  const w = box.w;
  const h = box.h;
  const rad = h / 2;
  const accent = node.color ?? theme.accent;
  ctx.save();
  ctx.save();
  ctx.shadowColor = hexAlpha(accent, 0.6);
  ctx.shadowBlur = 20;
  roundRectPath(ctx, -w / 2, -h / 2, w, h, rad);
  ctx.fillStyle = theme.cardFrameDark;
  ctx.fill();
  ctx.restore();
  const g = ctx.createLinearGradient(0, -h / 2, 0, h / 2);
  g.addColorStop(0, mixHex(theme.cardPlate, accent, 0.22));
  g.addColorStop(0.5, theme.cardPlate);
  g.addColorStop(1, mixHex(theme.cardFrameDark, accent, 0.32));
  roundRectPath(ctx, -w / 2 + 2, -h / 2 + 2, w - 4, h - 4, rad - 2);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.save();
  ctx.strokeStyle = hexAlpha(accent, 0.95);
  ctx.shadowColor = accent;
  ctx.shadowBlur = 15;
  ctx.lineWidth = 2.6;
  roundRectPath(ctx, -w / 2 + 1.5, -h / 2 + 1.5, w - 3, h - 3, rad - 1.5);
  ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = hexAlpha(theme.cardRim, 0.9);
  ctx.lineWidth = 1;
  roundRectPath(ctx, -w / 2 + 8, -h / 2 + 8, w - 16, h - 16, rad - 8);
  ctx.stroke();
  /* núcleo luminoso a la izquierda */
  const nx = -w / 2 + 20;
  const core = ctx.createRadialGradient(nx, 0, 0, nx, 0, 13);
  core.addColorStop(0, theme.textMain);
  core.addColorStop(0.35, accent);
  core.addColorStop(1, hexAlpha(accent, 0));
  ctx.fillStyle = core;
  ctx.beginPath();
  ctx.arc(nx, 0, 13, 0, TAU);
  ctx.fill();
  const hl = ctx.createLinearGradient(0, -h / 2, 0, -h / 2 + 22);
  hl.addColorStop(0, hexAlpha(theme.textMain, 0.26));
  hl.addColorStop(1, "rgba(0,0,0,0)");
  roundRectPath(ctx, -w / 2 + 12, -h / 2 + 3, w - 24, 20, 12);
  ctx.fillStyle = hl;
  ctx.fill();
  ctx.restore();
}

function drawBubbleBody(ctx: CanvasRenderingContext2D, node: EnramadaNode, isRoot: boolean, theme: EnramadaTheme): void {
  /* Racimo ancho: el cuerpo (lóbulos, aura, brillos) se dibuja en su círculo
   * base y se estira en X hasta la caja real (óvalo → racimo ancho). */
  const r = isRoot ? ENRAMADA_ROOT_RADIUS : ENRAMADA_POD_RADIUS;
  const box = enramadaNodeBox(node, isRoot);
  const sx = box.w / (r * 2);
  const sy = box.h / (r * 2);
  const accent = node.color ?? theme.accent;
  const lobes: Array<[number, number, number]> = [
    [0, 0, r * 0.8],
    [-r * 0.44, -r * 0.26, r * 0.48],
    [r * 0.46, -r * 0.22, r * 0.46],
    [-r * 0.3, r * 0.36, r * 0.5],
    [r * 0.34, r * 0.34, r * 0.48],
    [0, -r * 0.5, r * 0.46],
  ];
  ctx.save();
  ctx.scale(sx, sy);
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  const aura = ctx.createRadialGradient(0, 0, r * 0.3, 0, 0, r * 1.5);
  aura.addColorStop(0, hexAlpha(accent, 0.22));
  aura.addColorStop(1, hexAlpha(accent, 0));
  ctx.fillStyle = aura;
  ctx.beginPath();
  ctx.arc(0, 0, r * 1.5, 0, TAU);
  ctx.fill();
  ctx.restore();
  const body = ctx.createRadialGradient(-r * 0.3, -r * 0.35, r * 0.1, 0, 0, r * 1.15);
  body.addColorStop(0, mixHex(theme.cardFrameMid, accent, 0.25));
  body.addColorStop(0.55, theme.trunk.podMid);
  body.addColorStop(1, theme.trunk.podDark);
  ctx.save();
  ctx.shadowColor = hexAlpha(accent, 0.5);
  ctx.shadowBlur = 18;
  ctx.fillStyle = body;
  for (const [lx, ly, lr] of lobes) {
    ctx.beginPath();
    ctx.arc(lx, ly, lr, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  ctx.strokeStyle = hexAlpha(accent, 0.5);
  ctx.lineWidth = 1.6;
  for (const [lx, ly, lr] of lobes) {
    const ang = Math.atan2(ly, lx);
    ctx.beginPath();
    ctx.arc(lx, ly, lr - 1, ang - 0.85, ang + 0.85);
    ctx.stroke();
  }
  ctx.restore();
  ctx.save();
  ctx.strokeStyle = hexAlpha(theme.textMain, 0.35);
  ctx.lineWidth = 2.2;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.78, Math.PI * 1.12, Math.PI * 1.48);
  ctx.stroke();
  ctx.restore();
  const dots: Array<[number, number, number]> = [
    [-r * 1.02, -r * 0.42, 2.2],
    [r * 0.92, -r * 0.52, 1.6],
    [-r * 0.78, r * 0.62, 1.4],
    [r * 1.0, r * 0.35, 1.8],
  ];
  for (const [dx, dy, dr] of dots) {
    ctx.fillStyle = hexAlpha(accent, 0.6);
    ctx.beginPath();
    ctx.arc(dx, dy, dr, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

function drawMedalBody(ctx: CanvasRenderingContext2D, node: EnramadaNode, isRoot: boolean, theme: EnramadaTheme): void {
  /* Medalla estirada: hexágono, aro orbital y remaches se dibujan en su tamaño
   * base y se escalan en X hasta la caja real (medalla ancha, no tarjeta). */
  const r = isRoot ? ENRAMADA_ROOT_RADIUS : ENRAMADA_POD_RADIUS;
  const box = enramadaNodeBox(node, isRoot);
  const R = r * 0.98;
  const sx = box.w / (r * 2);
  const sy = box.h / (r * 2);
  const accent = node.color ?? theme.accent;
  ctx.save();
  ctx.scale(sx, sy);
  /* anillo orbital exterior */
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  ctx.strokeStyle = hexAlpha(accent, 0.45);
  ctx.lineWidth = 1.4;
  ctx.setLineDash([10, 7]);
  ctx.beginPath();
  ctx.ellipse(0, 0, R + 10, (R + 10) * 0.86, -0.35, 0, TAU);
  ctx.stroke();
  ctx.restore();
  const hex = (rr: number): void => {
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = -Math.PI / 2 + (i / 6) * TAU;
      const x = Math.cos(a) * rr;
      const y = Math.sin(a) * rr;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
  };
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,0.55)";
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 7;
  const g = ctx.createLinearGradient(0, -R, 0, R);
  g.addColorStop(0, mixHex(theme.cardFrameMid, accent, 0.35));
  g.addColorStop(0.5, theme.cardFrameDark);
  g.addColorStop(1, mixHex(theme.cardPlate, accent, 0.2));
  hex(R);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.restore();
  ctx.save();
  ctx.strokeStyle = hexAlpha(accent, 0.95);
  ctx.shadowColor = accent;
  ctx.shadowBlur = 14;
  ctx.lineWidth = 2.4;
  hex(R - 1.5);
  ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = hexAlpha(theme.cardRim, 0.9);
  ctx.lineWidth = 1;
  hex(R - 10);
  ctx.stroke();
  hex(R - 16);
  ctx.fillStyle = hexAlpha(theme.cardPlate, 0.85);
  ctx.fill();
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  const core = ctx.createRadialGradient(0, 0, 0, 0, 0, R * 0.55);
  core.addColorStop(0, hexAlpha(accent, 0.22));
  core.addColorStop(1, hexAlpha(accent, 0));
  ctx.fillStyle = core;
  ctx.beginPath();
  ctx.arc(0, 0, R * 0.55, 0, TAU);
  ctx.fill();
  ctx.restore();
  for (let i = 0; i < 6; i++) {
    const a = -Math.PI / 2 + (i / 6) * TAU;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * (R - 5), Math.sin(a) * (R - 5), 2.1, 0, TAU);
    ctx.fillStyle = theme.cardFrameLight;
    ctx.fill();
  }
  ctx.restore();
}

function emphasisBoxPath(ctx: CanvasRenderingContext2D, box: { w: number; h: number }, pad: number, rad?: number): void {
  const w = box.w + pad * 2;
  const h = box.h + pad * 2;
  roundRectPath(ctx, -w / 2, -h / 2, w, h, rad ?? Math.min(28, Math.max(12, Math.min(w, h) * 0.28)));
}

/** Halo/aro de énfasis (detrás del arte del nodo, coords locales). */
function drawNodeEmphasisBack(
  ctx: CanvasRenderingContext2D,
  node: EnramadaNode,
  box: { w: number; h: number },
  em: EnramadaEmphasis,
  theme: EnramadaTheme,
  nowMs: number,
  reduced: boolean,
  phase: number,
): void {
  const t = reduced ? 0 : nowMs;
  const color = node.color && /^#[0-9a-f]{6}$/i.test(node.color) ? node.color : theme.accent;
  const alt = theme.pollen && /^#[0-9a-f]{6}$/i.test(theme.pollen) ? theme.pollen : color;
  let k = 0.5;
  if (em === "glow") k = 0.42 + 0.2 * Math.sin(t * 0.0028 + phase);
  else if (em === "pulse") k = 0.26 + 0.14 * Math.sin(t * 0.0042 + phase);
  else if (em === "float") k = 0.22 + 0.08 * Math.sin(t * 0.0022 + phase);
  else if (em === "bounce") k = 0.2 + 0.12 * Math.abs(Math.sin(t * 0.0048 + phase));
  else if (em === "orbit") k = 0.18 + 0.06 * Math.sin(t * 0.002 + phase);
  else if (em === "strobe") {
    const cyc = (((t / 1100 + phase / TAU) % 1) + 1) % 1;
    const on = cyc < 0.12 ? 1 : cyc < 0.2 ? 0.35 : 0.03;
    k = 0.08 + 0.92 * on;
  }
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  const maxSide = Math.max(box.w, box.h);
  const g = ctx.createRadialGradient(0, 0, Math.min(box.w, box.h) * 0.2, 0, 0, maxSide * 0.82 + 24);
  g.addColorStop(0, hexAlpha(color, Math.max(0, Math.min(0.7, k * 0.55))));
  g.addColorStop(0.55, hexAlpha(color, Math.max(0, Math.min(0.4, k * 0.22))));
  g.addColorStop(1, hexAlpha(color, 0));
  ctx.fillStyle = g;
  emphasisBoxPath(ctx, box, 26);
  ctx.fill();
  ctx.shadowColor = color;
  ctx.shadowBlur = em === "strobe" ? 26 * k + 6 : 14 + 10 * k;
  ctx.strokeStyle = hexAlpha(em === "strobe" ? "#ffffff" : color, Math.max(0.08, Math.min(0.95, k * 0.95)));
  ctx.lineWidth = em === "strobe" ? 2 + 2.5 * k : 2;
  emphasisBoxPath(ctx, box, 9);
  ctx.stroke();
  if (em === "strobe" && k > 0.7) {
    ctx.fillStyle = hexAlpha("#ffffff", 0.08 + 0.12 * k);
    emphasisBoxPath(ctx, box, 5);
    ctx.fill();
  }
  ctx.restore();
  if (em === "orbit") {
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    const rings = 4;
    for (let i = 0; i < rings; i++) {
      const a = (reduced ? i * 1.4 : t * 0.0021 + phase) + (i / rings) * TAU;
      const rx = box.w / 2 + 16;
      const ry = box.h / 2 + 14;
      const x = Math.cos(a) * rx;
      const y = Math.sin(a) * ry;
      drawGlowDot(ctx, { x, y }, i % 2 === 0 ? 3.4 : 2.4, "#ffffff", i % 2 === 0 ? color : alt, 0.9);
    }
    ctx.restore();
  }
}

function fitCanvasText(ctx: CanvasRenderingContext2D, text: string, maxW: number): string {
  if (ctx.measureText(text).width <= maxW) return text;
  let out = text;
  while (out.length > 1 && ctx.measureText(`${out}…`).width > maxW) out = out.slice(0, -1);
  return `${out.trimEnd()}…`;
}

function groupShapePath(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, shape: EnramadaGroupShape): void {
  if (shape === "capsule") {
    roundRectPath(ctx, x, y, w, h, Math.min(w, h) / 2);
    return;
  }
  if (shape === "band") {
    roundRectPath(ctx, x, y, w, h, 16);
    return;
  }
  if (shape === "organic") {
    const cx = x + w / 2;
    const cy = y + h / 2;
    const rx = w / 2;
    const ry = h / 2;
    ctx.beginPath();
    ctx.moveTo(cx, y);
    ctx.bezierCurveTo(x + w * 0.72, y - h * 0.015, x + w + w * 0.012, y + h * 0.18, x + w, cy - h * 0.08);
    ctx.bezierCurveTo(x + w + w * 0.008, y + h * 0.62, x + w * 0.82, y + h + h * 0.012, cx + rx * 0.18, y + h);
    ctx.bezierCurveTo(x + w * 0.24, y + h + h * 0.01, x - w * 0.012, y + h * 0.82, x, cy + ry * 0.08);
    ctx.bezierCurveTo(x - w * 0.01, y + h * 0.34, x + w * 0.2, y + h * 0.02, cx, y);
    ctx.closePath();
    return;
  }
  roundRectPath(ctx, x, y, w, h, 24);
}

/** Traza un polígono cerrado con esquinas redondeadas (radio acotado por arista). */
function traceRoundedPolygon(ctx: CanvasRenderingContext2D, pts: readonly ContourPoint[], radius: number): void {
  const n = pts.length;
  if (n < 3) return;
  if (radius <= 0.01) {
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < n; i++) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.closePath();
    return;
  }
  const enter: ContourPoint[] = new Array(n);
  const exit: ContourPoint[] = new Array(n);
  const rad: number[] = new Array(n);
  for (let i = 0; i < n; i++) {
    const p = pts[i];
    const prev = pts[(i - 1 + n) % n];
    const next = pts[(i + 1) % n];
    const inLen = Math.hypot(p.x - prev.x, p.y - prev.y);
    const outLen = Math.hypot(next.x - p.x, next.y - p.y);
    const r = Math.min(radius, inLen * 0.45, outLen * 0.45);
    if (inLen < 1e-6 || outLen < 1e-6 || r <= 0.01) {
      enter[i] = p;
      exit[i] = p;
      rad[i] = 0;
      continue;
    }
    const ix = (p.x - prev.x) / inLen;
    const iy = (p.y - prev.y) / inLen;
    const ox = (next.x - p.x) / outLen;
    const oy = (next.y - p.y) / outLen;
    enter[i] = { x: p.x - ix * r, y: p.y - iy * r };
    exit[i] = { x: p.x + ox * r, y: p.y + oy * r };
    rad[i] = r;
  }
  ctx.moveTo(enter[0].x, enter[0].y);
  for (let i = 0; i < n; i++) {
    const p = pts[i];
    const e = exit[i];
    if (rad[i] > 0) ctx.quadraticCurveTo(p.x, p.y, e.x, e.y);
    else ctx.lineTo(e.x, e.y);
    const ne = enter[(i + 1) % n];
    if (Math.abs(e.x - ne.x) > 1e-6 || Math.abs(e.y - ne.y) > 1e-6) ctx.lineTo(ne.x, ne.y);
  }
  ctx.closePath();
}

/** Traza los bucles de un contorno de grupo (beginPath + subrutas cerradas).
 *  `mind`: contorno limpio con esquinas redondeadas; `organic`: hulla suave. */
function traceContourLoops(
  ctx: CanvasRenderingContext2D,
  loops: readonly (readonly ContourPoint[])[],
  mode: GroupContourMode,
): void {
  ctx.beginPath();
  for (const loop of loops) {
    if (loop.length < 3) continue;
    if (mode === "mind") {
      traceRoundedPolygon(ctx, loop, 14);
    } else {
      ctx.moveTo(loop[0].x, loop[0].y);
      for (let i = 1; i < loop.length; i++) ctx.lineTo(loop[i].x, loop[i].y);
      ctx.closePath();
    }
  }
}

/** Borde configurable sobre un trazado arbitrario (caja o contorno). */
function strokeGroupLineOnPath(
  ctx: CanvasRenderingContext2D,
  trace: () => void,
  line: EnramadaGroupLine,
  color: string,
  vivo: boolean,
  nowMs: number,
  reduced: boolean,
  strength: number,
  traceInner?: () => void,
): void {
  ctx.save();
  trace();
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  if (vivo) {
    ctx.shadowColor = color;
    ctx.shadowBlur = line === "neon" ? 18 : 9;
  }
  if (line === "solid") {
    ctx.setLineDash([]);
    ctx.lineWidth = 1.8;
    ctx.strokeStyle = hexAlpha(color, 0.58 + 0.2 * strength);
    ctx.stroke();
  } else if (line === "dash") {
    ctx.setLineDash([9, 7]);
    ctx.lineDashOffset = reduced ? 0 : -nowMs * 0.012;
    ctx.lineWidth = 1.8;
    ctx.strokeStyle = hexAlpha(color, 0.6 + 0.2 * strength);
    ctx.stroke();
  } else if (line === "double") {
    ctx.setLineDash([]);
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = hexAlpha(color, 0.62 + 0.2 * strength);
    ctx.stroke();
    if (traceInner) traceInner();
    else trace();
    ctx.lineWidth = 1;
    ctx.strokeStyle = hexAlpha(color, 0.36 + 0.12 * strength);
    ctx.shadowBlur = 0;
    ctx.stroke();
  } else if (line === "neon") {
    ctx.setLineDash([]);
    ctx.lineWidth = 2.8;
    ctx.strokeStyle = hexAlpha(color, 0.72 + 0.22 * strength);
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.lineWidth = 1;
    ctx.strokeStyle = hexAlpha("#ffffff", 0.35 + 0.25 * strength);
    ctx.stroke();
  } else if (line === "rope") {
    ctx.setLineDash([]);
    ctx.lineWidth = 5.2;
    ctx.strokeStyle = hexAlpha(mixHexHex("#2a1e14", color, 0.45), 0.85);
    ctx.shadowBlur = 0;
    ctx.stroke();
    ctx.setLineDash([3, 5]);
    ctx.lineDashOffset = reduced ? 0 : -nowMs * 0.02;
    ctx.lineWidth = 2.6;
    ctx.strokeStyle = hexAlpha(mixHexHex(color, "#fff3c4", 0.35), 0.92);
    ctx.stroke();
  } else if (line === "chain") {
    ctx.setLineDash([9, 5]);
    ctx.lineDashOffset = 0;
    ctx.lineWidth = 3.8;
    ctx.strokeStyle = hexAlpha(color, 0.8);
    ctx.stroke();
    ctx.setLineDash([2, 12]);
    ctx.lineWidth = 1.4;
    ctx.strokeStyle = hexAlpha("#ffffff", 0.55);
    ctx.shadowBlur = 0;
    ctx.stroke();
  }
  ctx.restore();
}

function strokeGroupLine(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  shape: EnramadaGroupShape,
  line: EnramadaGroupLine,
  color: string,
  vivo: boolean,
  nowMs: number,
  reduced: boolean,
  strength: number,
): void {
  strokeGroupLineOnPath(
    ctx,
    () => groupShapePath(ctx, x, y, w, h, shape),
    line,
    color,
    vivo,
    nowMs,
    reduced,
    strength,
    () => groupShapePath(ctx, x + 5, y + 5, w - 10, h - 10, shape),
  );
}

function paintNodeClusters(
  ctx: CanvasRenderingContext2D,
  map: EnramadaMap,
  theme: EnramadaTheme,
  root: EnramadaNode | null,
  ordered: EnramadaNode[],
  hidden: Set<string>,
  nowMs: number,
  reduced: boolean,
  contourMode: GroupContourMode = "organic",
): void {
  void root;
  const groupList = groupsOf(map);
  if (groupList.length === 0) return;
  const cols = [theme.accent, theme.pollen, theme.energyGlow, theme.flower, theme.spark, theme.firefly].filter((c) => /^#[0-9a-f]{3,6}$/i.test(c));
  void ordered;
  for (const g of groupList) {
    const membersAll = map.nodes.filter((n) => n.cluster === g.id);
    if (membersAll.length === 0) continue;
    let hash = 0;
    for (let i = 0; i < g.id.length; i++) hash = (hash * 31 + g.id.charCodeAt(i)) >>> 0;
    const anchor = nodeById(map, g.id) ?? membersAll[0];
    const color = g.color && /^#[0-9a-f]{6}$/i.test(g.color)
      ? g.color
      : anchor && anchor.color && /^#[0-9a-f]{6}$/i.test(anchor.color)
        ? anchor.color
        : cols.length > 0 ? cols[hash % cols.length] : theme.accent;
    const finish = g.finish ?? "vivo";
    const vivo = finish !== "sobrio" && !reduced;
    const effect = g.effect;
    const phase = (hash % 628) / 100;
    const t = nowMs;
    const labelText = (g.label || "Grupo").replace(/\s+/g, " ").trim().slice(0, 42) || "Grupo";

    if (g.collapsed === true) {
      const bb = groupBadgeBox(map, g.id);
      if (!bb) continue;
      const glow = vivo && effect === "strobe" ? (0.45 + 0.55 * (Math.sin(t * 0.006 + phase) > 0.75 ? 1 : 0.15)) : 0.7;
      ctx.save();
      if (vivo) {
        ctx.shadowColor = color;
        ctx.shadowBlur = 16;
      }
      roundRectPath(ctx, bb.x, bb.y, bb.w, bb.h, bb.h / 2);
      const bgGrad = ctx.createLinearGradient(bb.x, bb.y, bb.x + bb.w, bb.y + bb.h);
      bgGrad.addColorStop(0, hexAlpha(theme.cardFrameDark ?? "#120d22", 0.96));
      bgGrad.addColorStop(1, hexAlpha(mixHexHex(theme.cardFrameMid ?? "#241a3a", color, 0.35), 0.96));
      ctx.fillStyle = bgGrad;
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = hexAlpha(color, 0.85 * glow);
      ctx.lineWidth = 1.8;
      ctx.stroke();
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(bb.x + 18, bb.y + bb.h / 2, 4.5, 0, TAU);
      ctx.fill();
      ctx.font = `800 11px ${FONT_STACK}`;
      ctx.fillStyle = theme.textMain;
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      const txt = `${labelText} · ${membersAll.length}`;
      ctx.fillText(fitCanvasText(ctx, txt, bb.w - 62), bb.x + 29, bb.y + bb.h / 2 + 0.5);
      ctx.fillStyle = color;
      ctx.font = `800 11px ${FONT_STACK}`;
      ctx.textAlign = "right";
      ctx.fillText("▸", bb.x + bb.w - 12, bb.y + bb.h / 2 + 0.5);
      ctx.restore();
      continue;
    }

    const visible = membersAll.filter((n) => !hidden.has(n.id));
    if (visible.length === 0) continue;
    const isContour = g.shape === "contour";
    const geom = isContour ? groupContourGeometry(map, g.id) : null;
    const hullBox = isContour
      ? geom
        ? { x: geom.bounds.x, y: geom.bounds.y, w: geom.bounds.w, h: geom.bounds.h, r: Math.max(geom.bounds.w, geom.bounds.h) / 2 }
        : null
      : groupHullBox(map, g.id);
    if (!hullBox || (isContour && !geom)) continue;
    const hb = hullBox;
    const shape: EnramadaGroupShape = g.shape ?? "round";
    const line: EnramadaGroupLine = g.line ?? "neon";
    const loops = geom ? (contourMode === "mind" ? geom.mindLoops : geom.organicLoops) : null;
    const tracePath = (): void => {
      if (loops) traceContourLoops(ctx, loops, contourMode);
      else groupShapePath(ctx, hb.x, hb.y, hb.w, hb.h, shape);
    };
    const breathe = vivo ? 0.5 + 0.5 * Math.sin(t * 0.0016 + phase) : 0.5;
    let strength = 0.6 + 0.4 * breathe;
    let glow = vivo ? 0.28 + 0.16 * breathe : 0;
    let dx = 0;
    let dy = 0;
    if (vivo && effect) {
      if (effect === "pulse") strength = 0.55 + 0.45 * (0.5 + 0.5 * Math.sin(t * 0.0042 + phase));
      else if (effect === "glow") glow = 0.42 + 0.28 * breathe;
      else if (effect === "strobe") {
        const cyc = (((t / 1100 + phase) % 1) + 1) % 1;
        const on = cyc < 0.12 ? 1 : cyc < 0.2 ? 0.35 : 0.05;
        glow = 0.08 + 0.95 * on;
        strength = 0.16 + 0.84 * on;
      } else if (effect === "float") dy = Math.sin(t * 0.0022 + phase) * 5;
      else if (effect === "bounce") dy = -Math.abs(Math.sin(t * 0.0048 + phase)) * 9;
    }
    ctx.save();
    ctx.translate(dx, dy);
    if (vivo && effect === "pulse") {
      const sc = 1 + 0.012 * Math.sin(t * 0.0042 + phase);
      ctx.translate(hb.x + hb.w / 2, hb.y + hb.h / 2);
      ctx.scale(sc, sc);
      ctx.translate(-(hb.x + hb.w / 2), -(hb.y + hb.h / 2));
    }
    /* relleno del grupo (contorno: regla even-odd para respetar huecos) */
    tracePath();
    if (vivo) {
      ctx.shadowColor = color;
      ctx.shadowBlur = 10 + 18 * glow;
    }
    ctx.fillStyle = isContour
      ? hexAlpha(color, (finish === "sobrio" ? 0.05 : 0.06) + (contourMode === "mind" ? 0.025 : 0.05) * breathe)
      : hexAlpha(color, (finish === "sobrio" ? 0.06 : 0.07) + 0.05 * breathe);
    ctx.fill(isContour ? "evenodd" : "nonzero");
    ctx.shadowBlur = 0;
    /* banda lateral */
    if (!isContour && shape === "band") {
      ctx.save();
      groupShapePath(ctx, hb.x, hb.y, hb.w, hb.h, shape);
      ctx.clip();
      const bg = ctx.createLinearGradient(hb.x, hb.y, hb.x + 14, hb.y);
      bg.addColorStop(0, hexAlpha(color, 0.55));
      bg.addColorStop(1, hexAlpha(color, 0));
      ctx.fillStyle = bg;
      ctx.fillRect(hb.x, hb.y, 14, hb.h);
      ctx.restore();
    }
    /* partículas / aura viva */
    if (vivo) {
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      const dots = 5;
      for (let i = 0; i < dots; i++) {
        const a = t * 0.0007 + phase + (i / dots) * TAU;
        const px = hb.x + hb.w / 2 + Math.cos(a) * (hb.w / 2 + 4);
        const py = hb.y + hb.h / 2 + Math.sin(a * 1.3) * (hb.h / 2 + 3);
        drawGlowDot(ctx, { x: px, y: py }, 2.2, "#ffffff", i % 2 ? theme.pollen : color, 0.7);
      }
      ctx.restore();
    }
    /* borde / línea configurable */
    if (loops) strokeGroupLineOnPath(ctx, tracePath, line, color, vivo, t, reduced, strength);
    else strokeGroupLine(ctx, hb.x, hb.y, hb.w, hb.h, shape, line, color, vivo, t, reduced, strength);
    /* efecto órbita alrededor del marco */
    if (effect === "orbit") {
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      for (let i = 0; i < 4; i++) {
        const a = (reduced ? i * 1.4 : t * 0.0021 + phase * TAU) + (i / 4) * TAU;
        const px = hb.x + hb.w / 2 + Math.cos(a) * (hb.w / 2 + 16);
        const py = hb.y + hb.h / 2 + Math.sin(a) * (hb.h / 2 + 14);
        drawGlowDot(ctx, { x: px, y: py }, i % 2 === 0 ? 3.4 : 2.4, "#ffffff", i % 2 === 0 ? color : theme.pollen, 0.92);
      }
      ctx.restore();
    }
    /* etiqueta del grupo (cabecera) */
    const label = `${labelText} · ${visible.length}`;
    ctx.font = `800 11px ${FONT_STACK}`;
    const tw = Math.min(250, ctx.measureText(label).width + 50);
    const px = geom ? geom.label.x : hb.x + 12;
    const py = geom ? geom.label.y : hb.y - 11;
    ctx.save();
    if (vivo) {
      ctx.shadowColor = color;
      ctx.shadowBlur = 8 + 8 * glow;
    }
    roundRectPath(ctx, px, py, tw, 23, 11.5);
    ctx.fillStyle = hexAlpha(theme.cardFrameDark ?? "#120d22", 0.94);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = hexAlpha(color, 0.78);
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(px + 12, py + 11.5, 3.2, 0, TAU);
    ctx.fill();
    ctx.fillStyle = theme.textMain;
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(fitCanvasText(ctx, label, tw - 32), px + 20, py + 12);
    ctx.restore();
    ctx.restore();
  }
}



function mixHexHex(a: string, b: string, t: number): string {
  const p = (h: string): [number, number, number] | null => {
    const m = /^#([0-9a-f]{6})$/i.exec(h.trim());
    if (!m) return null;
    const n = parseInt(m[1], 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  };
  const A = p(a);
  const B = p(b);
  if (!A || !B) return a;
  const c = A.map((v, i) => Math.round(v + (B[i] - v) * t));
  return `rgb(${c[0]},${c[1]},${c[2]})`;
}

/* ------------------------------------------------------------------ */
/* Color por rama en cascada y «solo palabras clave» (solo pintado)    */
/* ------------------------------------------------------------------ */

/** Campos nuevos del contrato de datos leídos de forma tolerante (aún pueden
 *  no estar en la versión del modelo con la que se compila este módulo). */
type CascadePaintFields = { colorCascade?: boolean; showOnlyKeywords?: boolean };
type NodePaintFields = { colorOptOut?: boolean; keyword?: string };
type PicturePaintFields = { size?: "s" | "m" | "l" };

function colorCascadeOf(map: EnramadaMap | null | undefined): boolean {
  return !!map && isBranchColorCascade(map as unknown as BranchColorMap);
}

/** ¿La etiqueta visible usa la palabra clave (propia o sugerida)? */
function showOnlyKeywordsOf(map: EnramadaMap | null | undefined): boolean {
  return !!map && (map as unknown as CascadePaintFields).showOnlyKeywords === true;
}

function keywordOfNode(node: EnramadaNode): string | undefined {
  const k = (node as unknown as NodePaintFields).keyword;
  return typeof k === "string" ? k : undefined;
}

/** Tamaño de la imagen central (raíz con `picture`): s/m/l; ausente = m. */
function rootPictureSizeOf(node: EnramadaNode): "s" | "m" | "l" {
  const s = ((node.picture as unknown as PicturePaintFields | undefined)?.size ?? "m") as string;
  return s === "s" || s === "l" ? s : "m";
}

/** Título visible del nodo: el título completo o, en modo «solo palabras
 *  clave», `effectiveKeyword(title, keyword)`. Los datos nunca se tocan. */
function visibleNodeTitle(node: EnramadaNode, showOnlyKeywords: boolean): string {
  if (!showOnlyKeywords) return node.title;
  return effectiveKeyword(node.title, keywordOfNode(node));
}

/** Mapa listo para pintar: con `colorCascade` materializa los colores
 *  heredados en una COPIA (nunca muta el mapa del documento). */
function paintMapOf(map: EnramadaMap): EnramadaMap {
  return resolveBranchColors(map as unknown as BranchColorMap);
}

/** Color efectivo del nexo entrante (solo con cascada activa; raíz = null). */
function linkTintOf(map: EnramadaMap, node: EnramadaNode): string | null {
  if (!colorCascadeOf(map)) return null;
  const eff = effectiveLinkColor(map as unknown as BranchColorMap, node.id);
  return eff.color && /^#[0-9a-f]{6}$/i.test(eff.color) ? eff.color : null;
}

/**
 * Tinte sutil del nexo entrante con el color efectivo de su rama (cascada):
 * halo ancho muy tenue + línea fina translúcida sobre la polilínea real del
 * nexo, sin sustituir el arte procedural (madera, familias, metales…). Sin
 * cascada (o sin color efectivo) no se llama y el dibujo queda idéntico.
 */
function drawLinkTint(
  ctx: CanvasRenderingContext2D,
  pts: readonly Point[],
  progress: number,
  color: string,
  widthScale = 1,
): void {
  if (!color || !/^#[0-9a-f]{6}$/i.test(color)) return;
  if (pts.length < 2 || !(progress > 0.003)) return;
  const prog = clamp(progress, 0, 1);
  const cut = prog < 0.999 ? cutPolyline(pts.map((p) => ({ x: p.x, y: p.y })), prog) : (pts as Point[]);
  if (cut.length < 2) return;
  const w = clamp(widthScale, 0.2, 4);
  const baseA = typeof ctx.globalAlpha === "number" && Number.isFinite(ctx.globalAlpha) ? ctx.globalAlpha : 1;
  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.globalCompositeOperation = "source-over";
  ctx.strokeStyle = color;
  ctx.globalAlpha = clamp(baseA * 0.16, 0, 1);
  ctx.lineWidth = Math.max(4.5, Math.min(16, 8 * w));
  traceSmooth(ctx, cut);
  ctx.stroke();
  ctx.globalAlpha = clamp(baseA * 0.55, 0, 1);
  ctx.lineWidth = Math.max(1.2, Math.min(3.2, 2.1 * Math.min(1.6, w)));
  traceSmooth(ctx, cut);
  ctx.stroke();
  ctx.restore();
}

/** Ajuste del título de la raíz-imagen: hasta 2 líneas centradas, reduce la
 *  fuente desde `baseFs` hasta `minFs` y, si aún no cabe, recorta con elipsis. */
function fitRootPictureCaption(
  ctx: CanvasRenderingContext2D,
  raw: string,
  maxW: number,
  maxH: number,
  family: string,
  baseFs: number,
  minFs: number,
): { lines: string[]; fontSize: number; lineH: number } | null {
  const clean = raw
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .map((ln) => ln.replace(/\s+/g, " ").trim())
    .filter(Boolean)
    .join(" ");
  if (!clean || maxW < 12 || maxH < 8) return null;
  const words = clean.split(" ").filter(Boolean).slice(0, 80);
  for (let fs = baseFs; fs >= minFs - 0.001; fs -= 0.5) {
    const lineH = fs * 1.16;
    const maxLines = Math.min(2, Math.max(0, Math.floor((maxH + 0.6) / lineH)));
    if (maxLines < 1) continue;
    ctx.save();
    ctx.font = `800 ${fs}px ${family}`;
    const ellipsisOf = (text: string): string => {
      if (ctx.measureText(text).width <= maxW) return text;
      let t = text;
      while (t.length > 1 && ctx.measureText(`${t}…`).width > maxW) t = t.slice(0, -1);
      return `${t.trimEnd()}…`;
    };
    const lines: string[] = [];
    let cur = "";
    let idx = 0;
    let overflow = false;
    while (idx < words.length) {
      const word = words[idx];
      const cand = cur ? `${cur} ${word}` : word;
      if (ctx.measureText(cand).width <= maxW) {
        cur = cand;
        idx++;
        continue;
      }
      if (cur) {
        if (lines.length + 1 >= maxLines) {
          overflow = true;
          break;
        }
        lines.push(cur);
        cur = "";
        continue;
      }
      /* Palabra más larga que el ancho disponible: se recorta en su línea. */
      cur = ellipsisOf(word);
      idx++;
      if (idx < words.length) overflow = true;
    }
    if (cur) lines.push(cur);
    if (overflow && lines.length > 0) {
      const last = lines[lines.length - 1] ?? "";
      if (!last.endsWith("…")) lines[lines.length - 1] = ellipsisOf(`${last}…`);
    }
    ctx.restore();
    if (lines.length > 0 && lines.length <= maxLines) return { lines, fontSize: fs, lineH };
  }
  return null;
}

/** Tamaño nominal de la imagen central por `picture.size` (el modelo decide la
 *  caja real; esto solo orienta proporciones de padding/acento). */
const ROOT_PICTURE_SIZES: Record<"s" | "m" | "l", number> = { s: 200, m: 240, l: 280 };

/**
 * Raíz-imagen: imagen grande protagonista (≈200–280 px según `picture.size`,
 * recorte cover y esquinas suaves) con el título opcional debajo. Respeta
 * exactamente la caja que calcula el modelo (`enramadaNodeBox(node, true)`) y
 * se auto-ajusta dentro de ella; sin `picture`, la raíz se dibuja como siempre.
 */
function drawRootPictureCard(
  ctx: CanvasRenderingContext2D,
  node: EnramadaNode,
  theme: EnramadaTheme,
  nowMs: number,
  reduced: boolean,
  showOnlyKeywords: boolean,
): void {
  const pic = node.picture;
  if (!pic) return;
  const box = enramadaNodeBox(node, true);
  const w = Math.max(88, box.w);
  const h = Math.max(72, box.h);
  const x0 = -w / 2;
  const y0 = -h / 2;
  const accent = node.color && /^#[0-9a-f]{6}$/i.test(node.color) ? node.color : theme.accent;
  const family = fontStackFor(theme);
  const size = rootPictureSizeOf(node);
  const sizeK = ROOT_PICTURE_SIZES[size] / ROOT_PICTURE_SIZES.m;
  const radius = Math.round(Math.max(16, Math.min(30, Math.min(w, h) * 0.095)));
  const accentW = 1.5 + 0.35 * sizeK;
  const captionText = (visibleNodeTitle(node, showOnlyKeywords) || "").replace(/\r\n?/g, "\n").replace(/[^\S\n]+/g, " ").trim();
  /* Geometría interior EXACTA del modelo (`pictureInnerRect(node, true)`):
     marco de 12 px y banda de título bajo la imagen, dentro de la caja real. */
  const modelInner = pictureInnerRect(node, true);
  const capH = captionText ? modelInner.captionH : 0;
  const inner = {
    x: modelInner.x,
    y: modelInner.y,
    w: Math.max(16, modelInner.w),
    h: Math.max(16, capH > 0 ? modelInner.h : Math.max(16, h - 24)),
  };
  ctx.save();
  /* Sombra y cuerpo de tarjeta (mismo lenguaje que la tarjeta de imagen). */
  ctx.shadowColor = "rgba(0,0,0,0.58)";
  ctx.shadowBlur = 26;
  ctx.shadowOffsetY = 9;
  roundRectPath(ctx, x0, y0, w, h, radius);
  const bg = ctx.createLinearGradient(x0, y0, x0 + w * 0.45, y0 + h);
  bg.addColorStop(0, "#1d1336");
  bg.addColorStop(0.55, "#120c24");
  bg.addColorStop(1, "#0b0716");
  ctx.fillStyle = bg;
  ctx.fill();
  ctx.shadowColor = "transparent";
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;
  ctx.strokeStyle = hexAlpha(accent, 0.82);
  ctx.lineWidth = accentW;
  ctx.stroke();
  /* Foto protagonista: recorte cover centrado con esquinas suaves. */
  const rImg = Math.round(Math.max(12, Math.min(22, Math.min(inner.w, inner.h) * 0.085)));
  ctx.save();
  roundRectPath(ctx, inner.x, inner.y, inner.w, inner.h, rImg);
  ctx.clip();
  const img = imageOf(pic.src);
  if (img) {
    const iw = img.naturalWidth || img.width || pic.w || 1;
    const ih = img.naturalHeight || img.height || pic.h || 1;
    const k = Math.max(inner.w / Math.max(1, iw), inner.h / Math.max(1, ih));
    const dw = iw * k;
    const dh = ih * k;
    try {
      ctx.drawImage(img, inner.x + (inner.w - dw) / 2, inner.y + (inner.h - dh) / 2, dw, dh);
    } catch {
      // imagen no disponible: queda el fondo degradado
    }
  } else {
    const ph = ctx.createLinearGradient(inner.x, inner.y, inner.x + inner.w, inner.y + inner.h);
    ph.addColorStop(0, mixHexHex("#241347", accent, 0.36));
    ph.addColorStop(0.55, "#170f30");
    ph.addColorStop(1, mixHexHex("#0d1830", theme.pollen, 0.28));
    ctx.fillStyle = ph;
    ctx.fillRect(inner.x, inner.y, inner.w, inner.h);
    /* Glifo sobrio de imagen mientras carga (o si no hay bitmap). */
    const gx = inner.x + inner.w / 2;
    const gy = inner.y + inner.h / 2;
    const gs = Math.min(inner.w, inner.h) * 0.2;
    ctx.strokeStyle = hexAlpha(theme.textMain, 0.55);
    ctx.lineWidth = 2.4;
    roundRectPath(ctx, gx - gs, gy - gs * 0.78, gs * 2, gs * 1.56, gs * 0.28);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(gx - gs * 0.42, gy - gs * 0.28, gs * 0.18, 0, TAU);
    ctx.fillStyle = hexAlpha(theme.textMain, 0.55);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(gx - gs * 0.78, gy + gs * 0.62);
    ctx.lineTo(gx - gs * 0.16, gy - gs * 0.1);
    ctx.lineTo(gx + gs * 0.18, gy + gs * 0.26);
    ctx.lineTo(gx + gs * 0.46, gy - gs * 0.02);
    ctx.lineTo(gx + gs * 0.82, gy + gs * 0.62);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  roundRectPath(ctx, inner.x, inner.y, inner.w, inner.h, rImg);
  ctx.strokeStyle = hexAlpha(accent, 0.5);
  ctx.lineWidth = 1.4;
  ctx.stroke();
  /* Título opcional debajo de la foto: centrado, auto-ajustado y con elipsis. */
  if (captionText && capH > 0) {
    const baseFs = Math.round(Math.max(14, Math.min(21, Math.min(w, h) * 0.078)) * 2) / 2;
    const fit = fitRootPictureCaption(ctx, captionText, inner.w - 4, capH - 4, family, baseFs, 10.5);
    if (fit) {
      const blockH = fit.lines.length * fit.lineH;
      const rowCy = inner.y + inner.h + capH / 2 + 1;
      const top = rowCy - blockH / 2;
      ctx.font = `800 ${fit.fontSize}px ${family}`;
      ctx.fillStyle = theme.textMain;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      for (let i = 0; i < fit.lines.length; i++) {
        ctx.fillText(fit.lines[i] ?? "", 0, top + fit.lineH * (i + 0.5) + 0.5);
      }
    }
  }
  if (!reduced) {
    /* Respiración mínima del borde: la foto se siente viva sin distraer. */
    const beat = 0.5 + 0.5 * Math.sin(nowMs * 0.002);
    ctx.save();
    roundRectPath(ctx, inner.x, inner.y, inner.w, inner.h, rImg);
    ctx.strokeStyle = hexAlpha(accent, 0.14 + 0.14 * beat);
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}

/** Tarjeta de ítem-imagen: marco oscuro del tema, miniatura recortada y título opcional. */
function drawPictureCard(
  ctx: CanvasRenderingContext2D,
  node: EnramadaNode,
  isRoot: boolean,
  theme: EnramadaTheme,
  nowMs: number,
  reduced: boolean,
  number?: string,
  showOnlyKeywords = false,
): void {
  if (isRoot) {
    drawRootPictureCard(ctx, node, theme, nowMs, reduced, showOnlyKeywords);
    return;
  }
  const pic = node.picture;
  if (!pic) return;
  const box = enramadaNodeBox(node, isRoot);
  const w = box.w;
  const h = box.h;
  const x0 = -w / 2;
  const y0 = -h / 2;
  const inner = pictureInnerRect(node);
  const accent = node.color && /^#[0-9a-f]{6}$/i.test(node.color) ? node.color : theme.accent;
  ctx.save();
  
  ctx.shadowColor = "rgba(0,0,0,0.55)";
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 6;
  roundRectPath(ctx, x0, y0, w, h, 18);
  const bg = ctx.createLinearGradient(x0, y0, x0 + w * 0.45, y0 + h);
  bg.addColorStop(0, "#1b1233");
  bg.addColorStop(0.55, "#120c24");
  bg.addColorStop(1, "#0b0716");
  ctx.fillStyle = bg;
  ctx.fill();
  ctx.shadowColor = "transparent";
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;
  ctx.strokeStyle = hexAlpha(accent, 0.75);
  ctx.lineWidth = 1.6;
  ctx.stroke();
  /* Marco de la foto. */
  const rImg = Math.min(13, Math.max(6, Math.min(inner.w, inner.h) * 0.12));
  ctx.save();
  roundRectPath(ctx, inner.x, inner.y, inner.w, inner.h, rImg);
  ctx.clip();
  const img = imageOf(pic.src);
  if (img) {
    const iw = img.naturalWidth || img.width || pic.w || 1;
    const ih = img.naturalHeight || img.height || pic.h || 1;
    const k = Math.max(inner.w / Math.max(1, iw), inner.h / Math.max(1, ih));
    const dw = iw * k;
    const dh = ih * k;
    try {
      ctx.drawImage(img, inner.x + (inner.w - dw) / 2, inner.y + (inner.h - dh) / 2, dw, dh);
    } catch {
      // imagen no disponible: queda el fondo degradado
    }
  } else {
    const ph = ctx.createLinearGradient(inner.x, inner.y, inner.x + inner.w, inner.y + inner.h);
    ph.addColorStop(0, mixHexHex("#241347", accent, 0.32));
    ph.addColorStop(0.55, "#170f30");
    ph.addColorStop(1, mixHexHex("#0d1830", theme.pollen, 0.25));
    ctx.fillStyle = ph;
    ctx.fillRect(inner.x, inner.y, inner.w, inner.h);
    /* Glifo sobrio de imagen mientras carga (o si no hay bitmap). */
    const gx = inner.x + inner.w / 2;
    const gy = inner.y + inner.h / 2;
    const gs = Math.min(inner.w, inner.h) * 0.2;
    ctx.strokeStyle = hexAlpha(theme.textMain, 0.55);
    ctx.lineWidth = 2;
    roundRectPath(ctx, gx - gs, gy - gs * 0.78, gs * 2, gs * 1.56, gs * 0.28);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(gx - gs * 0.42, gy - gs * 0.28, gs * 0.18, 0, TAU);
    ctx.fillStyle = hexAlpha(theme.textMain, 0.55);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(gx - gs * 0.78, gy + gs * 0.62);
    ctx.lineTo(gx - gs * 0.16, gy - gs * 0.1);
    ctx.lineTo(gx + gs * 0.18, gy + gs * 0.26);
    ctx.lineTo(gx + gs * 0.46, gy - gs * 0.02);
    ctx.lineTo(gx + gs * 0.82, gy + gs * 0.62);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  roundRectPath(ctx, inner.x, inner.y, inner.w, inner.h, rImg);
  ctx.strokeStyle = hexAlpha(accent, 0.45);
  ctx.lineWidth = 1.2;
  ctx.stroke();
  /* Título/leyenda opcional + chip de numeración aparte. */
  const family = fontStackFor(theme);
  const chipLabel = (number ?? "").trim();
  const chip = !isRoot && chipLabel ? measureNumberChip(ctx, chipLabel, family, 9.5, 5, 15.5, 800) : null;
  const caption = (visibleNodeTitle(node, showOnlyKeywords) || "").replace(/\s+/g, " ").trim();
  if (caption && inner.captionH > 0) {
    const rowCy = inner.y + inner.h + inner.captionH / 2 + 2;
    let tx = x0 + 12;
    if (chip) {
      drawNumberChip(ctx, chip, tx, rowCy, numberChipColors(node.color ?? theme.accent));
      tx += chip.w + 6;
    }
    const fs = isRoot ? 14 : 12.5;
    ctx.font = `700 ${fs}px ${family}`;
    ctx.fillStyle = theme.textMain;
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    const maxW = Math.max(20, x0 + w - 12 - tx);
    let txt = caption;
    if (ctx.measureText(txt).width > maxW) {
      while (txt.length > 1 && ctx.measureText(`${txt}…`).width > maxW) txt = txt.slice(0, -1);
      txt = `${txt.trimEnd()}…`;
    }
    ctx.fillText(txt, tx, rowCy + 0.5);
  } else if (chip) {
    /* Sin leyenda: el número va sobre la esquina de la foto con pill oscuro. */
    const cy = inner.y + chip.h / 2 + 7;
    ctx.save();
    roundRectPath(ctx, inner.x + 6, inner.y + 6, chip.w + 10, chip.h + 2, 10);
    ctx.fillStyle = "rgba(6,4,14,0.62)";
    ctx.fill();
    ctx.restore();
    drawNumberChip(ctx, chip, inner.x + 11, cy, numberChipColors(node.color ?? theme.accent));
  }
  if (!reduced) {
    /* Respiración mínima del borde: la foto se siente viva sin distraer. */
    const beat = 0.5 + 0.5 * Math.sin(nowMs * 0.002);
    ctx.save();
    roundRectPath(ctx, inner.x, inner.y, inner.w, inner.h, rImg);
    ctx.strokeStyle = hexAlpha(accent, 0.12 + 0.12 * beat);
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}

function drawNodeArt(
  ctx: CanvasRenderingContext2D,
  node: EnramadaNode,
  isRoot: boolean,
  theme: EnramadaTheme,
  pal: TrunkPalette,
  nowMs = 0,
  reduced = true,
  number?: string,
  smartArtScene?: SmartArtScene | null,
  showOnlyKeywords = false,
  tableroFrame?: TableroRevealFrame | null,
  lang?: string,
): void {
  if (node.picture) {
    drawPictureCard(ctx, node, isRoot, theme, nowMs, reduced, number, showOnlyKeywords);
    return;
  }
  if (node.tablero) {
    const sbox = enramadaNodeBox(node, isRoot);
    /* «Solo palabras clave» también en Tablero: título visible sustituido sin
       tocar los datos guardados del tablero. */
    const tNode = showOnlyKeywords ? ({ ...node, title: visibleNodeTitle(node, true) } as EnramadaNode) : node;
    drawTableroBody(ctx, tNode, theme, {
      nowMs,
      reduced,
      isRoot,
      number,
      w: sbox.w,
      h: sbox.h,
      reveal: tableroFrame && tableroFrame.nodeId === node.id ? tableroFrame : null,
      lang,
    });
    return;
  }
  if (node.smartArt) {
    const sbox = enramadaNodeBox(node, isRoot);
    /* «Solo palabras clave» también en SmartArt: se pinta con el mismo nodo
       pero con el título visible ya sustituido (sin tocar los datos). */
    const artNode = showOnlyKeywords ? ({ ...node, title: visibleNodeTitle(node, true) } as EnramadaNode) : node;
    drawSmartArtBody(ctx, artNode, theme, { nowMs, reduced, isRoot, number, scene: smartArtScene, w: sbox.w, h: sbox.h });
    return;
  }
  if (node.style === "card") {
    drawCardBody(ctx, node, isRoot, theme);
    return;
  }
  if (node.style === "glass") {
    drawGlassBody(ctx, node, isRoot, theme);
    return;
  }
  if (node.style === "capsule") {
    drawCapsuleBody(ctx, node, isRoot, theme);
    return;
  }
  if (node.style === "bubble") {
    drawBubbleBody(ctx, node, isRoot, theme);
    return;
  }
  if (node.style === "medal") {
    drawMedalBody(ctx, node, isRoot, theme);
    return;
  }
  if (node.style === "disco") {
    const dbox = enramadaNodeBox(node, isRoot);
    drawLightDiscNode(
      ctx,
      { x: -dbox.w / 2, y: -dbox.h / 2, w: dbox.w, h: dbox.h },
      nowMs,
      theme as unknown as { accent?: string; accent2?: string; bgMid?: string; textMain?: string },
      { reduced },
    );
    return;
  }
  /* Pod orgánico: círculo base estirado en óvalo (semiejes reales de la caja)
   * sin deformar el texto; el aro de acento sigue la elipse. */
  const box = enramadaNodeBox(node, isRoot);
  const r = isRoot ? ENRAMADA_ROOT_RADIUS : ENRAMADA_POD_RADIUS;
  const rx = box.w / 2;
  const ry = box.h / 2;
  drawOrganicPod(ctx, { x: 0, y: 0 }, r, podPalette(pal, node.color), rx, ry);
  if (node.color) {
    ctx.save();
    ctx.globalAlpha = 0.82;
    ctx.strokeStyle = node.color;
    ctx.shadowColor = node.color;
    ctx.shadowBlur = 11;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.ellipse(0, 0, Math.max(4, rx - 1.6), Math.max(4, ry - 1.6), 0, 0, TAU);
    ctx.stroke();
    ctx.restore();
  }
}

/** Dibuja líneas ya ajustadas mostrando solo los primeros `visibleChars` caracteres
 *  (tecleo gradual). Conserva el inicio de cada línea completa para que el texto no
 *  baile al aparecer; dibuja el cursor al final de lo visible si `caret`. */
function drawTypedLines(
  ctx: CanvasRenderingContext2D,
  lines: string[],
  visibleChars: number,
  o: {
    x: number;
    top: number;
    lineH: number;
    align: "center" | "left";
    weight: number;
    font: string;
    fontSize: number;
    color: string;
    halo: string;
    haloW?: number;
  },
  caret: boolean,
): void {
  ctx.save();
  ctx.font = `${o.weight} ${o.fontSize}px ${o.font}`;
  ctx.textBaseline = "middle";
  ctx.textAlign = "left";
  ctx.lineJoin = "round";
  let budget = Math.max(0, Math.floor(Number.isFinite(visibleChars) ? visibleChars : 0));
  let caretX = o.x;
  let caretY = o.top + o.lineH / 2;
  let placed = false;
  for (let i = 0; i < lines.length; i++) {
    const full = lines[i];
    const y = o.top + o.lineH / 2 + i * o.lineH;
    const startX = o.align === "center" ? o.x - ctx.measureText(full).width / 2 : o.x;
    const take = Math.min(full.length, budget);
    if (take > 0) {
      const sub = full.slice(0, take);
      if (o.haloW !== 0) {
        ctx.strokeStyle = o.halo;
        ctx.lineWidth = o.haloW ?? 4;
        ctx.strokeText(sub, startX, y);
      }
      ctx.fillStyle = o.color;
      ctx.fillText(sub, startX, y);
      budget -= take;
    }
    if (budget <= 0) {
      if (caret) {
        const w = take > 0 ? ctx.measureText(full.slice(0, take)).width : 0;
        caretX = startX + w + Math.max(1, o.fontSize * 0.05);
        caretY = y;
        placed = true;
      }
      break;
    }
  }
  if (caret) {
    if (!placed) {
      const li = Math.max(0, lines.length - 1);
      const full = lines[li] ?? "";
      const y = o.top + o.lineH / 2 + li * o.lineH;
      const startX = o.align === "center" ? o.x - ctx.measureText(full).width / 2 : o.x;
      caretX = startX + ctx.measureText(full).width + Math.max(1, o.fontSize * 0.05);
      caretY = y;
    }
    ctx.fillStyle = o.color;
    ctx.globalAlpha = (Number.isFinite(ctx.globalAlpha) ? ctx.globalAlpha : 1) * 0.92;
    ctx.fillRect(caretX, caretY - o.fontSize * 0.48, Math.max(1.6, o.fontSize * 0.085), o.fontSize * 0.96);
  }
  ctx.restore();
}

/** Escritura a mano alzada (modalidad «Trazo a mano»): como `drawTypedLines`
 *  pero con avance continuo (admite fracción de carácter) y recorte por ancho
 *  real del texto, para que la tinta avance sedosa al ritmo de la mano. */
function drawWrittenLines(
  ctx: CanvasRenderingContext2D,
  lines: string[],
  visible: number,
  o: {
    x: number;
    top: number;
    lineH: number;
    align: "center" | "left";
    weight: number;
    font: string;
    fontSize: number;
    color: string;
    halo: string;
    haloW?: number;
  },
): void {
  const vis = Number.isFinite(visible) ? visible : 0;
  if (vis <= 0 || lines.length === 0) return;
  ctx.save();
  ctx.font = `${o.weight} ${o.fontSize}px ${o.font}`;
  ctx.textBaseline = "middle";
  ctx.textAlign = "left";
  ctx.lineJoin = "round";
  let budget = vis;
  for (let i = 0; i < lines.length; i++) {
    if (budget <= 0) break;
    const full = lines[i];
    if (!full) continue;
    const y = o.top + o.lineH / 2 + i * o.lineH;
    const fullW = ctx.measureText(full).width;
    const startX = o.align === "center" ? o.x - fullW / 2 : o.x;
    const paintFull = (): void => {
      if (o.haloW !== 0) {
        ctx.strokeStyle = o.halo;
        ctx.lineWidth = o.haloW ?? 4;
        ctx.strokeText(full, startX, y);
      }
      ctx.fillStyle = o.color;
      ctx.fillText(full, startX, y);
    };
    if (budget >= full.length) {
      paintFull();
      budget -= full.length;
      continue;
    }
    const whole = Math.floor(budget);
    const frac = budget - whole;
    const px0 = whole > 0 ? ctx.measureText(full.slice(0, whole)).width : 0;
    const px1 = ctx.measureText(full.slice(0, whole + 1)).width;
    const w = px0 + Math.max(0, px1 - px0) * Math.max(0, Math.min(1, frac));
    const m = Math.max(2, o.fontSize * 0.4);
    ctx.save();
    ctx.beginPath();
    ctx.rect(startX - m, y - o.fontSize * 1.15, w + m + 1, o.fontSize * 2.3);
    ctx.clip();
    paintFull();
    ctx.restore();
    budget = 0;
  }
  ctx.restore();
}

/** Reparte la fracción escrita `frac` (0..1) entre título y nota según sus
 *  caracteres totales (el texto visible no debe saltar al cambiar de línea). */
function trazoWriteSplit(titleLines: string[], noteLines: string[] | null, frac: number): { title: number; note: number } {
  const tt = titleLines.reduce((a, l) => a + l.length, 0);
  const nt = noteLines ? noteLines.reduce((a, l) => a + l.length, 0) : 0;
  const total = tt + nt;
  if (total <= 0) return { title: 0, note: 0 };
  const chars = Math.max(0, Math.min(1, frac)) * total;
  return { title: Math.min(tt, chars), note: Math.max(0, chars - tt) };
}

/** Opciones de etiqueta para la modalidad «Trazo a mano». */
export interface TrazoLabelOpts {
  /** Fracción escrita 0..1 de título+nota (1 = texto completo manuscrito). */
  text: number;
}





export interface NodeTitlePlan {
  kind: "plate" | "round";
  /** Caja local (relativa al centro del nodo) del bloque de texto. */
  x: number;
  y: number;
  w: number;
  h: number;
  lineH: number;
  fontSize: number;
  lines: string[];
  align: "left" | "center";
  weight: number;
  family: string;
  color: string;
  halo: string;
  haloW: number;
  /** Prefijo textual (siempre "" cuando el número va en chip separado). */
  prefix: string;
  text: string;
  truncated: boolean;
  /** Coordenada x de dibujo de las líneas (plato: borde izquierdo; redondo: centro del texto). */
  drawX: number;
  /** Chip numérico separado a la izquierda del título (si el nodo lleva número). */
  chip?: {
    label: string;
    metrics: NumberChipMetrics;
    x: number;
    centerY: number;
    colors: ReturnType<typeof numberChipColors>;
  } | null;
  /** Centro del glifo de icono/marca en platos (alineado con la primera línea). */
  icon?: { cx: number; cy: number; r: number } | null;
  /** Nota auto-ajustada (texto plano) bajo el título (platos y redondos). */
  note?: {
    top: number;
    left: number;
    maxW: number;
    remH: number;
    baseSize: number;
    familyBody: string;
    text: string;
    /** Alineación del bloque (por defecto la del plan: plato izquierda, redondo centro). */
    align?: "left" | "center";
  };
}

/** Ancho de la línea más larga de un ajuste ya calculado (cacheado por ctx). */
const widestLineCache = new WeakMap<CanvasRenderingContext2D, Map<string, number>>();
function widestFitLine(ctx: CanvasRenderingContext2D, lines: readonly string[], font: string): number {
  let cache = widestLineCache.get(ctx);
  if (!cache) {
    cache = new Map();
    widestLineCache.set(ctx, cache);
  }
  const key = `${font}|${lines.join("\n")}`;
  const hit = cache.get(key);
  if (hit !== undefined) return hit;
  let widest = 0;
  try {
    ctx.save();
    ctx.font = font;
    for (const ln of lines) widest = Math.max(widest, ctx.measureText(ln).width);
    ctx.restore();
  } catch {
    widest = lines.reduce((m, ln) => Math.max(m, ln.length * 0.56 * Number(/(\d+(?:\.\d+)?)px/.exec(font)?.[1] ?? 12)), 0);
  }
  if (cache.size >= 512) cache.clear();
  cache.set(key, widest);
  return widest;
}

/** Chip numérico del nodo (null si no lleva número o es la raíz). */
function nodeNumberChip(
  ctx: CanvasRenderingContext2D,
  number: string | undefined,
  isRoot: boolean,
  plate: boolean,
  familyTitle: string,
): NumberChipMetrics | null {
  const label = (number ?? "").trim();
  if (!label || isRoot) return null;
  return plate
    ? measureNumberChip(ctx, label, familyTitle, 11, 5.5, 18, 800)
    : measureNumberChip(ctx, label, familyTitle, 9.6, 4.8, 15, 800);
}

export function planNodeTitle(
  ctx: CanvasRenderingContext2D,
  node: EnramadaNode,
  isRoot: boolean,
  theme: EnramadaTheme,
  rollup: EnramadaTaskRollup | null,
  number?: string,
  /** Modalidad «Trazo a mano»: mide y ajusta con la fuente manuscrita. */
  handwritten = false,
  /** «Mostrar solo palabras clave»: mide y pinta `effectiveKeyword` en vez del título. */
  showOnlyKeywords = false,
): NodeTitlePlan | null {
  if (node.smartArt || node.tablero || node.picture) return null;
  const prefix = "";
  const titleText = visibleNodeTitle(node, showOnlyKeywords);
  /* A7: TextArt del título con tamaño S/M/L (la imagen del nodo tiene prioridad). */
  const titleArt = node.image ? undefined : cleanTitleTextArt(node.titleTextArt);
  const titleArtScale = titleArt ? TITLE_TEXT_ART_SCALE[titleArt.size] : 1;
  const familyTitle = handwritten ? TRAZO_FONT_STACK : fontStackFor(theme);
  const familyBody = handwritten ? TRAZO_FONT_STACK : fontStackFor(theme, true);
  if (isPlateStyle(node.style)) {
    const box = enramadaNodeBox(node, isRoot);
    const w = box.w;
    const h = box.h;
    const hasIcon = !!node.icon;
    const hasArt = isIconArtId(node.iconArt);
    const hasHref = !!node.href;
    const hasImage = !!node.image;
    const hasFooter = !!node.task || !!rollup;
    const hasNote = !!node.note;
    const padX = platePadX(node, isRoot);
    /* El sticker de esquina (iconArt) sólo pisa el margen interior: no reserva
     * columna; el icono/marca sí ocupa un hueco compacto a la izquierda. */
    const contentLeft = -w / 2 + padX + (hasIcon ? PLATE_ICON_R * 2 + 2 : 0);
    let contentRight = w / 2 - padX - (hasHref ? 14 : 0);
    if (hasImage) {
      const imgLay = plateImageLayout(node, isRoot, box, hasFooter);
      contentRight = Math.min(contentRight, imgLay.left - 8);
    }
    contentRight = Math.max(contentLeft + 24, contentRight);
    const contentMaxW = contentRight - contentLeft;
    const chip = nodeNumberChip(ctx, number, isRoot, true, familyTitle);
    const chipGap = 5;
    const chipAdvance = chip ? chip.w + chipGap : 0;
    const titleLeft = contentLeft + chipAdvance;
    const titleMaxW = Math.max(22, contentMaxW - chipAdvance);
    const titleBase = (isRoot ? 19 : 16.5) * titleArtScale;
    const titleMin = isRoot ? 12 : 10.5;
    const noteSize = isRoot ? 13.5 : 12.8;
    const noteLineH = 16.5;
    /* Auto-fit hacia arriba: si la caja es más alta que su alto automático
     * (boxHeight), título y nota crecen hasta 2× / 1.75× con el ancho real. */
    const grow = nodeTextGrow(node, isRoot, box, NODE_TITLE_MAX_GROW);
    const titleBaseMax = titleBase * grow;
    const noteBaseMax = noteSize * Math.min(NODE_NOTE_MAX_GROW, grow);
    const noteReserveLine = grow > 1 ? noteBaseMax + 3.1 : noteLineH;
    const topPad = 8;
    const bottomPad = hasFooter ? 27 : 8;
    const availTop = -h / 2 + topPad;
    const availBottom = h / 2 - bottomPad;
    const availH = Math.max(20, availBottom - availTop);
    const iconCx = contentLeft - 2 - PLATE_ICON_R;
    const titleOpts = (maxH2: number): FitTitleOpts => ({
      keyPrefix: `plate|${node.style}|${isRoot ? "r" : "n"}|${hasArt ? 1 : 0}${hasIcon ? 1 : 0}${hasHref ? 1 : 0}${hasImage ? 1 : 0}${hasFooter ? 1 : 0}${hasNote ? 1 : 0}|${Math.round(w)}|${Math.round(titleMaxW * 10) / 10}|${chip ? chip.w : 0}|${Math.round(maxH2)}`,
      text: titleText,
      baseSize: titleBaseMax,
      minSize: titleMin,
      maxLines: 5,
      maxH: maxH2,
      font: familyTitle,
      weight: 700,
      lineHFor: (size) => size + Math.max(2.8, size * 0.22),
      maxWFor: () => titleMaxW,
    });
    if (hasNote) {
      const noteReserve = (hasFooter ? 1 : 2) * noteReserveLine + 2;
      const fit = fitTitle(ctx, titleOpts(Math.max(18, availH - noteReserve)));
      const blockH = fit.lines.length * fit.lineH;
      const noteTop = Math.min(availTop + blockH + 1, availBottom - 12);
      const firstLineY = availTop + fit.lineH / 2;
      return {
        kind: "plate",
        x: titleLeft,
        y: availTop,
        w: titleMaxW,
        h: blockH,
        lineH: fit.lineH,
        fontSize: fit.fontSize,
        lines: fit.lines,
        align: "left",
        weight: 700,
        family: familyTitle,
        color: theme.textMain,
        halo: theme.textHalo,
        haloW: 4,
        prefix,
        text: titleText,
        truncated: fit.truncated,
        drawX: titleLeft,
        chip: chip
          ? { label: (number ?? "").trim(), metrics: chip, x: contentLeft, centerY: firstLineY, colors: numberChipColors(node.color ?? theme.accent) }
          : null,
        icon: hasIcon ? { cx: iconCx, cy: firstLineY, r: PLATE_ICON_R } : null,
        note: {
          top: noteTop,
          left: contentLeft,
          maxW: contentMaxW,
          remH: Math.max(12, availBottom - noteTop),
          baseSize: noteBaseMax,
          familyBody,
          text: node.note ?? "",
        },
      };
    }
    const fit = fitTitle(ctx, titleOpts(availH));
    const blockH = fit.lines.length * fit.lineH;
    const top = availTop + Math.max(0, (availH - blockH) / 2);
    const firstLineY = top + fit.lineH / 2;
    return {
      kind: "plate",
      x: titleLeft,
      y: top,
      w: titleMaxW,
      h: blockH,
      lineH: fit.lineH,
      fontSize: fit.fontSize,
      lines: fit.lines,
      align: "left",
      weight: 700,
      family: familyTitle,
      color: theme.textMain,
      halo: theme.textHalo,
      haloW: 4,
      prefix,
      text: titleText,
      truncated: fit.truncated,
      drawX: titleLeft,
      chip: chip
        ? { label: (number ?? "").trim(), metrics: chip, x: contentLeft, centerY: firstLineY, colors: numberChipColors(node.color ?? theme.accent) }
        : null,
      icon: hasIcon ? { cx: iconCx, cy: firstLineY, r: PLATE_ICON_R } : null,
    };
  }
  /* Texto de nodos redondos (y disco): caja real en el mundo → elipse de
   * semiejes rx = box.w/2, ry = box.h/2. La cuerda disponible se calcula sobre
   * la elipse (en círculo compacto 88/124 coincide con la fórmula histórica) y
   * el texto se reparte en líneas más largas al estirar el óvalo, sin deformar
   * las letras ni girar el texto en vertical. */
  const box = enramadaNodeBox(node, isRoot);
  const rx = box.w / 2;
  const ry = box.h / 2;
  const baseSize = (isRoot ? 21 : 15.5) * titleArtScale;
  const minSize = isRoot ? 12 : 9.5;
  /* Auto-fit hacia arriba: al agrandar el alto (boxHeight) el título crece
   * hasta 2× su base (la nota, más abajo, hasta 1.75×) si el ancho lo permite. */
  const grow = nodeTextGrow(node, isRoot, box, NODE_TITLE_MAX_GROW);
  const maxTitleSize = baseSize * grow;
  const hasPill = !!node.task || !!rollup;
  const maxH = ry * (isRoot ? 1.56 : 1.58) - (hasPill ? 10 : 0);
  const chip = nodeNumberChip(ctx, number, isRoot, false, familyTitle);
  const chipGap = 4.5;
  const chipAdvance = chip ? chip.w + chipGap : 0;
  const noteText = typeof node.note === "string" ? node.note : "";
  if (!noteText.trim()) {
    const fit = fitTitle(ctx, {
      keyPrefix: `round|${isRoot ? "r" : "n"}|${hasPill ? 1 : 0}|${Math.round(box.w)}x${Math.round(box.h)}|${chip ? chip.w : 0}`,
      text: titleText,
      baseSize: maxTitleSize,
      minSize,
      maxLines: 5,
      maxH,
      font: familyTitle,
      weight: 700,
      lineHFor: (size) => size + Math.max(2.4, size * 0.22),
      maxWFor: (n, lineH) => {
        const half = Math.min(ry * 0.9, (n * lineH) / 2 + 2);
        const k = ry > 0 ? half / ry : 1;
        const chord = 2 * rx * Math.sqrt(Math.max(0, 1 - k * k));
        const room = Math.max(24, Math.min(rx * 1.68, chord * 0.9));
        return Math.max(18, room - chipAdvance);
      },
    });
    const blockH = fit.lines.length * fit.lineH;
    const centerY = hasPill ? -4 : 0;
    const top = centerY - blockH / 2;
    let textX = 0;
    let chipPlan: NodeTitlePlan["chip"] = null;
    if (chip) {
      const widest = widestFitLine(ctx, fit.lines, `700 ${fit.fontSize}px ${familyTitle}`);
      const groupW = chip.w + chipGap + widest;
      const groupLeft = -groupW / 2;
      textX = groupLeft + chip.w + chipGap + widest / 2;
      chipPlan = { label: (number ?? "").trim(), metrics: chip, x: groupLeft, centerY: top + fit.lineH / 2, colors: numberChipColors(node.color ?? theme.accent) };
    }
    return {
      kind: "round",
      x: textX - fit.maxW / 2,
      y: top,
      w: fit.maxW,
      h: blockH,
      lineH: fit.lineH,
      fontSize: fit.fontSize,
      lines: fit.lines,
      align: "center",
      weight: 700,
      family: familyTitle,
      color: theme.textMain,
      halo: theme.textHalo,
      haloW: 4.5,
      prefix,
      text: titleText,
      truncated: fit.truncated,
      drawX: textX,
      chip: chipPlan,
    };
  }
  /* Redondo CON nota: título + nota (texto plano auto-ajustado) apilados y
   * centrados dentro de la elipse real. Los anchos se calculan con la cuerda
   * disponible a la altura de cada bloque, iterando hasta que ambos quepan sin
   * desbordar; si el texto es enorme se reduce la fuente y sólo al final se
   * recorta con elipsis. */
  const centerY = hasPill ? -4 : 0;
  const gap = 2.5;
  const titleText2 = titleText.trim().length > 0 ? titleText : "";
  const noteBase = isRoot ? 13.5 : 12.8;
  const maxNoteBase = noteBase * Math.min(NODE_NOTE_MAX_GROW, grow);
  const noteMinLH = maxNoteBase + 3.1;
  const blockMaxH = Math.max(48, maxH);
  const availAt = (yAbs: number): number => {
    const k = Math.min(0.985, Math.max(0, (Math.abs(yAbs) + 1.5) / Math.max(1, ry)));
    const chord = 2 * rx * Math.sqrt(Math.max(0, 1 - k * k));
    return Math.max(24, Math.min(rx * 1.68, chord * 0.9));
  };
  const initialW = Math.max(24, Math.min(rx * 1.68, rx * 1.7));
  let wT = initialW;
  let wN = initialW;
  const titleBudget = Math.max(18, blockMaxH - noteMinLH - (titleText2 ? gap : 0));
  const fitRoundTitle = (maxW: number, maxH2: number): TitleFit => {
    if (!titleText2) {
      return { lines: [], fontSize: baseSize, lineH: baseSize * 1.22, maxW: Math.max(24, maxW), truncated: false };
    }
    return fitTitle(ctx, {
      keyPrefix: `round-note|${isRoot ? "r" : "n"}|${hasPill ? 1 : 0}|${Math.round(box.w)}x${Math.round(box.h)}|${chip ? chip.w : 0}|${Math.round(maxW)}|${Math.round(maxH2)}|${Math.round(wT)}|${Math.round(wN)}`,
      text: titleText2,
      baseSize: maxTitleSize,
      minSize,
      maxLines: 4,
      maxH: maxH2,
      font: familyTitle,
      weight: 700,
      lineHFor: (size) => size + Math.max(2.4, size * 0.22),
      maxWFor: () => Math.max(18, maxW),
    });
  };
  const fitRoundNote = (maxW: number, remH: number): NoteFit =>
    fitNote(ctx, familyBody, noteText, Math.max(24, maxW), Math.max(12, remH), maxNoteBase);
  let titleFit: TitleFit = fitRoundTitle(24, titleBudget);
  let noteFit: NoteFit = fitRoundNote(24, noteMinLH);
  let Ht = 0;
  let Hn = 0;
  let titleTop = centerY;
  let noteTop = centerY;
  for (let iter = 0; iter < 8; iter++) {
    titleFit = fitRoundTitle(Math.max(18, wT - chipAdvance), titleBudget);
    Ht = titleText2 ? titleFit.lines.length * titleFit.lineH : 0;
    const remForNote = Math.max(noteMinLH, blockMaxH - Ht - (Ht > 0 ? gap : 0));
    noteFit = fitRoundNote(wN, remForNote);
    Hn = noteFit.lines.length * noteFit.lineH;
    const total = Ht + (Ht > 0 ? gap : 0) + Hn;
    const top = centerY - total / 2;
    titleTop = top;
    const titleBottom = top + Ht;
    noteTop = titleBottom + (Ht > 0 ? gap : 0);
    const bottom = noteTop + Hn;
    const reqWT = titleText2 ? Math.max(18, availAt(Math.max(Math.abs(titleTop), Math.abs(titleBottom))) - chipAdvance) : wT;
    const reqWN = Math.max(24, availAt(Math.max(Math.abs(noteTop), Math.abs(bottom))));
    const nextWT = Math.min(wT, reqWT);
    const nextWN = Math.min(wN, reqWN);
    const stable = Math.abs(nextWT - wT) < 0.5 && Math.abs(nextWN - wN) < 0.5;
    wT = nextWT;
    wN = nextWN;
    if (stable) break;
  }
  /* Recalcular con los anchos finales (el plan y el dibujo usan el mismo fit). */
  titleFit = fitRoundTitle(Math.max(18, wT - chipAdvance), titleBudget);
  Ht = titleText2 ? titleFit.lines.length * titleFit.lineH : 0;
  noteFit = fitRoundNote(wN, Math.max(noteMinLH, blockMaxH - Ht - (Ht > 0 ? gap : 0)));
  Hn = noteFit.lines.length * noteFit.lineH;
  const totalBlockH = Ht + (Ht > 0 ? gap : 0) + Hn;
  const blockTop = centerY - totalBlockH / 2;
  const titleBottom2 = blockTop + Ht;
  const finalNoteTop = titleBottom2 + (Ht > 0 ? gap : 0);
  let textX = 0;
  let chipPlan: NodeTitlePlan["chip"] = null;
  if (chip) {
    const widest = widestFitLine(ctx, titleFit.lines, `700 ${titleFit.fontSize}px ${familyTitle}`);
    const groupW = chip.w + chipGap + widest;
    const groupLeft = -groupW / 2;
    textX = groupLeft + chip.w + chipGap + widest / 2;
    chipPlan = {
      label: (number ?? "").trim(),
      metrics: chip,
      x: groupLeft,
      centerY: blockTop + (titleText2 ? titleFit.lineH / 2 : 0),
      colors: numberChipColors(node.color ?? theme.accent),
    };
  }
  return {
    kind: "round",
    x: textX - titleFit.maxW / 2,
    y: blockTop,
    w: titleFit.maxW,
    h: Ht,
    lineH: titleFit.lineH,
    fontSize: titleFit.fontSize,
    lines: titleFit.lines,
    align: "center",
    weight: 700,
    family: familyTitle,
    color: theme.textMain,
    halo: theme.textHalo,
    haloW: 4.5,
    prefix,
    text: titleText,
    truncated: titleFit.truncated,
    drawX: textX,
    chip: chipPlan,
    note: {
      top: finalNoteTop,
      left: 0,
      maxW: wN,
      remH: Hn + 0.01,
      baseSize: maxNoteBase,
      familyBody,
      text: noteText,
      align: "center",
    },
  };
}

/** Opciones de dibujo de una línea de título (compartidas con `drawFitLines`). */
interface TitleLineDrawOpts {
  x: number;
  top: number;
  align: "center" | "left";
  weight: number;
  font: string;
  color: string;
  halo: string;
  haloW?: number;
  lineH?: number;
  fontSize?: number;
}

/**
 * TextArt del TÍTULO del nodo (A7): dibuja las líneas del título con el
 * acabado elegido (mismos 12 acabados y paleta que el TextArt de nexos) y
 * tamaño S/M/L ya aplicado en `fit.fontSize`. Acepta `visibleChars` para
 * conservar el tecleo gradual de Presentar. Devuelve el borde inferior.
 */
function drawTitleTextArtLines(
  ctx: CanvasRenderingContext2D,
  fit: TitleFit,
  o: TitleLineDrawOpts,
  art: TitleTextArt,
  pal: LinkTextPalette,
  seed: number,
  visibleChars = Infinity,
): number {
  const style = art.style;
  const fs = fit.fontSize;
  const size: TitleTextArtSize = art.size;
  const font =
    style === "pixel"
      ? `700 ${fs}px ${LINK_LABEL_MONO}`
      : style === "ink"
        ? `italic 700 ${fs}px ${o.font}`
        : `${o.weight} ${fs}px ${o.font}`;
  const glyphsOf = (text: string): string[] => Array.from(text);
  let budget = Number.isFinite(visibleChars) ? Math.max(0, Math.floor(visibleChars)) : Infinity;
  ctx.save();
  ctx.font = font;
  ctx.textBaseline = "middle";
  ctx.textAlign = "center";
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  for (let li = 0; li < fit.lines.length; li++) {
    const full = fit.lines[li] ?? "";
    const all = glyphsOf(full);
    if (budget <= 0 && Number.isFinite(budget)) break;
    const take = Number.isFinite(budget) ? Math.min(all.length, budget) : all.length;
    budget -= take;
    const chars = all.slice(0, take);
    if (chars.length === 0) continue;
    const ys = o.top + fit.lineH / 2 + li * fit.lineH;
    const widths = chars.map((ch) => {
      if (ch === " ") return fs * 0.32;
      let w = 0;
      try {
        w = Number(ctx.measureText(ch).width) || 0;
      } catch {
        w = 0;
      }
      return w > 0 ? w : estimateLinkTextAdvance(ch, fs);
    });
    const trk = Math.max(0.25, fs * 0.03);
    const lineW = widths.reduce((a, w) => a + w, 0) + trk * Math.max(0, chars.length - 1);
    let cx = o.align === "center" ? o.x - lineW / 2 : o.x;
    const haloW = Math.max(1.8, fs * 0.13);
    const paintOne = (ch: string, gx: number, gy: number, gi: number): void => {
      if (ch === " ") return;
      const jitter = (linkTextUnit(seed, li * 31 + gi * 7 + 3) - 0.5) * (style === "pixel" ? 0 : fs * 0.035);
      ctx.save();
      ctx.translate(gx, gy + jitter);
      if (style === "pixel") {
        const ghost = 1.1 + linkTextUnit(seed, 200 + li * 9 + gi) * 1.1;
        ctx.fillStyle = hexAlpha(pal.pixelAccent, 0.55);
        ctx.fillText(ch, ghost, 0.5);
        ctx.fillStyle = pal.pixelText;
        ctx.fillText(ch, 0, 0.5);
        ctx.restore();
        return;
      }
      if (style === "neon") {
        ctx.strokeStyle = hexAlpha(pal.neonGlow, 0.22);
        ctx.lineWidth = haloW * 2.4;
        ctx.strokeText(ch, 0, 0.5);
        ctx.strokeStyle = hexAlpha(pal.neonGlow, 0.42);
        ctx.lineWidth = haloW * 1.25;
        ctx.strokeText(ch, 0, 0.5);
        ctx.strokeStyle = hexAlpha(pal.neonBase, 0.75);
        ctx.lineWidth = Math.max(1, haloW * 0.55);
        ctx.strokeText(ch, 0, 0.5);
        ctx.fillStyle = pal.neonText;
        ctx.fillText(ch, 0, 0.5);
        ctx.restore();
        return;
      }
      if (style === "engraved") {
        ctx.fillStyle = hexAlpha(pal.engraveLight, 0.55);
        ctx.fillText(ch, 1.1, 1.1 + 0.5);
        ctx.fillStyle = hexAlpha(pal.engraveDark, 0.9);
        ctx.fillText(ch, -0.9, -0.9 + 0.5);
        ctx.strokeStyle = hexAlpha(pal.halo, 0.5);
        ctx.lineWidth = haloW;
        ctx.strokeText(ch, 0, 0.5);
        ctx.fillStyle = pal.engraveText;
        ctx.fillText(ch, 0, 0.5);
        ctx.restore();
        return;
      }
      if (style === "ink") {
        ctx.fillStyle = hexAlpha(pal.ink, 0.5);
        ctx.fillText(ch, 1.3, 0.8);
        ctx.strokeStyle = hexAlpha(pal.ink, 0.52);
        ctx.lineWidth = haloW * 1.1;
        ctx.strokeText(ch, 0, 0.5);
        ctx.fillStyle = pal.inkText;
        ctx.fillText(ch, 0, 0.5);
        ctx.restore();
        return;
      }
      if (style === "leaves" || style === "carved" || style === "crystal" || style === "ribbon" || style === "tag") {
        const fills: Record<string, string> = {
          leaves: pal.leafText,
          carved: pal.woodText,
          crystal: pal.crystalText,
          ribbon: pal.metalText,
          tag: pal.metalText,
        };
        const shadowCol: Record<string, string> = {
          leaves: hexAlpha(pal.leafDark, 0.9),
          carved: hexAlpha(pal.woodDark, 0.95),
          crystal: hexAlpha(pal.crystalDark, 0.88),
          ribbon: hexAlpha(pal.metalDark, 0.9),
          tag: hexAlpha(pal.metalDark, 0.88),
        };
        const shDx = style === "carved" ? 1.2 : 0.9;
        const shDy = style === "carved" ? 1.6 : 1.1;
        ctx.fillStyle = shadowCol[style];
        ctx.fillText(ch, shDx, shDy + 0.5);
        ctx.strokeStyle =
          style === "leaves"
            ? hexAlpha(pal.leafDark, 0.55)
            : style === "carved"
              ? hexAlpha(pal.woodDark, 0.75)
              : style === "crystal"
                ? hexAlpha(pal.crystalLight, 0.55)
                : style === "tag"
                  ? hexAlpha(pal.metalDark, 0.7)
                  : hexAlpha(pal.halo, 0.5);
        ctx.lineWidth = haloW;
        ctx.strokeText(ch, 0, 0.5);
        ctx.fillStyle = fills[style];
        ctx.fillText(ch, 0, 0.5);
        if (style === "crystal") {
          ctx.strokeStyle = hexAlpha("#ffffff", 0.35);
          ctx.lineWidth = Math.max(0.7, fs * 0.035);
          ctx.strokeText(ch, -0.5, -0.3);
        }
        ctx.restore();
        return;
      }
      /* none / auto / wrapped: color del tema con contorno legible. */
      const fill = style === "wrapped" ? pal.text : o.color;
      const halo = style === "wrapped" ? pal.solid : o.halo;
      const hw = style === "wrapped" ? Math.max(2.8, fs * 0.2) : o.haloW ?? haloW;
      ctx.strokeStyle = hexAlpha(halo, 0.92);
      ctx.lineWidth = hw;
      ctx.strokeText(ch, 0, 0.5);
      ctx.fillStyle = fill;
      ctx.fillText(ch, 0, 0.5);
      ctx.restore();
    };
    if ((style === "leaves" || style === "ribbon") && Number.isFinite(budget) === false) {
      /* Hojas/colas discretas en los extremos de la línea. */
      if (style === "leaves") {
        const ly = ys + (linkTextUnit(seed, li * 17 + 1) - 0.5) * 2;
        linkLabelLeaf(ctx, cx - fs * 0.55, ly, fs * 0.44, fs * 0.2, -0.7, pal.leafLight, hexAlpha(pal.leafDark, 0.75));
        linkLabelLeaf(ctx, cx + lineW + fs * 0.1, ly, fs * 0.44, fs * 0.2, 0.7, pal.leafLight, hexAlpha(pal.leafDark, 0.75));
      }
    }
    for (let gi = 0; gi < chars.length; gi++) {
      const ch = chars[gi];
      const w = widths[gi];
      paintOne(ch, cx + w / 2, ys, gi);
      cx += w + trk;
    }
  }
  ctx.restore();
  void size;
  return o.top + fit.lines.length * fit.lineH;
}

function drawNodeLabel(
  ctx: CanvasRenderingContext2D,
  node: EnramadaNode,
  isRoot: boolean,
  theme: EnramadaTheme,
  rollup: EnramadaTaskRollup | null,
  number?: string,
  partial?: EnramadaTypewriterProgress | null,
  trazo?: TrazoLabelOpts | null,
  showOnlyKeywords = false,
): NodeTitlePlan | null {
  if (node.smartArt || node.tablero || node.picture) return null;
  const plan = planNodeTitle(ctx, node, isRoot, theme, rollup, number, !!trazo, showOnlyKeywords);
  if (!plan) return null;
  const familyTitle = plan.family;
  const familyBody = trazo ? TRAZO_FONT_STACK : fontStackFor(theme, true);
  /* Tecleo gradual: con «solo palabras clave» se conserva la fracción escrita
     del título completo aplicada al texto visible (misma duración de fase). */
  const shownTitle = plan.text;
  let typedTitleChars = 0;
  if (partial) {
    const want = Math.max(0, partial.titleChars);
    if (shownTitle === node.title) typedTitleChars = Math.min(node.title.length, want);
    else {
      const frac = Math.max(0, Math.min(1, want / Math.max(1, node.title.length)));
      typedTitleChars = Math.max(0, Math.min(shownTitle.length, Math.round(shownTitle.length * frac)));
    }
  }
  const fit = { lines: plan.lines, fontSize: plan.fontSize, lineH: plan.lineH, maxW: plan.w, truncated: plan.truncated };
  const writeFrac = trazo ? Math.max(0, Math.min(1, trazo.text)) : 1;
  /* A7: TextArt del título. La imagen del nodo gana (no se aplica el TextArt). */
  const titleArt = !node.image ? cleanTitleTextArt(node.titleTextArt) : undefined;
  const titleArtPal = titleArt ? linkLabelPalette(theme) : null;
  const titleArtSeed = linkTextHash(7, `titleTextArt:${node.id}`);
  const paintFitTitle = (fitLines: TitleFit, opts: TitleLineDrawOpts, typedChars?: number, caret?: boolean): void => {
    if (titleArt && titleArtPal && !trazo) {
      drawTitleTextArtLines(ctx, fitLines, opts, titleArt, titleArtPal, titleArtSeed, typedChars ?? Infinity);
      return;
    }
    if (typedChars !== undefined) drawTypedLines(ctx, fitLines.lines, typedChars, opts as Parameters<typeof drawTypedLines>[3], !!caret);
    else drawFitLines(ctx, fitLines, opts as Parameters<typeof drawFitLines>[2]);
  };
  if (plan.chip) drawNumberChip(ctx, plan.chip.metrics, plan.chip.x, plan.chip.centerY, plan.chip.colors);
  if (plan.kind === "plate") {
    const drawOpts = {
      x: plan.drawX,
      top: plan.y,
      lineH: plan.lineH,
      align: plan.align,
      weight: plan.weight,
      font: familyTitle,
      fontSize: plan.fontSize,
      color: plan.color,
      halo: plan.halo,
      haloW: plan.haloW,
    };
    if (plan.note) {
      const titleBottom = plan.y + plan.h;
      const noteTop = Math.min(titleBottom + 1, plan.note.top);
      const remH = Math.max(12, plan.note.remH + (plan.note.top - noteTop));
      const noteFit = fitNote(ctx, familyBody, plan.note.text, plan.note.maxW, remH, plan.note.baseSize);
      const noteOpts = { x: plan.note.left, top: noteTop, lineH: noteFit.lineH, align: plan.align, weight: 400, font: familyBody, fontSize: noteFit.size, color: theme.textNote, halo: plan.halo, haloW: 3 };
      if (trazo) {
        const split = trazoWriteSplit(fit.lines, noteFit.lines, writeFrac);
        drawWrittenLines(ctx, fit.lines, split.title, drawOpts);
        drawWrittenLines(ctx, noteFit.lines, split.note, noteOpts);
      } else if (partial) {
        drawTypedLines(ctx, fit.lines, typedTitleChars, drawOpts, partial.phase === "title" && partial.caret);
        drawTypedLines(ctx, noteFit.lines, partial.noteChars, noteOpts, partial.phase === "note" && partial.caret);
      } else {
        paintFitTitle(fit, {
          x: plan.drawX,
          top: plan.y,
          align: plan.align,
          weight: plan.weight,
          font: familyTitle,
          color: plan.color,
          halo: plan.halo,
          haloW: plan.haloW,
        });
        drawTypedLines(ctx, noteFit.lines, 1e9, noteOpts, false);
      }
    } else {
      if (trazo) {
        const split = trazoWriteSplit(fit.lines, null, writeFrac);
        drawWrittenLines(ctx, fit.lines, split.title, drawOpts);
      } else if (partial) {
        paintFitTitle(fit, drawOpts, typedTitleChars, partial.phase === "title" && partial.caret);
      } else {
        paintFitTitle(fit, {
          x: plan.drawX,
          top: plan.y,
          align: plan.align,
          weight: plan.weight,
          font: familyTitle,
          color: plan.color,
          halo: plan.halo,
          haloW: plan.haloW,
        });
      }
    }
    return plan;
  }
  const roundTitleOpts = { x: plan.drawX, top: plan.y, lineH: plan.lineH, align: "center" as const, weight: 700, font: familyTitle, fontSize: plan.fontSize, color: plan.color, halo: plan.halo, haloW: 4.5 };
  if (plan.note) {
    const noteFamily = plan.note.familyBody || familyBody;
    const noteFit = fitNote(ctx, noteFamily, plan.note.text, plan.note.maxW, plan.note.remH, plan.note.baseSize);
    const noteOpts = {
      x: plan.note.left,
      top: plan.note.top,
      lineH: noteFit.lineH,
      align: plan.note.align ?? plan.align,
      weight: 400,
      font: noteFamily,
      fontSize: noteFit.size,
      color: theme.textNote,
      halo: plan.halo,
      haloW: 3,
    };
    if (trazo) {
      const split = trazoWriteSplit(fit.lines, noteFit.lines, writeFrac);
      drawWrittenLines(ctx, fit.lines, split.title, roundTitleOpts);
      drawWrittenLines(ctx, noteFit.lines, split.note, noteOpts);
    } else {
      if (partial) paintFitTitle(fit, roundTitleOpts, typedTitleChars, partial.phase === "title" && partial.caret);
      else paintFitTitle(fit, roundTitleOpts);
      drawTypedLines(ctx, noteFit.lines, partial ? partial.noteChars : 1e9, noteOpts, !!partial && partial.phase === "note" && partial.caret);
    }
  } else if (trazo) {
    const split = trazoWriteSplit(fit.lines, null, writeFrac);
    drawWrittenLines(ctx, fit.lines, split.title, roundTitleOpts);
  } else if (partial) {
    paintFitTitle(fit, roundTitleOpts, typedTitleChars, partial.phase === "title" && partial.caret);
  } else {
    paintFitTitle(fit, roundTitleOpts);
  }
  return plan;
}

/** Caja (centro y lado) del icono ilustrado: pegatina en la esquina superior
 *  izquierda del plato o borde de la elipse (135°) en redondos. */
function iconArtBoxOf(node: EnramadaNode, isRoot: boolean): { cx: number; cy: number; size: number } | null {
  if (!isIconArtId(node.iconArt)) return null;
  const box = enramadaNodeBox(node, isRoot);
  if (isPlateStyle(node.style)) {
    const size = isRoot ? 38 : 32;
    /* pegatina en la esquina: asoma hacia fuera y sólo pisa el margen interior
     * (0.36×size = 11.5 en 32 px < padX 14/16), sin robar ancho al título */
    return { cx: -box.w / 2 - size * 0.14, cy: -box.h / 2 - size * 0.14, size };
  }
  const rx = box.w / 2;
  const ry = box.h / 2;
  const size = isRoot ? 36 : 30;
  /* borde de la elipse en 135° (arriba-izquierda), ligeramente hacia fuera */
  return { cx: -rx * 0.78, cy: -ry * 0.78, size };
}

function drawNodeIconArt(
  ctx: CanvasRenderingContext2D,
  node: EnramadaNode,
  isRoot: boolean,
  theme: EnramadaTheme,
): { cx: number; cy: number; size: number } | null {
  const at = iconArtBoxOf(node, isRoot);
  if (!at || !isIconArtId(node.iconArt)) return null;
  const img = iconArtImageOf(node.iconArt, iconArtSurfaceToneOf(theme));
  if (!img) return at;
  const { cx, cy, size } = at;
  ctx.save();
  /* Sin placa ni fondo: el icono se pinta tal cual sobre el nodo/fondo. Los
   * Isocons llegan ya teñidos (trazo claro en superficies oscuras y oscuro en
   * claras), así que se leen en cualquier tema sin añadir caja. */
  const iw = img.naturalWidth || img.width || size;
  const ih = img.naturalHeight || img.height || size;
  const k = Math.min(size / Math.max(1, iw), size / Math.max(1, ih));
  const dw = iw * k;
  const dh = ih * k;
  ctx.drawImage(img, cx - dw / 2, cy - dh / 2, dw, dh);
  ctx.restore();
  return at;
}

/** Marcas, enlace, imagen y tarea encima del arte del nodo (sin tapar el texto). */
function drawNodeDecor(
  ctx: CanvasRenderingContext2D,
  node: EnramadaNode,
  isRoot: boolean,
  theme: EnramadaTheme,
  rollup: EnramadaTaskRollup | null,
  plan?: NodeTitlePlan | null,
): void {
  if (node.smartArt || node.tablero || node.picture) return;
  const box = enramadaNodeBox(node, isRoot);
  const w = box.w;
  const h = box.h;
  const r = isRoot ? ENRAMADA_ROOT_RADIUS : ENRAMADA_POD_RADIUS;
  const img = imageOf(node.image);
  const today = enramadaTodayYmd();
  if (isPlateStyle(node.style)) {
    drawNodeIconArt(ctx, node, isRoot, theme);
    if (node.icon) {
      if (plan?.icon) drawIconGlyph(ctx, node.icon, plan.icon.cx, plan.icon.cy, plan.icon.r);
      else drawIconGlyph(ctx, node.icon, -w / 2 + platePadX(node, isRoot) + PLATE_ICON_R, -h / 2 + Math.min(27, Math.max(18, h * 0.31)), PLATE_ICON_R);
    }
    if (node.href) drawLinkGlyph(ctx, w / 2 - 27, -h / 2 + 26, 8.5);
    if (node.image) drawNodeImageThumb(ctx, node, isRoot, theme, img, !!node.task || !!rollup);
    drawCardFooter(ctx, node, isRoot, theme, rollup);
    drawTaskDueBadge(ctx, node, isRoot, theme, today);
    return;
  }
  const art = drawNodeIconArt(ctx, node, isRoot, theme);
  if (node.icon) drawIconGlyph(ctx, node.icon, box.w / 2 - r * 0.26, -box.h / 2 + r * 0.26, isRoot ? 13 : 11.5);
  if (node.href) {
    if (art) drawLinkGlyph(ctx, art.cx + art.size * 0.42, art.cy + art.size * 0.42, 6);
    else drawLinkGlyph(ctx, -box.w / 2 + r * 0.26, -box.h / 2 + r * 0.26, isRoot ? 10 : 9);
  }
  if (node.image) drawNodeImageThumb(ctx, node, isRoot, theme, img);
  const own = node.task;
  if (own || rollup) {
    const color = own ? ENRAMADA_TASK_STATUS_COLORS[own.status] : theme.accent;
    const pct = own ? (own.status === "done" ? 100 : own.progress) : rollup ? rollup.progress : 0;
    const label = own ? `${pct}%` : rollup ? `${rollup.done}/${rollup.total}` : "";
    /* misma posición que `taskFooterBoxOf` (hit.ts): caja real (óvalos con nota) */
    const rx = w / 2;
    const ry = h / 2;
    const px = node.image ? rx * TASK_FOOTER_POD_IMG_DX : 0;
    drawTaskPill(ctx, px, ry * TASK_FOOTER_POD_PILL_DY, label, color, !!own, theme);
  }
  drawTaskDueBadge(ctx, node, isRoot, theme, today);
}

/* ------------------------------------------------------------------ */
/* Desglose rápido: mini-ramas curvas con icono + etiqueta             */
/* ------------------------------------------------------------------ */

/** Glifo line-art del catálogo de iconos del desglose (coordenadas 24×24). */
function drawBreakdownIconGlyph(
  ctx: CanvasRenderingContext2D,
  icon: BreakdownIconId,
  cx: number,
  cy: number,
  size: number,
  color: string,
): void {
  const def = breakdownIconOf(icon);
  if (!def || !(size > 0)) return;
  const s = size / 24;
  ctx.save();
  ctx.translate(cx - size / 2, cy - size / 2);
  ctx.scale(s, s);
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 2.05 / s;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  for (const st of def.strokes) {
    if (st.t === "line") {
      ctx.beginPath();
      ctx.moveTo(st.x1, st.y1);
      ctx.lineTo(st.x2, st.y2);
      ctx.stroke();
    } else if (st.t === "circle") {
      ctx.beginPath();
      ctx.arc(st.cx, st.cy, st.r, 0, TAU);
      ctx.stroke();
    } else if (st.t === "dot") {
      ctx.beginPath();
      ctx.arc(st.cx, st.cy, st.r, 0, TAU);
      ctx.fill();
    } else if (st.t === "poly") {
      if (!st.pts.length) continue;
      ctx.beginPath();
      ctx.moveTo(st.pts[0][0], st.pts[0][1]);
      for (let i = 1; i < st.pts.length; i++) ctx.lineTo(st.pts[i][0], st.pts[i][1]);
      if (st.closed) ctx.closePath();
      ctx.stroke();
    } else if (st.t === "arc") {
      ctx.beginPath();
      ctx.arc(st.cx, st.cy, st.r, (st.a0 * Math.PI) / 180, (st.a1 * Math.PI) / 180, false);
      ctx.stroke();
    }
  }
  ctx.restore();
}

/** Bracito curvo parcial (t 0..1) con halo tenue + trazo accent. */
function traceBreakdownArm(
  ctx: CanvasRenderingContext2D,
  arm: BreakdownArm,
  t: number,
  accent: string,
  reduced: boolean,
): void {
  if (!(t > 0.001)) return;
  const steps = 14;
  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.beginPath();
  const p0 = breakdownArmPoint(arm, 0);
  ctx.moveTo(p0.x, p0.y);
  for (let k = 1; k <= steps; k++) {
    const p = breakdownArmPoint(arm, Math.min(1, (t * k) / steps));
    ctx.lineTo(p.x, p.y);
  }
  if (!reduced) {
    ctx.strokeStyle = hexAlpha(accent, 0.16);
    ctx.lineWidth = 6.4;
    ctx.stroke();
  }
  ctx.strokeStyle = hexAlpha(accent, 0.86);
  ctx.lineWidth = 2.05;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(arm.ax, arm.ay, 1.6 + 0.9 * t, 0, TAU);
  ctx.fillStyle = hexAlpha(accent, 0.92);
  ctx.fill();
  ctx.restore();
}

/**
 * Pinta el desglose rápido de los nodos indicados (mundo): ramitas curvas que
 * salen del borde libre del nodo, burbuja con icono y chip con etiqueta. La
 * animación es por filas escalonadas (`progress` 0..1); con `progress = 1`
 * queda en reposo. Texto siempre vectorial (no se hornea en capas).
 */
function drawBreakdowns(
  ctx: CanvasRenderingContext2D,
  map: EnramadaMap,
  theme: EnramadaTheme,
  hidden: Set<string>,
  entries: ReadonlyArray<{ nodeId: string; progress: number; alpha?: number }>,
  cull: WorldViewport | null,
  nowMs: number,
  reduced: boolean,
  skipRow?: { nodeId: string; index: number } | null,
): void {
  const measure = (text: string): number => {
    try {
      ctx.font = `600 ${BREAKDOWN_FONT_SIZE}px ${BREAKDOWN_FONT_STACK}`;
      const m = ctx.measureText(text);
      if (m && Number.isFinite(m.width)) return Math.max(18, m.width);
    } catch {
      // contexto mínimo de prueba
    }
    return estimateBreakdownTextWidth(text);
  };
  for (const entry of entries) {
    if (!entry || typeof entry.nodeId !== "string") continue;
    const progress = Math.max(0, Math.min(1, Number.isFinite(entry.progress) ? entry.progress : 0));
    const baseAlpha = Math.max(0, Math.min(1, entry.alpha === undefined ? 1 : Number.isFinite(entry.alpha) ? entry.alpha : 1));
    if (progress <= 0.001 || baseAlpha <= 0.001) continue;
    const node = nodeById(map, entry.nodeId);
    if (!node || hidden.has(node.id)) continue;
    const layout: BreakdownLayout | null = breakdownLayoutForNode(map, node, measure);
    if (!layout || layout.rows.length === 0) continue;
    if (cull) {
      const pad = 28;
      const bb = layout.bounds;
      if (bb.x + bb.w + pad < cull.x0 || bb.x - pad > cull.x1 || bb.y + bb.h + pad < cull.y0 || bb.y - pad > cull.y1) continue;
    }
    const accent = node.color && /^#[0-9a-f]{6}$/i.test(node.color) ? node.color : theme.accent;
    const breathe = reduced ? 0 : 0.5 + 0.5 * Math.sin(nowMs * 0.0022 + (enramadaHash(map.seed, node.id) % 628) / 100);
    const n = layout.rows.length;
    ctx.save();
    ctx.translate(node.x, node.y);
    for (const row of layout.rows) {
      const lp = breakdownRowProgress(progress, row.index, n);
      if (lp <= 0.001) continue;
      /* Por ítem: primero la ramita (~50 %), luego nace el chip con rebote y la etiqueta desliza. */
      const armT = breakdownEaseOutCubic(Math.min(1, lp / 0.5));
      const chipT = Math.max(0, Math.min(1, (lp - 0.42) / 0.36));
      const bubbleT = Math.max(0, Math.min(1, (lp - 0.46) / 0.42));
      const labelT = Math.max(0, Math.min(1, (lp - 0.5) / 0.42));

      ctx.save();
      ctx.globalAlpha = baseAlpha;
      traceBreakdownArm(ctx, row.arm, armT, accent, reduced);
      ctx.restore();

      /* Fila en edición in-place: el overlay DOM (píldora idéntica) la dibuja;
       * aquí solo queda el bracito para no duplicar chip/icono/texto. */
      if (skipRow && skipRow.nodeId === entry.nodeId && skipRow.index === row.index) continue;

      const slide = (1 - breakdownEaseOutCubic(chipT)) * -7 * layout.side;
      /* Chip (fondo + borde): aparece mientras el icono hace pop. */
      if (chipT > 0.001) {
        ctx.save();
        ctx.globalAlpha = baseAlpha * chipT;
        ctx.translate(slide, 0);
        roundRectPath(ctx, row.chip.x, row.chip.y, row.chip.w, row.chip.h, row.chip.h / 2);
        ctx.fillStyle = hexAlpha(theme.cardPlate, 0.94);
        ctx.fill();
        ctx.strokeStyle = hexAlpha(accent, 0.5);
        ctx.lineWidth = 1.2;
        ctx.stroke();
        ctx.restore();
      }
      /* Burbuja del icono con pop suave (rebote) + halo que respira. */
      if (bubbleT > 0.001) {
        const pop = reduced ? 1 : Math.max(0, breakdownEaseOutBack(bubbleT));
        const br = layout.iconR * pop;
        const bx = row.bx + slide;
        const by = row.by;
        if (br > 0.2) {
          if (!reduced) {
            ctx.save();
            ctx.globalAlpha = baseAlpha * bubbleT;
            ctx.globalCompositeOperation = "lighter";
            const gr = br + 6 + breathe * 1.8;
            const g = ctx.createRadialGradient(bx, by, br * 0.35, bx, by, gr);
            g.addColorStop(0, hexAlpha(accent, 0.22 + 0.08 * breathe));
            g.addColorStop(1, hexAlpha(accent, 0));
            ctx.fillStyle = g;
            ctx.beginPath();
            ctx.arc(bx, by, gr, 0, TAU);
            ctx.fill();
            ctx.restore();
          }
          ctx.save();
          ctx.globalAlpha = baseAlpha * bubbleT;
          ctx.beginPath();
          ctx.arc(bx, by, br, 0, TAU);
          ctx.fillStyle = theme.cardPlate;
          ctx.fill();
          ctx.strokeStyle = hexAlpha(accent, 0.92);
          ctx.lineWidth = 1.6;
          ctx.stroke();
          drawBreakdownIconGlyph(ctx, row.icon, bx, by, br * 1.26, accent);
          ctx.restore();
        }
      }
      /* Etiqueta corta del ítem. */
      if (labelT > 0.001) {
        ctx.save();
        ctx.globalAlpha = baseAlpha * labelT;
        ctx.translate(slide, 0);
        ctx.font = `600 ${BREAKDOWN_FONT_SIZE}px ${BREAKDOWN_FONT_STACK}`;
        ctx.textBaseline = "middle";
        ctx.textAlign = layout.side > 0 ? "left" : "right";
        ctx.fillStyle = theme.textMain;
        const tx = layout.side > 0 ? row.bx + layout.iconR + 5.5 : row.bx - layout.iconR - 5.5;
        ctx.fillText(row.text, tx, row.by + 0.4);
        ctx.restore();
      }
    }
    ctx.restore();
  }
}

/* ------------------------------------------------------------------ */
/* Fondo, cámara y foco                                                */
/* ------------------------------------------------------------------ */

export interface EnramadaCamera {
  /** punto del mundo que queda en el centro de la vista. */
  x: number;
  y: number;
  zoom: number;
}

/** Estado de tecleo gradual (estilo respuesta de IA) para un nodo en Presentar. */
export interface EnramadaTypewriterProgress {
  nodeId: string;
  /** Caracteres visibles del título (sin contar el número de numeración). */
  titleChars: number;
  /** Caracteres visibles de la nota (todos los formatos de nodo). */
  noteChars: number;
  phase: "title" | "note";
  /** Muestra el cursor parpadeante al final del texto visible. */
  caret: boolean;
}

export interface EnramadaFrame {
  width: number;
  height: number;
  nowMs: number;
  camera?: EnramadaCamera | null;
  worldW?: number;
  worldH?: number;
  /** LOD de arte en vuelos/zoom lejano: trazos y follaje simplificados (texto intacto). */
  liteArt?: boolean;
  selectedId?: string | null;
  /** Selección múltiple (marquee): ids extra que reciben un aro/halo secundario
   *  además del foco `selectedId` (que conserva el halo principal y la ruta). */
  selectedIds?: readonly string[] | null;
  /** Nexo seleccionado (nodo hijo al que entra la arista): se resalta la línea
   *  real del nexo y su rótulo sigue visible. null/ausente = sin nexo activo. */
  edgeSelectedId?: string | null;
  /** Selección múltiple de nexos: ids (nodos hijos) de todas las aristas
   *  seleccionadas; se resaltan todas igual que `edgeSelectedId` (que queda
   *  como foco/primero por compatibilidad). */
  edgeSelectedIds?: readonly string[] | null;
  /** Aristas que cambiarían al aplicar un tipo de nexo con la selección de
   *  nodos actual (sólo UI): se insinúan con un halo tenue. */
  affectedEdgeIds?: readonly string[] | null;
  /** Relación cruzada seleccionada en el editor (`map.relationships[].id`):
   *  recibe un halo extra al pintarse. null/ausente = sin cambio (exportaciones
   *  y demás salidas no lo pasan). */
  selectedRelId?: string | null;
  hoverId?: string | null;
  focusId?: string | null;
  dimOthers?: boolean;
  pointer?: EnramadaPointer | null;
  drawBackdrop?: boolean;
  /** Nodo bajo el arrastre que sería el nuevo padre si se suelta aquí. */
  dropTargetId?: string | null;
  /** Modo del soltado ordenado en curso: `"child"` = hacer hijo del destino
   *  (halo en el padre + chip «Hijo de …» + fantasma, sin línea), `"reorder"` =
   *  insertar antes/después (línea de inserción + fantasma). */
  dropMode?: "child" | "reorder" | null;
  /** Padre destino en modo hijo: recibe halo de acento y el chip «Hijo de …». */
  dropParentId?: string | null;
  /** Fantasma de inserción ordenada: caja donde caerá el nodo tras el reflujo.
   *  `label`: número destino (p. ej. "1.2") que verá el nodo al renumerar el sector. */
  dropGhost?: { x: number; y: number; w: number; h: number; shape: "round" | "plate"; label?: string } | null;
  /** Línea de inserción entre filas al reordenar en modo Ordenado (mundo). */
  dropLine?: { x1: number; y1: number; x2: number; y2: number } | null;
  /** Nodo que se está arrastrando (para no pintar su anillo como destino). */
  draggingId?: string | null;
  /** Resolución de las capas estáticas horneadas (por defecto `devicePixelRatio`).
   *  La captura 2× lo fija a su escala para que madera/etiquetas salgan nítidas. */
  layerDpr?: number;
  /** Tecleo gradual del nodo enfocado (solo con `crispText`): letras apareciendo
   *  una a una como respuesta de IA, con cursor al final. */
  typeProgress?: EnramadaTypewriterProgress | null;
  /** Sensación de llegada SIN capa a pantalla completa: pulso de luz que recorre
   *  los nexos desde la raíz hasta el nodo y un halo bajo el nodo (debajo del
   *  texto y las etiquetas). `progress` 0..1; `strength` ~0.5..1.15. */
  sensationGlow?: {
    nodeId: string;
    color: string;
    core?: string;
    progress: number;
    strength?: number;
  } | null;
  /** Desglose rápido visible: nodos con su avance 0..1 (revelado escalonado)
   *  y alfa opcional (p. ej. repliegue al salir). En edición, si falta, se
   *  muestra el del nodo seleccionado en reposo. */
  breakdowns?: ReadonlyArray<{ nodeId: string; progress: number; alpha?: number }> | null;
  /** Fila de desglose en edición in-place: pinta su bracito pero no el chip
   *  (lo dibuja el overlay DOM idéntico encima, sin duplicar texto). */
  breakdownEdit?: { nodeId: string; index: number } | null;
  /** Modalidad «Trazo a mano»: fases crudas por nodo (0..1). Los nodos sin
   *  entrada se pintan como siempre; los que la tienen se dibujan como los va
   *  trazando la mano (nexo → contorno → texto manuscrito → iconos) y la mano
   *  sigue la punta del trazo. `font` activa la letra manuscrita también en
   *  los nodos ya terminados (toda la presentación). */
  trazo?: TrazoFrameState | null;
  


  look?: EnramadaLookId | null;
  /** Interruptor «Papel» de los looks pictóricos (acuarela/boceto/tinta):
   *  true = lienzo crema; false/ausente = fondo real del tema. */
  lookPaper?: boolean;
  beforeLook?: (ctx: CanvasRenderingContext2D) => void;
  /** Modalidades de revelado «Linterna» / «Hormiguero» / «Pintura» (excluyentes con `trazo`). */
  revealFx?: RevealFxFrameState | null;
  

  tablero?: TableroRevealFrame | null;
  /** Idioma de las etiquetas propias del Tablero (PROS/CONTRAS, FODA, Ganador,
   *  Total…); ausente = `runtime.lang` o "es". */
  lang?: string;
  /** Capa de análisis IA (solo editor): puentes propuestos y lente de
   *  perspectiva. Ausente / `layerOn: false` ⇒ el render no dibuja nada
   *  (exportaciones, PNG, Presentar y HTML quedan idénticos). */
  analysisView?: AnalysisRenderView | null;
}

/** Estado de las modalidades de revelado «Linterna» / «Hormiguero» / «Pintura» en un fotograma. */
export interface RevealFxFrameState {
  mode: "linterna" | "hormiguero" | "pintura";
  /** Nodo que se está revelando (null = sin frente; la luz descansa en focusId). */
  nodeId: string | null;
  originId?: string | null;
  prevFocusId?: string | null;
  /** 0..1 frente sobre la arista origen→activo (raíz: 1). */
  front: number;
  /** 0..1 encendido/asentado del nodo activo (raíz: ignición). */
  settle: number;
  /** 0..1 vuelta de la luz (solo linterna). */
  returnFrac?: number;
  timeMs?: number;
  seed?: number;
  focusId?: string | null;
}

/** Estado de la modalidad «Trazo a mano» en un fotograma. */
export interface TrazoFrameState {
  /** Letra manuscrita en todos los nodos del mapa (no sólo en el que se traza). */
  font?: boolean;
  /** Fase cruda por id de nodo (0..1 en cada etapa). */
  nodes?: Record<string, TrazoNodePhase>;
}

/** Cámara que encuadra todo el mundo en la vista (centro + zoom). */
export function enramadaFitCamera(map: EnramadaMap, worldW: number, worldH: number, viewW: number, viewH: number): EnramadaCamera {
  let minX = 0, minY = 0, maxX = worldW, maxY = worldH;
  for (const n of map.nodes) {
    const box = enramadaNodeBox(n, n === rootOf(map));
    minX = Math.min(minX, box.x - 30);
    minY = Math.min(minY, box.y - 30);
    maxX = Math.max(maxX, box.x + box.w + 30);
    maxY = Math.max(maxY, box.y + box.h + 30);
  }
  const bw = Math.max(1, maxX - minX);
  const bh = Math.max(1, maxY - minY);
  const zoom = clamp(Math.min(viewW / bw, viewH / bh), 0.2, 2.4);
  return { x: (minX + maxX) / 2, y: (minY + maxY) / 2, zoom };
}

/** Cámara de foco sobre un nodo (recorrido guiado): zoom de foco y centrado. */
export function enramadaFocusCamera(node: EnramadaNode, isRoot: boolean, viewW: number, viewH: number, worldW: number, worldH: number): EnramadaCamera {
  const box = enramadaNodeBox(node, isRoot);
  const fit = Math.min(viewW / worldW, viewH / worldH);
  const wantZoom = Math.min(
    (viewW * 0.62) / Math.max(160, box.w * 2.4),
    (viewH * 0.58) / Math.max(160, box.h * 2.6),
  );
  const zoom = clamp(Math.max(fit, Math.min(2.5, wantZoom)), 0.35, 2.6);
  return { x: node.x, y: node.y, zoom };
}

/** Parte estática del fondo (tema + adorno fijo), sin fondo vivo ni grano. */
function drawBackdropTheme(ctx: CanvasRenderingContext2D, w: number, h: number, theme: EnramadaTheme): void {
  /* Tema «rejilla» (TRON): horizonte de rejilla en perspectiva con cian/ámbar. */
  if (theme && (theme as { name?: string }).name === "rejilla") {
    drawTronGridBackdrop(ctx, w, h, 0, { reduced: true, accent: "#22f5ff", accent2: "#ff9e2c", intensity: 0.9 });
    return;
  }
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, theme.bgTop);
  g.addColorStop(0.55, theme.bgMid);
  g.addColorStop(1, theme.bgBottom);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  const r = Math.max(w, h) * 0.62;
  const glow = ctx.createRadialGradient(w * 0.5, h * 0.46, 40, w * 0.5, h * 0.5, r);
  glow.addColorStop(0, theme.backdropGlowA);
  glow.addColorStop(0.5, theme.backdropGlowB);
  glow.addColorStop(1, "rgba(6,5,4,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h);
  /* neón: líneas de escaneo muy tenues sobre el fondo */
  if (theme.particleKind === "neon") {
    ctx.save();
    ctx.fillStyle = theme.accent;
    ctx.globalAlpha = 0.035;
    const step = Math.max(4, Math.round(h / 160));
    for (let y = 0; y < h; y += step * 2) ctx.fillRect(0, y, w, Math.max(1, Math.round(step * 0.5)));
    ctx.restore();
  }
  /* aurora: bandas verticales muy tenues cayendo desde arriba */
  if (theme.particleKind === "aurora") {
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    for (let i = 0; i < 4; i++) {
      const x = w * (0.1 + i * 0.26);
      const g = ctx.createLinearGradient(0, 0, 0, h * 0.85);
      g.addColorStop(0, i % 2 === 0 ? theme.pollen : theme.firefly);
      g.addColorStop(1, "rgba(0,0,0,0)");
      ctx.globalAlpha = 0.06;
      ctx.fillStyle = g;
      ctx.fillRect(x, 0, w * 0.12, h * 0.85);
    }
    ctx.restore();
  }
  /* nebulosa / prisma: polvo de estrellas fijo */
  if (theme.particleKind === "nebulosa" || theme.particleKind === "prisma") {
    const rnd = mulberry32(theme.particleKind === "nebulosa" ? 0x51a2 : 0x9a15);
    ctx.save();
    for (let i = 0; i < 46; i++) {
      const x = rnd() * w, y = rnd() * h;
      const s = 0.8 + rnd() * 1.4;
      ctx.globalAlpha = 0.08 + rnd() * 0.16;
      ctx.fillStyle = i % 3 === 0 ? theme.firefly : theme.pollen;
      ctx.fillRect(x, y, s, s);
    }
    ctx.restore();
  }
  /* tormenta: aguacero lejano fijo, muy sutil */
  if (theme.particleKind === "tormenta") {
    const rnd = mulberry32(0x570a);
    ctx.save();
    ctx.strokeStyle = theme.pollen;
    ctx.lineWidth = 1;
    for (let i = 0; i < 22; i++) {
      const x = rnd() * w, y = rnd() * h, len = 14 + rnd() * 30;
      ctx.globalAlpha = 0.04 + rnd() * 0.05;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x - len * 0.42, y + len);
      ctx.stroke();
    }
    ctx.restore();
  }
}

/** Grano fijo muy leve (puntos deterministas, sin ruido por píxel). */
function drawBackdropGrain(ctx: CanvasRenderingContext2D, w: number, h: number, theme: EnramadaTheme): void {
  const rnd = mulberry32(99);
  ctx.save();
  for (let i = 0; i < 260; i++) {
    const x = rnd() * w, y = rnd() * h;
    ctx.fillStyle = rnd() < 0.5 ? theme.grainLight : theme.grainDark;
    ctx.fillRect(x, y, 1.4, 1.4);
  }
  ctx.restore();
}

function drawBackdrop(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  theme: EnramadaTheme,
  backdrop?: EnramadaBackdrop,
  timeMs = 0,
  seed = 0,
  reduced = false,
): void {
  drawBackdropTheme(ctx, w, h, theme);
  drawLivingBackdrop(ctx, w, h, backdrop, timeMs, seed, reduced, theme);
  drawBackdropGrain(ctx, w, h, theme);
}

/** Clave corta determinista de una imagen de fondo para las cachés. */
function backgroundImageKeyOf(src: string | undefined): string {
  const s = typeof src === "string" ? src : "";
  if (!s) return "";
  return `${s.length}:${s.slice(0, 24)}:${s.slice(-24)}`;
}

/**
 * Imagen de fondo personalizada (A7 anexo): cubre el fondo completo
 * (`cover` centrado), con velo del tema para legibilidad. Si la imagen aún
 * no está lista devuelve false y queda el fondo del tema/backdrop intacto.
 */
function drawCustomBackgroundImageCover(
  g: CanvasRenderingContext2D,
  w: number,
  h: number,
  src: string,
  theme: EnramadaTheme,
): boolean {
  const img = imageOf(src);
  if (!img) return false;
  const iw = Number(img.naturalWidth) || Number(img.width) || 0;
  const ih = Number(img.naturalHeight) || Number(img.height) || 0;
  if (!(iw > 0) || !(ih > 0)) return false;
  try {
    const scale = Math.max(w / iw, h / ih);
    const dw = iw * scale;
    const dh = ih * scale;
    const dx = (w - dw) / 2;
    const dy = (h - dh) / 2;
    g.save();
    g.drawImage(img, dx, dy, dw, dh);
    /* Velo del tema: oscurece/tiñe lo justo para que nodos y texto respiren. */
    g.fillStyle = hexAlpha(theme.bgBottom, 0.34);
    g.fillRect(0, 0, w, h);
    const grad = g.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, hexAlpha(theme.bgTop, 0.3));
    grad.addColorStop(0.5, hexAlpha(theme.bgMid, 0.14));
    grad.addColorStop(1, hexAlpha(theme.bgBottom, 0.42));
    g.fillStyle = grad;
    g.fillRect(0, 0, w, h);
    g.restore();
    return true;
  } catch {
    return false;
  }
}

const STATIC_PAD = 140;

interface StaticLayers {
  under: HTMLCanvasElement | null;
  nodes: HTMLCanvasElement | null;
  ss: number;
  /** rectángulo del mundo que cubre la capa (origen x,y y tamaño w,h). */
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Crea un canvas offscreen con tamaño en píxeles, verificando que se puede pintar. */
function makeCanvasPx(pw: number, ph: number, cpu = false): HTMLCanvasElement | null {
  if (typeof document === "undefined" || typeof document.createElement !== "function") return null;
  try {
    const cv = document.createElement("canvas");
    cv.width = Math.max(1, Math.ceil(pw));
    cv.height = Math.max(1, Math.ceil(ph));
    if (cv.width < 1 || cv.height < 1) return null;
    

    const g = cv.getContext("2d", cpu ? { willReadFrequently: true } : undefined);
    if (!g) return null;
    return cv;
  } catch {
    return null;
  }
}

function makeLayer(w: number, h: number, ss: number, cpu = false): HTMLCanvasElement | null {
  return makeCanvasPx(w * ss, h * ss, cpu);
}

/* ------------------------------------------------------------------ */
/* Savia: vida semántica (respiración, savia que fluye y clima)        */
/* ------------------------------------------------------------------ */

/** Halos de respiración por estado/prioridad + anillos de «en curso»/«bloqueado» + motas de «hecho». */
function drawLifeBreath(
  ctx: CanvasRenderingContext2D,
  map: EnramadaMap,
  theme: EnramadaTheme,
  ordered: EnramadaNode[],
  root: EnramadaNode | null,
  hidden: Set<string>,
  dimmed: Set<string> | null,
  drives: Map<string, LifeNodeDrive>,
  t: number,
  viv: LifeVivacityProfile,
): void {
  if (viv.breath <= 0) return;
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  for (const node of ordered) {
    if (hidden.has(node.id)) continue;
    if (dimmed && !dimmed.has(node.id)) continue;
    const d = drives.get(node.id);
    if (!d || d.state === "none") continue;
    const isRoot = node === root;
    const box = enramadaNodeBox(node, isRoot);
    const half = Math.max(box.w, box.h) * 0.5;
    const h = enramadaHash(map.seed, `${node.id}:life`);
    const phase = (h % 628) / 100;
    const color = d.state === "done" ? theme.pollen : lifeStateColor(d.state);
    const baseTempo = d.state === "blocked" ? 0.0009 : 0.0013;
    const tempo = (baseTempo + d.priority * 0.0017) * Math.max(0.4, viv.speed);
    const wave = 0.5 + 0.5 * Math.sin(t * tempo + phase);
    const beat = d.urgent ? Math.pow(wave, 2.4) : wave;
    const calm = d.state === "done" ? 0.55 : 1;
    const alpha = Math.min(0.5, (0.07 + 0.14 * beat) * viv.breath * calm);
    const R = half + 26 + beat * (8 + d.priority * 6);
    const g = ctx.createRadialGradient(node.x, node.y, Math.max(8, half * 0.55), node.x, node.y, R);
    g.addColorStop(0, hexAlpha(color, alpha));
    g.addColorStop(0.55, hexAlpha(color, alpha * 0.45));
    g.addColorStop(1, hexAlpha(color, 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(node.x, node.y, R, 0, TAU);
    ctx.fill();

    if (d.state === "doing" || d.state === "blocked") {
      ctx.save();
      ctx.globalCompositeOperation = "source-over";
      ctx.strokeStyle = hexAlpha(color, Math.min(0.85, (d.state === "blocked" ? 0.5 : 0.7) * viv.breath));
      ctx.lineWidth = d.state === "blocked" ? 2 : 2.6;
      ctx.setLineDash(d.state === "blocked" ? [3, 9] : [18, 26]);
      ctx.lineDashOffset = -t * (d.state === "blocked" ? 0.006 : 0.03) * Math.max(0.4, viv.speed);
      const pad = d.state === "blocked" ? 7 : 10 + beat * 2;
      if (isPlateStyle(node.style)) {
        roundRectPath(ctx, box.x - pad, box.y - pad, box.w + pad * 2, box.h + pad * 2, 24);
      } else {
        ctx.beginPath();
        ctx.arc(node.x, node.y, half + pad + (isRoot ? 6 : 0), 0, TAU);
      }
      ctx.stroke();
      ctx.restore();
    }

    if (d.state === "done" && viv.motes > 0) {
      const motes = Math.max(1, Math.round(2 * viv.motes));
      for (let k = 0; k < motes; k++) {
        const u = fract(t * 0.00016 * (1 + k * 0.35) * Math.max(0.5, viv.speed) + (h % 100) / 100 + k * 0.37);
        const mx = node.x + Math.sin(t * 0.001 + h * 0.01 + k * 2.1) * box.w * 0.22;
        const my = node.y - box.h * 0.5 - 6 - u * 38;
        const a = Math.sin(Math.min(1, Math.max(0, u)) * Math.PI) * 0.5 * Math.min(1, viv.motes);
        if (a > 0.02) drawGlowDot(ctx, { x: mx, y: my }, 1.9, "#ffffff", theme.firefly, a);
      }
    }
  }
  ctx.restore();
}

/** Pulso de savia que viaja por la ruta raíz → foco y por las tareas «en curso». */
function drawLifeSap(
  ctx: CanvasRenderingContext2D,
  map: EnramadaMap,
  theme: EnramadaTheme,
  rt: EnramadaRuntime,
  ordered: EnramadaNode[],
  hidden: Set<string>,
  dimmed: Set<string> | null,
  drives: Map<string, LifeNodeDrive>,
  routeIds: string[],
  nowMs: number,
  t: number,
  reduced: boolean,
  viv: LifeVivacityProfile,
): void {
  if (reduced || viv.sap <= 0) return;
  const routeSet = new Set(routeIds);
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  ctx.lineCap = "round";
  for (const node of ordered) {
    if (!node.parentId || hidden.has(node.id)) continue;
    if (dimmed && !dimmed.has(node.id)) continue;
    const parent = nodeById(map, node.parentId);
    if (!parent) continue;
    const d = drives.get(node.id);
    const onRoute = routeSet.has(node.id);
    const doing = !!d && d.own && d.state === "doing";
    if (!onRoute && !doing) continue;
    const link = inheritedLink(node, map);
    if (link === "energy" || link === "bolt") continue;
    const prog = edgeProgressAt(rt, node, nowMs);
    if (prog <= 0.02) continue;
    const pts = edgePathPoints(map, rt, parent, node, link, t, reduced);
    if (!pts || pts.length < 2) continue;
    const limit = Math.max(2, Math.round(pts.length * prog));
    const color = doing && !onRoute ? lifeStateColor("doing") : theme.pollen;
    const pulses = onRoute ? 2 : 1;
    const speed = (onRoute ? 0.00042 : 0.00026) * Math.max(0.5, viv.speed);
    const h = enramadaHash(map.seed, `${node.id}:sap`);
    for (let p = 0; p < pulses; p++) {
      const u = fract(t * speed + p / pulses + (h % 100) / 100);
      const idx = Math.min(limit - 1, Math.max(0, u * (limit - 1)));
      const i0 = Math.floor(idx);
      const i1 = Math.min(limit - 1, i0 + 1);
      const f = idx - i0;
      const pa = pts[i0];
      const pb = pts[i1];
      const x = pa.x + (pb.x - pa.x) * f;
      const y = pa.y + (pb.y - pa.y) * f;
      const head = Math.sin(u * Math.PI);
      const alpha = Math.min(0.95, head * (onRoute ? 0.8 : 0.65) * Math.min(1.2, viv.sap));
      if (alpha < 0.03) continue;
      drawGlowDot(ctx, { x, y }, onRoute ? 3.4 : 2.8, "#ffffff", color, alpha);
      const back = Math.max(0, Math.round((u - 0.035) * (limit - 1)));
      drawGlowDot(ctx, { x: pts[back].x, y: pts[back].y }, 1.7, color, color, alpha * 0.5);
    }
  }
  ctx.restore();
}

/** Clima del mapa: tormenta (lluvia + relámpago), aurora (cortinas + luciérnagas) o niebla. */
function drawLifeClimate(
  ctx: CanvasRenderingContext2D,
  map: EnramadaMap,
  theme: EnramadaTheme,
  root: EnramadaNode | null,
  t: number,
  reduced: boolean,
  viv: LifeVivacityProfile,
  weather: LifeWeatherName,
): void {
  if (reduced || viv.climate <= 0) return;
  if (weather === "brisa" || weather === "despejado") return;
  const cx = root?.x ?? 800;
  const cy = root?.y ?? 450;
  const w = 1700;
  const h = 990;
  const k = Math.min(1.4, viv.climate);

  if (weather === "tormenta") {
    const rnd = mulberry32((map.seed ^ 0x7a17) >>> 0);
    ctx.save();
    /* nubarrones: la escena se enfría y oscurece un poco antes de la lluvia */
    ctx.globalCompositeOperation = "source-over";
    ctx.globalAlpha = Math.min(1, k);
    ctx.fillStyle = "rgba(4,8,20,0.12)";
    ctx.fillRect(cx - w * 0.85, cy - h * 0.85, w * 1.7, h * 1.7);
    ctx.globalCompositeOperation = "lighter";
    /* relámpago periódico determinista (ciclo 5.2 s, desfasado por seed) */
    const cyc = 5200;
    const ph = (((t + (map.seed % 4000)) % cyc) + cyc) % cyc;
    let flash = 0;
    if (ph < 420) {
      const u = ph / 420;
      flash = Math.sin(u * Math.PI) * (u < 0.5 ? 1 : 0.55);
    }
    if (flash > 0.02) {
      ctx.globalAlpha = 0.11 * flash * k;
      ctx.fillStyle = "#cfe8ff";
      ctx.fillRect(cx - w / 2, cy - h / 2, w, h);
      if (flash > 0.3) {
        const bx = cx + (((map.seed % 97) / 97) - 0.5) * w * 0.55;
        let lx = bx;
        let ly = cy - h / 2;
        ctx.globalAlpha = Math.min(0.85, 0.65 * flash * k);
        ctx.strokeStyle = "rgba(240,248,255,0.95)";
        ctx.lineWidth = 3;
        ctx.shadowColor = "#9ad8ff";
        ctx.shadowBlur = 20;
        ctx.beginPath();
        ctx.moveTo(lx, ly);
        for (let s = 1; s <= 5; s++) {
          lx += (s % 2 === 0 ? 1 : -1) * (14 + s * 3);
          ly += 54;
          ctx.lineTo(lx, ly);
        }
        ctx.stroke();
        ctx.shadowBlur = 0;
      }
    }
    /* lluvia diagonal */
    const drops = Math.min(36, Math.round(30 * k));
    ctx.strokeStyle = theme.pollen;
    for (let i = 0; i < drops; i++) {
      const bx = rnd() * w;
      const speed = 1.1 + rnd() * 1.5;
      const len = 14 + rnd() * 26;
      const u = fract(t * 0.00055 * speed + rnd());
      const x = cx - w / 2 + (((bx - u * 280) % w) + w) % w;
      const y = cy - h / 2 + u * h;
      ctx.globalAlpha = (0.14 + 0.22 * Math.sin(u * Math.PI)) * k;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x - len * 0.42, y + len);
      ctx.stroke();
    }
    ctx.restore();
    return;
  }

  if (weather === "aurora") {
    const rnd = mulberry32((map.seed ^ 0x4a0a) >>> 0);
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    for (let c = 0; c < 3; c++) {
      const baseX = cx - w / 2 + ((c + 0.5 + (rnd() - 0.5) * 0.4) / 3) * w;
      const width = 130 + rnd() * 90;
      const phase = rnd() * TAU;
      const hue = c % 2 === 0 ? theme.pollen : theme.firefly;
      for (let s = 0; s < 4; s++) {
        const sway = Math.sin(t * 0.00024 + phase + s * 0.7) * 42;
        const x = baseX + (s - 1.5) * width * 0.26 + sway;
        const hgt = h * (0.55 + 0.14 * Math.sin(t * 0.0004 + c + s));
        const g = ctx.createLinearGradient(0, cy - h / 2, 0, cy - h / 2 + hgt);
        g.addColorStop(0, "rgba(0,0,0,0)");
        g.addColorStop(0.3, hue);
        g.addColorStop(1, "rgba(0,0,0,0)");
        ctx.globalAlpha = Math.max(0, (0.065 + 0.03 * Math.sin(t * 0.0009 + c * 1.4 + s)) * k);
        ctx.fillStyle = g;
        ctx.fillRect(x, cy - h / 2, width * 0.18, hgt);
      }
    }
    for (let i = 0; i < 16; i++) {
      const bx = rnd() * w;
      const phase = rnd() * TAU;
      const speed = 0.4 + rnd() * 0.7;
      const u = fract(t * 0.00005 * speed + rnd());
      const x = cx - w / 2 + (((bx + Math.sin(t * 0.0008 * speed + phase) * 30) % w) + w) % w;
      const y = cy + h / 2 - u * h;
      const a = Math.sin(u * Math.PI) * 0.6 * k;
      if (a > 0.03) drawGlowDot(ctx, { x, y }, 1.6 + (i % 3) * 0.5, "#ffffff", i % 2 ? theme.firefly : theme.pollen, a);
    }
    ctx.restore();
    return;
  }

  if (weather === "niebla") {
    const rnd = mulberry32((map.seed ^ 0xf060) >>> 0);
    ctx.save();
    for (let i = 0; i < 3; i++) {
      const y = cy - h * 0.22 + i * h * 0.22 + Math.sin(t * 0.0002 + i * 2) * 18;
      const x = cx + Math.sin(t * 0.00014 + i * 1.7) * 90 + (rnd() - 0.5) * 120;
      const rx = w * (0.32 + rnd() * 0.12);
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(1, 0.26);
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
      g.addColorStop(0, theme.textNote);
      g.addColorStop(1, "rgba(0,0,0,0)");
      ctx.globalAlpha = Math.max(0, (0.06 + 0.02 * Math.sin(t * 0.0005 + i)) * k);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, rx, 0, TAU);
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }
}

/* ------------------------------------------------------------------ */
/* Metamorfosis de semilla: fundido cruzado de bichos y partículas     */
/* ------------------------------------------------------------------ */

/**
 * Contexto con el alfa atenuado por `fade`: multiplica cualquier `globalAlpha`
 * que fijen los pases internos (bichos/partículas) sin tocar su código. Los
 * save/restore internos conservan el alfa ya multiplicado (el del canvas real).
 */
function fadeAlphaCtx(ctx: CanvasRenderingContext2D, fade: number): CanvasRenderingContext2D {
  const f = clamp(Number.isFinite(fade) ? fade : 1, 0, 1);
  if (f >= 0.999) return ctx;
  const target = ctx as unknown as Record<PropertyKey, unknown>;
  const cur = typeof target.globalAlpha === "number" && Number.isFinite(target.globalAlpha as number) ? (target.globalAlpha as number) : 1;
  target.globalAlpha = cur * f;
  const bound = new Map<PropertyKey, unknown>();
  return new Proxy(ctx as unknown as CanvasRenderingContext2D, {
    get(t, prop) {
      if (bound.has(prop)) return bound.get(prop);
      const v = (t as unknown as Record<PropertyKey, unknown>)[prop];
      if (typeof v === "function") {
        const fn = (v as (...args: unknown[]) => unknown).bind(t);
        bound.set(prop, fn);
        return fn;
      }
      return v;
    },
    set(t, prop, value) {
      if (prop === "globalAlpha") {
        const a = typeof value === "number" && Number.isFinite(value) ? value : 1;
        (t as unknown as Record<PropertyKey, unknown>)[prop] = a * f;
        return true;
      }
      (t as unknown as Record<PropertyKey, unknown>)[prop] = value;
      return true;
    },
  });
}

/** Bichos en fundido cruzado: semilla vieja a (1-e) y semilla nueva a e. */
function drawCrittersMorph(
  ctx: CanvasRenderingContext2D,
  map: EnramadaMap,
  timeMs: number,
  reduced: boolean,
  layer: "top" | "back",
  opts: { rt: EnramadaRuntime; weather?: string | null; dimmed: Set<string> | null; theme: EnramadaTheme },
  morph: SeedMorphFrame,
): void {
  const e = clamp(morph.e, 0, 1);
  const oldA = 1 - e;
  if (oldA > 0.004) {
    ctx.save();
    try {
      drawCritters(fadeAlphaCtx(ctx, oldA), { ...map, seed: morph.from }, timeMs, reduced, layer, opts);
    } finally {
      ctx.restore();
    }
  }
  if (e > 0.004) {
    ctx.save();
    try {
      drawCritters(fadeAlphaCtx(ctx, e), map, timeMs, reduced, layer, opts);
    } finally {
      ctx.restore();
    }
  }
}

/** Partículas en fundido cruzado: semilla vieja a (1-e) y semilla nueva a e. */
function drawParticlesMorph(
  ctx: CanvasRenderingContext2D,
  map: EnramadaMap,
  timeMs: number,
  theme: EnramadaTheme,
  reduced: boolean,
  budget: number,
  morph: SeedMorphFrame,
): void {
  const e = clamp(morph.e, 0, 1);
  const oldA = 1 - e;
  if (oldA > 0.004) {
    ctx.save();
    try {
      drawParticles(fadeAlphaCtx(ctx, oldA), { ...map, seed: morph.from }, timeMs, theme, reduced, budget);
    } finally {
      ctx.restore();
    }
  }
  if (e > 0.004) {
    ctx.save();
    try {
      drawParticles(fadeAlphaCtx(ctx, e), map, timeMs, theme, reduced, budget);
    } finally {
      ctx.restore();
    }
  }
}

/* ------------------------------------------------------------------ */
/* Rótulos semánticos de los nexos (linkText + text-art opcional)      */
/* Texto CURVO: cada glifo sigue la polilínea real del nexo (tangente   */
/* normalizada) y la placa/banda de cada estilo también se curva.       */
/* ------------------------------------------------------------------ */

const LINK_LABEL_MONO = '"Cascadia Mono", Consolas, "Courier New", monospace';
const LINK_LABEL_MAX_METRICS = 1500;

/** Caché de paletas por tema (reutiliza estilos/colores entre rótulos y frames). */
const LINK_LABEL_PALETTES = new Map<string, LinkTextPalette>();
/** Caché de avances de glifo por fuente+tamaño+carácter (medidos o estimados). */
const LINK_LABEL_ADVANCES = new Map<string, number>();

function linkLabelPalette(theme: EnramadaTheme): LinkTextPalette {
  const key = theme.name || "default";
  let pal = LINK_LABEL_PALETTES.get(key);
  if (!pal) {
    pal = linkTextPaletteFor(theme);
    if (LINK_LABEL_PALETTES.size > 40) LINK_LABEL_PALETTES.clear();
    LINK_LABEL_PALETTES.set(key, pal);
  }
  return pal;
}

/** Fuente del rótulo para un estilo y tamaño de fuente (px). */
function linkLabelFontAt(style: ResolvedLinkTextArt, fontSize: number): string {
  const fs = Math.max(6, Math.round((Number.isFinite(fontSize) ? fontSize : 13) * 100) / 100);
  if (style === "pixel") return `700 ${fs}px ${LINK_LABEL_MONO}`;
  if (style === "ink") return `italic 700 ${fs}px ${FONT_STACK}`;
  return `700 ${fs}px ${FONT_STACK}`;
}

/** Contexto de medición singleton (sin DOM → null y se usa la estimación pura). */
let linkMeasureCtx: CanvasRenderingContext2D | null | undefined;
function linkMeasureContext(): CanvasRenderingContext2D | null {
  if (linkMeasureCtx !== undefined) return linkMeasureCtx;
  try {
    if (typeof document !== "undefined") {
      const cv = document.createElement("canvas");
      cv.width = 8;
      cv.height = 8;
      linkMeasureCtx = cv.getContext("2d");
    } else {
      linkMeasureCtx = null;
    }
  } catch {
    linkMeasureCtx = null;
  }
  return linkMeasureCtx;
}

/** Avance medido (canvas) o estimado de un glifo, cacheado por fuente+carácter. */
function linkLabelAdvanceFn(style: ResolvedLinkTextArt, g: CanvasRenderingContext2D | null): LinkTextAdvanceFn {
  return (ch: string, _index: number, fontSize: number): number => {
    const font = linkLabelFontAt(style, fontSize);
    const key = `${font}|${ch}`;
    const hit = LINK_LABEL_ADVANCES.get(key);
    if (hit !== undefined) return hit;
    let w = 0;
    if (g) {
      try {
        g.font = font;
        w = Number(g.measureText(ch).width) || 0;
      } catch {
        w = 0;
      }
    }
    if (!(w > 0)) w = estimateLinkTextAdvance(ch, fontSize);
    if (LINK_LABEL_ADVANCES.size >= LINK_LABEL_MAX_METRICS) LINK_LABEL_ADVANCES.clear();
    LINK_LABEL_ADVANCES.set(key, w);
    return w;
  };
}

/* ---- helpers de banda/glifos curvos (solo APIs canvas básicas) ---- */

function traceClosedPoly(g: CanvasRenderingContext2D, pts: readonly Point[]): void {
  g.beginPath();
  if (pts.length === 0) return;
  g.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) g.lineTo(pts[i].x, pts[i].y);
  g.closePath();
}

function fillPoly(g: CanvasRenderingContext2D, pts: readonly Point[], fill: string): void {
  if (pts.length < 3) return;
  traceClosedPoly(g, pts);
  g.fillStyle = fill;
  g.fill();
}

/** Banda/placa curva de un run: muestrea el tramo con padding y semialto. */
function runBandFor(run: LinkTextGlyphRun, halfWidth: number, opts?: LinkTextBandOptions, padExtra = 0): LinkTextBand {
  const pad = Math.max(4, halfWidth * 0.4) + padExtra;
  const from = Math.max(0, run.startArc - pad);
  const to = Math.min(run.arc.total, run.endArc + pad);
  return linkTextBandPolygon(run.arc.pts, from, to, halfWidth, opts);
}

/** Píldora curva: borde (si hay) + relleno siguiendo la línea central. */
function strokeCurvedPill(
  g: CanvasRenderingContext2D,
  band: LinkTextBand,
  fill: string,
  border: string | null,
  borderWidth: number,
): void {
  if (band.center.length < 2) return;
  g.lineCap = "round";
  g.lineJoin = "round";
  traceSmooth(g, band.center);
  if (border && borderWidth > 0) {
    g.strokeStyle = border;
    g.lineWidth = band.halfWidth * 2 + borderWidth * 2;
    g.stroke();
  }
  g.strokeStyle = fill;
  g.lineWidth = band.halfWidth * 2;
  g.stroke();
}

/** Línea suave continua (trazo redondeado) sobre puntos dados. */
function strokeCurvedLine(g: CanvasRenderingContext2D, pts: readonly Point[], color: string, width: number, cap: "round" | "butt" = "round"): void {
  if (pts.length < 2) return;
  g.lineCap = cap;
  g.lineJoin = "round";
  traceSmooth(g, pts as Point[]);
  g.strokeStyle = color;
  g.lineWidth = width;
  g.stroke();
}

/** Trazo/pintado de un segmento transversal de la banda (extremos, pliegues). */
function bandAcross(g: CanvasRenderingContext2D, band: LinkTextBand, frac: number, lateralFrom: number, lateralTo: number, color: string, width: number): void {
  const a = linkTextBandPointAt(band, frac, lateralFrom);
  const b = linkTextBandPointAt(band, frac, lateralTo);
  if (!a || !b) return;
  g.beginPath();
  g.moveTo(a.x, a.y);
  g.lineTo(b.x, b.y);
  g.strokeStyle = color;
  g.lineWidth = width;
  g.lineCap = "round";
  g.stroke();
}

interface CurvedGlyphPaint {
  font: string;
  fill: string;
  halo?: { color: string; width: number };
  shadow?: { color: string; dx: number; dy: number };
  ghost?: { color: string; dx: number };
  engrave?: { light: string; dark: string; lightDx: number; lightDy: number; darkDx: number; darkDy: number };
}

/**
 * Pinta los glifos del run uno a uno: cada glifo se traslada a su punto de la
 * curva y se rota a su tangente normalizada (nunca boca abajo). Los offsets de
 * sombra/grabado se aplican en ejes de mundo (rotados al marco local).
 */
function paintCurvedGlyphs(g: CanvasRenderingContext2D, run: LinkTextGlyphRun, p: CurvedGlyphPaint): void {
  g.font = p.font;
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.lineJoin = "round";
  for (const gl of run.glyphs) {
    if (gl.space || !gl.ch) continue;
    g.save();
    g.translate(gl.x, gl.y);
    g.rotate(gl.angle);
    const ca = Math.cos(gl.angle);
    const sa = Math.sin(gl.angle);
    const local = (dx: number, dy: number): [number, number] => [dx * ca + dy * sa, -dx * sa + dy * ca];
    if (p.shadow) {
      const [lx, ly] = local(p.shadow.dx, p.shadow.dy);
      g.fillStyle = p.shadow.color;
      g.fillText(gl.ch, lx, ly + 0.5);
    }
    if (p.engrave) {
      const [lx1, ly1] = local(p.engrave.lightDx, p.engrave.lightDy);
      g.fillStyle = p.engrave.light;
      g.fillText(gl.ch, lx1, ly1 + 0.5);
      const [lx2, ly2] = local(p.engrave.darkDx, p.engrave.darkDy);
      g.fillStyle = p.engrave.dark;
      g.fillText(gl.ch, lx2, ly2 + 0.5);
    }
    if (p.ghost) {
      g.fillStyle = p.ghost.color;
      g.fillText(gl.ch, p.ghost.dx, 0.5);
    }
    if (p.halo && p.halo.width > 0) {
      g.strokeStyle = p.halo.color;
      g.lineWidth = p.halo.width;
      g.strokeText(gl.ch, 0, 0.5);
    }
    g.fillStyle = p.fill;
    g.fillText(gl.ch, 0, 0.5);
    g.restore();
  }
}

/** Hoja procedural simple (dos cuadráticas + nervio). */
function linkLabelLeaf(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  len: number,
  wid: number,
  ang: number,
  fill: string,
  vein: string,
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(len * 0.45, -wid, len, 0);
  ctx.quadraticCurveTo(len * 0.45, wid, 0, 0);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = vein;
  ctx.lineWidth = Math.max(0.6, wid * 0.16);
  ctx.beginPath();
  ctx.moveTo(len * 0.12, 0);
  ctx.lineTo(len * 0.86, 0);
  ctx.stroke();
  ctx.restore();
}

/** Cola en V de la cinta en un extremo, orientada hacia fuera por su tangente. */
function drawRibbonTail(g: CanvasRenderingContext2D, x: number, y: number, outwardAngle: number, half: number, fill: string): void {
  g.save();
  g.translate(x, y);
  g.rotate(outwardAngle);
  g.beginPath();
  g.moveTo(0, -half + 1);
  g.lineTo(11, -half + 1);
  g.lineTo(6, 0);
  g.lineTo(11, half - 1);
  g.lineTo(0, half - 1);
  g.closePath();
  g.fillStyle = fill;
  g.fill();
  g.restore();
}

/* ---- dibujo curvo por estilo (reutiliza paleta y ornamentos) ---- */

function drawCurvedLinkLabel(
  g: CanvasRenderingContext2D,
  run: LinkTextGlyphRun,
  style: ResolvedLinkTextArt,
  pal: LinkTextPalette,
  seed: number,
): void {
  const font = linkLabelFontAt(style, run.fontSize);
  const baseFs = linkTextStyleMetrics(style).fontSize;
  const sk = Number.isFinite(run.fontSize) && run.fontSize > 0 && baseFs > 0 ? run.fontSize / baseFs : 1;

  if (style === "wrapped") {
    /* Contorno: banda translúcida + glifos con halo sólido a lo largo de la curva. */
    const half = linkTextStyleMetrics("wrapped").bandHalf * sk;
    const band = runBandFor(run, half, undefined, 2);
    if (band.center.length >= 2) {
      g.lineCap = "round";
      g.lineJoin = "round";
      traceSmooth(g, band.center);
      g.strokeStyle = hexAlpha(pal.solid, 0.35);
      g.lineWidth = half * 2 + 12;
      g.stroke();
      g.strokeStyle = pal.bg;
      g.lineWidth = half * 2 + 6;
      g.stroke();
    }
    paintCurvedGlyphs(g, run, { font, fill: pal.text, halo: { color: hexAlpha(pal.solid, 0.95), width: 3.4 } });
    return;
  }

  if (style === "carved") {
    /* Tallado: placa de madera curva con bisel, veta y nudo deterministas. */
    const half = linkTextStyleMetrics("carved").bandHalf * sk;
    const band = runBandFor(run, half);
    g.save();
    g.translate(1.4, 2);
    strokeCurvedPill(g, band, hexAlpha(pal.halo, 0.42), null, 0);
    g.restore();
    strokeCurvedPill(g, band, pal.wood, hexAlpha(pal.woodDark, 0.95), 1.5);
    g.save();
    traceClosedPoly(g, band.outline);
    g.clip();
    for (let k = 0; k < 3; k++) {
      const lat = (k - 1) * half * 0.48 + (linkTextUnit(seed, 40 + k) - 0.5) * 2;
      const pts = linkTextBandLine(band, lat);
      const amp = 1.0 + linkTextUnit(seed, 44 + k) * 1.2;
      const ph = linkTextUnit(seed, 48 + k) * TAU;
      for (let i = 0; i < pts.length; i++) {
        const u = i / Math.max(1, pts.length - 1);
        pts[i] = { x: pts[i].x, y: pts[i].y + Math.sin(u * Math.PI * 2 + ph) * amp };
      }
      strokeCurvedLine(g, pts, hexAlpha(pal.woodDark, 0.52), 1.1);
    }
    const knot = linkTextBandPointAt(band, 0.16 + linkTextUnit(seed, 52) * 0.12, half * 0.22);
    if (knot) {
      g.fillStyle = hexAlpha(pal.woodDark, 0.5);
      g.beginPath();
      g.ellipse(knot.x, knot.y, 4.6, 2.1, knot.angle, 0, TAU);
      g.fill();
    }
    g.restore();
    strokeCurvedLine(g, linkTextBandLine(band, -(half - 2)), hexAlpha(pal.woodLight, 0.72), 1.6);
    strokeCurvedLine(g, linkTextBandLine(band, half - 2), hexAlpha(pal.woodDark, 0.85), 1.6);
    bandAcross(g, band, 0.035, -half + 2.5, half - 2.5, hexAlpha(pal.woodLight, 0.6), 1.5);
    bandAcross(g, band, 0.965, -half + 2.5, half - 2.5, hexAlpha(pal.woodDark, 0.8), 1.5);
    paintCurvedGlyphs(g, run, {
      font,
      fill: pal.woodText,
      shadow: { color: hexAlpha(pal.woodDark, 0.9), dx: 1.1, dy: 1.3 },
      halo: { color: hexAlpha(pal.woodLight, 0.32), width: 1.1 },
    });
    return;
  }

  if (style === "leaves") {
    /* Enredadera: banda-hoja curva con tallo y hojas procedurales en extremos. */
    const half = linkTextStyleMetrics("leaves").bandHalf * sk;
    const band = runBandFor(run, half);
    const startP = band.center[0];
    const endP = band.center[band.center.length - 1];
    const a0 = band.startAngle;
    const a1 = band.endAngle;
    if (startP && endP) {
      for (let i = 0; i < 4; i++) {
        const side = i % 2 === 0 ? -1 : 1;
        const v = linkTextUnit(seed, 60 + i);
        const baseAng = i < 2 ? a0 + Math.PI : a1;
        const ang = baseAng + side * (0.28 + (v - 0.5) * 0.5);
        const px = i < 2 ? startP.x : endP.x;
        const py = i < 2 ? startP.y : endP.y;
        linkLabelLeaf(g, px, py, 11 + v * 6, 3.4 + v * 1.4, ang, i % 4 < 2 ? pal.leafLight : pal.accent, hexAlpha(pal.leafDark, 0.8));
      }
    }
    strokeCurvedPill(g, band, pal.leaf, pal.leafDark, 1.5);
    strokeCurvedLine(g, linkTextBandLine(band, -(half - 2.2)), hexAlpha(pal.leafLight, 0.78), 1.7);
    if (startP && endP) {
      linkLabelLeaf(g, startP.x, startP.y, 9, 3, a0 + Math.PI + 1.1 + (linkTextUnit(seed, 72) - 0.5) * 0.4, pal.leafLight, hexAlpha(pal.leafDark, 0.7));
      linkLabelLeaf(g, endP.x, endP.y, 9, 3, a1 - 1.1 + (linkTextUnit(seed, 73) - 0.5) * 0.4, pal.leafLight, hexAlpha(pal.leafDark, 0.7));
    }
    paintCurvedGlyphs(g, run, {
      font,
      fill: pal.leafText,
      shadow: { color: hexAlpha(pal.leafDark, 0.85), dx: 0.9, dy: 1.1 },
    });
    return;
  }

  if (style === "neon") {
    /* Neón: placa oscura curva + borde de trazo múltiple (halo sin shadowBlur). */
    const half = linkTextStyleMetrics("neon").bandHalf * sk;
    const band = runBandFor(run, half);
    if (band.center.length >= 2) {
      g.lineCap = "round";
      g.lineJoin = "round";
      traceSmooth(g, band.center);
      g.strokeStyle = hexAlpha(pal.neonGlow, 0.16);
      g.lineWidth = half * 2 + 8;
      g.stroke();
      g.strokeStyle = hexAlpha(pal.neonGlow, 0.34);
      g.lineWidth = half * 2 + 4.5;
      g.stroke();
      g.strokeStyle = pal.neonGlow;
      g.lineWidth = half * 2 + 1.8;
      g.stroke();
      g.strokeStyle = hexAlpha(pal.neonBase, 0.9);
      g.lineWidth = half * 2;
      g.stroke();
      strokeCurvedLine(g, linkTextBandLine(band, half - 2.6), hexAlpha(pal.neonCore, 0.5), 0.8);
      strokeCurvedLine(g, linkTextBandLine(band, -(half - 2.6)), hexAlpha(pal.neonCore, 0.5), 0.8);
      const spark = linkTextBandPointAt(band, 0.02, linkTextUnit(seed, 80) < 0.5 ? half * 0.6 : -half * 0.6);
      if (spark) {
        g.fillStyle = hexAlpha(pal.neonCore, 0.9);
        g.beginPath();
        g.arc(spark.x, spark.y, 1.6, 0, TAU);
        g.fill();
      }
    }
    paintCurvedGlyphs(g, run, { font, fill: pal.neonText, halo: { color: hexAlpha(pal.neonGlow, 0.4), width: 2.4 } });
    return;
  }

  if (style === "crystal") {
    /* Cristal: placa facetada curva con brillo especular y destello deterministas. */
    const half = linkTextStyleMetrics("crystal").bandHalf * sk;
    const band = runBandFor(run, half);
    strokeCurvedPill(g, band, pal.crystal, hexAlpha(pal.crystalLight, 0.7), 1.5);
    const n = band.center.length;
    if (n >= 3) {
      g.save();
      traceClosedPoly(g, band.outline);
      g.clip();
      const split = Math.max(1, Math.round(n * 0.45));
      fillPoly(g, [...band.bottom.slice(0, split + 1), ...linkTextBandLine(band, 0).slice(0, split + 1).reverse()], hexAlpha(pal.crystalLight, 0.18));
      const darkFrom = Math.max(0, Math.round(n * 0.5));
      fillPoly(g, [...band.top.slice(darkFrom), ...linkTextBandLine(band, 0).slice(darkFrom).reverse()], hexAlpha(pal.crystalDark, 0.42));
      const gp = 0.18 + linkTextUnit(seed, 90) * 0.12;
      const g0 = linkTextBandPointAt(band, gp, half * 0.82);
      const g1 = linkTextBandPointAt(band, gp + 0.13, -half * 0.82);
      if (g0 && g1) {
        g.beginPath();
        g.moveTo(g0.x, g0.y);
        g.lineTo(g1.x, g1.y);
        g.strokeStyle = hexAlpha(pal.crystalLight, 0.5);
        g.lineWidth = 1.2;
        g.stroke();
      }
      g.restore();
    }
    const sp = linkTextBandPointAt(band, 0.08, -half * 0.55);
    if (sp) {
      const sz = 4.4;
      const pts: Point[] = [];
      for (let i = 0; i < 8; i++) {
        const a = sp.angle + (i * Math.PI) / 4;
        const r = i % 2 === 0 ? sz : sz * 0.28;
        pts.push({ x: sp.x + Math.cos(a) * r, y: sp.y + Math.sin(a) * r });
      }
      fillPoly(g, pts, hexAlpha("#ffffff", 0.85));
    }
    paintCurvedGlyphs(g, run, {
      font,
      fill: pal.crystalText,
      shadow: { color: hexAlpha(pal.crystalDark, 0.85), dx: 0.9, dy: 1.0 },
    });
    return;
  }

  if (style === "ribbon") {
    /* Cinta: banda ondulada curva con pliegues, colas en V y luz superior. */
    const half = linkTextStyleMetrics("ribbon").bandHalf * sk;
    const ph = linkTextUnit(seed, 100) * TAU;
    const amp = Math.min(2.4, half * 0.16);
    const band = runBandFor(run, half - amp * 0.5, { wave: { amp, phase: ph, cycles: 1 } });
    const first = band.center[0];
    const last = band.center[band.center.length - 1];
    if (first) drawRibbonTail(g, first.x, first.y, band.startAngle + Math.PI, half, pal.ribbonDark);
    if (last) drawRibbonTail(g, last.x, last.y, band.endAngle, half, pal.ribbonDark);
    fillPoly(g, band.outline, pal.ribbon);
    g.save();
    traceClosedPoly(g, band.outline);
    g.clip();
    for (let k = 0; k < 3; k++) {
      const f = 0.16 + 0.3 * k + linkTextUnit(seed, 104 + k) * 0.08;
      const fw = 0.035 + k * 0.008;
      const a = linkTextBandPointAt(band, f, half);
      const b = linkTextBandPointAt(band, Math.min(1, f + fw), half);
      const c = linkTextBandPointAt(band, Math.min(1, f + fw), -half);
      const d = linkTextBandPointAt(band, f, -half);
      if (a && b && c && d) {
        fillPoly(g, [a, b, c, d], hexAlpha(pal.ribbonDark, 0.34));
        const a2 = linkTextBandPointAt(band, Math.min(1, f + fw), half);
        const b2 = linkTextBandPointAt(band, Math.min(1, f + fw + fw * 0.22), half);
        const c2 = linkTextBandPointAt(band, Math.min(1, f + fw + fw * 0.22), -half);
        const d2 = linkTextBandPointAt(band, Math.min(1, f + fw), -half);
        if (a2 && b2 && c2 && d2) fillPoly(g, [a2, b2, c2, d2], hexAlpha(pal.ribbonLight, 0.22));
      }
    }
    strokeCurvedLine(g, linkTextBandLine(band, -(half - 2.8)), hexAlpha(pal.ribbonLight, 0.5), 1.6);
    g.restore();
    traceClosedPoly(g, band.outline);
    g.strokeStyle = hexAlpha(pal.ribbonDark, 0.9);
    g.lineWidth = 1.2;
    g.stroke();
    paintCurvedGlyphs(g, run, {
      font,
      fill: pal.ribbonText,
      shadow: { color: hexAlpha(pal.ribbonDark, 0.75), dx: 0.8, dy: 1.0 },
    });
    return;
  }

  if (style === "tag") {
    /* Placa metálica curva con bisel interior y remaches en los extremos. */
    const half = linkTextStyleMetrics("tag").bandHalf * sk;
    const band = runBandFor(run, half);
    g.save();
    g.translate(1.2, 1.8);
    strokeCurvedPill(g, band, hexAlpha(pal.halo, 0.4), null, 0);
    g.restore();
    strokeCurvedPill(g, band, pal.metal, pal.metalDark, 1.5);
    strokeCurvedLine(g, linkTextBandLine(band, -(half - 2.3)), hexAlpha(pal.metalLight, 0.55), 1.3);
    strokeCurvedLine(g, linkTextBandLine(band, half - 2.3), hexAlpha(pal.metalDark, 0.78), 1.3);
    bandAcross(g, band, 0.035, -half + 2.8, half - 2.8, hexAlpha(pal.metalLight, 0.55), 1.3);
    bandAcross(g, band, 0.965, -half + 2.8, half - 2.8, hexAlpha(pal.metalDark, 0.8), 1.3);
    for (const frac of [0.075, 0.925]) {
      for (const lat of [half - 4.6, -(half - 4.6)]) {
        const rp = linkTextBandPointAt(band, frac, lat);
        if (!rp) continue;
        g.fillStyle = hexAlpha(pal.metalDark, 0.85);
        g.beginPath();
        g.arc(rp.x + 0.5, rp.y + 0.6, 2.1, 0, TAU);
        g.fill();
        g.fillStyle = pal.metalLight;
        g.beginPath();
        g.arc(rp.x, rp.y, 1.8, 0, TAU);
        g.fill();
      }
    }
    paintCurvedGlyphs(g, run, {
      font,
      fill: pal.metalText,
      shadow: { color: hexAlpha(pal.metalDark, 0.9), dx: 0.8, dy: 1.0 },
    });
    return;
  }

  if (style === "ink") {
    /* Tinta: mancha de pincel irregular curva (dos pasadas) + cerdas + subrayado. */
    const half = linkTextStyleMetrics("ink").bandHalf * sk;
    const wide = runBandFor(run, half * 1.02, { wave: { amp: 1.4, phase: linkTextUnit(seed, 116) * TAU, cycles: 1.2 } });
    const core = runBandFor(run, half * 0.92, { wave: { amp: 1.2, phase: linkTextUnit(seed, 118) * TAU, cycles: 1.1 } });
    fillPoly(g, wide.outline, hexAlpha(pal.ink, 0.5));
    fillPoly(g, core.outline, hexAlpha(pal.ink, 0.93));
    const endP = core.center[core.center.length - 1];
    if (endP) {
      g.save();
      g.translate(endP.x, endP.y);
      g.rotate(core.endAngle);
      g.strokeStyle = hexAlpha(pal.ink, 0.62);
      g.lineWidth = 1.4;
      g.lineCap = "round";
      for (let k = 0; k < 3; k++) {
        const sy = (k - 1) * half * 0.42 + (linkTextUnit(seed, 140 + k) - 0.5) * 2;
        g.beginPath();
        g.moveTo(2, sy);
        g.lineTo(5 + linkTextUnit(seed, 144 + k) * 6, sy + (linkTextUnit(seed, 148 + k) - 0.5) * 2);
        g.stroke();
      }
      g.restore();
    }
    strokeCurvedLine(g, linkTextBandLine(core, half * 0.62), hexAlpha(pal.inkText, 0.42), 1.1);
    paintCurvedGlyphs(g, run, { font, fill: pal.inkText, halo: { color: hexAlpha(pal.ink, 0.5), width: 1.6 } });
    return;
  }

  if (style === "engraved") {
    /* Grabado: placa curva con marco en surco y texto embutido (luz + sombra). */
    const half = linkTextStyleMetrics("engraved").bandHalf * sk;
    const band = runBandFor(run, half);
    strokeCurvedPill(g, band, pal.engrave, hexAlpha(pal.engraveDark, 0.95), 1.8);
    strokeCurvedLine(g, linkTextBandLine(band, half - 3.4), hexAlpha(pal.engraveLight, 0.38), 1.2);
    strokeCurvedLine(g, linkTextBandLine(band, -(half - 3.4)), hexAlpha(pal.engraveLight, 0.38), 1.2);
    strokeCurvedLine(g, linkTextBandLine(band, half - 1.9), hexAlpha(pal.engraveDark, 0.75), 1.0);
    strokeCurvedLine(g, linkTextBandLine(band, -(half - 1.9)), hexAlpha(pal.engraveDark, 0.75), 1.0);
    paintCurvedGlyphs(g, run, {
      font,
      fill: pal.engraveText,
      engrave: {
        light: hexAlpha(pal.engraveLight, 0.5),
        dark: hexAlpha(pal.engraveDark, 0.9),
        lightDx: 1.1,
        lightDy: 1.1,
        darkDx: -0.9,
        darkDy: -0.9,
      },
    });
    return;
  }

  if (style === "pixel") {
    /* Píxel: panel curvo de bloques con borde punteado, glitch leve y monoespaciada. */
    const half = linkTextStyleMetrics("pixel").bandHalf * sk;
    const band = runBandFor(run, half);
    g.save();
    g.translate(0, 1.2);
    strokeCurvedPill(g, band, hexAlpha(pal.halo, 0.45), null, 0);
    g.restore();
    strokeCurvedPill(g, band, hexAlpha(pal.pixel, 0.94), hexAlpha(pal.pixelAccent, 0.75), 1.4);
    for (let i = 0; i < 6; i++) {
      const frac = 0.1 + 0.8 * linkTextUnit(seed, 160 + i);
      const lat = i % 2 === 0 ? half - 2.2 : -(half - 2.2);
      const bp = linkTextBandPointAt(band, frac, lat);
      if (!bp) continue;
      g.save();
      g.translate(bp.x, bp.y);
      g.rotate(bp.angle);
      g.fillStyle = hexAlpha(pal.pixelAccent, 0.55 + 0.35 * linkTextUnit(seed, 170 + i));
      g.fillRect(-2, -1.5, 4, 3);
      g.restore();
    }
    for (const [frac, lat] of [
      [0.02, half - 2.4],
      [0.02, -(half - 2.4)],
      [0.98, half - 2.4],
      [0.98, -(half - 2.4)],
    ] as Array<[number, number]>) {
      const bp = linkTextBandPointAt(band, frac, lat);
      if (!bp) continue;
      g.save();
      g.translate(bp.x, bp.y);
      g.rotate(bp.angle);
      g.fillStyle = pal.pixelAccent;
      g.fillRect(-2, -2, 4, 3);
      g.restore();
    }
    for (let k = 0; k < 2; k++) {
      const frac = 0.2 + 0.55 * linkTextUnit(seed, 180 + k);
      const lat = k === 0 ? half - 1 : -(half - 1);
      const gw = 6 + linkTextUnit(seed, 184 + k) * 8;
      const gp = linkTextBandPointAt(band, frac, lat);
      if (!gp) continue;
      g.save();
      g.translate(gp.x, gp.y);
      g.rotate(gp.angle);
      g.fillStyle = hexAlpha(pal.pixelAccent, 0.42);
      g.fillRect(-gw / 2, -1, gw, 2);
      g.restore();
    }
    const ghost = 1.1 + linkTextUnit(seed, 188) * 0.9;
    paintCurvedGlyphs(g, run, { font, fill: pal.pixelText, ghost: { color: hexAlpha(pal.pixelAccent, 0.55), dx: ghost } });
    return;
  }

  /* Normal (default): píldora redondeada translúcida que sigue la curva. */
  const half = linkTextStyleMetrics("none").bandHalf * sk;
  const band = runBandFor(run, half);
  strokeCurvedPill(g, band, pal.bg, pal.border, 1.4);
  strokeCurvedLine(g, linkTextBandLine(band, half - 2.6), hexAlpha(pal.light, 0.13), 1.0);
  paintCurvedGlyphs(g, run, { font, fill: pal.text, halo: { color: hexAlpha(pal.halo, 0.55), width: 2.2 } });
}

/* ---- geometría compartida: renderer + UI + export ---- */

/** Geometría completa de un rótulo de nexo (glifos curvos, caja, pista). */
export interface LinkTextGeometry {
  nodeId: string;
  parentId: string;
  text: string;
  /** Estilo dibujado (tras LOD de zoom). */
  style: ResolvedLinkTextArt;
  /** Estilo resuelto D1/D2 antes del LOD. */
  resolved: ResolvedLinkTextArt;
  /** Override manual `linkTextT` (null = automático). */
  manualT: number | null;
  /** Fracción efectiva dibujada (0..1). */
  t: number;
  pts: Point[];
  arc: PolylineArc;
  run: LinkTextGlyphRun;
  box: LinkTextBox;
  bandHalf: number;
  fontSize: number;
  tracking: number;
  fits: boolean;
  clearance: number;
  compact: boolean;
  fallback: boolean;
  truncated: boolean;
  seed: number;
  alpha: number;
  progress: number;
  planned: PlannedLinkTextRun;
  pal: LinkTextPalette;
  /** TextArt gráfico del Hub del nexo (prioritario sobre `linkText`/`linkTextArt`). */
  graphic?: EnramadaTextArt;
  /** Modo efectivo de adaptación del gráfico (`"curve"` o `"plate"`). */
  graphicLayout?: EnramadaLinkTextLayout;
  /** Plan de placa cuando `graphicLayout === "plate"`. */
  plate?: LinkTextPlatePlan;
  /** Modo orgánico decreciente (A8): glifos sobre la curva con caída de altura/opacidad. */
  organic?: OrganicLinkRun;
}

export interface LinkTextGeometryOptions {
  timeMs?: number;
  reduced?: boolean;
  /** Zoom de cámara (LOD): <0.3 sin rótulos, <0.55 arte → normal. */
  zoom?: number;
  /** Límite de dibujo (se omite lo que no intersecta). */
  cull?: WorldViewport | null;
  hidden?: ReadonlySet<string>;
  dimmed?: ReadonlySet<string> | null;
  /** true = sin animación de crecimiento (geometría de UI / capas). */
  settled?: boolean;
  alphaOf?: (id: string) => number;
  /** Calcula sólo este nodo hijo (arrastre en vivo). */
  onlyNodeId?: string | null;
  advanceOf?: LinkTextAdvanceFn;
  /** Contexto para medir glifos (por defecto singleton de documento). */
  measureCtx?: CanvasRenderingContext2D | null;
  artAllowed?: boolean;
  /** Origen de la geometría de la banda Cinta: `"lite"` = banda asentada horneada
   * (`paintUnder` con ahorro de edición: `reduced`, `t=0`, `progress=1`, carril/
   * ruta/arco base, SIN cuerda física); `"live"` = banda del bucle dinámico en vivo;
   * `"auto"` (por defecto en llamadas puras) = curva según `reduced`/`timeMs`. */
  ribbonBand?: "auto" | "live" | "lite";
}

/* Suavizado temporal de `t` del rótulo en Cinta: la posición sólo se desliza
 * cuando un nodo la tapa, y ese desliz (y la vuelta al punto base) se hace con
 * interpolación exponencial por tiempo. Con reloj no avanzado (`dt <= 0` o salto
 * largo `dt >= 500`) cae al valor exacto, así que `linkTextGeometries` (timeMs 0)
 * y las pruebas puras son 100 % deterministas. */
const ribbonLabelTCache = new WeakMap<object, Map<string, { t: number; ms: number; base: string }>>();
function smoothRibbonLabelT(rt: object, key: string, targetT: number, clockMs: number, base: string): number {
  let m = ribbonLabelTCache.get(rt);
  if (!m) {
    m = new Map();
    ribbonLabelTCache.set(rt, m);
  }
  const prev = m.get(key);
  if (!prev || prev.base !== base) {
    if (m.size > 500) m.clear();
    m.set(key, { t: targetT, ms: clockMs, base });
    return targetT;
  }
  const dt = clockMs - prev.ms;
  if (dt > 0 && dt < 500) {
    const out = Math.max(0, Math.min(1, prev.t + (targetT - prev.t) * (1 - Math.exp(-dt / 110))));
    m.set(key, { t: out, ms: clockMs, base });
    return out;
  }
  if (dt >= 500) {
    m.set(key, { t: targetT, ms: clockMs, base });
    return targetT;
  }
  /* dt === 0 (misma marca repetida en el mismo frame) o dt < 0 (hit-test del
   * editor con timeMs: 0, capas estáticas): NO tocamos la memoria de interpolación
   * y devolvemos la posición ya pintada en pantalla. */
  return prev.t;
}








export function computeLinkTextGeometries(
  map: EnramadaMap,
  rt: EnramadaRuntime,
  themeOrName: EnramadaTheme | string | null | undefined,
  opts: LinkTextGeometryOptions = {},
): LinkTextGeometry[] {
  const theme: EnramadaTheme = typeof themeOrName === "string" ? enramadaThemeOf(themeOrName) : themeOrName && typeof themeOrName === "object" && typeof (themeOrName as EnramadaTheme).bgTop === "string" ? themeOrName : enramadaThemeOf(null);
  const z = Number.isFinite(opts.zoom) && (opts.zoom as number) > 0 ? (opts.zoom as number) : 1;
  if (z < ENRAMADA_LINK_TEXT_MIN_ZOOM) return [];
  const pal = linkLabelPalette(theme);
  const artAllowed = opts.artAllowed !== undefined ? opts.artAllowed : z >= ENRAMADA_LINK_TEXT_ART_MIN_ZOOM;
  const reduced = opts.reduced === true;
  const t = reduced ? 0 : Number.isFinite(opts.timeMs) ? (opts.timeMs as number) : 0;
  const hidden = opts.hidden ?? hiddenOfMap(map);
  const dimmed = opts.dimmed ?? null;
  const settled = opts.settled !== false;
  const cull = opts.cull ?? null;
  const ordered = orderedOfMap(map);
  const root = rootOf(map);
  const out: LinkTextGeometry[] = [];
  const placed: LinkTextBox[] = [];
  const measureCtx = opts.measureCtx !== undefined ? opts.measureCtx : linkMeasureContext();
  const only = typeof opts.onlyNodeId === "string" && opts.onlyNodeId ? opts.onlyNodeId : null;
  /* Obstáculos del rótulo en Cinta: TODAS las cajas de nodos visibles (cualquier
   * nodo que tape el texto), pero NUNCA cajas de otros rótulos (para que dos
   * textos no se desplacen entre sí durante el rebote de la cinta). */
  let ribbonNodeObstacles: LinkTextBox[] | null = null;
  const getRibbonNodeObstacles = (): LinkTextBox[] => {
    if (ribbonNodeObstacles) return ribbonNodeObstacles;
    const boxes: LinkTextBox[] = [];
    for (const nd of ordered) {
      if (hidden.has(nd.id)) continue;
      const b = enramadaNodeBox(nd, nd === root);
      boxes.push({ x: b.x - 4, y: b.y - 4, w: b.w + 8, h: b.h + 8 });
    }
    ribbonNodeObstacles = boxes;
    return boxes;
  };
  for (const node of ordered) {
    if (!node.parentId) continue;
    if (only && node.id !== only) continue;
    if (hidden.has(node.id)) continue;
    if (dimmed && !dimmed.has(node.id)) continue;
    const graphic = cleanLinkTextGraphic(node.linkTextGraphic);
    const text = cleanEnramadaLinkText(node.linkText) ?? graphic?.text;
    if (!text) continue;
    const parent = nodeById(map, node.parentId);
    if (!parent) continue;
    let progress = 1;
    if (!settled) {
      progress = edgeProgressAt(rt, node, t);
      if (progress <= 0.1) continue;
    }
    const baseAlpha = opts.alphaOf ? opts.alphaOf(node.id) : 1;
    const alpha = clamp(baseAlpha * (settled ? 1 : clamp((progress - 0.1) / 0.36, 0, 1)), 0, 1);
    if (alpha <= 0.01) continue;
    const pb = enramadaNodeBox(parent, parent === root);
    const nb = enramadaNodeBox(node, node === root);
    if (cull) {
      const edgePad = Math.max(120, 180 / z);
      const minX = Math.min(pb.x, nb.x) - edgePad;
      const minY = Math.min(pb.y, nb.y) - edgePad;
      const edgeBox: BoxLike = {
        x: minX,
        y: minY,
        w: Math.max(pb.x + pb.w, nb.x + nb.w) + edgePad - minX,
        h: Math.max(pb.y + pb.h, nb.y + nb.h) + edgePad - minY,
      };
      if (!isBoxInViewport(edgeBox, cull)) continue;
    }
    const link = inheritedLink(node, map);
    let pts: Point[] | null = null;
    try {
      pts = edgePathPoints(map, rt, parent, node, link, t, reduced);
    } catch {
      pts = null;
    }
    if (!pts || pts.length < 2) pts = [{ x: parent.x, y: parent.y }, { x: node.x, y: node.y }];
    const resolved = resolveLinkTextArt(node.linkTextArt, map.theme, link);
    const style: ResolvedLinkTextArt = artAllowed ? resolved : "none";
    const manualT = cleanEnramadaLinkTextT(node.linkTextT) ?? null;
    const customFs = cleanEnramadaLinkTextSize(node.linkTextSize);
    const obstacles: LinkTextBox[] = [
      { x: pb.x - 4, y: pb.y - 4, w: pb.w + 8, h: pb.h + 8 },
      { x: nb.x - 4, y: nb.y - 4, w: nb.w + 8, h: nb.h + 8 },
      ...(only ? [] : placed),
    ];
    const seed = linkTextSeed(map.seed, node.id);
    /* Modo orgánico decreciente (A8): letras sobre la curva real, de 100 % a
     * ~56 % de altura (piso 55 %), opacidad 100 % → ~85 %, ≤80 % del recorrido
     * y sin invadir el nodo destino. Textos no elegibles (>16 chars o >2
     * palabras) caen al rótulo badge de siempre; un TextArt gráfico de Hub
     * conserva su placa/curva propia. */
    const linkMode = cleanEnramadaLinkTextMode(node.linkTextMode) ?? "badge";
    if (linkMode === "organico" && !graphic && organicLinkLabelEligible(text)) {
      const organicFs = (customFs ?? linkTextStyleMetrics(resolved).fontSize) * ENRAMADA_ORGANIC_FONT_FACTOR;
      const organicAdvance = opts.advanceOf ?? linkLabelAdvanceFn(style, measureCtx);
      const org = planOrganicLinkRun(pts, text, organicFs, {
        advanceOf: organicAdvance,
        maxFrac: ENRAMADA_ORGANIC_MAX_FRAC,
        destinationBox: nb,
        originBox: pb,
        minArc: 16,
      });
      if (org) {
        if (cull && !isBoxInViewport(expandBox(org.box, 24), cull)) continue;
        const midG = org.glyphs[Math.floor(org.glyphs.length / 2)] ?? org.glyphs[0];
        const midArc = (org.startArc + org.endArc) / 2;
        const run: LinkTextGlyphRun = {
          text: org.text,
          sourceText: text,
          fontSize: org.fontSize,
          tracking: org.tracking,
          glyphs: org.glyphs as unknown as LinkTextGlyphRun["glyphs"],
          arc: org.arc,
          totalWidth: org.totalWidth,
          centerArc: midArc,
          t: org.t,
          startArc: org.startArc,
          endArc: org.endArc,
          box: org.box,
          perpOffset: 0,
          x: midG ? midG.x : 0,
          y: midG ? midG.y : 0,
          angle: midG ? midG.angle : 0,
          fallback: false,
          truncated: false,
          fontScale: org.fontScale,
          halfHeight: org.fontSize * 0.55,
          widths: org.glyphs.map((gl) => gl.width),
        };
        const planned: PlannedLinkTextRun = {
          run,
          style,
          fontSize: org.fontSize,
          tracking: org.tracking,
          bandHalf: 0,
          fits: true,
          clearance: 0,
          manual: false,
          compact: false,
          t: org.t,
          lockPosition: true,
        };
        out.push({
          nodeId: node.id,
          parentId: node.parentId,
          text,
          style,
          resolved,
          manualT,
          t: org.t,
          pts,
          arc: org.arc,
          run,
          box: org.box,
          bandHalf: 0,
          fontSize: org.fontSize,
          tracking: org.tracking,
          fits: true,
          clearance: 0,
          compact: false,
          fallback: false,
          truncated: false,
          seed,
          alpha,
          progress,
          planned,
          pal,
          organic: org,
        });
        if (!only) placed.push(org.box);
        continue;
      }
    }
    /* Nexo Cinta (`ribbon`, no esqueleto): el texto curvo viaja pegado a la curva
     * suavizada EXACTA que pinta `drawRibbon` (`traceSmooth` sobre la polilínea
     * visible cortada), sin degradar a línea recta por el rebote, en su punto
     * fijo (`linkTextT` o centro) sin cambiar de fuente ni desaparecer; sólo si
     * una caja de NODO lo tapa se desliza lo mínimo con suavidad temporal. */
    const smoothRibbonCurve = link === "ribbon" && !rt.treeSkeleton;
    if (smoothRibbonCurve) {
      const bandSettled = opts.ribbonBand === "lite";
      const laneR = lanePathFor(rt.laneMap ?? map, node, link);
      const rope = !bandSettled && !reduced ? rt.ribbons.get(node.id) : undefined;
      const aPt = { x: parent.x, y: parent.y };
      const bPt = { x: node.x, y: node.y };
      const seedR = linkSeed(map, node.id, "ribbon");
      const routeR = edgeRouteOf(node);
      /* Mismo orden que el pintor de la banda: trazado explícito (`drawRoutedEdge`
       * densifica a 36), luego carril (`lane`), luego cuerda física en vivo y por
       * último el arco `ribbonPath`. Antes el rótulo prefería `rope.pts` a `route`
       * y usaba la física incluso con la banda horneada asentada: se separaban. */
      const bandT = bandSettled ? 0 : t;
      const bandReduced = bandSettled ? true : reduced;
      const mnow = rt.vivaPausedAt > 0 ? rt.vivaPausedAt : t;
      const mfR = !bandSettled && !bandReduced ? seedMorphAt(rt.seedMorph, mnow) : null;
      const mctxR: EdgeMorph | null =
        mfR && mfR.active && mfR.e < 1 ? { seedA: linkSeedFor(mfR.from, node.id, "ribbon"), e: clamp(mfR.e, 0, 1) } : null;
      let rawPts: Point[];
      if (routeR) {
        const makeRt = (sd: number): Point[] => routePath(aPt, bPt, routeR, sd);
        const baseR = mctxR ? blendPointPaths(makeRt(mctxR.seedA), makeRt(seedR), morphE(mctxR)) : makeRt(seedR);
        rawPts = densifyPolyline(baseR, 36);
      } else if (laneR && laneR.length >= 2) {
        rawPts = laneR;
      } else if (rope && rope.pts.length >= 2) {
        rawPts = rope.pts;
      } else {
        const makeR = (sd: number): Point[] => ribbonPath(aPt, bPt, sd, bandT, bandReduced, 26);
        rawPts = mctxR ? blendPointPaths(makeR(mctxR.seedA), makeR(seedR), morphE(mctxR)) : makeR(seedR);
      }
      const labelProgress = bandSettled ? 1 : progress;
      const labelPts: Point[] = traceSmoothPolyline(cutPolyline(rawPts, labelProgress), 8);
      const nodeObstacles: LinkTextBox[] = getRibbonNodeObstacles();
      if (graphic && resolveEnramadaLinkTextLayout(node.linkTextLayout, true) === "curve") {
        const curveText = linkTextGraphicCurveText(graphic);
        const gm = linkTextGraphicCurveMetrics(graphic, customFs ?? 13);
        const anchor = curveText
          ? chooseLinkTextCurveGraphic(labelPts, graphic, nodeObstacles, {
              t: manualT,
              fontSize: customFs ?? 13,
              maxFrac: 0.8,
              preferredT: 0.5,
              lockPosition: true,
              strictCurve: true,
              ...(customFs !== undefined ? { noFit: true } : {}),
            })
          : null;
        if (anchor) {
          const tSmooth = bandSettled
            ? anchor.t
            : smoothRibbonLabelT(rt, node.id, anchor.t, t, `g:${manualT ?? "auto"}:${curveText}`);
          const run =
            Math.abs(tSmooth - anchor.t) < 1e-9
              ? anchor.run
              : linkTextGlyphRun(labelPts, anchor.run.text || curveText, anchor.run.fontSize, anchor.run.tracking, {
                  t: tSmooth,
                  advanceOf: gm.advanceOf,
                  maxFrac: 0.8,
                  boxHalfHeight: gm.bandHalf > 0 ? gm.bandHalf : undefined,
                  strictCurve: true,
                  noFit: true,
                  ellipsis: false,
                });
          const clearance = linkTextRunClearance(run, nodeObstacles, 3);
          const fits = clearance >= 0;
          if (cull && !isBoxInViewport(expandBox(run.box, 24), cull)) continue;
          const planned: PlannedLinkTextRun = {
            run,
            style: "none",
            fontSize: run.fontSize,
            tracking: run.tracking,
            bandHalf: gm.bandHalf,
            fits,
            clearance,
            manual: manualT !== null,
            compact: false,
            t: run.t,
            lockPosition: true,
            ...(customFs !== undefined ? { explicitFontSize: customFs } : {}),
          };
          out.push({
            nodeId: node.id,
            parentId: node.parentId,
            text: text || graphic.text,
            style: "none",
            resolved,
            manualT,
            t: run.t,
            pts: labelPts,
            arc: run.arc,
            run,
            box: run.box,
            bandHalf: planned.bandHalf,
            fontSize: run.fontSize,
            tracking: run.tracking,
            fits,
            clearance,
            compact: false,
            fallback: run.fallback,
            truncated: run.truncated,
            seed,
            alpha,
            progress,
            planned,
            pal,
            graphic,
            graphicLayout: "curve",
          });
          if (!only) placed.push(run.box);
          continue;
        }
      } else if (!graphic || resolveEnramadaLinkTextLayout(node.linkTextLayout, true) !== "plate") {
        const advanceOf = opts.advanceOf ?? linkLabelAdvanceFn(style, measureCtx);
        const metrics = linkTextStyleMetrics(style);
        const planned0 = planLinkTextRun(labelPts, text, style, nodeObstacles, {
          manualT,
          advanceOf,
          lockPosition: true,
          strictCurve: true,
          ...(customFs !== undefined ? { fontSize: customFs } : {}),
        });
        if (planned0) {
          const tSmooth = bandSettled
            ? planned0.t
            : smoothRibbonLabelT(rt, node.id, planned0.t, t, `t:${manualT ?? "auto"}:${text}`);
          const run =
            Math.abs(tSmooth - planned0.t) < 1e-9
              ? planned0.run
              : linkTextGlyphRun(labelPts, planned0.run.text || text, planned0.run.fontSize, planned0.run.tracking, {
                  t: tSmooth,
                  advanceOf,
                  maxFrac: metrics.maxFrac,
                  boxHalfHeight: planned0.bandHalf > 0 ? planned0.bandHalf : undefined,
                  strictCurve: true,
                  noFit: true,
                  ellipsis: false,
                });
          const clearance = linkTextRunClearance(run, nodeObstacles, 3);
          const fits = clearance >= 0;
          if (cull && !isBoxInViewport(expandBox(run.box, 24), cull)) continue;
          const planned: PlannedLinkTextRun = {
            ...planned0,
            run,
            fontSize: run.fontSize,
            tracking: run.tracking,
            t: run.t,
            fits,
            clearance,
            manual: manualT !== null,
            compact: false,
            lockPosition: true,
          };
          out.push({
            nodeId: node.id,
            parentId: node.parentId,
            text,
            style,
            resolved,
            manualT,
            t: run.t,
            pts: labelPts,
            arc: run.arc,
            run,
            box: run.box,
            bandHalf: planned.bandHalf,
            fontSize: planned.fontSize,
            tracking: planned.tracking,
            fits,
            clearance,
            compact: false,
            fallback: run.fallback,
            truncated: run.truncated,
            seed,
            alpha,
            progress,
            planned,
            pal,
          });
          if (!only) placed.push(run.box);
          continue;
        }
      }
    }
    if (graphic) {
      const graphicLayout = resolveEnramadaLinkTextLayout(node.linkTextLayout, true);
      if (graphicLayout === "curve") {
        let anchor = chooseLinkTextCurveGraphic(pts, graphic, obstacles, {
          t: manualT,
          fontSize: customFs ?? 13,
          maxFrac: 0.8,
          ...(customFs !== undefined ? { noFit: true } : {}),
        });
        if (customFs === undefined && anchor && !anchor.fits && !anchor.manual) {
          const compact = chooseLinkTextCurveGraphic(pts, graphic, obstacles, {
            t: null,
            fontSize: 10.5,
            maxFrac: 0.72,
          });
          if (compact && compact.fits) anchor = compact;
        }
        if (!anchor || (!anchor.fits && !anchor.manual && customFs === undefined)) continue;
        const run = anchor.run;
        if (cull && !isBoxInViewport(expandBox(run.box, 24), cull)) continue;
        const planned: PlannedLinkTextRun = {
          run,
          style: "none",
          fontSize: run.fontSize,
          tracking: run.tracking,
          bandHalf: run.halfHeight,
          fits: anchor.fits,
          clearance: anchor.clearance,
          manual: anchor.manual,
          compact: false,
          t: anchor.t,
          ...(customFs !== undefined ? { explicitFontSize: customFs } : {}),
        };
        out.push({
          nodeId: node.id,
          parentId: node.parentId,
          text: text || graphic.text,
          style: "none",
          resolved,
          manualT,
          t: anchor.t,
          pts,
          arc: run.arc,
          run,
          box: run.box,
          bandHalf: planned.bandHalf,
          fontSize: run.fontSize,
          tracking: run.tracking,
          fits: anchor.fits,
          clearance: anchor.clearance,
          compact: false,
          fallback: run.fallback,
          truncated: run.truncated,
          seed,
          alpha,
          progress,
          planned,
          pal,
          graphic,
          graphicLayout: "curve",
        });
        if (!only) placed.push(run.box);
        continue;
      }
      const plate = planLinkTextPlate(pts, graphic, obstacles, {
        manualT,
        ...(customFs !== undefined ? { fontSize: customFs, noFit: true } : {}),
      });
      if (!plate.fits && !plate.manual && customFs === undefined) continue;
      if (cull && !isBoxInViewport(expandBox(plate.box, 24), cull)) continue;
      const run = linkTextPlateSyntheticRun(plate, pts, graphic.text);
      const planned: PlannedLinkTextRun = {
        run,
        style: "none",
        fontSize: plate.fontSize,
        tracking: 0,
        bandHalf: plate.h / 2,
        fits: plate.fits,
        clearance: plate.clearance,
        manual: plate.manual,
        compact: false,
        t: plate.t,
        ...(customFs !== undefined ? { explicitFontSize: customFs } : {}),
      };
      out.push({
        nodeId: node.id,
        parentId: node.parentId,
        text: graphic.text,
        style: "none",
        resolved,
        manualT,
        t: plate.t,
        pts,
        arc: run.arc,
        run,
        box: plate.box,
        bandHalf: plate.h / 2,
        fontSize: plate.fontSize,
        tracking: 0,
        fits: plate.fits,
        clearance: plate.clearance,
        compact: false,
        fallback: false,
        truncated: false,
        seed,
        alpha,
        progress,
        planned,
        pal,
        graphic,
        graphicLayout: "plate",
        plate,
      });
      if (!only) placed.push(plate.box);
      continue;
    }
    const advanceOf = opts.advanceOf ?? linkLabelAdvanceFn(style, measureCtx);
    const planned = planLinkTextRun(pts, text, style, obstacles, {
      manualT,
      advanceOf,
      ...(customFs !== undefined ? { fontSize: customFs } : {}),
    });
    if (!planned) continue;
    const run = planned.run;
    if (!planned.fits && !planned.manual && customFs === undefined) continue;
    if (cull && !isBoxInViewport(expandBox(run.box, 24), cull)) continue;
    out.push({
      nodeId: node.id,
      parentId: node.parentId,
      text,
      style,
      resolved,
      manualT,
      t: planned.t,
      pts,
      arc: run.arc,
      run,
      box: run.box,
      bandHalf: planned.bandHalf,
      fontSize: planned.fontSize,
      tracking: planned.tracking,
      fits: planned.fits,
      clearance: planned.clearance,
      compact: planned.compact,
      fallback: run.fallback,
      truncated: run.truncated,
      seed,
      alpha,
      progress,
      planned,
      pal,
    });
    if (!only) placed.push(run.box);
  }
  return out;
}

/** Polilínea real de la arista entrante de `nodeId` (misma que `edgePathPoints`). */
export function linkEdgePolyline(
  map: EnramadaMap,
  rt: EnramadaRuntime,
  nodeId: string,
  timeMs = 0,
  reduced = false,
): Point[] | null {
  const node = nodeById(map, nodeId);
  if (!node || !node.parentId) return null;
  const parent = nodeById(map, node.parentId);
  if (!parent) return null;
  const link = inheritedLink(node, map);
  let pts: Point[] | null = null;
  try {
    pts = edgePathPoints(map, rt, parent, node, link, timeMs, reduced);
  } catch {
    pts = null;
  }
  if (!pts || pts.length < 2) pts = [{ x: parent.x, y: parent.y }, { x: node.x, y: node.y }];
  return pts;
}

export interface LinkEdgeHit {
  /** Nodo hijo al que entra la arista (id del nexo seleccionable). */
  nodeId: string;
  dist: number;
  tol: number;
  /** Fracción 0..1 por arco del punto más cercano. */
  t: number;
  x: number;
  y: number;
  angle: number;
  pts: Point[];
}

export interface HitTestLinkEdgeOptions {
  hidden?: ReadonlySet<string>;
  dimmed?: ReadonlySet<string> | null;
  timeMs?: number;
  reduced?: boolean;
  /** Longitud mínima de arco para considerar la arista (default 6 px). */
  minArc?: number;
}

/**
 * Hit-test de aristas contra las polilíneas REALES del renderer (esqueleto
 * híbrido, carriles, nexos orgánicos, rutas explícitas y físicas): devuelve la
 * arista más cercana dentro de `tol` (px mundo) o null. No intercepta nodos
 * (el llamador comprueba el nodo antes); un clic cerca de varias elige la más
 * cercana. Excluye nodos ocultos/atenuados por filtro.
 */
export function hitTestLinkEdge(
  map: EnramadaMap,
  rt: EnramadaRuntime,
  x: number,
  y: number,
  tol: number,
  opts: HitTestLinkEdgeOptions = {},
): LinkEdgeHit | null {
  if (!(Number.isFinite(tol) && tol > 0) || !Number.isFinite(x) || !Number.isFinite(y)) return null;
  const hidden = opts.hidden ?? hiddenOfMap(map);
  const dimmed = opts.dimmed ?? null;
  const reduced = opts.reduced === true;
  const t = reduced ? 0 : Number.isFinite(opts.timeMs) ? (opts.timeMs as number) : 0;
  const minArc = Number.isFinite(opts.minArc) ? Math.max(0, opts.minArc as number) : 6;
  let best: LinkEdgeHit | null = null;
  for (const node of orderedOfMap(map)) {
    if (!node.parentId || hidden.has(node.id)) continue;
    if (dimmed && !dimmed.has(node.id)) continue;
    const parent = nodeById(map, node.parentId);
    if (!parent || hidden.has(parent.id)) continue;
    const link = inheritedLink(node, map);
    let pts: Point[] | null = null;
    try {
      pts = edgePathPoints(map, rt, parent, node, link, t, reduced);
    } catch {
      pts = null;
    }
    if (!pts || pts.length < 2) continue;
    if (minArc > 0 && polylineLength(pts) < minArc) continue;
    const hit = hitTestPolyline(pts, x, y, tol);
    if (hit && (!best || hit.dist < best.dist - 1e-9)) {
      best = { nodeId: node.id, dist: hit.dist, tol, t: hit.t, x: hit.x, y: hit.y, angle: hit.angle, pts };
    }
  }
  return best;
}

/**
 * Pinta un rótulo orgánico decreciente (A8): cada glifo con su tamaño final y
 * opacidad local (100 % → ~85 %), vestido con el acabado TextArt elegido.
 * Mismo resultado en editor, visor público, Presentar/PNG y póster (la
 * geometría compartida `planOrganicLinkRun` fija posiciones y caída).
 */
function drawOrganicLinkLabel(
  g: CanvasRenderingContext2D,
  org: OrganicLinkRun,
  style: ResolvedLinkTextArt,
  pal: LinkTextPalette,
  seed: number,
  alpha: number,
  cull: WorldViewport | null,
): boolean {
  if (!org || !(org.glyphs.length > 0)) return false;
  if (!Number.isFinite(alpha) || alpha <= 0.01) return false;
  if (cull && !isBoxInViewport(expandBox(org.box, 24), cull)) return false;
  g.save();
  try {
    g.globalAlpha = clamp(alpha, 0, 1);
    g.globalCompositeOperation = "source-over";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.lineJoin = "round";
    g.lineCap = "round";
    for (const gl of org.glyphs) {
      if (gl.space || !gl.ch) continue;
      const fs = Math.max(4, gl.fontSize);
      const haloW = Math.max(1.4, fs * 0.14);
      const stroke = (color: string, width: number): void => {
        g.strokeStyle = color;
        g.lineWidth = width;
        g.strokeText(gl.ch, 0, 0.5);
      };
      g.save();
      try {
        g.globalAlpha = clamp(alpha * gl.alpha, 0, 1);
        g.translate(gl.x, gl.y);
        g.rotate(gl.angle);
        g.font = linkLabelFontAt(style, fs);
        if (style === "neon") {
          stroke(hexAlpha(pal.neonGlow, 0.18), haloW * 2.6);
          stroke(hexAlpha(pal.neonGlow, 0.36), haloW * 1.5);
          stroke(hexAlpha(pal.neonBase, 0.7), haloW * 0.65);
          g.fillStyle = pal.neonText;
          g.fillText(gl.ch, 0, 0.5);
        } else if (style === "pixel") {
          const ghost = 1.1 + linkTextUnit(seed, 220 + gl.index) * 1.0;
          g.fillStyle = hexAlpha(pal.pixelAccent, 0.55);
          g.fillText(gl.ch, ghost, 0.5);
          g.fillStyle = pal.pixelText;
          g.fillText(gl.ch, 0, 0.5);
        } else if (style === "engraved") {
          g.fillStyle = hexAlpha(pal.engraveLight, 0.52);
          g.fillText(gl.ch, 1.0, 1.0 + 0.5);
          g.fillStyle = hexAlpha(pal.engraveDark, 0.9);
          g.fillText(gl.ch, -0.9, -0.9 + 0.5);
          stroke(hexAlpha(pal.halo, 0.45), haloW);
          g.fillStyle = pal.engraveText;
          g.fillText(gl.ch, 0, 0.5);
        } else if (style === "ink") {
          g.fillStyle = hexAlpha(pal.ink, 0.48);
          g.fillText(gl.ch, 1.1, 0.8);
          stroke(hexAlpha(pal.ink, 0.52), haloW * 1.05);
          g.fillStyle = pal.inkText;
          g.fillText(gl.ch, 0, 0.5);
        } else if (style === "carved") {
          g.fillStyle = hexAlpha(pal.halo, 0.42);
          g.fillText(gl.ch, 1.2, 1.6);
          stroke(hexAlpha(pal.woodDark, 0.85), haloW * 1.15);
          g.fillStyle = pal.woodText;
          g.fillText(gl.ch, 0, 0.5);
        } else if (style === "leaves") {
          g.fillStyle = hexAlpha(pal.leafDark, 0.85);
          g.fillText(gl.ch, 0.8, 1.1);
          stroke(hexAlpha(pal.leafDark, 0.55), haloW);
          g.fillStyle = pal.leafText;
          g.fillText(gl.ch, 0, 0.5);
        } else if (style === "crystal") {
          g.fillStyle = hexAlpha(pal.crystalDark, 0.82);
          g.fillText(gl.ch, 0.8, 1.0);
          stroke(hexAlpha(pal.crystalLight, 0.6), haloW);
          g.fillStyle = pal.crystalText;
          g.fillText(gl.ch, 0, 0.5);
          stroke(hexAlpha("#ffffff", 0.22), Math.max(0.6, fs * 0.03));
        } else if (style === "ribbon") {
          g.fillStyle = hexAlpha(pal.metalDark, 0.88);
          g.fillText(gl.ch, 0.8, 1.1);
          stroke(hexAlpha(pal.halo, 0.45), haloW);
          g.fillStyle = pal.metalText;
          g.fillText(gl.ch, 0, 0.5);
        } else if (style === "tag") {
          g.fillStyle = hexAlpha(pal.metalDark, 0.86);
          g.fillText(gl.ch, 0.8, 1.0);
          stroke(hexAlpha(pal.metalDark, 0.72), haloW * 1.1);
          g.fillStyle = pal.metalText;
          g.fillText(gl.ch, 0, 0.5);
        } else if (style === "wrapped") {
          stroke(hexAlpha(pal.solid, 0.95), Math.max(2.6, fs * 0.22));
          g.fillStyle = pal.text;
          g.fillText(gl.ch, 0, 0.5);
        } else {
          stroke(hexAlpha(pal.solid, 0.9), Math.max(2.0, fs * 0.17));
          g.fillStyle = pal.text;
          g.fillText(gl.ch, 0, 0.5);
        }
      } finally {
        g.restore();
      }
    }
  } finally {
    g.restore();
  }
  return true;
}

/* ------------------------------------------------------------------ */
/* Rótulos reutilizables (nexos y relaciones) + arcos de relación      */
/* ------------------------------------------------------------------ */

/** Datos para pintar un rótulo (píldora normal o text-art) sobre una polilínea. */
interface LinkLabelDrawOptions {
  text: string;
  pts: Point[];
  /** Cajas de nodo a evitar (expandidas por el llamador). */
  obstacles: readonly LinkTextBox[];
  style: ResolvedLinkTextArt;
  pal: LinkTextPalette;
  seed: number;
  alpha: number;
  cull: WorldViewport | null;
  /** Posición manual 0..1 (`linkTextT`); null/ausente = automática. */
  manualT?: number | null;
  /** Run ya planificado (geometría compartida); si falta se planifica aquí. */
  planned?: PlannedLinkTextRun | null;
  /** Tamaño explícito en px (`linkTextSize`); ausente = automático. */
  fontSize?: number;
}

/**
 * Motor único de rótulo semántico (normal o text-art) CURVO sobre una
 * polilínea: planifica el run (glifos por arco, tangente normalizada, ajuste
 * de tamaño/elipsis y mejor tramo libre con `planLinkTextRun`), respeta el
 * culling y dibuja la banda + glifos con `alpha` y semilla `seed`. Lo comparten
 * los rótulos de nexo (`paintLinkLabels`) y las etiquetas de relaciones.
 */
function drawLinkLabelOnPolyline(g: CanvasRenderingContext2D, opts: LinkLabelDrawOptions): boolean {
  const arc = polylineArc(opts.pts);
  if (arc.total < 14) return false;
  const explicitFs =
    cleanEnramadaLinkTextSize(opts.fontSize) ??
    (opts.planned ? cleanEnramadaLinkTextSize(opts.planned.explicitFontSize) : undefined);
  const planned =
    opts.planned !== undefined
      ? opts.planned
      : planLinkTextRun(opts.pts, opts.text, opts.style, opts.obstacles, {
          manualT: opts.manualT ?? null,
          advanceOf: linkLabelAdvanceFn(opts.style, g),
          ...(explicitFs !== undefined ? { fontSize: explicitFs } : {}),
        });
  if (!planned) return false;
  if (!planned.fits && !planned.manual && !planned.lockPosition && explicitFs === undefined) return false;
  if (opts.cull && !isBoxInViewport(expandBox(planned.run.box, 24), opts.cull)) return false;
  g.save();
  try {
    g.globalAlpha = opts.alpha;
    g.globalCompositeOperation = "source-over";
    drawCurvedLinkLabel(g, planned.run, opts.style, opts.pal, opts.seed);
  } finally {
    g.restore();
  }
  return true;
}

/**
 * Pinta un rótulo TextArt gráfico en modo CURVA: glifos letra a letra ya
 * distribuidos por longitud de arco (`run.glyphs`, tangente normalizada) con
 * familia/peso/fuente del preset y sus capas (sombra, extrusión, halo, contorno,
 * bisel y relleno sólido/degradado local). Sin placa continua: el efecto viaja
 * sobre la curva. Determinista, sin `shadowBlur`, seguro en canvas fake.
 */
function drawLinkGraphicCurve(
  g: CanvasRenderingContext2D,
  run: LinkTextGlyphRun,
  graphic: EnramadaTextArt,
  alpha: number,
  cull: WorldViewport | null,
): boolean {
  if (!(run.arc.total >= 14) || !(run.glyphs.length > 0)) return false;
  if (!Number.isFinite(alpha) || alpha <= 0.01) return false;
  if (cull && !isBoxInViewport(expandBox(run.box, 24), cull)) return false;
  const preset = presetForGraphic(graphic);
  const fs = Number.isFinite(run.fontSize) && run.fontSize > 0 ? run.fontSize : 13;
  const solid = linkTextGraphicSolidColor(graphic);
  const font = linkTextGraphicCssFont(graphic, fs);
  const yOff = 0.5;
  let fill: string | CanvasGradient = solid;
  if (typeof preset.fill !== "string" && typeof g.createLinearGradient === "function") {
    try {
      const from = normalizeHexOr(preset.fill.from, solid);
      const to = normalizeHexOr(preset.fill.to, from);
      const angleDeg = typeof preset.fill.angle === "number" && Number.isFinite(preset.fill.angle) ? preset.fill.angle : 90;
      const rad = (angleDeg * Math.PI) / 180;
      const dx = Math.cos(rad) * fs * 0.55;
      const dy = Math.sin(rad) * fs * 0.55;
      const grad = g.createLinearGradient(-dx, -dy, dx, dy);
      grad.addColorStop(0, from);
      grad.addColorStop(1, to);
      fill = grad;
    } catch {
      fill = solid;
    }
  }
  const hasStroke = !!(preset.stroke && typeof preset.strokeEm === "number" && preset.strokeEm > 0);
  const haloColor = hexAlpha(linkTextPlateMeasure(graphic).previewBg, 0.86);
  const strokeWidth = hasStroke ? Math.max(0.5, (preset.strokeEm as number) * fs * 2) : Math.max(2, fs * 0.26);

  g.save();
  try {
    g.globalAlpha = clamp(alpha, 0, 1);
    g.globalCompositeOperation = "source-over";
    g.font = font;
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.lineJoin = "round";
    g.lineCap = "round";
    for (const gl of run.glyphs) {
      if (gl.space || !gl.ch) continue;
      g.save();
      try {
        g.translate(gl.x, gl.y);
        g.rotate(gl.angle);
        if (preset.shadow) {
          const sh = preset.shadow;
          g.fillStyle = hexAlpha(sh.color, Number.isFinite(sh.opacity) ? sh.opacity : 0.6);
          g.fillText(gl.ch, sh.dxEm * fs, sh.dyEm * fs + yOff);
        }
        if (preset.extrude) {
          const ex = preset.extrude;
          const step = ex.offsetEm * fs;
          const steps = Math.min(12, Math.max(1, Math.round(Number.isFinite(ex.steps) ? ex.steps : 1)));
          g.fillStyle = ex.color;
          for (let copy = steps; copy >= 1; copy -= 1) {
            g.fillText(gl.ch, step * copy, step * copy + yOff);
          }
        }
        if (preset.glow) {
          const glow = preset.glow;
          const layers = Math.min(6, Math.max(1, Math.round(Number.isFinite(glow.layers ?? 3) ? (glow.layers as number) : 3)));
          for (let iGlow = layers; iGlow >= 1; iGlow -= 1) {
            const op = 0.42 * ((layers - iGlow + 1) / layers);
            g.strokeStyle = hexAlpha(glow.color, op);
            g.lineWidth = Math.max(0.6, (glow.widthEm * fs * iGlow * 2) / layers);
            g.strokeText(gl.ch, 0, yOff);
          }
        }
        g.lineWidth = strokeWidth;
        if (hasStroke && preset.stroke) {
          g.strokeStyle = preset.stroke;
        } else {
          g.strokeStyle = haloColor;
        }
        g.strokeText(gl.ch, 0, yOff);
        if (preset.bevel) {
          const bev = preset.bevel;
          g.fillStyle = hexAlpha(bev.color, Number.isFinite(bev.opacity ?? 0.8) ? (bev.opacity as number) : 0.8);
          g.fillText(gl.ch, -bev.offsetEm * fs, -bev.offsetEm * fs + yOff);
        }
        g.fillStyle = fill;
        g.fillText(gl.ch, 0, yOff);
      } finally {
        g.restore();
      }
    }
  } finally {
    g.restore();
  }
  return true;
}

function normalizeHexOr(color: string, fallback: string): string {
  return /^#[0-9a-f]{6}$/i.test(color) ? color : fallback;
}

/**
 * Pinta una PLACA TextArt del Hub anclada en la curva: centra en `(plan.x,
 * plan.y)`, gira `plan.angle` (tangente local legible) y dibuja el SVG tight
 * cacheado en `enramadaImageCache` con `drawImage` exacto al viewBox. Nunca
 * bloquea el fotograma: mientras decodifica (o sin `Image`) dibuja placa suave
 * y texto del preset. Si el preset no trae placa propia, pinta una placa suave
 * de contraste bajo la imagen.
 */
function drawLinkGraphicPlate(
  g: CanvasRenderingContext2D,
  plan: LinkTextPlatePlan,
  graphic: EnramadaTextArt,
  alpha: number,
  cull: WorldViewport | null,
  onAssets?: () => void,
): boolean {
  if (!Number.isFinite(plan.x) || !Number.isFinite(plan.y) || !Number.isFinite(plan.angle)) return false;
  if (!(Number.isFinite(plan.w) && plan.w > 0 && Number.isFinite(plan.h) && plan.h > 0)) return false;
  if (!Number.isFinite(alpha) || alpha <= 0.01) return false;
  if (cull && !isBoxInViewport(expandBox(plan.box, 24), cull)) return false;
  const src = linkTextPlateDataUrl(graphic);
  ensureImage(src, onAssets);
  const img = imageOf(src);
  const m = linkTextPlateMeasure(graphic);
  const preset = presetForGraphic(graphic);
  const w = plan.w;
  const h = plan.h;
  const fsBase = Number.isFinite(plan.fontSize) && plan.fontSize > 0 ? plan.fontSize : 13;

  g.save();
  try {
    g.globalAlpha = clamp(alpha, 0, 1);
    g.globalCompositeOperation = "source-over";
    g.translate(plan.x, plan.y);
    g.rotate(plan.angle);

    if (!m.hasPlate) {
      roundRectPath(g, -w / 2, -h / 2, w, h, Math.min(w, h) * 0.28);
      g.fillStyle = hexAlpha(m.previewBg, 0.9);
      g.fill();
    }

    if (img) {
      g.drawImage(img, 0, 0, m.width, m.height, -w / 2, -h / 2, w, h);
    } else {
      if (m.hasPlate && preset.plate) {
        roundRectPath(g, -w / 2, -h / 2, w, h, Math.min(w, h) * Math.max(0.05, preset.plate.radiusEm * 0.6));
        g.fillStyle = preset.plate.fill;
        g.fill();
        if (preset.plate.border) {
          g.strokeStyle = preset.plate.border;
          g.lineWidth = Math.max(0.6, fsBase * 0.05);
          g.stroke();
        }
      }
      const chars = Math.max(1, [...graphic.text].length);
      const fs = Math.max(6, Math.min(fsBase, (w * 0.84) / (chars * 0.62)));
      g.font = linkTextGraphicCssFont(graphic, fs);
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.lineJoin = "round";
      if (preset.stroke && preset.strokeEm) {
        g.strokeStyle = preset.stroke;
        g.lineWidth = Math.max(0.8, preset.strokeEm * fs * 2);
        g.strokeText(graphic.text, 0, fs * 0.04);
      }
      g.fillStyle = linkTextGraphicSolidColor(graphic);
      g.fillText(graphic.text, 0, fs * 0.04);
    }
  } finally {
    g.restore();
  }
  return true;
}

/**
 * Vista previa de un acabado de texto de nexo (mini galería): dibuja sobre una
 * curva suave el mismo motor curvo que el mapa, con la paleta del tema. `auto`
 * resuelve por tema y familia del nexo. Determinista y sin DOM extra.
 */
export function renderLinkTextPreview(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  art: EnramadaLinkTextArt | ResolvedLinkTextArt | string | null | undefined,
  theme?: EnramadaTheme | EnramadaThemeName | string | null,
  link?: EnramadaLink | string | null,
  text?: string | null,
): void {
  if (!ctx || !(Number.isFinite(w) && Number.isFinite(h) && w > 0 && h > 0)) return;
  const th = thumbTheme(theme);
  const lk: EnramadaLink | null = link && isEnramadaLink(link) ? link : null;
  const resolved: ResolvedLinkTextArt = resolveLinkTextArt(cleanEnramadaLinkTextArt(art) ?? "none", th.name, lk);
  const tx = cleanEnramadaLinkText(text) ?? "Nexo";
  const pts: Point[] = [];
  const n = 20;
  const p0 = { x: 5, y: h * 0.66 };
  const c1 = { x: w * 0.34, y: h * 0.08 };
  const c2 = { x: w * 0.66, y: h * 0.92 };
  const p3 = { x: w - 5, y: h * 0.34 };
  for (let i = 0; i <= n; i++) {
    const u = i / n;
    const v = 1 - u;
    const x = v * v * v * p0.x + 3 * v * v * u * c1.x + 3 * v * u * u * c2.x + u * u * u * p3.x;
    const y = v * v * v * p0.y + 3 * v * v * u * c1.y + 3 * v * u * u * c2.y + u * u * u * p3.y;
    pts.push({ x, y });
  }
  const scale = Math.max(0.4, Math.min(0.82, h / 48));
  const planned = planLinkTextRun(pts, tx, resolved, [], {
    advanceOf: linkLabelAdvanceFn(resolved, ctx),
    fontSizeScale: scale,
    allowCompact: false,
    minArc: 8,
    maxFrac: 0.82,
  });
  if (!planned) return;
  ctx.save();
  try {
    drawCurvedLinkLabel(ctx, planned.run, resolved, linkTextPaletteFor(th), linkTextSeed(7, "preview"));
  } finally {
    ctx.restore();
  }
}


/**
 * Color semántico del tipo de relación (`rel.type` válido → hex #rrggbb) o
 * `null` sin tipo válido (se conservan los colores actuales de la paleta).
 * Acepta el color directo (`relationshipTypeColor`) o el de la definición
 * (`relationshipTypeDef().color`); un tipo fuera del catálogo no tiñe nada.
 */
function relationshipTintOf(rel: EnramadaRelationship): string | null {
  const raw = rel.type;
  if (typeof raw !== "string" || !raw.trim()) return null;
  const key = raw.trim().toLowerCase();
  if (!isEnramadaRelationshipType(key)) return null;
  const hex = /^#[0-9a-f]{6}$/i;
  /* Color directo del catálogo (`relationshipTypeColor`); si no lo da, se cae
     a `relationshipTypeDef(...).color`. */
  const direct = relationshipTypeColor(key);
  if (typeof direct === "string" && hex.test(direct)) return direct.toLowerCase();
  const def = relationshipTypeDef(key);
  if (def && typeof def.color === "string" && hex.test(def.color)) return def.color.toLowerCase();
  return null;
}

/** Multiplicador de grosor normalizado (`width` 0.5..3; ausente/basura = 1). */
function relationshipWidthOf(rel: EnramadaRelationship): number {
  const raw = rel.width;
  return typeof raw === "number" && Number.isFinite(raw) ? clamp(raw, 0.5, 3) : 1;
}

/** Hueco de etiqueta a pintar: `t` forzado (ancla) o null = automático. */
interface RelationshipLabelSlot {
  t: number | null;
  seedKey: string;
}

/**
 * Reparte las etiquetas de una relación según sus campos:
 *  - `labelRepeat > 1`: N copias en los anchors de `relationshipLabelAnchors`;
 *  - `labelT` definido: una copia en el ancla forzada (reutiliza su t);
 *  - sin campos: una sola etiqueta en posición automática (comportamiento actual).
 */
function relationshipLabelPlan(rel: EnramadaRelationship, samples: readonly Point[]): RelationshipLabelSlot[] {
  const repeatRaw = rel.labelRepeat;
  const repeat = typeof repeatRaw === "number" && Number.isFinite(repeatRaw) ? Math.round(repeatRaw) : 0;
  if (repeat > 1) {
    const anchors = relationshipLabelAnchors(samples, rel);
    if (anchors.length > 1) return anchors.map((a, i) => ({ t: a.t, seedKey: `r${i}` }));
  }
  const manualT = typeof rel.labelT === "number" && Number.isFinite(rel.labelT) ? rel.labelT : null;
  if (manualT !== null) {
    const anchors = relationshipLabelAnchors(samples, rel);
    if (anchors.length > 0) return [{ t: anchors[0].t, seedKey: "" }];
  }
  return [{ t: null, seedKey: "" }];
}

/** Paleta efectiva del trazo de una relación (tint del tipo o paleta actual). */
interface RelationshipStrokePalette {
  main: string;
  alt: string;
  casing: string;
  casingDash: string;
  casingRibbon: string;
  ribbonBand: string;
  ribbonLight: string;
  leafLight: string;
  neonCore: string;
  arrowCasing: string;
  halo: string;
}

/**
 * Deriva la paleta del trazo. Sin tipo devuelve EXACTAMENTE los colores
 * históricos de `LinkTextPalette` (salidas existentes intactas). Con tipo:
 * `main` = color del tipo (ajustado si es demasiado claro en tema claro o
 * demasiado oscuro en tema oscuro), `alt`/luces derivadas hacia blanco/negro
 * según `pal.isDark` para mantener contraste y legibilidad en los 28 temas.
 */
function relationshipStrokePalette(pal: LinkTextPalette, tint: string | null): RelationshipStrokePalette {
  if (!tint) {
    return {
      main: pal.accent2,
      alt: pal.accent,
      casing: hexAlpha(pal.halo, 0.62),
      casingDash: hexAlpha(pal.halo, 0.5),
      casingRibbon: hexAlpha(pal.halo, 0.45),
      ribbonBand: hexAlpha(pal.ribbon, 0.62),
      ribbonLight: hexAlpha(pal.ribbonLight, 0.85),
      leafLight: hexAlpha(pal.leafLight, 0.55),
      neonCore: pal.neonCore,
      arrowCasing: hexAlpha(pal.halo, 0.7),
      halo: pal.glow || pal.accent,
    };
  }
  const rgb = hexRgb(tint);
  const lum = rgb ? (0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2]) / 255 : 0.5;
  let main = tint;
  if (pal.isDark && lum < 0.36) main = mixHex(tint, "#ffffff", Math.min(0.5, (0.36 - lum) * 1.5));
  else if (!pal.isDark && lum > 0.6) main = mixHex(tint, "#0b0a09", Math.min(0.52, (lum - 0.6) * 1.7));
  const alt = pal.isDark ? mixHex(main, "#ffffff", 0.32) : mixHex(main, "#0b0a09", 0.32);
  const light = pal.isDark ? mixHex(main, "#ffffff", 0.58) : mixHex(main, "#ffffff", 0.35);
  return {
    main,
    alt,
    casing: hexAlpha(pal.halo, 0.66),
    casingDash: hexAlpha(pal.halo, 0.52),
    casingRibbon: hexAlpha(pal.halo, 0.5),
    ribbonBand: hexAlpha(main, 0.46),
    ribbonLight: hexAlpha(light, 0.88),
    leafLight: hexAlpha(light, 0.6),
    neonCore: pal.isDark ? mixHex(main, "#ffffff", 0.72) : mixHex(main, "#ffffff", 0.42),
    arrowCasing: hexAlpha(pal.halo, 0.72),
    halo: main,
  };
}

/** Copia de la polilínea desplazada `off` px por su normal (bandas de cinta). */
function offsetPolyline(pts: readonly Point[], off: number): Point[] {
  const out: Point[] = [];
  const n = pts.length;
  for (let i = 0; i < n; i++) {
    const a = pts[Math.max(0, i - 1)];
    const b = pts[Math.min(n - 1, i + 1)];
    let tx = b.x - a.x;
    let ty = b.y - a.y;
    const m = Math.hypot(tx, ty);
    if (m < 1e-6) {
      out.push({ x: pts[i].x, y: pts[i].y });
      continue;
    }
    tx /= m;
    ty /= m;
    out.push({ x: pts[i].x - ty * off, y: pts[i].y + tx * off });
  }
  return out;
}

function polylineBounds(pts: readonly Point[]): { x: number; y: number; w: number; h: number } {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const p of pts) {
    if (p.x < minX) minX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.x > maxX) maxX = p.x;
    if (p.y > maxY) maxY = p.y;
  }
  if (!Number.isFinite(minX)) return { x: 0, y: 0, w: 0, h: 0 };
  return { x: minX, y: minY, w: maxX - minX, h: maxY - minY };
}

/** Punta de flecha de la relación en `tip`, orientada según `prev`→`tip`. */
function drawRelationshipArrow(
  g: CanvasRenderingContext2D,
  tip: Point,
  prev: Point,
  size: number,
  fill: string,
  casing: string,
): void {
  let tx = tip.x - prev.x;
  let ty = tip.y - prev.y;
  const m = Math.hypot(tx, ty);
  if (m < 1e-6) return;
  tx /= m;
  ty /= m;
  const nx = -ty;
  const ny = tx;
  const half = size * 0.42;
  const bx = tip.x - tx * size;
  const by = tip.y - ty * size;
  g.beginPath();
  g.moveTo(tip.x, tip.y);
  g.lineTo(bx + nx * half, by + ny * half);
  g.lineTo(bx - nx * half, by - ny * half);
  g.closePath();
  g.fillStyle = fill;
  g.fill();
  g.lineJoin = "round";
  g.lineWidth = 1.2;
  g.strokeStyle = casing;
  g.stroke();
}

/** Opciones de pintado de una relación (todas opcionales: ausentes = histórico). */
interface RelationshipCurvePaint {
  /** Multiplicador de grosor ya normalizado (0.5..3; ausente = 1). */
  width?: number;
  /** Flecha: `"both"` | `"none"` | `"end"` (ausente = punta final como siempre). */
  arrow?: "end" | "both" | "none";
  /** Color hex del tipo semántico (`rel.type` válido) o null = paleta actual. */
  tint?: string | null;
  /** Relación seleccionada en el editor: halo extra sutil. */
  highlight?: boolean;
}

/**
 * Trazo del arco de una relación según su estilo, siempre legible en los 28
 * temas (paleta de rótulos del tema: acento+contraste, sin `shadowBlur`):
 *  - arc: trazo sólido con contraste; · dash: discontinuo; · dotted: puntos
 *    redondos (lineCap round + dash mínimo) con casing;
 *  - ribbon: banda ancha + dos bordes paralelos; · energy: doble trazo+brillo;
 *  - vine: línea ondulada con brillo de hoja.
 * `opts.width` multiplica grosores, dash y punta; `opts.tint` tiñe el trazo
 * con el color del tipo; `opts.arrow` decide las puntas (final, ambas, ninguna);
 * `opts.highlight` añade un halo tenue de selección. Sin opciones, salida
 * idéntica a la histórica. Punta de flecha en `to` (y en `from` si `"both"`).
 */
function drawRelationshipCurve(
  g: CanvasRenderingContext2D,
  samples: Point[],
  style: EnramadaRelationshipStyle,
  pal: LinkTextPalette,
  opts: RelationshipCurvePaint = {},
): void {
  if (samples.length < 2) return;
  const w = typeof opts.width === "number" && Number.isFinite(opts.width) ? clamp(opts.width, 0.5, 3) : 1;
  const tinted = relationshipStrokePalette(pal, typeof opts.tint === "string" ? opts.tint : null);
  const main = tinted.main;
  const alt = tinted.alt;
  const casing = tinted.casing;
  const stroke = (pts: readonly Point[], width: number, color: string, dash?: readonly number[]): void => {
    if (pts.length < 2) return;
    traceSmooth(g, pts as Point[]);
    g.lineWidth = width;
    g.strokeStyle = color;
    if (dash && dash.length > 0) g.setLineDash(dash as number[]);
    g.stroke();
    if (dash && dash.length > 0) g.setLineDash([]);
  };
  g.lineCap = "round";
  g.lineJoin = "round";
  if (opts.highlight === true) {
    /* Selección: halo tenue envolvente bajo el trazo (sin sombra difusa). */
    stroke(samples, (style === "ribbon" ? 21 : 16) * w, hexAlpha(tinted.halo, 0.24));
    g.lineCap = "round";
  }
  if (style === "dash") {
    g.lineCap = "butt";
    stroke(samples, 4.6 * w, tinted.casingDash, [11 * w, 8 * w]);
    stroke(samples, 2.4 * w, main, [11 * w, 8 * w]);
  } else if (style === "dotted") {
    /* Puntos redondos: la longitud mínima de trazo con lineCap round dibuja
     * un punto del diámetro del grosor; el hueco crece con `width`. */
    g.lineCap = "round";
    const dots: [number, number] = [0.1, 9 * w];
    stroke(samples, 6.2 * w, tinted.casingDash, dots);
    stroke(samples, 2.6 * w, main, dots);
  } else if (style === "ribbon") {
    g.lineCap = "butt";
    stroke(samples, 11 * w, tinted.casingRibbon);
    stroke(samples, 8.6 * w, tinted.ribbonBand);
    g.lineCap = "round";
    stroke(offsetPolyline(samples, 3.1 * w), 1.4 * w, alt);
    stroke(offsetPolyline(samples, -3.1 * w), 1.4 * w, alt);
    stroke(samples, 1.1 * w, tinted.ribbonLight);
  } else if (style === "energy") {
    stroke(samples, 9.5 * w, hexAlpha(main, 0.22));
    stroke(samples, 4.4 * w, alt);
    stroke(samples, 1.6 * w, tinted.neonCore);
  } else if (style === "vine") {
    stroke(samples, 6 * w, casing);
    stroke(samples, 2.8 * w, main);
    stroke(samples, 1 * w, tinted.leafLight);
  } else {
    stroke(samples, 5.6 * w, casing);
    stroke(samples, 2.4 * w, main);
  }
  const arrowMode = opts.arrow === "both" ? "both" : opts.arrow === "none" ? "none" : "end";
  if (arrowMode !== "none") {
    const baseSize = style === "ribbon" ? 13.5 : style === "energy" ? 12.5 : 11.5;
    const size = baseSize * w;
    const tip = samples[samples.length - 1];
    const prev = samples[samples.length - 2];
    drawRelationshipArrow(g, tip, prev, size, alt, tinted.arrowCasing);
    if (arrowMode === "both") {
      drawRelationshipArrow(g, samples[0], samples[1], size, alt, tinted.arrowCasing);
    }
  }
}

/* ------------------------------------------------------------------ */
/* Cachés estructurales por mapa (débiles)                             */
/* ------------------------------------------------------------------ */

/* Un `EnramadaMap` es una instantánea inmutable del documento: su orden BFS,
 * nodos ocultos, numeración, rollups de tareas, profundidades e índice por id
 * no cambian mientras viva el objeto. Cachearlos por mapa evita recorrer el
 * árbol entero varias veces por frame (Presentar crea un mapa visible nuevo
 * por paso y lo dibuja durante toda su coreografía). */

const mapOrderedCache = new WeakMap<EnramadaMap, EnramadaNode[]>();
function orderedOfMap(map: EnramadaMap): EnramadaNode[] {
  let v = mapOrderedCache.get(map);
  if (!v) {
    v = orderedNodes(map);
    mapOrderedCache.set(map, v);
  }
  return v;
}

const mapHiddenCache = new WeakMap<EnramadaMap, Set<string>>();
function hiddenOfMap(map: EnramadaMap): Set<string> {
  let v = mapHiddenCache.get(map);
  if (!v) {
    v = hiddenNodeIds(map);
    mapHiddenCache.set(map, v);
  }
  return v;
}

const mapNumberingCache = new WeakMap<EnramadaMap, Map<string, string>>();
function numberingOfMap(map: EnramadaMap): Map<string, string> | null {
  if (map.numbering !== true) return null;
  let v = mapNumberingCache.get(map);
  if (!v) {
    v = enramadaNumbering(map);
    mapNumberingCache.set(map, v);
  }
  return v;
}

const mapRollupCache = new WeakMap<EnramadaMap, Map<string, EnramadaTaskRollup | null>>();
function rollupOfMap(map: EnramadaMap, id: string | null | undefined): EnramadaTaskRollup | null {
  if (!id) return null;
  let bag = mapRollupCache.get(map);
  if (!bag) {
    bag = new Map();
    mapRollupCache.set(map, bag);
  }
  if (bag.has(id)) return bag.get(id) ?? null;
  const v = taskRollupOf(map, id);
  bag.set(id, v);
  return v;
}

const mapDepthCache = new WeakMap<EnramadaMap, Map<string, number>>();
function depthOfMap(map: EnramadaMap, id: string): number {
  let bag = mapDepthCache.get(map);
  if (!bag) {
    bag = new Map();
    mapDepthCache.set(map, bag);
  }
  const hit = bag.get(id);
  if (hit !== undefined) return hit;
  const d = depthOf(map, id);
  bag.set(id, d);
  return d;
}

const mapNodeIndexCache = new WeakMap<EnramadaMap, Map<string, EnramadaNode>>();
function nodeIndexOfMap(map: EnramadaMap): Map<string, EnramadaNode> {
  let idx = mapNodeIndexCache.get(map);
  if (!idx) {
    idx = new Map();
    for (const n of map.nodes) if (!idx.has(n.id)) idx.set(n.id, n);
    mapNodeIndexCache.set(map, idx);
  }
  return idx;
}

const mapEdgeScaleCache = new WeakMap<EnramadaMap, Map<string, number>>();
/** Grosor evolutivo (rScale) de una arista, cacheado por mapa y nodo. */
function edgeAutoScaleOf(
  map: EnramadaMap,
  node: EnramadaNode,
  link: EnramadaLink,
  parentIsRoot: boolean,
): number {
  let bag = mapEdgeScaleCache.get(map);
  if (!bag) {
    bag = new Map();
    mapEdgeScaleCache.set(map, bag);
  }
  const key = `${node.id}|${link}`;
  const hit = bag.get(key);
  if (hit !== undefined) return hit;
  const depth = Math.max(1, depthOfMap(map, node.id));
  const base = link === "trunk" ? 28 : 22;
  const v = branchAutoWidthPx(map, node, link, depth, parentIsRoot) / base;
  bag.set(key, v);
  return v;
}

/* ------------------------------------------------------------------ */
/* Renderer con capas horneadas                                        */
/* ------------------------------------------------------------------ */

export class EnramadaRenderer {
  /** Mapa listo para pintar: copia con colores de rama resueltos si el mapa
   *  tiene `colorCascade` (nunca se muta el mapa del documento). */
  map: EnramadaMap;
  /** Mapa original del documento (identidad para `setMap`; solo lectura). */
  private sourceMap: EnramadaMap;
  rt: EnramadaRuntime;
  private layers: StaticLayers = { under: null, nodes: null, ss: 0, x: 0, y: 0, w: 0, h: 0 };
  private dirty = true;
  private growthWasActive = true;
  /** Caché por nodo de geometría de aristas con trazado explícito: polilínea
   *  base, densificada y cinta de tronco. Sólo cambia `progress` por frame, así
   *  que la geometría se reutiliza mientras no cambie su firma (semilla,
   *  extremos, trazado, grosor). Se invalida sola al cambiar la firma o el nodo. */
  private edgeGeomCache = new Map<string, EdgeGeomSlot>();
  /** Nodos atenuados por el filtro de tareas (null = sin filtro). */
  private dimmed: Set<string> | null = null;
  /** Luz de foco de Presentar (haz suave por píxel): estado actual y anterior para crossfade. */
  private focusFxId: string | null = null;
  private focusFxSince = 0;
  private focusFxCur: FocusLightSnap | null = null;
  private focusFxPrev: FocusLightSnap | null = null;
  /** Vida semántica (Savia): vivacidad y clima. */
  private life: EnramadaLifeSettings = { ...DEFAULT_LIFE };
  /** Aviso al cargar una imagen embebida (para repintar la vista). */
  private onAssets: (() => void) | null;
  /** Texto vectorial por frame (Presentar): las etiquetas no van horneadas en las capas. */
  private crispText = false;
  /** Tono de la luz del foco en Presentar (global del dispositivo; blanco por defecto). */
  private focusTone: EnramadaFocusTone = ENRAMADA_FOCUS_TONE_DEFAULT;
  
  private disableLayers = false;
  
  private cpuCanvases = false;
  
  private noBackdropCache = false;
  /** Perfil de rendimiento activo (presupuesto de partículas/animación/DPR). */
  private perfProfile: PerfProfile = "auto";
  /** Contexto de render: edición/creación ("edit") o visualización ("view"). */
  private perfContext: PerfContext = "edit";
  /** Animación del desglose rápido del nodo seleccionado en edición: arranca
   *  una vez por selección (cascada 240 ms/ítem) y deja de pedir frames al terminar. */
  private bdEditAnim: { nodeId: string; startAt: number; durationMs: number; count: number } | null = null;
  /** ¿Se permite animación ambiental (fondo vivo/ambiente/bichos)? En ahorro no. */
  private ambientAllowed = true;
  /** Dibujo directo sin capas offscreen (mapa enorme o capa que no se pudo crear). */
  private direct = false;
  /** LOD ligero de arte (vuelos/zoom lejano): menos capas, gradientes y brillos. */
  private liteArt = false;
  /** Firma de la capa UNDER (troncos/nexos estáticos): si no cambia, no se rehornea. */
  private underKey = "";
  /** Último zoom de cámara visto (para rehornear capas si el zoom se aleja mucho). */
  private lastZoomKey = -1;
  private zoomChangedAt = 0;
  /** Caché estática en espacio de pantalla para edición (sólo lo visible). */
  private screenCache: {
    cv: HTMLCanvasElement;
    mapRef: EnramadaMap;
    sig: string;
    camX: number;
    camY: number;
    zoom: number;
    w: number;
    h: number;
    dpr: number;
  } | null = null;
  private lastCamKey = "";
  private screenCamChangedAt = 0;
  /** Fondo cacheado (tema + fondo vivo) en UN canvas offscreen por renderer. */
  private backdropCache: {
    key: string;
    cv: HTMLCanvasElement;
    base?: HTMLCanvasElement | null;
    baseKey?: string;
    w: number;
    h: number;
    atMs: number;
  } | null = null;
  /** Modo eco automático (hardware lento: menos píxeles, refrescos más espaciados). */
  private eco = false;
  /** Último rehorneado de la capa de troncos durante el morph de semilla. */
  private morphUnderAt = -Infinity;
  /** Autoregulación por coste real de frame (modo eco automático en perfil Auto). */
  private drawCostEma = 0;
  private ecoSlow = 0;
  private ecoFast = 0;
  /** El motor fue liberado (dispose): ignora dibujos posteriores. */
  private disposed = false;
  /** Mapa completo para carriles estables en Presentar (null = usar el mapa pintado). */
  private laneMap: EnramadaMap | null = null;
  /** Runtime de física SmartArt (sólo si `smartArtMotion`); null = escena asentada. */
  private smartArtLive: SmartArtLiveRuntime | null = null;
  private smartArtWasActive = false;
  /** Memo de Savia por identidad de mapa (evita O(n²) taskRollup en cada frame). */
  private lifeDrivesMemo: { map: EnramadaMap; drives: Map<string, LifeNodeDrive> } | null = null;
  /** Memo de los puentes de análisis (mapa + lente + puentes): ≤ 12, sin coste si no hay capa. */
  private analysisItemMemo: {
    map: EnramadaMap;
    lens: ReadonlySet<string> | null;
    bridges: readonly EnramadaAnalysisBridge[] | null;
    items: AnalysisBridgeItem[];
  } | null = null;

  constructor(map: EnramadaMap, opts: RuntimeOptions = {}) {
    /* Color por rama en cascada: se materializa en una COPIA solo para pintar
     * (geometría e ids idénticos). Sin `colorCascade`, `paintMapOf` devuelve el
     * mismo mapa: dibujo y cálculos exactamente iguales a siempre. */
    this.sourceMap = map;
    this.map = paintMapOf(map);
    const nowMs = opts.nowMs ?? 0;
    this.rt = createEnramadaRuntime(this.map, { ...opts, nowMs });
    this.onAssets = typeof opts.onAssets === "function" ? opts.onAssets : null;
    this.life = cleanLifeSettings(opts.life ? { ...DEFAULT_LIFE, ...opts.life } : DEFAULT_LIFE);
    this.rt.windScale = this.life.wind / 50;
    this.crispText = opts.crispText === true;
    this.focusTone = opts.focusTone != null ? cleanFocusTone(opts.focusTone) : readFocusTone();
    this.disableLayers = opts.disableLayers === true;
    this.cpuCanvases = opts.cpuCanvases === true;
    this.noBackdropCache = opts.noBackdropCache === true;
    this.perfProfile = cleanPerfProfile(opts.perfProfile);
    this.perfContext = opts.perfContext === "view" ? "view" : "edit";
    this.ambientAllowed = opts.ambientAllowed === undefined ? shouldAnimateAmbient(this.perfProfile) : opts.ambientAllowed === true;
    this.smartArtLive = opts.smartArtMotion === true ? new SmartArtLiveRuntime() : null;
    this.laneMap = opts.laneMap ?? null;
    this.rt.laneMap = this.laneMap;
  }

  /** Fija el mapa completo con el que se planifican los carriles (Presentar). */
  setLaneMap(map: EnramadaMap | null): void {
    if (this.laneMap === map) return;
    this.laneMap = map;
    this.rt.laneMap = map;
    this.invalidate();
  }

  /** Esqueleto de árbol en edición ordenada (tronco/carriles limpios); false en Presentar/export. */
  setTreeSkeleton(mode: TreeSkeletonOrientation | null): void {
    const next = mode === "horizontal" || mode === "vertical" || mode === "radial" ? mode : null;
    if (this.rt.treeSkeleton === next) return;
    this.rt.treeSkeleton = next;
    this.invalidate();
  }

  /**
   * Geometrías actuales de los rótulos de nexo (`linkText`) con la MISMA
   * pista que pinta el renderer: polilínea real (esqueleto híbrido/carriles/
   * nexos), estilo resuelto + LOD y posición (auto o `linkTextT`). La usa el
   * editor para hit-test de etiquetas, anclaje de la mini barra y arrastre.
   */
  linkTextGeometries(opts: { zoom?: number; onlyNodeId?: string | null; timeMs?: number; reduced?: boolean } = {}): LinkTextGeometry[] {
    /* Misma semilla visual que los nexos dibujados (Semilla viva/morph): si no,
     * el rótulo se separa de su nexo mientras la geometría cambia. */
    const map = this.visualMap();
    const theme = enramadaThemeOf(map.theme);
    return computeLinkTextGeometries(map, this.rt, theme, {
      timeMs: opts.timeMs ?? 0,
      reduced: opts.reduced === true,
      zoom: opts.zoom ?? 1,
      hidden: hiddenOfMap(this.map),
      dimmed: this.dimmed,
      settled: true,
      onlyNodeId: opts.onlyNodeId ?? null,
      ribbonBand: this.editSavings() ? "lite" : "live",
    });
  }

  /** Polilínea real de la arista entrante de un nodo (para hit-test/anclaje). */
  linkEdgePolyline(nodeId: string, timeMs = 0, reduced = false): Point[] | null {
    return linkEdgePolyline(this.map, this.rt, nodeId, timeMs, reduced);
  }

  /**
   * Hit-test de aristas con tolerancia (px mundo) contra las polilíneas reales
   * del mapa actual (mismo esqueleto/carriles/nexos que el dibujo). Devuelve la
   * arista más cercana (nodo hijo) o null. No comprueba nodos: el llamador da
   * prioridad al clic sobre nodos.
   */
  hitTestLinkEdge(x: number, y: number, tol: number, opts: { timeMs?: number; reduced?: boolean; minArc?: number } = {}): LinkEdgeHit | null {
    return hitTestLinkEdge(this.map, this.rt, x, y, tol, {
      timeMs: opts.timeMs ?? 0,
      reduced: opts.reduced === true,
      hidden: hiddenOfMap(this.map),
      dimmed: this.dimmed,
      minArc: opts.minArc,
    });
  }

  


  setGroupContour(mode: GroupContourMode | null): void {
    const next: GroupContourMode = mode === "mind" ? "mind" : "organic";
    if (this.rt.groupContour === next) return;
    this.rt.groupContour = next;
    this.invalidate();
  }

  /** Modo efectivo del contorno de grupos. */
  getGroupContour(): GroupContourMode {
    return this.rt.groupContour;
  }

  /** Carril auto del nexo; en Presentar sale del mapa completo, no del revelado. */
  private laneOf(baseMap: EnramadaMap, node: EnramadaNode, link?: EnramadaLink) {
    if (this.rt.treeSkeleton) {
      const skel = treeSkeletonPathFor(this.rt.laneMap ?? baseMap, node, this.rt.treeSkeleton);
      if (skel && skel.length >= 2) return skel;
    }
    return lanePathFor(this.rt.laneMap ?? baseMap, node, link);
  }

  /** ¿Hay física SmartArt animándose ahora mismo? (mantiene vivos los frames sólo mientras dura) */
  smartArtMotionActive(): boolean {
    return !!this.smartArtLive && this.smartArtLive.hasActive();
  }

  /** Rectángulos vivos de un nodo SmartArt (o null si no tiene runtime físico). */
  smartArtLiveRects(nodeId: string): SmartArtRect[] | null {
    return this.smartArtLive ? this.smartArtLive.rectsFor(nodeId) : null;
  }

  /** Congela/reanuda la física de un SmartArt (p. ej. durante edición en línea). */
  freezeSmartArt(nodeId: string, on: boolean): void {
    this.smartArtLive?.freeze(nodeId, on);
  }

  /** Sujeta el ítem (centro local x,y) mientras el usuario lo arrastra dentro del SmartArt. */
  dragSmartArtItem(nodeId: string, index: number, x: number, y: number): boolean {
    return this.smartArtLive ? this.smartArtLive.drag(nodeId, index, x, y) : false;
  }

  /** Suelta el ítem arrastrado: la física lo reacomoda. */
  releaseSmartArtItem(nodeId: string): boolean {
    return this.smartArtLive ? this.smartArtLive.releaseDrag(nodeId) : false;
  }

  /** Impulso vivo determinista sobre un SmartArt (botón «Probar física»). */
  kickSmartArt(nodeId: string, power = 1): boolean {
    return this.smartArtLive ? this.smartArtLive.kick(nodeId, power) : false;
  }

  /** Perfil de rendimiento activo. */
  getPerfProfile(): PerfProfile {
    return this.perfProfile;
  }

  /** Ajusta el retardo (ms) con el que brotan los nodos añadidos en caliente (Presentar). */
  setRevealDelayMs(ms: number): void {
    const v = Number(ms);
    this.rt.revealDelayMs = Number.isFinite(v) ? Math.max(0, Math.round(v)) : 0;
  }

  /** Ajusta el nacimiento (ms desde el inicio de la arista) de los nodos añadidos
   *  en caliente. `null`/no finito vuelve a la fórmula heredada; Presentar lo
   *  fija al final de la arista para que el nodo y su efecto lleguen con el nexo. */
  setRevealBornMs(ms: number | null): void {
    if (ms == null) {
      this.rt.revealBornMs = null;
      return;
    }
    const v = Number(ms);
    this.rt.revealBornMs = Number.isFinite(v) ? Math.max(0, Math.round(v)) : null;
  }

  /** Ajusta el retardo (ms) del efecto de revelado desde el nacimiento (Presentar: tras aterrizar la cámara). */
  setRevealEffectDelayMs(ms: number): void {
    const v = Number(ms);
    this.rt.revealEffectDelayMs = Number.isFinite(v) ? Math.max(0, Math.round(v)) : 140;
  }

  /** Cambia el tono de la luz del foco en caliente (sin reiniciar cámara ni animaciones). */
  setFocusTone(tone: EnramadaFocusTone | string): void {
    this.focusTone = cleanFocusTone(tone);
  }

  /**
   * Ajusta el perfil de rendimiento en caliente (sin recrear el motor): cambia
   * el presupuesto de partículas, si se anima el ambiente/fondo vivo/bichos y
   * la resolución de las capas estáticas (saver capa DPR).
   */
  setPerfProfile(profile: PerfProfile, ambientAllowed?: boolean): void {
    const next = cleanPerfProfile(profile);
    const allowed = ambientAllowed === undefined ? shouldAnimateAmbient(next) : ambientAllowed === true;
    const motionAllowed = next !== "saver";
    if (next === this.perfProfile && allowed === this.ambientAllowed && motionAllowed === this.rt.motionAllowed) return;
    this.perfProfile = next;
    this.ambientAllowed = allowed;
    /* Ahorro ⇒ sin animación de nodos; al cambiar se rehornean las capas. */
    this.rt.motionAllowed = motionAllowed;
    if (next === "saver" && this.rt.seedViva) this.settleVisualSeed(this.rt.lastMs ?? 0, false);
    this.underKey = "";
    this.dirty = true;
  }

  /** Marca las capas estáticas para repintar (p. ej. tras un error de pintado). */
  invalidate(): void {
    this.underKey = "";
    this.freeScreenCache();
    this.dirty = true;
  }

  /** Libera capas y fondos cacheados tras una pérdida/restauración de contexto 2D. */
  resetAfterContextLoss(): void {
    this.freeLayers();
    this.freeBackdrop();
    this.freeScreenCache();
    this.underKey = "";
    this.direct = false;
    this.dirty = true;
  }

  private freeScreenCache(): void {
    const sc = this.screenCache;
    this.screenCache = null;
    if (!sc) return;
    try {
      sc.cv.width = 0;
      sc.cv.height = 0;
    } catch {
      // canvas ya liberado
    }
  }

  /** Ajusta el contexto de render en caliente: "edit" (ahorro en Auto) o "view" (calidad adaptativa). */
  setPerfContext(context: PerfContext): void {
    const next: PerfContext = context === "view" ? "view" : "edit";
    if (next === this.perfContext) return;
    this.perfContext = next;
    this.morphUnderAt = -Infinity;
    this.underKey = "";
    this.dirty = true;
  }

  getPerfContext(): PerfContext {
    return this.perfContext;
  }

  /** ¿Ahorro automático de edición? (perfil Auto fuera de visualización). */
  private editSavings(): boolean {
    return editSavingsFor(this.perfProfile, this.perfContext);
  }

  /** ¿Presupuesto reducido de detalle ahora mismo? (eco automático o ahorro de edición). */
  private lowPower(): boolean {
    return this.eco || this.editSavings();
  }

  /** Modo eco: presupuesto reducido para equipos lentos (p. ej. Linux sin GPU). */
  setEco(on: boolean): void {
    const next = on === true;
    if (next === this.eco) return;
    this.eco = next;
    this.morphUnderAt = -Infinity;
    this.underKey = "";
    this.dirty = true;
  }

  /** ¿Modo eco efectivo? incluye el ahorro automático de edición (perfil Auto). */
  getEco(): boolean {
    return this.eco || this.editSavings();
  }

  /** ¿Semilla viva activa y animable? (el bucle mantiene cadencia suave en reposo). */
  isSeedVivaOn(): boolean {
    const rt = this.rt;
    return rt.seedViva && !rt.reducedMotion && !rt.skipGrowth && this.perfProfile !== "saver";
  }

  /** Autoregulación: frames lentos (p. ej. Chrome/Linux sin GPU) activan el modo
   *  eco; una racha sostenida de frames rápidos lo desactiva. */
  private noteDrawCost(ms: number): void {
    if (!(ms >= 0) || !Number.isFinite(ms)) return;
    this.drawCostEma = this.drawCostEma > 0 ? this.drawCostEma * 0.86 + ms * 0.14 : ms;
    if (this.perfProfile !== "auto") return;
    const enableEco = (): void => {
      this.eco = true;
      this.morphUnderAt = -Infinity;
      this.ecoFast = 0;
      this.ecoSlow = 0;
      /* No se acorta el morph en curso: en eco se reduce detalle (resolución/partículas), no fluidez. */
      this.dirty = true;
    };
    if (!this.eco) {
      if (ms > 80) {
        enableEco();
        return;
      }
      if (ms > 40) this.ecoSlow += 2;
      else if (this.drawCostEma > 20) this.ecoSlow += 1;
      else this.ecoSlow = Math.max(0, this.ecoSlow - 0.25);
      if (this.ecoSlow >= 4) enableEco();
    } else {
      if (ms < 12 && this.drawCostEma < 9) this.ecoFast += 1;
      else this.ecoFast = Math.max(0, this.ecoFast - 2);
      if (this.ecoFast >= 180) {
        this.eco = false;
        this.ecoFast = 0;
        this.ecoSlow = 0;
        this.dirty = true;
      }
    }
  }

  private freeLayers(): void {
    for (const cv of [this.layers.under, this.layers.nodes]) {
      if (!cv) continue;
      try {
        cv.width = 0;
        cv.height = 0;
      } catch {
        // canvas ya liberado
      }
    }
    this.layers = { under: null, nodes: null, ss: 0, x: 0, y: 0, w: 0, h: 0 };
    this.underKey = "";
  }

  private freeBackdrop(): void {
    const b = this.backdropCache;
    this.backdropCache = null;
    if (!b) return;
    for (const cv of [b.cv, b.base]) {
      if (!cv) continue;
      try {
        cv.width = 0;
        cv.height = 0;
      } catch {
        // canvas ya liberado
      }
    }
  }

  /** Libera capas, fondo cacheado y estado pesado (al cerrar pestaña / desmontar). */
  dispose(): void {
    this.disposed = true;
    this.freeLayers();
    this.freeBackdrop();
    this.freeScreenCache();
    this.dimmed = null;
    this.onAssets = null;
    const rt = this.rt;
    rt.timings.clear();
    rt.cables.clear();
    rt.chains.clear();
    rt.ribbons.clear();
    rt.positions.clear();
    this.smartArtLive?.dispose();
    this.smartArtLive = null;
    this.analysisItemMemo = null;
    this.lifeDrivesMemo = null;
    rt.moves.clear();
    rt.celebrations.clear();
    rt.seenDone.clear();
    rt.cableIds = "";
    rt.chainIds = "";
    rt.ribbonIds = "";
    rt.seedMorph = null;
    this.direct = false;
  }

  /** ¿El fondo vivo/ambiente deben pintarse como foto fija (sin animar)? */
  private backdropStatic(reduced: boolean): boolean {
    return reduced || this.lowPower() || this.perfProfile === "saver" || !this.ambientAllowed;
  }

  /** Ajusta la vida del mapa (vivacidad/clima) sin rehacer capas estáticas. */
  setLife(next: Partial<EnramadaLifeSettings>): void {
    const clean = cleanLifeSettings({ ...this.life, ...next });
    if (
      clean.vivacity === this.life.vivacity &&
      clean.weather === this.life.weather &&
      clean.wind === this.life.wind &&
      clean.sound === this.life.sound
    ) {
      return;
    }
    this.life = clean;
    this.rt.windScale = this.life.wind / 50;
    this.underKey = "";
  }

  getLife(): EnramadaLifeSettings {
    return { ...this.life };
  }

  /** Filtro de tareas: los ids que NO cumplen se atenúan (null = sin filtro). */
  setDimmed(ids: Iterable<string> | null): void {
    const next = ids ? new Set(ids) : null;
    const same =
      (next === null && this.dimmed === null)
      || (next !== null && this.dimmed !== null && next.size === this.dimmed.size && [...next].every((id) => this.dimmed?.has(id)));
    if (same) return;
    this.dimmed = next;
    this.dirty = true;
  }

  /** Cambia el mapa (datos del documento o preview de arrastre). */
  setMap(map: EnramadaMap, nowMs: number): void {
    /* La identidad se compara contra el mapa ORIGINAL: `this.map` puede ser la
     * copia resuelta por `colorCascade`, y llamadas repetidas con el mismo
     * documento (p. ej. `Stage.syncEngine`) deben ser un no-op barato. */
    if (map === this.sourceMap) return;
    this.sourceMap = map;
    const resolved = paintMapOf(map);
    this.map = resolved;
    syncEnramadaRuntime(this.rt, resolved, nowMs);
    /* Poda la caché de geometría de aristas de nodos que ya no están. */
    if (this.edgeGeomCache.size > 0) {
      const idx = nodeIndexOfMap(resolved);
      for (const id of [...this.edgeGeomCache.keys()]) if (!idx.has(id)) this.edgeGeomCache.delete(id);
    }
    this.dirty = true;
  }

  /** Vista del mapa con la semilla visual vigente (deriva viva) sin mutar el documento. */
  private visualMap(): EnramadaMap {
    const rt = this.rt;
    if (rt.visualSeed === this.map.seed) return this.map;
    return { ...this.map, seed: rt.visualSeed };
  }

  /** Vuelve suavemente a la semilla del documento (al apagar Semilla viva / Ahorro). */
  private settleVisualSeed(nowMs: number, quiet: boolean): void {
    const rt = this.rt;
    const docSeed = this.map.seed;
    if (rt.visualSeed === docSeed) {
      if (rt.seedMorph && rt.seedMorph.to !== docSeed) {
        rt.seedMorph = { from: rt.seedMorph.from, to: docSeed, start: nowMs, duration: ENRAMADA_SEED_MORPH_MS };
      }
      return;
    }
    if (quiet || rt.reducedMotion || rt.skipGrowth) {
      rt.visualSeed = docSeed;
      rt.seedMorph = null;
    } else {
      rt.seedMorph = { from: rt.visualSeed, to: docSeed, start: nowMs, duration: ENRAMADA_SEED_MORPH_MS };
      rt.visualSeed = docSeed;
    }
    this.dirty = true;
  }

  /** Ajusta el ritmo de la Semilla viva en caliente (morph y pausa en ms). */
  setSeedVivaCadence(morphMs: number, pauseMs: number, nowMs: number): void {
    const rt = this.rt;
    const m = Math.max(600, Math.min(30000, Math.round(Number.isFinite(morphMs) ? morphMs : rt.vivaMorphMs)));
    const p = Math.max(300, Math.min(120000, Math.round(Number.isFinite(pauseMs) ? pauseMs : rt.vivaPauseMs)));
    if (m === rt.vivaMorphMs && p === rt.vivaPauseMs) return;
    const morphNow = rt.vivaPausedAt > 0 ? rt.vivaPausedAt : nowMs;
    const active = !!seedMorphAt(rt.seedMorph, morphNow)?.active;
    rt.vivaMorphMs = m;
    rt.vivaPauseMs = p;
    if (!rt.seedViva || rt.vivaPausedAt > 0) return;
    if (rt.seedMorph && active) {
      rt.vivaNextAt = rt.seedMorph.start + rt.seedMorph.duration + p;
    } else if (rt.vivaNextAt > 0) {
      rt.vivaNextAt = nowMs + p;
    }
  }

  /** Enciende/apaga «Semilla viva» en caliente (deriva constante entre variantes). */
  setSeedViva(on: boolean, nowMs: number): void {
    const rt = this.rt;
    const want = on === true && !rt.reducedMotion && !rt.skipGrowth;
    if (rt.seedViva === want) {
      if (want && rt.vivaNextAt <= 0) rt.vivaNextAt = nowMs + rt.vivaPauseMs;
      return;
    }
    rt.seedViva = want;
    if (want) {
      rt.vivaPausedAt = 0;
      const morphEnd = rt.seedMorph ? rt.seedMorph.start + rt.seedMorph.duration : nowMs;
      rt.vivaNextAt = Math.max(nowMs, morphEnd) + rt.vivaPauseMs;
    } else {
      rt.vivaPausedAt = 0;
      rt.vivaNextAt = 0;
      this.settleVisualSeed(nowMs, false);
    }
  }

  /** Congela/reanuda la Semilla viva mientras el usuario interactúa (arrastre, edición…). */
  setSeedVivaPaused(paused: boolean, nowMs: number): void {
    const rt = this.rt;
    if (paused) {
      if (rt.vivaPausedAt <= 0) {
        rt.vivaPausedAt = nowMs;
        if (rt.seedMorph) this.dirty = true;
      }
      return;
    }
    if (rt.vivaPausedAt > 0) {
      const dt = Math.max(0, nowMs - rt.vivaPausedAt);
      rt.vivaPausedAt = 0;
      if (rt.seedMorph) rt.seedMorph = { ...rt.seedMorph, start: rt.seedMorph.start + dt };
      if (rt.vivaNextAt > 0) rt.vivaNextAt += dt;
    }
  }

  /** Momento en que despertar el bucle para la próxima deriva (null = no aplica). */
  nextSeedVivaAt(nowMs: number): number | null {
    const rt = this.rt;
    if (!rt.seedViva || rt.reducedMotion || rt.skipGrowth) return null;
    if (this.perfProfile === "saver") return null;
    if (rt.vivaPausedAt > 0) return null;
    const mf = seedMorphAt(rt.seedMorph, nowMs);
    if (mf && mf.active) return null;
    if (rt.vivaNextAt <= 0) return nowMs + 60;
    return Math.max(nowMs, rt.vivaNextAt);
  }

  /** Programa la siguiente deriva cuando toca (no toca documento ni historial). */
  private advanceSeedViva(nowMs: number): void {
    const rt = this.rt;
    if (!rt.seedViva || rt.reducedMotion || rt.skipGrowth) return;
    if (this.perfProfile === "saver") return;
    if (rt.vivaPausedAt > 0) return;
    const mf = seedMorphAt(rt.seedMorph, nowMs);
    if (mf && mf.active) return;
    if (rt.vivaNextAt <= 0) {
      rt.vivaNextAt = nowMs + rt.vivaPauseMs;
      return;
    }
    if (nowMs < rt.vivaNextAt) return;
    const target = nextEnramadaSeed(rt.visualSeed);
    /* El morph mantiene su duración completa también en eco (se baja detalle, no fluidez). */
    const dur = Math.max(900, rt.vivaMorphMs);
    rt.seedMorph = { from: rt.visualSeed, to: target, start: nowMs, duration: dur };
    rt.visualSeed = target;
    rt.vivaCount += 1;
    rt.vivaNextAt = nowMs + dur + rt.vivaPauseMs;
    this.dirty = true;
  }

  /** Apertura 0..1 actual de un efecto de nodo (con easing suave). */
  private effectOpenAt(node: EnramadaNode, nowMs: number): number {
    const st = this.rt.effectStates.get(node.id);
    if (!st) return this.rt.effectsMode === "auto" && !this.rt.effectSeen.has(node.id) ? 0 : 1;
    if (nowMs <= st.start) return st.from;
    if (st.dur <= 0) return st.to;
    const u = clamp((nowMs - st.start) / st.dur, 0, 1);
    const e = u * u * (3 - 2 * u);
    return st.from + (st.to - st.from) * e;
  }

  /**
   * Fotograma de un efecto: progreso LINEAL 0..1, ms transcurridos desde el
   * inicio (Infinity en reposo abierto) y duración de la apertura.
   */
  private effectFrameAt(node: EnramadaNode, nowMs: number): { progress: number; elapsedMs: number; durationMs: number } {
    const dur0 = effectDurationMs(node.effectMs);
    const st = this.rt.effectStates.get(node.id);
    if (!st) {
      /* En edición la cáscara NO tapa al nodo en reposo: el texto del item
       * siempre se lee. Sólo la animación de «Probar» (effectStates) la cierra
       * y la abre; en Presentar/eco se conserva la cáscara de llegada. */
      const progress = this.perfContext === "edit" ? 1 : this.rt.effectsMode === "auto" && !this.rt.effectSeen.has(node.id) ? 0 : 1;
      return { progress, elapsedMs: progress >= 1 ? Infinity : 0, durationMs: dur0 };
    }
    if (this.perfContext === "edit" && st.dur === 0 && st.to === 0 && st.from === 0) {
      return { progress: 1, elapsedMs: Infinity, durationMs: dur0 };
    }
    if (st.dur <= 0) {
      return { progress: st.to, elapsedMs: st.to >= 1 ? Infinity : 0, durationMs: dur0 };
    }
    const el = nowMs - st.start;
    const raw = st.from + (st.to - st.from) * clamp(el / st.dur, 0, 1);
    if (st.to > 0.5) return { progress: raw, elapsedMs: Math.max(0, el), durationMs: st.dur };
    return { progress: raw, elapsedMs: raw >= 1 ? Infinity : 0, durationMs: st.dur };
  }

  /** Fija el estado abierto/cerrado de un efecto (instantáneo o animado). */
  setNodeEffectOpen(id: string, open: boolean, nowMs: number, instant = false): void {
    const node = nodeById(this.map, id);
    if (!node?.effect) return;
    const cur = instant ? (open ? 1 : 0) : this.effectOpenAt(node, nowMs);
    const to = open ? 1 : 0;
    const full = effectDurationMs(node.effectMs);
    const dur = instant || this.rt.reducedMotion ? 0 : (to > cur ? full : Math.max(220, Math.round(full * 0.45)));
    this.rt.effectStates.set(id, {
      value: to,
      from: instant ? to : cur,
      to,
      start: nowMs,
      dur,
    });
  }

  /** Clic en nodo con efecto: abre si está cerrado, cierra si está abierto. */
  toggleNodeEffect(id: string, nowMs: number): boolean {
    const node = nodeById(this.map, id);
    if (!node?.effect) return false;
    const openNext = this.effectOpenAt(node, nowMs) < 0.5;
    this.setNodeEffectOpen(id, openNext, nowMs);
    return openNext;
  }

  /** «Probar»: repliega al instante y vuelve a abrir con la animación completa. */
  probeNodeEffect(id: string, nowMs: number): void {
    const node = nodeById(this.map, id);
    if (!node?.effect) return;
    if (this.rt.reducedMotion) {
      this.rt.effectStates.set(id, { value: 1, from: 1, to: 1, start: nowMs, dur: 0 });
      return;
    }
    this.rt.effectStates.set(id, { value: 0, from: 0, to: 1, start: nowMs, dur: effectDurationMs(node.effectMs) });
  }

  /** ¿Hay algún efecto animándose o en cola residual (para needsFrames)? */
  private effectsAnimating(nowMs: number): boolean {
    for (const st of this.rt.effectStates.values()) {
      if (st.dur <= 0) continue;
      const end = st.start + st.dur;
      if (st.from !== st.to && nowMs < end) return true;
      if (st.to > 0.5 && nowMs >= end && nowMs < end + EFFECT_RESIDUAL_MS) return true;
    }
    return false;
  }

  /** Avanza física/crecimiento hasta `nowMs`. */
  step(nowMs: number, pointer: EnramadaPointer | null = null): void {
    this.advanceSeedViva(nowMs);
    stepEnramadaRuntime(this.rt, this.map, nowMs, pointer);
    if (this.smartArtLive) {
      this.smartArtLive.sync(this.map, this.rt.reducedMotion);
      this.smartArtLive.step(nowMs);
    }
  }

  private growthActive(nowMs: number): boolean {
    /* En ahorro/edición (contexto "edit") el brote se pinta ya asentado:
     * refrescar toda la capa estática en cada frame de crecimiento vuelve
     * inoperante un mapa grande. En visualización/Presentar (contexto "view")
     * el modo eco reduce detalle (fondo, partículas, DPR) pero NUNCA se salta
     * la evolución: los nexos deben crecer y los nodos nacer a su ritmo. */
    return !this.rt.skipGrowth && !this.editSavings() && nowMs < this.rt.growthEnd + 80;
  }

  private hasDynamicEdges(): boolean {
    for (const n of this.map.nodes) {
      if (!n.parentId) continue;
      /* Un tronco con trazado explícito sale de la capa estática y se anima
       * en la pasada ligera, igual que el resto de nexos. */
      if (edgeRouteOf(n)) return true;
      if (inheritedLink(n, this.map) !== "trunk") return true;
    }
    return false;
  }

  /** ¿Hay algún nexo «Carril comecocos»? Su comecocos se anima siempre
   *  (también mientras se edita), a ritmo constante y sin congelarse. */
  hasPelletsLinks(): boolean {
    for (const n of this.map.nodes) {
      if (!n.parentId) continue;
      if (inheritedLink(n, this.map) === "pellets") return true;
    }
    return false;
  }

  /** ¿Hace falta seguir pidiendo frames? (crecimiento, viento, pulsos, hover, vida, bichos, ambiente) */
  needsFrames(nowMs: number, ui?: { hover?: boolean; selected?: boolean; dragging?: boolean; pointerActive?: boolean }): boolean {
    if (this.rt.reducedMotion) return false;
    if (this.smartArtMotionActive()) return true;
    /* Desglose rápido recién seleccionado en edición: anima una vez y para. */
    if (this.bdEditAnim && nowMs - this.bdEditAnim.startAt < this.bdEditAnim.durationMs) return true;
    /* Edición con perfil Auto: sólo interacción real (hover/arrastre/puntero).
     * La selección sola o una animación de fondo no deben mantener el bucle a
     * 30 fps mientras se trabaja; el morph de semilla y los efectos sí terminan. */
    if (this.editSavings()) {
      /* Tras mover la cámara (zoom/pan) la caché de pantalla se blitea escalada
       * en el primer frame y necesita ~120 ms para rehornearse nítida: mantener
       * el bucle despierto hasta que asiente (sin depender de un mousemove). */
      if (this.screenCache && nowMs - this.screenCamChangedAt <= 190) return true;
      const morphNow = this.rt.vivaPausedAt > 0 ? this.rt.vivaPausedAt : nowMs;
      if (this.rt.vivaPausedAt <= 0 && seedMorphAt(this.rt.seedMorph, morphNow)?.active) return true;
      if (this.effectsAnimating(nowMs)) return true;
      /* Pellets: el comecocos recorre su carril en vivo también al editar. */
      if (this.hasPelletsLinks()) return true;
      return !!(ui && (ui.hover || ui.dragging));
    }
    /* Metamorfosis de semilla: mientras dura (~2 s) se repinta cada frame;
     * congelada por interacción (vivaPausedAt) no fuerza frames. */
    const morphNow = this.rt.vivaPausedAt > 0 ? this.rt.vivaPausedAt : nowMs;
    if (this.rt.vivaPausedAt <= 0 && seedMorphAt(this.rt.seedMorph, morphNow)?.active) return true;
    if (this.effectsAnimating(nowMs)) return true;
    /* Crecimiento, ondas de «recién movido» y celebraciones: animaciones puntuales. */
    if (this.growthActive(nowMs)) return true;
    if (movesActiveAt(this.rt, nowMs)) return true;
    if (celebrationsActiveAt(this.rt, nowMs)) return true;
    if (this.map.nodes.some((n) => n.smartArt && (n.smartArt.finish ?? "vivo") === "vivo")) return true;
    if (this.map.nodes.some((n) => !!cleanEmphasis(n.emphasis))) return true;
    /* Movimiento de nodos (pop/pulse/float): animación continua; Stage la baja a
     * cadencia lenta en reposo y la detiene en idle (o en Ahorro, que lo apaga). */
    if (isMotionLive(this.rt)) return true;
    const uiActive = !!(ui && (ui.hover || ui.selected || ui.dragging || ui.pointerActive));
    /* Ahorro (o edición con perfil Auto, o ambiente desactivado): sin animaciones
     * continuas de fondo/bichos; sólo interacción. */
    if (this.perfProfile === "saver" || !this.ambientAllowed || this.editSavings()) return uiActive;
    /* Bichos y ambiente esporádico: animación continua mientras no estén apagados. */
    if (shouldAnimateCritters(this.perfProfile) && (crittersModeOf(this.map) !== "off" || ambientModeOf(this.map) !== "off")) return true;
    if (this.map.backdrop && this.map.backdrop !== "none") return true;
    if (this.life.vivacity !== "calma") {
      const summary = lifeSummaryOf(this.map);
      const weather = resolveLifeWeather(summary, this.life.weather);
      if (summary.total > 0 || weather !== "brisa") return true;
    }
    if (this.hasDynamicEdges()) return true;
    return uiActive;
  }

  /**
   * Pose de brote de un nodo recién nacido (deslizamiento desde el padre +
   * opacidad de entrada). Fuera del brote devuelve la pose de reposo exacta
   * (`active: false`, nodo en su sitio y alfa 1). La comparten el nodo, su
   * etiqueta, su halo y la cáscara de efecto para que todo el conjunto llegue
   * junto cuando la arista entrante termina.
   */
  private sproutPoseOf(node: EnramadaNode, nowMs: number): { px: number; py: number; alpha: number; active: boolean } {
    const tm = this.rt.timings.get(node.id);
    if (tm?.sprout && !this.rt.reducedMotion && node.parentId) {
      const dtS = nowMs - tm.bornAt;
      const slideMs = tm.sproutMs ? Math.max(480, Math.round(tm.sproutMs * 0.78)) : ENRAMADA_NEW_EDGE_MS;
      if (dtS >= 0 && dtS < slideMs) {
        const parent = nodeById(this.map, node.parentId);
        if (parent) {
          const p = Math.min(1, dtS / slideMs);
          const ease = 1 - Math.pow(1 - p, 3);
          const k = 0.52 + 0.48 * ease;
          return {
            px: parent.x + (node.x - parent.x) * k,
            py: parent.y + (node.y - parent.y) * k,
            alpha: Math.min(1, 0.35 + 0.65 * Math.min(1, dtS / 240)),
            active: true,
          };
        }
      }
    }
    return { px: node.x, py: node.y, alpha: 1, active: false };
  }

  /** Caja (con margen) que envuelve una arista padre→hijo para culling. */
  private edgeBox(a: EnramadaNode, b: EnramadaNode, pad: number): BoxLike {
    const minX = Math.min(a.x, b.x) - pad;
    const minY = Math.min(a.y, b.y) - pad;
    return { x: minX, y: minY, w: Math.abs(b.x - a.x) + pad * 2, h: Math.abs(b.y - a.y) + pad * 2 };
  }

  /** Troncos (capa BAJO) en coordenadas de mundo; `cull` salta los que quedan fuera. */
  private paintUnder(
    g: CanvasRenderingContext2D,
    nowMs: number,
    theme: EnramadaTheme,
    root: EnramadaNode | null,
    ordered: EnramadaNode[],
    hidden: Set<string>,
    alphaOf: (id: string) => number,
    cull: WorldViewport | null,
    morph?: SeedMorphFrame | null,
  ): void {
    const morphOn = !!morph && morph.e < 1;
    const vmap = this.visualMap();
    const baseMap = this.map;
    const byId = nodeIndexOfMap(baseMap);
    const nodeOf = (id: string | null | undefined): EnramadaNode | null => (id ? byId.get(id) ?? null : null);
    const growthFx = growthOf(vmap.growth ?? baseMap.growth);
    for (const node of ordered) {
      if (!node.parentId) continue;
      if (hidden.has(node.id)) continue;
      if (inheritedLink(node, vmap) !== "trunk") continue;
      /* Con trazado explícito el tronco se pinta en la pasada dinámica
       * (drawRoutedEdge) siguiendo la polilínea elegida; en edición ordenada
       * el esqueleto híbrido manda sobre el trazado decorativo. */
      const skelWins = !!this.rt.treeSkeleton && this.rt.treeSkeleton !== "radial";
      if (edgeRouteOf(node) && !skelWins) continue;
      const parent = nodeOf(node.parentId);
      if (!parent) continue;
      if (cull && !isBoxInViewport(this.edgeBox(parent, node, Math.max(90, 120 / cull.zoom)), cull)) continue;
      /* En edición/ahorro los nexos se hornean asentados; en visualización/Presentar
       * (aunque esté activo el modo eco) se respeta el progreso real de crecimiento. */
      const progress = this.editSavings() ? 1 : edgeProgressAt(this.rt, node, nowMs);
      if (progress <= 0.003) continue;
      const depth = Math.max(1, depthOfMap(baseMap, node.id));
      const gtTrunk = growthTaperSpecFor(growthFx, depth, "trunk");
      const seed = enramadaHash(vmap.seed, node.id);
      /* width manual del Inspector manda; si falta, grosor evolutivo por jerarquía + contenido (cacheado por mapa). */
      const width = node.width ?? Math.round(28 * edgeAutoScaleOf(baseMap, node, "trunk", parent === root));
      const lanePtsRaw = this.laneOf(baseMap, node, "trunk");
      const lanePts = lanePtsRaw ? densifyPolyline(lanePtsRaw, 36) : null;
      /* Tinte del nexo entrante con el color efectivo de la rama (cascada). */
      const tint = linkTintOf(baseMap, node);
      const tintScale = Math.max(1, width / 28);
      g.save();
      g.globalAlpha = alphaOf(node.id);
      if (morphOn && morph) {
        /* Metamorfosis de semilla: la cinta del tronco se mezcla punto a punto
         * entre la geometría de la semilla anterior y la nueva; la corteza usa
         * la semilla destino. El carril (si existe) manda en la geometría. */
        const from = { x: parent.x, y: parent.y };
        const to = { x: node.x, y: node.y };
        const pathOpts = { samples: 36, sway: depth === 1 ? 0.15 : 0.12, wave: 0.045 };
        const ribOpts = {
          width,
          rootScale: depth === 1 ? 2.05 : 1.75,
          rootSpan: 0.15,
          tipScale: depth === 1 ? 0.36 : 0.3,
          roughness: 2.8,
          bulges: node.knots ?? (depth === 1 ? 3 : 2),
          ...(gtTrunk ? { growthTaper: gtTrunk } : {}),
        };
        const seedA = Math.floor(enramadaHash(morph.from, node.id)) >>> 0;
        const seedB = Math.floor(seed) >>> 0;
        const ribA = trunkRibbon(lanePts ?? trunkPath(from, to, seedA, pathOpts), { ...ribOpts, seed: seedA });
        const ribB = trunkRibbon(lanePts ?? trunkPath(from, to, seedB, pathOpts), { ...ribOpts, seed: seedB });
        drawTrunkRibbon(g, mixTrunkRibbons(ribA, ribB, morph.e), { seed: seedB, progress, palette: theme.trunk });
        if (tint) drawLinkTint(g, lanePts ?? trunkPath(from, to, seedB, pathOpts), progress, tint, tintScale);
        g.restore();
        continue;
      }
      if (lanePts) {
        const rib = trunkRibbon(lanePts, {
          width,
          rootScale: depth === 1 ? 2.05 : 1.75,
          rootSpan: 0.15,
          tipScale: depth === 1 ? 0.36 : 0.3,
          roughness: 2.8,
          bulges: node.knots ?? (depth === 1 ? 3 : 2),
          seed,
          ...(gtTrunk ? { growthTaper: gtTrunk } : {}),
        });
        drawTrunkRibbon(g, rib, { seed, progress, palette: theme.trunk });
        if (tint) drawLinkTint(g, lanePts, progress, tint, tintScale);
      } else {
        drawOrganicTrunk(g, {
          from: { x: parent.x, y: parent.y },
          to: { x: node.x, y: node.y },
          seed,
          progress,
          palette: theme.trunk,
          width,
          path: { samples: 36, sway: depth === 1 ? 0.15 : 0.12, wave: 0.045 },
          ribbon: {
            rootScale: depth === 1 ? 2.05 : 1.75,
            rootSpan: 0.15,
            tipScale: depth === 1 ? 0.36 : 0.3,
            roughness: 2.8,
            bulges: node.knots ?? (depth === 1 ? 3 : 2),
            ...(gtTrunk ? { growthTaper: gtTrunk } : {}),
          },
        });
        if (tint) {
          const tintPts = trunkPath(
            { x: parent.x, y: parent.y },
            { x: node.x, y: node.y },
            seed,
            { samples: 36, sway: depth === 1 ? 0.15 : 0.12, wave: 0.045 },
          );
          drawLinkTint(g, tintPts, progress, tint, tintScale);
        }
      }
      g.restore();
    }
    /* Edición con ahorro: el resto de nexos (familias de rama, rutas,
     * cables, energía…) se hornean aquí con forma asentada en vez de repintarse
     * proceduralmente en cada frame de pan/hover. En visualización/Presentar el
     * modo eco no los asienta: la evolución sigue viéndose. */
    if (this.editSavings() && !morphOn) {
      const liteReduced = true;
      const liteT = 0;
      const wld = worldOfTheme(theme.name);
      for (const node of ordered) {
        if (!node.parentId || hidden.has(node.id)) continue;
        const parent = nodeOf(node.parentId);
        if (!parent) continue;
        if (cull && !isBoxInViewport(this.edgeBox(parent, node, Math.max(90, 120 / cull.zoom)), cull)) continue;
        const link = inheritedLink(node, vmap);
        /* El carril comecocos no se hornea en edición: se pinta por frame en la
         * pasada dinámica para que el comecocos avance sin saltos. */
        if (link === "pellets" && !this.rt.reducedMotion) continue;
        const skelWins = !!this.rt.treeSkeleton && this.rt.treeSkeleton !== "radial";
        const route = skelWins ? null : edgeRouteOf(node);
        /* En Ordenado horizontal/vertical el esqueleto cuadrado manda sobre el
         * trazado decorativo; en radial se respeta la curva explícita. */
        if (link === "trunk" && (skelWins || !route)) continue;
        const a = { x: parent.x, y: parent.y };
        const b = { x: node.x, y: node.y };
        const lane = this.laneOf(baseMap, node, link);
        const edgeScale = edgeWidthScale(node.width);
        const progress = 1;
        const depthL = Math.max(1, depthOfMap(baseMap, node.id));
        const gtL = growthTaperSpecFor(growthFx, depthL, link);
        g.save();
        g.globalAlpha = alphaOf(node.id);
        try {
          if (route) {
            const routeSeed = linkSeed(vmap, node.id, link);
            const base = routePath(a, b, route, routeSeed);
            let rScale = edgeScale;
            if (node.width == null) {
              if (link === "trunk" || branchFamilyOfLink(link)) rScale = edgeAutoScaleOf(baseMap, node, link, parent === root);
            }
            let insetA = 26;
            let insetB = 26;
            if (link === "snake" || link === "transformer") {
              const ri = linkRimInsets(parent, node, root, a, b);
              insetA = ri.a;
              insetB = ri.b;
            } else if (link === "pellets") {
              /* Carril comecocos: extremos hundidos bajo el borde de ambos nodos. */
              const pi = pelletsPlugInsets(base, parent, node, root, rScale);
              insetA = pi.a;
              insetB = pi.b;
            } else if (link === "cable") {
              const rdx = b.x - a.x, rdy = b.y - a.y;
              const rdl = Math.hypot(rdx, rdy) || 1;
              const rux = rdx / rdl, ruy = rdy / rdl;
              insetA = rimDistance(enramadaNodeBox(parent, parent === root), rux, ruy) + 7;
              insetB = rimDistance(enramadaNodeBox(node, node === root), rux, ruy) + 7;
            }
            drawRoutedEdge(g, base, route, link, routeSeed, progress, liteT, theme, liteReduced, rScale, 0, 0, insetA, insetB, 1, null, null, 0, 0, null, gtL);
          } else {
            const famLink = branchFamilyOfLink(link);
            if (famLink) {
              const wf = node.width != null ? edgeScale : edgeAutoScaleOf(baseMap, node, link, parent === root);
              drawBranchFamily(famLink, {
                ctx: g,
                a,
                b,
                seed: linkSeed(vmap, node.id, link),
                progress,
                timeMs: liteT,
                theme,
                reduced: liteReduced,
                widthScale: wf,
                windScale: 0,
                celebrate: 0,
                emphasize: false,
                path: lane ?? null,
                morph: null,
                ...(gtL ? { growthTaper: gtL } : {}),
              });
            } else if (link === "cable") {
              const cable = this.rt.cables.get(node.id);
              if (cable) {
                const dx = b.x - a.x, dy = b.y - a.y;
                const dl = Math.hypot(dx, dy) || 1;
                const ux = dx / dl, uy = dy / dl;
                const insetA = rimDistance(enramadaNodeBox(parent, parent === root), ux, uy) + 7;
                const insetB = rimDistance(enramadaNodeBox(node, node === root), ux, uy) + 7;
                drawCable(g, cable, a, b, progress, liteT, theme, liteReduced, insetA, insetB, edgeScale, lane, gtL);
              }
            } else if (link === "energy") {
              drawEnergy(g, a, b, enramadaHash(vmap.seed, `${node.id}:energy`), progress, liteT, theme, liteReduced, 9, edgeScale, lane ?? undefined, undefined, gtL);
            } else if (link === "vine") {
              drawVine(g, a, b, linkSeed(vmap, node.id, "vine"), progress, liteT, theme, liteReduced, edgeScale, 0, -1, lane ?? undefined, 1, null, gtL);
            } else if (link === "ribbon") {
              drawRibbon(g, a, b, linkSeed(vmap, node.id, "ribbon"), progress, liteT, theme, liteReduced, edgeScale, lane ?? undefined, gtL);
            } else if (link === "chain") {
              drawChain(g, a, b, linkSeed(vmap, node.id, "chain"), progress, liteT, theme, liteReduced, edgeScale, lane ?? undefined, null, gtL);
            } else if (link === "bolt") {
              drawBolt(g, a, b, linkSeed(vmap, node.id, "bolt"), progress, liteT, theme, liteReduced, edgeScale, lane ?? undefined, null, gtL);
            } else if (link === "tentacle") {
              drawTentacle(g, a, b, linkSeed(vmap, node.id, "tentacle"), progress, liteT, theme, liteReduced, edgeScale, 0, -1, lane ?? undefined, null, gtL);
            } else if (link === "coral") {
              drawCoral(g, a, b, linkSeed(vmap, node.id, "coral"), progress, liteT, theme, liteReduced, edgeScale, 0, -1, lane ?? undefined, null, gtL);
            } else if (link === "nerve") {
              drawNerve(g, a, b, linkSeed(vmap, node.id, "nerve"), progress, liteT, theme, liteReduced, edgeScale, 0, -1, lane ?? undefined, null, gtL);
            } else if (link === "spine") {
              drawSpine(g, a, b, linkSeed(vmap, node.id, "spine"), progress, liteT, theme, liteReduced, edgeScale, 0, -1, lane ?? undefined, null, gtL);
            } else if (link === "estela") {
              const ptsE = densifyPolyline(lane ?? routePath(a, b, "curve", linkSeed(vmap, node.id, "estela")), 36);
              drawLightTrail(g, ptsE, progress, liteT, theme as unknown as { accent?: string; accent2?: string }, { widthScale: edgeScale, reduced: liteReduced, ...(gtL ? { taper: gtL } : {}) });
            } else if (link === "articulado") {
              drawMechLink(g, a, b, linkSeed(vmap, node.id, "articulado"), progress, liteT, theme as unknown as { accent?: string; accent2?: string }, { reduced: liteReduced, widthScale: edgeScale, celebrate: 0, pathOverride: lane ?? null, ...(gtL ? { taper: gtL } : {}) });
            } else if (link === "snake") {
              const ri = linkRimInsets(parent, node, root, a, b);
              drawSnakeLink(g, a, b, linkSeed(vmap, node.id, "snake"), progress, liteT, theme, {
                reduced: liteReduced, widthScale: edgeScale, windScale: 0, celebrate: 0, insetA: ri.a, insetB: ri.b, pathOverride: lane ?? null, morph: null, ...(gtL ? { taper: gtL } : {}),
              });
            } else if (link === "transformer") {
              const ri = linkRimInsets(parent, node, root, a, b);
              drawTransformerLink(g, a, b, linkSeed(vmap, node.id, "transformer"), progress, liteT, theme, {
                reduced: liteReduced, widthScale: edgeScale, celebrate: 0, transform: 0, energize: 0, insetA: ri.a, insetB: ri.b, pathOverride: lane ?? null, morph: null, ...(gtL ? { taper: gtL } : {}),
              });
            } else if (link === "pellets") {
              /* Enchufado: el carril nace/muere dentro de ambos nodos (inset
               * medido sobre la polilínea real, no el borde + hueco). */
              const pSeed = linkSeed(vmap, node.id, "pellets");
              const pPath = lane ?? pelletsLinkPath(a, b, pSeed, 0, true, 32, 0);
              const pi = pelletsPlugInsets(pPath, parent, node, root, edgeScale);
              drawPelletsLink(g, a, b, pSeed, progress, liteT, theme, {
                reduced: liteReduced, widthScale: edgeScale, windScale: 0, celebrate: 0, insetA: pi.a, insetB: pi.b, pathOverride: pPath, morph: null, ...(gtL ? { taper: gtL } : {}),
              });
            }
          }
          const tint = linkTintOf(baseMap, node);
          if (tint) {
            let pts: Point[] | null = null;
            try {
              pts = edgePathPoints(vmap, this.rt, parent, node, link, liteT, liteReduced);
            } catch {
              pts = null;
            }
            if (pts && pts.length >= 2) {
              const tw = link === "trunk" || branchFamilyOfLink(link)
                ? (node.width != null ? edgeScale : edgeAutoScaleOf(baseMap, node, link, parent === root))
                : edgeScale;
              drawLinkTint(g, pts, progress, tint, tw);
            }
          }
          if (wld) {
            let pts: Point[] | null = null;
            try {
              pts = edgePathPoints(vmap, this.rt, parent, node, link, liteT, liteReduced);
            } catch {
              pts = null;
            }
            drawWorldBranchDress({
              ctx: g,
              world: wld,
              family: worldFamilyOfLink(link),
              a,
              b,
              path: pts && pts.length >= 2 ? pts : [a, b],
              progress,
              timeMs: liteT,
              theme,
              reduced: liteReduced,
              seed: linkSeed(vmap, node.id, link),
              widthScale: edgeScale,
            });
          }
        } catch {
          // un nexo problemático no debe romper la capa estática
        }
        g.restore();
      }
    }

    /* --- A10: zarcillos decorativos (brotan de ramas principales, bajo
     * nodos/rótulos y sin tocar ninguna caja obstáculo). Se pintan aquí, en la
     * capa de fondo, con la polilínea real del nexo y la semilla del mapa. --- */
    if (growthFx.tendrils !== "none" && !this.liteArt) {
      const obstacles: GrowthRect[] = [];
      for (const nd of ordered) {
        if (hidden.has(nd.id)) continue;
        const b = enramadaNodeBox(nd, nd === root);
        obstacles.push({ x: b.x, y: b.y, w: b.w, h: b.h });
      }
      for (const el of baseMap.mapElements ?? []) {
        if (el && Number.isFinite(el.x) && Number.isFinite(el.y) && Number.isFinite(el.w) && Number.isFinite(el.h) && el.w > 0 && el.h > 0) {
          obstacles.push({ x: el.x, y: el.y, w: el.w, h: el.h });
        }
      }
      try {
        const labelGeoms = computeLinkTextGeometries(vmap, this.rt, theme, {
          timeMs: 0,
          reduced: true,
          zoom: 1,
          hidden,
          dimmed: this.dimmed,
          settled: true,
          alphaOf,
        });
        for (const lg of labelGeoms) {
          if (lg.box && lg.box.w > 0 && lg.box.h > 0) {
            /* Holgura extra: el rótulo en vivo puede asentarse unos px respecto
               a la geometría de reposo; el zarcillo nunca debe rozarlo. */
            obstacles.push({ x: lg.box.x - 6, y: lg.box.y - 6, w: lg.box.w + 12, h: lg.box.h + 12 });
          }
        }
      } catch {
        /* sin geometría de rótulos: los nodos/paneles/mapElements siguen como obstáculo */
      }
      const tT = this.rt.reducedMotion ? 0 : nowMs;
      for (const node of ordered) {
        if (!node.parentId || hidden.has(node.id)) continue;
        if (this.dimmed && !this.dimmed.has(node.id)) continue;
        const parent = nodeOf(node.parentId);
        if (!parent) continue;
        if (cull && !isBoxInViewport(this.edgeBox(parent, node, Math.max(90, 120 / cull.zoom)), cull)) continue;
        const progress = this.editSavings() ? 1 : edgeProgressAt(this.rt, node, nowMs);
        if (progress < 0.999) continue;
        const level = Math.max(1, depthOfMap(baseMap, node.id));
        const link = inheritedLink(node, vmap);
        let pts: Point[] | null = null;
        try {
          pts = edgePathPoints(vmap, this.rt, parent, node, link, tT, this.rt.reducedMotion);
        } catch {
          pts = null;
        }
        if (!pts || pts.length < 2) continue;
        const tendrils = growthTendrilsForEdge({
          pts,
          seed: vmap.seed,
          edgeId: node.id,
          level,
          mode: growthFx.tendrils,
          obstacles,
        });
        if (tendrils.length === 0) continue;
        g.save();
        g.globalAlpha = alphaOf(node.id);
        for (const td of tendrils) drawGrowthTendril(g, td, theme);
        g.restore();
      }
    }
  }

  /**
   * Relaciones cruzadas (`map.relationships`): arcos entre las cajas de los dos
   * nodos con punta en `to`, estilo por relación (arc/dash/ribbon/energy/vine/
   * dotted) y etiqueta con el mismo motor normal/text-art que los rótulos de
   * nexo. Campos opcionales del contrato: `type` (tiñe el trazo), `width`
   * (grosor), `arrow` (final/ambas/ninguna), `bend`/`bendPos` (curva manual),
   * `labelT` (posición forzada) y `labelRepeat` (N copias a lo largo de la
   * curva). `selectedRelId` (sólo editor) añade un halo sutil a la relación
   * elegida. Se pinta DESPUÉS de los nexos y ANTES de los nodos, en los mismos
   * puntos que `paintLinkLabels`. Omite relaciones con algún extremo oculto
   * (plegado/`hidden`/culling) y las ajenas al filtro (`dimmed`, atenuadas si
   * sólo un extremo está en foco). Determinista por `seed`+`rel.id`; sin
   * `shadowBlur`; coste cero si el mapa no tiene relaciones.
   */
  private paintRelationships(
    g: CanvasRenderingContext2D,
    theme: EnramadaTheme,
    root: EnramadaNode | null,
    ordered: EnramadaNode[],
    hidden: Set<string>,
    alphaOf: (id: string) => number,
    cull: WorldViewport | null,
    zoom: number,
    selectedRelId: string | null = null,
  ): void {
    const map = this.map;
    const rels = map.relationships;
    if (!Array.isArray(rels) || rels.length === 0) return;
    const byId = new Map<string, EnramadaNode>();
    for (const n of ordered) byId.set(n.id, n);
    const pal = linkLabelPalette(theme);
    const z = Number.isFinite(zoom) && zoom > 0 ? zoom : 1;
    const labelAllowed = z >= ENRAMADA_LINK_TEXT_MIN_ZOOM;
    const artAllowed = z >= ENRAMADA_LINK_TEXT_ART_MIN_ZOOM;
    const dimmed = this.dimmed;
    const selectedId = typeof selectedRelId === "string" && selectedRelId ? selectedRelId : null;
    const relPlacedBoxes: LinkTextBox[] = [];
    const relGraphicOnAssets = (): void => {
      this.dirty = true;
      this.onAssets?.();
    };
    for (const rel of rels) {
      if (!rel || typeof rel.from !== "string" || typeof rel.to !== "string") continue;
      if (rel.from === rel.to) continue;
      const from = byId.get(rel.from);
      const to = byId.get(rel.to);
      if (!from || !to) continue;
      if (hidden.has(from.id) || hidden.has(to.id)) continue;
      if (dimmed && !dimmed.has(from.id) && !dimmed.has(to.id)) continue;
      const alpha = Math.max(alphaOf(from.id), alphaOf(to.id));
      if (!(alpha > 0.01)) continue;
      const fb = enramadaNodeBox(from, from === root);
      const tb = enramadaNodeBox(to, to === root);
      const style = relationshipStyleOf(rel.style);
      const samples = relationshipCurvePoints({
        from,
        to,
        fromBox: fb,
        toBox: tb,
        root,
        seed: map.seed,
        relId: rel.id,
        style,
        ...(typeof rel.bend === "number" ? { bend: rel.bend } : {}),
        ...(typeof rel.bendPos === "number" ? { bendPos: rel.bendPos } : {}),
      });
      if (samples.length < 2) continue;
      if (cull && !isBoxInViewport(expandBox(polylineBounds(samples), 24), cull)) continue;
      const tint = relationshipTintOf(rel);
      const arrow = rel.arrow === "both" ? "both" : rel.arrow === "none" ? "none" : "end";
      const highlight = selectedId !== null && rel.id === selectedId;
      g.save();
      try {
        g.globalAlpha = alpha;
        g.globalCompositeOperation = "source-over";
        drawRelationshipCurve(g, samples, style, pal, {
          width: relationshipWidthOf(rel),
          arrow,
          tint,
          highlight,
        });
      } finally {
        g.restore();
      }
      if (!labelAllowed) continue;
      const relFs = cleanEnramadaLinkTextSize(rel.linkTextSize);
      const graphic = cleanLinkTextGraphic(rel.linkTextGraphic);
      if (graphic) {
        const graphicLayout = resolveEnramadaLinkTextLayout(rel.linkTextLayout, true);
        const obstacles: LinkTextBox[] = [
          { x: fb.x - 4, y: fb.y - 4, w: fb.w + 8, h: fb.h + 8 },
          { x: tb.x - 4, y: tb.y - 4, w: tb.w + 8, h: tb.h + 8 },
          ...relPlacedBoxes,
        ];
        const slots = relationshipLabelPlan(rel, samples);
        for (const slot of slots) {
          const manualT = slot.t !== null ? slot.t : null;
          if (graphicLayout === "curve") {
            const fracMax = slots.length > 1 ? Math.min(0.5, 0.8 / slots.length) : 0.8;
            let anchor = chooseLinkTextCurveGraphic(samples, graphic, obstacles, {
              t: manualT,
              fontSize: relFs ?? 13,
              maxFrac: fracMax,
              ...(relFs !== undefined ? { noFit: true } : {}),
            });
            if (relFs === undefined && anchor && !anchor.fits && !anchor.manual) {
              const compact = chooseLinkTextCurveGraphic(samples, graphic, obstacles, {
                t: null,
                fontSize: 10.5,
                maxFrac: Math.max(0.4, fracMax * 0.9),
              });
              if (compact && compact.fits) anchor = compact;
            }
            if (!anchor || (!anchor.fits && !anchor.manual && relFs === undefined)) continue;
            if (cull && !isBoxInViewport(expandBox(anchor.run.box, 24), cull)) continue;
            relPlacedBoxes.push(anchor.run.box);
            drawLinkGraphicCurve(g, anchor.run, graphic, alpha, cull);
          } else {
            const plan = planLinkTextPlate(samples, graphic, obstacles, {
              manualT,
              ...(relFs !== undefined ? { fontSize: relFs, noFit: true } : {}),
            });
            if (!plan.fits && !plan.manual && relFs === undefined) continue;
            if (cull && !isBoxInViewport(expandBox(plan.box, 24), cull)) continue;
            relPlacedBoxes.push(plan.box);
            drawLinkGraphicPlate(g, plan, graphic, alpha, cull, relGraphicOnAssets);
          }
        }
        continue;
      }
      const text = cleanEnramadaLinkText(rel.label);
      if (!text) continue;
      const art = cleanEnramadaLinkTextArt(rel.textArt) ?? "none";
      const resolved = resolveLinkTextArt(art, map.theme, null);
      const labelStyle: ResolvedLinkTextArt = artAllowed ? resolved : "none";
      const obstacles: LinkTextBox[] = [
        { x: fb.x - 4, y: fb.y - 4, w: fb.w + 8, h: fb.h + 8 },
        { x: tb.x - 4, y: tb.y - 4, w: tb.w + 8, h: tb.h + 8 },
      ];
      /* Con tipo: la píldora normal (estilo "none") lleva borde del color del
         tipo (sobrio); el relleno/texto siguen saliendo de la paleta del tema. */
      const labelPal: LinkTextPalette = tint
        ? { ...pal, border: hexAlpha(relationshipStrokePalette(pal, tint).main, 0.85) }
        : pal;
      const labelSeed = linkTextHash(map.seed, `rel:${rel.id}`);
      const slots = relationshipLabelPlan(rel, samples);
      for (let si = 0; si < slots.length; si++) {
        const slot = slots[si];
        drawLinkLabelOnPolyline(g, {
          text,
          pts: samples,
          obstacles,
          style: labelStyle,
          pal: labelPal,
          seed: slot.seedKey ? linkTextHash(labelSeed, slot.seedKey) : labelSeed,
          alpha,
          cull,
          ...(slot.t !== null ? { manualT: slot.t } : {}),
          ...(relFs !== undefined ? { fontSize: relFs } : {}),
        });
      }
    }
  }

  /** Vista de la capa de análisis efectiva del fotograma (null = apagada). */
  private analysisViewOf(frame: EnramadaFrame): AnalysisRenderView | null {
    const av = frame.analysisView;
    if (!av || av.layerOn !== true) return null;
    return av;
  }

  /** Elementos de dibujo de los puentes visibles (memo por mapa + lente + puentes). */
  private analysisBridgeItems(
    map: EnramadaMap,
    root: EnramadaNode | null,
    hidden: Set<string>,
    lens: ReadonlySet<string> | null,
    bridges: readonly EnramadaAnalysisBridge[] | null,
  ): AnalysisBridgeItem[] {
    const memo = this.analysisItemMemo;
    if (memo && memo.map === map && memo.lens === lens && memo.bridges === bridges) return memo.items;
    const items = buildAnalysisBridgeItems({
      map,
      root,
      hidden,
      highlightNodes: lens,
      ...(bridges ? { bridges } : {}),
    });
    this.analysisItemMemo = { map, lens, bridges, items };
    return items;
  }

  /**
   * Puentes propuestos por el análisis IA (`map.analysis.bridges`): trazo
   * violeta punteado con etiqueta, entre las relaciones y los rótulos de nexo.
   * Con lente activa, los puentes con algún extremo en la lente van a plena
   * opacidad y el resto muy atenuados. Sólo se llama con la capa encendida:
   * sin `analysisView` el render no cambia en nada.
   */
  private paintAnalysisBridges(
    g: CanvasRenderingContext2D,
    theme: EnramadaTheme,
    root: EnramadaNode | null,
    hidden: Set<string>,
    alphaOf: (id: string) => number,
    cull: WorldViewport | null,
    zoom: number,
    lens: ReadonlySet<string> | null,
    bridges: readonly EnramadaAnalysisBridge[] | null = null,
  ): void {
    const map = this.map;
    const analysis = map.analysis;
    if (!analysis || !Array.isArray(analysis.bridges) || analysis.bridges.length === 0) return;
    const items = this.analysisBridgeItems(map, root, hidden, lens, bridges);
    if (items.length === 0) return;
    drawAnalysisBridges(g, items, {
      pal: analysisBridgePalette(isDarkAnalysisBackdrop(theme)),
      zoom,
      alphaOf,
      cull,
    });
  }

  /**
   * Lente de análisis en la ruta sin caché de pantalla (visualización, morph o
   * SmartArt vivo): vela el resto del mapa con el fondo del tema, repinta los
   * puentes (lente a plena opacidad, resto atenuado), los nodos de la lente a
   * plena opacidad y su aro de acento. Estático; no toca nada sin lente.
   */
  private paintAnalysisLensScene(
    g: CanvasRenderingContext2D,
    nowMs: number,
    theme: EnramadaTheme,
    pal: TrunkPalette,
    root: EnramadaNode | null,
    ordered: EnramadaNode[],
    hidden: Set<string>,
    cull: WorldViewport,
    zoom: number,
    lens: ReadonlySet<string>,
    bridges: readonly EnramadaAnalysisBridge[] | null,
    trazo: TrazoFrameState | null,
    revealFx: RevealFxFrameState | null,
    tableroFrame: TableroRevealFrame | null = null,
    lang?: string,
  ): void {
    g.save();
    try {
      g.globalCompositeOperation = "source-over";
      g.fillStyle = analysisVeilColor(theme.bgMid);
      g.fillRect(cull.x0, cull.y0, cull.x1 - cull.x0, cull.y1 - cull.y0);
    } finally {
      g.restore();
    }
    this.paintAnalysisBridges(g, theme, root, hidden, () => 1, cull, zoom, lens, bridges);
    const numbers = numberingOfMap(this.map);
    const fullAlpha = (): number => 1;
    this.paintNodes(g, nowMs, theme, pal, root, ordered, hidden, fullAlpha, numbers, cull, trazo, revealFx, "normal", lens, tableroFrame, lang);
    if (this.crispText) {
      this.paintNodeLabels(g, nowMs, theme, root, ordered, hidden, fullAlpha, numbers, cull, null, trazo, revealFx, "normal", lens);
    }
    drawAnalysisLensRings(g, {
      ordered,
      root,
      highlightNodes: lens,
      hidden,
      cull,
      pal: analysisBridgePalette(isDarkAnalysisBackdrop(theme)),
    });
  }

  /**
   * Rótulos semánticos de los nexos (`node.linkText`) con su text-art opcional.
   * Se pinta DESPUÉS de los nexos y ANTES de los nodos: las tarjetas nunca
   * quedan tapadas. Determinista por `seed` + `node.id` y estático (v1).
   * LOD: zoom < 0.55 degrada el arte a etiqueta normal; zoom < 0.3 no dibuja
   * rótulos. Respeta plegado/visibilidad (si el nexo no se dibuja, tampoco su
   * rótulo) y el filtro/atenuado (`dimmed`). Nunca dibuja rótulo en la raíz.
   */
  private paintLinkLabels(
    g: CanvasRenderingContext2D,
    nowMs: number,
    theme: EnramadaTheme,
    root: EnramadaNode | null,
    ordered: EnramadaNode[],
    hidden: Set<string>,
    alphaOf: (id: string) => number,
    cull: WorldViewport | null,
    zoom: number,
    settled = false,
    ribbonBand: "lite" | "live" = "live",
  ): void {
    /* Semilla visual (Semilla viva/morph): los rótulos deben seguir la MISMA
     * polilínea que los nexos del fotograma, no la semilla del documento. */
    const map = this.visualMap();
    const z = Number.isFinite(zoom) && zoom > 0 ? zoom : 1;
    if (z < ENRAMADA_LINK_TEXT_MIN_ZOOM) return;
    const reduced = this.rt.reducedMotion;
    const t = reduced ? 0 : nowMs;
    void root;
    void ordered;
    /* Sin rótulos que pintar: evita construir geometrías (texto/medidas) por
     * frame en mapas grandes que no usan rótulos de nexo. */
    let hasLabels = false;
    for (const n of map.nodes) {
      if (n && (cleanEnramadaLinkText(n.linkText) || cleanLinkTextGraphic(n.linkTextGraphic))) {
        hasLabels = true;
        break;
      }
    }
    if (!hasLabels) return;
    /* Misma geometría pura que usa la UI del editor (hit-test, mini barra y
     * arrastre): aquí se pinta con el contexto real. */
    const geoms = computeLinkTextGeometries(map, this.rt, theme, {
      timeMs: t,
      reduced,
      zoom: z,
      cull,
      hidden,
      dimmed: this.dimmed,
      settled,
      ribbonBand,
      alphaOf,
      measureCtx: g,
    });
    let linkGraphicOnAssets: (() => void) | null = null;
    for (const geom of geoms) {
      if (geom.organic) {
        drawOrganicLinkLabel(g, geom.organic, geom.style, geom.pal, geom.seed, geom.alpha, cull);
        continue;
      }
      if (geom.graphic) {
        if (geom.graphicLayout === "plate" && geom.plate) {
          if (!linkGraphicOnAssets) {
            linkGraphicOnAssets = (): void => {
              this.dirty = true;
              this.onAssets?.();
            };
          }
          drawLinkGraphicPlate(g, geom.plate, geom.graphic, geom.alpha, cull, linkGraphicOnAssets);
        } else {
          drawLinkGraphicCurve(g, geom.run, geom.graphic, geom.alpha, cull);
        }
        continue;
      }
      drawLinkLabelOnPolyline(g, {
        text: geom.text,
        pts: geom.pts,
        obstacles: [],
        style: geom.style,
        pal: geom.pal,
        seed: geom.seed,
        alpha: geom.alpha,
        cull,
        manualT: geom.manualT,
        planned: geom.planned,
      });
    }
  }

  /** Punto de la escritura a mano `frac` (0..1 de título+nota) en mundo. */
  private trazoTextTip(
    ctx: CanvasRenderingContext2D,
    node: EnramadaNode,
    isRoot: boolean,
    theme: EnramadaTheme,
    numbers: Map<string, string> | null,
    frac: number,
  ): Point | null {
    try {
      const plan = planNodeTitle(ctx, node, isRoot, theme, null, numbers?.get(node.id), true, showOnlyKeywordsOf(this.map));
      if (!plan) return null;
      const familyBody = TRAZO_FONT_STACK;
      type Lay = { lines: string[]; x: number; top: number; lineH: number; align: "left" | "center"; weight: number; family: string; fontSize: number };
      const lays: Lay[] = [];
      if (plan.kind === "plate") {
        lays.push({ lines: plan.lines, x: plan.drawX, top: plan.y, lineH: plan.lineH, align: plan.align, weight: plan.weight, family: plan.family, fontSize: plan.fontSize });
        if (plan.note) {
          const titleBottom = plan.y + plan.h;
          const noteTop = Math.min(titleBottom + 1, plan.note.top);
          const remH = Math.max(12, plan.note.remH + (plan.note.top - noteTop));
          const noteFit = fitNote(ctx, familyBody, plan.note.text, plan.note.maxW, remH, plan.note.baseSize);
          lays.push({ lines: noteFit.lines, x: plan.note.left, top: noteTop, lineH: noteFit.lineH, align: plan.align, weight: 400, family: familyBody, fontSize: noteFit.size });
        }
      } else {
        lays.push({ lines: plan.lines, x: plan.drawX, top: plan.y, lineH: plan.lineH, align: "center", weight: 700, family: plan.family, fontSize: plan.fontSize });
        if (plan.note) {
          const noteFamily = plan.note.familyBody || familyBody;
          const noteFit = fitNote(ctx, noteFamily, plan.note.text, plan.note.maxW, plan.note.remH, plan.note.baseSize);
          lays.push({ lines: noteFit.lines, x: plan.note.left, top: plan.note.top, lineH: noteFit.lineH, align: plan.note.align ?? plan.align, weight: 400, family: noteFamily, fontSize: noteFit.size });
        }
      }
      let total = 0;
      for (const l of lays) for (const ln of l.lines) total += ln.length;
      if (total <= 0) return { x: node.x, y: node.y };
      let c = Math.max(0, Math.min(1, frac)) * total;
      ctx.save();
      for (const lay of lays) {
        ctx.font = `${lay.weight} ${lay.fontSize}px ${lay.family}`;
        for (let i = 0; i < lay.lines.length; i++) {
          const full = lay.lines[i] ?? "";
          const y = lay.top + lay.lineH / 2 + i * lay.lineH;
          const fullW = ctx.measureText(full).width;
          const startX = lay.align === "center" ? lay.x - fullW / 2 : lay.x;
          if (c <= full.length) {
            const k = Math.max(0, Math.floor(c));
            const w0 = ctx.measureText(full.slice(0, k)).width;
            const w1 = ctx.measureText(full.slice(0, k + 1)).width;
            const w = w0 + Math.max(0, w1 - w0) * (c - k);
            ctx.restore();
            return { x: node.x + startX + w, y: node.y + y };
          }
          c -= full.length;
        }
      }
      ctx.restore();
      const last = lays[lays.length - 1];
      const lastLine = last.lines[last.lines.length - 1] ?? "";
      ctx.save();
      ctx.font = `${last.weight} ${last.fontSize}px ${last.family}`;
      const w = ctx.measureText(lastLine).width;
      ctx.restore();
      const yLast = last.top + last.lineH / 2 + Math.max(0, last.lines.length - 1) * last.lineH;
      const startX = last.align === "center" ? last.x - w / 2 : last.x;
      return { x: node.x + startX + w, y: node.y + yLast };
    } catch {
      return null;
    }
  }

  /** Estado de la mano para el trazo activo de un nodo: punta (mundo), tangente
   *  y opacidad. La mano SOLO existe durante la escritura del texto (entra y se
   *  retira con suavidad); el nexo, la placa y el icono aparecen solos. */
  private trazoTipFor(
    ctx: CanvasRenderingContext2D,
    node: EnramadaNode,
    isRoot: boolean,
    theme: EnramadaTheme,
    numbers: Map<string, string> | null,
    tp: TrazoNodePhase,
  ): { p: Point; tan: Point; alpha: number } | null {
    const smooth = (u: number): number => {
      const t = Math.max(0, Math.min(1, u));
      return t * t * (3 - 2 * t);
    };
    const custom = !!(node.smartArt || node.tablero || node.picture);
    const hasText = !custom && String(node.title ?? "").length + Math.min(190, String(node.note ?? "").length) > 0;
    if (!hasText) return null;
    const t = Number.isFinite(tp.text) ? Math.max(0, Math.min(1, tp.text)) : 0;
    /* Sólo mientras se escribe (0 < text < 1): ni antes ni después hay mano. */
    if (!(t > 0) || t >= 1) return null;
    const p = this.trazoTextTip(ctx, node, isRoot, theme, numbers, t);
    if (!p) return null;
    const fin = TRAZO_HAND_FADE_IN > 0 ? smooth(t / TRAZO_HAND_FADE_IN) : 1;
    const resto = t - (1 - TRAZO_HAND_FADE_OUT);
    const fout = TRAZO_HAND_FADE_OUT > 0 && resto > 0 ? 1 - smooth(resto / TRAZO_HAND_FADE_OUT) : 1;
    const alpha = Math.max(0, Math.min(1, fin * fout));
    if (!(alpha > 0.01)) return null;
    return { p, tan: { x: 1, y: 0.08 }, alpha };
  }

  /** «Trazo a mano»: pinta la mano con rotulador escribiendo el texto (sólo
   *  existe en la fase text). Tamaño constante en pantalla (se divide por el
   *  zoom de cámara) y más vertical para no tapar lo que se escribe. */
  private paintTrazoHand(
    ctx: CanvasRenderingContext2D,
    theme: EnramadaTheme,
    root: EnramadaNode | null,
    ordered: EnramadaNode[],
    hidden: Set<string>,
    cullZoom: number,
    cam: EnramadaCamera | null,
    trazoNodes: Record<string, TrazoNodePhase>,
    numbers: Map<string, string> | null,
  ): void {
    let node: EnramadaNode | null = null;
    let tp: TrazoNodePhase | null = null;
    for (const n of ordered) {
      if (hidden.has(n.id)) continue;
      const p = trazoNodes[n.id];
      if (!p) continue;
      if (p.edge < 1 || p.body < 1 || p.plate < 1 || p.text < 1 || p.icon < 1) {
        node = n;
        tp = p;
        break;
      }
    }
    if (!node || !tp) return;
    const tip = this.trazoTipFor(ctx, node, node === root, theme, numbers, tp);
    if (!tip || !(tip.alpha > 0.01)) return;
    ensureTrazoHand(() => {
      this.dirty = true;
      this.onAssets?.();
    });
    const ink = theme.textMain;
    const sprite = trazoHandSprite(ink);
    if (!sprite) return;
    const sw = (sprite as HTMLImageElement).naturalWidth || sprite.width || 1;
    const sh = (sprite as HTMLImageElement).naturalHeight || sprite.height || 1;
    const zoom = cam && Number.isFinite(cam.zoom) && cam.zoom > 0 ? cam.zoom : cullZoom > 0 ? cullZoom : 1;
    const k = TRAZO_HAND_PX / Math.max(1, sh) / zoom;
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, tip.alpha));
    ctx.translate(tip.p.x, tip.p.y);
    const tilt = TRAZO_HAND_ROT + clamp(tip.tan.y * 0.2, -0.18, 0.18) * (tip.tan.x >= 0 ? 1 : 0.45);
    if (tilt) ctx.rotate(tilt);
    ctx.drawImage(sprite, -TRAZO_HAND_TIP.ax * sw * k, -TRAZO_HAND_TIP.ay * sh * k, sw * k, sh * k);
    ctx.restore();
  }

  /**
   * Objetos flotantes del mapa (TextArt): se pintan en espacio de mundo, por
   * encima de los nodos y en orden del array (de abajo a arriba). La imagen SVG
   * se dibuja con ajuste «contain» dentro de su caja, igual que en el Hub.
   * Si aún está cargando se muestra un marcador textual y `ensureImage` pide
   * repintar al terminar.
   */
  private paintMapElements(
    g: CanvasRenderingContext2D,
    map: EnramadaMap,
    cull: WorldViewport | null,
  ): void {
    const list = map.mapElements;
    if (!list || list.length === 0) return;
    for (const el of list) {
      const box = { x: el.x, y: el.y, w: el.w, h: el.h };
      if (cull && !isBoxInViewport(expandBox(box, 8), cull)) continue;
      const src = mapTextArtSrc(el.textArt);
      ensureImage(src, () => {
        this.dirty = true;
        this.onAssets?.();
      });
      const img = imageOf(src);
      g.save();
      g.globalAlpha = 1;
      g.globalCompositeOperation = "source-over";
      if (img) {
        const iw = img.naturalWidth || img.width || 0;
        const ih = img.naturalHeight || img.height || 0;
        const aw = iw > 0 && ih > 0 ? iw : el.w;
        const ah = iw > 0 && ih > 0 ? ih : el.h;
        const scale = Math.min(el.w / Math.max(1, aw), el.h / Math.max(1, ah));
        const dw = aw * scale;
        const dh = ah * scale;
        const dx = el.x + (el.w - dw) / 2;
        const dy = el.y + (el.h - dh) / 2;
        g.drawImage(img, dx, dy, dw, dh);
      } else {
        /* Respaldo mientras decodifica (o en entornos sin Image): caja sobria
         * con el texto del rótulo centrado. */
        const r = Math.min(28, Math.min(el.w, el.h) * 0.12);
        roundRectPath(g, el.x, el.y, el.w, el.h, r);
        g.fillStyle = "rgba(20, 18, 32, 0.18)";
        g.fill();
        const lines = String(el.textArt.text || "").split(/\n+/).slice(0, 4);
        if (lines.length > 0) {
          const fs = Math.max(12, Math.min(el.h * 0.24, (el.w * 0.86) / Math.max(4, ...lines.map((l) => l.length))));
          g.font = `800 ${fs}px "Segoe UI", system-ui, sans-serif`;
          g.textAlign = "center";
          g.textBaseline = "middle";
          g.fillStyle = "#ffffff";
          g.strokeStyle = "rgba(0, 0, 0, 0.55)";
          g.lineWidth = Math.max(2, fs * 0.12);
          const lineH = fs * 1.16;
          const top = el.y + el.h / 2 - ((lines.length - 1) * lineH) / 2;
          for (let i = 0; i < lines.length; i++) {
            g.strokeText(lines[i], el.x + el.w / 2, top + i * lineH, el.w * 0.9);
            g.fillText(lines[i], el.x + el.w / 2, top + i * lineH, el.w * 0.9);
          }
        }
      }
      g.restore();
    }
  }

  private paintNodes(
    g: CanvasRenderingContext2D,
    nowMs: number,
    theme: EnramadaTheme,
    pal: TrunkPalette,
    root: EnramadaNode | null,
    ordered: EnramadaNode[],
    hidden: Set<string>,
    alphaOf: (id: string) => number,
    numbers: Map<string, string> | null,
    cull: WorldViewport | null,
    trazo: TrazoFrameState | null = null,
    revealFx: RevealFxFrameState | null = null,
    revealPass: "normal" | "defer" | "activeOnly" = "normal",
    /** Si se pasa, sólo se pintan los nodos de este conjunto (lente de análisis). */
    onlyIds: ReadonlySet<string> | null = null,
    /** Revelado paso a paso del Tablero analítico (sólo se aplica al nodo que coincide). */
    tableroFrame: TableroRevealFrame | null = null,
    /** Idioma de las etiquetas propias del Tablero (default "es"). */
    lang?: string,
  ): void {
    



    const motion: EnramadaMotion = (!this.lowPower() || this.disableLayers) && isMotionLive(this.rt) ? this.rt.motion : "none";
    const floatOn = motion === "float";
    const visible: EnramadaNode[] = [];
    for (const node of ordered) {
      if (onlyIds && !onlyIds.has(node.id)) continue;
      if (hidden.has(node.id)) continue;
      if (cull) {
        const box = expandBox(enramadaNodeBox(node, node === root), Math.max(70, 96 / cull.zoom));
        if (!isBoxInViewport(box, cull)) continue;
      }
      visible.push(node);
      /* imagen embebida: carga diferida y repintado al terminar */
      if (node.image) {
        ensureImage(node.image, () => {
          this.dirty = true;
          this.onAssets?.();
        });
      }
      if (node.picture?.src) {
        ensureImage(node.picture.src, () => {
          this.dirty = true;
          this.onAssets?.();
        });
      }
      /* icono ilustrado de la biblioteca: carga diferida y repintado al terminar */
      if (node.iconArt && isIconArtId(node.iconArt)) {
        ensureIconArt(node.iconArt, iconArtSurfaceToneOf(theme), () => {
          this.dirty = true;
          this.onAssets?.();
        });
      }
    }
    /* A10: hojas terminales (sólo nodos sin hijos, nunca la raíz). Se anclan
     * en el borde libre opuesto al padre y se dibujan fuera de la caja para
     * no tapar texto/icono. Deterministas por semilla + id. */
    const leafPlacements = new Map<string, GrowthLeafPlacement>();
    if (growthOf(this.map.growth).leaves && !this.liteArt) {
      const leafNodes: GrowthLeafNode[] = ordered.map((n) => {
        const b = enramadaNodeBox(n, n === root);
        return { id: n.id, parentId: n.parentId, x: n.x, y: n.y, box: { x: b.x, y: b.y, w: b.w, h: b.h } };
      });
      for (const leaf of growthLeavesForNodes(this.map.seed, leafNodes, { rootId: root?.id ?? null })) {
        leafPlacements.set(leaf.nodeId, leaf);
      }
    }
    /* Flotación: sombra suave en el suelo, desplazada al contrario que el vuelo. */
    if (floatOn) {
      for (const node of visible) {
        const pose = motionPoseAt(motion, this.rt.seed, node.id, nowMs);
        if (!Number.isFinite(pose.dy)) continue;
        const box = enramadaNodeBox(node, node === root);
        const lift = -pose.dy / ENRAMADA_MOTION_FLOAT_AMP;
        g.save();
        g.globalAlpha = alphaOf(node.id) * Math.max(0, Math.min(1, 0.22 + 0.08 * lift));
        g.fillStyle = "rgba(0,0,0,1)";
        g.beginPath();
        g.ellipse(
          node.x + 2 + lift * 1.5,
          node.y + box.h * 0.46 + 5 + lift * 2.2,
          Math.max(8, box.w * 0.36),
          Math.max(5, box.h * 0.09),
          0,
          0,
          TAU,
        );
        g.fill();
        g.restore();
      }
    }
    const trazoNodes = trazo && trazo.nodes ? trazo.nodes : null;
    for (const node of visible) {
      const tp = trazoNodes ? trazoNodes[node.id] : null;
      const rvActive = !!revealFx && !!revealFx.nodeId && revealFx.nodeId === node.id;
      /* Revelado con arte (Linterna/Hormiguero/Pintura): el ítem activo se
       * aparta de la escena y se pinta DESPUÉS del arte de revelado (el efecto va
       * antes que el ítem; el velo/llamas/pinceladas quedan detrás). */
      if (revealPass === "activeOnly" ? !rvActive : revealPass === "defer" && rvActive) continue;
      const rvSettle = rvActive
        ? Math.max(0, Math.min(1, Number.isFinite(revealFx!.settle) ? revealFx!.settle : 0))
        : -1;
      /* Revelado Linterna/Hormiguero/Pintura: el nodo activo sólo existe cuando el frente llega. */
      if (rvSettle >= 0 && !(rvSettle > 0)) continue;
      /* Trazo a mano: la placa aparece sola con un pop suave (fase body); la
       * mano sólo escribe el texto, no hay contorno a mano. */
      if (tp && !(tp.body > 0)) continue;
      /* Sólo el ahorro de edición pinta el nodo asentado; el modo eco en
       * visualización/Presentar conserva escala y brote (evolución visible). */
      const lite = this.editSavings();
      let scale: number;
      let plateAlpha = 1;
      if (rvSettle >= 0) {
        const pop = 1 - Math.pow(1 - rvSettle, 3);
        scale = 0.9 + 0.1 * pop + 0.03 * Math.sin(Math.PI * rvSettle) * (1 - rvSettle);
        plateAlpha = rvSettle >= 0.55 ? 1 : 1 - Math.pow(1 - Math.max(0, rvSettle) / 0.55, 2);
        if (plateAlpha <= 0.001) continue;
      } else if (tp) {
        const bp = Math.max(0, Math.min(1, Number.isFinite(tp.body) ? tp.body : 0));
        const pop = 1 - Math.pow(1 - bp, 3);
        scale = 0.92 + 0.08 * pop + 0.025 * Math.sin(Math.PI * bp) * (1 - bp);
        plateAlpha = bp >= 0.6 ? 1 : 1 - Math.pow(1 - Math.max(0, bp) / 0.6, 2);
        if (plateAlpha <= 0.001) continue;
      } else {
        scale = lite ? 1 : nodeScaleAt(this.rt, node, nowMs);
      }
      if (scale <= 0.02) continue;
      let dy = floatOn ? motionFloatAt(motionPhaseOf(this.rt.seed, node.id), nowMs) : 0;
      const em = cleanEmphasis(node.emphasis);
      const emPhase = motionPhaseOf(this.rt.seed, node.id) * TAU;
      if (em && !this.rt.reducedMotion && !lite && !tp && rvSettle < 0) {
        if (em === "pulse") scale *= 1 + 0.065 * Math.sin(nowMs * 0.0042 + emPhase);
        else if (em === "float") dy += Math.sin(nowMs * 0.0022 + emPhase) * 5;
        else if (em === "bounce") dy -= Math.abs(Math.sin(nowMs * 0.0048 + emPhase)) * 10;
      }
      const rollupForLabel = rollupOfMap(this.map, node.id);
      /* Brote en caliente: el nodo nace pegado al padre y se desliza hasta su
       * sitio a lo largo del eje padre→hijo mientras la rama crece. */
      const pose = tp || lite || rvSettle >= 0 ? { px: node.x, py: node.y, alpha: 1, active: false } : this.sproutPoseOf(node, nowMs);
      const px = pose.px;
      const py = pose.py;
      const sproutAlpha = pose.alpha;
      g.save();
      g.globalAlpha = alphaOf(node.id) * sproutAlpha * plateAlpha;
      g.translate(px, py + (Number.isFinite(dy) ? dy : 0));
      g.scale(scale, scale);
      if (em) {
        const ebox = enramadaNodeBox(node, node === root);
        drawNodeEmphasisBack(g, node, { w: ebox.w, h: ebox.h }, em, theme, nowMs, this.rt.reducedMotion, emPhase);
      }
      {
        const leaf = leafPlacements.get(node.id);
        if (leaf) {
          g.save();
          drawGrowthLeafPlacement(g, { ...leaf, x: leaf.x - node.x, y: leaf.y - node.y }, theme);
          g.restore();
        }
      }
      drawNodeArt(
        g,
        node,
        node === root,
        theme,
        pal,
        nowMs,
        this.rt.reducedMotion,
        numbers?.get(node.id),
        this.smartArtLive?.sceneFor(node.id) ?? null,
        showOnlyKeywordsOf(this.map),
        tableroFrame,
        lang,
      );
      if (!this.crispText) {
        const labelPlan = drawNodeLabel(
          g,
          node,
          node === root,
          theme,
          rollupForLabel,
          numbers?.get(node.id),
          null,
          null,
          showOnlyKeywordsOf(this.map),
        );
        drawNodeDecor(g, node, node === root, theme, rollupForLabel, labelPlan);
      }
      const wldN = worldOfTheme(theme.name);
      if (wldN && !node.picture) {
        const nb = enramadaNodeBox(node, node === root);
        drawWorldNodeDecor({
          ctx: g,
          world: wldN,
          x: 0,
          y: 0,
          w: nb.w,
          h: nb.h,
          isRoot: node === root,
          timeMs: nowMs,
          reduced: this.rt.reducedMotion,
          theme,
          seed: enramadaHash(this.rt.visualSeed, node.id),
        });
      }
      /* La marca de acto NO se pinta en el lienzo de trabajo: los actos viven
       * sólo en Presentar (tarjeta/chip de acto). */
      g.restore();
    }
  }

  /** Texto y marcas de nodo dibujados en vector en cada frame (crispText): misma
   *  pose (escala, flotación, brote, énfasis) que `paintNodes`, pero a resolución
   *  real de pantalla para que las letras nunca se pixelen al hacer zoom. */
  private paintNodeLabels(
    g: CanvasRenderingContext2D,
    nowMs: number,
    theme: EnramadaTheme,
    root: EnramadaNode | null,
    ordered: EnramadaNode[],
    hidden: Set<string>,
    alphaOf: (id: string) => number,
    numbers: Map<string, string> | null,
    cull: WorldViewport | null,
    typeProgress: EnramadaTypewriterProgress | null,
    trazo: TrazoFrameState | null = null,
    revealFx: RevealFxFrameState | null = null,
    revealPass: "normal" | "defer" | "activeOnly" = "normal",
    /** Si se pasa, sólo se pintan las etiquetas de estos nodos (lente de análisis). */
    onlyIds: ReadonlySet<string> | null = null,
  ): void {
    const motion: EnramadaMotion = (!this.lowPower() || this.disableLayers) && isMotionLive(this.rt) ? this.rt.motion : "none";
    const floatOn = motion === "float";
    const lite = this.editSavings();
    const trazoNodes = trazo && trazo.nodes ? trazo.nodes : null;
    const trazoFontOn = !!(trazo && trazo.font);
    for (const node of ordered) {
      if (onlyIds && !onlyIds.has(node.id)) continue;
      if (hidden.has(node.id)) continue;
      if (node.smartArt || node.tablero || node.picture) continue;
      const tp = trazoNodes ? trazoNodes[node.id] : null;
      const rvActive = !!revealFx && !!revealFx.nodeId && revealFx.nodeId === node.id;
      /* Mismo reparto que `paintNodes`: el activo se pinta tras el arte de revelado. */
      if (revealPass === "activeOnly" ? !rvActive : revealPass === "defer" && rvActive) continue;
      const rvSettle = rvActive
        ? Math.max(0, Math.min(1, Number.isFinite(revealFx!.settle) ? revealFx!.settle : 0))
        : -1;
      if (rvSettle >= 0 && !(rvSettle > 0)) continue;
      let trazoLabel: TrazoLabelOpts | null = null;
      if (tp) {
        /* Trazo a mano: la placa ya está puesta (body=1) y el texto sólo se
         * pinta mientras/después de escribirse; los terminados llevan la letra completa. */
        if (tp.body < 1) continue;
        if (tp.text > 0) trazoLabel = { text: Math.max(0, Math.min(1, tp.text)) };
      } else if (trazoFontOn) {
        trazoLabel = { text: 1 };
      }
      if (cull) {
        const box = expandBox(enramadaNodeBox(node, node === root), Math.max(70, 96 / cull.zoom));
        if (!isBoxInViewport(box, cull)) continue;
      }
      let scale = tp ? 1 : rvSettle >= 0 ? 0.9 + 0.1 * (1 - Math.pow(1 - rvSettle, 3)) + 0.03 * Math.sin(Math.PI * rvSettle) * (1 - rvSettle) : lite ? 1 : nodeScaleAt(this.rt, node, nowMs);
      if (scale <= 0.02) continue;
      let dy = floatOn ? motionFloatAt(motionPhaseOf(this.rt.seed, node.id), nowMs) : 0;
      const em = cleanEmphasis(node.emphasis);
      const emPhase = motionPhaseOf(this.rt.seed, node.id) * TAU;
      if (em && !this.rt.reducedMotion && !lite && !tp && rvSettle < 0) {
        if (em === "pulse") scale *= 1 + 0.065 * Math.sin(nowMs * 0.0042 + emPhase);
        else if (em === "float") dy += Math.sin(nowMs * 0.0022 + emPhase) * 5;
        else if (em === "bounce") dy -= Math.abs(Math.sin(nowMs * 0.0048 + emPhase)) * 10;
      }
      const pose = tp || lite || rvSettle >= 0 ? { px: node.x, py: node.y, alpha: 1, active: false } : this.sproutPoseOf(node, nowMs);
      const px = pose.px;
      const py = pose.py;
      const sproutAlpha = pose.alpha;
      const rollup = rollupOfMap(this.map, node.id);
      g.save();
      g.globalAlpha = alphaOf(node.id) * sproutAlpha * (rvSettle >= 0 ? Math.min(1, rvSettle * 1.6) : 1);
      g.translate(px, py + (Number.isFinite(dy) ? dy : 0));
      g.scale(scale, scale);
      let labelPlan: NodeTitlePlan | null = null;
      if (!tp || trazoLabel) {
        labelPlan = drawNodeLabel(
          g,
          node,
          node === root,
          theme,
          rollup,
          numbers?.get(node.id),
          trazoLabel ? null : typeProgress && typeProgress.nodeId === node.id ? typeProgress : null,
          trazoLabel,
          showOnlyKeywordsOf(this.map),
        );
      } else {
        labelPlan = planNodeTitle(g, node, node === root, theme, rollup, numbers?.get(node.id), false, showOnlyKeywordsOf(this.map));
      }
      const iconSt = tp ? (Number.isFinite(tp.icon) ? Math.max(0, Math.min(1, tp.icon)) : 0) : 1;
      if (tp && iconSt < 1) {
        /* Iconos, imágenes y pegatinas: aparecen solos con un pop suave al
         * terminar la escritura (sin mano). */
        if (iconSt > 0) {
          g.save();
          g.globalAlpha *= Math.min(1, iconSt * 1.6);
          const k = 0.72 + 0.28 * (1 - Math.pow(1 - iconSt, 3)) + 0.03 * Math.sin(Math.PI * iconSt);
          g.scale(k, k);
          drawNodeDecor(g, node, node === root, theme, rollup, labelPlan);
          g.restore();
        }
      } else {
        drawNodeDecor(g, node, node === root, theme, rollup, labelPlan);
      }
      g.restore();
    }
  }

  /** Densidad de píxel de capa para un zoom de cámara dado: ≈1 píxel de pantalla
   *  por píxel de mundo (evita capas enormes y blits reescalados carísimos). */
  private layerScaleFor(zoom: number, dpr: number): number {
    const z = Number.isFinite(zoom) && zoom > 0 ? zoom : 1;
    const d = Number.isFinite(dpr) && dpr > 0 ? dpr : 1;
    const viewPx = clamp(z * d, 0.12, 4);
    const saver = this.perfProfile === "saver";
    const ss = this.lowPower() ? viewPx : clamp(viewPx * (saver ? 1 : 1.25), 0.12, saver ? 3.5 : 5);
    return Math.max(0.12, ss);
  }

  private renderStatic(nowMs: number, theme: EnramadaTheme, pal: TrunkPalette, worldW: number, worldH: number, dpr: number, zoom: number, morph?: SeedMorphFrame | null, tableroFrame: TableroRevealFrame | null = null, lang?: string): void {
    const finish = (): void => {
      this.dirty = false;
      this.growthWasActive = this.growthActive(nowMs);
    };
    if (this.disableLayers) {
      
      this.direct = true;
      finish();
      return;
    }
    /* La capa cubre la caja de los nodos (estén donde estén en el mundo) y,
     * como mínimo, el marco 0..worldW × 0..worldH del Studio. */
    const bounds = enramadaBounds(this.map, false, 60);
    const x = Math.min(0, bounds.x) - STATIC_PAD;
    const y = Math.min(0, bounds.y) - STATIC_PAD;
    const x2 = Math.max(worldW, bounds.x + bounds.w) + STATIC_PAD;
    const y2 = Math.max(worldH, bounds.y + bounds.h) + STATIC_PAD;
    const w = Math.max(2, Math.ceil(x2 - x));
    const h = Math.max(2, Math.ceil(y2 - y));
    const low = this.lowPower();
    /* Resolución atada al zoom de cámara (crisp en pantalla, capas pequeñas). */
    let ss = this.layerScaleFor(zoom, dpr);
    const root = rootOf(this.map);
    const ordered = orderedOfMap(this.map);
    const hidden = hiddenOfMap(this.map);
    const dimmed = this.dimmed;
    const alphaOf = (id: string): number => (dimmed && dimmed.has(id) ? 1 : dimmed ? 0.26 : 1);

    /* Presupuesto de píxeles: si el mapa es grande y la capa excede el tope
     * (~16 MP), se reduce la resolución de la capa cacheada en vez de caer a
     * pintar TODO el mapa en cada frame (lo que volvía inoperante el paneo). */
    const fit = clampLayerPixels(Math.ceil(w * ss), Math.ceil(h * ss), PERF_MAX_LAYER_PIXELS);
    if (fit.scale < 1) {
      const fitW = Math.max(1, fit.w - 0.001);
      const fitH = Math.max(1, fit.h - 0.001);
      ss = Math.max(0.05, Math.min(fitW / w, fitH / h));
    }
    if (
      !this.layers.under
      || !this.layers.nodes
      || this.layers.w !== w
      || this.layers.h !== h
      || this.layers.ss !== ss
      || this.layers.x !== x
      || this.layers.y !== y
    ) {
      this.freeLayers();
      const under = makeLayer(w, h, ss, this.cpuCanvases);
      const nodes = makeLayer(w, h, ss, this.cpuCanvases);
      if (!under || !nodes) {
        for (const cv of [under, nodes]) {
          if (!cv) continue;
          try {
            cv.width = 0;
            cv.height = 0;
          } catch {
            // canvas ya liberado
          }
        }
        this.direct = true;
        finish();
        return;
      }
      this.layers = { under, nodes, ss, x, y, w, h };
    }
    const under = this.layers.under;
    const nodes = this.layers.nodes;
    if (!under || !nodes) {
      this.direct = true;
      finish();
      return;
    }
    try {
      const gu = under.getContext("2d");
      const gn = nodes.getContext("2d");
      if (!gu || !gn) throw new Error("sin contexto 2d para capas estáticas");
      /* --- capa BAJO: troncos/nexos estáticos (se omite si nada cambió) --- */
      const growthNow = this.growthActive(nowMs);
      const underSig = [
        theme.name,
        String(this.map.seed),
        String(this.rt.visualSeed),
        low ? "lite" : "full",
        this.liteArt ? "artlite" : "artfull",
        growthCacheKeyOf(this.map),
        dimmed ? [...dimmed].sort().join(",") : "",
        [...hidden].sort().join(","),
        ...ordered.map((n) =>
          n.parentId === null
            ? `${n.id}@r`
            : `${n.id}@${n.parentId}|${n.x},${n.y}|${n.link ?? ""}|${n.route ?? ""}|${n.knots ?? ""}|${n.width ?? ""}|${n.color ?? ""}|${n.linkText ?? ""}|${n.linkTextT ?? ""}|${n.linkTextArt ?? ""}|${n.linkTextMode ?? ""}|${n.linkTextSize ?? ""}|${n.linkTextLayout ?? ""}|${n.linkTextGraphic?.text ?? ""}`,
        ),
      ].join(";");
      const skipUnder = !morph && !growthNow && underSig !== "" && underSig === this.underKey;
      if (!skipUnder) {
        gu.setTransform(1, 0, 0, 1, 0, 0);
        gu.clearRect(0, 0, under.width, under.height);
        gu.setTransform(ss, 0, 0, ss, -x * ss, -y * ss);
        this.paintUnder(gu, nowMs, theme, root, ordered, hidden, alphaOf, null, morph);
        this.underKey = morph || growthNow ? "" : underSig;
      }
      /* --- capa NODOS: pods/tarjetas + etiquetas + marcas SIEMPRE encima --- */
      gn.setTransform(1, 0, 0, 1, 0, 0);
      gn.clearRect(0, 0, nodes.width, nodes.height);
      gn.setTransform(ss, 0, 0, ss, -x * ss, -y * ss);
      const numbers = numberingOfMap(this.map);
      this.paintNodes(gn, nowMs, theme, pal, root, ordered, hidden, alphaOf, numbers, null, null, null, "normal", null, tableroFrame, lang);
      this.direct = false;
    } catch {
      /* Canvas inválido o error al pintar la capa: se libera y se pinta directo. */
      this.freeLayers();
      this.direct = true;
    }
    finish();
  }

  /** Repinta SOLO la capa de troncos durante el morph de semilla (los nodos no
   *  dependen de la semilla: no se rehornean sus sombras/etiquetas cada frame). */
  private renderUnderOnly(nowMs: number, theme: EnramadaTheme, morph?: SeedMorphFrame | null): void {
    const under = this.layers.under;
    if (!under) return;
    const root = rootOf(this.map);
    const ordered = orderedOfMap(this.map);
    const hidden = hiddenOfMap(this.map);
    const dimmed = this.dimmed;
    const alphaOf = (id: string): number => (dimmed && dimmed.has(id) ? 1 : dimmed ? 0.26 : 1);
    const { ss, x, y } = this.layers;
    try {
      const gu = under.getContext("2d");
      if (!gu) throw new Error("sin contexto 2d para capa");
      gu.setTransform(1, 0, 0, 1, 0, 0);
      gu.clearRect(0, 0, under.width, under.height);
      gu.setTransform(ss, 0, 0, ss, -x * ss, -y * ss);
      this.paintUnder(gu, nowMs, theme, root, ordered, hidden, alphaOf, null, morph);
      this.underKey = "";
    } catch {
      this.freeLayers();
      this.direct = true;
      this.dirty = true;
    }
    this.growthWasActive = this.growthActive(nowMs);
  }

  /** Pinta fondo + ambiente directamente sobre `ctx` (respaldo y entornos sin DOM). */
  private paintBackdropDirect(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    theme: EnramadaTheme,
    nowMs: number,
    reduced: boolean,
  ): void {
    const map = this.map;
    const still = this.backdropStatic(reduced);
    drawBackdrop(ctx, w, h, theme, map.backdrop, still ? 0 : nowMs, map.seed, still ? true : reduced);
    


    const bgSrc = cleanBackgroundImage(map.backgroundImage);
    if (bgSrc) {
      if (!imageOf(bgSrc)) {
        ensureImage(bgSrc, () => {
          this.dirty = true;
          this.onAssets?.();
        });
      } else {
        drawCustomBackgroundImageCover(ctx, w, h, bgSrc, theme);
      }
    }
    /* ambiente esporádico (estrella fugaz, hoja, chispa, tormenta, pez abisal) */
    if (!still) drawAmbientFX(ctx, w, h, map, theme, nowMs, map.seed, reduced);
  }

  /**
   * Fondo cacheado en UN canvas offscreen por renderer (gradiente + glows +
   * grano + fondo vivo + ambiente). El fondo vivo se refresca cada
   * `PERF_BACKDROP_REFRESH_MS` (~10 fps) y se blitea en cada frame; en ahorro /
   * reduced-motion es una foto fija. Si el canvas no se puede crear o pintar
   * se cae al pintado directo (nunca queda en blanco).
   */
  private paintBackdropCached(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    theme: EnramadaTheme,
    nowMs: number,
    reduced: boolean,
    dprHint: number,
  ): void {
    if (this.noBackdropCache || !(w > 2 && h > 2) || typeof document === "undefined" || typeof document.createElement !== "function") {
      this.paintBackdropDirect(ctx, w, h, theme, nowMs, reduced);
      return;
    }
    const map = this.map;
    const still = this.backdropStatic(reduced);
    const kind = map.backdrop && map.backdrop !== "none" ? map.backdrop : "none";
    const ambientOn = !still && ambientModeOf(map) === "on";
    const living = !still && (kind !== "none" || ambientOn);
    let pr = Number.isFinite(dprHint) && dprHint > 0 ? dprHint : typeof window !== "undefined" ? window.devicePixelRatio || 1 : 1;
    pr = clamp(pr, 1, this.lowPower() ? 1.25 : this.perfProfile === "saver" ? 1.25 : 2);
    const maxPx = this.lowPower() ? Math.min(PERF_MAX_BACKDROP_PIXELS, PERF_ECO_MAX_BACKDROP_PIXELS) : PERF_MAX_BACKDROP_PIXELS;
    const fit = clampLayerPixels(
      Math.max(1, Math.round(w * pr)),
      Math.max(1, Math.round(h * pr)),
      maxPx,
    );
    const bgSrc = cleanBackgroundImage(map.backgroundImage);
    const bgKey = bgSrc ? `${backgroundImageKeyOf(bgSrc)}:${imageOf(bgSrc) ? "ready" : "wait"}` : "";
    if (bgSrc && !imageOf(bgSrc)) {
      ensureImage(bgSrc, () => {
        this.dirty = true;
        this.onAssets?.();
      });
    }
    const key = `${theme.name}|${theme.bgTop}|${Math.round(w)}x${Math.round(h)}@${fit.w}x${fit.h}|${kind}|${map.seed}|${ambientOn ? "amb" : "noamb"}|${still ? "still" : "live"}|bg:${bgKey}`;
    let cache = this.backdropCache;
    let fresh = false;
    if (!cache || cache.key !== key) {
      this.freeBackdrop();
      const cv = makeCanvasPx(fit.w, fit.h, this.cpuCanvases);
      if (!cv) {
        this.paintBackdropDirect(ctx, w, h, theme, nowMs, reduced);
        return;
      }
      cache = { key, cv, base: null, baseKey: "", w: fit.w, h: fit.h, atMs: nowMs };
      this.backdropCache = cache;
      fresh = true;
    }
    /* Base estática (tema + adornos fijos) en su propio canvas: los refrescos
     * del fondo vivo sólo blitean la base y pintan el efecto vivo + ambiente. */
    const baseKey = `${theme.name}|${theme.bgTop}|${theme.bgMid}|${theme.bgBottom}|${Math.round(w)}x${Math.round(h)}@${fit.w}x${fit.h}`;
    if (fresh || cache.baseKey !== baseKey || !cache.base) {
      try {
        const baseCv = makeCanvasPx(fit.w, fit.h, this.cpuCanvases);
        if (!baseCv) throw new Error("sin canvas base");
        const bg = baseCv.getContext("2d");
        if (!bg) throw new Error("sin contexto base");
        bg.setTransform(fit.w / w, 0, 0, fit.h / h, 0, 0);
        drawBackdropTheme(bg, w, h, theme);
        drawBackdropGrain(bg, w, h, theme);
        drawLivingGrain(bg, w, h, map.seed, theme);
        cache.base = baseCv;
        cache.baseKey = baseKey;
      } catch {
        cache.base = null;
        cache.baseKey = "";
      }
    }
    const refreshMs = this.lowPower() ? PERF_ECO_BACKDROP_REFRESH_MS : PERF_BACKDROP_REFRESH_MS;
    const due = fresh || (living && nowMs - cache.atMs >= refreshMs);
    if (due) {
      try {
        const g = cache.cv.getContext("2d");
        if (!g) throw new Error("sin contexto 2d");
        g.setTransform(1, 0, 0, 1, 0, 0);
        g.clearRect(0, 0, cache.w, cache.h);
        if (cache.base) {
          g.drawImage(cache.base, 0, 0);
        } else {
          g.setTransform(cache.w / w, 0, 0, cache.h / h, 0, 0);
          drawBackdropTheme(g, w, h, theme);
        }
        const grainRefresh = !cache.base || !!bgSrc;
        if (grainRefresh) drawBackdropGrain(g, w, h, theme);
        g.setTransform(cache.w / w, 0, 0, cache.h / h, 0, 0);
        drawLivingBackdrop(g, w, h, map.backdrop, still ? 0 : nowMs, map.seed, still ? true : reduced, theme, grainRefresh);
        if (bgSrc) drawCustomBackgroundImageCover(g, w, h, bgSrc, theme);
        if (ambientOn) drawAmbientFX(g, w, h, map, theme, nowMs, map.seed, reduced);
        cache.atMs = nowMs;
      } catch {
        this.freeBackdrop();
        this.paintBackdropDirect(ctx, w, h, theme, nowMs, reduced);
        return;
      }
    }
    try {
      ctx.drawImage(cache.cv, 0, 0, w, h);
    } catch {
      this.freeBackdrop();
      this.paintBackdropDirect(ctx, w, h, theme, nowMs, reduced);
    }
  }

  /**
   * Base estática en espacio de pantalla para edición/creación: pinta fondo +
   * grupos + nexos + nodos de lo visible en un canvas del tamaño del lienzo.
   * En pan/hover se blitea 1:1 (o reescalado barato) y se repinta al soltar;
   * así un mapa grande no rehornea ni blitea capas gigantes en cada gesto.
   */
  private paintScreenBase(
    ctx: CanvasRenderingContext2D,
    frame: EnramadaFrame,
    map: EnramadaMap,
    theme: EnramadaTheme,
    pal: TrunkPalette,
    root: EnramadaNode | null,
    hidden: Set<string>,
    reduced: boolean,
    dpr: number,
    nowMs: number,
    lang?: string,
  ): void {
    const width = Math.max(1, frame.width);
    const height = Math.max(1, frame.height);
    const pw = Math.max(1, Math.round(width * dpr));
    const ph = Math.max(1, Math.round(height * dpr));
    const cam = frame.camera ?? null;
    const zoom = cam && Number.isFinite(cam.zoom) && cam.zoom > 0 ? cam.zoom : 1;
    const camX = cam && Number.isFinite(cam.x) ? cam.x : width / (2 * zoom);
    const camY = cam && Number.isFinite(cam.y) ? cam.y : height / (2 * zoom);
    const dimmed = this.dimmed;
    const dimKey = dimmed ? [...dimmed].sort().join(",") : "";
    /* Capa de análisis (solo si el llamador la enciende; por defecto nada). */
    const analysisAv = this.analysisViewOf(frame);
    const lens =
      analysisAv && analysisAv.highlightNodes && analysisAv.highlightNodes.size > 0
        ? analysisAv.highlightNodes
        : null;
    const analysisBridges = analysisAv && Array.isArray(analysisAv.bridges) ? analysisAv.bridges : null;
    const analysisKey = analysisAv ? `a1:${lens ? [...lens].sort().join(",") : ""}` : "a0";
    /* Selección de relación (sólo editor): si cambia, la base se rehornea para
     * reflejar el halo; sin selección el sufijo es constante. */
    const selectedRelId = typeof frame.selectedRelId === "string" && frame.selectedRelId ? frame.selectedRelId : "";
    const relKey = `s:${selectedRelId}`;
    const sig = `${theme.name}|${this.map.seed}|${this.rt.visualSeed}|${reduced ? "r" : "n"}|${this.rt.groupContour}|${growthCacheKeyOf(this.map)}|${dimKey}|${analysisKey}|${relKey}|${this.liteArt ? "L" : "F"}`;
    const camKey = `${Math.round(camX * 100)}|${Math.round(camY * 100)}|${Math.round(zoom * 1000)}|${pw}x${ph}`;
    if (this.lastCamKey !== camKey) {
      this.lastCamKey = camKey;
      this.screenCamChangedAt = nowMs;
    }
    let cache = this.screenCache;
    if (cache && (cache.cv.width !== pw || cache.cv.height !== ph)) {
      this.freeScreenCache();
      cache = null;
    }
    const camMoved = !!cache && (
      Math.abs(cache.zoom - zoom) > 0.0005
      || Math.abs(cache.camX - camX) > 0.01
      || Math.abs(cache.camY - camY) > 0.01
    );
    const stateDirty = !cache
      || cache.mapRef !== this.map
      || cache.sig !== sig
      || cache.w !== width
      || cache.h !== height
      || cache.dpr !== dpr
      || this.dirty;
    const settleRebake = camMoved && nowMs - this.screenCamChangedAt > 120;
    if (stateDirty || settleRebake) {
      if (!cache) {
        const cv = makeCanvasPx(pw, ph, this.cpuCanvases);
        if (!cv) return;
        cache = { cv, mapRef: this.map, sig, camX, camY, zoom, w: width, h: height, dpr };
        this.screenCache = cache;
      }
      const g = cache.cv.getContext("2d");
      if (!g) {
        this.freeScreenCache();
        return;
      }
      try {
        g.setTransform(1, 0, 0, 1, 0, 0);
        g.clearRect(0, 0, pw, ph);
        g.setTransform(dpr, 0, 0, dpr, 0, 0);
        if (frame.drawBackdrop) {
          this.paintBackdropCached(g, width, height, theme, nowMs, reduced, dpr);
        }
        g.save();
        g.translate(width / 2, height / 2);
        g.scale(zoom, zoom);
        g.translate(-camX, -camY);
        const cull = visibleWorldViewport({ x: camX, y: camY, zoom }, width, height, PERF_CULL_MARGIN_PX / zoom);
        const ordered = orderedOfMap(this.map);
        const baseAlphaOf = (id: string): number => (dimmed && dimmed.has(id) ? 1 : dimmed ? 0.26 : 1);
        /* Lente de análisis: los nodos de la perspectiva a plena opacidad y el
         * resto atenuados (mismo criterio que el filtro de foco). Sin lente,
         * `alphaOf` es exactamente el de siempre. */
        const alphaOf = lens ? (id: string): number => (lens.has(id) ? baseAlphaOf(id) : ANALYSIS_LENS_NODE_DIM_ALPHA) : baseAlphaOf;
        paintNodeClusters(g, map, theme, root, ordered, hidden, 0, true, this.rt.groupContour);
        this.paintUnder(g, nowMs, theme, root, ordered, hidden, alphaOf, cull, null);
        /* Relaciones cruzadas y rótulos de nexo: tras los nexos y antes de los nodos. */
        this.paintRelationships(g, theme, root, ordered, hidden, alphaOf, cull, zoom, selectedRelId || null);
        /* Puentes propuestos por el análisis IA: entre relaciones y rótulos de nexo. */
        if (analysisAv) {
          this.paintAnalysisBridges(g, theme, root, hidden, alphaOf, cull, zoom, lens, analysisBridges);
        }
        this.paintLinkLabels(g, 0, theme, root, ordered, hidden, alphaOf, cull, zoom, true, "lite");
        const numbers = numberingOfMap(this.map);
        this.paintNodes(g, 0, theme, pal, root, ordered, hidden, alphaOf, numbers, cull, null, null, "normal", null, null, lang);
        this.paintMapElements(g, this.map, cull);
        if (lens) {
          drawAnalysisLensRings(g, {
            ordered,
            root,
            highlightNodes: lens,
            hidden,
            cull,
            pal: analysisBridgePalette(isDarkAnalysisBackdrop(theme)),
          });
        }
        g.restore();
        cache.mapRef = this.map;
        cache.sig = sig;
        cache.camX = camX;
        cache.camY = camY;
        cache.zoom = zoom;
        cache.w = width;
        cache.h = height;
        cache.dpr = dpr;
        this.dirty = false;
        this.growthWasActive = false;
      } catch {
        this.freeScreenCache();
      }
    }
    const ready = this.screenCache;
    if (!ready) return;
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    const sameCam = Math.abs(ready.zoom - zoom) < 1e-4
      && Math.abs(ready.camX - camX) < 0.01
      && Math.abs(ready.camY - camY) < 0.01;
    if (sameCam) {
      ctx.drawImage(ready.cv, 0, 0);
    } else {
      const S = zoom / ready.zoom;
      const Kx = width / 2 - S * (width / 2) + zoom * (ready.camX - camX);
      const Ky = height / 2 - S * (height / 2) + zoom * (ready.camY - camY);
      ctx.setTransform(S, 0, 0, S, dpr * Kx, dpr * Ky);
      ctx.drawImage(ready.cv, 0, 0);
    }
    ctx.restore();
  }

  /** Pinta un fotograma completo (fondo opcional, cámara, arte y animación). */
  draw(ctx: CanvasRenderingContext2D, frame: EnramadaFrame): void {
    if (this.disposed) return;
    const liteNext = frame.liteArt === true;
    if (liteNext !== this.liteArt) {
      this.liteArt = liteNext;
      this.underKey = "";
      this.dirty = true;
    }
    const realCtx = typeof CanvasRenderingContext2D !== "undefined" && ctx instanceof CanvasRenderingContext2D;
    const tCost0 = realCtx && typeof performance !== "undefined" && typeof performance.now === "function" ? performance.now() : 0;
    const map = this.visualMap();
    const baseMap = this.map;
    const theme = enramadaThemeOf(map.theme);
    const pal = resolvePalette(theme.trunk);
    const root = rootOf(map);
    const hidden = hiddenOfMap(baseMap);
    const worldW = Math.max(1, frame.worldW ?? 1600);
    const worldH = Math.max(1, frame.worldH ?? 900);
    const nowMs = frame.nowMs;
    const reduced = this.rt.reducedMotion;
    /* «Trazo a mano»: fases crudas por nodo (si viene) y progreso de arco del
     * nexo entrante según la fase del trazo en vez del crecimiento normal. */
    const trazo = frame.trazo ?? null;
    const trazoNodes = trazo && trazo.nodes ? trazo.nodes : null;
    const revealFx = frame.revealFx ?? null;
    const revealActiveId = revealFx && revealFx.nodeId ? revealFx.nodeId : null;
    


    const tableroFrame = frame.tablero ?? null;
    const tableroActive = tableroFrame !== null;
    const drawLang = frame.lang ?? this.rt.lang ?? "es";
    /* El arte de revelado (velo/llamas/pinceladas) se pinta en pantalla al final;
     * con arte activo el ítem revelado se aparta de la escena y se dibuja después
     * del arte: el efecto va ANTES que el ítem y el texto queda siempre limpio. */
    const revealArtOn = !!revealFx && !this.editSavings() && !this.rt.reducedMotion;
    const revealDefer = revealArtOn && !!revealActiveId;
    const revealEase = (v: number): number => {
      const x = Math.max(0, Math.min(1, Number.isFinite(v) ? v : 0));
      return 1 - Math.pow(1 - x, 2.2);
    };
    const trazoEdgeProg = (node: EnramadaNode): number => {
      if (revealFx && revealActiveId === node.id) {
        return node.parentId ? revealEase(revealFx.front) : 1;
      }
      const tp = trazoNodes ? trazoNodes[node.id] : null;
      if (!tp) return edgeProgressAt(this.rt, node, nowMs);
      /* El nexo crece por su cuenta (sin mano): 80 % de crecimiento orgánico
       * que desacelera al llegar y un breve respiro antes del ítem. */
      const f = trazoStrokeFrac(tp.edge, TRAZO_APPROACH.edge);
      if (f <= 0) return 0;
      if (f >= 1) return 1;
      return 1 - Math.pow(1 - f, 2.4);
    };
    if (this.smartArtLive) this.smartArtLive.sync(map, reduced);
    const smartArtActive = this.smartArtMotionActive();
    if (this.smartArtWasActive && !smartArtActive && this.editSavings()) this.dirty = true;
    this.smartArtWasActive = smartArtActive;
    const t = reduced ? 0 : nowMs;
    const dpr =
      typeof frame.layerDpr === "number" && Number.isFinite(frame.layerDpr) && frame.layerDpr > 0
        ? frame.layerDpr
        : typeof window !== "undefined"
          ? window.devicePixelRatio || 1
          : 1;
    /* Savia: vivacidad/clima efectivos (reduced-motion fuerza Calma). */
    const viv = reduced ? LIFE_VIVACITY.calma : LIFE_VIVACITY[this.life.vivacity] ?? LIFE_VIVACITY.viva;
    const lifeWeather = resolveLifeWeather(lifeSummaryOf(map), this.life.weather);
    const lifeOn = !reduced && viv.breath > 0;

    /* Metamorfosis de semilla: fotograma actual (null si no hay morph). Al
     * terminar se limpia y se marca dirty para el repintado final con la
     * semilla nueva; mientras dura se repinta la capa estática cada frame. */
    const morphNow = this.rt.vivaPausedAt > 0 ? this.rt.vivaPausedAt : nowMs;
    const mf = seedMorphAt(this.rt.seedMorph, morphNow);
    if (this.rt.seedMorph && (reduced || !mf || !mf.active)) {
      this.rt.seedMorph = null;
      this.dirty = true;
    }
    const morph = !reduced && mf && mf.active ? mf : null;
    const morphAnimating = !!morph && this.rt.vivaPausedAt <= 0;

    const useScreenCache = realCtx && this.editSavings() && !morphAnimating && !smartArtActive && !tableroActive;
    if (useScreenCache) {
      this.paintScreenBase(ctx, frame, map, theme, pal, root, hidden, reduced, dpr, nowMs, drawLang);
    } else if (frame.drawBackdrop) {
      this.paintBackdropCached(ctx, frame.width, frame.height, theme, nowMs, reduced, frame.layerDpr ?? dpr);
    }

    ctx.save();
    const cam = frame.camera ?? null;
    if (cam) {
      ctx.translate(frame.width / 2, frame.height / 2);
      ctx.scale(cam.zoom, cam.zoom);
      ctx.translate(-cam.x, -cam.y);
    }
    /* Viewport visible en coordenadas de mundo (con margen) para culling. */
    const cullZoom = cam && Number.isFinite(cam.zoom) && cam.zoom > 0 ? cam.zoom : 1;
    const cull = visibleWorldViewport(cam, frame.width, frame.height, PERF_CULL_MARGIN_PX / cullZoom);
    /* Capa de análisis IA (solo si el llamador la enciende; por defecto nada). */
    const analysisAv = this.analysisViewOf(frame);
    const analysisLens =
      analysisAv && analysisAv.highlightNodes && analysisAv.highlightNodes.size > 0
        ? analysisAv.highlightNodes
        : null;
    const analysisBridges = analysisAv && Array.isArray(analysisAv.bridges) ? analysisAv.bridges : null;
    const edgePad = Math.max(120, 180 / cullZoom);
    const edgeVisible = (parent: EnramadaNode, node: EnramadaNode): boolean => isBoxInViewport(this.edgeBox(parent, node, edgePad), cull);
    const nodeVisible = (node: EnramadaNode): boolean =>
      isBoxInViewport(expandBox(enramadaNodeBox(node, node === root), Math.max(70, 96 / cullZoom)), cull);
    /* Realces de arista pintados tras los nodos (hover, nexo seleccionado,
     * aristas afectadas): nunca entran en la caja de un tablero, para que el
     * nexo quede siempre detrás del panel como en la pasada base. */
    let tableroTrimBoxes: Array<{ x: number; y: number; w: number; h: number }> | null = null;
    const runsOutsideTableros = (pts: Point[], pad: number): Point[][] => {
      if (!pts || pts.length < 2) return [];
      if (tableroTrimBoxes === null) {
        tableroTrimBoxes = ordered
          .filter((n) => !!n.tablero && !hidden.has(n.id))
          .map((n) => {
            const b = enramadaNodeBox(n, n === root);
            return { x: b.x, y: b.y, w: b.w, h: b.h };
          });
      }
      if (tableroTrimBoxes.length === 0) return [pts];
      return trimPolylineOutsideBoxes(pts, tableroTrimBoxes, pad);
    };
    /* Blit recortado a la parte visible de la capa: dibujar/reescalar el canvas
     * gigante completo en cada frame de pan/zoom es lo que más cuesta. */
    const blitLayer = (img: HTMLCanvasElement, lx: number, ly: number, lw: number, lh: number): void => {
      const x0 = Math.max(lx, cull.x0);
      const y0 = Math.max(ly, cull.y0);
      const x1 = Math.min(lx + lw, cull.x1);
      const y1 = Math.min(ly + lh, cull.y1);
      if (!(x1 > x0 && y1 > y0)) return;
      const sx = ((x0 - lx) / lw) * img.width;
      const sy = ((y0 - ly) / lh) * img.height;
      const sw = ((x1 - x0) / lw) * img.width;
      const sh = ((y1 - y0) / lh) * img.height;
      if (!(sw > 0 && sh > 0)) return;
      ctx.drawImage(img, sx, sy, sw, sh, x0, y0, x1 - x0, y1 - y0);
    };

    const growth = this.growthActive(nowMs);
    if (!useScreenCache) {
    /* Si el usuario cambió mucho el zoom y ya se detuvo, rehornea las capas a
     * la nueva densidad para que el blit recortado siga siendo 1:1. */
    const zoomKey = Math.round(cullZoom * 1000);
    if (zoomKey !== this.lastZoomKey) {
      this.lastZoomKey = zoomKey;
      this.zoomChangedAt = nowMs;
    }
    const targetSs = this.layerScaleFor(cullZoom, dpr);
    if (
      !this.dirty
      && !growth
      && !this.direct
      && this.layers.ss > 0
      && Math.abs(targetSs - this.layers.ss) / this.layers.ss > 0.25
      && nowMs - this.zoomChangedAt > 160
    ) {
      this.dirty = true;
      this.underKey = "";
    }
    /* Morph de semilla: los nodos no dependen de la semilla; basta repintar la
     * capa de troncos (en modo eco con cadencia reducida) en vez de rehornear
     * ambas capas cada frame (clave en Chrome/Linux sin GPU). */
    const canUnderOnly = morphAnimating && !this.dirty && !growth && !this.growthWasActive && !this.direct
      && !!this.layers.under && !!this.layers.nodes;
    if (canUnderOnly) {
      const cadence = this.lowPower() ? PERF_ECO_MORPH_UNDER_MS : 0;
      if (cadence <= 0 || nowMs - this.morphUnderAt >= cadence) {
        this.renderUnderOnly(nowMs, theme, morph);
        this.morphUnderAt = nowMs;
      }
    } else if (this.dirty || growth || this.growthWasActive || this.direct || morphAnimating) {
      this.renderStatic(nowMs, theme, pal, worldW, worldH, dpr, cullZoom, morph, tableroFrame, drawLang);
    }
    }
    const { under, nodes, x: lx, y: ly, w: lw, h: lh } = this.layers;
    const ordered = orderedOfMap(baseMap);
    const byId = nodeIndexOfMap(baseMap);
    const nodeOf = (id: string | null | undefined): EnramadaNode | null => (id ? byId.get(id) ?? null : null);
    const growthFxMap = growthOf(baseMap.growth);
    /* Polilínea real de cada arista una sola vez por frame: la comparten el
     * vestuario de mundo, el aura de bioma, la sensación y el hover. */
    const frameEdgePaths = new Map<string, Point[] | null>();
    const edgePathFor = (parent: EnramadaNode, child: EnramadaNode, link: EnramadaLink): Point[] | null => {
      if (frameEdgePaths.has(child.id)) return frameEdgePaths.get(child.id) ?? null;
      let pts: Point[] | null = null;
      try {
        pts = edgePathPoints(map, this.rt, parent, child, link, t, reduced);
      } catch {
        pts = null;
      }
      frameEdgePaths.set(child.id, pts);
      return pts;
    };
    const dimmedNow = this.dimmed;
    const alphaOf = (id: string): number => (dimmedNow && dimmedNow.has(id) ? 1 : dimmedNow ? 0.26 : 1);
    const direct = this.direct || !under || !nodes;
    if (!useScreenCache) {
      paintNodeClusters(ctx, map, theme, root, ordered, hidden, nowMs, reduced, this.rt.groupContour);
      if (!direct && under) blitLayer(under, lx, ly, lw, lh);
      else if (direct) this.paintUnder(ctx, nowMs, theme, root, ordered, hidden, alphaOf, cull, morph);
    }

    /* --- aristas dinámicas (cables, energía, enredaderas) --- */
    let energyCount = 0;
    for (const n of ordered) {
      if (n.parentId && inheritedLink(n, map) === "energy") energyCount++;
    }
    const ambientBudget = Math.max(0, 120 - energyCount * 9);
    /* Con ahorro de edición los nexos ya están horneados en la capa estática: no se
     * repintan proceduralmente en cada frame (salvo durante el morph de semilla).
     * El modo eco de visualización/Presentar reduce detalle, no la evolución. */
    const liteEdges = this.editSavings() && !morph;
    /* En edición, el carril comecocos sí se repinta cada frame (animación viva). */
    const pelletsLive = liteEdges && !reduced && this.hasPelletsLinks();
    if (!liteEdges || pelletsLive) {
    /* Vista del mapa con la semilla anterior: semillas de arista para el morph. */
    const mapFrom = morph ? { ...map, seed: morph.from } : null;
    for (const node of ordered) {
      if (!node.parentId) continue;
      if (hidden.has(node.id)) continue;
      if (this.dimmed && !this.dimmed.has(node.id)) continue;
      const parent = nodeOf(node.parentId);
      if (!parent) continue;
      if (!edgeVisible(parent, node)) continue;
      const link = inheritedLink(node, map);
      if (liteEdges && link !== "pellets") continue;
      const progress = trazoEdgeProg(node);
      if (progress <= 0.003) continue;
      const a = { x: parent.x, y: parent.y };
      const b = { x: node.x, y: node.y };
      const edgeScale = edgeWidthScale(node.width);
      const depthE = Math.max(1, depthOfMap(baseMap, node.id));
      const gtE = growthTaperSpecFor(growthFxMap, depthE, link);
      /* Trazado explícito (direct|curve|elbow|zigzag): la geometría base es
       * routePath y encima se pinta el arte del nexo adaptado a esa polilínea.
       * En "auto" (ausente) el dibujo es exactamente el de siempre. */
      /* Contexto de metamorfosis de la arista (semilla vieja + avance): se pasa
       * a TODOS los nexos para que adornos, fases y físicas se mezclen A→B. */
      const mctx: EdgeMorph | null = morph && mapFrom ? { seedA: linkSeed(mapFrom, node.id, link), e: morph.e } : null;
      const skelWins = !!this.rt.treeSkeleton && this.rt.treeSkeleton !== "radial";
      const route = skelWins ? null : edgeRouteOf(node);
      const specialLink = link === "snake" || link === "transformer" || link === "pellets";
      const celSpecial = specialLink ? celebrationAt(this.rt, node.id, nowMs) : -1;
      const moveSpecial = specialLink ? movePulseAt(this.rt, node.id, nowMs) : -1;
      const transformPulse = specialLink ? Math.max(celSpecial >= 0 ? celSpecial : 0, moveSpecial >= 0 ? moveSpecial : 0) : 0;
      const energizeLink = specialLink && (frame.selectedId === node.id || frame.selectedId === parent.id || frame.focusId === node.id || frame.focusId === parent.id) ? 1 : 0;
      if (route) {
        const routeSeed = linkSeed(map, node.id, link);
        /* Grosor evolutivo (jerarquía + contenido) si no hay width manual;
         * tronco: base 28 px·w en drawRoutedEdge; familias: base 22 px·w. */
        let rScale = edgeScale;
        if (node.width == null) {
          if (link === "trunk" || branchFamilyOfLink(link)) rScale = edgeAutoScaleOf(baseMap, node, link, parent === root);
        }
        /* Caché de geometría por nodo: sólo se reconstruye si cambia la firma
         * (semilla/trazado/extremos/grosor); durante el crecimiento sólo cambia
         * `progress` y la cinta/polilínea se reutilizan tal cual. */
        const geomKey = `${routeSeed}|${route}|${link}|${rScale.toFixed(4)}|${gtE ? `${gtE.level}:${gtE.floor ?? ""}` : ""}|${a.x},${a.y}|${b.x},${b.y}`;
        let slot = this.edgeGeomCache.get(node.id);
        if (!slot || slot.key !== geomKey) {
          slot = { key: geomKey };
          this.edgeGeomCache.set(node.id, slot);
        }
        const routePathB = mctx ? routePath(a, b, route, routeSeed) : (slot.base ??= routePath(a, b, route, routeSeed));
        const routePathA = mctx ? routePath(a, b, route, mctx.seedA) : null;
        const base = routePathA ? blendPointPaths(routePathA, routePathB, mctx ? morphE(mctx) : 1) : routePathB;
        if (!mctx) frameEdgePaths.set(node.id, routePathB);
        let insetA = 26;
        let insetB = 26;
        if (link === "snake" || link === "transformer") {
          const ri = linkRimInsets(parent, node, root, a, b);
          insetA = ri.a;
          insetB = ri.b;
        } else if (link === "pellets") {
          /* Carril comecocos: extremos hundidos bajo el borde de ambos nodos. */
          const pi = pelletsPlugInsets(base, parent, node, root, rScale);
          insetA = pi.a;
          insetB = pi.b;
        } else if (link === "cable") {
          const rdx = b.x - a.x, rdy = b.y - a.y;
          const rdl = Math.hypot(rdx, rdy) || 1;
          const rux = rdx / rdl, ruy = rdy / rdl;
          insetA = rimDistance(enramadaNodeBox(parent, parent === root), rux, ruy) + 7;
          insetB = rimDistance(enramadaNodeBox(node, node === root), rux, ruy) + 7;
        }
        drawRoutedEdge(
          ctx,
          base,
          route,
          link,
          routeSeed,
          progress,
          t,
          theme,
          reduced,
          rScale,
          this.rt.windScale,
          celebrationAt(this.rt, node.id, nowMs),
          insetA,
          insetB,
          1,
          mctx,
          routePathA,
          transformPulse,
          energizeLink,
          mctx ? null : slot,
          gtE,
          this.liteArt,
        );
        /* Tinte del nexo entrante (cascada) sobre el trazado real. */
        const tintR = linkTintOf(baseMap, node);
        if (tintR) drawLinkTint(ctx, base, progress, tintR, rScale);
        continue;
      }
      const lane = this.laneOf(baseMap, node, link);
      const famLink = branchFamilyOfLink(link);
      if (famLink) {
        /* Familias de rama (bosque, liana, luz viva, cristal): arte procedural
         * propio con grosor evolutivo, énfasis en Presentar y morph de semilla. */
        const seedF = linkSeed(map, node.id, link);
        const wf = node.width != null ? edgeScale : edgeAutoScaleOf(baseMap, node, link, parent === root);
        const celF = celebrationAt(this.rt, node.id, nowMs);
        const emphasize = !reduced && (!!cleanEmphasis(node.emphasis) || (!!frame.focusId && (frame.focusId === node.id || frame.focusId === parent.id)));
        if (mctx) {
          const blended = lane ?? blendPointPaths(branchCurve(a, b, mctx.seedA, famLink), branchCurve(a, b, seedF, famLink), morphE(mctx));
          drawBranchFamily(famLink, {
            ctx,
            a,
            b,
            seed: seedF,
            progress,
            timeMs: t,
            theme,
            reduced,
            widthScale: wf,
            windScale: this.rt.windScale,
            celebrate: celF >= 0 ? 1 - celF : 0,
            emphasize,
            path: blended,
            morph: mctx,
            ...(gtE ? { growthTaper: gtE } : {}),
          });
        } else {
          drawBranchFamily(famLink, {
            ctx,
            a,
            b,
            seed: seedF,
            progress,
            timeMs: t,
            theme,
            reduced,
            widthScale: wf,
            windScale: this.rt.windScale,
            celebrate: celF >= 0 ? 1 - celF : 0,
            emphasize,
            path: lane ?? null,
            morph: null,
            ...(gtE ? { growthTaper: gtE } : {}),
          });
        }
      } else if (link === "cable") {
        const cable = this.rt.cables.get(node.id);
        if (cable) {
          const dx = b.x - a.x, dy = b.y - a.y;
          const dl = Math.hypot(dx, dy) || 1;
          const ux = dx / dl, uy = dy / dl;
          const insetA = rimDistance(enramadaNodeBox(parent, parent === root), ux, uy) + 7;
          const insetB = rimDistance(enramadaNodeBox(node, node === root), ux, uy) + 7;
          drawCable(ctx, cable, a, b, progress, t, theme, reduced, insetA, insetB, edgeScale, lane, gtE);
        }
      } else if (link === "energy") {
        const seedE = enramadaHash(map.seed, `${node.id}:energy`);
        if (lane) {
          drawEnergy(ctx, a, b, seedE, progress, t, theme, reduced, 9, edgeScale, lane, mctx, gtE);
        } else if (mctx) {
          const blended = blendPointPaths(energyPath(a, b, mctx.seedA, 26), energyPath(a, b, seedE, 26), morphE(mctx));
          drawEnergy(ctx, a, b, seedE, progress, t, theme, reduced, 9, edgeScale, blended, mctx, gtE);
        } else {
          drawEnergy(ctx, a, b, seedE, progress, t, theme, reduced, 9, edgeScale, undefined, undefined, gtE);
        }
      } else if (link === "vine") {
        const seedV = linkSeed(map, node.id, "vine");
        if (lane) {
          drawVine(ctx, a, b, seedV, progress, t, theme, reduced, edgeScale, this.rt.windScale, celebrationAt(this.rt, node.id, nowMs), lane, 1, mctx, gtE, this.liteArt);
        } else if (mctx) {
          const blended = blendPointPaths(vinePath(a, b, mctx.seedA, 26), vinePath(a, b, seedV, 26), morphE(mctx));
          drawVine(ctx, a, b, seedV, progress, t, theme, reduced, edgeScale, this.rt.windScale, celebrationAt(this.rt, node.id, nowMs), blended, 1, mctx, gtE, this.liteArt);
        } else {
          drawVine(ctx, a, b, seedV, progress, t, theme, reduced, edgeScale, this.rt.windScale, celebrationAt(this.rt, node.id, nowMs), null, 1, null, gtE, this.liteArt);
        }
      } else if (link === "ribbon") {
        /* con física activa la cinta sigue sus puntos simulados (la física ya
         * mezcla su forma de reposo A→B); reduced-motion → forma base */
        const rope = reduced ? undefined : this.rt.ribbons.get(node.id);
        const seedR = linkSeed(map, node.id, "ribbon");
        if (lane) {
          drawRibbon(ctx, a, b, seedR, progress, t, theme, reduced, edgeScale, lane, gtE);
        } else if (mctx && !rope) {
          /* sin física: el arco base también se mezcla entre semillas */
          const blended = blendPointPaths(ribbonPath(a, b, mctx.seedA, t, reduced, 26), ribbonPath(a, b, seedR, t, reduced, 26), morphE(mctx));
          drawRibbon(ctx, a, b, seedR, progress, t, theme, reduced, edgeScale, blended, gtE);
        } else {
          drawRibbon(ctx, a, b, seedR, progress, t, theme, reduced, edgeScale, rope?.pts, gtE);
        }
      } else if (link === "chain") {
        const rope = reduced ? undefined : this.rt.chains.get(node.id);
        drawChain(ctx, a, b, linkSeed(map, node.id, "chain"), progress, t, theme, reduced, edgeScale, lane ?? rope?.pts, mctx, gtE);
      } else if (link === "bolt") {
        const seedL = linkSeed(map, node.id, "bolt");
        if (lane) {
          drawBolt(ctx, a, b, seedL, progress, t, theme, reduced, edgeScale, lane, mctx, gtE);
        } else if (mctx) {
          /* mismo bucket de parpadeo para semilla vieja y nueva: mezcla continua */
          const bucket = reduced ? 0 : Math.floor(t / 110);
          const bk = Math.imul(bucket + 1, 0x9e3779b1);
          const fA = (mctx.seedA ^ bk) >>> 0;
          const fB = (seedL ^ bk) >>> 0;
          const blended = blendPointPaths(boltPath(a, b, fA, 14), boltPath(a, b, fB, 14), morphE(mctx));
          drawBolt(ctx, a, b, seedL, progress, t, theme, reduced, edgeScale, blended, mctx, gtE);
        } else {
          drawBolt(ctx, a, b, seedL, progress, t, theme, reduced, edgeScale, null, null, gtE);
        }
      } else if (link === "estela") {
        const ptsE = densifyPolyline(lane ?? routePath(a, b, "curve", linkSeed(map, node.id, "estela")), 36);
        drawLightTrail(ctx, ptsE, progress, t, theme as unknown as { accent?: string; accent2?: string }, { widthScale: edgeScale, reduced, ...(gtE ? { taper: gtE } : {}) });
      } else if (link === "articulado") {
        drawMechLink(ctx, a, b, linkSeed(map, node.id, "articulado"), progress, t, theme as unknown as { accent?: string; accent2?: string }, {
          reduced,
          widthScale: edgeScale,
          celebrate: celebrationAt(this.rt, node.id, nowMs),
          pathOverride: lane ?? null,
          ...(gtE ? { taper: gtE } : {}),
        });
      } else if (link === "snake") {
        const seedS = linkSeed(map, node.id, "snake");
        const ri = linkRimInsets(parent, node, root, a, b);
        const bt = reduced ? 0 : t;
        const celS = celSpecial >= 0 ? 1 - celSpecial : 0;
        const baseOpt = { reduced, widthScale: edgeScale, windScale: this.rt.windScale, celebrate: celS, insetA: ri.a, insetB: ri.b, ...(gtE ? { taper: gtE } : {}) };
        if (lane) {
          drawSnakeLink(ctx, a, b, seedS, progress, t, theme, { ...baseOpt, pathOverride: lane, morph: mctx });
        } else if (mctx) {
          const blended = blendPointPaths(snakeLinkPath(a, b, mctx.seedA, bt, reduced, 36, this.rt.windScale), snakeLinkPath(a, b, seedS, bt, reduced, 36, this.rt.windScale), morphE(mctx));
          drawSnakeLink(ctx, a, b, seedS, progress, t, theme, { ...baseOpt, pathOverride: blended, morph: mctx });
        } else {
          drawSnakeLink(ctx, a, b, seedS, progress, t, theme, { ...baseOpt, pathOverride: null, morph: null });
        }
      } else if (link === "transformer") {
        const seedX = linkSeed(map, node.id, "transformer");
        const ri = linkRimInsets(parent, node, root, a, b);
        const celX = celSpecial >= 0 ? 1 - celSpecial : 0;
        const baseOpt = { reduced, widthScale: edgeScale, celebrate: celX, transform: transformPulse, energize: energizeLink, insetA: ri.a, insetB: ri.b, ...(gtE ? { taper: gtE } : {}) };
        if (lane) {
          drawTransformerLink(ctx, a, b, seedX, progress, t, theme, { ...baseOpt, pathOverride: lane, morph: mctx });
        } else if (mctx) {
          const bt = reduced ? 0 : t;
          const blended = blendPointPaths(transformerLinkPath(a, b, mctx.seedA, bt, reduced, 28), transformerLinkPath(a, b, seedX, bt, reduced, 28), morphE(mctx));
          drawTransformerLink(ctx, a, b, seedX, progress, t, theme, { ...baseOpt, pathOverride: blended, morph: mctx });
        } else {
          drawTransformerLink(ctx, a, b, seedX, progress, t, theme, { ...baseOpt, pathOverride: null, morph: null });
        }
      } else if (link === "pellets") {
        const seedP = linkSeed(map, node.id, "pellets");
        const celP = celSpecial >= 0 ? 1 - celSpecial : 0;
        const wind = this.rt.windScale;
        const baseOpt = { reduced, widthScale: edgeScale, windScale: wind, celebrate: celP, ...(gtE ? { taper: gtE } : {}) };
        const bt = reduced ? 0 : t;
        /* Enchufado: insets medidos sobre la MISMA polilínea que se dibuja,
         * hundidos `pelletsPlugDepth(w)` px bajo la silueta de ambos nodos. */
        if (lane) {
          const pi = pelletsPlugInsets(lane, parent, node, root, edgeScale);
          drawPelletsLink(ctx, a, b, seedP, progress, t, theme, { ...baseOpt, insetA: pi.a, insetB: pi.b, pathOverride: lane, morph: mctx });
        } else if (mctx) {
          const blended = blendPointPaths(pelletsLinkPath(a, b, mctx.seedA, bt, reduced, 32, wind), pelletsLinkPath(a, b, seedP, bt, reduced, 32, wind), morphE(mctx));
          const pi = pelletsPlugInsets(blended, parent, node, root, edgeScale);
          drawPelletsLink(ctx, a, b, seedP, progress, t, theme, { ...baseOpt, insetA: pi.a, insetB: pi.b, pathOverride: blended, morph: mctx });
        } else {
          const basePath = pelletsLinkPath(a, b, seedP, bt, reduced, 32, wind);
          const pi = pelletsPlugInsets(basePath, parent, node, root, edgeScale);
          drawPelletsLink(ctx, a, b, seedP, progress, t, theme, { ...baseOpt, insetA: pi.a, insetB: pi.b, pathOverride: basePath, morph: null });
        }
      } else if (link === "tentacle") {
        const seedT = linkSeed(map, node.id, "tentacle");
        if (lane) {
          drawTentacle(ctx, a, b, seedT, progress, t, theme, reduced, edgeScale, this.rt.windScale, celebrationAt(this.rt, node.id, nowMs), lane, mctx, gtE);
        } else if (mctx) {
          const bt = reduced ? 0 : t;
          const blended = blendPointPaths(tentaclePath(a, b, mctx.seedA, bt, reduced, 28), tentaclePath(a, b, seedT, bt, reduced, 28), morphE(mctx));
          drawTentacle(ctx, a, b, seedT, progress, t, theme, reduced, edgeScale, this.rt.windScale, celebrationAt(this.rt, node.id, nowMs), blended, mctx, gtE);
        } else {
          drawTentacle(ctx, a, b, seedT, progress, t, theme, reduced, edgeScale, this.rt.windScale, celebrationAt(this.rt, node.id, nowMs), null, null, gtE);
        }
      } else if (link === "coral") {
        const seedC = linkSeed(map, node.id, "coral");
        if (lane) {
          drawCoral(ctx, a, b, seedC, progress, t, theme, reduced, edgeScale, this.rt.windScale, celebrationAt(this.rt, node.id, nowMs), lane, mctx, gtE);
        } else if (mctx) {
          const blended = blendPointPaths(coralPath(a, b, mctx.seedA, 24), coralPath(a, b, seedC, 24), morphE(mctx));
          drawCoral(ctx, a, b, seedC, progress, t, theme, reduced, edgeScale, this.rt.windScale, celebrationAt(this.rt, node.id, nowMs), blended, mctx, gtE);
        } else {
          drawCoral(ctx, a, b, seedC, progress, t, theme, reduced, edgeScale, this.rt.windScale, celebrationAt(this.rt, node.id, nowMs), null, null, gtE);
        }
      } else if (link === "nerve") {
        const seedN = linkSeed(map, node.id, "nerve");
        if (lane) {
          drawNerve(ctx, a, b, seedN, progress, t, theme, reduced, edgeScale, this.rt.windScale, celebrationAt(this.rt, node.id, nowMs), lane, mctx, gtE);
        } else if (mctx) {
          const blended = blendPointPaths(nervePath(a, b, mctx.seedA, 26), nervePath(a, b, seedN, 26), morphE(mctx));
          drawNerve(ctx, a, b, seedN, progress, t, theme, reduced, edgeScale, this.rt.windScale, celebrationAt(this.rt, node.id, nowMs), blended, mctx, gtE);
        } else {
          drawNerve(ctx, a, b, seedN, progress, t, theme, reduced, edgeScale, this.rt.windScale, celebrationAt(this.rt, node.id, nowMs), null, null, gtE);
        }
      } else if (link === "spine") {
        const seedS = linkSeed(map, node.id, "spine");
        if (lane) {
          drawSpine(ctx, a, b, seedS, progress, t, theme, reduced, edgeScale, this.rt.windScale, celebrationAt(this.rt, node.id, nowMs), lane, mctx, gtE);
        } else if (mctx) {
          const blended = blendPointPaths(spinePath(a, b, mctx.seedA, 26), spinePath(a, b, seedS, 26), morphE(mctx));
          drawSpine(ctx, a, b, seedS, progress, t, theme, reduced, edgeScale, this.rt.windScale, celebrationAt(this.rt, node.id, nowMs), blended, mctx, gtE);
        } else {
          drawSpine(ctx, a, b, seedS, progress, t, theme, reduced, edgeScale, this.rt.windScale, celebrationAt(this.rt, node.id, nowMs), null, null, gtE);
        }
      }
      /* Tinte del nexo entrante (cascada) sobre la polilínea real del nexo. */
      const tintN = linkTintOf(baseMap, node);
      if (tintN) {
        const tintPts = edgePathFor(parent, node, link);
        if (tintPts && tintPts.length >= 2) {
          const tw =
            link === "trunk" || branchFamilyOfLink(link)
              ? (node.width != null ? edgeScale : edgeAutoScaleOf(baseMap, node, link, parent === root))
              : edgeScale;
          drawLinkTint(ctx, tintPts, progress, tintN, tw);
        }
      }
    }

    





    const biomeAuraAlpha =
      (this.editSavings() || this.perfContext === "edit" ? 0.55 : 1) * (worldOfTheme(theme.name) ? 0.6 : 1);
    if (!(this.liteArt && cullZoom < 1.18)) {
      for (const node of ordered) {
        if (!node.parentId) continue;
        if (hidden.has(node.id)) continue;
        if (this.dimmed && !this.dimmed.has(node.id)) continue;
        const parent = nodeOf(node.parentId);
        if (!parent) continue;
        if (!edgeVisible(parent, node)) continue;
        const biome = biomeForEdge(node, parent, map);
        if (biome.key === "general") continue;
        const progress = trazoEdgeProg(node);
        if (progress <= 0.01) continue;
        const link = inheritedLink(node, map);
        const pts = edgePathFor(parent, node, link);
        if (!pts || pts.length < 2) continue;
        drawBiomeAura(ctx, pts, {
          biome,
          accent: theme.accent,
          progress,
          timeMs: t,
          reduced,
          widthScale: edgeWidthScale(node.width),
          seed: enramadaHash(map.seed, `${node.id}:biome`),
          alpha: biomeAuraAlpha,
        });
    }
    }

    /* --- sensación de llegada (sin capa): pulso de luz por los nexos hacia el
     * nodo + halo tenue bajo el nodo. Va debajo de nodos/etiquetas y deja ver
     * siempre el dinamismo de los nexos. --- */
    {
      const sg = frame.sensationGlow;
      if (sg && typeof sg.nodeId === "string" && sg.progress > 0.001 && sg.progress < 0.999) {
        const target = nodeOf(sg.nodeId);
        if (target) {
          const p = clamp(sg.progress, 0, 1);
          const env = Math.sin(Math.PI * p);
          const strength = typeof sg.strength === "number" && Number.isFinite(sg.strength) ? clamp(sg.strength, 0.2, 1.4) : 0.85;
          const main = typeof sg.color === "string" && /^#[0-9a-f]{6}$/i.test(sg.color) ? sg.color : theme.accent;
          const core = typeof sg.core === "string" && /^#[0-9a-f]{6}$/i.test(sg.core) ? sg.core : "#ffffff";
          const chain: EnramadaNode[] = [];
          const seen = new Set<string>();
          let cur: EnramadaNode | null = target;
          let guard = 0;
          while (cur && !seen.has(cur.id) && guard++ < ordered.length + 2) {
            seen.add(cur.id);
            chain.unshift(cur);
            cur = cur.parentId ? nodeOf(cur.parentId) : null;
          }
          const edges: EnramadaNode[] = [];
          if (chain.length > 1) {
            for (let i = 1; i < chain.length; i++) edges.push(chain[i]);
          } else {
            for (const kid of ordered) if (kid.parentId === target.id) edges.push(kid);
          }
          ctx.save();
          ctx.globalCompositeOperation = "lighter";
          ctx.lineCap = "round";
          ctx.lineJoin = "round";
          for (const child of edges) {
            const parent = child.parentId ? nodeOf(child.parentId) : null;
            if (!parent || hidden.has(child.id)) continue;
            if (this.dimmed && !this.dimmed.has(child.id)) continue;
            if (!edgeVisible(parent, child)) continue;
            const prog = trazoEdgeProg(child);
            if (prog <= 0.01) continue;
            const link = inheritedLink(child, map);
            const pts = edgePathFor(parent, child, link);
            if (!pts || pts.length < 2) continue;
            const cut = pts.slice(0, Math.max(2, Math.round(pts.length * prog)));
            const wScale = edgeWidthScale(child.width);
            ctx.strokeStyle = main;
            ctx.globalAlpha = clamp(0.09 * env * strength, 0, 0.4);
            ctx.lineWidth = 15 * wScale;
            traceSmooth(ctx, cut);
            ctx.stroke();
            ctx.globalAlpha = clamp(0.32 * env * strength, 0, 0.8);
            ctx.lineWidth = 3.6 * wScale;
            traceSmooth(ctx, cut);
            ctx.stroke();
            if (!reduced && cut.length >= 2) {
              const u = clamp((p * 1.35 + (enramadaHash(map.seed, `${child.id}:sg`) % 100) / 100) % 1, 0, 1);
              const idx = Math.min(cut.length - 1, Math.max(0, Math.floor(u * (cut.length - 1))));
              const head = cut[idx];
              ctx.globalAlpha = clamp(0.5 * env * strength, 0, 0.9);
              ctx.fillStyle = core;
              ctx.beginPath();
              ctx.arc(head.x, head.y, Math.max(2.2, 4.2 * wScale), 0, Math.PI * 2);
              ctx.fill();
            }
          }
          const nb = enramadaNodeBox(target, target === root);
          const grow = 8 + 4 * p;
          roundRectPath(ctx, nb.x - grow, nb.y - grow, nb.w + grow * 2, nb.h + grow * 2, 26);
          ctx.strokeStyle = main;
          ctx.globalAlpha = clamp(0.1 * env * strength, 0, 0.35);
          ctx.lineWidth = 13;
          ctx.stroke();
          ctx.globalAlpha = clamp(0.3 * env * strength, 0, 0.7);
          ctx.lineWidth = 2.8;
          ctx.stroke();
          ctx.restore();
        }
      }
    }

    /* --- mundos temáticos: vestuario de ramas/nexos por familia sobre el arte base --- */
    const worldId = worldOfTheme(theme.name);
    if (worldId) {
      for (const node of ordered) {
        if (!node.parentId) continue;
        if (hidden.has(node.id)) continue;
        if (this.dimmed && !this.dimmed.has(node.id)) continue;
        const parent = nodeOf(node.parentId);
        if (!parent) continue;
        if (!edgeVisible(parent, node)) continue;
        const link = inheritedLink(node, map);
        const progress = trazoEdgeProg(node);
        if (progress <= 0.003) continue;
        const a = { x: parent.x, y: parent.y };
        const b = { x: node.x, y: node.y };
        const pts = edgePathFor(parent, node, link);
        drawWorldBranchDress({
          ctx,
          world: worldId,
          family: worldFamilyOfLink(link),
          a,
          b,
          path: pts && pts.length >= 2 ? pts : [a, b],
          progress,
          timeMs: t,
          theme,
          reduced,
          seed: linkSeed(map, node.id, link),
          widthScale: edgeWidthScale(node.width),
        });
      }
    }
    }

    /* --- relaciones cruzadas + rótulos semánticos de los nexos: sobre los nexos y bajo los nodos --- */
    if (!useScreenCache) {
      this.paintRelationships(ctx, theme, root, ordered, hidden, alphaOf, cull, cullZoom, frame.selectedRelId ?? null);
      /* Puentes del análisis IA sin lente: entre relaciones y rótulos de nexo. Con
       * lente activa se pintan tras el velo de atenuación (más abajo). */
      if (analysisAv && !analysisLens) {
        this.paintAnalysisBridges(ctx, theme, root, hidden, alphaOf, cull, cullZoom, null, analysisBridges);
      }
      this.paintLinkLabels(ctx, nowMs, theme, root, ordered, hidden, alphaOf, cull, cullZoom, false, liteEdges ? "lite" : "live");
    }

    /* --- halo sobrio del color propio del nodo (debajo de la capa de nodos) --- */
    if (!reduced && !this.editSavings()) {
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      for (const node of ordered) {
        if (!node.color || hidden.has(node.id)) continue;
        if (this.dimmed && !this.dimmed.has(node.id)) continue;
        if (!nodeVisible(node)) continue;
        /* El halo pertenece al nodo: no se pinta hasta que nace (ni antes de que
         * la arista entrante llegue). Durante el brote sigue su pose. */
        if (!nodeBornAt(this.rt, node, nowMs)) continue;
        const box = enramadaNodeBox(node, node === root);
        const pose = this.sproutPoseOf(node, nowMs);
        const sproutScale = pose.active ? Math.max(0.25, nodeScaleAt(this.rt, node, nowMs)) : 1;
        const cx = pose.px;
        const cy = pose.py;
        const fade = pose.alpha;
        const breathe = 0.5 + 0.5 * Math.sin(t * 0.0016 + (enramadaHash(map.seed, node.id) % 628) / 100);
        const R = (Math.max(box.w, box.h) * 0.5 + 34) * sproutScale;
        const g = ctx.createRadialGradient(cx, cy, Math.max(8, Math.max(box.w, box.h) * 0.3 * sproutScale), cx, cy, R);
        g.addColorStop(0, hexAlpha(node.color, (0.2 + breathe * 0.08) * fade));
        g.addColorStop(0.55, hexAlpha(node.color, (0.08 + breathe * 0.04) * fade));
        g.addColorStop(1, hexAlpha(node.color, 0));
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(cx, cy, R, 0, TAU);
        ctx.fill();
        /* mota del color del nodo orbitando muy cerca (partícula sobria) */
        const orbit = t * 0.0006 + (enramadaHash(map.seed, `${node.id}:p`) % 628) / 100;
        const pr = (Math.max(box.w, box.h) * 0.5 + 14 + breathe * 4) * sproutScale;
        drawGlowDot(ctx, { x: cx + Math.cos(orbit) * pr, y: cy + Math.sin(orbit) * pr * 0.82 }, 2.4, node.color, node.color, 0.75 * fade);
      }
      ctx.restore();
    }

    /* --- Savia: respiración semántica (estado/prioridad) y savia por la ruta --- */
    const orderedVis = ordered.filter(nodeVisible);
    if (lifeOn && !this.editSavings()) {
      if (!this.lifeDrivesMemo || this.lifeDrivesMemo.map !== baseMap) {
        this.lifeDrivesMemo = { map: baseMap, drives: lifeDrivesOf(baseMap) };
      }
      const drives = this.lifeDrivesMemo.drives;
      /* La respiración de Savia es del nodo: los nodos que aún no han nacido no
       * tienen halo ni aro de tarea (llegarán con su arista). */
      const bornVis = reduced ? orderedVis : orderedVis.filter((n) => nodeBornAt(this.rt, n, nowMs));
      drawLifeBreath(ctx, map, theme, bornVis, root, hidden, this.dimmed, drives, t, viv);
      const routeIds = lifeRouteEdgeIds(map, frame.focusId ?? frame.selectedId ?? null);
      drawLifeSap(ctx, map, theme, this.rt, orderedVis, hidden, this.dimmed, drives, routeIds, nowMs, t, reduced, viv);
    }

    /* --- bichos: sólo si el ambiente se anima y hay nodos visibles (en edición
     * con perfil Auto no se animan: ahorro para que el trabajo fluya) --- */
    const crittersOn = !reduced && this.ambientAllowed && !this.editSavings() && shouldAnimateCritters(this.perfProfile) && orderedVis.length > 0;
    if (crittersOn) {
      /* halos: los luminosos dejan su resplandor bajo los nodos */
      if (morph) drawCrittersMorph(ctx, map, nowMs, reduced, "back", { rt: this.rt, weather: lifeWeather, dimmed: this.dimmed, theme }, morph);
      else drawCritters(ctx, map, nowMs, reduced, "back", { rt: this.rt, weather: lifeWeather, dimmed: this.dimmed, theme });
    }

    /* --- nodos: capa horneada en reposo; con movimiento activo (pop/pulse/float)
     * se pintan por frame (con culling) para animar escala/flotación. --- */
    const motionLive = !this.lowPower() && isMotionLive(this.rt);
    const hasLiveNodes = smartArtActive || tableroActive || (!this.lowPower() && map.nodes.some((n) => !!n.smartArt || !!cleanEmphasis(n.emphasis)));
    if (!useScreenCache) {
      if (!direct && nodes && !motionLive && !hasLiveNodes && !revealFx) blitLayer(nodes, lx, ly, lw, lh);
      else {
        const numbers = numberingOfMap(baseMap);
        this.paintNodes(ctx, nowMs, theme, pal, root, ordered, hidden, alphaOf, numbers, cull, trazo, revealFx, revealDefer ? "defer" : "normal", null, tableroFrame, drawLang);
      }
    }
    if (this.crispText) {
      const numbers = numberingOfMap(baseMap);
      this.paintNodeLabels(ctx, nowMs, theme, root, ordered, hidden, alphaOf, numbers, cull, frame.typeProgress ?? null, trazo, revealFx, revealDefer ? "defer" : "normal");
    }
    /* --- Análisis IA con lente activa (ruta sin caché de pantalla): velo sobre
     * el resto, puentes, nodos de la lente a plena opacidad y aro de acento. --- */
    if (!useScreenCache && analysisLens) {
      this.paintAnalysisLensScene(ctx, nowMs, theme, pal, root, ordered, hidden, cull, cullZoom, analysisLens, analysisBridges, trazo, revealFx, tableroFrame, drawLang);
    }
    /* --- objetos flotantes del mapa (TextArt): SIEMPRE por encima de nodos.
     * En edición con caché de pantalla ya viven en ella; en directo/Presentar/
     * exportaciones se pintan aquí una vez por frame. --- */
    if (!useScreenCache) {
      this.paintMapElements(ctx, map, cull);
    }
    

    {
      let bdEntries: ReadonlyArray<{ nodeId: string; progress: number; alpha?: number }> | null = null;
      if (frame.breakdowns !== undefined && frame.breakdowns !== null) {
        bdEntries = frame.breakdowns;
        this.bdEditAnim = null;
      } else if (this.perfContext === "edit" && frame.selectedId) {
        const selNode = nodeById(map, frame.selectedId);
        const items = nodeBreakdownOf(selNode);
        const count = items ? items.length : 0;
        if (selNode && count > 0) {
          const prevAnim = this.bdEditAnim;
          if (!prevAnim || prevAnim.nodeId !== selNode.id || prevAnim.count !== count) {
            this.bdEditAnim = { nodeId: selNode.id, startAt: nowMs, durationMs: breakdownRevealMs(count, 1), count };
          }
          const anim = this.bdEditAnim!;
          const progress = reduced ? 1 : Math.max(0, Math.min(1, (nowMs - anim.startAt) / Math.max(1, anim.durationMs)));
          bdEntries = [{ nodeId: selNode.id, progress, alpha: 1 }];
        } else {
          this.bdEditAnim = null;
        }
      } else {
        this.bdEditAnim = null;
      }
      if (bdEntries && bdEntries.length > 0) {
        drawBreakdowns(ctx, map, theme, hidden, bdEntries, cull, t, reduced, frame.breakdownEdit ?? null);
      }
    }

    /* --- efectos especiales de revelado (carcasas que se abren sobre los nodos) --- */
    const paintEffectShellOf = (node: EnramadaNode): void => {
      const kind = node.effect;
      if (!kind) return;
      /* LOD ligero en vuelo/zoom lejano: sin cáscaras decorativas de efecto. */
      if (this.liteArt && cullZoom < 1.18) return;
      const liteEff = this.editSavings();
      const scale = liteEff ? 1 : nodeScaleAt(this.rt, node, nowMs);
      if (scale <= 0.02) return;
      const eb = enramadaNodeBox(node, node === root);
      const fr = this.effectFrameAt(node, nowMs);
      /* En modo eco, una vez terminada la apertura y su cola, la cáscara queda en
       * reposo: se omite su adorno para no gastar frames en Presentar/mapas grandes. */
      if (this.lowPower() && fr.progress >= 1 && !(Number.isFinite(fr.elapsedMs) && fr.elapsedMs < fr.durationMs + EFFECT_RESIDUAL_MS)) return;
      /* La cáscara acompaña la pose del nodo (brote: posición + escala + alfa)
       * para que el conjunto nodo+efecto aparezca de una pieza al llegar el nexo. */
      const pose = liteEff ? { px: node.x, py: node.y, alpha: 1, active: false } : this.sproutPoseOf(node, nowMs);
      const posed = scale !== 1 || pose.active;
      if (posed) {
        ctx.save();
        if (pose.active) {
          ctx.translate(pose.px - node.x, pose.py - node.y);
          const ga = typeof ctx.globalAlpha === "number" && Number.isFinite(ctx.globalAlpha) ? ctx.globalAlpha : 1;
          ctx.globalAlpha = ga * pose.alpha;
        }
        if (scale !== 1) {
          ctx.translate(node.x, node.y);
          ctx.scale(scale, scale);
          ctx.translate(-node.x, -node.y);
        }
      }
      /* Nodo-imagen: la foto manda (como en Presentar); el efecto se recorta al
       * anillo exterior de la tarjeta para asomar como marco/halo sin tapar la
       * imagen ni el título, que viven dentro de `eb`. */
      const pictureCard = !!node.picture;
      if (pictureCard) {
        const holePad = 2;
        const holeR = node === root
          ? Math.round(Math.max(16, Math.min(30, Math.min(eb.w, eb.h) * 0.095))) + holePad
          : 20;
        const outerPad = Math.max(280, Math.max(eb.w, eb.h));
        ctx.save();
        clipOutsideRoundRectPath(
          ctx,
          eb.x - outerPad,
          eb.y - outerPad,
          eb.w + outerPad * 2,
          eb.h + outerPad * 2,
          eb.x - holePad,
          eb.y - holePad,
          eb.w + holePad * 2,
          eb.h + holePad * 2,
          holeR,
        );
        drawEffectShell({
          ctx,
          kind,
          x: node.x,
          y: node.y,
          w: eb.w,
          h: eb.h,
          progress: fr.progress,
          elapsedMs: fr.elapsedMs,
          durationMs: fr.durationMs,
          timeMs: t,
          theme,
          reduced,
          seed: enramadaHash(map.seed, node.id),
        });
        ctx.restore();
      } else {
        drawEffectShell({
          ctx,
          kind,
          x: node.x,
          y: node.y,
          w: eb.w,
          h: eb.h,
          progress: fr.progress,
          elapsedMs: fr.elapsedMs,
          durationMs: fr.durationMs,
          timeMs: t,
          theme,
          reduced,
          seed: enramadaHash(map.seed, node.id),
        });
      }
      if (posed) ctx.restore();
    };
    for (const node of ordered) {
      if (!node.effect) continue;
      if (hidden.has(node.id)) continue;
      if (this.dimmed && !this.dimmed.has(node.id)) continue;
      if (!nodeVisible(node)) continue;
      /* El efecto ES del nodo: no existe hasta que su arista entrante llega y
       * el nodo nace (antes se pintaba la cáscara cerrada desde el inicio del
       * paso, tapando un concepto que aún no había llegado). En edición/ahorro
       * (lite) el brote se pinta asentado y la cáscara acompaña al nodo. */
      if (!this.editSavings() && !nodeBornAt(this.rt, node, nowMs)) continue;
      if (trazoNodes) {
        /* Trazo a mano: el revelado ES el dibujo a mano; la cáscara del efecto
         * no se pinta (taparía el contorno y el texto recién escritos). */
        if (trazoNodes[node.id]) continue;
      }
      /* Revelado con arte: la cáscara del activo espera y se pinta con su ítem,
       * después del arte de revelado. */
      if (revealDefer && revealActiveId === node.id) continue;
      if (revealFx && revealFx.nodeId === node.id) {
        /* Linterna/Hormiguero/Pintura: la cáscara espera a que el frente termine de asentar. */
        const spRv = Math.max(0, Math.min(1, Number.isFinite(revealFx.settle) ? revealFx.settle : 0));
        if (!(spRv >= 0.85)) continue;
      }
      paintEffectShellOf(node);
    }

    /* --- hover: pulso por las aristas del nodo bajo el puntero --- */
    const hoverNode = frame.hoverId ? nodeOf(frame.hoverId) : null;
    if (hoverNode && !reduced && !hidden.has(hoverNode.id) && nodeVisible(hoverNode)) {
      const beat = 0.5 + 0.5 * Math.sin(nowMs * 0.007);
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      ctx.lineCap = "round";
      ctx.strokeStyle = `rgba(255,214,140,${(0.1 + 0.1 * beat).toFixed(3)})`;
      ctx.lineWidth = 12;
      const glowEdges = (child: EnramadaNode): void => {
        const parent = child.parentId ? nodeOf(child.parentId) : null;
        if (!parent) return;
        if (hidden.has(child.id)) return;
        if (!edgeVisible(parent, child)) return;
        const link = inheritedLink(child, map);
        if (link === "energy" || link === "bolt") return;
        const prog = trazoEdgeProg(child);
        if (prog <= 0.01) return;
        const pts = edgePathFor(parent, child, link);
        if (!pts || pts.length < 2) return;
        const shown = prog >= 1 ? pts : pts.slice(0, Math.max(2, Math.round(pts.length * prog)));
        for (const run of runsOutsideTableros(shown, 9)) {
          traceSmooth(ctx, run);
          ctx.stroke();
        }
      };
      if (hoverNode.parentId) glowEdges(hoverNode);
      for (const kid of ordered) if (kid.parentId === hoverNode.id) glowEdges(kid);
      ctx.restore();
    }

    /* --- partículas ambientales (polen / luciérnagas) + clima de Savia --- */
    const particleBudget = Math.min(
      140,
      Math.round(ambientBudget * (reduced ? 0.6 : Math.max(0.25, viv.particles)) * particleBudgetScaleFor(this.perfProfile) * (this.lowPower() ? 0.6 : 1) * (this.liteArt ? 0.4 : 1)),
    );
    if (particleBudget > 0 && !this.editSavings()) {
      if (morph) drawParticlesMorph(ctx, map, t, theme, reduced, particleBudget, morph);
      else drawParticles(ctx, map, t, theme, reduced, particleBudget);
    }
    const climateBox: BoxLike = {
      x: (root?.x ?? 800) - 850,
      y: (root?.y ?? 450) - 495,
      w: 1700,
      h: 990,
    };
    if (lifeOn && viv.climate > 0 && lifeWeather !== "brisa" && lifeWeather !== "despejado" && isBoxInViewport(climateBox, cull)) {
      drawLifeClimate(ctx, map, theme, root, t, reduced, viv, lifeWeather);
    }

    /* --- bichos de la enramada: caminan por los nexos visibles, encima de nodos y etiquetas --- */
    if (crittersOn) {
      if (morph) drawCrittersMorph(ctx, map, nowMs, reduced, "top", { rt: this.rt, weather: lifeWeather, dimmed: this.dimmed, theme }, morph);
      else drawCritters(ctx, map, nowMs, reduced, "top", { rt: this.rt, weather: lifeWeather, dimmed: this.dimmed, theme });
    }

    /* --- ondas de «recién movido» (no alteran la geometría) --- */
    if (!reduced) {
      for (const node of ordered) {
        if (hidden.has(node.id)) continue;
        if (!nodeVisible(node)) continue;
        const mp = movePulseAt(this.rt, node.id, nowMs);
        if (mp < 0) continue;
        const box = enramadaNodeBox(node, node === root);
        const grow = 12 + mp * 42;
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        ctx.strokeStyle = theme.accent;
        ctx.globalAlpha = (1 - mp) * (1 - mp) * 0.6;
        ctx.lineWidth = 3.4 * (1 - mp * 0.6);
        if (isPlateStyle(node.style)) {
          roundRectPath(ctx, box.x - grow, box.y - grow, box.w + grow * 2, box.h + grow * 2, 24 + grow * 0.3);
          ctx.stroke();
        } else {
          roundHaloPath(ctx, node.x, node.y, box, grow);
          ctx.stroke();
        }
        ctx.restore();
      }
    }

    /* --- micro-celebración al marcar una tarea como «hecho»: florecer + brillo --- */
    if (!reduced) {
      for (const node of ordered) {
        if (hidden.has(node.id)) continue;
        if (!nodeVisible(node)) continue;
        const cel = celebrationAt(this.rt, node.id, nowMs);
        if (cel < 0) continue;
        const box = enramadaNodeBox(node, node === root);
        const base = node.color ?? theme.accent;
        const e = 1 - (1 - cel) * (1 - cel);
        const fade = (1 - cel) * (1 - cel);
        const seedP = enramadaHash(map.seed, `${node.id}:cel`);
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        /* estallido de luz */
        const R = Math.max(box.w, box.h) * 0.5 + 26 + e * 74;
        const glow = ctx.createRadialGradient(node.x, node.y, 4, node.x, node.y, R);
        glow.addColorStop(0, hexAlpha(theme.textMain, 0.5 * fade));
        glow.addColorStop(0.35, hexAlpha(base, 0.4 * fade));
        glow.addColorStop(1, hexAlpha(base, 0));
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(node.x, node.y, R, 0, TAU);
        ctx.fill();
        /* pétalos que florecen hacia fuera */
        const petals = 10;
        for (let i = 0; i < petals; i++) {
          const a = (i / petals) * TAU + (seedP % 100) / 100;
          const dist = Math.max(box.w, box.h) * 0.42 + e * (46 + (i % 3) * 14);
          const px = node.x + Math.cos(a) * dist;
          const py = node.y + Math.sin(a) * dist * 0.86;
          const pr = 5.2 * (1 - cel * 0.45);
          ctx.save();
          ctx.translate(px, py);
          ctx.rotate(a);
          ctx.globalAlpha = 0.82 * fade;
          ctx.fillStyle = i % 2 === 0 ? theme.flower : base;
          ctx.beginPath();
          ctx.ellipse(0, 0, pr * 1.7, pr * 0.72, 0, 0, TAU);
          ctx.fill();
          ctx.restore();
        }
        /* anillo expansivo + chispas */
        ctx.strokeStyle = hexAlpha(theme.textMain, 0.55 * fade);
        ctx.lineWidth = 2.6 * (1 - cel * 0.5);
        if (isPlateStyle(node.style)) {
          const gr = 10 + e * 30;
          roundRectPath(ctx, box.x - gr, box.y - gr, box.w + gr * 2, box.h + gr * 2, 26);
        } else {
          roundHaloPath(ctx, node.x, node.y, box, 10 + e * 30);
        }
        ctx.stroke();
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * TAU + 0.6 + (seedP % 37) / 37;
          const d = Math.max(box.w, box.h) * 0.5 + 12 + e * (58 + (i % 2) * 22);
          drawGlowDot(ctx, { x: node.x + Math.cos(a) * d, y: node.y + Math.sin(a) * d }, 2.6, theme.textMain, base, fade);
        }
        ctx.restore();
      }
    }

    /* --- badges de plegado (contador de descendientes) --- */
    for (const node of ordered) {
      if (hidden.has(node.id)) continue;
      if (!nodeVisible(node)) continue;
      const badge = enramadaCollapseBadge(map, node, node === root);
      if (!badge) continue;
      const collapsed = node.collapsed === true;
      ctx.save();
      ctx.beginPath();
      ctx.arc(badge.x, badge.y, badge.r, 0, TAU);
      ctx.fillStyle = collapsed ? theme.accent : theme.cardPlate;
      ctx.globalAlpha = collapsed ? 1 : 0.95;
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.lineWidth = 2;
      ctx.strokeStyle = collapsed ? "rgba(0,0,0,0.55)" : theme.accent;
      ctx.stroke();
      if (!collapsed) {
        ctx.strokeStyle = "rgba(255,255,255,0.14)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(badge.x, badge.y, badge.r - 2, 0, TAU);
        ctx.stroke();
      }
      ctx.fillStyle = collapsed ? theme.bgBottom : theme.textMain;
      ctx.font = `800 ${badge.count > 99 ? 10 : 11.5}px ${FONT_STACK}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(badge.count > 99 ? "99+" : String(badge.count), badge.x, badge.y + 0.5);
      ctx.restore();
    }

    /* --- pellizco de cable: anillo cálido en el puntero --- */
    if (
      this.rt.pinchGlow > 0.02
      && frame.pointer?.active
      && !reduced
      && isBoxInViewport({ x: this.rt.pinchX - 40, y: this.rt.pinchY - 40, w: 80, h: 80 }, cull)
    ) {
      const px = this.rt.pinchX, py = this.rt.pinchY;
      const g = Math.max(0, Math.min(1, this.rt.pinchGlow));
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      const ring = ctx.createRadialGradient(px, py, 4, px, py, 34);
      ring.addColorStop(0, `rgba(255,236,190,${(0.22 * g).toFixed(3)})`);
      ring.addColorStop(0.6, `rgba(255,205,120,${(0.14 * g).toFixed(3)})`);
      ring.addColorStop(1, "rgba(255,190,90,0)");
      ctx.fillStyle = ring;
      ctx.beginPath();
      ctx.arc(px, py, 34, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = `rgba(255,224,160,${(0.5 * g).toFixed(3)})`;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(px, py, 16 + (1 - g) * 6, 0, TAU);
      ctx.stroke();
      ctx.restore();
    }

    /* --- ruta raíz → nodo seleccionado: brillo tenue por sus aristas --- */
    const selNode = frame.selectedId ? nodeById(map, frame.selectedId) : null;
    const selVisible = !!selNode && !hidden.has(selNode.id);
    if (selVisible && selNode) {
      const pathNodes: EnramadaNode[] = [];
      let cur: EnramadaNode | null = selNode;
      let hops = 0;
      const seenPath = new Set<string>();
      while (cur && cur.parentId !== null && hops++ <= ordered.length) {
        if (seenPath.has(cur.id)) break;
        seenPath.add(cur.id);
        pathNodes.unshift(cur);
        cur = nodeById(map, cur.parentId);
      }
      if (pathNodes.length > 0) {
        const beat = reduced ? 0.5 : 0.5 + 0.5 * Math.sin(nowMs * 0.005);
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        ctx.strokeStyle = theme.accent;
        ctx.shadowColor = theme.accent;
        for (const child of pathNodes) {
          const parent = child.parentId ? nodeById(map, child.parentId) : null;
          if (!parent || hidden.has(child.id)) continue;
          if (!edgeVisible(parent, child)) continue;
          const prog = trazoEdgeProg(child);
          if (prog <= 0.01) continue;
          const link = inheritedLink(child, map);
          const pts = edgePathPoints(map, this.rt, parent, child, link, t, reduced);
          if (!pts || pts.length < 2) continue;
          const cut = pts.slice(0, Math.max(2, Math.round(pts.length * prog)));
          const runs = runsOutsideTableros(cut, 11);
          if (runs.length === 0) continue;
          for (let pass = 0; pass < 2; pass++) {
            ctx.globalAlpha = pass === 0 ? 0.09 + 0.07 * beat : 0.3 + 0.2 * beat;
            ctx.lineWidth = pass === 0 ? 16 : 5.5;
            ctx.shadowBlur = pass === 0 ? 0 : 14;
            for (const r of runs) {
              traceSmooth(ctx, r);
              ctx.stroke();
            }
          }
        }
        ctx.restore();
      }
    }

    /* --- nexos seleccionados (clic en la línea): resalta sus polilíneas REALES --- */
    const selectedEdgeIds: string[] = [];
    const pushSelectedEdge = (id: string | null | undefined): void => {
      if (typeof id === "string" && id && !selectedEdgeIds.includes(id)) selectedEdgeIds.push(id);
    };
    if (frame.edgeSelectedIds && frame.edgeSelectedIds.length > 0) {
      for (const id of frame.edgeSelectedIds) pushSelectedEdge(id);
    }
    pushSelectedEdge(frame.edgeSelectedId);
    if (selectedEdgeIds.length > 0) {
      const beat = reduced ? 0.5 : 0.5 + 0.5 * Math.sin(nowMs * 0.005);
      for (const selectedEdgeId of selectedEdgeIds) {
        const edgeNode = nodeById(map, selectedEdgeId);
        if (!edgeNode || !edgeNode.parentId || hidden.has(edgeNode.id) || !nodeVisible(edgeNode)) continue;
        const edgeParent = nodeById(map, edgeNode.parentId);
        if (!edgeParent || hidden.has(edgeParent.id)) continue;
        const link = inheritedLink(edgeNode, map);
        const pts = edgePathPoints(map, this.rt, edgeParent, edgeNode, link, t, reduced);
        if (!pts || pts.length < 2) continue;
        const runs = runsOutsideTableros(pts, 11);
        if (runs.length === 0) continue;
        ctx.save();
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        ctx.globalCompositeOperation = "lighter";
        ctx.strokeStyle = theme.accent;
        ctx.globalAlpha = 0.14 + 0.08 * beat;
        ctx.lineWidth = 18;
        for (const r of runs) {
          traceSmooth(ctx, r);
          ctx.stroke();
        }
        ctx.globalAlpha = 0.34 + 0.16 * beat;
        ctx.lineWidth = 7.5;
        for (const r of runs) {
          traceSmooth(ctx, r);
          ctx.stroke();
        }
        ctx.restore();
        ctx.save();
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        ctx.strokeStyle = theme.accent;
        ctx.globalAlpha = 0.92;
        ctx.lineWidth = 2.8;
        ctx.setLineDash([10, 7]);
        ctx.lineDashOffset = reduced ? 0 : -nowMs * 0.02;
        for (const r of runs) {
          traceSmooth(ctx, r);
          ctx.stroke();
        }
        ctx.restore();
      }
    }

    /* --- aristas afectadas por la selección de nodos: halo tenue de alcance --- */
    if (frame.affectedEdgeIds && frame.affectedEdgeIds.length > 0) {
      const beatAff = reduced ? 0.5 : 0.5 + 0.5 * Math.sin(nowMs * 0.005);
      for (const affId of frame.affectedEdgeIds) {
        if (selectedEdgeIds.includes(affId)) continue;
        const affNode = nodeById(map, affId);
        if (!affNode || !affNode.parentId || hidden.has(affNode.id) || !nodeVisible(affNode)) continue;
        const affParent = nodeById(map, affNode.parentId);
        if (!affParent || hidden.has(affParent.id)) continue;
        const affLink = inheritedLink(affNode, map);
        const pts = edgePathPoints(map, this.rt, affParent, affNode, affLink, t, reduced);
        if (!pts || pts.length < 2) continue;
        const runs = runsOutsideTableros(pts, 7);
        if (runs.length === 0) continue;
        ctx.save();
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        ctx.globalCompositeOperation = "lighter";
        ctx.strokeStyle = theme.accent;
        ctx.globalAlpha = 0.1 + 0.06 * beatAff;
        ctx.lineWidth = 9;
        for (const r of runs) {
          traceSmooth(ctx, r);
          ctx.stroke();
        }
        ctx.restore();
      }
    }

    /* --- anillos de hover / selección / multi-selección (halo pulsante) --- */
    const drawRing = (node: EnramadaNode, kind: "hover" | "selected" | "multi", beat: number): void => {
      const box = enramadaNodeBox(node, node === root);
      const grow = kind === "selected" ? 12 + beat * 2.6 : kind === "multi" ? 8.5 + beat * 1.8 : 7 + beat * 3;
      const ringShape = (g: number): void => {
        if (isPlateStyle(node.style)) {
          roundRectPath(ctx, box.x - g, box.y - g, box.w + g * 2, box.h + g * 2, 24);
        } else {
          roundHaloPath(ctx, node.x, node.y, box, g);
        }
      };
      ctx.save();
      if (kind === "selected") {
        /* halo exterior ancho y suave */
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        ctx.globalAlpha = 0.12 + 0.12 * beat;
        ctx.strokeStyle = theme.accent;
        ctx.lineWidth = 14;
        ringShape(grow + 4);
        ctx.stroke();
        ctx.restore();
        ctx.strokeStyle = theme.accent;
        ctx.shadowColor = theme.accent;
        ctx.shadowBlur = 16 + beat * 10;
        ctx.lineWidth = 3.2;
        ringShape(grow);
        ctx.stroke();
        if (!isPlateStyle(node.style)) {
          ctx.setLineDash([9, 8]);
          ctx.lineDashOffset = reduced ? 0 : -nowMs * 0.02;
          ctx.lineWidth = 2.2;
          ringShape(grow + 9);
          ctx.stroke();
        }
      } else if (kind === "multi") {
        /* miembro de la selección múltiple: halo más ligero que el foco */
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        ctx.globalAlpha = 0.09 + 0.08 * beat;
        ctx.strokeStyle = theme.accent;
        ctx.lineWidth = 10;
        ringShape(grow + 3);
        ctx.stroke();
        ctx.restore();
        ctx.strokeStyle = theme.accent;
        ctx.shadowColor = theme.accent;
        ctx.shadowBlur = 9 + beat * 5;
        ctx.lineWidth = 2.4;
        ringShape(grow);
        ctx.stroke();
      } else {
        ctx.strokeStyle = `rgba(255,214,140,${(0.32 + 0.34 * beat).toFixed(3)})`;
        ctx.lineWidth = 2.2;
        ctx.shadowColor = "rgba(255,190,90,0.85)";
        ctx.shadowBlur = 10;
        ringShape(grow);
        ctx.stroke();
      }
      ctx.restore();
    };
    if (hoverNode && frame.hoverId !== frame.selectedId && !hidden.has(hoverNode.id) && nodeVisible(hoverNode)) {
      drawRing(hoverNode, "hover", 0.5 + 0.5 * Math.sin(nowMs * 0.006));
    }
    if (selNode && selVisible && nodeVisible(selNode)) {
      const selBeat = reduced ? 0.5 : 0.5 + 0.5 * Math.sin(nowMs * 0.005);
      drawRing(selNode, "selected", selBeat);
    }
    /* Selección múltiple: aro secundario en cada id extra (el foco ya tiene el suyo). */
    if (frame.selectedIds && frame.selectedIds.length > 0) {
      const multiBeat = reduced ? 0.5 : 0.5 + 0.5 * Math.sin(nowMs * 0.005);
      for (const sid of frame.selectedIds) {
        if (sid === frame.selectedId) continue;
        const mn = nodeById(map, sid);
        if (mn && !hidden.has(mn.id) && nodeVisible(mn)) drawRing(mn, "multi", multiBeat);
      }
    }

    /* --- destino de reparentar (arrastrar un nodo sobre otro; en Libre) ---
     * En modo «hijo» ordenado se sustituye por el halo + chip de más abajo. */
    const dropNode = frame.dropTargetId ? nodeById(map, frame.dropTargetId) : null;
    if (dropNode && frame.dropMode !== "child" && !hidden.has(dropNode.id) && dropNode.id !== frame.draggingId && dropNode.id !== frame.selectedId && nodeVisible(dropNode)) {
      const box = enramadaNodeBox(dropNode, dropNode === root);
      const pulse = reduced ? 0.5 : 0.5 + 0.5 * Math.sin(nowMs * 0.008);
      const growD = 10 + pulse * 3;
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      ctx.globalAlpha = 0.1 + 0.1 * pulse;
      ctx.fillStyle = theme.accent;
      if (isPlateStyle(dropNode.style)) {
        roundRectPath(ctx, box.x - 5, box.y - 5, box.w + 10, box.h + 10, 24);
      } else {
        roundHaloPath(ctx, dropNode.x, dropNode.y, box, 6);
      }
      ctx.fill();
      ctx.restore();
      ctx.save();
      ctx.strokeStyle = theme.accent;
      ctx.shadowColor = theme.accent;
      ctx.shadowBlur = 18;
      ctx.lineWidth = 4;
      ctx.setLineDash([10, 7]);
      ctx.lineDashOffset = reduced ? 0 : -nowMs * 0.03;
      if (isPlateStyle(dropNode.style)) {
        roundRectPath(ctx, box.x - growD, box.y - growD, box.w + growD * 2, box.h + growD * 2, 26);
      } else {
        roundHaloPath(ctx, dropNode.x, dropNode.y, box, growD);
      }
      ctx.stroke();
      ctx.restore();
    }

    /* --- modo «hacer hijo» (Ordenado, banda central): halo de acento en el
     * padre destino (por fuera de su caja, sin tapar el nodo) + chip
     * «Hijo de <título>»; el fantasma marca la caja exacta del nuevo hijo. --- */
    const childDrop = frame.dropMode === "child";
    const dropParent = childDrop && frame.dropParentId ? nodeById(map, frame.dropParentId) : null;
    if (dropParent && !hidden.has(dropParent.id) && dropParent.id !== frame.draggingId && nodeVisible(dropParent)) {
      const pBox = enramadaNodeBox(dropParent, dropParent === root);
      const pPulse = reduced ? 0.5 : 0.5 + 0.5 * Math.sin(nowMs * 0.007);
      const pGrow = 8 + pPulse * 3;
      const pHalo = (g: number): void => {
        if (isPlateStyle(dropParent.style)) {
          roundRectPath(ctx, pBox.x - g, pBox.y - g, pBox.w + g * 2, pBox.h + g * 2, 26);
        } else {
          roundHaloPath(ctx, dropParent.x, dropParent.y, pBox, g);
        }
      };
      ctx.save();
      /* Halo ancho aditivo por fuera de la caja: no tapa el nodo. */
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      ctx.globalAlpha = 0.16 + 0.12 * pPulse;
      ctx.strokeStyle = theme.accent;
      ctx.lineWidth = 16;
      pHalo(pGrow + 5);
      ctx.stroke();
      ctx.restore();
      /* Aro sólido con brillo (distinto del fantasma punteado y de la línea). */
      ctx.strokeStyle = theme.accent;
      ctx.shadowColor = theme.accent;
      ctx.shadowBlur = 18 + pPulse * 8;
      ctx.lineWidth = 3.6;
      pHalo(pGrow);
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.globalAlpha = 0.6;
      ctx.strokeStyle = theme.textMain;
      ctx.lineWidth = 1.4;
      pHalo(pGrow + 5);
      ctx.stroke();
      ctx.restore();

      /* Chip «Hijo de <título>» sobre la parte superior del padre; si choca
       * con la píldora del número del fantasma, sube por encima de ella. */
      const pTitle = String(dropParent.title ?? "").replace(/\s+/g, " ").trim() || "…";
      const chipText = `Hijo de ${pTitle}`;
      const chipFont = `700 13px ${FONT_STACK}`;
      const chipH = 24;
      const chipMaxTextW = 260;
      ctx.save();
      ctx.font = chipFont;
      const chipW = Math.max(40, Math.min(chipMaxTextW, ctx.measureText(chipText).width) + 24);
      ctx.restore();
      let chipCy = pBox.y - pGrow - 16;
      const gGhostForChip = frame.dropGhost;
      if (gGhostForChip) {
        const gLabTxt = typeof gGhostForChip.label === "string" ? gGhostForChip.label.trim() : "";
        if (gLabTxt) {
          const gLabCy = gGhostForChip.y - Math.max(8, gGhostForChip.h) / 2 - 20;
          const nearX = Math.abs(gGhostForChip.x - dropParent.x) < (chipW + 56) / 2 + 4;
          const nearY = Math.abs(chipCy - gLabCy) < (chipH + 20) / 2 + 4;
          if (nearX && nearY) chipCy = gLabCy - (chipH + 20) / 2 - 4;
        }
      }
      drawDropPill(ctx, chipText, dropParent.x, chipCy, {
        font: chipFont,
        height: chipH,
        accent: theme.accent,
        textColor: theme.textMain,
        padX: 12,
        minW: 40,
        glow: 14,
        lineWidth: 1.8,
        maxTextW: chipMaxTextW,
      });
    }

    /* --- fantasma de inserción ordenada (arrastre en modo Ordenado): marca la
     * caja exacta donde el layout recolocará el nodo al soltar, con un conector
     * punteado al padre destino. --- */
    const dropGhost = frame.dropGhost;
    if (dropGhost) {
      const gpulse = reduced ? 0.5 : 0.5 + 0.5 * Math.sin(nowMs * 0.006);
      const gx = dropGhost.x;
      const gy = dropGhost.y;
      const gw = Math.max(8, dropGhost.w);
      const gh = Math.max(8, dropGhost.h);
      const traceGhost = (grow: number): void => {
        if (dropGhost.shape === "plate") {
          roundRectPath(ctx, gx - gw / 2 - grow, gy - gh / 2 - grow, gw + grow * 2, gh + grow * 2, 22);
        } else {
          ctx.beginPath();
          ctx.arc(gx, gy, gw / 2 + grow, 0, TAU);
        }
      };
      ctx.save();
      /* Conector punteado al padre destino. */
      const gTarget = frame.dropTargetId ? nodeById(map, frame.dropTargetId) : null;
      if (gTarget) {
        ctx.save();
        ctx.globalAlpha = 0.32;
        ctx.strokeStyle = theme.accent;
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 7]);
        ctx.lineDashOffset = reduced ? 0 : -nowMs * 0.03;
        ctx.beginPath();
        ctx.moveTo(gTarget.x, gTarget.y);
        ctx.lineTo(gx, gy);
        ctx.stroke();
        ctx.restore();
      }
      /* Relleno translúcido + contorno punteado pulsante. */
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      ctx.globalAlpha = 0.12 + 0.08 * gpulse;
      ctx.fillStyle = theme.accent;
      traceGhost(0);
      ctx.fill();
      ctx.restore();
      ctx.save();
      ctx.strokeStyle = theme.accent;
      ctx.shadowColor = theme.accent;
      ctx.shadowBlur = 16;
      ctx.lineWidth = 2.4;
      ctx.setLineDash([9, 6]);
      ctx.lineDashOffset = reduced ? 0 : -nowMs * 0.035;
      traceGhost(4 + gpulse * 2);
      ctx.stroke();
      ctx.restore();
      /* Cruz central tenue: «caerá aquí». */
      ctx.save();
      ctx.globalAlpha = 0.85;
      ctx.strokeStyle = theme.textMain;
      ctx.shadowColor = theme.textMain;
      ctx.shadowBlur = 8;
      ctx.lineWidth = 2.2;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(gx - 8, gy);
      ctx.lineTo(gx + 8, gy);
      ctx.moveTo(gx, gy - 8);
      ctx.lineTo(gx, gy + 8);
      ctx.stroke();
      ctx.restore();
      /* Número destino del nodo al renumerar su sector (píldora sobre la caja). */
      const gLabel = typeof dropGhost.label === "string" ? dropGhost.label.trim() : "";
      if (gLabel) {
        drawDropPill(ctx, gLabel, gx, gy - gh / 2 - 20, {
          font: `800 13px ${FONT_STACK}`,
          height: 20,
          accent: theme.accent,
          textColor: theme.textMain,
        });
      }
      ctx.restore();
    }

    /* --- línea de inserción ordenada (arrastre entre filas): marca el hueco
     * exacto donde caerá el nodo/bloque, con puntos en los extremos. En modo
     * «hacer hijo» no se pinta (el halo + chip + fantasma llevan el feedback). --- */
    const dropLine = childDrop ? null : frame.dropLine;
    if (dropLine) {
      const lpulse = reduced ? 0.75 : 0.65 + 0.35 * Math.sin(nowMs * 0.007);
      ctx.save();
      ctx.lineCap = "round";
      ctx.strokeStyle = theme.accent;
      ctx.shadowColor = theme.accent;
      ctx.shadowBlur = 14;
      ctx.globalAlpha = 0.9;
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(dropLine.x1, dropLine.y1);
      ctx.lineTo(dropLine.x2, dropLine.y2);
      ctx.stroke();
      ctx.shadowBlur = 8;
      ctx.fillStyle = theme.accent;
      for (const [px, py] of [[dropLine.x1, dropLine.y1], [dropLine.x2, dropLine.y2]] as Array<[number, number]>) {
        ctx.beginPath();
        ctx.arc(px, py, 4.2 + lpulse * 1.4, 0, TAU);
        ctx.fill();
      }
      ctx.restore();
    }

    /* --- foco (recorrido guiado): luz suave tipo foco, calculada por gradientes
     * (caída gaussiana aproximada por píxel) sobre nodo, rama real y padre.
     * Sin huecos recortados: velo uniforme suave (resto ~60 % de brillo) +
     * halos cálidos aditivos + estela gaussiana que sigue el trazado del nexo
     * y acompaña su crecimiento; crossfade entre paso anterior y actual. --- */
    if (frame.focusId && frame.dimOthers) {
      const focus = nodeById(map, frame.focusId);
      if (focus) {
        const fc = focusTonePalette(this.focusTone, theme.accent);
        const box = enramadaNodeBox(focus, focus === root);
        const R = focus.smartArt || focus.tablero || focus.picture ? Math.hypot(box.w, box.h) / 2 + 26 : Math.hypot(box.w, box.h) / 2 + 36;
        const parent = focus.parentId ? nodeById(map, focus.parentId) : null;
        let pR = 0;
        let trail: Point[] | null = null;
        let parentLight: FocusLightSnap["parent"] = null;
        if (parent && parent.id !== focus.id) {
          const pBox = enramadaNodeBox(parent, parent === root);
          pR = parent.smartArt || parent.tablero || parent.picture ? Math.hypot(pBox.w, pBox.h) / 2 + 22 : Math.hypot(pBox.w, pBox.h) / 2 + 30;
          const link = inheritedLink(focus, map);
          const pts = edgePathPoints(map, this.rt, parent, focus, link, nowMs, reduced);
          trail = pts && pts.length >= 2 ? pts : [{ x: parent.x, y: parent.y }, { x: focus.x, y: focus.y }];
          parentLight = { x: parent.x, y: parent.y, pR };
        }
        const trailW = Math.max(46, Math.min(122, Math.min(box.w, box.h) * 0.72 + 34));
        const curSnap: FocusLightSnap = { x: focus.x, y: focus.y, R, trailW, parent: parentLight, trail };
        if (this.focusFxId !== focus.id) {
          this.focusFxPrev = this.focusFxCur;
          this.focusFxId = focus.id;
          this.focusFxSince = nowMs;
        }
        this.focusFxCur = curSnap;
        const rawOpen = reduced ? 1 : clamp((nowMs - this.focusFxSince) / 620, 0, 1);
        const open = smoothFocusOpen(rawOpen);
        const pulse = reduced ? 0.5 : 0.5 + 0.5 * Math.sin(t * 0.0022);
        const x0 = cam ? cam.x - frame.width / (2 * cam.zoom) - 40 : -40;
        const y0 = cam ? cam.y - frame.height / (2 * cam.zoom) - 40 : -40;
        const x1 = cam ? cam.x + frame.width / (2 * cam.zoom) + 40 : worldW + 40;
        const y1 = cam ? cam.y + frame.height / (2 * cam.zoom) + 40 : worldH + 40;
        ctx.save();
        /* Velo base tenue neutro (resto ~62–72 % de brillo, legible) + viñeta perimetral suave. */
        ctx.fillStyle = focusRgb(fc.veil, 0.28);
        ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
        const vcx = (x0 + x1) / 2;
        const vcy = (y0 + y1) / 2;
        const vr = Math.hypot(x1 - x0, y1 - y0) / 2;
        const vg = ctx.createRadialGradient(vcx, vcy, vr * 0.22, vcx, vcy, vr);
        vg.addColorStop(0, focusRgb(fc.veil, 0));
        vg.addColorStop(0.62, focusRgb(fc.veil, 0.03));
        vg.addColorStop(1, focusRgb(fc.veil, 0.10));
        ctx.fillStyle = vg;
        ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
        /* Luz del paso anterior saliendo en crossfade (sin cortes). */
        if (this.focusFxPrev && rawOpen < 1 && !reduced) paintFocusLight(ctx, this.focusFxPrev, 1 - open, pulse, fc);
        /* Luz actual: la estela sigue el progreso real de crecimiento de la rama. */
        const prog = parentLight ? (reduced ? 1 : trazoEdgeProg(focus)) : 1;
        const litTrail = trail && prog < 0.999 ? partialPolyline(trail, prog) : trail;
        paintFocusLight(ctx, { ...curSnap, trail: litTrail }, open, pulse, fc);
        /* Aro del nodo enfocado con el tono activo (respiración lenta). */
        const ringOpen = 0.35 + 0.65 * open;
        ctx.strokeStyle = focusRgb(fc.ring, (0.38 + 0.18 * pulse) * ringOpen);
        ctx.lineWidth = 2;
        ctx.shadowColor = focusRgb(fc.shadow, 0.5);
        ctx.shadowBlur = 13 + 4 * pulse;
        if (isPlateStyle(focus.style) || focus.smartArt || focus.tablero || focus.picture) {
          roundRectPath(ctx, box.x - 12, box.y - 12, box.w + 24, box.h + 24, focus.smartArt || focus.tablero || focus.picture ? 24 : 26);
          ctx.stroke();
        } else {
          roundHaloPath(ctx, focus.x, focus.y, box, 14 + pulse * 3);
          ctx.stroke();
        }
        ctx.restore();
      }
    } else if (this.focusFxId !== null) {
      this.focusFxId = null;
      this.focusFxCur = null;
      this.focusFxPrev = null;
    }
    /* Trazo a mano: la mano con rotulador sigue la punta del trazo (encima de
     * todo el mapa; tamaño constante en pantalla dividiendo por el zoom). */
    if (trazoNodes) {
      this.paintTrazoHand(ctx, theme, root, ordered, hidden, cullZoom, cam, trazoNodes, numberingOfMap(baseMap));
    }
    ctx.restore();
    /* Linterna / Hormiguero / Pintura: velo de oscuridad/papel con agujeros,
     * frente de luz o brasa y pinceladas. Se pinta al final, en espacio de pantalla
     * (ctx ya en transform base). */
    if (revealArtOn && revealFx) {
      try {
        const geomNodes: RevealArtNode[] = [];
        for (const n of ordered) {
          if (hidden.has(n.id)) continue;
          const parent = n.parentId ? nodeOf(n.parentId) : null;
          let path: RevealArtPoint[] | null = null;
          if (parent) {
            const linkN = inheritedLink(n, map);
            const pts = edgePathFor(parent, n, linkN);
            path = pts && pts.length >= 2
              ? pts.map((p) => ({ x: p.x, y: p.y }))
              : [{ x: parent.x, y: parent.y }, { x: n.x, y: n.y }];
          }
          const b = enramadaNodeBox(n, n === root);
          geomNodes.push({
            id: n.id,
            x: n.x,
            y: n.y,
            boxX: b.x,
            boxY: b.y,
            boxW: b.w,
            boxH: b.h,
            parentId: parent ? parent.id : null,
            path,
            root: n === root,
            revealed: revealFx.nodeId !== n.id,
          });
        }
        paintRevealArt(ctx, {
          mode: revealFx.mode,
          width: frame.width,
          height: frame.height,
          dpr: typeof frame.layerDpr === "number" && frame.layerDpr > 0 ? frame.layerDpr : dpr,
          camera: (() => {
            const rz = cam && Number.isFinite(cam.zoom) && cam.zoom > 0 ? cam.zoom : 1;
            return {
              x: cam && Number.isFinite(cam.x) ? cam.x : frame.width / (2 * rz),
              y: cam && Number.isFinite(cam.y) ? cam.y : frame.height / (2 * rz),
              zoom: rz,
            };
          })(),
          nodes: geomNodes,
          activeId: revealActiveId,
          originId: revealFx.originId ?? null,
          prevFocusId: revealFx.prevFocusId ?? null,
          front: revealFx.front,
          settle: revealFx.settle,
          returnFrac: revealFx.returnFrac ?? 1,
          timeMs: revealFx.timeMs ?? nowMs,
          seed: revealFx.seed ?? map.seed ?? 1,
          theme: {
            accent: theme.accent,
            accent2: (theme as unknown as { accent2?: string }).accent2,
            bgTop: theme.bgTop,
            bgMid: theme.bgMid,
            bgBottom: theme.bgBottom,
            textMain: theme.textMain,
          },
          focusId: revealFx.focusId ?? frame.focusId ?? null,
        });
      } catch {
        // el arte de revelado nunca rompe el dibujo
      }
      /* Orden «efecto → ítem»: el nodo activo (y su etiqueta, decoración y
       * cáscara de efecto) se pinta DESPUÉS del arte de revelado, encima del velo,
       * las llamas o las pinceladas; así el texto queda siempre limpio. */
      const activeNode = revealActiveId ? nodeById(map, revealActiveId) : null;
      if (activeNode && !hidden.has(activeNode.id) && nodeVisible(activeNode)) {
        const settleA = Math.max(0, Math.min(1, Number.isFinite(revealFx.settle) ? revealFx.settle : 0));
        if (settleA > 0) {
          ctx.save();
          if (cam) {
            ctx.translate(frame.width / 2, frame.height / 2);
            ctx.scale(cam.zoom, cam.zoom);
            ctx.translate(-cam.x, -cam.y);
          }
          const activeList = [activeNode];
          const numbers = numberingOfMap(baseMap);
          this.paintNodes(ctx, nowMs, theme, pal, root, activeList, hidden, alphaOf, numbers, cull, trazo, revealFx, "activeOnly", null, tableroFrame, drawLang);
          if (this.crispText) {
            this.paintNodeLabels(ctx, nowMs, theme, root, activeList, hidden, alphaOf, numbers, cull, frame.typeProgress ?? null, trazo, revealFx, "activeOnly");
          }
          if (
            activeNode.effect
            && settleA >= 0.85
            && !(this.dimmed && !this.dimmed.has(activeNode.id))
            && nodeBornAt(this.rt, activeNode, nowMs)
            && !(trazoNodes && trazoNodes[activeNode.id])
          ) {
            paintEffectShellOf(activeNode);
          }
          ctx.restore();
        }
      }
    }
    


    const lookId = cleanLook(frame.look ?? "normal");
    if (isLookFx(lookId) && !this.editSavings()) {
      try {
        frame.beforeLook?.(ctx);
        applyLook(ctx, lookId, {
          width: frame.width,
          height: frame.height,
          dpr,
          timeMs: nowMs,
          seed: map.seed ?? 1,
          animate: !reduced,
          paper: frame.lookPaper === true,
          theme: {
            accent: theme.accent,
            accent2: (theme as unknown as { accent2?: string }).accent2,
            bgTop: theme.bgTop,
            bgMid: theme.bgMid,
            bgBottom: theme.bgBottom,
            textMain: theme.textMain,
          },
        });
      } catch {
        // el look nunca rompe el dibujo
      }
    }
    if (tCost0 > 0) this.noteDrawCost(performance.now() - tCost0);
  }
}

interface FocusLightSnap {
  x: number;
  y: number;
  R: number;
  trailW: number;
  parent: { x: number; y: number; pR: number } | null;
  trail: Point[] | null;
}

/** Smoothstep quíntico (apertura y crossfade de la luz de foco). */
function smoothFocusOpen(u: number): number {
  const x = clamp(u, 0, 1);
  return x * x * x * (x * (x * 6 - 15) + 10);
}

/** Recorta una polilínea a la fracción de longitud `p` (estela que sigue el brote). */
function partialPolyline(pts: Point[], p: number): Point[] {
  if (p >= 0.999) return pts;
  if (p <= 0 || pts.length < 2) return [];
  let total = 0;
  const segs: number[] = [];
  for (let i = 1; i < pts.length; i++) {
    const d = Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
    segs.push(d);
    total += d;
  }
  if (total <= 1e-6) return pts.slice(0, 2);
  const target = total * p;
  let acc = 0;
  const out: Point[] = [pts[0]];
  for (let i = 1; i < pts.length; i++) {
    const d = segs[i - 1];
    if (acc + d <= target + 1e-6) {
      out.push(pts[i]);
      acc += d;
      if (acc >= target - 1e-6) break;
    } else {
      const f = (target - acc) / Math.max(1e-6, d);
      const a = pts[i - 1];
      const b = pts[i];
      out.push({ x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f });
      break;
    }
  }
  return out.length >= 2 ? out : out.length === 1 ? [out[0], out[0]] : [];
}

/**
 * Pinta el haz de luz del foco en modo aditivo (`lighter`): halo principal
 * cálido con caída radial gaussiana aproximada, núcleo suave, halo del padre
 * y estela gaussiana de varios pasos a lo largo de la polilínea real de la
 * rama. Todo son gradientes por píxel (sin bordes recortados de vector).
 */
function paintFocusLight(
  ctx: CanvasRenderingContext2D,
  snap: FocusLightSnap,
  alpha: number,
  pulse: number,
  fc: FocusLightColors,
): void {
  if (!(alpha > 0.003)) return;
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  /* Halo principal del nodo hijo: translúcido y sesgado al borde (deja limpio el
   * interior de la tarjeta para que el texto no se lave). */
  const haloR = snap.R * (1.62 + 0.06 * pulse);
  const a0 = (0.17 + 0.028 * pulse) * alpha;
  const g = ctx.createRadialGradient(snap.x, snap.y, 0, snap.x, snap.y, Math.max(1, haloR));
  g.addColorStop(0, focusRgb(fc.top, a0 * 0.16));
  g.addColorStop(0.34, focusRgb(fc.mid, a0 * 0.3));
  g.addColorStop(0.56, focusRgb(fc.main, a0 * 0.92));
  g.addColorStop(0.78, focusRgb(fc.low, a0 * 0.34));
  g.addColorStop(1, focusRgb(fc.edge, 0));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(snap.x, snap.y, Math.max(1, haloR), 0, TAU);
  ctx.fill();
  /* Núcleo apenas perceptible: sin velo claro sobre el contenido. */
  const coreR = Math.max(26, snap.R * 0.5);
  const ac = (0.028 + 0.006 * pulse) * alpha;
  const cg = ctx.createRadialGradient(snap.x, snap.y, 0, snap.x, snap.y, coreR);
  cg.addColorStop(0, focusRgb(fc.top, ac));
  cg.addColorStop(1, focusRgb(fc.top, 0));
  ctx.fillStyle = cg;
  ctx.beginPath();
  ctx.arc(snap.x, snap.y, coreR, 0, TAU);
  ctx.fill();
  /* Halo del padre (tenue y también sesgado al borde). */
  if (snap.parent) {
    const pp = snap.parent;
    const pr = Math.max(1, pp.pR * (1.72 + 0.05 * pulse));
    const ap = (0.095 + 0.018 * pulse) * alpha;
    const pg = ctx.createRadialGradient(pp.x, pp.y, 0, pp.x, pp.y, pr);
    pg.addColorStop(0, focusRgb(fc.top, ap * 0.22));
    pg.addColorStop(0.5, focusRgb(fc.mid, ap * 0.4));
    pg.addColorStop(0.72, focusRgb(fc.main, ap * 0.92));
    pg.addColorStop(1, focusRgb(fc.low, 0));
    ctx.fillStyle = pg;
    ctx.beginPath();
    ctx.arc(pp.x, pp.y, pr, 0, TAU);
    ctx.fill();
  }
  /* Estela gaussiana a lo largo de la rama: sellos radiales suaves y densos
   * (suma aditiva ≈ campana continua por píxel, sin bandas ni trazos duros). */
  if (snap.trail && snap.trail.length >= 2) {
    const pts = snap.trail;
    const rad = Math.max(1, snap.trailW * (1.25 + 0.05 * pulse));
    const stepLen = Math.max(4, rad * 0.16);
    const a0 = (0.026 + 0.006 * pulse) * alpha;
    const stamp = (x: number, y: number): void => {
      const g2 = ctx.createRadialGradient(x, y, 0, x, y, rad);
      g2.addColorStop(0, focusRgb(fc.top, a0));
      g2.addColorStop(0.36, focusRgb(fc.mid, a0 * 0.58));
      g2.addColorStop(0.7, focusRgb(fc.low, a0 * 0.2));
      g2.addColorStop(1, focusRgb(fc.edge, 0));
      ctx.fillStyle = g2;
      ctx.beginPath();
      ctx.arc(x, y, rad, 0, TAU);
      ctx.fill();
    };
    stamp(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1];
      const b = pts[i];
      const d = Math.hypot(b.x - a.x, b.y - a.y);
      if (d <= 1e-4) continue;
      const n = Math.max(1, Math.round(d / stepLen));
      for (let k = 1; k <= n; k++) {
        const f = k / n;
        stamp(a.x + (b.x - a.x) * f, a.y + (b.y - a.y) * f);
      }
    }
  }
  ctx.restore();
}


/** Crea un renderer listo para usar (azúcar para capa, present y arnés). */
export function createEnramadaRenderer(map: EnramadaMap, opts: RuntimeOptions = {}): EnramadaRenderer {
  return new EnramadaRenderer(map, opts);
}

/* ------------------------------------------------------------------ */
/* Miniaturas de formato (FormatGlyph): nexo, trazado, tema, fondo y   */
/* estilo del nodo. Reutilizan el arte REAL del renderer en un lienzo  */
/* pequeño, en un fotograma fijo (deterministas, sin NaN, sin DOM).    */
/* ------------------------------------------------------------------ */

/** Tema por nombre u objeto; desconocido → neón. */
function thumbTheme(theme?: EnramadaTheme | EnramadaThemeName | string | null): EnramadaTheme {
  if (typeof theme === "string") return enramadaThemeOf(theme);
  if (theme && typeof theme === "object" && typeof (theme as EnramadaTheme).bgTop === "string") {
    return theme as EnramadaTheme;
  }
  return ENRAMADA_NEON;
}

/** Catenaria corta para la miniatura del cable (el cable real usa física). */
function thumbCablePath(a: Point, b: Point, samples = 18): Point[] {
  const sag = clamp(Math.hypot(b.x - a.x, b.y - a.y) * 0.18, 5, 14);
  const out: Point[] = [];
  for (let i = 0; i <= samples; i++) {
    const t = i / samples;
    out.push({ x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t) + sag * 4 * t * (1 - t) });
  }
  return out;
}

/** Polilínea natural de cada nexo (misma que `edgePathPoints` en modo auto). */
function thumbLinkPath(link: EnramadaLink, a: Point, b: Point, seed: number, timeMs: number, reduced: boolean): Point[] {
  if (link === "trunk") return trunkPath(a, b, seed, { samples: 24 });
  if (link === "cable") return thumbCablePath(a, b, 18);
  if (link === "energy") return energyPath(a, b, seed, 20);
  if (link === "vine") return vinePath(a, b, seed, 18);
  if (link === "ribbon") return ribbonPath(a, b, seed, reduced ? 0 : timeMs, reduced, 20);
  if (link === "chain") return chainPath(a, b, 22);
  if (link === "bolt") return boltPath(a, b, seed, 12);
  if (link === "tentacle") return tentaclePath(a, b, seed, reduced ? 0 : timeMs, reduced, 20);
  if (link === "coral") return coralPath(a, b, seed, 18);
  if (link === "nerve") return nervePath(a, b, seed, 18);
  if (link === "bark" || link === "liana" || link === "neon" || link === "crystal") {
    return branchCurve(a, b, seed, link);
  }
  if (link === "estela") return routePath(a, b, "curve", seed);
  if (link === "articulado") return mechLinkPath(a, b, seed, 24);
  if (link === "snake") return snakeLinkPath(a, b, seed, reduced ? 0 : timeMs, reduced, 20);
  if (link === "transformer") return transformerLinkPath(a, b, seed, reduced ? 0 : timeMs, reduced, 20);
  if (link === "pellets") return pelletsLinkPath(a, b, seed, reduced ? 0 : timeMs, reduced, 20);
  return spinePath(a, b, seed, 18);
}

/**
 * Miniatura del NEXO real entre dos puntos (los 11 nexos): pinta el arte del
 * nexo con la paleta del tema sobre una polilínea natural, con el mismo motor
 * que los trazados explícitos (`drawRoutedEdge`). Determinista y acotada.
 */
export function renderLinkThumb(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  link: EnramadaLink,
  theme?: EnramadaTheme | EnramadaThemeName | string | null,
  timeMs = 0,
  seed = 1,
  reduced = false,
): void {
  if (!ctx || !(Number.isFinite(w) && Number.isFinite(h) && w > 0 && h > 0)) return;
  const th = thumbTheme(theme);
  const lk: EnramadaLink = isEnramadaLink(link) ? link : "trunk";
  const t = Number.isFinite(timeMs) ? timeMs : 0;
  const sd = (Number.isFinite(seed) ? Math.abs(Math.floor(seed)) : 1) >>> 0;
  const red = reduced === true;
  const LW = 54;
  const LH = 32;
  const k = Math.min(w / LW, h / LH);
  ctx.save();
  ctx.translate((w - LW * k) / 2, (h - LH * k) / 2);
  ctx.scale(k, k);
  const a: Point = { x: 9, y: 15 };
  const b: Point = { x: 45, y: 15 };
  const pts = thumbLinkPath(lk, a, b, sd, t, red);
  /* El rayo conserva sus quiebres (trazo recto); el resto, trazo suave. */
  const traceRoute: EnramadaRoute = lk === "bolt" ? "zigzag" : "curve";
  drawRoutedEdge(ctx, pts, traceRoute, lk, sd, 1, t, th, red, 0.5, 1, -1, 1, 1, 0.55);
  ctx.restore();
}

/**
 * Miniatura del TRAZADO (routePath) entre dos puntos, pintada con el acento
 * del tema sobre una guía recta tenue. `auto` muestra el trazado natural del
 * nexo `link` (o una curva suave si no se indica).
 */
export function renderRouteThumb(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  route: EnramadaRoute,
  theme?: EnramadaTheme | EnramadaThemeName | string | null,
  link?: EnramadaLink | null,
  timeMs = 0,
  seed = 17,
  reduced = false,
): void {
  if (!ctx || !(Number.isFinite(w) && Number.isFinite(h) && w > 0 && h > 0)) return;
  const th = thumbTheme(theme);
  const r: EnramadaRoute = route === "auto" || isEnramadaRoute(route) ? route : "auto";
  const lk: EnramadaLink = link && isEnramadaLink(link) ? link : "trunk";
  const t = Number.isFinite(timeMs) ? timeMs : 0;
  const sd = (Number.isFinite(seed) ? Math.abs(Math.floor(seed)) : 17) >>> 0;
  const red = reduced === true;
  const LW = 54;
  const LH = 30;
  const k = Math.min(w / LW, h / LH);
  ctx.save();
  ctx.translate((w - LW * k) / 2, (h - LH * k) / 2);
  ctx.scale(k, k);
  const a: Point = { x: 8, y: 15 };
  const b: Point = { x: 46, y: 15 };
  const pts = r === "auto" ? thumbLinkPath(lk, a, b, sd, t, red) : routePath(a, b, r, sd);
  /* auto sigue el trazado natural del nexo: el rayo mantiene sus quiebres. */
  const smooth = r === "curve" || (r === "auto" && lk !== "bolt");
  /* guía recta tenue (referencia de la desviación del trazado) */
  ctx.save();
  ctx.lineCap = "round";
  ctx.strokeStyle = th.textMain;
  ctx.globalAlpha = 0.2;
  ctx.lineWidth = 1;
  ctx.setLineDash([2, 3.5]);
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.stroke();
  ctx.restore();
  /* trazado real en el acento del tema */
  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.shadowColor = th.accent;
  ctx.shadowBlur = 5;
  ctx.strokeStyle = r === "auto" ? th.textMain : th.accent;
  ctx.lineWidth = r === "auto" ? 2 : 2.7;
  if (smooth) traceSmooth(ctx, pts);
  else tracePolyline(ctx, pts);
  ctx.stroke();
  ctx.restore();
  /* extremos: origen tenue, destino en el acento */
  ctx.fillStyle = th.textMain;
  ctx.globalAlpha = 0.75;
  ctx.beginPath();
  ctx.arc(a.x, a.y, 2.1, 0, TAU);
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.fillStyle = th.accent;
  ctx.beginPath();
  ctx.arc(b.x, b.y, 2.9, 0, TAU);
  ctx.fill();
  ctx.restore();
}

/**
 * Miniatura del TEMA del mapa (swatch real): fondo del tema + un mini mapa
 * (raíz y dos hijos) con su paleta de tronco y acento.
 */
export function renderThemeThumb(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  theme?: EnramadaTheme | EnramadaThemeName | string | null,
  timeMs = 0,
  seed = 1337,
  reduced = true,
): void {
  if (!ctx || !(Number.isFinite(w) && Number.isFinite(h) && w > 0 && h > 0)) return;
  const th = thumbTheme(theme);
  const t = Number.isFinite(timeMs) ? timeMs : 0;
  const sd = Number.isFinite(seed) ? Math.floor(seed) : 1337;
  ctx.save();
  drawBackdrop(ctx, w, h, th, undefined, t, sd, reduced !== false);
  const cx = w * 0.5;
  const cy = h * 0.52;
  const u = Math.min(w, h);
  const br = Math.max(2.2, u * 0.14);
  const dx = w * 0.24;
  const dy = h * 0.18;
  ctx.save();
  ctx.lineCap = "round";
  ctx.strokeStyle = th.trunk.light;
  ctx.lineWidth = Math.max(1.2, u * 0.08);
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx - dx, cy - dy);
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx + dx, cy + dy * 0.85);
  ctx.stroke();
  const g = ctx.createRadialGradient(cx - br * 0.3, cy - br * 0.3, br * 0.2, cx, cy, br);
  g.addColorStop(0, th.trunk.podLight);
  g.addColorStop(1, th.trunk.podDark);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(cx - dx, cy - dy, br * 0.6, 0, TAU);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(cx + dx, cy + dy * 0.85, br * 0.6, 0, TAU);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(cx, cy, br, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = th.accent;
  ctx.lineWidth = Math.max(1, u * 0.055);
  ctx.stroke();
  ctx.restore();
  ctx.restore();
}

/**
 * Miniatura del FONDO VIVO: fondo del tema + efecto procedural real
 * (`drawLivingBackdrop` vía `drawBackdrop`) en un fotograma fijo.
 */
export function renderBackdropThumb(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  backdrop?: EnramadaBackdrop | string | null,
  theme?: EnramadaTheme | EnramadaThemeName | string | null,
  timeMs = 0,
  seed = 7,
  reduced = true,
): void {
  if (!ctx || !(Number.isFinite(w) && Number.isFinite(h) && w > 0 && h > 0)) return;
  const th = thumbTheme(theme);
  const bd: EnramadaBackdrop = isEnramadaBackdrop(backdrop) ? backdrop : "none";
  const t = Number.isFinite(timeMs) ? timeMs : 0;
  const sd = Number.isFinite(seed) ? Math.floor(seed) : 7;
  ctx.save();
  drawBackdrop(ctx, w, h, th, bd === "none" ? undefined : bd, t, sd, reduced !== false);
  ctx.restore();
}

/**
 * Miniatura del ESTILO DE NODO (pod, tarjeta, cristal, cápsula, burbuja o
 * medallón): el arte REAL del nodo (`drawNodeArt`) con la paleta del tema.
 */
export function renderStyleThumb(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  style: EnramadaNodeStyle,
  theme?: EnramadaTheme | EnramadaThemeName | string | null,
  timeMs = 0,
  seed = 1,
): void {
  if (!ctx || !(Number.isFinite(w) && Number.isFinite(h) && w > 0 && h > 0)) return;
  void timeMs;
  void seed;
  const th = thumbTheme(theme);
  const st: EnramadaNodeStyle = isEnramadaStyle(style) ? style : "card";
  const plate = isPlateStyle(st);
  const LW = plate ? 226 : 100;
  const LH = plate ? 104 : 100;
  const k = Math.min(w / LW, h / LH) * 0.94;
  ctx.save();
  ctx.translate(w / 2, h / 2);
  ctx.scale(k, k);
  const node: EnramadaNode = { id: "format-thumb", parentId: null, title: "Aa", style: st, x: 0, y: 0 };
  drawNodeArt(ctx, node, false, th, resolvePalette(th.trunk));
  ctx.restore();
}

