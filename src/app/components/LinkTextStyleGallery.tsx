import { useEffect, useRef } from "react";import { ENRAMADA_LINK_TEXT_ARTS, ENRAMADA_LINK_TEXT_ART_CATALOG, ENRAMADA_LINK_TEXT_ART_LABELS, type EnramadaLinkTextArt, type ResolvedLinkTextArt } from "../../core/linkText";
import type { EnramadaLink } from "../../core/model";import { renderLinkTextPreview } from "../../core/render";
import type { Lang } from "../../strings";import { type Lang5, cxT } from "../../i18n/cx";import { cxFlat, cxFmt, cxFlatOpt } from "../i18nText";export interface LinkTextStyleGalleryProps {
  /** Valor actual de `node.linkTextArt` ("none" | "auto" | estilo). */
  art: EnramadaLinkTextArt;
  /** Estilo efectivo resuelto (para la miniatura de «Auto (tema)»). */
  resolved: ResolvedLinkTextArt;
  /** Tema del mapa (nombre) con el que se pintan las miniaturas. */
  theme?: string | null;
  /** Nexo efectivo del nodo (para resolver «Auto» y el degradado de color). */
  link?: EnramadaLink | null;
  lang: Lang;
  /** Prefijo de `data-testid`: cada opción es `<testIdPrefix>-<id>`. */
  testIdPrefix: string;
  /** Clase extra opcional para cada botón (p. ej. `insp-link-art-opt`). */
  optionClass?: string;
  onPick: (id: EnramadaLinkTextArt) => void;
  /** Columnas de la rejilla (2..6; por defecto 4). */
  columns?: number;
}

/** Texto de muestra de las miniaturas (cabe en ~60 px con el tamaño reducido). */
const PREVIEW_TEXT = "Nexo";

function dprOf(): number {
  if (typeof window === "undefined") return 1;
  const d = Number(window.devicePixelRatio) || 1;
  return Math.min(2, Math.max(1, d));
}

interface StyleThumbProps {
  art: EnramadaLinkTextArt;
  theme: string;
  link: EnramadaLink | null;
  width: number;
  height: number;
}

/** Miniatura dibujada (canvas) de un acabado: S curvas con el texto de muestra. */
function StyleThumb({ art, theme, link, width, height }: StyleThumbProps): JSX.Element {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cv = ref.current;
    if (!cv) return;
    const ctx = cv.getContext("2d");
    if (!ctx) return;
    const dpr = dprOf();
    const pw = Math.max(1, Math.round(width * dpr));
    const ph = Math.max(1, Math.round(height * dpr));
    if (cv.width !== pw || cv.height !== ph) {
      cv.width = pw;
      cv.height = ph;
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, pw, ph);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    try {
      renderLinkTextPreview(ctx, width, height, art, theme, link, PREVIEW_TEXT);
    } catch {
      /* contexto 2D no disponible: miniatura vacía */
    }
  }, [art, theme, link, width, height]);
  return (
    <canvas
      ref={ref}
      className="ltg-thumb"
      width={Math.round(width * dprOf())}
      height={Math.round(height * dprOf())}
      style={{ width: `${width}px`, height: `${height}px` }}
      aria-hidden="true"
    />
  );
}

/** Catálogo id → técnica (bilingüe) para el tooltip de cada opción. */
const TECHNIQUE_BY_ID: Record<string, { es: string; en: string }> = Object.fromEntries(
  ENRAMADA_LINK_TEXT_ART_CATALOG.map((m) => [m.id, m.technique]),
);

const NONE_TECHNIQUE: Record<Lang5, string> = {
  es: "Píldora redondeada con halo",
  en: "Rounded pill with halo",
  pt: "Pílula arredondada com halo",
  fr: "Pastille arrondie avec halo",
  de: "Abgerundete Pille mit Halo",
};

const PT_ART_LABELS: Record<EnramadaLinkTextArt, string> = {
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

const PT_TECHNIQUE_BY_ID: Record<string, string> = {
  wrapped: "Glifos seguindo a tangente do nexo",
  carved: "Preenchimento madeira + bisel + veio",
  leaves: "Caule + folhas procedurais",
  neon: "Traço múltiplo + halo + núcleo claro",
  crystal: "Facetas + brilho especular",
  ribbon: "Faixa ondulada com dobras",
  tag: "Placa com rebites",
  ink: "Caligrafia com traço irregular",
  engraved: "Sulco + sombra interna",
  pixel: "Blocos + glitch leve + monoespaçada",
};

const FR_ART_LABELS: Record<EnramadaLinkTextArt, string> = {
  none: "Normal",
  auto: "Auto (thème)",
  wrapped: "Contour",
  carved: "Sculpté",
  leaves: "Liane",
  neon: "Néon",
  crystal: "Cristal",
  ribbon: "Ruban",
  tag: "Étiquette",
  ink: "Encre",
  engraved: "Gravé",
  pixel: "Pixel",
};

const DE_ART_LABELS: Record<EnramadaLinkTextArt, string> = {
  none: "Normal",
  auto: "Auto (Design)",
  wrapped: "Kontur",
  carved: "Geschnitzt",
  leaves: "Ranke",
  neon: "Neon",
  crystal: "Kristall",
  ribbon: "Band",
  tag: "Etikett",
  ink: "Tinte",
  engraved: "Graviert",
  pixel: "Pixel",
};

const FR_TECHNIQUE_BY_ID: Record<string, string> = {
  wrapped: "Glyphes suivant la tangente du lien",
  carved: "Remplissage bois + biseau + veinage",
  leaves: "Tige + feuilles procédurales",
  neon: "Trait multiple + halo + cœur clair",
  crystal: "Facettes + éclat spéculaire",
  ribbon: "Ruban ondulé avec plis",
  tag: "Plaque avec rivets",
  ink: "Calligraphie au trait irrégulier",
  engraved: "Sillon + ombre interne",
  pixel: "Blocs + léger glitch + monospace",
};

const DE_TECHNIQUE_BY_ID: Record<string, string> = {
  wrapped: "Glyphen entlang der Tangenten des Links",
  carved: "Holzfüllung + Fase + Maserung",
  leaves: "Stiel + prozedurale Blätter",
  neon: "Mehrfacher Strich + Halo + heller Kern",
  crystal: "Facetten + Glanzlicht",
  ribbon: "Gewelltes Band mit Falten",
  tag: "Plakette mit Nieten",
  ink: "Kalligrafie mit unregelmäßigem Strich",
  engraved: "Rille + Innenschatten",
  pixel: "Blöcke + leichter Glitch + Monospace",
};

/** Nombre localizado del acabado del rótulo (créditos es/en/pt del núcleo + fr/de locales). */
export function linkTextArtLabelOf(id: EnramadaLinkTextArt, l: Lang): string { return cxT(l, cxFlat(ENRAMADA_LINK_TEXT_ART_LABELS[id], l), cxFlat(ENRAMADA_LINK_TEXT_ART_LABELS[id], l), PT_ART_LABELS[id], FR_ART_LABELS[id], DE_ART_LABELS[id]); }

export function LinkTextStyleGallery({
  art,
  resolved,
  theme,
  link,
  lang,
  testIdPrefix,
  optionClass,
  onPick,
  columns = 4,
}: LinkTextStyleGalleryProps): JSX.Element {
  const options: readonly EnramadaLinkTextArt[] = ["none", "auto", ...ENRAMADA_LINK_TEXT_ARTS];
  const themeName = typeof theme === "string" && theme ? theme : "neon";
  const cols = Math.max(2, Math.min(6, Math.floor(Number.isFinite(columns) ? columns : 4)));
  const labelOf = (id: EnramadaLinkTextArt, l: Lang): string => linkTextArtLabelOf(id, l);
  const resolvedLabel = labelOf(resolved, lang);
  const groupLabel =
    cxT(lang, "Acabado del texto del nexo", "Link text finish", "Acabado do texto do nexo", "Finition du texte du lien", "Textstil des Links");
  return (
    <div
      className="ltg-grid"
      data-testid={`${testIdPrefix}-gallery`}
      data-cols={cols}
      role="group"
      aria-label={groupLabel}
      style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}
    >
      {options.map((id) => {
        const on = art === id;
        const label = labelOf(id, lang);
        const technique =
          id === "none"
            ? cxFlat(NONE_TECHNIQUE, lang)
            : id === "auto"
              ? cxFmt(lang, "Resuelve tema/nexo → {v0}", "Theme/link decides → {v0}", { v0: resolvedLabel }, "Resolve tema/nexo → {v0}", "Le thème/le lien décide → {v0}", "Design/Link entscheidet → {v0}")
              : cxT(lang, (cxFlatOpt(TECHNIQUE_BY_ID[id], lang) ?? label), (cxFlatOpt(TECHNIQUE_BY_ID[id], lang) ?? label), (PT_TECHNIQUE_BY_ID[id] ?? label), (FR_TECHNIQUE_BY_ID[id] ?? label), (DE_TECHNIQUE_BY_ID[id] ?? label));
        const previewArt: EnramadaLinkTextArt = id === "auto" ? resolved : id;
        return (
          <button
            key={id}
            type="button"
            className={`ltg-opt${optionClass ? ` ${optionClass}` : ""}${on ? " is-on" : ""}`}
            data-testid={`${testIdPrefix}-${id}`}
            data-art={id}
            aria-pressed={on}
            aria-label={label}
            title={`${label} — ${technique}`}
            onClick={() => onPick(id)}
          >
            <span className="ltg-thumb-wrap">
              <StyleThumb art={previewArt} theme={themeName} link={link ?? null} width={60} height={28} />
            </span>
            <span className="ltg-name">{label}</span>
          </button>
        );
      })}
    </div>
  );
}
