import { useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";import { ENRAMADA_DEFAULT_LAYOUT, ENRAMADA_ICONS, ENRAMADA_ICON_LABELS, ENRAMADA_LAYOUTS, ENRAMADA_MAX_EDGE_WIDTH, ENRAMADA_MAX_KNOTS, ENRAMADA_MIN_EDGE_WIDTH, ENRAMADA_NODE_COLORS, ENRAMADA_TASK_PRIORITIES, ENRAMADA_TASK_STATUSES, ENRAMADA_TASK_STATUS_COLORS, clampNote, clampTitle, countPinned, docToMap, isEnramadaLayout, taskFilterActive, taskFilterSummary, taskRollupOf, type EnramadaIcon, type EnramadaLayout } from "../doc";import { ENRAMADA_LINKS, ENRAMADA_MAX_BOX_HEIGHT, ENRAMADA_MAX_BOX_WIDTH, ENRAMADA_MAX_MAPLABEL, ENRAMADA_MAX_NOTE, ENRAMADA_MIN_BOX_WIDTH, ENRAMADA_ROUTES, cleanCommerce, cleanEnramadaMapFile, cleanEnramadaMapLabel, descendantCount, edgeRouteOf, enramadaAutoBoxHeight, enramadaAutoBoxWidth, enramadaDueStatus, enramadaMinBoxHeight, enramadaNumberSample, enramadaNumbering, enramadaNumberingConfigOf, groupById, inheritedLink, migrateCommerceFromNote, nodeById, nodeContextOf, rootOf, type EnramadaAttachment, type EnramadaCommerce, type EnramadaNodeRole, ENRAMADA_LINK_TEXT_ART_IDS, ENRAMADA_LINK_TEXT_ART_LABELS, ENRAMADA_MAX_LINK_TEXT, ENRAMADA_RELATIONSHIP_STYLES, ENRAMADA_RELATIONSHIP_STYLE_LABELS, ENRAMADA_RELATIONSHIP_TYPES, cleanEnramadaLinkText, cleanEnramadaLinkTextT, isEnramadaRelationshipType, relationshipTypeDef, relationshipTypeLabel, resolveLinkTextArt, type EnramadaLink, type EnramadaLinkTextArt, type EnramadaMap, type EnramadaNode, type EnramadaRelationship, type EnramadaRelationshipArrow, type EnramadaRelationshipStyle, type EnramadaRelationshipType, type EnramadaThemeName } from "../../core/model";
import { ENRAMADA_MOTIONS, resolveRules } from "../../core/rules";import { ENRAMADA_BACKDROP_LABELS } from "../../core/backdrops";import { effectiveNodeColor, isBranchColorCascade } from "../../core/branchColor";import { KEYWORD_MAX_CHARS, cleanEnramadaKeyword, effectiveKeyword, keywordStats, suggestKeyword } from "../../core/keyword";import { ENRAMADA_PICTURE_DEFAULT_ROOT_SIZE, cleanEnramadaPicture, type EnramadaPictureSize } from "../../core/picture";import { picturesFromImageFiles } from "../pictureActions";import { ENRAMADA_CRITTERS, type EnramadaCritters } from "../../core/critters";import { LIFE_WEATHER_SETTINGS, LIFE_VIVACITY_IDS } from "../../core/life";import { contentSummary } from "../../core/content";import { tf, type Lang } from "../../strings";import { placementModeOf, selectedNodeIds, type PlacementMode } from "../tabs";import { useActiveTab, useApp, useStrings } from "../store";import { CommerceBlock, commerceSummary } from "./CommerceBlock";import { Icon, type IconName } from "./Icon";import { FormatGlyph, type FormatKind } from "./FormatPreview";import { SmartArtBlock } from "./SmartArtBlock";import { TableroBlock } from "./TableroBlock";import { EffectBlock } from "./EffectBlock";import { worldOfTheme } from "../../core/worlds";import { EFFECT_LABELS } from "../../core/effects";import { GroupBlock } from "./GroupBlock";import { NodeContentEditor } from "./NodeContentEditor";import { ContextBlock } from "./ContextBlock";import { SMART_ART_LABELS } from "../../core/smartArt";import { TABLERO_LABELS, tableroLabel } from "../../core/tablero";import { iconArtCollectionOf, iconArtFallbackLabel, iconArtLabelOf, iconCatalogSnapshot, isIconArtId, loadIconCatalog } from "../../core/iconLibrary";import { IconArtGlyph } from "./IconArtGlyph";import { LinkTextStyleGallery } from "./LinkTextStyleGallery";import { QrBuilder } from "./QrBuilder";
import { cleanEnramadaLinkTextMode, organicLinkLabelEligible, ENRAMADA_ORGANIC_MAX_CHARS, ENRAMADA_ORGANIC_MAX_WORDS, type EnramadaLinkTextMode } from "../../core/linkText";import { LinkTextSizeControl } from "./LinkTextSizeControl";import { linkTextSizeLabels } from "../linkTextSizeLabels";import { cleanEnramadaLinkTextSize, ENRAMADA_LINK_TEXT_SIZE_DEFAULT, linkTextStyleMetrics } from "../../core/linkText";import { cleanLinkTextGraphic } from "../../core/linkTextGraphic";import { TextArtDialog } from "./TextArtDialog";import { defaultEnramadaTextArt, textArtDataUrl } from "../../core/textArt";import { cxT , normLang} from "../../i18n/cx";import { cxFlat, cxFmt, cxFlatOpt } from "../i18nText";
const ICON_GLYPH: Record<EnramadaIcon, string> = {
  idea: "✦",
  question: "?",
  alert: "!",
  check: "✓",
  flag: "⚑",
  star: "★",
  priority1: "1",
  priority2: "2",
  priority3: "3",
  heart: "♥",
};

const ICON_ACCENT: Record<EnramadaIcon, string> = {
  idea: "#ffd27a",
  question: "#7cc4ff",
  alert: "#ffb224",
  check: "#34d399",
  flag: "#fb7185",
  star: "#ffd166",
  priority1: "#e5484d",
  priority2: "#f76b15",
  priority3: "#0090ff",
  heart: "#f472b6",
};

const ART_LABELS_PT: Record<EnramadaLinkTextArt, string> = {
  none: "Normal",
  auto: "Auto (tema)",
  wrapped: "Contorno",
  carved: "Entalhado",
  leaves: "Trepadeira",
  neon: "Neon",
  crystal: "Cristal",
  ribbon: "Fita",
  tag: "Placa",
  ink: "Tinta",
  engraved: "Gravado",
  pixel: "Pixel",
};

const REL_STYLE_LABELS_PT: Record<EnramadaRelationshipStyle, string> = {
  arc: "Arco",
  dash: "Tracejado",
  ribbon: "Fita",
  energy: "Energia",
  vine: "Trepadeira",
  dotted: "Pontilhado",
};

const BACKDROP_LABELS_PT: Record<string, string> = {
  none: "Nenhum",
  starfield: "Estrelas",
  aurora: "Aurora",
  nebula: "Nebulosa",
  galaxy: "Galáxia",
  planets: "Planetas",
  bubbles: "Bolhas",
  waves: "Ondas",
  ripples: "Reflexos",
  petals: "Pétalas",
  rain: "Chuva",
  snow: "Neve",
  storm: "Tempestade",
  ash: "Cinza",
  bokeh: "Bokeh",
  golddust: "Poeira dourada",
  fireflies: "Vaga-lumes",
  sparks: "Faíscas",
  grid: "Grade",
  plasma: "Plasma",
  tunnel: "Túnel",
  hex: "Hexágonos",
  forest: "Névoa da floresta",
  ocean: "Fundo marinho",
  highway: "Rodovia",
  ridge: "Cordilheira",
  corridor: "Corredor",
  dome: "Domo",
  cubes: "Cubos",
  mesh: "Malha",
  circuit: "Circuito",
  datanet: "Rede de dados",
};

const SMART_ART_LABELS_PT: Record<string, string> = {
  list: "Lista escalonada",
  process: "Processo",
  timeline: "Linha do tempo",
  cycle: "Ciclo",
  org: "Organograma",
  radial: "Radial",
  pyramid: "Pirâmide",
  funnel: "Funil",
  matrix: "Matriz 2×2",
  compare: "Comparação A/B",
  venn: "Venn",
  network: "Constelação",
  activity: "Atividade interativa",
};

const EFFECT_LABELS_PT: Record<string, string> = {
  "alien-egg": "Ovo alienígena",
  pumpkin: "Abóbora",
  gift: "Presente",
  "heart-bloom": "Coração em flor",
  crypt: "Cripta",
  confetti: "Piñata de confete",
  portal: "Portal",
  blast: "Explosão",
  candle: "Vela dos mortos",
  chest: "Baú do tesouro",
  potion: "Poção",
  relic: "Relíquia",
  bloom: "Flor",
  seed: "Semente",
  butterfly: "Borboleta",
  holo: "Holograma",
  rocket: "Foguete",
  teleport: "Teletransporte",
  dice: "Dado",
  typewriter: "Máquina de escrever",
  assembly: "Montagem",
  hammer: "Martelo e bigorna",
  gears: "Engrenagens",
  bulb: "Lâmpada",
  scales: "Balança",
  key: "Chave que abre",
  flag: "Bandeira e meta",
  shield: "Escudo",
  beacon: "Farol",
  bridge: "Ponte",
  hourglass: "Ampulheta",
  bloque: "Bloco",
};

const ART_LABELS_FR: Record<EnramadaLinkTextArt, string> = {
  none: "Normal",
  auto: "Auto (thème)",
  wrapped: "Contour",
  carved: "Sculpté",
  leaves: "Liane",
  neon: "Néon",
  crystal: "Cristal",
  ribbon: "Ruban",
  tag: "Plaque",
  ink: "Encre",
  engraved: "Gravé",
  pixel: "Pixel",
};

const ART_LABELS_DE: Record<EnramadaLinkTextArt, string> = {
  none: "Normal",
  auto: "Auto (Design)",
  wrapped: "Kontur",
  carved: "Geschnitzt",
  leaves: "Ranke",
  neon: "Neon",
  crystal: "Kristall",
  ribbon: "Band",
  tag: "Schild",
  ink: "Tinte",
  engraved: "Graviert",
  pixel: "Pixel",
};

const BACKDROP_LABELS_FR: Record<string, string> = {
  none: "Aucun",
  starfield: "Étoiles",
  aurora: "Aurore",
  nebula: "Nébuleuse",
  galaxy: "Galaxie",
  planets: "Planètes",
  bubbles: "Bulles",
  waves: "Vagues",
  ripples: "Reflets",
  petals: "Pétales",
  rain: "Pluie",
  snow: "Neige",
  storm: "Tempête",
  ash: "Cendres",
  bokeh: "Bokeh",
  golddust: "Poussière dorée",
  fireflies: "Lucioles",
  sparks: "Étincelles",
  grid: "Grille",
  plasma: "Plasma",
  tunnel: "Tunnel",
  hex: "Hexagones",
  forest: "Brume forestière",
  ocean: "Fond marin",
  highway: "Autoroute",
  ridge: "Crête",
  corridor: "Couloir",
  dome: "Dôme",
  cubes: "Cubes",
  mesh: "Maillage",
  circuit: "Circuit",
  datanet: "Réseau de données",
};

const BACKDROP_LABELS_DE: Record<string, string> = {
  none: "Keiner",
  starfield: "Sterne",
  aurora: "Polarlicht",
  nebula: "Nebel",
  galaxy: "Galaxie",
  planets: "Planeten",
  bubbles: "Blasen",
  waves: "Wellen",
  ripples: "Spiegelungen",
  petals: "Blütenblätter",
  rain: "Regen",
  snow: "Schnee",
  storm: "Sturm",
  ash: "Asche",
  bokeh: "Bokeh",
  golddust: "Goldstaub",
  fireflies: "Glühwürmchen",
  sparks: "Funken",
  grid: "Raster",
  plasma: "Plasma",
  tunnel: "Tunnel",
  hex: "Hexagone",
  forest: "Waldnebel",
  ocean: "Meeresgrund",
  highway: "Autobahn",
  ridge: "Grat",
  corridor: "Korridor",
  dome: "Kuppel",
  cubes: "Würfel",
  mesh: "Netz",
  circuit: "Schaltkreis",
  datanet: "Datennetz",
};

const SMART_ART_LABELS_FR: Record<string, string> = {
  list: "Liste échelonnée",
  process: "Processus",
  timeline: "Ligne du temps",
  cycle: "Cycle",
  org: "Organigramme",
  radial: "Radial",
  pyramid: "Pyramide",
  funnel: "Entonnoir",
  matrix: "Matrice 2×2",
  compare: "Comparaison A/B",
  venn: "Venn",
  network: "Constellation",
  activity: "Activité interactive",
};

const SMART_ART_LABELS_DE: Record<string, string> = {
  list: "Gestaffelte Liste",
  process: "Prozess",
  timeline: "Zeitleiste",
  cycle: "Zyklus",
  org: "Organigramm",
  radial: "Radial",
  pyramid: "Pyramide",
  funnel: "Trichter",
  matrix: "2×2-Matrix",
  compare: "A/B-Vergleich",
  venn: "Venn",
  network: "Konstellation",
  activity: "Interaktive Aktivität",
};

const EFFECT_LABELS_FR: Record<string, string> = {
  "alien-egg": "Œuf alien",
  pumpkin: "Citrouille",
  gift: "Cadeau",
  "heart-bloom": "Cœur en fleur",
  crypt: "Crypte",
  confetti: "Piñata de confettis",
  portal: "Portail",
  blast: "Explosion",
  candle: "Bougie des morts",
  chest: "Coffre au trésor",
  potion: "Potion",
  relic: "Relique",
  bloom: "Fleur",
  seed: "Graine",
  butterfly: "Papillon",
  holo: "Hologramme",
  rocket: "Fusée",
  teleport: "Téléportation",
  dice: "Dé",
  typewriter: "Machine à écrire",
  cake: "Gâteau",
  assembly: "Assemblage",
  hammer: "Marteau et enclume",
  gears: "Engrenages",
  bulb: "Ampoule",
  scales: "Balance",
  key: "Clé qui ouvre",
  flag: "Drapeau et objectif",
  shield: "Bouclier",
  beacon: "Phare",
  bridge: "Pont",
  hourglass: "Sablier",
  bloque: "Bloc",
};

const EFFECT_LABELS_DE: Record<string, string> = {
  "alien-egg": "Alien-Ei",
  pumpkin: "Kürbis",
  gift: "Geschenk",
  "heart-bloom": "Herzblüte",
  crypt: "Gruft",
  confetti: "Konfetti-Piñata",
  portal: "Portal",
  blast: "Explosion",
  candle: "Totenkerze",
  chest: "Schatztruhe",
  potion: "Trank",
  relic: "Reliquie",
  bloom: "Blüte",
  seed: "Samen",
  butterfly: "Schmetterling",
  holo: "Hologramm",
  rocket: "Rakete",
  teleport: "Teleportation",
  dice: "Würfel",
  typewriter: "Schreibmaschine",
  cake: "Kuchen",
  assembly: "Montage",
  hammer: "Hammer & Amboss",
  gears: "Zahnräder",
  bulb: "Glühbirne",
  scales: "Waage",
  key: "Schlüssel, der öffnet",
  flag: "Fahne & Ziel",
  shield: "Schild",
  beacon: "Leuchtfeuer",
  bridge: "Brücke",
  hourglass: "Sanduhr",
  bloque: "Block",
};

const tr = (lang: Lang, es: string, en: string, pt: string, fr: string, de: string): string =>
  cxT(lang, es, en, pt, fr, de);

/* ------------------------------------------------------------------ */
/* Pestañas y tarjetas plegables: persistencia tolerante (localStorage) */
/* ------------------------------------------------------------------ */

export type InspectorTab = "nodo" | "escena";

/** Clave de localStorage donde el Inspector recuerda la pestaña activa. */
export const INSPECTOR_TAB_KEY = "enramada.inspector.tab";
/** Clave de localStorage donde el Inspector recuerda qué tarjetas están abiertas. */
export const INSPECTOR_OPEN_KEY = "enramada.inspector.open";
/** Tarjetas abiertas por defecto (el resto nacen plegadas con su resumen). */
export const INSPECTOR_DEFAULT_OPEN: Readonly<Record<string, boolean>> = {
  content: true,
  theme: true,
  backdrop: true,
  surprise: true,
};

type InspectorStorage = Pick<Storage, "getItem" | "setItem">;

function inspectorStorage(): InspectorStorage | null {
  try {
    return typeof window !== "undefined" && window.localStorage ? window.localStorage : null;
  } catch {
    return null;
  }
}

/** Lee la pestaña activa (localStorage tolerante: ausencia o basura ⇒ «nodo»). */
export function readInspectorTab(storage: InspectorStorage | null = inspectorStorage()): InspectorTab {
  try {
    return storage?.getItem(INSPECTOR_TAB_KEY) === "escena" ? "escena" : "nodo";
  } catch {
    return "nodo";
  }
}

/** Guarda la pestaña activa; si el almacenamiento falla, el estado vive en memoria. */
export function writeInspectorTab(tab: InspectorTab, storage: InspectorStorage | null = inspectorStorage()): void {
  try {
    storage?.setItem(INSPECTOR_TAB_KEY, tab === "escena" ? "escena" : "nodo");
  } catch {
    // sin almacenamiento disponible (modo privado/cuota): el estado sigue en memoria
  }
}

/** Lee el estado abierto/plegado de las tarjetas mezclado con los valores por defecto. */
export function readInspectorSections(
  storage: InspectorStorage | null = inspectorStorage(),
): Record<string, boolean> {
  const out: Record<string, boolean> = { ...INSPECTOR_DEFAULT_OPEN };
  try {
    const raw = storage?.getItem(INSPECTOR_OPEN_KEY);
    if (raw) {
      const parsed: unknown = JSON.parse(raw);
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        for (const [id, value] of Object.entries(parsed as Record<string, unknown>)) {
          if (typeof value === "boolean") out[id] = value;
        }
      }
    }
  } catch {
    // almacenamiento ausente o JSON corrupto: se usan los valores por defecto
  }
  return out;
}

/** Persiste el estado abierto/plegado de las tarjetas (tolerante a fallos). */
export function writeInspectorSections(
  open: Record<string, boolean>,
  storage: InspectorStorage | null = inspectorStorage(),
): void {
  try {
    storage?.setItem(INSPECTOR_OPEN_KEY, JSON.stringify(open));
  } catch {
    // sin almacenamiento disponible: el estado sigue en memoria
  }
}

/** Fuerza una tarjeta abierta/cerrada en el almacén (lo usa el puente de la cinta). */
function persistInspectorSection(id: string, open: boolean): void {
  writeInspectorSections({ ...readInspectorSections(), [id]: open });
}

/**
 * Puente con la cinta: «Insertar enlace / imagen / mapa destino» y «Más marcas»
 * abren el Inspector y enfocan un campo (`focusInspectorField` en TopBar). Si la
 * tarjeta está plegada o la pestaña activa es Escena, el campo estaría oculto:
 * al oír el clic en la cinta se abre la pestaña Nodo y la tarjeta necesaria
 * antes de que TopBar intente el foco. Enlace e imagen viven ahora en el editor
 * de Contenido: el intent abre esa tarjeta y `NodeContentEditor` abre su
 * compositor (`content-add-form`) con el campo `insp-href` / `insp-image-add`.
 */
const INSPECTOR_INTENT_EVENT = "enramada:inspector-intent";
const RIBBON_SECTION_INTENTS: Readonly<Record<string, string | null>> = {
  "ribbon-content": "content",
  "ribbon-insert-link": "content",
  "ribbon-insert-image": "content",
    "ribbon-insert-maplink": "mapTarget",
  "ribbon-more-marks": null,
};

function installRibbonIntentBridge(): void {
  if (typeof document === "undefined" || typeof window === "undefined") return;
  const dispatchIntent = (section: string | null, testId: string): void => {
    try {
      window.dispatchEvent(new CustomEvent(INSPECTOR_INTENT_EVENT, { detail: { tab: "nodo", section, testId } }));
    } catch {
      // sin CustomEvent: la pestaña abierta al montar ya lee lo persistido
    }
  };
  document.addEventListener(
    "click",
    (event) => {
      const target = event.target instanceof Element ? event.target.closest("[data-testid]") : null;
      const testId = target?.getAttribute("data-testid") ?? "";
      if (!(testId in RIBBON_SECTION_INTENTS)) return;
      const section = RIBBON_SECTION_INTENTS[testId];
      writeInspectorTab("nodo");
      if (section) persistInspectorSection(section, true);
      dispatchIntent(section, testId);
      /* Si la Ficha estaba cerrada, el editor de Contenido aún no escucha:
       * se repite el aviso cuando ya está montado (el editor es idempotente). */
      window.setTimeout(() => dispatchIntent(section, testId), 80);
      window.setTimeout(() => dispatchIntent(section, testId), 200);
    },
    true,
  );
}

installRibbonIntentBridge();

/* ------------------------------------------------------------------ */
/* Piezas visuales: tarjeta plegable con resumen y ayuda en tooltip    */
/* ------------------------------------------------------------------ */

function InfoTip({ text }: { text: string }): JSX.Element {
  return (
    <span className="insp-info" title={text} aria-hidden="true">
      i
    </span>
  );
}

function InspSection(props: {
  id: string;
  icon: IconName;
  title: string;
  summary?: string;
  open: boolean;
  onToggle: (id: string) => void;
  testId?: string;
  alwaysOpen?: boolean;
  children: ReactNode;
}): JSX.Element {
  const { id, icon, title, summary, open: openProp, onToggle, testId, alwaysOpen, children } = props;
  const bodyId = `insp-section-body-${id}`;
  const open = alwaysOpen ? true : openProp;
  return (
    <section className={`insp-card${open ? " is-open" : ""}`} data-testid={testId}>
      <button
        type="button"
        className={`insp-card-head${alwaysOpen ? " is-static" : ""}`}
        data-testid={`insp-section-${id}`}
        aria-expanded={open}
        aria-controls={bodyId}
        onClick={() => {
          if (!alwaysOpen) onToggle(id);
        }}
      >
        <span className="insp-card-ic" aria-hidden="true">
          <Icon name={icon} size={14} />
        </span>
        <span className="insp-card-title">{title}</span>
        {summary ? (
          <span className="insp-card-sum" title={summary}>
            {summary}
          </span>
        ) : null}
        {!alwaysOpen ? (
          <span className="insp-card-chev" aria-hidden="true">
            <Icon name="expand" size={14} />
          </span>
        ) : null}
      </button>
      <div className="insp-card-body" id={bodyId} data-testid={bodyId} hidden={!open}>
        {children}
      </div>
    </section>
  );
}

/**
 * Valor actual resumido de un formato que vive en la cinta: mini muestra
 * dibujada (`FormatGlyph`) + nombre + botón «Cambiar en la cinta» que abre la
 * pestaña correspondiente y enfoca su selector (puente vía tienda). El hover/
 * focus sobre la muestra hace preview en vivo del valor actual en el mapa.
 */
function FormatSummary(props: {
  kind: FormatKind;
  value: string;
  kindLabel: string;
  valueLabel: string;
  testId: string;
  changeTestId: string;
  theme: string;
  routeLink?: string | null;
  hint?: string;
  preview: {
    onPointerEnter: () => void;
    onPointerLeave: () => void;
    onFocus: () => void;
    onBlur: () => void;
  };
  changeLabel: string;
  changeTitle: string;
  onChange: () => void;
}): JSX.Element {
  const {
    kind,
    value,
    kindLabel,
    valueLabel,
    testId,
    changeTestId,
    theme,
    routeLink,
    hint,
    preview,
    changeLabel,
    changeTitle,
    onChange,
  } = props;
  return (
    <div className="insp-current" data-testid={testId} title={hint}>
      <span className="insp-current-glyph" {...preview}>
        <FormatGlyph kind={kind} value={value} theme={theme} routeLink={routeLink} width={42} height={25} />
      </span>
      <span className="insp-current-text">
        <span className="insp-current-kind">{kindLabel}</span>
        <span className="insp-current-val">{valueLabel}</span>
      </span>
      <button type="button" className="insp-current-btn" data-testid={changeTestId} title={changeTitle} onClick={onChange}>
        <span>{changeLabel}</span>
        <Icon name="chevronRight" size={13} />
      </button>
    </div>
  );
}

function TitleField({ nodeId, value, tabId = "" }: { nodeId: string; value: string; tabId?: string }): JSX.Element {
  const S = useStrings();
  const editNode = useApp((s) => s.editNode);
  const [draft, setDraft] = useState(value);
  const ref = useRef<HTMLInputElement>(null);
  const lastId = useRef(nodeId);
  void tabId;
  useEffect(() => {
    const switched = lastId.current !== nodeId;
    lastId.current = nodeId;
    if (switched || document.activeElement !== ref.current) setDraft(value);
  }, [nodeId, value]);
  return (
    <label className="field">
      <span className="field-label">{S.inspector.nodeTitle}</span>
      <input
        ref={ref}
        className="field-input"
        data-testid="insp-title"
        value={draft}
        maxLength={200}
        spellCheck={false}
        autoComplete="off"
        onChange={(e) => {
          const v = e.target.value;
          setDraft(v);
          editNode(nodeId, { title: v }, "title");
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            e.currentTarget.blur();
          }
        }}
        onBlur={() => {
          const clean = clampTitle(draft) || S.inspector.untitledTitle;
          if (clean !== draft) setDraft(clean);
          editNode(nodeId, { title: clean }, "title");
        }}
      />
    </label>
  );
}

function WidthField({ nodeId, value, disabled }: { nodeId: string; value: number | undefined; disabled: boolean }): JSX.Element {
  const S = useStrings();
  const setNodeWidth = useApp((s) => s.setNodeWidth);
  const [draft, setDraft] = useState(value != null ? String(value) : "");

  useEffect(() => {
    setDraft(value != null ? String(value) : "");
  }, [nodeId, value]);

  const commit = (): void => {
    if (disabled) return;
    const raw = draft.trim();
    if (raw === "") {
      if (value != null) setNodeWidth(nodeId, null);
      return;
    }
    const num = Number(raw);
    if (!Number.isFinite(num)) {
      setDraft(value != null ? String(value) : "");
      return;
    }
    if (value != null && Math.abs(value - num) < 0.05) return;
    setNodeWidth(nodeId, num);
  };

  return (
    <label className="field">
      <span className="field-label">
        {S.inspector.width} ({ENRAMADA_MIN_EDGE_WIDTH}–{ENRAMADA_MAX_EDGE_WIDTH})
      </span>
      <input
        type="number"
        className="field-input"
        data-testid="insp-width"
        min={ENRAMADA_MIN_EDGE_WIDTH}
        max={ENRAMADA_MAX_EDGE_WIDTH}
        step={1}
        placeholder={S.inspector.widthAuto}
        disabled={disabled}
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            e.currentTarget.blur();
          } else if (e.key === "Escape") {
            e.preventDefault();
            setDraft(value != null ? String(value) : "");
          }
        }}
      />
    </label>
  );
}

function BoxWidthField({
  nodeId,
  value,
  autoWidth,
}: {
  nodeId: string;
  value: number | undefined;
  autoWidth: number;
}): JSX.Element {
  const S = useStrings();
  const setNodeBoxWidth = useApp((s) => s.setNodeBoxWidth);
  const [draft, setDraft] = useState(value != null ? String(value) : "");

  useEffect(() => {
    setDraft(value != null ? String(value) : "");
  }, [nodeId, value]);

  const autoLabel = `${S.inspector.boxWidthAuto} · ${Math.round(autoWidth)} px`;

  const commit = (): void => {
    const raw = draft.trim();
    if (raw === "") {
      if (value != null) setNodeBoxWidth(nodeId, null);
      return;
    }
    const num = Number(raw);
    if (!Number.isFinite(num)) {
      setDraft(value != null ? String(value) : "");
      return;
    }
    if (value != null && Math.abs(value - num) < 0.05) return;
    setNodeBoxWidth(nodeId, num);
  };

  return (
    <div className="field box-width-field">
      <span className="field-label">
        {S.inspector.boxWidth} ({ENRAMADA_MIN_BOX_WIDTH}–{ENRAMADA_MAX_BOX_WIDTH})
      </span>
      <div className="box-width-row">
        <input
          type="number"
          className="field-input"
          data-testid="insp-box-width"
          min={ENRAMADA_MIN_BOX_WIDTH}
          max={ENRAMADA_MAX_BOX_WIDTH}
          step={1}
          placeholder={autoLabel}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              e.currentTarget.blur();
            } else if (e.key === "Escape") {
              e.preventDefault();
              setDraft(value != null ? String(value) : "");
            }
          }}
        />
        <button
          type="button"
          className={`btn box-width-auto${value == null ? " is-on" : ""}`}
          data-testid="insp-box-width-auto"
          aria-pressed={value == null}
          title={S.inspector.boxWidthHint}
          onClick={() => {
            setDraft("");
            if (value != null) setNodeBoxWidth(nodeId, null);
          }}
        >
          {S.inspector.boxWidthAuto}
        </button>
      </div>
      {value == null ? (
        <span className="field-hint" data-testid="insp-box-width-hint">
          {autoLabel}
        </span>
      ) : null}
    </div>
  );
}

function BoxHeightField({
  nodeId,
  value,
  autoHeight,
  minHeight,
}: {
  nodeId: string;
  value: number | undefined;
  autoHeight: number;
  minHeight: number;
}): JSX.Element {
  const S = useStrings();
  const setNodeBoxHeight = useApp((s) => s.setNodeBoxHeight);
  const [draft, setDraft] = useState(value != null ? String(value) : "");

  useEffect(() => {
    setDraft(value != null ? String(value) : "");
  }, [nodeId, value]);

  const autoLabel = `${S.inspector.boxHeightAuto} · ${Math.round(autoHeight)} px`;

  const commit = (): void => {
    const raw = draft.trim();
    if (raw === "") {
      if (value != null) setNodeBoxHeight(nodeId, null);
      return;
    }
    const num = Number(raw);
    if (!Number.isFinite(num)) {
      setDraft(value != null ? String(value) : "");
      return;
    }
    if (value != null && Math.abs(value - num) < 0.05) return;
    setNodeBoxHeight(nodeId, num);
  };

  return (
    <div className="field box-width-field box-height-field">
      <span className="field-label">
        {S.inspector.boxHeight} ({minHeight}–{ENRAMADA_MAX_BOX_HEIGHT})
      </span>
      <div className="box-width-row">
        <input
          type="number"
          className="field-input"
          data-testid="insp-box-height"
          min={minHeight}
          max={ENRAMADA_MAX_BOX_HEIGHT}
          step={1}
          placeholder={autoLabel}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              e.currentTarget.blur();
            } else if (e.key === "Escape") {
              e.preventDefault();
              setDraft(value != null ? String(value) : "");
            }
          }}
        />
        <button
          type="button"
          className={`btn box-width-auto box-height-auto${value == null ? " is-on" : ""}`}
          data-testid="insp-box-height-auto"
          aria-pressed={value == null}
          title={S.inspector.boxHeightHint}
          onClick={() => {
            setDraft("");
            if (value != null) setNodeBoxHeight(nodeId, null);
          }}
        >
          {S.inspector.boxHeightAuto}
        </button>
      </div>
      <span className="field-hint" data-testid="insp-box-height-hint">
        {autoLabel}
      </span>
    </div>
  );
}

function KnotsField({ nodeId, value, disabled }: { nodeId: string; value: number | undefined; disabled: boolean }): JSX.Element {
  const S = useStrings();
  const setNodeKnots = useApp((s) => s.setNodeKnots);
  return (
    <label className="field">
      <span className="field-label">
        {S.inspector.knots} (0–{ENRAMADA_MAX_KNOTS})
      </span>
      <select
        className="field-input"
        data-testid="insp-knots"
        disabled={disabled}
        value={value != null ? String(value) : ""}
        onChange={(e) => {
          const raw = e.target.value;
          if (raw === "") setNodeKnots(nodeId, null);
          else {
            const n = Number(raw);
            if (Number.isFinite(n)) setNodeKnots(nodeId, n);
          }
        }}
      >
        <option value="">{S.inspector.widthAuto}</option>
        {Array.from({ length: ENRAMADA_MAX_KNOTS + 1 }, (_, k) => (
          <option key={k} value={String(k)}>
            {k}
          </option>
        ))}
      </select>
    </label>
  );
}

/* ------------------------------------------------------------------ */
/* F2 · Marcas ligeras: icono, color, enlace e imagen                  */
/* ------------------------------------------------------------------ */

function IconPicker({ nodeId, value }: { nodeId: string; value: EnramadaIcon | undefined }): JSX.Element {
  const S = useStrings();
  const lang = useApp((s) => s.lang);
  const setNodeIcon = useApp((s) => s.setNodeIcon);
  return (
    <div className="field">
      <span className="field-label">{S.marks.icon}</span>
      <div className="mark-grid" role="group" aria-label={S.marks.icon}>
        <button
          type="button"
          className={`mark-btn mark-none${!value ? " is-on" : ""}`}
          data-testid="insp-icon-none"
          aria-pressed={!value}
          title={S.marks.none}
          onClick={() => setNodeIcon(nodeId, null)}
        >
          ∅
        </button>
        {ENRAMADA_ICONS.map((ic) => {
          const on = value === ic;
          return (
            <button
              key={ic}
              type="button"
              className={`mark-btn${on ? " is-on" : ""}`}
              data-testid={`insp-icon-${ic}`}
              aria-pressed={on}
              aria-label={S.marks.icons[ic]}
              title={`${S.marks.icons[ic]} · ${cxFlat(ENRAMADA_ICON_LABELS[ic], lang)}`}
              style={{ color: ICON_ACCENT[ic], borderColor: on ? ICON_ACCENT[ic] : undefined }}
              onClick={() => setNodeIcon(nodeId, on ? null : ic)}
            >
              {ICON_GLYPH[ic]}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Icono ilustrado (biblioteca /iconos: Fluent 3D, Isocons)            */
/* ------------------------------------------------------------------ */

function IconArtField({ nodeId, value }: { nodeId: string; value: string | undefined }): JSX.Element {
  const S = useStrings();
  const lang = useApp((s) => s.lang);
  const setNodeIconArt = useApp((s) => s.setNodeIconArt);
  const openDialog = useApp((s) => s.openDialog);
  const id = value && isIconArtId(value) ? value : "";
  const iso = iconArtCollectionOf(id) === "iso";
  const [label, setLabel] = useState<string>(() => (id ? iconArtLabelOf(iconCatalogSnapshot(), id, normLang(lang)) : ""));
  useEffect(() => {
    let alive = true;
    if (!id) {
      setLabel("");
      return undefined;
    }
    setLabel(iconArtLabelOf(null, id, normLang(lang)));
    void loadIconCatalog()
      .then((cat) => {
        if (alive) setLabel(iconArtLabelOf(cat, id, normLang(lang)));
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [id, lang]);
  return (
    <div className="field icon-art-field" data-testid="insp-iconart">
      <div className="icon-art-row">
        <span className={`icon-art-thumb${id ? " has-art" : ""}${iso ? " is-iso" : ""}`} data-testid="insp-iconart-preview" aria-hidden="true">
          {id ? <IconArtGlyph id={id} /> : <span className="icon-art-empty">∅</span>}
        </span>
        <div className="icon-art-meta">
          <span className="icon-art-name" data-testid="insp-iconart-name">
            {id ? label || iconArtFallbackLabel(id) : S.iconLib.none}
          </span>
          <div className="icon-art-actions">
            <button
              type="button"
              className="icon-art-btn"
              data-testid="insp-iconart-open"
              onClick={() => openDialog({ kind: "iconLib", nodeId, current: id || null })}
            >
              {id ? S.iconLib.change : S.iconLib.choose}
            </button>
            {id ? (
              <button
                type="button"
                className="icon-art-clear"
                data-testid="insp-iconart-clear"
                onClick={() => setNodeIconArt(nodeId, null)}
              >
                {S.iconLib.clear}
              </button>
            ) : null}
          </div>
        </div>
      </div>
      <p className="field-hint">{S.iconLib.sectionHint}</p>
    </div>
  );
}

/**
 * Selector de color del nodo.
 *
 * Con cascada apagada: igual que siempre (∅ = tema, quita el color propio).
 * Con «Color por rama» activo:
 *  - la fila se rotula «Color de rama (hijos y nexos)»; los swatches fijan el
 *    color propio del nodo (`setNodeColor` → `setNodeColorOwn`), que pinta su
 *    rama porque hijos y nexos heredan por cascada;
 *  - `insp-color-none` (∅) pasa a ser «Color del tema (sin herencia)»: aplica
 *    `setNodeColorTheme` (`colorOptOut`), saca al nodo de la cascada y corta
 *    la herencia a su subárbol;
 *  - `insp-color-theme` repite «Color del tema» como opción rotulada;
 *  - `insp-color-inherit` («Volver a heredar») quita color propio/opt-out y
 *    devuelve el nodo a la cascada; sólo aparece si tiene color propio u opt-out;
 *  - chip `insp-color-inherited` con «Heredado de {título}» cuando el color
 *    efectivo viene de un ancestro.
 */
function ColorPicker({ nodeId, value, optOut }: { nodeId: string; value: string | undefined; optOut: boolean }): JSX.Element {
  const S = useStrings();
  const tab = useActiveTab();
  const map = useMemo(() => docToMap(tab.doc), [tab.doc]);
  const setNodeColor = useApp((s) => s.setNodeColor);
  const setNodeColorTheme = useApp((s) => s.setNodeColorTheme);
  const setNodeColorInherit = useApp((s) => s.setNodeColorInherit);
  const cascade = isBranchColorCascade(map);
  const eff = effectiveNodeColor(map, nodeId);
  const inheritedFrom = eff.source === "inherited" && eff.fromId
    ? (nodeById(map, eff.fromId)?.title ?? "").trim()
    : "";
  const hasOwn = !!value;
  const isOptOut = optOut === true;
  const isThemeOptOut = cascade && !hasOwn && isOptOut;
  const rowLabel = cascade ? S.marks.branchColor : S.marks.color;
  return (
    <div className="field bz-color-field">
      <span className="field-label">{rowLabel}</span>
      {cascade && eff.source === "inherited" ? (
        <span
          className="bz-inherit-chip"
          data-testid="insp-color-inherited"
          title={S.marks.branchColorHint}
        >
          <span
            className="bz-inherit-dot"
            style={eff.color ? { background: eff.color } : undefined}
            aria-hidden="true"
          />
          <span>{tf(S.marks.inheritedFrom, { name: inheritedFrom || S.inspector.node })}</span>
        </span>
      ) : null}
      <div className="color-row" role="group" aria-label={rowLabel}>
        {cascade ? (
          <button
            type="button"
            className={`color-swatch color-theme${isThemeOptOut ? " is-on" : ""}`}
            data-testid="insp-color-none"
            aria-pressed={isThemeOptOut}
            title={`${S.marks.themeOptOut} · ${S.marks.themeOptOutHint}`}
            onClick={() => setNodeColorTheme(nodeId)}
          >
            {S.marks.themeColor}
          </button>
        ) : (
          <button
            type="button"
            className={`color-swatch color-theme${!hasOwn ? " is-on" : ""}`}
            data-testid="insp-color-none"
            aria-pressed={!hasOwn}
            title={S.marks.themeColor}
            onClick={() => (isOptOut ? setNodeColorInherit(nodeId) : setNodeColor(nodeId, null))}
          >
            {S.marks.themeColor}
          </button>
        )}
        {ENRAMADA_NODE_COLORS.map((c) => {
          const on = (value ?? "").toLowerCase() === c;
          return (
            <button
              key={c}
              type="button"
              className={`color-swatch${on ? " is-on" : ""}`}
              data-testid={`insp-color-${c.slice(1)}`}
              aria-pressed={on}
              aria-label={c}
              title={c}
              style={{ background: c }}
              onClick={() => setNodeColor(nodeId, on ? null : c)}
            />
          );
        })}
      </div>
      {cascade ? (
        <>
          <div className="bz-color-options" role="group" aria-label={S.marks.themeOption}>
            <button
              type="button"
              className={`bz-color-opt${isThemeOptOut ? " is-on" : ""}`}
              data-testid="insp-color-theme"
              aria-pressed={isThemeOptOut}
              title={S.marks.themeOptOutHint}
              onClick={() => setNodeColorTheme(nodeId)}
            >
              <Icon name="palette" size={13} />
              <span>{S.marks.themeOption}</span>
            </button>
            {hasOwn || isOptOut ? (
              <button
                type="button"
                className="bz-color-opt"
                data-testid="insp-color-inherit"
                title={S.marks.inheritColorHint}
                onClick={() => setNodeColorInherit(nodeId)}
              >
                <Icon name="undo" size={13} />
                <span>{S.marks.inheritColor}</span>
              </button>
            ) : null}
          </div>
          <span className="field-hint bz-color-hint" data-testid="insp-color-hint">
            {S.marks.branchColorHint}
          </span>
        </>
      ) : isOptOut ? (
        <div className="bz-color-options">
          <button
            type="button"
            className="bz-color-opt"
            data-testid="insp-color-inherit"
            title={S.marks.inheritColorHint}
            onClick={() => setNodeColorInherit(nodeId)}
          >
            <Icon name="undo" size={13} />
            <span>{S.marks.inheritColor}</span>
          </button>
        </div>
      ) : null}
    </div>
  );
}

/**
 * Asistente suave de palabra clave (bajo el título del nodo).
 *
 * Nunca bloquea el guardado del título: sólo informa de que tiene más de
 * `KEYWORD_SOFT_MAX_WORDS` palabras y propone una palabra clave editable
 * (`suggestKeyword`) que se aplica/quita con `setNodeKeyword` (≤ 40). Si el
 * nodo ya tiene palabra clave propia se muestra su estado y el botón quitar.
 * Con «Solo palabras clave» activo muestra además qué se verá en el mapa
 * (`effectiveKeyword`).
 */
function KeywordAssistant({ nodeId, title, keyword, showOnly }: { nodeId: string; title: string; keyword: string | undefined; showOnly: boolean }): JSX.Element | null {
  const S = useStrings();
  const setNodeKeyword = useApp((s) => s.setNodeKeyword);
  const own = cleanEnramadaKeyword(keyword);
  const stats = keywordStats(title);
  const suggestion = suggestKeyword(title);
  const [draft, setDraft] = useState(own ?? suggestion);
  const lastKey = useRef(`${nodeId}|${own ?? ""}|${suggestion}`);
  useEffect(() => {
    const key = `${nodeId}|${own ?? ""}|${suggestion}`;
    if (lastKey.current === key) return;
    lastKey.current = key;
    setDraft(own ?? suggestion);
  }, [nodeId, own, suggestion]);
  const cleanDraft = cleanEnramadaKeyword(draft) ?? "";
  const trimmedTitle = title.trim();
  /* Sin palabra propia sólo molestamos si el título es largo y hay sugerencia. */
  const suggestable = !own && stats.long && suggestion.length > 0;
  const showOwn = !!own;
  if (!showOwn && !suggestable && !(showOnly && trimmedTitle)) return null;
  const effective = effectiveKeyword(title, own);
  const apply = (): void => {
    if (!cleanDraft) return;
    setNodeKeyword(nodeId, cleanDraft);
  };
  const clear = (): void => {
    setNodeKeyword(nodeId, null);
    setDraft(suggestion || "");
  };
  return (
    <div className="bz-kw" data-testid="insp-keyword">
      {showOwn ? (
        <span className="bz-kw-chip is-own" data-testid="insp-keyword-chip">
          <Icon name="check" size={12} />
          <span>{tf(S.inspector.keywordOwn, { kw: own })}</span>
        </span>
      ) : suggestable ? (
        <span className="bz-kw-chip" data-testid="insp-keyword-chip">
          <span>{tf(S.inspector.keywordChip, { n: stats.words })}</span>
        </span>
      ) : null}
      {showOwn || suggestable ? (
        <div className="bz-kw-row" role="group" aria-label={S.inspector.keywordLabel}>
          <input
            className="field-input bz-kw-input"
            data-testid="insp-keyword-input"
            value={draft}
            maxLength={KEYWORD_MAX_CHARS}
            placeholder={S.inspector.keywordPlaceholder}
            aria-label={S.inspector.keywordLabel}
            spellCheck={false}
            autoComplete="off"
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                apply();
              }
            }}
          />
          <button
            type="button"
            className="bz-kw-btn"
            data-testid="insp-keyword-apply"
            disabled={!cleanDraft || (showOwn && cleanDraft === own)}
            title={S.inspector.keywordApply}
            onClick={apply}
          >
            {S.inspector.keywordApply}
          </button>
          {showOwn ? (
            <button
              type="button"
              className="bz-kw-btn bz-kw-btn-ghost"
              data-testid="insp-keyword-clear"
              title={S.inspector.keywordClear}
              onClick={clear}
            >
              {S.inspector.keywordClear}
            </button>
          ) : null}
        </div>
      ) : null}
      {showOnly && trimmedTitle ? (
        <span className="bz-kw-effective" data-testid="insp-keyword-effective">
          {tf(S.inspector.keywordEffective, { kw: effective })}
        </span>
      ) : null}
      {suggestable ? (
        <span className="field-hint bz-kw-hint" data-testid="insp-keyword-hint">
          {S.inspector.keywordHint}
        </span>
      ) : null}
    </div>
  );
}

/**
 * «Imagen central» de la raíz: sube/cambia/quita `root.picture` reutilizando
 * el pipeline de `pictureActions` (compresión + `cleanEnramadaPicture`) y
 * `applyNodeSettings` (un changeset por gesto); el tamaño S/M/L se guarda en
 * `picture.size` (ausente = M).
 */
function RootPictureField({ picture, pendingSize, busy, onPickFile, onClear, onSize, onQr }: {
  picture: ReturnType<typeof cleanEnramadaPicture>;
  pendingSize: EnramadaPictureSize;
  busy: boolean;
  onPickFile: () => void;
  onClear: () => void;
  onSize: (size: EnramadaPictureSize) => void;
  onQr: (generated: { dataUrl: string; width: number; height: number }) => void;
}): JSX.Element {
  const S = useStrings();
  const current: EnramadaPictureSize = picture
    ? picture.size ?? ENRAMADA_PICTURE_DEFAULT_ROOT_SIZE
    : pendingSize;
  const sizes: ReadonlyArray<{ id: EnramadaPictureSize; label: string; name: string }> = [
    { id: "s", label: S.inspector.rootPictureSizeS, name: S.inspector.rootPictureSizeSmall },
    { id: "m", label: S.inspector.rootPictureSizeM, name: S.inspector.rootPictureSizeMedium },
    { id: "l", label: S.inspector.rootPictureSizeL, name: S.inspector.rootPictureSizeLarge },
  ];
  return (
    <div className="bz-rootpic" data-testid="insp-root-picture">
      <p className="field-hint">{S.inspector.rootPictureHint}</p>
      <div className="bz-rootpic-row">
        <div className="bz-rootpic-preview" data-testid="insp-root-picture-preview" aria-hidden="true">
          {picture ? (
            <img src={picture.src} alt={picture.name ?? S.inspector.rootPictureSection} draggable={false} />
          ) : (
            <Icon name="image" size={24} />
          )}
        </div>
        <div className="bz-rootpic-meta">
          <span className="bz-rootpic-name" data-testid="insp-root-picture-name">
            {picture ? (picture.name ?? S.inspector.rootPictureSet.replace("{size}", current.toUpperCase())) : S.inspector.rootPictureNone}
          </span>
          <div className="bz-rootpic-actions">
            <button
              type="button"
              className="btn btn-sm"
              data-testid="insp-root-picture-add"
              disabled={busy}
              onClick={onPickFile}
            >
              <Icon name="image" size={13} />
              <span>{busy ? S.inspector.rootPictureBusy : picture ? S.inspector.rootPictureChange : S.inspector.rootPictureAdd}</span>
            </button>
            {picture ? (
              <button
                type="button"
                className="btn btn-sm"
                data-testid="insp-root-picture-remove"
                disabled={busy}
                onClick={onClear}
              >
                <Icon name="trash" size={13} />
                <span>{S.inspector.rootPictureRemove}</span>
              </button>
            ) : null}
            <QrBuilder testId="insp-root-picture-qr" disabled={busy} onGenerated={onQr} />
          </div>
        </div>
      </div>
      <div className="bz-rootpic-size" role="group" aria-label={S.inspector.rootPictureSize}>
        <span className="field-label">{S.inspector.rootPictureSize}</span>
        <div className="bz-rootpic-size-opts">
          {sizes.map((sz) => {
            const on = current === sz.id;
            return (
              <button
                key={sz.id}
                type="button"
                className={`bz-size-btn${on ? " is-on" : ""}`}
                data-testid={`insp-root-picture-size-${sz.id}`}
                aria-pressed={on}
                aria-label={`${sz.name} (${sz.label})`}
                title={sz.name}
                onClick={() => onSize(sz.id)}
              >
                {sz.label}
              </button>
            );
          })}
        </div>
        <span className="field-hint bz-rootpic-size-hint">{sizes.find((x) => x.id === current)?.name}</span>
      </div>
    </div>
  );
}

/** «Mapa de mapas»: ruta relativa a otro `.enramada` + etiqueta visible + botón para abrirlo. */
function MapFileField({
  nodeId,
  value,
  label,
}: {
  nodeId: string;
  value: string | undefined;
  label: string | undefined;
}): JSX.Element {
  const S = useStrings();
  const tab = useActiveTab();
  const setNodeMapFile = useApp((s) => s.setNodeMapFile);
  const setNodeMapLabel = useApp((s) => s.setNodeMapLabel);
  const openLinkedMap = useApp((s) => s.openLinkedMap);
  const notify = useApp((s) => s.notify);
  const [draft, setDraft] = useState(value ?? "");
  const [labelDraft, setLabelDraft] = useState(label ?? "");
  const [error, setError] = useState(false);
  const lastId = useRef(nodeId);

  useEffect(() => {
    if (lastId.current !== nodeId) {
      lastId.current = nodeId;
      setDraft(value ?? "");
      setLabelDraft(label ?? "");
      setError(false);
    } else {
      if (document.activeElement?.getAttribute("data-testid") !== "insp-mapfile") {
        setDraft(value ?? "");
      }
      if (document.activeElement?.getAttribute("data-testid") !== "insp-maplabel") {
        setLabelDraft(label ?? "");
      }
    }
  }, [nodeId, value, label]);

  const commit = (): void => {
    const raw = draft.trim();
    if (raw === "") {
      setError(false);
      if (value) {
        setNodeMapFile(nodeId, null);
        notify(S.mapLink.removed);
      }
      return;
    }
    const clean = cleanEnramadaMapFile(raw);
    if (!clean) {
      setError(true);
      notify(S.mapLink.invalid, "error");
      return;
    }
    setError(false);
    if (clean !== draft) setDraft(clean);
    if (clean !== (value ?? "")) {
      setNodeMapFile(nodeId, clean);
      notify(S.mapLink.saved);
    }
  };

  const commitLabel = (): void => {
    const clean = cleanEnramadaMapLabel(labelDraft) ?? "";
    if (clean !== labelDraft) setLabelDraft(clean);
    if (clean !== (label ?? "")) setNodeMapLabel(nodeId, clean === "" ? null : clean);
  };

  return (
    <>
      <div className="field">
        <span className="field-label">
          {S.mapLink.field}
          <InfoTip text={S.mapLink.hint} />
        </span>
        <div className="href-row">
          <input
            type="text"
            className={`field-input${error ? " is-invalid" : ""}`}
            data-testid="insp-mapfile"
            spellCheck={false}
            autoComplete="off"
            placeholder={S.mapLink.placeholder}
            value={draft}
            maxLength={200}
            aria-invalid={error}
            onChange={(e) => {
              setDraft(e.target.value);
              if (error) setError(false);
            }}
            onBlur={commit}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                e.currentTarget.blur();
              } else if (e.key === "Escape") {
                e.preventDefault();
                setDraft(value ?? "");
                setError(false);
              }
            }}
          />
          <button
            type="button"
            className="btn btn-sm"
            data-testid="insp-open-map"
            disabled={!value}
            title={value ? `${S.mapLink.openTitle}: ${value}` : S.mapLink.openTitle}
            onClick={() => {
              if (value) void openLinkedMap(tab.id, nodeId);
            }}
          >
            <Icon name="map" size={14} />
            <span>{S.mapLink.open}</span>
          </button>
        </div>
        {error ? <span className="field-hint is-error">{S.mapLink.invalid}</span> : null}
      </div>
      <div className="field">
        <span className="field-label">
          {S.mapLink.label}
          <InfoTip text={S.mapLink.labelHint} />
        </span>
        <input
          type="text"
          className="field-input"
          data-testid="insp-maplabel"
          spellCheck={false}
          autoComplete="off"
          placeholder={S.mapLink.labelPlaceholder}
          value={labelDraft}
          maxLength={ENRAMADA_MAX_MAPLABEL}
          onChange={(e) => setLabelDraft(e.target.value)}
          onBlur={commitLabel}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              e.currentTarget.blur();
            } else if (e.key === "Escape") {
              e.preventDefault();
              setLabelDraft(label ?? "");
            }
          }}
        />
      </div>
    </>
  );
}

/* ------------------------------------------------------------------ */
/* F2 · Tarea ligera + roll-up derivado                                */
/* ------------------------------------------------------------------ */

function TaskSection({ nodeId, title }: { nodeId: string; title: string }): JSX.Element {
  const S = useStrings();
  const tab = useActiveTab();
  const map = docToMap(tab.doc);
  const node = nodeById(map, nodeId);
  const setNodeTask = useApp((s) => s.setNodeTask);
  const notify = useApp((s) => s.notify);
  const task = node?.task;
  const rollup = taskRollupOf(map, nodeId);
  const [ownerDraft, setOwnerDraft] = useState(task?.owner ?? "");
  const lastId = useRef(nodeId);

  useEffect(() => {
    if (lastId.current !== nodeId) {
      lastId.current = nodeId;
      setOwnerDraft(task?.owner ?? "");
    } else if (document.activeElement?.getAttribute("data-testid") !== "insp-task-owner") {
      setOwnerDraft(task?.owner ?? "");
    }
  }, [nodeId, task?.owner]);

  const pct = task ? (task.status === "done" ? 100 : task.progress) : 0;
  const color = task ? ENRAMADA_TASK_STATUS_COLORS[task.status] : "var(--accent)";
  /* Fecha límite: aviso «Vencida» (rojo) o «Vence hoy» (ámbar) si la tarea no está hecha. */
  const dueState = task?.due ? enramadaDueStatus(task.due) : "";
  const dueOverdue = dueState === "overdue" && task?.status !== "done";
  const dueToday = dueState === "today" && task?.status !== "done";

  return (
    <section className="insp-section insp-sub" aria-label={S.tasks.title} data-testid="insp-task-section">
      <h3 className="insp-h3">
        {S.tasks.title}
        {rollup ? <span className="insp-tag">{S.tasks.rollup}</span> : null}
      </h3>

      {!task ? (
        <div className="btn-row">
          <button
            type="button"
            className="btn btn-sm"
            data-testid="insp-task-add"
            onClick={() => setNodeTask(nodeId, { status: "todo", progress: 0, priority: "medium", owner: "" })}
          >
            <Icon name="task" size={14} />
            <span>{S.tasks.add}</span>
          </button>
        </div>
      ) : (
        <>
          <div className="field">
            <span className="field-label">{S.tasks.status}</span>
            <div className="seg seg-wrap" role="group" aria-label={S.tasks.status}>
              {ENRAMADA_TASK_STATUSES.map((st) => (
                <button
                  key={st}
                  type="button"
                  className={`seg-btn seg-status${task.status === st ? " is-on" : ""}`}
                  data-testid={`insp-task-status-${st}`}
                  data-status={st}
                  aria-pressed={task.status === st}
                  style={task.status === st ? { borderColor: ENRAMADA_TASK_STATUS_COLORS[st] } : undefined}
                  onClick={() => {
                    if (task.status === st) return;
                    setNodeTask(nodeId, { status: st });
                    if (st === "done") notify(S.tasks.doneToast.replace("{title}", title));
                  }}
                >
                  <i className="task-dot" style={{ background: ENRAMADA_TASK_STATUS_COLORS[st] }} aria-hidden="true" />
                  {S.tasks.statuses[st]}
                </button>
              ))}
            </div>
          </div>

          <div className="field">
            <span className="field-label">
              {S.tasks.progress}: <strong data-testid="insp-task-pct">{pct}%</strong>
            </span>
            <div className="progress-row">
              <input
                type="range"
                className="task-range"
                data-testid="insp-task-progress"
                min={0}
                max={100}
                step={5}
                value={pct}
                aria-label={S.tasks.progress}
                style={{ accentColor: color }}
                onChange={(e) => {
                  const v = Number(e.target.value);
                  if (Number.isFinite(v)) setNodeTask(nodeId, { progress: v }, "progress");
                }}
              />
              <input
                type="number"
                className="field-input task-num"
                data-testid="insp-task-progress-num"
                min={0}
                max={100}
                step={5}
                value={pct}
                aria-label={S.tasks.progress}
                onChange={(e) => {
                  const v = Number(e.target.value);
                  if (Number.isFinite(v)) setNodeTask(nodeId, { progress: Math.max(0, Math.min(100, v)) }, "progress-num");
                }}
              />
            </div>
          </div>

          <div className="field">
            <span className="field-label">{S.tasks.priority}</span>
            <div className="seg" role="group" aria-label={S.tasks.priority}>
              {ENRAMADA_TASK_PRIORITIES.map((pr) => (
                <button
                  key={pr}
                  type="button"
                  className={`seg-btn${task.priority === pr ? " is-on" : ""}`}
                  data-testid={`insp-task-priority-${pr}`}
                  aria-pressed={task.priority === pr}
                  onClick={() => {
                    if (task.priority !== pr) setNodeTask(nodeId, { priority: pr });
                  }}
                >
                  {S.tasks.priorities[pr]}
                </button>
              ))}
            </div>
          </div>

          <label className="field">
            <span className="field-label">{S.tasks.owner}</span>
            <input
              className="field-input"
              data-testid="insp-task-owner"
              value={ownerDraft}
              maxLength={60}
              placeholder={S.tasks.ownerPlaceholder}
              spellCheck={false}
              autoComplete="off"
              onChange={(e) => {
                const v = e.target.value;
                setOwnerDraft(v);
                setNodeTask(nodeId, { owner: v }, "owner");
              }}
              onBlur={() => {
                setNodeTask(nodeId, { owner: ownerDraft.trim() });
                setOwnerDraft(ownerDraft.trim());
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  e.currentTarget.blur();
                }
              }}
            />
          </label>

          <div className="field">
            <label className="field-label" htmlFor={`insp-task-due-${nodeId}`}>
              {S.tasks.due}
            </label>
            <div className="task-due-row">
              <input
                id={`insp-task-due-${nodeId}`}
                type="date"
                className="field-input task-due-input"
                data-testid="insp-task-due"
                value={task.due ?? ""}
                aria-label={S.tasks.due}
                data-overdue={dueOverdue ? "true" : undefined}
                onChange={(e) => {
                  const v = e.target.value;
                  /* `due: ""` borra la fecha (el modelo la omite). */
                  setNodeTask(nodeId, { due: v });
                }}
              />
              {task.due ? (
                <button
                  type="button"
                  className="btn btn-sm task-due-clear"
                  data-testid="insp-task-due-clear"
                  title={S.tasks.dueClear}
                  aria-label={S.tasks.dueClear}
                  onClick={() => setNodeTask(nodeId, { due: "" })}
                >
                  <Icon name="close" size={13} />
                </button>
              ) : null}
            </div>
            {dueOverdue ? (
              <span className="task-due-note is-overdue" data-testid="insp-task-due-overdue" role="status">
                {S.tasks.dueOverdue}
              </span>
            ) : dueToday ? (
              <span className="task-due-note is-today" data-testid="insp-task-due-today" role="status">
                {S.tasks.dueToday}
              </span>
            ) : null}
          </div>

          <div className="btn-row">
            <button
              type="button"
              className="btn btn-sm btn-danger"
              data-testid="insp-task-remove"
              onClick={() => setNodeTask(nodeId, null)}
            >
              <Icon name="trash" size={14} />
              <span>{S.tasks.remove}</span>
            </button>
          </div>
        </>
      )}

      {rollup ? (
        <div className="rollup-box" data-testid="insp-rollup">
          <div className="rollup-row">
            <span className="rollup-label">{S.tasks.rollup}</span>
            <span className="rollup-text">
              {S.tasks.rollupText
                .replace("{done}", String(rollup.done))
                .replace("{total}", String(rollup.total))
                .replace("{pct}", String(rollup.progress))}
            </span>
          </div>
          <div className="rollup-bar" aria-hidden="true">
            <span
              className="rollup-fill"
              style={{
                width: `${rollup.progress}%`,
                background: ENRAMADA_TASK_STATUS_COLORS[rollup.status],
              }}
            />
          </div>
        </div>
      ) : null}
    </section>
  );
}

const EMPTY_TASK_FILTER = { status: "" as const, priority: "" as const };

/* ------------------------------------------------------------------ */
/* Filtro de tareas del mapa (misma acción de tienda que el HUD)        */
/* ------------------------------------------------------------------ */

function TaskFilterSection({
  map,
  open,
  onToggle,
}: {
  map: ReturnType<typeof docToMap>;
  open: boolean;
  onToggle: (id: string) => void;
}): JSX.Element {
  const S = useStrings();
  const tab = useActiveTab();
  const setTaskFilter = useApp((s) => s.setTaskFilter);
  const filter = tab.ui.taskFilter ?? EMPTY_TASK_FILTER;
  const filterOn = taskFilterActive(filter);
  const filterSummary = useMemo(() => taskFilterSummary(map, filter), [map, filter]);
  const hasTasks = useMemo(() => map.nodes.some((n) => !!n.task), [map]);
  const summary = filterOn
    ? `${filter.status ? S.tasks.statuses[filter.status] : S.tasks.filterAll} · ${
        filter.priority ? S.tasks.priorities[filter.priority] : S.tasks.filterAny
      }`
    : S.inspector.summaryNoFilter;

  return (
    <InspSection
      id="taskFilter"
      icon="filter"
      title={S.inspector.taskFilter}
      summary={summary}
      open={open}
      onToggle={onToggle}
    >
      <div className="insp-stack" data-testid="insp-task-filter">
        <div className="field" title={S.tasks.filterHint}>
          <span className="field-label">{S.tasks.status}</span>
          <div className="seg seg-wrap" role="group" aria-label={`${S.tasks.filter} · ${S.tasks.status}`} title={S.tasks.filterHint}>
            <button
              type="button"
              className={`seg-btn${!filter.status ? " is-on" : ""}`}
              data-testid="insp-filter-status-all"
              aria-pressed={!filter.status}
              title={S.tasks.filterAnyState}
              onClick={() => setTaskFilter({ status: "", priority: filter.priority ?? "" })}
            >
              {S.tasks.filterAll}
            </button>
            {ENRAMADA_TASK_STATUSES.map((st) => (
              <button
                key={st}
                type="button"
                className={`seg-btn seg-status${filter.status === st ? " is-on" : ""}`}
                data-testid={`insp-filter-status-${st}`}
                data-status={st}
                aria-pressed={filter.status === st}
                title={S.tasks.filterTipStatus.replace("{value}", S.tasks.statuses[st])}
                onClick={() => setTaskFilter({ status: filter.status === st ? "" : st, priority: filter.priority ?? "" })}
              >
                <i className="task-dot" data-status={st} aria-hidden="true" />
                {S.tasks.statuses[st]}
              </button>
            ))}
          </div>
        </div>
        <div className="field" title={S.tasks.filterHint}>
          <span className="field-label">{S.tasks.priority}</span>
          <div className="seg seg-wrap" role="group" aria-label={`${S.tasks.filter} · ${S.tasks.priority}`} title={S.tasks.filterHint}>
            <button
              type="button"
              className={`seg-btn${!filter.priority ? " is-on" : ""}`}
              data-testid="insp-filter-prio-all"
              aria-pressed={!filter.priority}
              title={S.tasks.filterAnyPriority}
              onClick={() => setTaskFilter({ status: filter.status ?? "", priority: "" })}
            >
              {S.tasks.filterAny}
            </button>
            {ENRAMADA_TASK_PRIORITIES.map((pr) => (
              <button
                key={pr}
                type="button"
                className={`seg-btn${filter.priority === pr ? " is-on" : ""}`}
                data-testid={`insp-filter-prio-${pr}`}
                data-priority={pr}
                aria-pressed={filter.priority === pr}
                title={S.tasks.filterTipPriority.replace("{value}", S.tasks.priorities[pr])}
                onClick={() => setTaskFilter({ status: filter.status ?? "", priority: filter.priority === pr ? "" : pr })}
              >
                {S.tasks.priorities[pr]}
              </button>
            ))}
          </div>
        </div>
        {filterOn ? (
          <div className="insp-filter-foot">
            <span className="hud-filter-count is-on" data-testid="insp-filter-count" aria-live="polite">
              {filterSummary.total === 0 || !hasTasks
                ? S.tasks.filterEmpty
                : S.tasks.filterCount
                    .replace("{match}", String(filterSummary.match))
                    .replace("{total}", String(filterSummary.total))}
            </span>
            <button
              type="button"
              className="btn btn-sm"
              data-testid="insp-filter-clear"
              onClick={() => setTaskFilter({ status: "", priority: "" })}
              title={S.tasks.filterClear}
            >
              <Icon name="close" size={12} />
              <span>{S.tasks.filterClear}</span>
            </button>
          </div>
        ) : null}
      </div>
    </InspSection>
  );
}

/* ------------------------------------------------------------------ */
/* F2 · Escena: disposición (recolocar) + galería de temas             */
/* ------------------------------------------------------------------ */

function LayoutField({ map }: { map: ReturnType<typeof docToMap> }): JSX.Element {
  const S = useStrings();
  const tab = useActiveTab();
  const recolocar = useApp((s) => s.recolocar);
  const setLayoutChoice = useApp((s) => s.setLayoutChoice);
  const setPlacementMode = useApp((s) => s.setPlacementMode);
  const choice: EnramadaLayout = isEnramadaLayout(tab.ui.layout) ? tab.ui.layout : ENRAMADA_DEFAULT_LAYOUT;
  const placeMode = placementModeOf(tab.ui.mode);
  const modeHintOf = (mode: PlacementMode): string =>
    mode === "free" ? S.layout.modeFreeHint : mode === "hybrid" ? S.layout.modeHybridHint : S.layout.modeStructuredHint;
  const pinned = countPinned(map);
  const sel = tab.selectionId ? nodeById(map, tab.selectionId) : null;
  const canBranch = !!sel && sel.parentId !== null;
  return (
    <div className="field" data-testid="insp-layout">
      <span className="field-label">{S.layout.modeTitle}</span>
      <div
        className="seg seg-mode"
        role="group"
        aria-label={S.layout.modeTitle}
        title={modeHintOf(placeMode)}
      >
        <button
          type="button"
          className={`seg-btn${placeMode === "free" ? " is-on" : ""}`}
          data-testid="insp-mode-free"
          aria-pressed={placeMode === "free"}
          aria-label={`${S.layout.modeTitle}: ${S.layout.modeFree}`}
          title={S.layout.modeFreeHint}
          onClick={() => setPlacementMode("free")}
        >
          {S.layout.modeFree}
        </button>
        <button
          type="button"
          className={`seg-btn${placeMode === "hybrid" ? " is-on" : ""}`}
          data-testid="insp-mode-estructurado"
          aria-pressed={placeMode === "hybrid"}
          aria-label={`${S.layout.modeTitle}: ${S.layout.modeHybrid}`}
          title={S.layout.modeHybridHint}
          onClick={() => setPlacementMode("hybrid")}
        >
          {S.layout.modeHybrid}
        </button>
        <button
          type="button"
          className={`seg-btn${placeMode === "structured" ? " is-on" : ""}`}
          data-testid="insp-mode-structured"
          aria-pressed={placeMode === "structured"}
          aria-label={`${S.layout.modeTitle}: ${S.layout.modeStructured}`}
          title={S.layout.modeStructuredHint}
          onClick={() => setPlacementMode("structured")}
        >
          {S.layout.modeStructured}
        </button>
      </div>
      <span className="field-label">{S.layout.title}</span>
      <div className="layout-grid" role="group" aria-label={S.layout.title}>
        {ENRAMADA_LAYOUTS.map((lay) => (
          <button
            key={lay}
            type="button"
            className={`seg-btn layout-btn${choice === lay ? " is-on" : ""}`}
            data-testid={`insp-layout-${lay}`}
            aria-pressed={choice === lay}
            onClick={() => setLayoutChoice(lay)}
          >
            {S.layout[lay]}
          </button>
        ))}
      </div>
      <div className="btn-row">
        <button
          type="button"
          className="btn btn-primary btn-sm"
          data-testid="insp-recolocar"
          title={S.layout.recolocarHint}
          onClick={() => recolocar(choice, false)}
        >
          <Icon name="layout" size={14} />
          <span>{S.layout.recolocar}</span>
          {pinned > 0 ? <span className="btn-badge">{pinned} {S.layout.pinned.toLowerCase()}</span> : null}
        </button>
        <button
          type="button"
          className="btn btn-sm"
          data-testid="insp-recolocar-all"
          title={S.layout.recolocarHint}
          onClick={() => recolocar(choice, true)}
        >
          <Icon name="layout" size={14} />
          <span>{S.layout.recolocarAll}</span>
        </button>
        {canBranch && sel ? (
          <button
            type="button"
            className="btn btn-sm"
            data-testid="insp-recolocar-branch"
            title={S.layout.recolocarBranchHint}
            onClick={() => recolocar(choice, false, sel.id)}
          >
            <Icon name="layout" size={14} />
            <span>{S.layout.recolocarBranch}</span>
          </button>
        ) : null}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Texto del nexo: rótulo semántico padre→hijo + acabado (text-art)    */
/* ------------------------------------------------------------------ */

/** Debounce del campo «Texto del nexo» antes de confirmar en el mapa (ms). */
const LINK_TEXT_DEBOUNCE_MS = 450;

interface LinkTextBlockProps {
  node: EnramadaNode;
  lang: Lang;
  theme: EnramadaThemeName;
  effectiveLink: EnramadaLink;
  hasChildren: boolean;
}

/**
 * Campos de «Nexo de entrada»: «Texto del nexo» (borrador local que confirma
 * con debounce, Enter o blur en UN changeset; vaciarlo quita el rótulo con
 * null) + galería visual «Acabado» (Normal · Auto (tema) · 10 estilos
 * text-art con miniaturas dibujadas) + acción en cascada del acabado a los
 * hijos/descendencia (nunca el texto) + «Posición automática» del rótulo
 * (borra el override manual `linkTextT`).
 */
function LinkTextBlock({ node, lang, theme, effectiveLink, hasChildren }: LinkTextBlockProps): JSX.Element {
  const setNodeLinkText = useApp((s) => s.setNodeLinkText);
  const setNodeLinkTextArt = useApp((s) => s.setNodeLinkTextArt);
  const setNodeLinkTextMode = useApp((s) => s.setNodeLinkTextMode);
  const setLinkTextArtCascade = useApp((s) => s.setLinkTextArtCascade);
  const setNodeLinkTextT = useApp((s) => s.setNodeLinkTextT);
  const setNodeLinkTextSize = useApp((s) => s.setNodeLinkTextSize);
  const setLinkTextSizeCascade = useApp((s) => s.setLinkTextSizeCascade);
  const LSize = linkTextSizeLabels(lang);
  const value = node.linkText ?? "";
  const art: EnramadaLinkTextArt = node.linkTextArt ?? "none";
  const mode: EnramadaLinkTextMode = cleanEnramadaLinkTextMode(node.linkTextMode) ?? "badge";
  const organicEligible = organicLinkLabelEligible(value);
  const resolved = resolveLinkTextArt(art, theme, effectiveLink);
  const linkGraphic = cleanLinkTextGraphic(node.linkTextGraphic);
  const linkAutoPx = linkGraphic ? ENRAMADA_LINK_TEXT_SIZE_DEFAULT : linkTextStyleMetrics(resolved).fontSize;
  const manualT = cleanEnramadaLinkTextT(node.linkTextT);

  const [draft, setDraft] = useState(value);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const draftRef = useRef(value);
  const valueRef = useRef(value);
  /** Texto en espera del debounce (null = nada pendiente). */
  const pendingRef = useRef<string | null>(null);
  const timerRef = useRef<number | null>(null);
  valueRef.current = value;

  const clearTimer = (): void => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  };
  /** Confirma el borrador (limpiado; vacío → null) en UN changeset. */
  const commit = (raw: string, normalizeDraft: boolean): void => {
    clearTimer();
    const hadPending = pendingRef.current !== null;
    pendingRef.current = null;
    const clean = cleanEnramadaLinkText(raw) ?? "";
    if (normalizeDraft) {
      draftRef.current = clean;
      setDraft(clean);
    }
    if (!hadPending && clean === valueRef.current) return;
    setNodeLinkText(node.id, clean || null);
  };
  const queue = (raw: string): void => {
    pendingRef.current = raw;
    clearTimer();
    timerRef.current = window.setTimeout(() => {
      timerRef.current = null;
      commit(raw, false);
    }, LINK_TEXT_DEBOUNCE_MS);
  };
  /* Al desmontar (cierre de Ficha, cambio de nodo/pestaña): aplica lo pendiente. */
  useEffect(() => {
    return () => {
      const p = pendingRef.current;
      pendingRef.current = null;
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      if (p !== null) {
        const clean = cleanEnramadaLinkText(p) ?? "";
        useApp.getState().setNodeLinkText(node.id, clean || null);
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  /* Sincroniza con cambios externos (undo/redo, otra acción) si no hay borrador pendiente ni foco. */
  useEffect(() => {
    if (pendingRef.current !== null) return;
    const el = inputRef.current;
    if (el && typeof document !== "undefined" && document.activeElement === el) return;
    if (value === draftRef.current) return;
    draftRef.current = value;
    setDraft(value);
  }, [value]);

  const artLabel = (id: EnramadaLinkTextArt): string =>
    cxT(lang, cxFlat(ENRAMADA_LINK_TEXT_ART_LABELS[id], lang), cxFlat(ENRAMADA_LINK_TEXT_ART_LABELS[id], lang), ART_LABELS_PT[id], (ART_LABELS_FR[id] ?? ENRAMADA_LINK_TEXT_ART_LABELS[id].en), (ART_LABELS_DE[id] ?? ENRAMADA_LINK_TEXT_ART_LABELS[id].en));
  const pickArt = (id: EnramadaLinkTextArt): void => {
    setNodeLinkTextArt(node.id, id === "none" ? null : id);
  };
  const autoPosTitle =
    manualT === undefined
      ? tr(lang, "El rótulo ya está en su mejor tramo libre (automático).", "The label is already at its best free stretch (automatic).", "O rótulo já está no seu melhor trecho livre (automático).", "Le libellé est déjà dans son meilleur espace libre (automatique).", "Die Beschriftung liegt bereits im besten freien Abschnitt (automatisch).")
      : tr(lang, "Quitar la posición manual y volver a colocar el rótulo en su mejor tramo libre.", "Clear the manual position and let the label return to its best free stretch.", "Remover a posição manual e voltar a colocar o rótulo no seu melhor trecho livre.", "Retirer la position manuelle et replacer le libellé dans son meilleur espace libre.", "Manuelle Position entfernen und die Beschriftung wieder im besten freien Abschnitt platzieren.");

  return (
    <>
      <label className="field">
        <span className="field-label">{tr(lang, "Texto del nexo", "Link text", "Texto do nexo", "Texte du lien", "Linktext")}</span>
        <input
          ref={inputRef}
          type="text"
          className="field-input"
          data-testid="insp-link-text"
          maxLength={ENRAMADA_MAX_LINK_TEXT}
          placeholder={tr(lang, "causa, incluye, ejemplo…", "causes, includes, example…", "causa, inclui, exemplo…", "cause, inclut, exemple…", "Ursache, enthält, Beispiel…")}
          value={draft}
          autoComplete="off"
          spellCheck={false}
          onChange={(e) => {
            const next = e.target.value;
            draftRef.current = next;
            setDraft(next);
            queue(next);
          }}
          onBlur={() => commit(draftRef.current, true)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              commit(draftRef.current, true);
            } else if (e.key === "Escape") {
              e.preventDefault();
              clearTimer();
              pendingRef.current = null;
              draftRef.current = valueRef.current;
              setDraft(valueRef.current);
            }
          }}
        />
      </label>
      <span className="field-label">{tr(lang, "Acabado", "Finish", "Acabamento", "Finition", "Abschluss")}</span>
      <LinkTextStyleGallery
        art={art}
        resolved={resolved}
        theme={theme}
        link={effectiveLink}
        lang={lang}
        testIdPrefix="insp-link-text-art"
        optionClass="insp-link-art-opt"
        columns={4}
        onPick={pickArt}
      />
      {art === "auto" ? (
        <p className="field-hint" data-testid="insp-link-text-art-resolved">
          {cxFmt(lang, "Auto: {v0} — lo decide el tema y la familia del nexo.", "Auto: {v0} — decided by the theme and link family.", { v0: artLabel(resolved) }, "Auto: {v0} — decidido pelo tema e pela família do nexo.", "Auto : {v0} — décidé par le thème et la famille du lien.", "Auto: {v0} — bestimmt durch Design und Linkfamilie.")}
        </p>
      ) : null}
      <div className="insp-link-mode-block" data-testid="insp-link-text-mode">
        <span className="field-label">{tr(lang, "Trazado del rótulo", "Label layout", "Traçado do rótulo", "Tracé du libellé", "Beschriftungsverlauf")}</span>
        <div className="insp-link-mode-actions">
          <button
            type="button"
            className="btn btn-sm"
            data-testid="insp-link-text-mode-badge"
            aria-pressed={mode === "badge"}
            onClick={() => setNodeLinkTextMode(node.id, null)}
          >
            {tr(lang, "Badge (píldora)", "Badge (pill)", "Badge (pílula)", "Badge (pastille)", "Badge (Pille)")}
          </button>
          <button
            type="button"
            className="btn btn-sm"
            data-testid="insp-link-text-mode-organico"
            aria-pressed={mode === "organico"}
            onClick={() => setNodeLinkTextMode(node.id, "organico")}
          >
            {tr(lang, "Orgánico decreciente", "Organic tapering", "Orgânico decrescente", "Organique décroissant", "Organisch abnehmend")}
          </button>
        </div>
        <p className="field-hint" data-testid="insp-link-text-mode-hint">
          {tr(lang, "El texto sigue la curva y nace alto y se afina hasta el 55 %. Solo rótulos cortos (máx. 2 palabras / 16 caracteres); si se pasa, cae a badge.", "Text follows the curve, starts tall and tapers to 55 %. Short labels only (max 2 words / 16 chars); longer ones fall back to badge.", "O texto segue a curva, nasce alto e afina até 55 %. Só rótulos curtos (máx. 2 palavras / 16 caracteres); se passar, cai para badge.", "Le texte suit la courbe, démarre haut et s'affine jusqu'à 55 %. Libellés courts uniquement (max 2 mots / 16 caractères) ; sinon retour au badge.", "Text folgt der Kurve, startet hoch und läuft bis 55 % aus. Nur kurze Beschriftungen (max. 2 Wörter / 16 Zeichen); sonst Badge.")}
        </p>
        {mode === "organico" && value.trim() && !organicEligible ? (
          <p className="field-hint" data-testid="insp-link-text-mode-fallback">
            {cxFmt(lang, "Este texto supera {v0} palabras o {v1} caracteres: se verá como badge.", "This text exceeds {v0} words or {v1} characters: it will render as a badge.", { v0: ENRAMADA_ORGANIC_MAX_WORDS, v1: ENRAMADA_ORGANIC_MAX_CHARS }, "Este texto excede {v0} palavras ou {v1} caracteres: será exibido como badge.", "Ce texte dépasse {v0} mots ou {v1} caractères : il s'affichera en badge.", "Dieser Text überschreitet {v0} Wörter oder {v1} Zeichen: er erscheint als Badge.")}
          </p>
        ) : null}
      </div>
      {!value && !draft.trim() ? (
        <p className="field-hint">
          {tr(lang, "El acabado se aplica cuando el nexo tiene texto.", "The finish applies once the link has text.", "O acabamento é aplicado quando o nexo tem texto.", "La finition s'applique dès que le lien a du texte.", "Der Abschluss wird angewendet, sobald der Link Text hat.")}
        </p>
      ) : null}
      <button
        type="button"
        className="btn"
        data-testid="insp-link-text-cascade"
        disabled={!hasChildren}
        title={
          !hasChildren
            ? tr(lang, "Este nodo no tiene hijos: no hay nexos descendientes que cambiar.", "This node has no children: no descendant links to change.", "Este nó não tem filhos: não há nexos descendentes para alterar.", "Ce nœud n'a pas d'enfants : aucun lien descendant à modifier.", "Dieser Knoten hat keine Kinder: keine untergeordneten Links zu ändern.")
            : tr(lang, "Aplica este acabado a los nexos de los hijos y descendencia (no cambia sus textos).", "Apply this finish to the links of children and descendants (their texts stay unchanged).", "Aplica este acabamento aos nexos dos filhos e descendentes (não altera seus textos).", "Applique cette finition aux liens des enfants et descendants (leurs textes restent inchangés).", "Wendet diesen Abschluss auf die Links von Kindern und Nachfahren an (ihre Texte bleiben unverändert).")
        }
        onClick={() => setLinkTextArtCascade(node.id, node.linkTextArt ?? null)}
      >
        {tr(lang, "Aplicar acabado a los hijos", "Apply finish to children", "Aplicar acabamento aos filhos", "Appliquer la finition aux enfants", "Abschluss auf Kinder anwenden")}
      </button>
      <div className="insp-link-pos-row">
        <button
          type="button"
          className="btn"
          data-testid="insp-link-text-auto-pos"
          disabled={manualT === undefined}
          title={autoPosTitle}
          onClick={() => setNodeLinkTextT(node.id, null)}
        >
          {tr(lang, "Posición automática", "Automatic position", "Posição automática", "Position automatique", "Automatische Position")}
        </button>
        {manualT !== undefined ? (
          <span className="field-hint" data-testid="insp-link-text-pos-value">
            {cxFmt(lang, "Posición manual: {v0} %", "Manual position: {v0}%", { v0: Math.round(manualT * 100) }, "Posição manual: {v0} %", "Position manuelle : {v0} %", "Manuelle Position: {v0} %")}
          </span>
        ) : null}
      </div>
      <div className="insp-link-size-block" data-testid="insp-link-text-size-block">
        <span className="field-label">{LSize.groupLabel}</span>
        <div className="insp-link-size-actions">
          <LinkTextSizeControl
            testIdPrefix="insp-link-text-size"
            lang={lang}
            value={cleanEnramadaLinkTextSize(node.linkTextSize)}
            autoPx={linkAutoPx}
            onChange={(s) => setNodeLinkTextSize(node.id, s)}
          />
          <button
            type="button"
            className="btn"
            data-testid="insp-link-text-size-cascade"
            disabled={!hasChildren}
            title={hasChildren ? LSize.cascadeTitle : LSize.cascadeLeafTitle}
            onClick={() => setLinkTextSizeCascade(node.id, node.linkTextSize ?? null)}
          >
            {LSize.cascade}
          </button>
        </div>
      </div>
    </>
  );
}

/* ------------------------------------------------------------------ */
/* ------------------------------------------------------------------ */
/* Relaciones cruzadas («Temas relacionados»)                          */
/* ------------------------------------------------------------------ */

/** Debounce del campo «Etiqueta» de una relación antes de confirmar (ms). */
const REL_LABEL_DEBOUNCE_MS = 450;

/** Título recortado a una línea para listas/selects del Inspector. */
function truncateRelTitle(title: string, max = 34): string {
  const s = (title ?? "").replace(/\s+/g, " ").trim();
  if (s.length <= max) return s;
  return s.slice(0, Math.max(1, max - 1)).trimEnd() + "…";
}

/** Opciones de grosor del Inspector (0.5..3; incluye el valor actual si es atípico). */
function relWidthChoices(current: unknown): number[] {
  const base = [0.5, 1, 1.5, 2, 2.5, 3];
  const cur = typeof current === "number" && Number.isFinite(current) ? Math.round(current * 100) / 100 : 1;
  if (!base.includes(cur)) base.push(cur);
  return base.sort((a, b) => a - b);
}

interface RelationshipRowProps {
  rel: EnramadaRelationship;
  otherTitle: string;
  dir: "out" | "in";
  lang: Lang;
}

/**
 * Una relación del nodo: dirección + título del otro extremo (`→`/`←`),
 * etiqueta con borrador/debounce (Enter/blur confirman; vaciar la quita),
 * tipo semántico con punto de color (`insp-rel-type-*`), estilo (incluye
 * Dotted), flecha (`insp-rel-arrow-*`), grosor (`insp-rel-width-*`),
 * repeticiones (`insp-rel-repeat-*`), acabado text-art, botón «Curva
 * automática» si hay `bend` manual y borrar.
 */
function RelationshipRow({ rel, otherTitle, dir, lang }: RelationshipRowProps): JSX.Element {
  const updateRelationship = useApp((s) => s.updateRelationship);
  const removeRelationship = useApp((s) => s.removeRelationship);
  const value = rel.label ?? "";
  const style = rel.style ?? "arc";
  const art: EnramadaLinkTextArt = rel.textArt ?? "none";
  const typeDef = rel.type ? relationshipTypeDef(rel.type) : undefined;
  const typeVal = typeDef ? typeDef.id : "";
  const arrowVal: EnramadaRelationshipArrow = rel.arrow ?? "end";
  const widthVal = typeof rel.width === "number" && Number.isFinite(rel.width) ? Math.round(rel.width * 100) / 100 : 1;
  const repeatVal =
    typeof rel.labelRepeat === "number" && Number.isFinite(rel.labelRepeat)
      ? Math.max(1, Math.min(6, Math.round(rel.labelRepeat)))
      : 1;

  const [draft, setDraft] = useState(value);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const draftRef = useRef(value);
  const valueRef = useRef(value);
  /** Texto en espera del debounce (null = nada pendiente). */
  const pendingRef = useRef<string | null>(null);
  const timerRef = useRef<number | null>(null);
  valueRef.current = value;

  const clearTimer = (): void => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  };
  /** Confirma el borrador (limpiado; vacío → null quita la etiqueta) en UN changeset. */
  const commit = (raw: string, normalizeDraft: boolean): void => {
    clearTimer();
    const hadPending = pendingRef.current !== null;
    pendingRef.current = null;
    const clean = cleanEnramadaLinkText(raw) ?? "";
    if (normalizeDraft) {
      draftRef.current = clean;
      setDraft(clean);
    }
    if (!hadPending && clean === valueRef.current) return;
    updateRelationship(rel.id, { label: clean || null });
  };
  const queue = (raw: string): void => {
    pendingRef.current = raw;
    clearTimer();
    timerRef.current = window.setTimeout(() => {
      timerRef.current = null;
      commit(raw, false);
    }, REL_LABEL_DEBOUNCE_MS);
  };
  /* Al desmontar (cierre de Ficha, cambio de nodo/pestaña): aplica lo pendiente. */
  useEffect(() => {
    return () => {
      const p = pendingRef.current;
      pendingRef.current = null;
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      if (p !== null) {
        const clean = cleanEnramadaLinkText(p) ?? "";
        useApp.getState().updateRelationship(rel.id, { label: clean || null });
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  /* Sincroniza con cambios externos (undo/redo, otra acción) si no hay borrador pendiente ni foco. */
  useEffect(() => {
    if (pendingRef.current !== null) return;
    const el = inputRef.current;
    if (el && typeof document !== "undefined" && document.activeElement === el) return;
    if (value === draftRef.current) return;
    draftRef.current = value;
    setDraft(value);
  }, [value]);

  const deleteLabel = tr(lang, "Borrar relación", "Delete relationship", "Excluir relação", "Supprimer la relation", "Beziehung entfernen");

  return (
    <div className="rel-row" data-testid={`insp-rel-row-${rel.id}`}>
      <div className="rel-row-head">
        <span className="rel-row-dir" aria-hidden="true">
          {dir === "out" ? "→" : "←"}
        </span>
        <span className="rel-row-other" title={otherTitle} data-testid={`insp-rel-other-${rel.id}`}>
          {truncateRelTitle(otherTitle)}
        </span>
        <button
          type="button"
          className="rel-del"
          data-testid={`insp-rel-delete-${rel.id}`}
          aria-label={deleteLabel}
          title={deleteLabel}
          onClick={() => removeRelationship(rel.id)}
        >
          <Icon name="trash" size={13} />
        </button>
      </div>
      <input
        ref={inputRef}
        type="text"
        className="field-input"
        data-testid={`insp-rel-label-${rel.id}`}
        maxLength={ENRAMADA_MAX_LINK_TEXT}
        placeholder={tr(lang, "Etiqueta (opcional)", "Label (optional)", "Etiqueta (opcional)", "Libellé (facultatif)", "Beschriftung (optional)")}
        aria-label={tr(lang, "Etiqueta de la relación", "Relationship label", "Etiqueta da relação", "Libellé de la relation", "Beziehungsbeschriftung")}
        value={draft}
        autoComplete="off"
        spellCheck={false}
        onChange={(e) => {
          const next = e.target.value;
          draftRef.current = next;
          setDraft(next);
          queue(next);
        }}
        onBlur={() => commit(draftRef.current, true)}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            commit(draftRef.current, true);
          } else if (e.key === "Escape") {
            e.preventDefault();
            clearTimer();
            pendingRef.current = null;
            draftRef.current = valueRef.current;
            setDraft(valueRef.current);
          }
        }}
      />
      <div className="insp-link-size-actions" style={{ marginTop: 6 }}>
        <LinkTextSizeControl
          testIdPrefix={`insp-rel-size-${rel.id}`}
          forRelationship
          compact
          lang={lang}
          value={cleanEnramadaLinkTextSize(rel.linkTextSize)}
          autoPx={rel.linkTextGraphic ? ENRAMADA_LINK_TEXT_SIZE_DEFAULT : linkTextStyleMetrics(rel.textArt ?? "none").fontSize}
          onChange={(s) => updateRelationship(rel.id, { linkTextSize: s }, "linkTextSize")}
        />
      </div>
      <div className="rel-row-selects">
        <label className="rel-row-field">
          <span className="field-label">{tr(lang, "Tipo", "Type", "Tipo", "Type", "Typ")}</span>
          <span className="rel-row-type-wrap">
            <span
              className="rel-type-dot"
              style={{ background: typeDef?.color ?? "var(--text-faint, #74818f)" }}
              aria-hidden="true"
            />
            <select
              className="field-input"
              data-testid={`insp-rel-type-${rel.id}`}
              value={typeVal}
              onChange={(e) => {
                const next = e.target.value;
                updateRelationship(rel.id, { type: next || null });
              }}
            >
              <option value="">{tr(lang, "Sin tipo", "No type", "Sem tipo", "Sans type", "Ohne Typ")}</option>
              {ENRAMADA_RELATIONSHIP_TYPES.map((t) => (
                <option key={t.id} value={t.id}>
                  {cxFlat(t.label, lang)}
                </option>
              ))}
            </select>
          </span>
        </label>
        <label className="rel-row-field">
          <span className="field-label">{tr(lang, "Estilo", "Style", "Estilo", "Style", "Stil")}</span>
          <select
            className="field-input"
            data-testid={`insp-rel-style-${rel.id}`}
            value={style}
            onChange={(e) => {
              const next = e.target.value;
              if ((ENRAMADA_RELATIONSHIP_STYLES as readonly string[]).includes(next)) {
                updateRelationship(rel.id, { style: next as EnramadaRelationshipStyle });
              }
            }}
          >
            {ENRAMADA_RELATIONSHIP_STYLES.map((id) => (
              <option key={id} value={id}>
                {cxT(lang, ((cxFlatOpt(ENRAMADA_RELATIONSHIP_STYLE_LABELS[id], lang) ?? id) ?? ""), ((cxFlatOpt(ENRAMADA_RELATIONSHIP_STYLE_LABELS[id], lang) ?? id) ?? ""), REL_STYLE_LABELS_PT[id], (cxFlatOpt(ENRAMADA_RELATIONSHIP_STYLE_LABELS[id], lang) ?? id), (cxFlatOpt(ENRAMADA_RELATIONSHIP_STYLE_LABELS[id], lang) ?? id))}
              </option>
            ))}
          </select>
        </label>
        <label className="rel-row-field">
          <span className="field-label">{tr(lang, "Flecha", "Arrow", "Seta", "Flèche", "Pfeil")}</span>
          <select
            className="field-input"
            data-testid={`insp-rel-arrow-${rel.id}`}
            value={arrowVal}
            onChange={(e) => {
              const next = e.target.value;
              updateRelationship(rel.id, { arrow: next === "end" ? null : next });
            }}
          >
            <option value="end">{tr(lang, "Final", "End", "Final", "Fin", "Ende")}</option>
            <option value="both">{tr(lang, "Ambas", "Both", "Ambas", "Les deux", "Beide")}</option>
            <option value="none">{tr(lang, "Ninguna", "None", "Nenhuma", "Aucune", "Keine")}</option>
          </select>
        </label>
        <label className="rel-row-field">
          <span className="field-label">{tr(lang, "Grosor", "Width", "Espessura", "Épaisseur", "Stärke")}</span>
          <select
            className="field-input"
            data-testid={`insp-rel-width-${rel.id}`}
            value={String(widthVal)}
            onChange={(e) => {
              const w = Number(e.target.value);
              updateRelationship(rel.id, { width: Number.isFinite(w) ? (w === 1 ? null : w) : null });
            }}
          >
            {relWidthChoices(widthVal).map((w) => (
              <option key={w} value={String(w)}>
                {w}×
              </option>
            ))}
          </select>
        </label>
        <label className="rel-row-field">
          <span className="field-label">{tr(lang, "Repeticiones", "Repeats", "Repetições", "Répétitions", "Wiederholungen")}</span>
          <select
            className="field-input"
            data-testid={`insp-rel-repeat-${rel.id}`}
            value={String(repeatVal)}
            onChange={(e) => {
              const n = Math.max(1, Math.min(6, Math.round(Number(e.target.value) || 1)));
              updateRelationship(rel.id, { labelRepeat: n <= 1 ? null : n });
            }}
          >
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <option key={n} value={String(n)}>
                {n}
              </option>
            ))}
          </select>
        </label>
        <label className="rel-row-field">
          <span className="field-label">{tr(lang, "Acabado", "Finish", "Acabamento", "Finition", "Abschluss")}</span>
          <select
            className="field-input"
            data-testid={`insp-rel-art-${rel.id}`}
            value={art}
            onChange={(e) => updateRelationship(rel.id, { textArt: e.target.value as EnramadaLinkTextArt })}
          >
            {ENRAMADA_LINK_TEXT_ART_IDS.map((id) => (
              <option key={id} value={id}>
                {cxT(lang, cxFlat(ENRAMADA_LINK_TEXT_ART_LABELS[id], lang), cxFlat(ENRAMADA_LINK_TEXT_ART_LABELS[id], lang), ART_LABELS_PT[id], (ART_LABELS_FR[id] ?? ENRAMADA_LINK_TEXT_ART_LABELS[id].en), (ART_LABELS_DE[id] ?? ENRAMADA_LINK_TEXT_ART_LABELS[id].en))}
              </option>
            ))}
          </select>
        </label>
      </div>
      {rel.bend !== undefined || rel.labelT !== undefined ? (
        <div className="rel-row-resets">
          {rel.bend !== undefined ? (
            <button
              type="button"
              className="rel-row-reset"
              data-testid={`insp-rel-reset-curve-${rel.id}`}
              title={tr(lang, "Quitar la comba manual y volver a la curva automática", "Clear the manual bend and go back to the automatic curve", "Remover a curva manual e voltar à curva automática", "Retirer la courbe manuelle et revenir à la courbe automatique", "Manuelle Krümmung entfernen und zur automatischen Kurve zurückkehren")}
              onClick={() => updateRelationship(rel.id, { bend: null, bendPos: null })}
            >
              <Icon name="undo" size={12} />
              <span>{tr(lang, "Curva automática", "Automatic curve", "Curva automática", "Courbe automatique", "Automatische Kurve")}</span>
            </button>
          ) : null}
          {rel.labelT !== undefined ? (
            <button
              type="button"
              className="rel-row-reset"
              data-testid={`insp-rel-reset-label-${rel.id}`}
              title={tr(lang, "Quitar la posición manual del texto y volver a la automática", "Clear the manual text position and go back to automatic", "Remover a posição manual do texto e voltar à automática", "Retirer la position manuelle du texte et revenir à l'automatique", "Manuelle Textposition entfernen und zur automatischen zurückkehren")}
              onClick={() => updateRelationship(rel.id, { labelT: null })}
            >
              <Icon name="undo" size={12} />
              <span>{tr(lang, "Posición automática", "Automatic position", "Posição automática", "Position automatique", "Automatische Position")}</span>
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

interface RelationshipsBlockProps {
  node: EnramadaNode;
  map: EnramadaMap;
  lang: Lang;
}

/**
 * Sección «Relaciones» del nodo seleccionado (también para la raíz): lista de
 * relaciones donde el nodo es `from` («→ otro») o `to` («← otro») con
 * etiqueta/estilo/acabado/borrar + formulario de alta hacia otro nodo.
 */
function RelationshipsBlock({ node, map, lang }: RelationshipsBlockProps): JSX.Element {
  const addRelationship = useApp((s) => s.addRelationship);
  const rels = map.relationships ?? [];
  const byId = new Map<string, EnramadaNode>();
  for (const n of map.nodes) byId.set(n.id, n);
  const touching = rels.filter((r) => r.from === node.id || r.to === node.id);
  const others = map.nodes.filter((n) => n.id !== node.id);
  const [target, setTarget] = useState("");
  const [label, setLabel] = useState("");
  const [addType, setAddType] = useState<EnramadaRelationshipType>("otro");
  const effectiveTarget = target && target !== node.id && byId.has(target) ? target : "";
  const pairExists =
    !!effectiveTarget &&
    rels.some(
      (r) =>
        (r.from === node.id && r.to === effectiveTarget) || (r.from === effectiveTarget && r.to === node.id),
    );
  const canAdd = others.length > 0 && !!effectiveTarget && !pairExists;
  const submit = (): void => {
    if (!canAdd) return;
    const clean = cleanEnramadaLinkText(label);
    /* Etiqueta: texto libre o, si está vacío, la etiqueta del tipo en el idioma activo. */
    const finalLabel = clean || (relationshipTypeLabel(addType, normLang(lang)) ?? "") || tr(lang, "Relación", "Relationship", "Relação", "Relation", "Beziehung");
    addRelationship(node.id, effectiveTarget, { type: addType, label: finalLabel });
    setLabel("");
    setTarget("");
  };

  return (
    <div className="insp-stack rel-block" data-testid="insp-relationships">
      {touching.length === 0 ? (
        <p className="field-hint" data-testid="insp-rel-empty">
          {tr(lang, "Aún no hay relaciones. Crea una hacia otro nodo del mapa: se dibuja como un arco con etiqueta.", "No relationships yet. Create one to another node of the map: it is drawn as an arc with a label.", "Ainda não há relações. Crie uma para outro nó do mapa: ela é desenhada como um arco com etiqueta.", "Aucune relation pour l'instant. Créez-en une vers un autre nœud de la carte : elle est dessinée comme un arc avec un libellé.", "Noch keine Beziehungen. Erstelle eine zu einem anderen Kartenknoten: Sie wird als Bogen mit Beschriftung gezeichnet.")}
        </p>
      ) : (
        <div className="rel-list">
          {touching.map((r) => {
            const dir: "out" | "in" = r.from === node.id ? "out" : "in";
            const other = byId.get(dir === "out" ? r.to : r.from);
            return (
              <RelationshipRow
                key={r.id}
                rel={r}
                otherTitle={other?.title ?? (dir === "out" ? r.to : r.from)}
                dir={dir}
                lang={lang}
              />
            );
          })}
        </div>
      )}
      <div className="rel-add" data-testid="insp-rel-add-form">
        <span className="field-label">{tr(lang, "Nueva relación", "New relationship", "Nova relação", "Nouvelle relation", "Neue Beziehung")}</span>
        <div className="rel-add-type-row">
          <span
            className="rel-type-dot"
            style={{ background: relationshipTypeDef(addType)?.color ?? "var(--text-faint, #74818f)" }}
            aria-hidden="true"
          />
          <select
            className="field-input"
            data-testid="insp-rel-add-type"
            aria-label={tr(lang, "Tipo de la nueva relación", "New relationship type", "Tipo da nova relação", "Type de la nouvelle relation", "Typ der neuen Beziehung")}
            value={addType}
            onChange={(e) => {
              const next = e.target.value;
              setAddType(isEnramadaRelationshipType(next) ? next : "otro");
            }}
          >
            {ENRAMADA_RELATIONSHIP_TYPES.map((t) => (
              <option key={t.id} value={t.id}>
                {cxFlat(t.label, lang)}
              </option>
            ))}
          </select>
        </div>
        <select
          className="field-input"
          data-testid="insp-rel-add-target"
          aria-label={tr(lang, "Nodo destino de la relación", "Relationship target node", "Nó destino da relação", "Nœud cible de la relation", "Zielknoten der Beziehung")}
          value={effectiveTarget}
          disabled={others.length === 0}
          onChange={(e) => setTarget(e.target.value)}
        >
          <option value="">
            {others.length === 0
              ? tr(lang, "No hay otros nodos", "No other nodes", "Não há outros nós", "Aucun autre nœud", "Keine weiteren Knoten")
              : tr(lang, "Elige otro nodo…", "Pick another node…", "Escolha outro nó…", "Choisissez un autre nœud…", "Wähle einen anderen Knoten…")}
          </option>
          {others.map((n) => (
            <option key={n.id} value={n.id}>
              {truncateRelTitle(n.title)}
            </option>
          ))}
        </select>
        <input
          type="text"
          className="field-input"
          data-testid="insp-rel-add-label"
          maxLength={ENRAMADA_MAX_LINK_TEXT}
          placeholder={tr(lang, "Etiqueta (opcional)", "Label (optional)", "Etiqueta (opcional)", "Libellé (facultatif)", "Beschriftung (optional)")}
          aria-label={tr(lang, "Etiqueta de la nueva relación", "New relationship label", "Etiqueta da nova relação", "Libellé de la nouvelle relation", "Beschriftung der neuen Beziehung")}
          value={label}
          autoComplete="off"
          spellCheck={false}
          onChange={(e) => setLabel(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              submit();
            }
          }}
        />
        <button
          type="button"
          className="btn rel-add-btn"
          data-testid="insp-rel-add"
          disabled={!canAdd}
          title={
            others.length === 0
              ? tr(lang, "No hay otro nodo en el mapa.", "There is no other node in the map.", "Não há outro nó no mapa.", "Il n'y a aucun autre nœud sur la carte.", "Es gibt keinen anderen Knoten in der Karte.")
              : pairExists
                ? tr(lang, "Ya existe una relación con ese nodo.", "A relationship with that node already exists.", "Já existe uma relação com esse nó.", "Une relation avec ce nœud existe déjà.", "Eine Beziehung zu diesem Knoten existiert bereits.")
                : tr(lang, "Añade una relación cruzada hacia el nodo elegido.", "Add a cross-relationship to the chosen node.", "Adicione uma relação cruzada para o nó escolhido.", "Ajoutez une relation croisée vers le nœud choisi.", "Füge eine Querbeziehung zum gewählten Knoten hinzu.")
          }
          onClick={submit}
        >
          <Icon name="plus" size={14} />
          <span>{tr(lang, "Añadir relación", "Add relationship", "Adicionar relação", "Ajouter une relation", "Beziehung hinzufügen")}</span>
        </button>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Inspector                                                           */
/* ------------------------------------------------------------------ */

export interface InspectorProps {
  onAddAttachment?: (nodeId: string, file: File) => void | Promise<void>;
  onOpenAttachment?: (nodeId: string, att: EnramadaAttachment) => void | Promise<void>;
  onOpenRichNotes?: () => void;
}

/* Divisor manual del Inspector: ancho recordado por navegador. */
const INSPECTOR_W_KEY = "enramada.inspector.width.v1";
const INSPECTOR_MIN_W = 260;
const INSPECTOR_MAX_W = 640;
const INSPECTOR_DEFAULT_W = 328;
function clampInspectorW(w: number): number {
  return Math.min(INSPECTOR_MAX_W, Math.max(INSPECTOR_MIN_W, Math.round(w)));
}
function readInspectorW(): number {
  try {
    const raw = localStorage.getItem(INSPECTOR_W_KEY);
    const n = raw ? Number(raw) : NaN;
    if (Number.isFinite(n)) return clampInspectorW(n);
  } catch {
    // sin almacenamiento
  }
  return INSPECTOR_DEFAULT_W;
}

export function Inspector({ onAddAttachment, onOpenAttachment, onOpenRichNotes }: InspectorProps = {}): JSX.Element {
  /* Adjuntos viven en el editor de Contenido (NodeContentEditor →
   * setNodeContent); las props se conservan para App.tsx. `onOpenRichNotes`
   * abre/cierra el panel global de notas ricas desde la cabecera. */
  void onAddAttachment;
  void onOpenAttachment;
  void onOpenRichNotes;
  const S = useStrings();
  const tab = useActiveTab();
  const doc = tab.doc;
  const selectedId = tab.selectionId;
  const notify = useApp((s) => s.notify);
  const setFormatPreview = useApp((s) => s.setFormatPreview);
  const clearFormatPreview = useApp((s) => s.clearFormatPreview);
  const applyStyleToBranch = useApp((s) => s.applyStyleToBranch);
  const setNodeLink = useApp((s) => s.setNodeLink);
  const setNodeRoute = useApp((s) => s.setNodeRoute);
  const duplicateNode = useApp((s) => s.duplicateNode);
  const deleteNode = useApp((s) => s.deleteNode);
  const clearMultiSelection = useApp((s) => s.clearMultiSelection);
  const toggleCollapsed = useApp((s) => s.toggleCollapsed);
  const togglePinned = useApp((s) => s.togglePinned);
  /* Esquema comercial del nodo: acciones de la tienda (un changeset cada una). */
  const setNodeRole = useApp((s) => s.setNodeRole);
  const setNodeCommerce = useApp((s) => s.setNodeCommerce);
  const focusToolPanel = useApp((s) => s.focusToolPanel);
  const surprise = useApp((s) => s.surprise);
  const setCritters = useApp((s) => s.setCritters);
  const setAmbient = useApp((s) => s.setAmbient);
  const lang = useApp((s) => s.lang);
  const openNumberingDialog = useApp((s) => s.openNumberingDialog);
  const numberingOn = doc.numbering === true;
  /* Bichos y ambiente: ausentes = valores por defecto («sober» y «on»). */
  const crittersMode: EnramadaCritters = doc.critters ?? "sober";
  const ambientOn = (doc.ambient ?? "on") !== "off";
  const numberLabel = useMemo(() => {
    if (!numberingOn) return null;
    return enramadaNumbering(docToMap(doc));
  }, [doc, numberingOn]);
  const life = useApp((s) => s.life);
  const setLifeVivacity = useApp((s) => s.setLifeVivacity);
  const setLifeWeather = useApp((s) => s.setLifeWeather);
  const setLifeWind = useApp((s) => s.setLifeWind);
  const setRules = useApp((s) => s.setRules);
  const setMotion = useApp((s) => s.setMotion);
  const startReplay = useApp((s) => s.startReplay);
  const setSeedVariant = useApp((s) => s.setSeedVariant);
  const seedViva = useApp((s) => s.seedViva);
  const setSeedViva = useApp((s) => s.setSeedViva);
  const seedVivaSec = useApp((s) => s.seedVivaSec);
  const setSeedVivaSec = useApp((s) => s.setSeedVivaSec);
  const setSeed = useApp((s) => s.setSeed);
  const setInspectorOpen = useApp((s) => s.setInspectorOpen);
  const openDialog = useApp((s) => s.openDialog);
  /* «Imagen central» de la raíz: sube/cambia/quita la imagen con el mismo
     pipeline que los ítems-imagen (`picturesFromImageFiles` + `applyNodeSettings`). */
  const applyNodeSettings = useApp((s) => s.applyNodeSettings);
  const [rootPicBusy, setRootPicBusy] = useState(false);
  const [rootPicPendingSize, setRootPicPendingSize] = useState<EnramadaPictureSize>(ENRAMADA_PICTURE_DEFAULT_ROOT_SIZE);
  const rootPicInputRef = useRef<HTMLInputElement>(null);
  /* Objetos flotantes del mapa (TextArt): selección, alta/edición y capas. */
  const selectedMapElId = useApp((s) => s.selectedMapElId);
  const selectMapElement = useApp((s) => s.selectMapElement);
  const addMapTextArt = useApp((s) => s.addMapTextArt);
  const updateMapTextArt = useApp((s) => s.updateMapTextArt);
  const removeMapTextArt = useApp((s) => s.removeMapTextArt);
  const moveMapTextArtLayer = useApp((s) => s.moveMapTextArtLayer);
  const [mapTextArtDialog, setMapTextArtDialog] = useState<{ id: string | null } | null>(null);

  /* Pestaña activa (Nodo | Escena) y tarjetas abiertas: se recuerdan entre sesiones. */
  const [pane, setPane] = useState<InspectorTab>(() => readInspectorTab());
  const [openSections, setOpenSections] = useState<Record<string, boolean>>(() => readInspectorSections());
  const openOf = (id: string): boolean => openSections[id] === true;

  /* Divisor manual del ancho del Inspector (ratón/táctil y teclado). */
  const [inspectorW, setInspectorW] = useState<number>(readInspectorW);
  const inspectorWRef = useRef(inspectorW);
  inspectorWRef.current = inspectorW;
  const [resizing, setResizing] = useState(false);
  const resizeDragRef = useRef<{ startX: number; startW: number } | null>(null);
  useEffect(() => {
    try {
      localStorage.setItem(INSPECTOR_W_KEY, String(inspectorW));
    } catch {
      // sin almacenamiento
    }
  }, [inspectorW]);
  useEffect(() => {
    if (!resizing) return undefined;
    const onMove = (ev: PointerEvent): void => {
      const d = resizeDragRef.current;
      if (!d) return;
      setInspectorW(clampInspectorW(d.startW + (d.startX - ev.clientX)));
    };
    const onUp = (): void => {
      resizeDragRef.current = null;
      setResizing(false);
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
    try {
      document.body.classList.add("inspector-resizing");
    } catch {
      // sin body
    }
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      try {
        document.body.classList.remove("inspector-resizing");
      } catch {
        // sin body
      }
    };
  }, [resizing]);
  const onResizeDown = (e: ReactPointerEvent<HTMLDivElement>): void => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    e.preventDefault();
    resizeDragRef.current = { startX: e.clientX, startW: inspectorWRef.current };
    setResizing(true);
  };
  const onResizeKey = (e: ReactKeyboardEvent<HTMLDivElement>): void => {
    if (e.key === "ArrowLeft") {
      e.preventDefault();
      setInspectorW((w) => clampInspectorW(w + (e.shiftKey ? 48 : 24)));
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      setInspectorW((w) => clampInspectorW(w - (e.shiftKey ? 48 : 24)));
    } else if (e.key === "Home") {
      e.preventDefault();
      setInspectorW(INSPECTOR_DEFAULT_W);
    }
  };

  /* Ficha de Proyecto (sólo UI): abierta desde el botón/chip «Proyecto»; al
     seleccionar un nodo se limpia en el store y la Ficha vuelve al nodo. */
  const projectFicha = false;
  const setProjectFicha = useApp((s) => s.setProjectFicha);
  const selectPane = (next: InspectorTab): void => {
    if (projectFicha) setProjectFicha(false);
    setPane(next);
    writeInspectorTab(next);
  };

  const toggleSection = (id: string): void => {
    setOpenSections((prev) => {
      const next = { ...prev, [id]: !prev[id] };
      writeInspectorSections(next);
      return next;
    });
  };

  /* La cinta pide abrir Nodo + una tarjeta concreta antes de enfocar su campo. */
  useEffect(() => {
    const onIntent = (event: Event): void => {
      const detail = (event as CustomEvent<{ tab?: InspectorTab; section?: string | null }>).detail;
      const nextPane: InspectorTab = detail?.tab === "escena" ? "escena" : "nodo";
      setProjectFicha(false);
      setPane(nextPane);
      writeInspectorTab(nextPane);
      const section = detail?.section;
      if (section) {
        setOpenSections((prev) => {
          if (prev[section]) return prev;
          const next = { ...prev, [section]: true };
          writeInspectorSections(next);
          return next;
        });
      }
    };
    window.addEventListener(INSPECTOR_INTENT_EVENT, onIntent);
    return () => window.removeEventListener(INSPECTOR_INTENT_EVENT, onIntent);
  }, [setProjectFicha]);

  const [seedDraft, setSeedDraft] = useState(String(doc.seed));
  useEffect(() => {
    setSeedDraft(String(doc.seed));
  }, [doc.seed]);

  const map = docToMap(doc);
  const root = rootOf(map);
  /* Selección múltiple (marquee / Shift+clic): foco + extras vigentes. */
  const selected = selectedNodeIds(tab);
  const mapElements = map.mapElements ?? [];
  const mapTextArtEditEl = mapTextArtDialog && mapTextArtDialog.id
    ? mapElements.find((el) => el.id === mapTextArtDialog.id) ?? null
    : null;
  useEffect(() => {
    setMapTextArtDialog(null);
  }, [tab.id, doc.activeSceneId]);
  const multiCount = selected.length;
  const multiDeletable = selected.some((id) => id !== root?.id);
  const node = selectedId ? nodeById(map, selectedId) : undefined;
  const isRoot = !!node && !!root && node.id === root.id;
  const descendants = node ? descendantCount(map, node.id) : 0;
  const effectiveLink = node ? (isRoot ? "trunk" : inheritedLink(node, map)) : "trunk";
  /* Trazado efectivo del nexo (null = Auto: trazado natural de cada nexo). */
  const effectiveRoute = node && !isRoot ? edgeRouteOf(node) : null;
  const routeValue = effectiveRoute ?? "auto";

  /* «Imagen central» (sólo raíz): estado derivado + acciones sobre `root.picture`. */
  const rootPicture = isRoot && node ? cleanEnramadaPicture(node.picture) : undefined;
  const onRootPictureFile = async (file: File | undefined): Promise<void> => {
    if (!file || !node || rootPicBusy) return;
    setRootPicBusy(true);
    try {
      const [pic] = await picturesFromImageFiles([file]);
      if (!pic) {
        notify(S.picture.invalid, "error");
        return;
      }
      const cur = cleanEnramadaPicture(node.picture);
      const size: EnramadaPictureSize = cur?.size ?? (cur ? ENRAMADA_PICTURE_DEFAULT_ROOT_SIZE : rootPicPendingSize);
      applyNodeSettings(node.id, { picture: { ...pic, size } });
    } finally {
      setRootPicBusy(false);
    }
  };
  const onRootPictureClear = (): void => {
    if (!node) return;
    applyNodeSettings(node.id, { picture: null });
  };
  const onRootPictureQr = (generated: { dataUrl: string; width: number; height: number }): void => {
    if (!node) return;
    const cur = cleanEnramadaPicture(node.picture);
    const size: EnramadaPictureSize = cur?.size ?? (cur ? ENRAMADA_PICTURE_DEFAULT_ROOT_SIZE : rootPicPendingSize);
    applyNodeSettings(node.id, {
      picture: { src: generated.dataUrl, w: generated.width, h: generated.height, name: "Código QR", size },
    });
  };
  const onRootPictureSize = (size: EnramadaPictureSize): void => {
    if (!node) return;
    const cur = cleanEnramadaPicture(node.picture);
    if (cur) applyNodeSettings(node.id, { picture: { ...cur, size } });
    else setRootPicPendingSize(size);
  };

  /* Hover/focus sobre una muestra de formato = preview en vivo en el mapa
   * (transitorio, sin tocar el documento); al salir se limpia. */
  const previewOn = (
    kind: FormatKind,
    value: string,
  ): {
    onPointerEnter: () => void;
    onPointerLeave: () => void;
    onFocus: () => void;
    onBlur: () => void;
  } => ({
    onPointerEnter: () => setFormatPreview({ kind, value }),
    onPointerLeave: () => clearFormatPreview(),
    onFocus: () => setFormatPreview({ kind, value }),
    onBlur: () => clearFormatPreview(),
  });

  /* Resúmenes de una línea para las tarjetas plegables (Escena). */
  const backdropLabel =
    cxT(lang, (cxFlatOpt(ENRAMADA_BACKDROP_LABELS[doc.backdrop ?? "none"], lang) ?? doc.backdrop ?? "none"), (cxFlatOpt(ENRAMADA_BACKDROP_LABELS[doc.backdrop ?? "none"], lang) ?? doc.backdrop ?? "none"), (BACKDROP_LABELS_PT[doc.backdrop ?? "none"] ?? doc.backdrop ?? "none"), (BACKDROP_LABELS_FR[doc.backdrop ?? "none"] ?? ENRAMADA_BACKDROP_LABELS[doc.backdrop ?? "none"]?.en ?? doc.backdrop ?? "none"), (BACKDROP_LABELS_DE[doc.backdrop ?? "none"] ?? ENRAMADA_BACKDROP_LABELS[doc.backdrop ?? "none"]?.en ?? doc.backdrop ?? "none"));
  const themeSummary =
    doc.backdrop && doc.backdrop !== "none" ? `${S.themes[doc.theme]} · ${backdropLabel}` : S.themes[doc.theme];
  const surpriseSummary = `${S.themes[doc.theme]} · ${backdropLabel}`;
  const seedSummary = `${S.inspector.seed} ${doc.seed}`;
  const lifeSummary = `${S.life.vivacity[life.vivacity]} · ${S.life.weather[life.weather]} · ${S.life.windLabel} ${life.wind}`;
  const crittersLabel =
    crittersMode === "off" ? S.inspector.crittersOff : crittersMode === "sober" ? S.inspector.crittersSober : S.inspector.crittersVivo;
  const crittersSummary = `${crittersLabel} · ${ambientOn ? S.inspector.ambientOn : S.inspector.ambientOff}`;
  const numberingSummary = (() => {
    if (!numberingOn) return S.inspector.numberingOff;
    const cfg = enramadaNumberingConfigOf(doc);
    /* Doc legado (numbering: true sin config): resumen clásico. */
    if (!cfg || !doc.numberingConfig) return S.inspector.numberingShortOn;
    const lens = Array.from(new Set([Math.min(1, cfg.maxLevel), Math.min(2, cfg.maxLevel), Math.min(3, cfg.maxLevel)]));
    const sample = lens.map((len) => enramadaNumberSample(cfg, Array.from({ length: len }, () => 1))).join(" · ");
    return tf(S.inspector.numberingSummary, { n: cfg.maxLevel, sample });
  })();
  /* Juego: reglas efectivas al completar tareas y animación de nodos. */
  const rules = resolveRules(doc.rules);
  const motionValue = doc.motion ?? "none";
  const gameSummary = `${S.game.motions[motionValue]} · ${S.game.openBranch} ${rules.openBranchOnDone ? "✓" : "✗"} · ${S.game.celebrate} ${rules.celebrate ? "✓" : "✗"}`;
  const layoutChoice: EnramadaLayout = isEnramadaLayout(tab.ui.layout) ? tab.ui.layout : ENRAMADA_DEFAULT_LAYOUT;
  const layoutMode = placementModeOf(tab.ui.mode);
  const layoutModeLabel =
    layoutMode === "free" ? S.layout.modeFree : layoutMode === "hybrid" ? S.layout.modeHybrid : S.layout.modeStructured;
  const layoutSummary =
    layoutMode === "free" ? S.layout.modeFree : `${S.layout[layoutChoice]} · ${layoutModeLabel}`;

  const task = node?.task;
  const taskPct = task ? (task.status === "done" ? 100 : task.progress) : 0;
  const marksCount = node ? (node.icon ? 1 : 0) + (node.color ? 1 : 0) : 0;
  const marksSummary = marksCount === 1 ? S.inspector.marksOne : S.inspector.marksMany.replace("{n}", String(marksCount));
  const taskSummary = task
    ? `${S.tasks.statuses[task.status]} ${taskPct}%${task.owner ? ` · ${task.owner}` : ""}`
    : S.inspector.summaryNoTask;
  const marksTasksSummary = marksCount > 0 ? `${taskSummary} · ${marksSummary}` : taskSummary;
  /* Calienta el catálogo de iconos si el nodo ya trae uno (resumen en español tras recargar). */
  const [, setIconArtCatalogTick] = useState(0);
  useEffect(() => {
    if (!node?.iconArt || iconCatalogSnapshot()) return undefined;
    let alive = true;
    void loadIconCatalog()
      .then(() => {
        if (alive) setIconArtCatalogTick((n) => n + 1);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [node?.iconArt]);
  const iconArtSummary = node?.iconArt ? iconArtLabelOf(iconCatalogSnapshot(), node.iconArt, normLang(lang)) : S.iconLib.none;
  const contentCount = node ? contentSummary(node).count : 0;
  const contentSummaryText =
    contentCount === 0
      ? S.content.summaryEmpty
      : contentCount === 1
        ? S.content.countOne
        : S.content.countMany.replace("{n}", String(contentCount));
  /* Contexto visual del nodo: imágenes de apoyo que acompañan al nodo en Presentar. */
  const contextCount = node ? nodeContextOf(node).length : 0;
  const contextSummary =
    contextCount === 0
      ? tr(lang, "Sin imágenes", "No images", "Sem imagens", "Aucune image", "Keine Bilder")
      : contextCount === 1
        ? tr(lang, "1 imagen", "1 image", "1 imagem", "1 image", "1 Bild")
        : cxFmt(lang, "{v0} imágenes", "{v0} images", { v0: contextCount }, "{v0} imagens", "{v0} images", "{v0} Bilder");
  const mapTargetSummary = node?.mapFile
    ? `${node.mapLabel ? `${node.mapLabel} · ` : ""}${node.mapFile}`
    : S.inspector.summaryNoMap;

  /* Relaciones cruzadas del nodo seleccionado (como from o como to). */
  const nodeRelCount = node ? (map.relationships ?? []).filter((r) => r.from === node.id || r.to === node.id).length : 0;
  const relSummary =
    nodeRelCount === 1
      ? tr(lang, "1 relación", "1 relation", "1 relação", "1 relation", "1 Beziehung")
      : cxFmt(lang, "{v0} relaciones", "{v0} relations", { v0: nodeRelCount }, "{v0} relações", "{v0} relations", "{v0} Beziehungen");
  const nodeGroup = node?.cluster ? groupById(map, node.cluster) : undefined;
  const smartArtStepCount = node?.smartArt?.activity?.steps.length ?? 0;
  const smartArtLayoutLabel = (id: string): string =>
    cxT(lang, (cxFlatOpt(SMART_ART_LABELS[id as keyof typeof SMART_ART_LABELS], lang) ?? id), (cxFlatOpt(SMART_ART_LABELS[id as keyof typeof SMART_ART_LABELS], lang) ?? id), (SMART_ART_LABELS_PT[id] ?? id), (SMART_ART_LABELS_FR[id] ?? SMART_ART_LABELS[id as keyof typeof SMART_ART_LABELS]?.en ?? id), (SMART_ART_LABELS_DE[id] ?? SMART_ART_LABELS[id as keyof typeof SMART_ART_LABELS]?.en ?? id));
  const smartArtSummary = node?.smartArt
    ? node.smartArt.layout === "activity"
      ? `${smartArtLayoutLabel("activity")} · ${smartArtStepCount} ${
          cxT(lang, smartArtStepCount === 1 ? "reto" : "retos", smartArtStepCount === 1 ? "challenge" : "challenges", smartArtStepCount === 1 ? "desafio" : "desafios", smartArtStepCount === 1 ? "défi" : "défis", smartArtStepCount === 1 ? "Herausforderung" : "Herausforderungen")
        }`
      : S.smartart.summaryOn
          .replace("{layout}", smartArtLayoutLabel(node.smartArt.layout))
          .replace("{n}", String(node.smartArt.items.length))
    : S.smartart.summaryOff;
  const smartArtSeeds = node && node.note
    ? node.note.split(String.fromCharCode(10)).map((l) => l.trim().replace(/^[-*]+/, "").trim()).filter(Boolean)
    : [];
  const tableroSummary = node?.tablero
    ? S.tablero.summaryOn
        .replace("{receta}", tableroLabel(TABLERO_LABELS[node.tablero.tipo], lang))
        .replace("{n}", String(node.tablero.filas.length))
    : S.tablero.summaryOff;
  const tableroSeeds = node
    ? (() => {
        const kids = map.nodes.filter((n) => n.parentId === node.id).map((n) => n.title).filter(Boolean);
        if (kids.length > 0) return kids;
        return node.note
          ? node.note.split(String.fromCharCode(10)).map((l) => l.trim().replace(/^[-*]+/, "").trim()).filter(Boolean)
          : [];
      })()
    : [];
  const commerceCardSummary = node ? commerceSummary(node.role ?? null, node.commerce ?? null, lang) : S.commerce.summaryEmpty;

  /* Comercio: aplica rol y datos en UN changeset por campo cambiado (Deshacer real). */
  const handleCommerceChange = (nextRole: EnramadaNodeRole | null, nextCommerce: EnramadaCommerce | null): void => {
    if (!node) return;
    const curRole = node.role ?? null;
    if (nextRole !== curRole) setNodeRole(node.id, nextRole);
    if (JSON.stringify(nextCommerce ?? null) !== JSON.stringify(node.commerce ?? null)) {
      setNodeCommerce(node.id, nextCommerce);
    }
  };

  /* «Detectar desde la nota»: migra precio/SKU/stock/etiquetas/variantes/CTA del
   * título + nota, fusiona con lo existente y, si no había rol (o era Página) y
   * aparecen datos de producto, marca el nodo como Producto. */
  const handleCommerceMigrate = (): void => {
    if (!node) return;
    const curRole = node.role ?? null;
    const detected = migrateCommerceFromNote(node.title, node.note ?? "", curRole ?? undefined);
    if (!detected) {
      notify(S.commerce.migrateNone, "error");
      return;
    }
    const merged = cleanCommerce({ ...(node.commerce ?? {}), ...detected }) ?? null;
    const hasProductData = detected.price !== undefined || detected.sku !== undefined || detected.stock !== undefined;
    const nextRole: EnramadaNodeRole | null =
      hasProductData && (curRole === null || curRole === "page") ? "product" : curRole;
    if (nextRole !== curRole) setNodeRole(node.id, nextRole);
    if (JSON.stringify(merged) !== JSON.stringify(node.commerce ?? null)) setNodeCommerce(node.id, merged);
    notify(S.commerce.migrated);
  };
  const moreSummary = `${S.inspector.widthShort} ${
    node?.width != null ? node.width : S.inspector.widthAuto
  } · ${S.inspector.knots} ${node?.knots != null ? node.knots : S.inspector.widthAuto}`;
  const actionParts: string[] = [];
  if (node?.pinned === true) actionParts.push(S.layout.pinned);
  if (node?.collapsed === true) actionParts.push(S.inspector.summaryCollapsed);
  const actionsSummary = actionParts.length > 0 ? actionParts.join(" · ") : S.inspector.actionsIdle;

  const commitSeed = (): void => {
    const raw = seedDraft.trim();
    if (raw === "") {
      setSeedDraft(String(doc.seed));
      return;
    }
    const value = Number(raw);
    if (!Number.isFinite(value)) {
      setSeedDraft(String(doc.seed));
      return;
    }
    const clean = Math.floor(Math.max(0, Math.min(0x7fffffff, value))) || 1;
    if (clean === doc.seed) {
      setSeedDraft(String(doc.seed));
      return;
    }
    setSeed(clean);
  };

  return (
    <aside
      className={`inspector panel${resizing ? " is-resizing" : ""}`}
      aria-label={S.inspector.title}
      data-testid="inspector"
      style={{ "--inspector-w": `${inspectorW}px` } as CSSProperties}
    >
      <div
        className="inspector-resizer"
        data-testid="inspector-resizer"
        role="separator"
        aria-orientation="vertical"
        aria-label={tr(lang, "Ajustar ancho del inspetor", "Resize inspector width", "Ajustar largura do inspetor", "Ajuster la largeur de l'inspecteur", "Breite des Inspektors anpassen")}
        aria-valuemin={INSPECTOR_MIN_W}
        aria-valuemax={INSPECTOR_MAX_W}
        aria-valuenow={inspectorW}
        title={tr(lang, "Arrastra para ajustar el ancho del inspector · doble clic para restablecer", "Drag to resize the inspector · double-click to reset", "Arraste para ajustar a largura do inspetor · duplo clique para restaurar", "Faites glisser pour ajuster la largeur de l'inspecteur · double-cliquez pour réinitialiser", "Ziehen zum Anpassen der Inspektorbreite · Doppelklick zum Zurücksetzen")}
        tabIndex={0}
        onPointerDown={onResizeDown}
        onDoubleClick={() => setInspectorW(INSPECTOR_DEFAULT_W)}
        onKeyDown={onResizeKey}
      />
      <div className="panel-head">
        <h2 className="panel-title">{S.inspector.title}</h2>
        <button
          type="button"
          className="insp-richnotes-btn"
          data-testid="inspector-richnotes"
          disabled={!node}
          aria-label={tr(lang, "Notas ricas", "Rich notes", "Notas ricas", "Notes enrichies", "Erweiterte Notizen")}
          title={
            node
              ? tr(lang, "Abre o cierra las notas ricas del nodo seleccionado", "Open or close rich notes for the selected node", "Abre ou fecha as notas ricas do nó selecionado", "Ouvre ou ferme les notes enrichies du nœud sélectionné", "Öffnet oder schließt die erweiterten Notizen des ausgewählten Knotens")
              : tr(lang, "Selecciona un nodo para abrir sus notas ricas", "Select a node to open its rich notes", "Selecione um nó para abrir suas notas ricas", "Sélectionnez un nœud pour ouvrir ses notes enrichies", "Wähle einen Knoten aus, um seine erweiterten Notizen zu öffnen")
          }
          onClick={() => {
            if (node) onOpenRichNotes?.();
          }}
        >
          <Icon name="pencil" size={14} />
          <span>{tr(lang, "Notas ricas", "Rich notes", "Notas ricas", "Notes enrichies", "Erweiterte Notizen")}</span>
        </button>
        <button
          type="button"
          className="icon-btn"
          onClick={() => setInspectorOpen(false)}
          aria-label={S.actions.close}
          title={S.actions.close}
        >
          <Icon name="close" size={16} />
        </button>
      </div>

      <div className="insp-tabs" role="tablist" aria-label={S.inspector.tabsLabel}>
        <button
          type="button"
          role="tab"
          id="insp-tab-nodo"
          className={`insp-tab${pane === "nodo" ? " is-on" : ""}`}
          data-testid="insp-tab-nodo"
          aria-selected={pane === "nodo"}
          aria-controls="insp-panel-nodo"
          onClick={() => selectPane("nodo")}
        >
          <Icon name="outline" size={15} />
          <span>{S.inspector.tabNode}</span>
        </button>
        <button
          type="button"
          role="tab"
          id="insp-tab-escena"
          className={`insp-tab${pane === "escena" ? " is-on" : ""}`}
          data-testid="insp-tab-escena"
          aria-selected={pane === "escena"}
          aria-controls="insp-panel-escena"
          onClick={() => selectPane("escena")}
        >
          <Icon name="theme" size={15} />
          <span>{S.inspector.tabScene}</span>
        </button>
      </div>

      <div className="inspector-body" data-project-ficha={projectFicha ? "1" : undefined}>
        <div
          className="insp-panel"
          id="insp-panel-nodo"
          role="tabpanel"
          aria-labelledby="insp-tab-nodo"
          data-testid="insp-panel-nodo"
          hidden={projectFicha || pane !== "nodo"}
          style={undefined}
        >
          {multiCount > 1 ? (
            <section
              className="insp-multi-card"
              aria-label={tf(S.inspector.multiSelected, { n: multiCount })}
              data-testid="insp-multi"
            >
              <h3 className="insp-h3">{tf(S.inspector.multiSelected, { n: multiCount })}</h3>
              <p className="field-hint">{S.inspector.multiHint}</p>
              <div className="btn-row">
                <button
                  type="button"
                  className="btn btn-sm"
                  data-testid="insp-multi-clear"
                  onClick={() => clearMultiSelection()}
                >
                  <Icon name="close" size={14} />
                  <span>{S.inspector.multiClear}</span>
                </button>
                <button
                  type="button"
                  className="btn btn-sm btn-danger"
                  data-testid="insp-multi-delete"
                  disabled={!multiDeletable}
                  onClick={() => deleteNode(selectedId ?? selected[0])}
                >
                  <Icon name="trash" size={14} />
                  <span>{S.inspector.multiDelete}</span>
                </button>
              </div>
            </section>
          ) : null}
          {node ? (
            <>
              {/* Contenido + formato actual resumido: la cinta aplica, la Ficha detalla. */}
              <section className="insp-card insp-card-hero" aria-label={S.inspector.node} data-testid="insp-node">
                <div className="insp-hero-head">
                  <h3 className="insp-h3">
                    {S.inspector.node}
                    {numberLabel && node && numberLabel.get(node.id) ? (
                      <span className="insp-tag insp-tag-num" data-testid="insp-number-tag">
                        {numberLabel.get(node.id)}
                      </span>
                    ) : null}
                    {isRoot && <span className="insp-tag">{S.inspector.rootTag}</span>}
                    {node.pinned === true && (
                      <span className="insp-tag insp-tag-pin" data-testid="insp-pinned-tag">
                        <Icon name="pin" size={11} />
                        {S.layout.pinned}
                      </span>
                    )}
                  </h3>
                </div>
                <TitleField nodeId={node.id} value={node.title} tabId={tab.id}  />
                <KeywordAssistant
                  key={node.id}
                  nodeId={node.id}
                  title={node.title}
                  keyword={node.keyword}
                  showOnly={doc.showOnlyKeywords === true}
                />


                {/* Estilo, nexo y trazado: valor actual resumido; se cambian en la cinta (Diseño). */}
                <div className="insp-current-list" data-testid="insp-current-format">
                  <FormatSummary
                    kind="style"
                    value={node.style}
                    kindLabel={S.inspector.style}
                    valueLabel={S.inspector.styles[node.style]}
                    testId="insp-current-style"
                    changeTestId="insp-change-style"
                    theme={doc.theme}
                    hint={S.ribbon.pickStyleHint}
                    preview={previewOn("style", node.style)}
                    changeLabel={S.inspector.changeInRibbon}
                    changeTitle={S.inspector.changeInRibbonHint}
                    onChange={() => {
                      clearFormatPreview();
                      focusToolPanel("node", "format-picker-style");
                    }}
                  />
                  <div className="btn-row">
                    <button
                      type="button"
                      className="btn btn-sm"
                      data-testid="insp-style-branch"
                      title={S.inspector.applyStyleBranchHint}
                      onClick={() => applyStyleToBranch(node.id)}
                    >
                      <Icon name="layout" size={14} />
                      <span>{S.inspector.applyStyleBranch}</span>
                    </button>
                  </div>

                  {isRoot ? (
                    <p className="insp-aviso" data-testid="insp-root-hint">
                      {S.inspector.rootHint}
                    </p>
                  ) : (
                    <div className="insp-current-group">
                      <FormatSummary
                        kind="link"
                        value={effectiveLink}
                        kindLabel={S.inspector.link}
                        valueLabel={S.inspector.links[effectiveLink]}
                        testId="insp-current-link"
                        changeTestId="insp-change-link"
                        theme={doc.theme}
                        hint={S.ribbon.pickLinkHint}
                        preview={previewOn("link", effectiveLink)}
                        changeLabel={S.inspector.changeInRibbon}
                        changeTitle={S.inspector.changeInRibbonHint}
                        onChange={() => {
                          clearFormatPreview();
                          focusToolPanel("node", "format-picker-link");
                        }}
                      />
                      <FormatSummary
                        kind="route"
                        value={routeValue}
                        kindLabel={S.inspector.route}
                        valueLabel={S.inspector.routes[routeValue]}
                        testId="insp-current-route"
                        changeTestId="insp-change-route"
                        theme={doc.theme}
                        routeLink={effectiveLink}
                        hint={S.inspector.routeHint}
                        preview={previewOn("route", routeValue)}
                        changeLabel={S.inspector.changeInRibbon}
                        changeTitle={S.inspector.changeInRibbonHint}
                        onChange={() => {
                          clearFormatPreview();
                          focusToolPanel("node", "format-picker-route");
                        }}
                      />
                    </div>
                  )}
                </div>
              </section>

              {isRoot && node ? (
                <InspSection
                  id="rootPicture"
                  icon="image"
                  title={S.inspector.rootPictureSection}
                  summary={
                    rootPicture
                      ? tf(S.inspector.rootPictureSet, { size: (rootPicture.size ?? ENRAMADA_PICTURE_DEFAULT_ROOT_SIZE).toUpperCase() })
                      : S.inspector.rootPictureNone
                  }
                  open={openOf("rootPicture")}
                  onToggle={toggleSection}
                  testId="insp-root-picture-section"
                >
                  <input
                    ref={rootPicInputRef}
                    className="bz-rootpic-input"
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/gif"
                    hidden
                    data-testid="insp-root-picture-input"
                    onChange={(e) => {
                      const file = e.currentTarget.files?.[0];
                      e.currentTarget.value = "";
                      void onRootPictureFile(file);
                    }}
                  />
                  <RootPictureField
                    picture={rootPicture}
                    pendingSize={rootPicPendingSize}
                    busy={rootPicBusy}
                    onPickFile={() => rootPicInputRef.current?.click()}
                    onClear={onRootPictureClear}
                    onSize={onRootPictureSize}
                    onQr={onRootPictureQr}
                  />
                </InspSection>
              ) : null}

              {!isRoot && node ? (
                <InspSection
                  id="incoming-edge"
                  icon="link"
                  title={tr(lang, "Nexo de entrada", "Incoming link", "Nexo de entrada", "Lien entrant", "Eingehender Link")}
                  summary={`${S.inspector.links[effectiveLink]} · ${S.inspector.routes[routeValue]}${node.linkText ? ` · «${node.linkText}»` : ""}`}
                  open={openOf("incoming-edge")}
                  onToggle={toggleSection}
                  testId="insp-incoming-section"
                >
                  <div className="insp-stack" data-testid="insp-incoming-edge">
                    <p className="field-hint">
                      {tr(lang, "Edita solo la relación padre → este nodo. Los cambios en cascada desde este nodo se aplican a sus hijos y descendencia.", "Edit only the parent → this node edge. Cascade changes from this node apply to its children and descendants.", "Edita apenas a relação pai → este nó. As mudanças em cascata a partir deste nó são aplicadas aos filhos e descendentes.", "Modifie uniquement la relation parent → ce nœud. Les changements en cascade depuis ce nœud s'appliquent à ses enfants et descendants.", "Bearbeitet nur die Beziehung Elternknoten → dieser Knoten. Kaskadenänderungen ab diesem Knoten gelten für seine Kinder und Nachfahren.")}
                    </p>
                    <span className="field-label">{tr(lang, "Tipo de nexo", "Link type", "Tipo de nexo", "Type de lien", "Linktyp")}</span>
                    <div className="seg seg-wrap" role="group" aria-label={S.inspector.link}>
                      {ENRAMADA_LINKS.map((lk) => (
                        <button
                          key={lk}
                          type="button"
                          className={`seg-btn${effectiveLink === lk ? " is-on" : ""}`}
                          data-testid={`insp-incoming-link-${lk}`}
                          aria-pressed={effectiveLink === lk}
                          title={`${S.inspector.link}: ${S.inspector.links[lk]}`}
                          onClick={() => setNodeLink(node.id, lk)}
                        >
                          {S.inspector.links[lk]}
                        </button>
                      ))}
                    </div>
                    <span className="field-label">{S.inspector.route}</span>
                    <div className="seg seg-wrap" role="group" aria-label={S.inspector.route}>
                      {ENRAMADA_ROUTES.map((rt) => (
                        <button
                          key={rt}
                          type="button"
                          className={`seg-btn${routeValue === rt ? " is-on" : ""}`}
                          data-testid={`insp-incoming-route-${rt}`}
                          aria-pressed={routeValue === rt}
                          title={`${S.inspector.route}: ${S.inspector.routes[rt]}`}
                          onClick={() => setNodeRoute(node.id, rt === "auto" ? null : rt)}
                        >
                          {S.inspector.routes[rt]}
                        </button>
                      ))}
                    </div>
                    <LinkTextBlock
                      key={node.id}
                      node={node}
                      lang={lang}
                      theme={doc.theme}
                      effectiveLink={effectiveLink}
                      hasChildren={descendants > 0}
                    />
                    <p className="field-hint">
                      {tr(lang, "Grosor y nudos de este nexo: en «Avanzado» más abajo.", "Thickness and knots for this edge: under “Advanced” below.", "Espessura e nós deste nexo: em «Avançado» mais abaixo.", "Épaisseur et nœuds de ce lien : dans « Avancé » ci-dessous.", "Stärke und Knoten dieses Links: unten unter „Erweitert“.")}
                    </p>
                  </div>
                </InspSection>
              ) : null}

              {/* Relaciones cruzadas («Temas relacionados»): visible también para la raíz. */}
              <InspSection
                id="relationships"
                icon="link"
                title={tr(lang, "Relaciones", "Relationships", "Relações", "Relations", "Beziehungen")}
                summary={relSummary}
                open={openOf("relationships")}
                onToggle={toggleSection}
                testId="insp-relationships-section"
              >
                <RelationshipsBlock key={node.id} node={node} map={map} lang={lang} />
              </InspSection>

              {/* Contenido del nodo: pila ordenada de objetos (única fuente de verdad). */}
              <InspSection
                id="content"
                icon="outline"
                title={S.content.sectionTitle}
                summary={contentSummaryText}
                open={openOf("content")}
                onToggle={toggleSection}
                testId="insp-content-section"
              >
                <NodeContentEditor key={node.id} nodeId={node.id} />
              </InspSection>

              {/* Contexto del nodo: imágenes de apoyo para la Ficha y Presentar. */}
              <InspSection
                id="context"
                icon="image"
                title={tr(lang, "Contexto", "Context", "Contexto", "Contexte", "Kontext")}
                summary={contextSummary}
                open={openOf("context")}
                onToggle={toggleSection}
                testId="insp-context-section"
              >
                <ContextBlock key={node.id} nodeId={node.id} items={nodeContextOf(node)} lang={lang} />
              </InspSection>


              {/* Icono ilustrado (biblioteca /iconos): se dibuja en la esquina superior izquierda del ítem. */}
              {!node.smartArt && !node.picture ? (
                <InspSection
                  id="iconArt"
                  icon="sparkles"
                  title={S.iconLib.section}
                  summary={iconArtSummary}
                  open={openOf("iconArt")}
                  onToggle={toggleSection}
                  testId="insp-iconart-section"
                >
                  <IconArtField nodeId={node.id} value={node.iconArt} />
                </InspSection>
              ) : null}


              <InspSection
                id="marks"
                icon="task"
                title={S.inspector.secMarksTasks}
                summary={marksTasksSummary}
                open={openOf("marks")}
                onToggle={toggleSection}
              >
                <div className="insp-stack" data-testid="insp-marks">
                  <IconPicker nodeId={node.id} value={node.icon} />
                  <ColorPicker nodeId={node.id} value={node.color} optOut={node.colorOptOut === true} />
                  <TaskSection nodeId={node.id} title={node.title} />
                </div>
              </InspSection>

              {nodeGroup ? (
                <InspSection
                  id="group"
                  icon="map"
                  title={tr(lang, "Grupo", "Group", "Grupo", "Groupe", "Gruppe")}
                  summary={nodeGroup.label}
                  open={openOf("group")}
                  onToggle={toggleSection}
                  testId="insp-group-section"
                >
                  <GroupBlock group={nodeGroup} lang={lang} />
                </InspSection>
              ) : null}

              <InspSection
                id="tablero"
                icon="table"
                title={S.tablero.title}
                summary={tableroSummary}
                open={openOf("tablero")}
                onToggle={toggleSection}
                testId="insp-tablero-section"
              >
                <TableroBlock
                  nodeId={node.id}
                  tablero={node.tablero}
                  themeName={doc.theme}
                  lang={lang}
                  seeds={tableroSeeds}
                  nodeX={node.x}
                  nodeY={node.y}
                  isRoot={isRoot}
                />
              </InspSection>

              <InspSection
                id="smartart"
                icon="layout"
                title={S.smartart.title}
                summary={smartArtSummary}
                open={openOf("smartart")}
                onToggle={toggleSection}
                testId="insp-smartart-section"
              >
                <SmartArtBlock
                  nodeId={node.id}
                  smartArt={node.smartArt}
                  themeName={doc.theme}
                  lang={lang}
                  seeds={smartArtSeeds}
                />
              </InspSection>

              <InspSection
                id="effect"
                icon="sparkles"
                title={S.ribbon.effect}
                summary={node.effect ? (cxT(lang, (cxFlatOpt(EFFECT_LABELS[node.effect], lang) ?? node.effect), (cxFlatOpt(EFFECT_LABELS[node.effect], lang) ?? node.effect), (EFFECT_LABELS_PT[node.effect] ?? node.effect), (EFFECT_LABELS_FR[node.effect] ?? EFFECT_LABELS[node.effect]?.en ?? node.effect), (EFFECT_LABELS_DE[node.effect] ?? EFFECT_LABELS[node.effect]?.en ?? node.effect))) : tr(lang, "Sin efecto", "No effect", "Sem efeito", "Sans effet", "Kein Effekt")}
                open={openOf("effect")}
                onToggle={toggleSection}
                testId="insp-effect-section"
              >
                <EffectBlock
                  nodeId={node.id}
                  effect={node.effect ?? null}
                  lang={lang}
                  themeName={doc.theme}
                  world={worldOfTheme(doc.theme)}
                />
              </InspSection>

              <InspSection
                id="commerce"
                icon="sparkles"
                title={S.commerce.title}
                summary={commerceCardSummary}
                open={openOf("commerce")}
                onToggle={toggleSection}
                testId="insp-commerce-section"
              >
                <CommerceBlock
                  nodeId={node.id}
                  role={node.role ?? null}
                  commerce={node.commerce ?? null}
                  note={node.note ?? ""}
                  lang={lang}
                  onChange={handleCommerceChange}
                  onMigrate={handleCommerceMigrate}
                />
              </InspSection>

              <InspSection
                id="mapTarget"
                icon="map"
                title={S.mapLink.field}
                summary={mapTargetSummary}
                open={openOf("mapTarget")}
                onToggle={toggleSection}
              >
                <MapFileField nodeId={node.id} value={node.mapFile} label={node.mapLabel} />
              </InspSection>


              <InspSection
                id="more"
                icon="layout"
                title={S.inspector.secMore}
                summary={moreSummary}
                open={openOf("more")}
                onToggle={toggleSection}
              >
                <div className="insp-row">
                  <WidthField nodeId={node.id} value={node.width} disabled={isRoot} />
                  <KnotsField nodeId={node.id} value={node.knots} disabled={isRoot} />
                </div>
                <BoxWidthField nodeId={node.id} value={node.boxWidth} autoWidth={enramadaAutoBoxWidth(node, isRoot)} />
                <BoxHeightField
                  nodeId={node.id}
                  value={node.boxHeight}
                  autoHeight={enramadaAutoBoxHeight(node, isRoot)}
                  minHeight={enramadaMinBoxHeight(node)}
                />
                <p className="field-hint" data-testid="insp-box-width-tip">{S.inspector.boxWidthHint}</p>
                <p className="field-hint" data-testid="insp-box-height-tip">{S.inspector.boxHeightHint}</p>
              </InspSection>

              <InspSection
                id="actions"
                icon="copy"
                title={S.inspector.actions}
                summary={actionsSummary}
                open={openOf("actions")}
                onToggle={toggleSection}
              >
                <div className="btn-row">
                  <button
                    type="button"
                    className="btn"
                    data-testid="insp-duplicate"
                    disabled={isRoot}
                    onClick={() => duplicateNode(node.id)}
                  >
                    <Icon name="copy" size={15} />
                    <span>{S.hud.duplicate}</span>
                  </button>
                  <button
                    type="button"
                    className="btn"
                    data-testid="insp-collapse"
                    disabled={descendants === 0}
                    onClick={() => toggleCollapsed(node.id)}
                  >
                    <Icon name={node.collapsed ? "expand" : "collapse"} size={15} />
                    <span>
                      {node.collapsed ? S.hud.expand : S.hud.collapse}
                      {descendants > 0 ? ` (${descendants})` : ""}
                    </span>
                  </button>
                  <button
                    type="button"
                    className={`btn${node.pinned === true ? " is-on" : ""}`}
                    data-testid="insp-pin"
                    aria-pressed={node.pinned === true}
                    title={node.pinned === true ? S.layout.unpin : S.layout.pin}
                    onClick={() => togglePinned(node.id)}
                  >
                    <Icon name="pin" size={15} />
                    <span>{node.pinned === true ? S.layout.unpin : S.layout.pin}</span>
                  </button>
                  <button
                    type="button"
                    className="btn btn-danger"
                    data-testid="insp-delete"
                    disabled={isRoot}
                    onClick={() => deleteNode(node.id)}
                  >
                    <Icon name="trash" size={15} />
                    <span>{multiCount > 1 ? S.inspector.multiDelete : S.hud.delete}</span>
                  </button>
                </div>
              </InspSection>
            </>
          ) : (
            <>
              <div className="insp-empty insp-empty-quiet" data-testid="insp-empty">
                <span className="insp-empty-ic" aria-hidden="true">
                  <Icon name="inspector" size={22} />
                </span>
                <p className="insp-empty-title">{S.inspector.emptyTitle}</p>
                <p className="insp-empty-hint">{S.inspector.noSelection}</p>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  data-testid="insp-go-scene"
                  onClick={() => selectPane("escena")}
                >
                  <Icon name="theme" size={14} />
                  <span>{S.inspector.goScene}</span>
                </button>
              </div>
            </>
          )}
        </div>

        <div
          className="insp-panel"
          id="insp-panel-escena"
          role="tabpanel"
          aria-labelledby="insp-tab-escena"
          data-testid="insp-scene"
          hidden={projectFicha || pane !== "escena"}
          style={undefined}
        >

          <InspSection
            id="theme"
            icon="palette"
            title={S.inspector.theme}
            summary={themeSummary}
            open={openOf("theme")}
            onToggle={toggleSection}
          >
            <FormatSummary
              kind="theme"
              value={doc.theme}
              kindLabel={S.inspector.theme}
              valueLabel={S.themes[doc.theme]}
              testId="insp-current-theme"
              changeTestId="insp-change-theme"
              theme={doc.theme}
              hint={S.ribbon.pickThemeHint}
              preview={previewOn("theme", doc.theme)}
              changeLabel={S.inspector.changeInRibbon}
              changeTitle={S.inspector.changeInRibbonHint}
              onChange={() => {
                clearFormatPreview();
                focusToolPanel("aspecto", "format-picker-theme");
              }}
            />
            <div className="btn-row">
              <button
                type="button"
                className="btn btn-sm"
                data-testid="insp-theme-gallery"
                onClick={() => openDialog({ kind: "themes" })}
              >
                <Icon name="palette" size={14} />
                <span>{S.themesGallery.open}</span>
              </button>
            </div>
          </InspSection>

          <InspSection
            id="backdrop"
            icon="image"
            title={S.inspector.backdrop}
            summary={backdropLabel}
            open={openOf("backdrop")}
            onToggle={toggleSection}
          >
            <FormatSummary
              kind="backdrop"
              value={doc.backdrop ?? "none"}
              kindLabel={S.inspector.backdrop}
              valueLabel={backdropLabel}
              testId="insp-current-backdrop"
              changeTestId="insp-change-backdrop"
              theme={doc.theme}
              hint={S.inspector.backdropHint}
              preview={previewOn("backdrop", doc.backdrop ?? "none")}
              changeLabel={S.inspector.changeInRibbon}
              changeTitle={S.inspector.changeInRibbonHint}
              onChange={() => {
                clearFormatPreview();
                focusToolPanel("aspecto", "format-picker-backdrop");
              }}
            />
            <p className="field-hint">
              <InfoTip text={S.inspector.backdropHint} />
              {S.inspector.backdropHint}
            </p>
          </InspSection>

          <InspSection
            id="mapTextArt"
            icon="pencil"
            title={cxT(lang, "TextArt del mapa", "Map TextArt", "TextArt do mapa", "TextArt de la carte", "Karten-TextArt")}
            summary={String(mapElements.length)}
            open={openOf("mapTextArt")}
            onToggle={toggleSection}
            testId="insp-map-textart"
          >
            <div className="insp-stack" data-testid="insp-map-textart-card" style={{ display: "grid", gap: 8 }}>
              <div className="btn-row">
                <button
                  type="button"
                  className="btn btn-sm"
                  data-testid="insp-map-textart-add"
                  title={cxT(lang, "Añade un rótulo TextArt flotante al mapa", "Add a floating TextArt lettering to the map", "Adiciona um rótulo TextArt flutuante ao mapa", "Ajouter une inscription TextArt flottante à la carte", "Eine schwebende TextArt-Beschriftung zur Karte hinzufügen")}
                  onClick={() => setMapTextArtDialog({ id: null })}
                >
                  + TextArt
                </button>
              </div>
              {mapElements.length === 0 ? (
                <p className="field-hint">
                  {cxT(lang, "Aún no hay TextArt en este mapa. Usa «Insertar › TextArt en mapa» o el botón de arriba para crear uno.", "No TextArt on this map yet. Use “Insert › TextArt on map” or the button above to create one.", "Nenhum TextArt no mapa. Use «Inserir › TextArt no mapa» ou o botão acima para criar um.", "Aucun TextArt sur cette carte. Utilisez « Insérer › TextArt sur la carte » ou le bouton ci-dessus pour en créer un.", "Noch kein TextArt auf dieser Karte. Nutze „Einfügen › TextArt auf der Karte“ oder die Schaltfläche oben, um eines anzulegen.")}
                </p>
              ) : (
                <div role="listbox" aria-label={cxT(lang, "TextArt del mapa", "Map TextArt", "TextArt do mapa", "TextArt de la carte", "Karten-TextArt")} style={{ display: "grid", gap: 6 }}>
                  {mapElements.map((el, idx) => {
                    const name = String(el.textArt?.text ?? "").replace(/\s+/g, " ").trim() || "TextArt";
                    const on = selectedMapElId === el.id;
                    let thumb = "";
                    try {
                      thumb = textArtDataUrl(el.textArt);
                    } catch {
                      thumb = "";
                    }
                    return (
                      <div
                        key={el.id}
                        data-testid={`map-el-item-${el.id}`}
                        data-selected={on ? "1" : "0"}
                        style={{
                          display: "grid",
                          gap: 6,
                          padding: 6,
                          borderRadius: 8,
                          border: `1px solid ${on ? "var(--accent, #2dd4bf)" : "transparent"}`,
                          background: "rgba(255,255,255,0.03)",
                        }}
                      >
                        <button
                          type="button"
                          role="option"
                          aria-selected={on}
                          data-testid={`map-el-select-${el.id}`}
                          aria-label={name}
                          title={name}
                          onClick={() => selectMapElement(on ? null : el.id)}
                          style={{ display: "flex", alignItems: "center", gap: 8, width: "100%", padding: 0, border: 0, background: "transparent", color: "inherit", textAlign: "left", cursor: "pointer" }}
                        >
                          {thumb ? (
                            <img src={thumb} alt="" draggable={false} style={{ width: 72, height: 36, objectFit: "contain", flex: "none", borderRadius: 6, background: "rgba(0,0,0,0.22)" }} />
                          ) : null}
                          <span style={{ flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{name}</span>
                        </button>
                        <div className="btn-row" style={{ gap: 4, flexWrap: "wrap" }}>
                          <button
                            type="button"
                            className="btn btn-sm"
                            data-testid={`map-el-edit-${el.id}`}
                            onClick={() => setMapTextArtDialog({ id: el.id })}
                          >
                            {cxT(lang, "Editar", "Edit", "Editar", "Modifier", "Bearbeiten")}
                          </button>
                          <button
                            type="button"
                            className="btn btn-sm"
                            data-testid={`map-el-up-${el.id}`}
                            disabled={idx === mapElements.length - 1}
                            aria-label={cxT(lang, "Subir capa", "Move layer up", "Subir camada", "Monter le calque", "Ebene nach oben")}
                            title={cxT(lang, "Subir capa", "Move layer up", "Subir camada", "Monter le calque", "Ebene nach oben")}
                            onClick={() => moveMapTextArtLayer(el.id, "up")}
                          >
                            <Icon name="collapse" size={13} />
                          </button>
                          <button
                            type="button"
                            className="btn btn-sm"
                            data-testid={`map-el-down-${el.id}`}
                            disabled={idx === 0}
                            aria-label={cxT(lang, "Bajar capa", "Move layer down", "Descer camada", "Descendre le calque", "Ebene nach unten")}
                            title={cxT(lang, "Bajar capa", "Move layer down", "Descer camada", "Descendre le calque", "Ebene nach unten")}
                            onClick={() => moveMapTextArtLayer(el.id, "down")}
                          >
                            <Icon name="expand" size={13} />
                          </button>
                          <button
                            type="button"
                            className="btn btn-sm btn-danger"
                            data-testid={`map-el-remove-${el.id}`}
                            onClick={() => removeMapTextArt(el.id)}
                          >
                            {cxT(lang, "Quitar", "Remove", "Remover", "Retirer", "Entfernen")}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </InspSection>

          {/* «Sorpréndeme» también desde la Ficha: sorteo inteligente de escena (un changeset, Deshacer real) */}
          <InspSection
            id="surprise"
            icon="sparkles"
            title={S.surprise.title}
            summary={surpriseSummary}
            open={openOf("surprise")}
            onToggle={toggleSection}
          >
            <div className="insp-stack" data-testid="insp-surprise-card">
              <button
                type="button"
                className="btn btn-primary insp-surprise-btn"
                data-testid="insp-surprise"
                title={S.surprise.hint}
                onClick={() => {
                  surprise("both");
                }}
              >
                <Icon name="sparkles" size={16} />
                <span>{S.surprise.title}</span>
              </button>
              <div className="btn-row">
                <button
                  type="button"
                  className="btn btn-sm"
                  data-testid="insp-dice-theme"
                  title={S.surprise.themeHint}
                  onClick={() => {
                    surprise("theme");
                  }}
                >
                  <Icon name="dice" size={15} />
                  <span>{S.surprise.themeOnly}</span>
                </button>
                <button
                  type="button"
                  className="btn btn-sm"
                  data-testid="insp-dice-backdrop"
                  title={S.surprise.backdropHint}
                  onClick={() => {
                    surprise("backdrop");
                  }}
                >
                  <Icon name="dice" size={15} />
                  <span>{S.surprise.backdropOnly}</span>
                </button>
              </div>
            </div>
          </InspSection>

          <InspSection
            id="critters"
            icon="theme"
            title={S.inspector.secCritters}
            summary={crittersSummary}
            open={openOf("critters")}
            onToggle={toggleSection}
          >
            <div className="field">
              <span className="field-label">
                {S.inspector.critters}
                <InfoTip text={S.inspector.crittersHint} />
              </span>
              <div className="seg seg-wrap" role="group" aria-label={S.inspector.critters} title={S.inspector.crittersHint}>
                {ENRAMADA_CRITTERS.map((k) => (
                  <button
                    key={k}
                    type="button"
                    className={`seg-btn${crittersMode === k ? " is-on" : ""}`}
                    data-testid={`insp-critters-${k}`}
                    aria-pressed={crittersMode === k}
                    title={S.inspector.crittersHint}
                    onClick={() => setCritters(k)}
                  >
                    {k === "off" ? S.inspector.crittersOff : k === "sober" ? S.inspector.crittersSober : S.inspector.crittersVivo}
                  </button>
                ))}
              </div>
            </div>
            <div className="field">
              <span className="field-label">
                {S.inspector.ambient}
                <InfoTip text={S.inspector.ambientHint} />
              </span>
              <div className="btn-row">
                <button
                  type="button"
                  className={`btn btn-sm${ambientOn ? " is-on" : ""}`}
                  data-testid="insp-ambient"
                  aria-pressed={ambientOn}
                  title={S.inspector.ambientHint}
                  onClick={() => setAmbient(!ambientOn)}
                >
                  <Icon name="theme" size={14} />
                  <span>{ambientOn ? S.inspector.ambientOn : S.inspector.ambientOff}</span>
                </button>
              </div>
            </div>
          </InspSection>

          {/* Juego: reglas al completar tareas (abrir rama / celebrar / sonido) + animación de nodos */}
          <InspSection
            id="game"
            icon="dice"
            title={S.game.title}
            summary={gameSummary}
            open={openOf("game")}
            onToggle={toggleSection}
          >
            <div className="insp-stack" data-testid="insp-game-card">
              <div className="field">
                <span className="field-label">
                  {S.game.rules}
                  <InfoTip text={S.game.openBranchHint} />
                </span>
                <div className="btn-row">
                  <button
                    type="button"
                    className={`btn btn-sm${rules.openBranchOnDone ? " is-on" : ""}`}
                    data-testid="insp-rule-open"
                    aria-pressed={rules.openBranchOnDone}
                    title={S.game.openBranchHint}
                    onClick={() => setRules({ openBranchOnDone: !rules.openBranchOnDone })}
                  >
                    <Icon name="expand" size={14} />
                    <span>
                      {S.game.openBranch}: {rules.openBranchOnDone ? S.game.on : S.game.off}
                    </span>
                  </button>
                  <button
                    type="button"
                    className={`btn btn-sm${rules.celebrate ? " is-on" : ""}`}
                    data-testid="insp-rule-celebrate"
                    aria-pressed={rules.celebrate}
                    title={S.game.celebrateHint}
                    onClick={() => setRules({ celebrate: !rules.celebrate })}
                  >
                    <Icon name="sparkles" size={14} />
                    <span>
                      {S.game.celebrate}: {rules.celebrate ? S.game.on : S.game.off}
                    </span>
                  </button>
                </div>
              </div>
              <div className="field">
                <span className="field-label">
                  {S.game.motion}
                  <InfoTip text={S.game.motionHint} />
                </span>
                <div className="seg seg-wrap" role="group" aria-label={S.game.motion} title={S.game.motionHint}>
                  {ENRAMADA_MOTIONS.map((m) => (
                    <button
                      key={m}
                      type="button"
                      className={`seg-btn${motionValue === m ? " is-on" : ""}`}
                      data-testid={`insp-motion-${m}`}
                      aria-pressed={motionValue === m}
                      title={S.game.motionHint}
                      onClick={() => setMotion(m)}
                    >
                      {S.game.motions[m]}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </InspSection>

          <InspSection
            id="numbering"
            icon="outline"
            title={S.inspector.numbering}
            summary={numberingSummary}
            open={openOf("numbering")}
            onToggle={toggleSection}
          >
            <div className="btn-row">
              <button
                type="button"
                className={`btn btn-sm${numberingOn ? " is-on" : ""}`}
                data-testid="insp-numbering"
                aria-pressed={numberingOn}
                title={S.inspector.numberingHint}
                onClick={() => openNumberingDialog()}
              >
                <Icon name="outline" size={14} />
                <span>{numberingOn ? S.inspector.numberingOn : S.inspector.numberingOff}</span>
              </button>
              <InfoTip text={S.inspector.numberingHint} />
            </div>
          </InspSection>

          <InspSection
            id="seed"
            icon="fit"
            title={S.inspector.secSeed}
            summary={seedSummary}
            open={openOf("seed")}
            onToggle={toggleSection}
          >
            <div className="field">
              <span className="field-label">{S.inspector.seed}</span>
              <div className="seed-row">
                <input
                  type="number"
                  className="field-input seed-input"
                  data-testid="insp-seed"
                  inputMode="numeric"
                  value={seedDraft}
                  onChange={(e) => setSeedDraft(e.target.value)}
                  onBlur={commitSeed}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      e.currentTarget.blur();
                    } else if (e.key === "Escape") {
                      e.preventDefault();
                      setSeedDraft(String(doc.seed));
                    }
                  }}
                />
                <button type="button" className="btn" data-testid="insp-variant" onClick={setSeedVariant}>
                  <Icon name="theme" size={15} />
                  <span>{S.inspector.variant}</span>
                </button>
              </div>
            </div>
            <div className="field seed-viva-field">
              <label className="seed-viva-toggle">
                <input
                  type="checkbox"
                  data-testid="insp-seed-viva"
                  checked={seedViva}
                  onChange={(e) => setSeedViva(e.target.checked)}
                />
                <span>{S.ribbon.seedViva}</span>
              </label>
              <div className="seed-row">
                <span className="field-label">{S.ribbon.seedVivaEvery}</span>
                <input
                  type="number"
                  className="field-input seed-input"
                  data-testid="insp-seed-viva-sec"
                  inputMode="numeric"
                  min={2}
                  max={60}
                  disabled={!seedViva}
                  value={seedVivaSec}
                  aria-label={S.ribbon.seedVivaEvery}
                  title={S.ribbon.seedVivaEveryHint}
                  onChange={(e) => {
                    const n = Number(e.target.value);
                    if (Number.isFinite(n)) setSeedVivaSec(n);
                  }}
                />
                <span className="field-label">s</span>
              </div>
              <span className="insp-hint">{S.ribbon.seedVivaHint}</span>
            </div>
          </InspSection>

          <InspSection
            id="life"
            icon="present"
            title={S.life.label}
            summary={lifeSummary}
            open={openOf("life")}
            onToggle={toggleSection}
          >
            <div className="field">
              <span className="field-label">{S.life.vivacityLabel}</span>
              <div className="seg seg-wrap" role="group" aria-label={S.life.vivacityLabel}>
                {LIFE_VIVACITY_IDS.map((v) => (
                  <button
                    key={v}
                    type="button"
                    className={`seg-btn${life.vivacity === v ? " is-on" : ""}`}
                    data-testid={`insp-life-${v}`}
                    aria-pressed={life.vivacity === v}
                    onClick={() => setLifeVivacity(v)}
                  >
                    {S.life.vivacity[v]}
                  </button>
                ))}
              </div>
            </div>
            <div className="field">
              <span className="field-label">{S.life.weatherLabel}</span>
              <div className="seg seg-wrap" role="group" aria-label={S.life.weatherLabel}>
                {LIFE_WEATHER_SETTINGS.map((w) => (
                  <button
                    key={w}
                    type="button"
                    className={`seg-btn${life.weather === w ? " is-on" : ""}`}
                    data-testid={`insp-weather-${w}`}
                    aria-pressed={life.weather === w}
                    onClick={() => setLifeWeather(w)}
                  >
                    {S.life.weather[w]}
                  </button>
                ))}
              </div>
            </div>
            <div className="field">
              <label className="field-label" htmlFor="insp-wind">
                {S.life.windLabel}: {life.wind}
              </label>
              <input
                id="insp-wind"
                type="range"
                min={0}
                max={100}
                step={5}
                className="field-range"
                data-testid="insp-wind"
                value={life.wind}
                onChange={(e) => setLifeWind(Number(e.target.value))}
              />
            </div>
            <div className="btn-row">
              <button
                type="button"
                className="btn btn-sm"
                data-testid="insp-replay"
                title={S.replay.hint}
                onClick={startReplay}
              >
                <Icon name="present" size={14} />
                <span>{S.replay.open}</span>
              </button>
            </div>
          </InspSection>

          <TaskFilterSection map={map} open={openOf("taskFilter")} onToggle={toggleSection} />

          <InspSection
            id="layout"
            icon="layout"
            title={S.layout.title}
            summary={layoutSummary}
            open={openOf("layout")}
            onToggle={toggleSection}
          >
            <LayoutField map={map} />
          </InspSection>

        </div>
      </div>
      <TextArtDialog
        open={mapTextArtDialog !== null}
        lang={lang}
        initial={mapTextArtEditEl?.textArt ?? defaultEnramadaTextArt(undefined, normLang(lang))}
        title={
          mapTextArtDialog?.id
            ? cxT(lang, "Editar TextArt del mapa", "Edit map TextArt", "Editar TextArt do mapa", "Modifier le TextArt de la carte", "Karten-TextArt bearbeiten")
            : cxT(lang, "Añadir TextArt al mapa", "Add TextArt to map", "Adicionar TextArt ao mapa", "Ajouter un TextArt à la carte", "TextArt zur Karte hinzufügen")
        }
        onCancel={() => setMapTextArtDialog(null)}
        onApply={(art) => {
          const d = mapTextArtDialog;
          setMapTextArtDialog(null);
          if (!d) return;
          if (d.id) {
            updateMapTextArt(d.id, { textArt: art });
            return;
          }
          const st = useApp.getState();
          const t = st.tabs.find((x) => x.id === st.activeTabId) ?? tab;
          const z = Math.max(0.05, t.viewport.zoom || 1);
          const cx = st.stageW > 80 ? -t.viewport.panX / z : 0;
          const cy = st.stageH > 80 ? -t.viewport.panY / z : 0;
          const w = 560;
          const h = 260;
          addMapTextArt({ x: Math.round(cx - w / 2), y: Math.round(cy - h / 2), w, h, textArt: art });
        }}
      />
    </aside>
  );
}
