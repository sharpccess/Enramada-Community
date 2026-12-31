import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent as ReactKeyboardEvent, type MouseEvent as ReactMouseEvent } from "react";import { ENRAMADA_LINKS, type EnramadaLink, type EnramadaNode, type EnramadaRelationship } from "../../core/model";import { ENRAMADA_LINK_TEXT_SIZE_DEFAULT, ENRAMADA_MAX_LINK_TEXT, cleanEnramadaLinkText, cleanEnramadaLinkTextSize, linkTextStyleMetrics, resolveLinkTextArt, type EnramadaLinkTextArt } from "../../core/linkText";
import { LinkTextSizeControl } from "./LinkTextSizeControl";
import { linkTextSizeLabels } from "../linkTextSizeLabels";import { TEXT_ART_PRESETS, textArtDataUrl, textArtPresetLabel, type EnramadaTextArt, type TextArtPresetId } from "../../core/textArt";import { cleanLinkTextGraphic, linkTextGraphicFromPreset, resolveEnramadaLinkTextLayout, type EnramadaLinkTextLayout } from "../../core/linkTextGraphic";
import type { Lang } from "../../strings";import { useApp } from "../store";import { FormatGlyph } from "./FormatPreview";import { Icon } from "./Icon";import { LinkTextStyleGallery, linkTextArtLabelOf } from "./LinkTextStyleGallery";import { linkLabelOf } from "./NodeQuickBar";
import "./link-quickbar.css";import { cxFmt } from "../i18nText";import { cxT , normLang} from "../../i18n/cx";

export type LinkQuickPlacement = "top" | "bottom";

export interface LinkQuickBarProps {
  /** Nodo HIJO cuya arista entrante está seleccionada. */
  node: EnramadaNode;
  /** Centro (x) del ancla (rótulo si existe, si no punto medio de la arista) en px locales. */
  left: number;
  /** Anclaje vertical (borde del rótulo/arista) en px locales del escenario. */
  top: number;
  placement: LinkQuickPlacement;
  stageW: number;
  stageH: number;
  /** Tema del mapa para las muestras dibujadas. */
  theme?: string | null;
  /** Nexo efectivo de la arista seleccionada. */
  currentLink: EnramadaLink;
  /** ¿El nodo tiene hijos? Habilita «Aplicar estilo a la rama». */
  hasChildren: boolean;
  /** Override manual de posición (0..1) o null/ausente = automático. */
  manualT?: number | null;
  /** Panel de la vista dividida al que pertenece el escenario (enfoca antes de mutar). */
  paneIndex?: number;
  hidden?: boolean;
  /** Abre el editor en línea del rótulo (lo monta `Stage`). */
  onEditLabel?: () => void;
  onClose?: () => void;
}

type PopKind = "style" | "kind";

interface PopLayout {
  side: "above" | "below";
  shift: number;
  maxH: number | null;
}

const LQB_GAP = 10;
const LQB_EDGE = 8;
const LQB_POP_GAP = 9;
const LQB_BAR_H = 42;

function clampNum(v: number, lo: number, hi: number): number {
  return Math.min(Math.max(lo, v), Math.max(lo, hi));
}

function stopEvt(e: { stopPropagation: () => void }): void {
  e.stopPropagation();
}

const graphicThumbCache = new Map<string, string>();

function graphicThumbUrl(presetId: TextArtPresetId, lang: Lang): string {
  const key = `${presetId}:${lang}`;
  const hit = graphicThumbCache.get(key);
  if (hit !== undefined) return hit;
  const spec = linkTextGraphicFromPreset(presetId, textArtPresetLabel(presetId, normLang(lang)), normLang(lang));
  const url = spec ? textArtDataUrl(spec, { tight: true }) : "";
  graphicThumbCache.set(key, url);
  return url;
}

interface LayoutSegProps {
  value: EnramadaLinkTextLayout;
  onPick: (mode: EnramadaLinkTextLayout) => void;
  curveTestId: string;
  plateTestId: string;
  label: string;
  curveLabel: string;
  plateLabel: string;
}

function LayoutSeg({ value, onPick, curveTestId, plateTestId, label, curveLabel, plateLabel }: LayoutSegProps): JSX.Element {
  return (
    <div className="link-quickbar-seg" role="group" aria-label={label}>
      <button
        type="button"
        className={`link-quickbar-seg-btn${value === "curve" ? " is-on" : ""}`}
        data-testid={curveTestId}
        data-mode="curve"
        aria-pressed={value === "curve"}
        title={curveLabel}
        onClick={() => onPick("curve")}
      >
        {curveLabel}
      </button>
      <button
        type="button"
        className={`link-quickbar-seg-btn${value === "plate" ? " is-on" : ""}`}
        data-testid={plateTestId}
        data-mode="plate"
        aria-pressed={value === "plate"}
        title={plateLabel}
        onClick={() => onPick("plate")}
      >
        {plateLabel}
      </button>
    </div>
  );
}

interface GraphicPresetGridProps {
  graphic: EnramadaTextArt | undefined;
  lang: Lang;
  testIdPrefix: string;
  label: string;
  onPick: (presetId: TextArtPresetId) => void;
}

function GraphicPresetGrid({ graphic, lang, testIdPrefix, label, onPick }: GraphicPresetGridProps): JSX.Element {
  return (
    <div className="lqg-group" role="group" aria-label={label}>
      <div className="link-quickbar-group-title">{label}</div>
      <div className="lqg-grid">
        {TEXT_ART_PRESETS.map((p) => {
          const on = graphic?.presetId === p.id;
          const name = textArtPresetLabel(p.id, normLang(lang));
          return (
            <button
              key={p.id}
              type="button"
              className={`lqg-opt${on ? " is-on" : ""}`}
              data-testid={`${testIdPrefix}-${p.id}`}
              data-preset={p.id}
              aria-pressed={on}
              aria-label={name}
              title={name}
              onClick={() => onPick(p.id)}
            >
              <span className="lqg-thumb" aria-hidden="true">
                <img src={graphicThumbUrl(p.id, lang)} alt="" draggable={false} />
              </span>
              <span className="lqg-name">{name}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function LinkQuickBar({
  node,
  left,
  top,
  placement,
  stageW,
  stageH,
  theme,
  currentLink,
  hasChildren,
  manualT,
  paneIndex,
  hidden,
  onEditLabel,
  onClose,
}: LinkQuickBarProps): JSX.Element | null {
  const lang = useApp((s) => s.lang);
  const t = (es: string, en: string, pt: string, fr: string, de: string): string =>
    cxT(lang, es, en, pt, fr, de);
  const editNode = useApp((s) => s.editNode);
  const setNodeLinkTextArt = useApp((s) => s.setNodeLinkTextArt);
  const setLinkTextArtCascade = useApp((s) => s.setLinkTextArtCascade);
  const setLinkTextGraphicCascade = useApp((s) => s.setLinkTextGraphicCascade);
  const setNodeLinkTextT = useApp((s) => s.setNodeLinkTextT);
  const setNodeLinkTextGraphic = useApp((s) => s.setNodeLinkTextGraphic);
  const setNodeLinkTextLayout = useApp((s) => s.setNodeLinkTextLayout);
  const setNodeLinkTextSize = useApp((s) => s.setNodeLinkTextSize);
  const setLinkTextSizeCascade = useApp((s) => s.setLinkTextSizeCascade);
  const LSize = linkTextSizeLabels(lang);

  const rootRef = useRef<HTMLDivElement>(null);
  const popRef = useRef<HTMLDivElement>(null);
  const [barW, setBarW] = useState(240);
  const [pop, setPop] = useState<PopKind | null>(null);
  const [popLayout, setPopLayout] = useState<PopLayout | null>(null);

  const activate = (): void => {
    if (paneIndex == null) return;
    const st = useApp.getState();
    if (st.activePane !== paneIndex) st.focusPane(paneIndex);
  };

  const closePop = (): void => {
    setPop(null);
    setPopLayout(null);
  };

  const togglePop = (kind: PopKind): void => {
    if (pop === kind) {
      closePop();
    } else {
      setPop(kind);
      setPopLayout(null);
    }
  };

  /* La píldora cambia de ancho con el idioma: se mide para clampear. */
  useLayoutEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    const measure = (): void => {
      const w = el.offsetWidth;
      if (w > 0) setBarW((prev) => (Math.abs(prev - w) < 0.5 ? prev : w));
    };
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  /* Al cambiar de arista seleccionada se descarta el popover abierto. */
  const nodeIdRef = useRef(node.id);
  useEffect(() => {
    if (nodeIdRef.current !== node.id) {
      nodeIdRef.current = node.id;
      setPop(null);
      setPopLayout(null);
    }
  }, [node.id]);

  /* Popover: clic fuera lo cierra (sólo el popover); Esc lo cierra y devuelve
   * el foco al botón que lo abrió (sin deseleccionar la arista). */
  useEffect(() => {
    if (!pop) return;
    const onDown = (e: PointerEvent): void => {
      const root = rootRef.current;
      if (root && e.target instanceof Node && root.contains(e.target)) return;
      setPop(null);
      setPopLayout(null);
    };
    const onKey = (e: KeyboardEvent): void => {
      if (e.key !== "Escape") return;
      e.preventDefault();
      e.stopPropagation();
      const kind = pop;
      setPop(null);
      setPopLayout(null);
      const btn = rootRef.current?.querySelector<HTMLElement>(`[data-testid="link-quick-${kind}"]`);
      btn?.focus({ preventScroll: true });
    };
    document.addEventListener("pointerdown", onDown, true);
    window.addEventListener("keydown", onKey, true);
    return () => {
      document.removeEventListener("pointerdown", onDown, true);
      window.removeEventListener("keydown", onKey, true);
    };
  }, [pop]);

  /* Colocación del popover: lado preferente lejos del ancla, volteo si no
   * cabe, tope de alto con scroll y clamp horizontal a los márgenes. */
  useLayoutEffect(() => {
    if (!pop) return;
    const popEl = popRef.current;
    const barEl = rootRef.current;
    if (!popEl || !barEl) return;
    const place = (): void => {
      const bh = barEl.offsetHeight || LQB_BAR_H;
      const bw = barEl.offsetWidth || barW;
      const pw = popEl.offsetWidth || 240;
      const ph = popEl.scrollHeight || popEl.offsetHeight || 160;
      const barTop = placement === "top" ? top - LQB_GAP - bh : top + LQB_GAP;
      const barBot = barTop + bh;
      const spaceAbove = Math.max(0, barTop - LQB_POP_GAP - 6);
      const spaceBelow = Math.max(0, stageH - barBot - LQB_POP_GAP - 6);
      let above: boolean;
      if (placement === "top") above = spaceAbove >= ph || spaceAbove >= spaceBelow;
      else above = !(spaceBelow >= ph || spaceBelow >= spaceAbove);
      const room = above ? spaceAbove : spaceBelow;
      const maxH = room >= ph ? null : Math.max(88, Math.floor(room));
      const center = clampNum(left, LQB_EDGE + bw / 2, stageW - LQB_EDGE - bw / 2);
      const popCenter = clampNum(center, LQB_EDGE + pw / 2, stageW - LQB_EDGE - pw / 2);
      const shift = Math.round((popCenter - center) * 10) / 10;
      const side: "above" | "below" = above ? "above" : "below";
      setPopLayout((prev) =>
        prev && prev.side === side && Math.abs(prev.shift - shift) < 0.25 && prev.maxH === maxH
          ? prev
          : { side, shift, maxH },
      );
    };
    place();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(place);
    ro.observe(popEl);
    return () => ro.disconnect();
  }, [pop, left, top, placement, stageW, stageH, barW, node.id, lang]);

  if (hidden) return null;

  const art: EnramadaLinkTextArt = node.linkTextArt ?? "none";
  const graphic = cleanLinkTextGraphic(node.linkTextGraphic);
  const layout = resolveEnramadaLinkTextLayout(node.linkTextLayout, !!graphic);
  const resolved = resolveLinkTextArt(art, theme ?? "neon", currentLink);
  const hasText = !!cleanEnramadaLinkText(node.linkText);
  const hasManual = typeof manualT === "number" && Number.isFinite(manualT);
  const linkLabel = linkLabelOf(currentLink, lang);
  const styleLabel = graphic ? textArtPresetLabel(graphic.presetId, normLang(lang)) : linkTextArtLabelOf(art, lang);
  const resolvedLabel = linkTextArtLabelOf(resolved, lang);

  const labelTitle = hasText
    ? t("Editar etiqueta del nexo", "Edit link label", "Editar etiqueta do nexo", "Modifier l'étiquette du lien", "Link-Beschriftung bearbeiten")
    : t("Añadir etiqueta al nexo", "Add link label", "Adicionar etiqueta ao nexo", "Ajouter une étiquette au lien", "Beschriftung zum Link hinzufügen");
  const styleTitle = `${t("Estilo del rótulo", "Label style", "Estilo do rótulo", "Style de l'étiquette", "Beschriftungsstil")}: ${styleLabel}`;
  const kindTitle = `${t("Tipo de nexo", "Link type", "Tipo de nexo", "Type de lien", "Link-Typ")}: ${linkLabel}`;
  const autoPosTitle = hasManual
    ? t("Posición automática (quitar posición manual)", "Automatic position (clear manual position)", "Posição automática (remover posição manual)", "Position automatique (retirer la position manuelle)", "Automatische Position (manuelle Position entfernen)")
    : t("Posición automática", "Automatic position", "Posição automática", "Position automatique", "Automatische Position");
  const cascadeTitle = !hasChildren
    ? t("Este nodo no tiene hijos: no hay nexos descendientes.", "This node has no children: no descendant links.", "Este nó não tem filhos: não há nexos descendentes.", "Ce nœud n'a pas d'enfants : aucun lien descendant.", "Dieser Knoten hat keine Kinder: keine abgeleiteten Links.")
    : graphic
      ? t(
          "Aplicar este TextArt a los nexos de los hijos y descendencia (conserva los textos que ya tienen).",
          "Apply this TextArt to links of children and descendants (keeps the texts they already have).",
          "Aplicar este TextArt aos nexos dos filhos e descendentes (mantém os textos que já têm).",
          "Appliquer ce TextArt aux liens des enfants et descendants (conserve les textes existants).",
          "Dieses TextArt auf Links der Kinder und Nachfahren anwenden (vorhandene Texte bleiben erhalten).",
        )
      : t(
        "Aplicar este estilo a los nexos de los hijos y descendencia (no cambia los textos).",
        "Apply this style to links of children and descendants (texts stay unchanged).",
        "Aplicar este estilo aos nexos dos filhos e descendentes (não altera os textos).",
        "Appliquer ce style aux liens des enfants et descendants (les textes restent inchangés).",
        "Diesen Stil auf Links der Kinder und Nachfahren anwenden (Texte bleiben unverändert).",
      );

  const barCenter = clampNum(left, LQB_EDGE + barW / 2, stageW - LQB_EDGE - barW / 2);
  const arrowShift = clampNum(left - barCenter, -(barW / 2 - 18), barW / 2 - 18);
  const rootStyle = {
    left: Math.round(barCenter * 10) / 10,
    top: Math.round((placement === "top" ? top - LQB_GAP : top + LQB_GAP) * 10) / 10,
    transform: placement === "top" ? "translate(-50%, -100%)" : "translate(-50%, 0)",
    "--lqb-arrow-x": `${Math.round(arrowShift * 10) / 10}px`,
  } as CSSProperties;

  const defaultSide: "above" | "below" = placement === "top" ? "above" : "below";
  const popSide = popLayout?.side ?? defaultSide;
  const popStyle: CSSProperties = {
    left: `calc(50% + ${popLayout?.shift ?? 0}px)`,
    maxWidth: Math.max(120, Math.floor(stageW - 16)),
    maxHeight: popLayout?.maxH != null ? `${popLayout.maxH}px` : undefined,
    visibility: popLayout ? undefined : "hidden",
  };

  const onLabel = (): void => {
    closePop();
    activate();
    onEditLabel?.();
  };
  const onAutoPos = (): void => {
    closePop();
    if (!hasManual) return;
    activate();
    setNodeLinkTextT(node.id, null);
  };
  const pickStyle = (id: EnramadaLinkTextArt): void => {
    closePop();
    activate();
    setNodeLinkTextArt(node.id, id === "none" ? null : id);
  };
  const pickGraphic = (presetId: TextArtPresetId): void => {
    closePop();
    activate();
    const g = linkTextGraphicFromPreset(
      presetId,
      cleanEnramadaLinkText(node.linkText) ?? t("Texto", "Text", "Texto", "Texte", "Text"),
      lang,
    );
    if (!g) return;
    setNodeLinkTextGraphic(node.id, g);
    if (!hasText) onEditLabel?.();
  };
  const pickLayout = (mode: EnramadaLinkTextLayout): void => {
    if (mode === layout) return;
    activate();
    setNodeLinkTextLayout(node.id, mode);
  };
  const onCascade = (): void => {
    closePop();
    if (!hasChildren) return;
    activate();
    if (graphic) {
      setLinkTextGraphicCascade(node.id, graphic, layout);
    } else {
      setLinkTextArtCascade(node.id, node.linkTextArt ?? null);
    }
  };
  const pickLink = (lk: EnramadaLink): void => {
    closePop();
    if (lk === currentLink) return;
    activate();
    editNode(node.id, { link: lk });
  };
  const onMore = (e: ReactMouseEvent<HTMLButtonElement>): void => {
    const r = e.currentTarget.getBoundingClientRect();
    const vw = typeof window !== "undefined" ? window.innerWidth : 1280;
    const vh = typeof window !== "undefined" ? window.innerHeight : 800;
    const x = clampNum(r.left, 8, vw - 240);
    const y = clampNum(r.bottom + 6, 8, vh - 420);
    closePop();
    activate();
    useApp.getState().openContextMenu(Math.round(x), Math.round(y), node.id);
  };

  return (
    <div
      ref={rootRef}
      className={`link-quickbar${pop ? " has-pop" : ""}`}
      data-testid="link-quickbar"
      data-node-id={node.id}
      data-placement={placement}
      data-pop={pop ?? undefined}
      data-manual-pos={hasManual ? "1" : "0"}
      data-style={art}
      data-layout={layout}
      data-graphic={graphic?.presetId}
      role="toolbar"
      aria-label={t("Acciones rápidas del rótulo del nexo", "Link label quick actions", "Ações rápidas do rótulo do nexo", "Actions rapides de l'étiquette du lien", "Schnellaktionen der Link-Beschriftung")}
      aria-orientation="horizontal"
      style={rootStyle}
      onPointerDown={stopEvt}
      onPointerMove={stopEvt}
      onPointerUp={stopEvt}
      onPointerCancel={stopEvt}
      onMouseDown={stopEvt}
      onClick={stopEvt}
      onDoubleClick={stopEvt}
      onContextMenu={stopEvt}
      onWheelCapture={stopEvt}
      onKeyDown={(e: ReactKeyboardEvent<HTMLDivElement>) => {
        if (e.key === "Escape" && !pop && onClose) {
          e.preventDefault();
          e.stopPropagation();
          onClose();
        }
      }}
    >
      <button
        type="button"
        className={`link-quickbar-btn link-quickbar-btn-txt${hasText || graphic ? " is-on" : ""}`}
        data-testid="link-quick-label"
        title={labelTitle}
        aria-label={labelTitle}
        onClick={onLabel}
      >
        <Icon name="pencil" size={15} />
        <span className="link-quickbar-btn-lbl">{t("Texto", "Text", "Texto", "Texte", "Text")}</span>
      </button>
      <button
        type="button"
        className={`link-quickbar-btn link-quickbar-btn-txt${pop === "style" ? " is-open" : ""}${art !== "none" || graphic ? " is-on" : ""}`}
        data-testid="link-quick-style"
        data-style={art}
        title={styleTitle}
        aria-label={styleTitle}
        aria-haspopup="menu"
        aria-expanded={pop === "style"}
        onClick={() => togglePop("style")}
      >
        <Icon name="palette" size={15} />
        <span className="link-quickbar-btn-lbl">TextArt</span>
      </button>
      <LayoutSeg
        value={layout}
        onPick={pickLayout}
        curveTestId="link-quick-layout-curve"
        plateTestId="link-quick-layout-plate"
        label={t("Adaptación del texto al nexo", "Text fit on link", "Adaptação do texto ao nexo", "Adaptation du texte au lien", "Textanpassung am Link")}
        curveLabel={t("Curva", "Curve", "Curva", "Courbe", "Kurve")}
        plateLabel={t("Placa", "Plate", "Placa", "Plaque", "Plakette")}
      />
      <LinkTextSizeControl
        testIdPrefix="link-quick-size"
        compact
        lang={lang}
        value={cleanEnramadaLinkTextSize(node.linkTextSize)}
        autoPx={graphic ? ENRAMADA_LINK_TEXT_SIZE_DEFAULT : linkTextStyleMetrics(resolved).fontSize}
        onChange={(s) => {
          activate();
          setNodeLinkTextSize(node.id, s);
        }}
      />
      <button
        type="button"
        className={`link-quickbar-btn${pop === "kind" ? " is-open" : ""}`}
        data-testid="link-quick-kind"
        title={kindTitle}
        aria-label={kindTitle}
        aria-haspopup="menu"
        aria-expanded={pop === "kind"}
        onClick={() => togglePop("kind")}
      >
        <Icon name="link" size={17} />
      </button>
      <button
        type="button"
        className={`link-quickbar-btn${!hasManual ? " is-on" : ""}`}
        data-testid="link-quick-auto-pos"
        data-manual={hasManual ? "1" : "0"}
        title={autoPosTitle}
        aria-label={autoPosTitle}
        aria-pressed={!hasManual}
        onClick={onAutoPos}
      >
        <Icon name="target" size={17} />
        {hasManual ? <span className="link-quickbar-dot" aria-hidden="true" /> : null}
      </button>
      <span className="link-quickbar-sep" aria-hidden="true" />
      <button
        type="button"
        className="link-quickbar-btn link-quickbar-more"
        data-testid="link-quick-more"
        title={t("Abrir ficha del nodo", "Open item settings", "Abrir ficha do nó", "Ouvrir la fiche du nœud", "Knoten-Fiche öffnen")}
        aria-label={t("Abrir ficha del nodo", "Open item settings", "Abrir ficha do nó", "Ouvrir la fiche du nœud", "Knoten-Fiche öffnen")}
        aria-haspopup="menu"
        onClick={onMore}
      >
        <span className="link-quickbar-ellipsis" aria-hidden="true">
          ⋯
        </span>
      </button>
      <span className="link-quickbar-arrow" aria-hidden="true" />
      {pop === "style" ? (
        <div
          ref={popRef}
          key="style"
          className="link-quickbar-pop link-quickbar-pop-style"
          data-testid="link-quick-style-pop"
          data-side={popSide}
          data-lqb-pop-open="1"
          role="dialog"
          aria-label={t("Estilo del rótulo del nexo", "Link label style", "Estilo do rótulo do nexo", "Style de l'étiquette du lien", "Link-Beschriftungsstil")}
          style={popStyle}
        >
          <GraphicPresetGrid
            graphic={graphic}
            lang={lang}
            testIdPrefix="link-quick-graphic-option"
            label={t("TextArt gráfico", "Graphic TextArt", "TextArt gráfico", "TextArt graphique", "Grafik-TextArt")}
            onPick={pickGraphic}
          />
          <div className="lqg-group" role="group" aria-label={t("Acabado", "Finish", "Acabamento", "Finition", "Oberfläche")}>
            <div className="link-quickbar-group-title">{t("Acabado", "Finish", "Acabamento", "Finition", "Oberfläche")}</div>
            <LinkTextStyleGallery
              art={graphic ? ("" as EnramadaLinkTextArt) : art}
              resolved={resolved}
              theme={theme}
              link={currentLink}
              lang={lang}
              testIdPrefix="link-quick-style-option"
              optionClass="link-quickbar-art-opt"
              columns={4}
              onPick={pickStyle}
            />
          </div>
          {art === "auto" && !graphic ? (
            <p className="link-quickbar-hint" data-testid="link-quick-style-resolved">
              {cxFmt(lang, "Auto: {v0} — lo decide el tema y la familia del nexo.", "Auto: {v0} — decided by the theme and link family.", { v0: resolvedLabel }, "Auto: {v0} — decidido pelo tema e pela família do nexo.", "Auto : {v0} — décidé par le thème et la famille du lien.", "Auto: {v0} — bestimmt durch Design und Link-Familie.")}
            </p>
          ) : null}
          <button
            type="button"
            className="link-quickbar-cascade"
            data-testid="link-quick-style-cascade"
            disabled={!hasChildren}
            title={cascadeTitle}
            onClick={onCascade}
          >
            <Icon name="sparkles" size={14} />
            <span>{t("Aplicar estilo a la rama", "Apply style to branch", "Aplicar estilo ao ramo", "Appliquer le style à la branche", "Stil auf den Zweig anwenden")}</span>
          </button>
          <button
            type="button"
            className="link-quickbar-cascade"
            data-testid="link-quick-size-cascade"
            disabled={!hasChildren}
            title={hasChildren ? LSize.cascadeTitle : LSize.cascadeLeafTitle}
            onClick={() => {
              if (!hasChildren) return;
              activate();
              setLinkTextSizeCascade(node.id, node.linkTextSize ?? null);
            }}
          >
            <Icon name="sparkles" size={14} />
            <span>{LSize.cascade} · {LSize.groupLabel}</span>
          </button>
        </div>
      ) : null}
      {pop === "kind" ? (
        <div
          ref={popRef}
          key="kind"
          className="link-quickbar-pop link-quickbar-pop-kind"
          data-testid="link-quick-kind-pop"
          data-side={popSide}
          data-lqb-pop-open="1"
          role="menu"
          aria-label={t("Tipo de nexo", "Link type", "Tipo de nexo", "Type de lien", "Link-Typ")}
          style={popStyle}
        >
          <div className="link-quickbar-pop-title" aria-hidden="true">
            {t("Tipo de nexo", "Link type", "Tipo de nexo", "Type de lien", "Link-Typ")}
          </div>
          <div className="link-quickbar-kind-grid" role="group" aria-label={t("Tipo de nexo", "Link type", "Tipo de nexo", "Type de lien", "Link-Typ")}>
            {ENRAMADA_LINKS.map((lk) => {
              const on = currentLink === lk;
              const label = linkLabelOf(lk, lang);
              return (
                <button
                  key={lk}
                  type="button"
                  role="menuitemradio"
                  aria-checked={on}
                  className={`link-quickbar-kind-opt${on ? " is-on" : ""}`}
                  data-testid={`link-quick-kind-option-${lk}`}
                  title={label}
                  onClick={() => pickLink(lk)}
                >
                  <FormatGlyph kind="link" value={lk} theme={theme ?? null} width={38} height={22} />
                  <span className="link-quickbar-kind-lbl">{label}</span>
                </button>
              );
            })}
          </div>
        </div>
      ) : null}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Minibarra contextual de la RELACIÓN cruzada seleccionada             */
/* ------------------------------------------------------------------ */

export interface RelationshipQuickBarProps {
  /** Relación seleccionada. */
  rel: EnramadaRelationship;
  /** Centro x de la barra en px locales del escenario. */
  left: number;
  /** Centro y de la barra en px locales del escenario. */
  top: number;
  stageW: number;
  stageH: number;
  theme?: string | null;
  paneIndex?: number;
  hidden?: boolean;
  /** Abre el editor en línea de la etiqueta (lo monta `Stage`). */
  onEditLabel?: () => void;
  onClose?: () => void;
}

/**
 * Minibarra flotante de una relación cruzada: mismo lenguaje visual y mismas
 * piezas que `LinkQuickBar` (Texto con edición en línea, TextArt gráfico del Hub
 * + acabados clásicos, Curva | Placa y posición automática `labelT`), sin
 * duplicar el `rel-bar` (Editar/Eliminar) ni abrir el `RelationshipForm`.
 * Mutaciones vía `updateRelationship` (un changeset por clic = Deshacer real).
 */
export function RelationshipQuickBar({
  rel,
  left,
  top,
  stageW,
  stageH,
  theme,
  paneIndex,
  hidden,
  onEditLabel,
  onClose,
}: RelationshipQuickBarProps): JSX.Element | null {
  const lang = useApp((s) => s.lang);
  const t = (es: string, en: string, pt: string, fr: string, de: string): string =>
    cxT(lang, es, en, pt, fr, de);
  const updateRelationship = useApp((s) => s.updateRelationship);

  const rootRef = useRef<HTMLDivElement>(null);
  const popRef = useRef<HTMLDivElement>(null);
  const [barW, setBarW] = useState(240);
  const [barH, setBarH] = useState(40);
  const [pop, setPop] = useState<"style" | null>(null);
  const [popLayout, setPopLayout] = useState<PopLayout | null>(null);

  const activate = (): void => {
    if (paneIndex == null) return;
    const st = useApp.getState();
    if (st.activePane !== paneIndex) st.focusPane(paneIndex);
  };

  const closePop = (): void => {
    setPop(null);
    setPopLayout(null);
  };

  useLayoutEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    const measure = (): void => {
      const w = el.offsetWidth;
      const h = el.offsetHeight;
      if (w > 0) setBarW((prev) => (Math.abs(prev - w) < 0.5 ? prev : w));
      if (h > 0) setBarH((prev) => (Math.abs(prev - h) < 0.5 ? prev : h));
    };
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const relIdRef = useRef(rel.id);
  useEffect(() => {
    if (relIdRef.current !== rel.id) {
      relIdRef.current = rel.id;
      setPop(null);
      setPopLayout(null);
    }
  }, [rel.id]);

  /* Esc con popover abierto: Stage cede al ver `[data-lqb-pop-open]` y este
   * listener (captura) cierra sólo el popover y devuelve el foco al botón. */
  useEffect(() => {
    if (!pop) return;
    const onDown = (e: PointerEvent): void => {
      const root = rootRef.current;
      if (root && e.target instanceof Node && root.contains(e.target)) return;
      setPop(null);
      setPopLayout(null);
    };
    const onKey = (e: KeyboardEvent): void => {
      if (e.key !== "Escape") return;
      e.preventDefault();
      e.stopPropagation();
      setPop(null);
      setPopLayout(null);
      rootRef.current?.querySelector<HTMLElement>('[data-testid="rel-quick-style"]')?.focus({ preventScroll: true });
    };
    document.addEventListener("pointerdown", onDown, true);
    window.addEventListener("keydown", onKey, true);
    return () => {
      document.removeEventListener("pointerdown", onDown, true);
      window.removeEventListener("keydown", onKey, true);
    };
  }, [pop]);

  useLayoutEffect(() => {
    if (!pop) return;
    const popEl = popRef.current;
    const barEl = rootRef.current;
    if (!popEl || !barEl) return;
    const place = (): void => {
      const bh = barEl.offsetHeight || barH;
      const pw = popEl.offsetWidth || 300;
      const ph = popEl.scrollHeight || popEl.offsetHeight || 200;
      const barTop = top - bh / 2;
      const barBot = top + bh / 2;
      const spaceAbove = Math.max(0, barTop - LQB_POP_GAP - 6);
      const spaceBelow = Math.max(0, stageH - barBot - LQB_POP_GAP - 6);
      const above = spaceAbove >= ph || spaceAbove >= spaceBelow;
      const room = above ? spaceAbove : spaceBelow;
      const maxH = room >= ph ? null : Math.max(88, Math.floor(room));
      const popCenter = clampNum(left, LQB_EDGE + pw / 2, stageW - LQB_EDGE - pw / 2);
      const center = clampNum(left, LQB_EDGE + barW / 2, stageW - LQB_EDGE - barW / 2);
      const shift = Math.round((popCenter - center) * 10) / 10;
      const side: "above" | "below" = above ? "above" : "below";
      setPopLayout((prev) =>
        prev && prev.side === side && Math.abs(prev.shift - shift) < 0.25 && prev.maxH === maxH
          ? prev
          : { side, shift, maxH },
      );
    };
    place();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(place);
    ro.observe(popEl);
    return () => ro.disconnect();
  }, [pop, left, top, barW, barH, stageW, stageH, rel.id, lang]);

  if (hidden) return null;

  const graphic = cleanLinkTextGraphic(rel.linkTextGraphic);
  const art: EnramadaLinkTextArt = rel.textArt ?? "none";
  const layout = resolveEnramadaLinkTextLayout(rel.linkTextLayout, !!graphic);
  const resolved = resolveLinkTextArt(art, theme ?? "neon", null);
  const hasText = !!cleanEnramadaLinkText(rel.label);
  const hasManual = typeof rel.labelT === "number" && Number.isFinite(rel.labelT);

  const labelTitle = hasText
    ? t("Editar etiqueta de la relación", "Edit relationship label", "Editar etiqueta da relação", "Modifier l'étiquette de la relation", "Beziehungsbeschriftung bearbeiten")
    : t("Añadir etiqueta a la relación", "Add relationship label", "Adicionar etiqueta à relação", "Ajouter une étiquette à la relation", "Beschriftung zur Beziehung hinzufügen");
  const styleTitle = t("TextArt de la relación", "Relationship TextArt", "TextArt da relação", "TextArt de la relation", "TextArt der Beziehung");
  const autoPosTitle = hasManual
    ? t("Posición automática (quitar posición manual)", "Automatic position (clear manual position)", "Posição automática (remover posição manual)", "Position automatique (retirer la position manuelle)", "Automatische Position (manuelle Position entfernen)")
    : t("Posición automática", "Automatic position", "Posição automática", "Position automatique", "Automatische Position");

  const barCenterX = clampNum(left, LQB_EDGE + barW / 2, stageW - LQB_EDGE - barW / 2);
  const barCenterY = clampNum(top, LQB_EDGE + barH / 2, stageH - LQB_EDGE - barH / 2);
  const rootStyle: CSSProperties = {
    left: `${Math.round(barCenterX * 10) / 10}px`,
    top: `${Math.round(barCenterY * 10) / 10}px`,
    transform: "translate(-50%, -50%)",
  };
  const popSide: "above" | "below" = popLayout?.side ?? "above";
  const popStyle: CSSProperties = {
    left: `calc(50% + ${popLayout?.shift ?? 0}px)`,
    maxWidth: Math.max(120, Math.floor(stageW - 16)),
    maxHeight: popLayout?.maxH != null ? `${popLayout.maxH}px` : undefined,
    visibility: popLayout ? undefined : "hidden",
  };

  const onLabel = (): void => {
    closePop();
    activate();
    onEditLabel?.();
  };
  const pickGraphic = (presetId: TextArtPresetId): void => {
    closePop();
    activate();
    const g = linkTextGraphicFromPreset(
      presetId,
      cleanEnramadaLinkText(rel.label) ?? t("Relación", "Relation", "Relação", "Relation", "Beziehung"),
      lang,
    );
    if (!g) return;
    updateRelationship(rel.id, { linkTextGraphic: g });
    if (!hasText) onEditLabel?.();
  };
  const pickStyle = (id: EnramadaLinkTextArt): void => {
    closePop();
    activate();
    updateRelationship(rel.id, { textArt: id === "none" ? null : id });
  };
  const pickLayout = (mode: EnramadaLinkTextLayout): void => {
    if (mode === layout) return;
    activate();
    updateRelationship(rel.id, { linkTextLayout: mode });
  };
  const onAutoPos = (): void => {
    closePop();
    if (!hasManual) return;
    activate();
    updateRelationship(rel.id, { labelT: null });
  };

  return (
    <div
      ref={rootRef}
      className={`link-quickbar rel-quickbar${pop ? " has-pop" : ""}`}
      data-testid="rel-quickbar"
      data-rel-id={rel.id}
      data-pop={pop ?? undefined}
      data-manual-pos={hasManual ? "1" : "0"}
      data-style={graphic ? "graphic" : art}
      data-layout={layout}
      data-graphic={graphic?.presetId}
      role="toolbar"
      aria-label={t("Acciones rápidas de la relación", "Relationship quick actions", "Ações rápidas da relação", "Actions rapides de la relation", "Schnellaktionen der Beziehung")}
      aria-orientation="horizontal"
      style={rootStyle}
      onPointerDown={stopEvt}
      onPointerMove={stopEvt}
      onPointerUp={stopEvt}
      onPointerCancel={stopEvt}
      onMouseDown={stopEvt}
      onClick={stopEvt}
      onDoubleClick={stopEvt}
      onContextMenu={stopEvt}
      onWheelCapture={stopEvt}
      onKeyDown={(e: ReactKeyboardEvent<HTMLDivElement>) => {
        if (e.key === "Escape" && !pop && !e.defaultPrevented && onClose) {
          e.preventDefault();
          e.stopPropagation();
          onClose();
        }
      }}
    >
      <button
        type="button"
        className={`link-quickbar-btn link-quickbar-btn-txt${hasText || graphic ? " is-on" : ""}`}
        data-testid="rel-quick-label"
        title={labelTitle}
        aria-label={labelTitle}
        onClick={onLabel}
      >
        <Icon name="pencil" size={15} />
        <span className="link-quickbar-btn-lbl">{t("Texto", "Text", "Texto", "Texte", "Text")}</span>
      </button>
      <button
        type="button"
        className={`link-quickbar-btn link-quickbar-btn-txt${pop === "style" ? " is-open" : ""}${art !== "none" || graphic ? " is-on" : ""}`}
        data-testid="rel-quick-style"
        title={styleTitle}
        aria-label={styleTitle}
        aria-haspopup="menu"
        aria-expanded={pop === "style"}
        onClick={() => {
          if (pop === "style") closePop();
          else {
            setPop("style");
            setPopLayout(null);
          }
        }}
      >
        <Icon name="palette" size={15} />
        <span className="link-quickbar-btn-lbl">TextArt</span>
      </button>
      <LayoutSeg
        value={layout}
        onPick={pickLayout}
        curveTestId="rel-quick-layout-curve"
        plateTestId="rel-quick-layout-plate"
        label={t("Adaptación del texto a la relación", "Text fit on relationship", "Adaptação do texto à relação", "Adaptation du texte à la relation", "Textanpassung an Beziehung")}
        curveLabel={t("Curva", "Curve", "Curva", "Courbe", "Kurve")}
        plateLabel={t("Placa", "Plate", "Placa", "Plaque", "Plakette")}
      />
      <LinkTextSizeControl
        testIdPrefix="rel-quick-size"
        forRelationship
        compact
        lang={lang}
        value={cleanEnramadaLinkTextSize(rel.linkTextSize)}
        autoPx={graphic ? ENRAMADA_LINK_TEXT_SIZE_DEFAULT : linkTextStyleMetrics(resolved).fontSize}
        onChange={(s) => {
          activate();
          updateRelationship(rel.id, { linkTextSize: s }, "linkTextSize");
        }}
      />
      <button
        type="button"
        className={`link-quickbar-btn${!hasManual ? " is-on" : ""}`}
        data-testid="rel-quick-auto-pos"
        data-manual={hasManual ? "1" : "0"}
        title={autoPosTitle}
        aria-label={autoPosTitle}
        aria-pressed={!hasManual}
        onClick={onAutoPos}
      >
        <Icon name="target" size={15} />
        {hasManual ? <span className="link-quickbar-dot" aria-hidden="true" /> : null}
      </button>
      {pop === "style" ? (
        <div
          ref={popRef}
          key="style"
          className="link-quickbar-pop link-quickbar-pop-style"
          data-testid="rel-quick-style-pop"
          data-side={popSide}
          data-lqb-pop-open="1"
          role="dialog"
          aria-label={styleTitle}
          style={popStyle}
        >
          <GraphicPresetGrid
            graphic={graphic}
            lang={lang}
            testIdPrefix="rel-quick-graphic-option"
            label={t("TextArt gráfico", "Graphic TextArt", "TextArt gráfico", "TextArt graphique", "Grafik-TextArt")}
            onPick={pickGraphic}
          />
          <div className="lqg-group" role="group" aria-label={t("Acabado", "Finish", "Acabamento", "Finition", "Oberfläche")}>
            <div className="link-quickbar-group-title">{t("Acabado", "Finish", "Acabamento", "Finition", "Oberfläche")}</div>
            <LinkTextStyleGallery
              art={graphic ? ("" as EnramadaLinkTextArt) : art}
              resolved={resolved}
              theme={theme}
              link={null}
              lang={lang}
              testIdPrefix="rel-quick-style-option"
              optionClass="link-quickbar-art-opt"
              columns={4}
              onPick={pickStyle}
            />
          </div>
        </div>
      ) : null}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Editor en línea del rótulo (sobre el lienzo, junto al nexo)         */
/* ------------------------------------------------------------------ */

export interface LinkLabelEditorProps {
  /** Nodo hijo dueño de la arista cuyo rótulo se edita (o id de relación si `relId`). */
  nodeId: string;
  /** Si se edita una relación cruzada, su id (escribe `label` vía `updateRelationship`). */
  relId?: string;
  /** Texto actual del rótulo ("" si aún no tiene). */
  initial: string;
  /** Centro (x) del ancla (rótulo/arista) en px locales del escenario. */
  left: number;
  /** Y del ancla en px locales del escenario. */
  top: number;
  /** Lado preferente del campo respecto al ancla. */
  placement: LinkQuickPlacement;
  stageW: number;
  stageH: number;
  lang: Lang;
  /** Se llama al confirmar (Enter/blur/✓), cancelar (Esc) o cerrar. */
  onDone: () => void;
}

const EDIT_EDGE = 8;
const EDIT_GAP = 10;
const EDIT_H = 38;

/**
 * Campo de edición EN LÍNEA del rótulo del nexo: aparece sobre el lienzo junto
 * al rótulo/arista con el texto actual; Enter confirma, Esc cancela, vacío
 * confirma borrando (`null`), blur/✓ confirman; máx. 60, una línea,
 * `cleanEnramadaLinkText`; no mueve la cámara ni abre Ficha/diálogos.
 */
export function LinkLabelEditor({
  nodeId,
  relId,
  initial,
  left,
  top,
  placement,
  stageW,
  stageH,
  lang,
  onDone,
}: LinkLabelEditorProps): JSX.Element {
  const t = (es: string, en: string, pt: string, fr: string, de: string): string =>
    cxT(lang, es, en, pt, fr, de);
  const [draft, setDraft] = useState(initial);
  const draftRef = useRef(initial);
  const doneRef = useRef(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [fieldW, setFieldW] = useState(260);

  const finish = (commit: boolean): void => {
    if (doneRef.current) return;
    doneRef.current = true;
    if (commit) {
      const clean = cleanEnramadaLinkText(draftRef.current) ?? "";
      const prev = cleanEnramadaLinkText(initial) ?? "";
      if (clean !== prev) {
        if (relId) {
          useApp.getState().updateRelationship(relId, { label: clean || null });
        } else {
          useApp.getState().setNodeLinkText(nodeId, clean || null);
        }
      }
    }
    onDone();
  };
  const finishRef = useRef(finish);
  finishRef.current = finish;

  /* Clic fuera del campo: confirma (el clic sigue su curso normal en Stage). */
  useEffect(() => {
    const onDown = (e: PointerEvent): void => {
      const wrap = wrapRef.current;
      if (wrap && e.target instanceof Node && wrap.contains(e.target)) return;
      finishRef.current(true);
    };
    document.addEventListener("pointerdown", onDown, true);
    return () => document.removeEventListener("pointerdown", onDown, true);
  }, []);

  /* Enter confirma / Esc cancela en captura (frena a App: no deselecciona ni
   * dispara atajos mientras se edita). El resto de teclas no salen del campo. */
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();
        finishRef.current(false);
      } else if (e.key === "Enter") {
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();
        finishRef.current(true);
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, []);

  /* Foco + selección al abrir (sin mover la cámara ni hacer scroll de página). */
  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    try {
      el.focus({ preventScroll: true });
      el.select();
    } catch {
      /* sin foco disponible */
    }
  }, []);

  useLayoutEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const measure = (): void => {
      const w = el.offsetWidth;
      if (w > 0) setFieldW((prev) => (Math.abs(prev - w) < 0.5 ? prev : w));
    };
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const center = clampNum(left, EDIT_EDGE + fieldW / 2, stageW - EDIT_EDGE - fieldW / 2);
  const fitsAbove = top - EDIT_GAP - EDIT_H >= EDIT_EDGE + 2;
  const fitsBelow = top + EDIT_GAP + EDIT_H <= stageH - EDIT_EDGE - 2;
  const above = placement === "top" ? fitsAbove || !fitsBelow : !fitsBelow && fitsAbove;
  const rawY = above ? top - EDIT_GAP : top + EDIT_GAP;
  const y = above
    ? clampNum(rawY, EDIT_EDGE + EDIT_H, stageH - EDIT_EDGE)
    : clampNum(rawY, EDIT_EDGE, Math.max(EDIT_EDGE, stageH - EDIT_EDGE - EDIT_H));
  const wrapStyle: CSSProperties = {
    left: `${Math.round(center * 10) / 10}px`,
    top: `${Math.round(y * 10) / 10}px`,
    maxWidth: `${Math.max(160, Math.floor(stageW - EDIT_EDGE * 2))}px`,
    transform: above ? "translate(-50%, -100%)" : "translate(-50%, 0)",
  };

  return (
    <div
      ref={wrapRef}
      className="link-quick-edit"
      data-testid="link-quick-edit"
      data-placement={above ? "top" : "bottom"}
      style={wrapStyle}
      onPointerDown={stopEvt}
      onPointerMove={stopEvt}
      onPointerUp={stopEvt}
      onPointerCancel={stopEvt}
      onMouseDown={stopEvt}
      onClick={stopEvt}
      onDoubleClick={stopEvt}
      onContextMenu={stopEvt}
      onWheelCapture={stopEvt}
    >
      <span className="link-quick-edit-ico" aria-hidden="true">
        <Icon name="tag" size={15} />
      </span>
      <input
        ref={inputRef}
        type="text"
        className="link-quick-edit-input"
        data-testid="link-quick-edit-input"
        maxLength={ENRAMADA_MAX_LINK_TEXT}
        value={draft}
        placeholder={t("Etiqueta del nexo (vacío = quitar)", "Link label (empty = remove)", "Etiqueta do nexo (vazio = remover)", "Étiquette du lien (vide = supprimer)", "Link-Beschriftung (leer = entfernen)")}
        aria-label={t("Etiqueta del nexo", "Link label", "Etiqueta do nexo", "Étiquette du lien", "Link-Beschriftung")}
        autoComplete="off"
        spellCheck={false}
        onChange={(e) => {
          draftRef.current = e.target.value;
          setDraft(e.target.value);
        }}
        onBlur={() => finishRef.current(true)}
        onKeyDown={(e) => {
          /* Respaldo si el evento no pasó por la captura (p. ej. teclado virtual). */
          if (e.key === "Enter") {
            e.preventDefault();
            e.stopPropagation();
            finishRef.current(true);
          } else if (e.key === "Escape") {
            e.preventDefault();
            e.stopPropagation();
            finishRef.current(false);
          } else {
            e.stopPropagation();
          }
        }}
      />
      <span className="link-quick-edit-hint" aria-hidden="true">
        {t("Enter · Esc", "Enter · Esc", "Enter · Esc", "Entrée · Échap", "Enter · Esc")}
      </span>
      <button
        type="button"
        className="link-quick-edit-ok"
        data-testid="link-quick-edit-ok"
        title={t("Confirmar (Enter)", "Confirm (Enter)", "Confirmar (Enter)", "Confirmer (Entrée)", "Bestätigen (Enter)")}
        aria-label={t("Confirmar etiqueta", "Confirm label", "Confirmar etiqueta", "Confirmer l'étiquette", "Beschriftung bestätigen")}
        onMouseDown={(e) => e.preventDefault()}
        onClick={(e) => {
          stopEvt(e);
          finishRef.current(true);
        }}
      >
        <Icon name="check" size={15} />
      </button>
    </div>
  );
}
