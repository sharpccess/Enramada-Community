import { useEffect, useLayoutEffect, useRef, useState } from "react";import { createPortal } from "react-dom";import { SMART_ART_LABELS, SMART_ART_LAYOUTS, drawSmartArtPreview, type SmartArtLayout, type SmartArtTheme } from "../../core/smartArt";import { enramadaThemeOf } from "../../core/render";import { Icon } from "./Icon";
import type { Lang } from "../../strings";import { cxT } from "../../i18n/cx";import { cxFlat , cxFlatOpt} from "../i18nText";

function pickLang(m: { es: string; en: string }, lang: Lang): string {
  return cxFlatOpt(m, lang) ?? m.en;
}

const LAYOUT_LABEL_FR: Partial<Record<SmartArtLayout, string>> = {
  list: "Liste décalée",
  process: "Processus",
  timeline: "Frise chronologique",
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

const LAYOUT_LABEL_DE: Partial<Record<SmartArtLayout, string>> = {
  list: "Gestaffelte Liste",
  process: "Prozess",
  timeline: "Zeitachse",
  cycle: "Zyklus",
  org: "Organigramm",
  radial: "Radial",
  pyramid: "Pyramide",
  funnel: "Trichter",
  matrix: "2×2-Matrix",
  compare: "A/B-Vergleich",
  venn: "Venn",
  network: "Netzwerk",
  activity: "Interaktive Aktivität",
};

export interface SmartArtGalleryDialogProps {
  open: boolean;
  lang: Lang;
  themeName: string;
  /** Pista de qué hará la estructura elegida (según la selección actual). */
  hint?: string;
  onPick: (layout: SmartArtLayout) => void;
  onClose: () => void;
  /** Modo en vivo: no modal, anclado a un lado del escenario, NO cierra al elegir (cierra con ×, Esc o clic fuera). */
  stayOpenOnPick?: boolean;
  /** Layout actualmente aplicado en el ítem destino (resalta su tarjeta). */
  currentKey?: string | null;
}

type GalleryFamily = "listas" | "procesos" | "jerarquia" | "relaciones" | "interactivo";

const FAMILY_LABELS: Record<GalleryFamily, { es: string; en: string; pt: string; fr: string; de: string }> = {
  listas: { es: "Listas", en: "Lists", pt: "Listas", fr: "Listes", de: "Listen" },
  procesos: { es: "Procesos / Timeline", en: "Processes / Timeline", pt: "Processos / Linha do tempo", fr: "Processus / Chronologie", de: "Prozesse / Zeitachse" },
  jerarquia: { es: "Jerarquía", en: "Hierarchy", pt: "Hierarquia", fr: "Hiérarchie", de: "Hierarchie" },
  relaciones: { es: "Relaciones", en: "Relationships", pt: "Relações", fr: "Relations", de: "Beziehungen" },
  interactivo: { es: "Interactivo", en: "Interactive", pt: "Interativo", fr: "Interactif", de: "Interaktiv" },
};

const CARD_INFO: Record<SmartArtLayout, { family: GalleryFamily; desc: { es: string; en: string; pt: string; fr: string; de: string } }> = {
  list: {
    family: "listas",
    desc: {
      es: "Ideas o pasos en filas escalonadas, con detalle opcional.",
      en: "Ideas or steps in staggered rows, with optional detail.",
      pt: "Ideias ou passos em linhas escalonadas, com detalhe opcional.",
      fr: "Idées ou étapes en lignes décalées, avec détail facultatif.",
      de: "Ideen oder Schritte in versetzten Zeilen, mit optionalem Detail.",

    },
  },
  process: {
    family: "procesos",
    desc: {
      es: "Secuencia de pasos encadenados en flechas.",
      en: "A sequence of steps chained in arrows.",
      pt: "Sequência de passos encadeados em setas.",
      fr: "Séquence d'étapes reliées par des flèches.",
      de: "Ablauf aus Schritten, die durch Pfeile verbunden sind.",

    },
  },
  timeline: {
    family: "procesos",
    desc: {
      es: "Hitos alternados sobre una línea de tiempo.",
      en: "Milestones alternating along a timeline.",
      pt: "Marcos alternados sobre uma linha do tempo.",
      fr: "Jalons alternés sur une frise chronologique.",
      de: "Meilensteine abwechselnd auf einer Zeitachse.",

    },
  },
  cycle: {
    family: "procesos",
    desc: {
      es: "Etapas que giran en bucle y vuelven a empezar.",
      en: "Stages that loop around and start over.",
      pt: "Etapas que giram em repetição e voltam a começar.",
      fr: "Étapes qui tournent en boucle et recommencent.",
      de: "Stufen, die im Kreis laufen und von vorn beginnen.",

    },
  },
  org: {
    family: "jerarquia",
    desc: {
      es: "Un responsable arriba y su equipo debajo.",
      en: "One lead on top and the team underneath.",
      pt: "Um responsável no topo e a equipe abaixo.",
      fr: "Un responsable en haut et son équipe en dessous.",
      de: "Eine Leitung oben und das Team darunter.",

    },
  },
  radial: {
    family: "relaciones",
    desc: {
      es: "Una idea central con satélites alrededor.",
      en: "A central idea with satellites around it.",
      pt: "Uma ideia central com satélites ao redor.",
      fr: "Une idée centrale entourée de satellites.",
      de: "Eine zentrale Idee mit Satelliten ringsum.",

    },
  },
  pyramid: {
    family: "jerarquia",
    desc: {
      es: "Niveles de base ancha que suben hasta la cúspide.",
      en: "Levels from a wide base rising to the apex.",
      pt: "Níveis de base larga que sobem até o ápice.",
      fr: "Des niveaux à large base qui montent jusqu'au sommet.",
      de: "Ebenen mit breiter Basis, die bis zur Spitze aufsteigen.",

    },
  },
  funnel: {
    family: "procesos",
    desc: {
      es: "Etapas que se estrechan hacia el resultado.",
      en: "Stages narrowing toward the outcome.",
      pt: "Etapas que se estreitam em direção ao resultado.",
      fr: "Des étapes qui se resserrent vers le résultat.",
      de: "Stufen, die sich zum Ergebnis hin verengen.",

    },
  },
  matrix: {
    family: "relaciones",
    desc: {
      es: "Cuatro cuadrantes para cruzar dos ejes.",
      en: "Four quadrants crossing two axes.",
      pt: "Quatro quadrantes para cruzar dois eixos.",
      fr: "Quatre quadrants pour croiser deux axes.",
      de: "Vier Quadranten zur Kreuzung zweier Achsen.",

    },
  },
  compare: {
    family: "relaciones",
    desc: {
      es: "Dos columnas cara a cara con un VS al centro.",
      en: "Two side-by-side columns with a VS in the middle.",
      pt: "Duas colunas frente a frente com um VS no centro.",
      fr: "Deux colonnes face à face avec un VS au centre.",
      de: "Zwei gegenüberliegende Spalten mit VS in der Mitte.",

    },
  },
  venn: {
    family: "relaciones",
    desc: {
      es: "Círculos que se solapan y muestran lo común.",
      en: "Overlapping circles that show what is shared.",
      pt: "Círculos sobrepostos que mostram o que há em comum.",
      fr: "Des cercles qui se chevauchent et montrent le commun.",
      de: "Überlappende Kreise, die Gemeinsamkeiten zeigen.",

    },
  },
  network: {
    family: "relaciones",
    desc: {
      es: "Nodos conectados en constelación.",
      en: "Connected nodes in a constellation.",
      pt: "Nós conectados em constelação.",
      fr: "Des nœuds reliés en constellation.",
      de: "Verbundene Knoten in einer Konstellation.",

    },
  },
  activity: {
    family: "interactivo",
    desc: {

      es: "Retos en secuencia con puntaje: opción múltiple, parejas, orden y zonas en imagen.",
      en: "Challenges in sequence with scoring: multiple choice, pairs, ordering and image hotspots.",
      pt: "Desafios em sequência com pontuação: múltipla escolha, pares, ordenação e zonas em imagem.",
      fr: "Défis en séquence avec score : choix multiple, paires, ordre et zones sur image.",
      de: "Herausforderungen in Folge mit Punkten: Mehrfachauswahl, Paare, Reihenfolge und Zonen in Bild.",


    },
  },
};

/** Tamaño CSS de la miniatura grande; el canvas se dibuja a DPR 2. */
const PREVIEW_W = 300;
const PREVIEW_H = 184;
const PREVIEW_DPR = 2;
const GALLERY_TITLE_ES = "Elegir estructura SmartArt";
const GALLERY_TITLE_EN = "Choose SmartArt structure";
const GALLERY_TITLE_PT = "Escolher estrutura SmartArt";
const GALLERY_TITLE_FR = "Choisir une structure SmartArt";
const GALLERY_TITLE_DE = "SmartArt-Struktur wählen";

export function SmartArtGalleryDialog(props: SmartArtGalleryDialogProps): JSX.Element | null {
  if (!props.open) return null;
  if (typeof document === "undefined") return null;
  return createPortal(<GalleryPanel {...props} />, document.body);
}

function GalleryPanel({ lang, themeName, hint, onPick, onClose, stayOpenOnPick = false, currentKey }: SmartArtGalleryDialogProps): JSX.Element {
  const t = (es: string, en: string, pt: string, fr: string, de: string): string =>
    cxT(lang, es, en, pt, fr, de);
  const galleryTitleMain =
    cxT(lang, GALLERY_TITLE_ES, GALLERY_TITLE_ES, GALLERY_TITLE_PT, GALLERY_TITLE_FR, GALLERY_TITLE_DE);
  const panelRef = useRef<HTMLDivElement>(null);
  const canvases = useRef<Array<HTMLCanvasElement | null>>([]);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  /* Distingue el cierre por puntero en el fondo del clic sintético posterior. */
  const overlayDown = useRef(false);
  const [dock, setDock] = useState<{ top: number; right: number; bottom: number } | null>(null);

  /* En vivo el overlay es transparente y atraviesa punteros: cerramos con clic
   * fuera del panel (salvo en el propio botón disparador, que hace toggle en su onClick). */
  useEffect(() => {
    if (!stayOpenOnPick) return undefined;
    const onDown = (e: PointerEvent): void => {
      const target = e.target instanceof Element ? e.target : null;
      if (!target) return;
      if (panelRef.current?.contains(target)) return;
      if (target.closest('[data-testid="node-quick-smartart"], [data-testid="ribbon-smartart"]')) return;
      closeRef.current();
    };
    window.addEventListener("pointerdown", onDown, true);
    return () => window.removeEventListener("pointerdown", onDown, true);
  }, [stayOpenOnPick]);

  useLayoutEffect(() => {
    if (!stayOpenOnPick) return undefined;
    const place = (): void => {
      const stage = document.querySelector<HTMLElement>('[data-testid="stage"]');
      if (!stage) {
        setDock(null);
        return;
      }
      const r = stage.getBoundingClientRect();
      setDock({
        top: Math.max(8, Math.round(r.top) + 10),
        right: Math.max(8, Math.round(window.innerWidth - r.right) + 10),
        bottom: Math.max(8, Math.round(window.innerHeight - r.bottom) + 10),
      });
    };
    place();
    window.addEventListener("resize", place);
    return () => window.removeEventListener("resize", place);
  }, [stayOpenOnPick]);

  /* Esc cierra aunque el foco esté en cualquier tarjeta; corta la propagación
   * para que los atajos globales de la app no se enteren. */
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.key !== "Escape") return;
      e.preventDefault();
      e.stopPropagation();
      closeRef.current();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, []);

  useEffect(() => {
    panelRef.current?.focus({ preventScroll: true });
  }, []);

  /* Miniaturas reales: 300×184 CSS dibujadas a DPR 2 (600×368 internos). */
  useEffect(() => {
    const theme = enramadaThemeOf(themeName) as unknown as SmartArtTheme;
    SMART_ART_LAYOUTS.forEach((layout, i) => {
      const cv = canvases.current[i];
      if (!cv) return;
      const ctx = cv.getContext("2d");
      if (!ctx) return;
      cv.width = PREVIEW_W * PREVIEW_DPR;
      cv.height = PREVIEW_H * PREVIEW_DPR;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, cv.width, cv.height);
      ctx.save();
      ctx.scale(PREVIEW_DPR, PREVIEW_DPR);
      drawSmartArtPreview(ctx, PREVIEW_W, PREVIEW_H, layout, "vivo", theme, lang);
      ctx.restore();
    });
  }, [themeName, lang]);

  const hintText =
    hint ??
    t(
      "Elige una estructura para el nodo seleccionado; después podrás cambiar plantilla, tamaño y textos.",
      "Pick a structure for the selected node; you can change template, size and texts afterwards.",
      "Escolha uma estrutura para o nó selecionado; depois poderá alterar modelo, tamanho e textos.",
      "Choisissez une structure pour le nœud sélectionné ; vous pourrez ensuite changer de modèle, de taille et de textes.",
      "Wähle eine Struktur für den ausgewählten Knoten; danach kannst du Vorlage, Größe und Texte ändern.",
    );
  const closeLabel = t("Cerrar", "Close", "Fechar", "Fermer", "Schließen");

  return (
    <div
      className={`modal-overlay smartart-gallery-overlay${stayOpenOnPick ? " is-live" : ""}`}
      data-testid="smartart-gallery-dialog"
      role="dialog"
      aria-modal={stayOpenOnPick ? "false" : "true"}
      data-live={stayOpenOnPick ? "1" : undefined}
      aria-label={`${galleryTitleMain} / ${GALLERY_TITLE_EN}`}
      onPointerDown={(e) => {
        if (stayOpenOnPick) return;
        overlayDown.current = e.target === e.currentTarget;
        if (overlayDown.current) closeRef.current();
      }}
      onClick={(e) => {
        if (stayOpenOnPick) return;
        if (e.target === e.currentTarget && !overlayDown.current) closeRef.current();
        overlayDown.current = false;
      }}
    >
      <div
        className={`smartart-gallery-panel${stayOpenOnPick ? " is-live" : ""}`}
        ref={panelRef}
        tabIndex={-1}
        style={stayOpenOnPick && dock ? dock : undefined}
      >
        <header className="smartart-gallery-head">
          <div className="smartart-gallery-heading">
            <span className="smartart-gallery-kicker">
              <Icon name="layout" size={14} />
              <span>SmartArt</span>
              <span className="smartart-gallery-count" aria-hidden="true">
                {SMART_ART_LAYOUTS.length}
              </span>
            </span>
            <h2 className="smartart-gallery-title">
              <span className="smartart-gallery-title-main">{galleryTitleMain}</span>
              <span className="smartart-gallery-title-sep" aria-hidden="true">
                /
              </span>
              <span className="smartart-gallery-title-alt">{GALLERY_TITLE_EN}</span>
            </h2>
            <p className="smartart-gallery-hint">{hintText}</p>
          </div>
          <button
            type="button"
            className="icon-btn smartart-gallery-close"
            data-testid="smartart-gallery-close"
            aria-label={closeLabel}
            title={closeLabel}
            onClick={() => closeRef.current()}
          >
            <Icon name="close" size={16} />
          </button>
        </header>

        <div className="smartart-gallery-body">
          <div className="smartart-gallery-grid" role="group" aria-label={galleryTitleMain}>
            {SMART_ART_LAYOUTS.map((layout, i) => {
              const info = CARD_INFO[layout];
              const name =
                cxT(lang, pickLang(SMART_ART_LABELS[layout], lang), pickLang(SMART_ART_LABELS[layout], lang), pickLang(SMART_ART_LABELS[layout], lang), (LAYOUT_LABEL_FR[layout] ?? pickLang(SMART_ART_LABELS[layout], lang)), (LAYOUT_LABEL_DE[layout] ?? pickLang(SMART_ART_LABELS[layout], lang)));
              const family = cxFlat(FAMILY_LABELS[info.family], lang);
              const desc = cxFlat(info.desc, lang);
              const isCurrent = currentKey === layout;
              return (
                <button
                  key={layout}
                  type="button"
                  className={`smartart-gcard${isCurrent ? " is-current" : ""}`}
                  data-testid={`smartart-gallery-${layout}`}
                  data-layout={layout}
                  data-family={info.family}
                  title={desc}
                  aria-pressed={stayOpenOnPick ? isCurrent : undefined}
                  onClick={() => onPick(layout)}
                >
                  <span className="smartart-gcard-preview">
                    <canvas
                      ref={(el) => {
                        canvases.current[i] = el;
                      }}
                      className="smartart-gcard-canvas"
                      width={PREVIEW_W * PREVIEW_DPR}
                      height={PREVIEW_H * PREVIEW_DPR}
                      aria-hidden="true"
                    />
                  </span>
                  <span className="smartart-gcard-meta">
                    <span className="smartart-gcard-top">
                      <span className="smartart-gcard-name">{name}</span>
                      <span className="smartart-gcard-family">{family}</span>
                    </span>
                    <span className="smartart-gcard-desc">{desc}</span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
