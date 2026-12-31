import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent as ReactKeyboardEvent, type MouseEvent as ReactMouseEvent } from "react";import { ENRAMADA_LINKS, ENRAMADA_LINK_LABELS, ENRAMADA_NODE_COLORS, docToMap, nodeById, type EnramadaLink, type EnramadaNode, type EnramadaNodeStyle } from "../../core/model";import { effectiveNodeColor, isBranchColorCascade } from "../../core/branchColor";
import type { Lang } from "../../strings";import { activeTabOf, useApp, useStrings } from "../store";import { FormatGlyph } from "./FormatPreview";import { Icon } from "./Icon";import { effectLabelOf } from "./EffectBlock";import { type Lang5, cxT } from "../../i18n/cx";import { cxFlat, cxFmt , cxFlatOpt} from "../i18nText";

export type NodeQuickPlacement = "top" | "bottom";

export interface NodeQuickBarProps {
  node: EnramadaNode;
  isRoot: boolean;
  /** Centro horizontal (x) de la caja del nodo en px locales del escenario. */
  left: number;
  /** Anclaje vertical de la caja del nodo: borde superior (`top`) o inferior (`bottom`). */
  top: number;
  placement: NodeQuickPlacement;
  /** Medidas del escenario (px locales) para clampear píldora y popovers. */
  stageW: number;
  stageH: number;
  /** Tema del mapa para las muestras dibujadas (estilo/nexo). */
  theme?: string | null;
  /** Nexo efectivo del nodo (heredado del padre); `null`/ausente en la raíz. */
  currentLink?: EnramadaLink | null;
  /** Panel de la vista dividida al que pertenece el escenario (enfoca antes de mutar). */
  paneIndex?: number;
  /** Pestaña del escenario (para navegar sus ítems aunque no esté activa). */
  tabId?: string | null;
  /** Nº de ítems navegables en orden de lectura (≤1 deshabilita ◀/▶). */
  itemCount?: number;
  hidden?: boolean;
  onClose?: () => void;
}

type PopKind = "link" | "color";

interface PopLayout {
  side: "above" | "below";
  /** Desplazamiento horizontal del popover respecto al centro de la píldora (px). */
  shift: number;
  /** Alto máximo si el lado elegido no alcanza (scroll interno); `null` = libre. */
  maxH: number | null;
}

/** Separación píldora ↔ caja del nodo (px). */
const NQB_GAP = 10;
/** Margen mínimo a los bordes del escenario (px). */
const NQB_EDGE = 8;
/** Separación popover ↔ píldora (px). */
const NQB_POP_GAP = 9;
/** Alto aproximado de la píldora (sólo como respaldo si aún no se ha medido). */
const NQB_BAR_H = 42;

/** Nombres visibles de los estilos de nodo (mismos que la Ficha, bilingües). */
const STYLE_NAMES: Record<EnramadaNodeStyle, Record<Lang5, string>> = {
  pod: { es: "Pod", en: "Pod", pt: "Pod", fr: "Pod", de: "Pod" },
  card: { es: "Tarjeta", en: "Card", pt: "Cartão", fr: "Carte", de: "Karte" },
  glass: { es: "Cristal", en: "Glass", pt: "Vidro", fr: "Verre", de: "Glas" },
  capsule: { es: "Cápsula", en: "Capsule", pt: "Cápsula", fr: "Capsule", de: "Kapsel" },
  bubble: { es: "Burbuja", en: "Bubble", pt: "Bolha", fr: "Bulle", de: "Blase" },
  medal: { es: "Medallón", en: "Medallion", pt: "Medalhão", fr: "Médaillon", de: "Medaille" },
  disco: { es: "Disco de luz", en: "Light disc", pt: "Disco de luz", fr: "Disque lumineux", de: "Lichtscheibe" },
};

const LINK_LABEL_FR: Record<EnramadaLink, string> = {
  trunk: "Tronc",
  cable: "Câble",
  energy: "Énergie",
  vine: "Liane",
  ribbon: "Ruban",
  chain: "Chaîne",
  bolt: "Éclair",
  tentacle: "Tentacule",
  coral: "Corail",
  nerve: "Nerf",
  spine: "Colonne",
  bark: "Forêt",
  liana: "Liane",
  neon: "Lumière vive",
  crystal: "Cristal",
  articulado: "Articulé",
  estela: "Traînée de lumière",
  snake: "Serpent",
  transformer: "Transformateur",
  pellets: "Voie Pac-Man",
};

const LINK_LABEL_DE: Record<EnramadaLink, string> = {
  trunk: "Stamm",
  cable: "Kabel",
  energy: "Energie",
  vine: "Ranke",
  ribbon: "Band",
  chain: "Kette",
  bolt: "Blitz",
  tentacle: "Tentakel",
  coral: "Koralle",
  nerve: "Nerv",
  spine: "Wirbelsäule",
  bark: "Wald",
  liana: "Liane",
  neon: "Lebendiges Licht",
  crystal: "Kristall",
  articulado: "Gelenkig",
  estela: "Lichtspur",
  snake: "Schlange",
  transformer: "Transformator",
  pellets: "Pac-Man-Spur",
};

export function linkLabelOf(lk: EnramadaLink, lang: Lang): string { return cxT(lang, pickLabel(ENRAMADA_LINK_LABELS[lk], lang), pickLabel(ENRAMADA_LINK_LABELS[lk], lang), pickLabel(ENRAMADA_LINK_LABELS[lk], lang), LINK_LABEL_FR[lk], LINK_LABEL_DE[lk]); }

/** Etiqueta de un mapa bilingüe del núcleo; usa pt si existe y si no cae a en. */
function pickLabel(map: { es: string; en: string }, lang: Lang): string {
  return cxFlatOpt(map, lang) ?? map.en;
}

function clampNum(v: number, lo: number, hi: number): number {
  return Math.min(Math.max(lo, v), Math.max(lo, hi));
}

/** Corta la propagación de un evento sintético (el lienzo no debe pan/arrastrar). */
function stopEvt(e: { stopPropagation: () => void }): void {
  e.stopPropagation();
}

export function NodeQuickBar({
  node,
  isRoot,
  left,
  top,
  placement,
  stageW,
  stageH,
  theme,
  currentLink,
  paneIndex,
  tabId,
  itemCount,
  hidden,
  onClose,
}: NodeQuickBarProps): JSX.Element | null {
  const lang = useApp((s) => s.lang);
  const S = useStrings();
  const t = (es: string, en: string, pt: string, fr: string, de: string): string =>
    cxT(lang, es, en, pt, fr, de);
  const addChild = useApp((s) => s.addChild);
  const editNode = useApp((s) => s.editNode);
  const setNodeColor = useApp((s) => s.setNodeColor);
  const setNodeColorTheme = useApp((s) => s.setNodeColorTheme);
  const setNodeColorInherit = useApp((s) => s.setNodeColorInherit);
  const setNodeTask = useApp((s) => s.setNodeTask);
  const deleteNode = useApp((s) => s.deleteNode);
  const startRelating = useApp((s) => s.startRelating);
  /* Color por rama en cascada: el doc de la pestaña de este escenario (o la activa). */
  const doc = useApp((s) => {
    const own = tabId ? s.tabs.find((x) => x.id === tabId) : undefined;
    return (own ?? activeTabOf(s)).doc;
  });
  const map = useMemo(() => docToMap(doc), [doc]);
  const colorCascadeOn = isBranchColorCascade(map);
  const effColor = effectiveNodeColor(map, node.id);
  const inheritedTitle =
    effColor.source === "inherited" && effColor.fromId
      ? (nodeById(map, effColor.fromId)?.title ?? "").trim()
      : "";
  const themeOptOutOn = !node.color && node.colorOptOut === true;

  const rootRef = useRef<HTMLDivElement>(null);
  const popRef = useRef<HTMLDivElement>(null);
  const [barW, setBarW] = useState(300);
  const [pop, setPop] = useState<PopKind | null>(null);
  const [popLayout, setPopLayout] = useState<PopLayout | null>(null);

  /** Enfoca el panel de este escenario antes de mutar (vista dividida). */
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

  /* La píldora cambia de ancho con el idioma/estilos: se mide para clampear. */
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

  /* Al cambiar de nodo seleccionado se descarta el popover abierto (sólo popover). */
  const nodeIdRef = useRef(node.id);
  useEffect(() => {
    if (nodeIdRef.current !== node.id) {
      nodeIdRef.current = node.id;
      setPop(null);
      setPopLayout(null);
    }
  }, [node.id]);

  /* Popover: clic fuera lo cierra (sólo el popover, no la píldora); Esc también. */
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
      const btn = rootRef.current?.querySelector<HTMLElement>(`[data-testid="node-quick-${kind}"]`);
      btn?.focus({ preventScroll: true });
    };
    document.addEventListener("pointerdown", onDown, true);
    window.addEventListener("keydown", onKey, true);
    return () => {
      document.removeEventListener("pointerdown", onDown, true);
      window.removeEventListener("keydown", onKey, true);
    };
  }, [pop]);

  /* Colocación del popover: lado preferente lejos del nodo, volteo si no cabe,
   * tope de alto con scroll y clamp horizontal a los márgenes del escenario. */
  useLayoutEffect(() => {
    if (!pop) return;
    const popEl = popRef.current;
    const barEl = rootRef.current;
    if (!popEl || !barEl) return;
    const place = (): void => {
      const bh = barEl.offsetHeight || NQB_BAR_H;
      const bw = barEl.offsetWidth || barW;
      const pw = popEl.offsetWidth || 220;
      const ph = popEl.scrollHeight || popEl.offsetHeight || 140;
      const barTop = placement === "top" ? top - NQB_GAP - bh : top + NQB_GAP;
      const barBot = barTop + bh;
      const spaceAbove = Math.max(0, barTop - NQB_POP_GAP - 6);
      const spaceBelow = Math.max(0, stageH - barBot - NQB_POP_GAP - 6);
      let above: boolean;
      if (placement === "top") above = spaceAbove >= ph || spaceAbove >= spaceBelow;
      else above = !(spaceBelow >= ph || spaceBelow >= spaceAbove);
      const room = above ? spaceAbove : spaceBelow;
      const maxH = room >= ph ? null : Math.max(88, Math.floor(room));
      const center = clampNum(left, NQB_EDGE + bw / 2, stageW - NQB_EDGE - bw / 2);
      const popCenter = clampNum(center, NQB_EDGE + pw / 2, stageW - NQB_EDGE - pw / 2);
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

  const styleCopy = STYLE_NAMES[node.style] ?? STYLE_NAMES.pod;
  const nextStyle: EnramadaNodeStyle = node.style === "pod" ? "card" : "pod";
  const nextStyleCopy = STYLE_NAMES[nextStyle];
  const styleTitle = `${t("Estilo", "Style", "Estilo", "Style", "Stil")}: ${cxFlat(styleCopy, lang)} → ${cxFlat(nextStyleCopy, lang)}`;
  const hasTask = !!node.task;
  const effectiveLink: EnramadaLink = currentLink ?? (isRoot ? "trunk" : (node.link ?? "trunk"));
  const effectTitle = node.effect
    ? `${t("Efecto", "Effect", "Efeito", "Effet", "Effekt")}: ${effectLabelOf(node.effect, lang)}`
    : t("Efecto de revelado", "Reveal effect", "Efeito de revelação", "Effet de révélation", "Aufdeckungseffekt");
  const linkTitle = isRoot
    ? t("Nexo: la raíz no tiene nexo", "Link: the root has no link", "Nexo: a raiz não tem nexo", "Lien : la racine n'a pas de lien", "Link: Die Wurzel hat keinen Link")
    : `${t("Nexo", "Link", "Nexo", "Lien", "Link")}: ${linkLabelOf(effectiveLink, lang)}`;
  const taskTitle = hasTask
    ? t("Editar tarea", "Edit task", "Editar tarefa", "Modifier la tâche", "Aufgabe bearbeiten")
    : t("Añadir tarea", "Add task", "Adicionar tarefa", "Ajouter une tâche", "Aufgabe hinzufügen");
  const moreTitle = t("Más acciones", "More actions", "Mais ações", "Plus d'actions", "Weitere Aktionen");
  const prevTitle = t("Ítem anterior (Alt+Shift+←)", "Previous item (Alt+Shift+←)", "Item anterior (Alt+Shift+←)", "Élément précédent (Alt+Shift+←)", "Vorheriges Element (Alt+Shift+←)");
  const nextTitle = t("Ítem siguiente (Alt+Shift+→)", "Next item (Alt+Shift+→)", "Próximo item (Alt+Shift+→)", "Élément suivant (Alt+Shift+→)", "Nächstes Element (Alt+Shift+→)");
  /* Con un solo ítem navegable no hay destino: botones deshabilitados (no-op claro). */
  const navDisabled = typeof itemCount === "number" && itemCount <= 1;

  /* Ancla: centro horizontal clampeado a 8 px; flecha apuntando al nodo. */
  const barCenter = clampNum(left, NQB_EDGE + barW / 2, stageW - NQB_EDGE - barW / 2);
  const arrowShift = clampNum(left - barCenter, -(barW / 2 - 18), barW / 2 - 18);
  const rootStyle = {
    left: Math.round(barCenter * 10) / 10,
    top: Math.round((placement === "top" ? top - NQB_GAP : top + NQB_GAP) * 10) / 10,
    transform: placement === "top" ? "translate(-50%, -100%)" : "translate(-50%, 0)",
    "--nqb-arrow-x": `${Math.round(arrowShift * 10) / 10}px`,
  } as CSSProperties;

  const defaultSide: "above" | "below" = placement === "top" ? "above" : "below";
  const popSide = popLayout?.side ?? defaultSide;
  const popStyle: CSSProperties = {
    left: `calc(50% + ${popLayout?.shift ?? 0}px)`,
    maxWidth: Math.max(120, Math.floor(stageW - 16)),
    maxHeight: popLayout?.maxH != null ? `${popLayout.maxH}px` : undefined,
    visibility: popLayout ? undefined : "hidden",
  };

  const onEdit = (): void => {
    closePop();
    activate();
    window.dispatchEvent(new CustomEvent("enr-node-settings", { detail: { nodeId: node.id } }));
  };
  /** Salta al ítem anterior/siguiente en orden de lectura (cierra popover, enfoca panel). */
  const onNav = (action: "prev" | "next"): void => {
    closePop();
    activate();
    useApp.getState().navigateItem(action, tabId ? { tabId } : undefined);
  };
  const onAddChild = (): void => {
    closePop();
    activate();
    addChild(node.id);
  };
  const onToggleStyle = (): void => {
    closePop();
    activate();
    editNode(node.id, { style: nextStyle });
  };
  const onEffect = (): void => {
    closePop();
    activate();
    window.dispatchEvent(new CustomEvent("enr-effect-gallery", { detail: { nodeId: node.id } }));
  };
  const onTask = (): void => {
    closePop();
    activate();
    if (hasTask) {
      /* Mismo evento que «Editar tarea…» del menú contextual: Stage abre su popover inline. */
      window.dispatchEvent(new CustomEvent("enr-task-edit", { detail: { nodeId: node.id } }));
      return;
    }
    /* Mismo alta que la Ficha: tarea pendiente al 0 %, prioridad media, sin responsable. */
    setNodeTask(node.id, { status: "todo", progress: 0, priority: "medium", owner: "" });
  };
  /** «Relacionar»: entra en modo relacionar desde este nodo (también la raíz);
   *  Stage dibuja la línea fantasma y el clic en otro ítem abre el mini-form. */
  const onRelate = (): void => {
    closePop();
    activate();
    startRelating(node.id);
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
  const pickLink = (lk: EnramadaLink): void => {
    closePop();
    if (lk === effectiveLink) return;
    activate();
    editNode(node.id, { link: lk });
  };
  const pickColor = (color: string | null): void => {
    closePop();
    activate();
    setNodeColor(node.id, color);
  };
  const pickColorTheme = (): void => {
    closePop();
    activate();
    setNodeColorTheme(node.id);
  };
  const pickColorInherit = (): void => {
    closePop();
    activate();
    setNodeColorInherit(node.id);
  };

  return (
    <div
      ref={rootRef}
      className={`node-quickbar${pop ? " has-pop" : ""}`}
      data-testid="node-quickbar"
      data-node-id={node.id}
      data-placement={placement}
      data-pop={pop ?? undefined}
      role="toolbar"
      aria-label={t("Acciones rápidas del nodo", "Node quick actions", "Ações rápidas do nó", "Actions rapides du nœud", "Schnellaktionen des Knotens")}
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
        className="node-quickbar-btn node-quickbar-nav"
        data-testid="node-quick-prev"
        title={prevTitle}
        aria-label={prevTitle}
        aria-keyshortcuts="Alt+Shift+ArrowLeft"
        disabled={navDisabled}
        onClick={() => onNav("prev")}
      >
        <Icon name="chevronLeft" size={17} />
      </button>
      <button
        type="button"
        className="node-quickbar-btn node-quickbar-nav"
        data-testid="node-quick-next"
        title={nextTitle}
        aria-label={nextTitle}
        aria-keyshortcuts="Alt+Shift+ArrowRight"
        disabled={navDisabled}
        onClick={() => onNav("next")}
      >
        <Icon name="chevronRight" size={17} />
      </button>
      <button
        type="button"
        className="node-quickbar-btn"
        data-testid="node-quick-edit"
        title={t("Editar ítem…", "Edit item…", "Editar item…", "Modifier l'élément…", "Element bearbeiten…")}
        aria-label={t("Editar ítem…", "Edit item…", "Editar item…", "Modifier l'élément…", "Element bearbeiten…")}
        onClick={onEdit}
      >
        <Icon name="pencil" size={17} />
      </button>
      <button
        type="button"
        className="node-quickbar-btn"
        data-testid="node-quick-child"
        title={t("Añadir hijo", "Add child", "Adicionar filho", "Ajouter un enfant", "Kind hinzufügen")}
        aria-label={t("Añadir hijo", "Add child", "Adicionar filho", "Ajouter un enfant", "Kind hinzufügen")}
        onClick={onAddChild}
      >
        <Icon name="child" size={17} />
      </button>
      <button
        type="button"
        className="node-quickbar-btn node-quickbar-labeled"
        data-testid="node-quick-smartart"
        title={t("Nuevo SmartArt en un ítem hijo…", "New SmartArt in a child item…", "Novo SmartArt num item filho…", "Nouveau SmartArt dans un élément enfant…", "Neues SmartArt in einem Unterelement…")}
        aria-label={t("Nuevo SmartArt en un ítem hijo", "New SmartArt in a child item", "Novo SmartArt num item filho", "Nouveau SmartArt dans un élément enfant", "Neues SmartArt in einem Unterelement")}
        aria-haspopup="dialog"
        onClick={() => {
          closePop();
          activate();
          window.dispatchEvent(new CustomEvent("enr-smartart-gallery", { detail: { createChildOf: node.id } }));
        }}
      >
        <Icon name="template" size={17} />
        <span className="node-quickbar-btn-lbl">SmartArt</span>
      </button>
      <button
        type="button"
        className="node-quickbar-btn node-quickbar-labeled"
        data-testid="node-quick-tablero"
        title={t("Nuevo tablero en un ítem hijo…", "New board in a child item…", "Novo painel num item filho…", "Nouveau tableau dans un élément enfant…", "Neues Board in einem Unterelement…")}
        aria-label={t("Nuevo tablero en un ítem hijo", "New board in a child item", "Novo painel num item filho", "Nouveau tableau dans un élément enfant", "Neues Board in einem Unterelement")}
        aria-haspopup="dialog"
        onClick={() => {
          closePop();
          activate();
          window.dispatchEvent(new CustomEvent("enr-tablero-gallery", { detail: { createChildOf: node.id } }));
        }}
      >
        <Icon name="table" size={17} />
        <span className="node-quickbar-btn-lbl">{t("Tablero", "Board", "Painel", "Tableau", "Board")}</span>
      </button>
      {node.tablero ? (
        <button
          type="button"
          className="node-quickbar-btn"
          data-testid="node-quick-tablero-edit"
          title={t("Editar tablero aquí", "Edit board inline", "Editar painel aqui", "Modifier le tableau ici", "Board hier bearbeiten")}
          aria-label={t("Editar tablero aquí", "Edit board inline", "Editar painel aqui", "Modifier le tableau ici", "Board hier bearbeiten")}
          onClick={() => {
            closePop();
            activate();
            window.dispatchEvent(new CustomEvent("enr-tablero-inline-edit", { detail: { nodeId: node.id, toggle: true } }));
          }}
        >
          <Icon name="pencil" size={17} />
        </button>
      ) : null}
      <button
        type="button"
        className={`node-quickbar-btn node-quickbar-style${node.style === "card" ? " is-on" : ""}`}
        data-testid="node-quick-style"
        data-style={node.style}
        title={styleTitle}
        aria-label={styleTitle}
        aria-pressed={node.style === "card"}
        onClick={onToggleStyle}
      >
        <FormatGlyph kind="style" value={node.style} theme={theme ?? null} width={26} height={17} />
      </button>
      <button
        type="button"
        className={`node-quickbar-btn${pop === "link" ? " is-open" : ""}`}
        data-testid="node-quick-link"
        title={linkTitle}
        aria-label={linkTitle}
        aria-haspopup="menu"
        aria-expanded={pop === "link"}
        disabled={isRoot}
        onClick={() => togglePop("link")}
      >
        <Icon name="link" size={17} />
      </button>
      <button
        type="button"
        className={`node-quickbar-btn${pop === "color" ? " is-open" : ""}`}
        data-testid="node-quick-color"
        title={t("Color del nodo", "Node color", "Cor do nó", "Couleur du nœud", "Knotenfarbe")}
        aria-label={t("Color del nodo", "Node color", "Cor do nó", "Couleur du nœud", "Knotenfarbe")}
        aria-haspopup="menu"
        aria-expanded={pop === "color"}
        onClick={() => togglePop("color")}
      >
        <Icon name="palette" size={17} />
        {node.color ? (
          <span
            className="node-quickbar-dot node-quickbar-dot-color"
            style={{ background: node.color }}
            aria-hidden="true"
          />
        ) : null}
      </button>
      <button
        type="button"
        className={`node-quickbar-btn${node.effect ? " is-on" : ""}`}
        data-testid="node-quick-effect"
        title={effectTitle}
        aria-label={effectTitle}
        onClick={onEffect}
      >
        <Icon name="sparkles" size={17} />
        {node.effect ? <span className="node-quickbar-dot" aria-hidden="true" /> : null}
      </button>
      <button
        type="button"
        className={`node-quickbar-btn${hasTask ? " is-on" : ""}`}
        data-testid="node-quick-task"
        title={taskTitle}
        aria-label={taskTitle}
        aria-pressed={hasTask}
        onClick={onTask}
      >
        <Icon name={hasTask ? "check" : "task"} size={17} />
      </button>
      <button
        type="button"
        className="node-quickbar-btn node-quickbar-relate"
        data-testid="node-quick-relate"
        title={S.relate.action}
        aria-label={S.relate.action}
        onClick={onRelate}
      >
        <Icon name="sibling" size={17} />
      </button>
      <span className="node-quickbar-sep" aria-hidden="true" />
      <button
        type="button"
        className="node-quickbar-btn node-quickbar-more"
        data-testid="node-quick-more"
        title={moreTitle}
        aria-label={moreTitle}
        aria-haspopup="menu"
        onClick={onMore}
      >
        <span className="node-quickbar-ellipsis" aria-hidden="true">
          ⋯
        </span>
      </button>
      {!isRoot ? (
        <button
          type="button"
          className="node-quickbar-btn node-quickbar-delete"
          data-testid="node-quick-delete"
          title={t("Eliminar item (un clic · Ctrl+Z deshace)", "Delete item (one click · Ctrl+Z undoes)", "Excluir item (um clique · Ctrl+Z desfaz)", "Supprimer l'élément (un clic · Ctrl+Z annule)", "Element löschen (ein Klick · Ctrl+Z macht rückgängig)")}
          aria-label={t("Eliminar item", "Delete item", "Excluir item", "Supprimer l'élément", "Element löschen")}
          onClick={(e) => {
            stopEvt(e);
            activate();
            deleteNode(node.id);
          }}
        >
          <Icon name="close" size={17} />
        </button>
      ) : null}
      <span className="node-quickbar-arrow" aria-hidden="true" />
      {pop === "link" && !isRoot ? (
        <div
          ref={popRef}
          key="link"
          className="node-quickbar-pop node-quickbar-pop-links"
          data-testid="node-quick-link-pop"
          data-side={popSide}
          role="menu"
          aria-label={t("Estilo de nexo", "Link style", "Estilo de nexo", "Style de lien", "Link-Stil")}
          style={popStyle}
        >
          <div className="node-quickbar-pop-title" aria-hidden="true">
            {t("Nexo", "Link", "Nexo", "Lien", "Link")}
          </div>
          <div className="node-quickbar-link-grid" role="group" aria-label={t("Estilo de nexo", "Link style", "Estilo de nexo", "Style de lien", "Link-Stil")}>
            {ENRAMADA_LINKS.map((lk) => {
              const on = effectiveLink === lk;
              const label = linkLabelOf(lk, lang);
              return (
                <button
                  key={lk}
                  type="button"
                  role="menuitemradio"
                  aria-checked={on}
                  className={`node-quickbar-link-opt${on ? " is-on" : ""}`}
                  data-testid={`node-quick-link-option-${lk}`}
                  title={label}
                  onClick={() => pickLink(lk)}
                >
                  <FormatGlyph kind="link" value={lk} theme={theme ?? null} width={38} height={22} />
                  <span className="node-quickbar-link-lbl">{label}</span>
                </button>
              );
            })}
          </div>
        </div>
      ) : null}
      {pop === "color" ? (
        <div
          ref={popRef}
          key="color"
          className="node-quickbar-pop node-quickbar-pop-colors"
          data-testid="node-quick-color-pop"
          data-side={popSide}
          role="group"
          aria-label={t("Color del nodo", "Node color", "Cor do nó", "Couleur du nœud", "Knotenfarbe")}
          style={popStyle}
        >
          <div className="node-quickbar-pop-title" aria-hidden="true">
            {colorCascadeOn ? t("Color de rama", "Branch color", "Cor do ramo", "Couleur de branche", "Zweigfarbe") : t("Color del nodo", "Node color", "Cor do nó", "Couleur du nœud", "Knotenfarbe")}
          </div>
          <div className="node-quickbar-color-grid" role="group" aria-label={t("Color del nodo", "Node color", "Cor do nó", "Couleur du nœud", "Knotenfarbe")}>
            <button
              type="button"
              className={`node-quickbar-color-opt node-quickbar-color-theme${!node.color ? " is-on" : ""}`}
              data-testid="node-quick-color-option-none"
              aria-pressed={!node.color}
              aria-label={t("Color del tema", "Theme color", "Cor do tema", "Couleur du thème", "Designfarbe")}
              title={t("Color del tema", "Theme color", "Cor do tema", "Couleur du thème", "Designfarbe")}
              onClick={() => pickColor(null)}
            >
              <span aria-hidden="true">∅</span>
            </button>
            {ENRAMADA_NODE_COLORS.map((c) => {
              const on = (node.color ?? "").toLowerCase() === c;
              return (
                <button
                  key={c}
                  type="button"
                  className={`node-quickbar-color-opt${on ? " is-on" : ""}`}
                  data-testid={`node-quick-color-option-${c.slice(1)}`}
                  aria-pressed={on}
                  aria-label={c}
                  title={c}
                  style={{ background: c }}
                  onClick={() => pickColor(on ? null : c)}
                />
              );
            })}
          </div>
          {colorCascadeOn ? (
            <div className="node-quickbar-color-more" role="group" aria-label={t("Color de rama", "Branch color", "Cor do ramo", "Couleur de branche", "Zweigfarbe")}>
              {effColor.source === "inherited" ? (
                <div className="bz-inherit-chip bz-inherit-chip-sm" data-testid="node-quick-color-inherited">
                  <span
                    className="bz-inherit-dot"
                    style={effColor.color ? { background: effColor.color } : undefined}
                    aria-hidden="true"
                  />
                  <span>
                    {inheritedTitle
                      ? cxFmt(lang, "Heredado de «{v0}»", "Inherited from “{v0}”", { v0: inheritedTitle }, "Herdado de “{v0}”", "Hérité de « {v0} »", "Geerbt von „{v0}“")
                      : t("Heredado", "Inherited", "Herdado", "Hérité", "Geerbt")}
                  </span>
                </div>
              ) : null}
              <div className="node-quickbar-color-actions">
                <button
                  type="button"
                  className={`node-quickbar-color-action${themeOptOutOn ? " is-on" : ""}`}
                  data-testid="node-quick-color-theme"
                  aria-pressed={themeOptOutOn}
                  title={t("Color del tema (sin herencia)", "Theme color (no inheritance)", "Cor do tema (sem herança)", "Couleur du thème (sans héritage)", "Designfarbe (ohne Vererbung)")}
                  onClick={pickColorTheme}
                >
                  {t("Color del tema", "Theme color", "Cor do tema", "Couleur du thème", "Designfarbe")}
                </button>
                <button
                  type="button"
                  className={`node-quickbar-color-action${effColor.source === "inherited" ? " is-on" : ""}`}
                  data-testid="node-quick-color-inherit"
                  aria-pressed={effColor.source === "inherited"}
                  title={t("Quitar color propio y volver a heredar de la rama", "Clear own color and inherit from the branch again", "Remover cor própria e voltar a herdar do ramo", "Retirer la couleur propre et hériter à nouveau de la branche", "Eigene Farbe entfernen und wieder vom Zweig erben")}
                  disabled={!node.color && node.colorOptOut !== true}
                  onClick={pickColorInherit}
                >
                  {t("Heredar", "Inherit", "Herdar", "Hériter", "Erben")}
                </button>
              </div>
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
