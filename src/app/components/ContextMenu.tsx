import { useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type MouseEvent as ReactMouseEvent, type MutableRefObject, type PointerEvent as ReactPointerEvent } from "react";import { LINK_STYLES, NODE_STYLES } from "../doc";import { pickImageChild } from "../pictureActions";import { ENRAMADA_EFFECTS, ENRAMADA_EMPHASES, ENRAMADA_EMPHASIS_LABELS, ENRAMADA_LINK_TEXT_ARTS, ENRAMADA_MAX_BOX_HEIGHT, ENRAMADA_MAX_BOX_WIDTH, ENRAMADA_MAX_LINK_TEXT, ENRAMADA_MIN_BOX_WIDTH, ENRAMADA_NODE_COLORS, ENRAMADA_ROUTES, childrenOf, cleanEnramadaLinkText, descendantCount, docToMap, edgeRouteOf, enramadaAutoBoxHeight, enramadaAutoBoxWidth, enramadaMinBoxHeight, inheritedLink, nodeById, rootOf, type EnramadaEmphasis, type EnramadaLinkTextArt, type EnramadaRoute } from "../../core/model";
import type { FormatPreviewKind } from "../../core/formatPreview";import { EFFECT_MS_DEFAULT, EFFECT_MS_MAX, EFFECT_MS_MIN, effectDurationMs } from "../../core/effects";import { iconArtCollectionOf, iconArtLabelOf, iconCatalogSnapshot, isIconArtId } from "../../core/iconLibrary";import { useActiveTab, useApp, useStrings } from "../store";import { tf, type Lang } from "../../strings";import { effectiveNodeColor, isBranchColorCascade } from "../../core/branchColor";import { openInspectorSection } from "../inspectorOpen";import { SMART_ART_LABELS, SMART_ART_LAYOUTS, type SmartArtLayout } from "../../core/smartArt";import { TABLERO_LABELS, TABLERO_TIPOS, tableroLabel, type TableroTipo } from "../../core/tablero";import { FormatGlyph } from "./FormatPreview";import { Icon, type IconName } from "./Icon";import { IconArtGlyph } from "./IconArtGlyph";import { NodeIconPicker } from "./NodeIconPicker";import { effectDescOf, effectLabelOf } from "./EffectBlock";import { linkTextArtLabelOf } from "./LinkTextStyleGallery";import { NodeMenuSubmenu, focusFirstMenuItem, menuItemsOf, type SubmenuSide } from "./NodeMenuSubmenu";import { cxT , normLang} from "../../i18n/cx";import { cxFlatOpt } from "../i18nText";

/** Ancho máximo (px) en el que los submenús dejan de flotar y se abren como páginas. */
const FLYOUT_THRESHOLD = 640;
/** Retardo de apertura por hover (ms) para no abrir grupos al cruzar el ratón. */
const HOVER_OPEN_MS = 90;

type GroupId = "aspect" | "link" | "effect" | "content" | "organize" | "smartart" | "tablero";

/** Etiqueta de un mapa bilingüe del núcleo; usa pt si existe y si no cae a en. */
function pick(map: { es: string; en: string }, lang: Lang): string {
  return cxFlatOpt(map, lang) ?? map.en;
}

const GROUP_ORDER: readonly GroupId[] = ["aspect", "link", "effect", "content", "organize", "smartart", "tablero"];

/** Anchos de caja predefinidos del submenú Aspecto (null = automático). */
const BOX_WIDTH_PRESETS: readonly { key: string; value: number | null; es: string; en: string; pt: string; fr: string; de: string }[] = [
  { key: "auto", value: null, es: "Auto", en: "Auto", pt: "Auto", fr: "Auto", de: "Auto" },
  { key: "narrow", value: 140, es: "Estrecho", en: "Narrow", pt: "Estreito", fr: "Étroit", de: "Schmal" },
  { key: "normal", value: 220, es: "Normal", en: "Normal", pt: "Normal", fr: "Normal", de: "Normal" },
  { key: "wide", value: 320, es: "Ancho", en: "Wide", pt: "Largo", fr: "Large", de: "Breit" },
];



const BOX_HEIGHT_PRESETS: readonly { key: string; value: number | null; es: string; en: string; pt: string; fr: string; de: string }[] = [
  { key: "auto", value: null, es: "Auto", en: "Auto", pt: "Auto", fr: "Auto", de: "Auto" },
  { key: "compact", value: 128, es: "Compacto", en: "Compact", pt: "Compacto", fr: "Compact", de: "Kompakt" },
  { key: "medium", value: 200, es: "Medio", en: "Medium", pt: "Médio", fr: "Moyen", de: "Mittel" },
  { key: "tall", value: 320, es: "Alto", en: "Tall", pt: "Alto", fr: "Haut", de: "Hoch" },
];

const EMPHASIS_LABEL_FR: Record<EnramadaEmphasis, string> = {
  pulse: "Pulsation",
  glow: "Halo",
  strobe: "Stroboscope",
  float: "Flottement",
  bounce: "Rebond",
  orbit: "Orbite",
};

const EMPHASIS_LABEL_DE: Record<EnramadaEmphasis, string> = {
  pulse: "Puls",
  glow: "Glühen",
  strobe: "Stroboskop",
  float: "Schweben",
  bounce: "Hüpfen",
  orbit: "Orbit",
};

function emphasisLabelOf(id: EnramadaEmphasis, lang: Lang): string { return cxT(lang, pick(ENRAMADA_EMPHASIS_LABELS[id], lang), pick(ENRAMADA_EMPHASIS_LABELS[id], lang), pick(ENRAMADA_EMPHASIS_LABELS[id], lang), EMPHASIS_LABEL_FR[id], EMPHASIS_LABEL_DE[id]); }

function boxPresetLabel(p: { es: string; en: string; pt: string; fr: string; de: string }, lang: Lang): string {
  return cxT(lang, p.es, p.en, p.pt, p.fr, p.de);
}

type PendingFocus =
  | { kind: "main-first" }
  | { kind: "sub-first"; group: GroupId }
  | { kind: "main-group"; group: GroupId }
  | { kind: "icon-trigger" }
  | { kind: "icon-search" };

function Row({
  icon,
  label,
  testId,
  danger,
  disabled,
  current,
  value,
  group,
  iconTrigger,
  submenu,
  expanded,
  rowRef,
  onClick,
  onPointerEnter,
  onPointerLeave,
}: {
  icon?: IconName;
  label: string;
  testId: string;
  danger?: boolean;
  disabled?: boolean;
  current?: boolean;
  /** Valor actual resumido que se muestra a la derecha (filas de grupo). */
  value?: string;
  group?: GroupId;
  iconTrigger?: boolean;
  submenu?: boolean;
  expanded?: boolean;
  rowRef?: (el: HTMLButtonElement | null) => void;
  onClick: (e: ReactMouseEvent<HTMLButtonElement>) => void;
  onPointerEnter?: (e: ReactPointerEvent<HTMLButtonElement>) => void;
  onPointerLeave?: () => void;
}): JSX.Element {
  return (
    <button
      ref={rowRef}
      type="button"
      role="menuitem"
      className={`nmenu-item${danger ? " is-danger" : ""}${current ? " is-current" : ""}${expanded ? " is-open" : ""}`}
      disabled={disabled}
      title={label}
      data-testid={testId}
      data-nmenu-group={group}
      data-nmenu-icon-trigger={iconTrigger ? "1" : undefined}
      aria-haspopup={submenu ? "menu" : undefined}
      aria-expanded={submenu ? expanded === true : undefined}
      onClick={onClick}
      onPointerEnter={onPointerEnter}
      onPointerLeave={onPointerLeave}
    >
      <span className="nmenu-item-ico" aria-hidden="true">
        {icon ? <Icon name={icon} size={16} /> : null}
      </span>
      <span className="nmenu-item-label">{label}</span>
      {value ? <span className="nmenu-item-value">{value}</span> : null}
      {submenu ? (
        <span className="nmenu-chev" aria-hidden="true">
          <Icon name="chevronRight" size={14} />
        </span>
      ) : null}
    </button>
  );
}

export function ContextMenu(): JSX.Element | null {
  const S = useStrings();
  const lang = useApp((s) => s.lang);
  const menu = useApp((s) => s.contextMenu);
  const tab = useActiveTab();
  const doc = tab.doc;
  const close = useApp((s) => s.closeContextMenu);
  const openLinkedMap = useApp((s) => s.openLinkedMap);
  const addChild = useApp((s) => s.addChild);
  const addSibling = useApp((s) => s.addSibling);
  const moveSibling = useApp((s) => s.moveSibling);
  const beginRename = useApp((s) => s.beginRename);
  const duplicateNode = useApp((s) => s.duplicateNode);
  const deleteNode = useApp((s) => s.deleteNode);
  const toggleCollapsed = useApp((s) => s.toggleCollapsed);
  const promoteNode = useApp((s) => s.promoteNode);
  const editNode = useApp((s) => s.editNode);
  const setNodeRoute = useApp((s) => s.setNodeRoute);
  const setFormatPreview = useApp((s) => s.setFormatPreview);
  const clearFormatPreview = useApp((s) => s.clearFormatPreview);
  const togglePinned = useApp((s) => s.togglePinned);
  const groupContour = useApp((s) => s.groupContour);
  const notify = useApp((s) => s.notify);
  const openDialog = useApp((s) => s.openDialog);
  const copySubtree = useApp((s) => s.copySubtree);
  const pasteSubtree = useApp((s) => s.pasteSubtree);
  const subtreeClipboard = useApp((s) => s.subtreeClipboard);
  const setNodeColor = useApp((s) => s.setNodeColor);
  const setNodeColorTheme = useApp((s) => s.setNodeColorTheme);
  const setNodeColorInherit = useApp((s) => s.setNodeColorInherit);
  const setNodeBoxWidth = useApp((s) => s.setNodeBoxWidth);
  const setNodeBoxHeight = useApp((s) => s.setNodeBoxHeight);
  const setNodeLinkText = useApp((s) => s.setNodeLinkText);
  const setNodeLinkTextArt = useApp((s) => s.setNodeLinkTextArt);
  const setLinkTextArtCascade = useApp((s) => s.setLinkTextArtCascade);
  const setNodeEffect = useApp((s) => s.setNodeEffect);
  const setNodeEffectMs = useApp((s) => s.setNodeEffectMs);
  const setNodeTask = useApp((s) => s.setNodeTask);
  const applyStyleToBranch = useApp((s) => s.applyStyleToBranch);
  const hasClipboard = !!subtreeClipboard && subtreeClipboard.nodes.length > 0;
  const t = (es: string, en: string, pt: string, fr: string, de: string): string =>
    cxT(lang, es, en, pt, fr, de);

  const open = !!menu;
  const menuNodeId = menu?.nodeId ?? "";
  const menuX = menu?.x ?? 0;
  const menuY = menu?.y ?? 0;
  const menuKey = open ? `${menuNodeId}:${menuX}:${menuY}` : "";

  /* --- estado de los submenús --- */
  const [openGroup, setOpenGroup] = useState<GroupId | null>(null);
  const [iconOpen, setIconOpen] = useState(false);
  const [aspectSide, setAspectSide] = useState<SubmenuSide>("right");
  /** «Incluir descendientes» del contorno a crear (Organizar › Contorno). */
  const [contourDescendants, setContourDescendants] = useState(false);
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null);
  const posRef = useRef<{ left: number; top: number } | null>(null);
  const [compact, setCompact] = useState<boolean>(() => {
    try {
      return typeof window !== "undefined" && typeof window.matchMedia === "function"
        ? window.matchMedia(`(max-width: ${FLYOUT_THRESHOLD}px)`).matches
        : false;
    } catch {
      return false;
    }
  });
  /** Re-render tras cargar el catálogo de iconos (nombre del icono actual en la cabecera). */
  const [, setCatalogTick] = useState(0);

  const menuRef = useRef<HTMLDivElement | null>(null);
  const groupRowRefs = useRef<Record<GroupId, HTMLButtonElement | null>>({
    aspect: null,
    link: null,
    effect: null,
    content: null,
    organize: null,
    smartart: null,
    tablero: null,
  });
  const iconRowRef = useRef<HTMLButtonElement | null>(null);
  const aspectPanelRef = useRef<HTMLDivElement | null>(null);
  const linkPanelRef = useRef<HTMLDivElement | null>(null);
  const effectPanelRef = useRef<HTMLDivElement | null>(null);
  const contentPanelRef = useRef<HTMLDivElement | null>(null);
  const organizePanelRef = useRef<HTMLDivElement | null>(null);
  const smartartPanelRef = useRef<HTMLDivElement | null>(null);
  const tableroPanelRef = useRef<HTMLDivElement | null>(null);
  const iconPanelRef = useRef<HTMLDivElement | null>(null);
  const subPanelRef = (g: GroupId): MutableRefObject<HTMLDivElement | null> => {
    if (g === "aspect") return aspectPanelRef;
    if (g === "link") return linkPanelRef;
    if (g === "effect") return effectPanelRef;
    if (g === "content") return contentPanelRef;
    if (g === "smartart") return smartartPanelRef;
    if (g === "tablero") return tableroPanelRef;
    return organizePanelRef;
  };
  const iconScope = (): HTMLElement | null => iconPanelRef.current ?? menuRef.current;
  const pendingFocusRef = useRef<PendingFocus | null>(null);
  const iconFocusRef = useRef(false);
  const hoverTimerRef = useRef<number | null>(null);

  const cancelHoverTimer = (): void => {
    if (hoverTimerRef.current !== null) {
      window.clearTimeout(hoverTimerRef.current);
      hoverTimerRef.current = null;
    }
  };

  /* --- pantalla estrecha: páginas dentro del panel en vez de paneles flotantes --- */
  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return undefined;
    const mq = window.matchMedia(`(max-width: ${FLYOUT_THRESHOLD}px)`);
    const onChange = (): void => setCompact(mq.matches);
    onChange();
    mq.addEventListener?.("change", onChange);
    return () => mq.removeEventListener?.("change", onChange);
  }, []);

  /* Al abrir otro nodo/posición (o cerrar) se pliega todo. La posición no se
   * borra aquí: el useLayoutEffect de abajo la recalcula antes de pintar (si se
   * pusiera a null en un efecto pasivo, el menú quedaría sin clampar hasta el
   * siguiente render y saltaría bajo el ratón al abrir un submenú). */
  useEffect(() => {
    cancelHoverTimer();
    setOpenGroup(null);
    setIconOpen(false);
    setContourDescendants(false);
    pendingFocusRef.current = null;
  }, [open, menuKey]);

  /* Posición del panel principal: clamped al viewport (8 px de margen). */
  useLayoutEffect(() => {
    if (!open) return undefined;
    const place = (): void => {
      const el = menuRef.current;
      if (!el) return;
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      /* offsetWidth/Height = tamaño de maquetación SIN la transformación de la
       * animación de entrada (getBoundingClientRect la incluiría y el clamp
       * quedaría corto los primeros 120 ms). */
      const w = el.offsetWidth;
      const maxH = Math.max(160, vh - 16);
      const h = Math.min(el.offsetHeight, maxH);
      const left = Math.min(Math.max(8, menuX), Math.max(8, vw - w - 8));
      const top = Math.min(Math.max(8, menuY), Math.max(8, vh - h - 8));
      /* Sólo se llama a setPos si la posición cambia (> 0.5 px): evita
       * renders anidados al re-clampar desde el ResizeObserver. */
      const prev = posRef.current;
      if (!prev || Math.abs(prev.left - left) >= 0.5 || Math.abs(prev.top - top) >= 0.5) {
        const next = { left, top };
        posRef.current = next;
        setPos(next);
      }
    };
    place();
    window.addEventListener("resize", place);
    /* El panel cambia de alto al abrir una página o al cargar/filtrar la
     * galería de iconos: se re-clampa solo cuando cambia su tamaño. */
    let ro: ResizeObserver | null = null;
    const el = menuRef.current;
    if (el && typeof ResizeObserver !== "undefined") {
      ro = new ResizeObserver(() => place());
      ro.observe(el);
    }
    return () => {
      window.removeEventListener("resize", place);
      if (ro) ro.disconnect();
    };
  }, [open, menuKey, openGroup, iconOpen, compact, aspectSide]);

  /* Al abrir: enfoca el primer ítem; al cerrar: suelta previews y devuelve el
   * foco al disparador (sólo si ninguna acción enfocó otra cosa). */
  useEffect(() => {
    if (!open) return undefined;
    const prev = typeof document !== "undefined" && document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const timer = window.setTimeout(() => {
      focusFirstMenuItem(menuRef.current);
    }, 40);
    return () => {
      window.clearTimeout(timer);
      cancelHoverTimer();
      clearFormatPreview();
      useApp.getState().setEmphasisPreview([], null);
      if (prev && prev.isConnected && (document.activeElement === null || document.activeElement === document.body)) {
        try {
          prev.focus({ preventScroll: true });
        } catch {
          // sin foco disponible
        }
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, menuKey]);

  /* Foco pendiente tras abrir un submenú/página (teclado). */
  useEffect(() => {
    const p = pendingFocusRef.current;
    if (!p || !open) return;
    pendingFocusRef.current = null;
    if (p.kind === "main-first") focusFirstMenuItem(menuRef.current);
    else if (p.kind === "sub-first") {
      /* El submenú puede estar aún invisible (su posición se calcula en su
       * propio layout effect): si el foco no entra, se reintenta al siguiente frame. */
      const group = p.group;
      const panel = subPanelRef(group).current;
      focusFirstMenuItem(panel);
      if (!panel || !panel.contains(document.activeElement)) {
        window.requestAnimationFrame(() => {
          focusFirstMenuItem(subPanelRef(group).current);
        });
      }
    } else if (p.kind === "main-group") groupRowRefs.current[p.group]?.focus();
    else if (p.kind === "icon-trigger") iconRowRef.current?.focus();
    else if (p.kind === "icon-search") {
      const findSearch = (): HTMLInputElement | null =>
        iconScope()?.querySelector<HTMLInputElement>('[data-testid="ctx-icon-search"]') ?? null;
      const el = findSearch();
      el?.focus();
      if (!el || document.activeElement !== el) {
        window.requestAnimationFrame(() => findSearch()?.focus());
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openGroup, iconOpen, compact, open]);

  /* Al abrir la galería por clic/teclado: enfoca el buscador (también si ya
   * estaba montada por hover). */
  useEffect(() => {
    if (!open || !iconOpen || !iconFocusRef.current) return;
    iconFocusRef.current = false;
    const findSearch = (): HTMLInputElement | null =>
      iconScope()?.querySelector<HTMLInputElement>('[data-testid="ctx-icon-search"]') ?? null;
    const el = findSearch();
    el?.focus();
    if (!el || document.activeElement !== el) {
      window.requestAnimationFrame(() => findSearch()?.focus());
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [iconOpen, compact]);

  /* Teclado global del menú (captura): flechas, Inicio/Fin, ←/→, Esc y Tab. */
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e: KeyboardEvent): void => {
      const key = e.key;
      const target = e.target instanceof HTMLElement ? e.target : null;
      const inField = !!target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable);
      const active = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      const panel = active?.closest<HTMLElement>("[data-nmenu-panel]") ?? null;

      if (key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        if (compact) {
          if (iconOpen) {
            pendingFocusRef.current = { kind: "icon-trigger" };
            setIconOpen(false);
          } else if (openGroup) {
            const g = openGroup;
            pendingFocusRef.current = { kind: "main-group", group: g };
            setOpenGroup(null);
          } else {
            close();
          }
          return;
        }
        if (iconOpen) {
          pendingFocusRef.current = { kind: "icon-trigger" };
          setIconOpen(false);
        } else if (openGroup) {
          const g = openGroup;
          pendingFocusRef.current = { kind: "main-group", group: g };
          setOpenGroup(null);
        } else {
          close();
        }
        return;
      }
      if (inField) return;

      if ((key === "Enter" || key === " ") && active && active.closest(".nmenu[data-testid]")) {
        /* Enter/Espacio activan el botón enfocado con su clic nativo, pero el
         * atajo global de la app (Enter = renombrar nodo…) no debe enterarse. */
        e.stopPropagation();
        return;
      }

      if (key === "Tab") {
        const panels = Array.from(document.querySelectorAll<HTMLElement>(".nmenu[data-testid]"));
        const focusables = panels.flatMap((p) =>
          Array.from(
            p.querySelectorAll<HTMLElement>('button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])'),
          ).filter((el) => el.getClientRects().length > 0),
        );
        if (focusables.length === 0) return;
        const idx = active ? focusables.indexOf(active) : -1;
        const next = e.shiftKey
          ? idx <= 0
            ? focusables.length - 1
            : idx - 1
          : idx < 0 || idx >= focusables.length - 1
            ? 0
            : idx + 1;
        e.preventDefault();
        e.stopPropagation();
        focusables[next]?.focus();
        return;
      }

      if (key === "ArrowDown" || key === "ArrowUp" || key === "Home" || key === "End") {
        if (!panel) return;
        const items = menuItemsOf(panel);
        if (items.length === 0) return;
        e.preventDefault();
        e.stopPropagation();
        let i = active ? items.indexOf(active) : -1;
        if (key === "Home") i = 0;
        else if (key === "End") i = items.length - 1;
        else if (key === "ArrowDown") i = i < 0 ? 0 : (i + 1) % items.length;
        else i = i < 0 ? items.length - 1 : (i - 1 + items.length) % items.length;
        items[i]?.focus();
        return;
      }

      if (key === "ArrowRight") {
        if (!active) return;
        const groupRow = active.closest<HTMLElement>("[data-nmenu-group]");
        if (groupRow && !compact && active.closest('[data-testid="ctx-menu"]')) {
          const g = groupRow.getAttribute("data-nmenu-group") as GroupId;
          e.preventDefault();
          e.stopPropagation();
          if (openGroup === g) {
            focusFirstMenuItem(subPanelRef(g).current);
          } else {
            setIconOpen(false);
            pendingFocusRef.current = { kind: "sub-first", group: g };
            setOpenGroup(g);
          }
          return;
        }
        if (active.hasAttribute("data-nmenu-icon-trigger")) {
          e.preventDefault();
          e.stopPropagation();
          if (!iconOpen) {
            iconFocusRef.current = true;
            setIconOpen(true);
          } else {
            iconScope()?.querySelector<HTMLInputElement>('[data-testid="ctx-icon-search"]')?.focus();
          }
        }
        return;
      }

      if (key === "ArrowLeft") {
        const panelId = panel?.getAttribute("data-testid") ?? "";
        if (compact) {
          if (iconOpen) {
            e.preventDefault();
            e.stopPropagation();
            pendingFocusRef.current = { kind: "icon-trigger" };
            setIconOpen(false);
          } else if (openGroup) {
            e.preventDefault();
            e.stopPropagation();
            const g = openGroup;
            pendingFocusRef.current = { kind: "main-group", group: g };
            setOpenGroup(null);
          }
          return;
        }
        if (panelId === "ctx-sub-icon") {
          e.preventDefault();
          e.stopPropagation();
          pendingFocusRef.current = { kind: "icon-trigger" };
          setIconOpen(false);
          return;
        }
        if (panelId.startsWith("ctx-sub-") && openGroup) {
          e.preventDefault();
          e.stopPropagation();
          const g = openGroup;
          pendingFocusRef.current = { kind: "main-group", group: g };
          setOpenGroup(null);
        }
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [open, openGroup, iconOpen, compact, close, menuKey]);

  const map = useMemo(() => docToMap(doc), [doc]);
  if (!menu) return null;
  const node = nodeById(map, menu.nodeId);
  if (!node) return null;
  const root = rootOf(map);
  const isRoot = !!root && node.id === root.id;
  const parent = node.parentId ? nodeById(map, node.parentId) : null;
  const canPromote = !isRoot && !!parent && parent.parentId !== null;
  const siblings = node.parentId ? childrenOf(map, node.parentId) : [];
  const sibIdx = siblings.findIndex((s) => s.id === node.id);
  const canMoveUp = !isRoot && sibIdx > 0;
  const canMoveDown = !isRoot && sibIdx >= 0 && sibIdx < siblings.length - 1;
  const descendants = descendantCount(map, node.id);
  /* Color por rama en cascada: herencia efectiva y chip «Heredado de …». */
  const colorCascadeOn = isBranchColorCascade(map);
  const effColor = effectiveNodeColor(map, node.id);
  const inheritedTitle =
    effColor.source === "inherited" && effColor.fromId
      ? (nodeById(map, effColor.fromId)?.title ?? "").trim()
      : "";
  const themeOptOutOn = !node.color && node.colorOptOut === true;
  const effectiveLink = isRoot ? "trunk" : inheritedLink(node, map);
  const effectiveRoute: EnramadaRoute = isRoot ? "auto" : (edgeRouteOf(node) ?? "auto");
  const iconArtId = node.iconArt && isIconArtId(node.iconArt) ? node.iconArt : null;
  const iconArtName = iconArtId ? iconArtLabelOf(iconCatalogSnapshot(), iconArtId, normLang(lang)) : "";
  const autoBox = enramadaAutoBoxWidth(node, isRoot);
  const autoBoxH = enramadaAutoBoxHeight(node, isRoot);
  const minBoxH = enramadaMinBoxHeight(node);
  const durationMs = effectDurationMs(node.effectMs ?? (node.effect ? undefined : EFFECT_MS_DEFAULT));
  const linkTextArts: readonly EnramadaLinkTextArt[] = ["none", "auto", ...ENRAMADA_LINK_TEXT_ARTS];
  const activeTextArt: EnramadaLinkTextArt = node.linkTextArt ?? "none";

  const groupLabel: Record<GroupId, string> = {
    aspect: t("Aspecto", "Appearance", "Aparência", "Apparence", "Aussehen"),
    link: t("Nexo", "Link", "Nexo", "Lien", "Link"),
    effect: t("Efecto", "Effect", "Efeito", "Effet", "Effekt"),
    content: t("Contenido", "Content", "Conteúdo", "Contenu", "Inhalt"),
    smartart: "SmartArt",
    tablero: t("Tablero", "Board", "Painel", "Tableau", "Board"),
    organize: t("Organizar", "Organize", "Organizar", "Organiser", "Organisieren"),
  };
  const groupIcon: Record<GroupId, IconName> = {
    aspect: "palette",
    link: "link",
    effect: "sparkles",
    content: "outline",
    organize: "layout",
    smartart: "template",
    tablero: "table",
  };
  const groupValue: Record<GroupId, string | undefined> = {
    aspect: S.inspector.styles[node.style],
    link: isRoot ? t("Raíz", "Root", "Raiz", "Racine", "Wurzel") : S.inspector.links[effectiveLink],
    effect: node.effect ? effectLabelOf(node.effect, lang) : t("Sin efecto", "None", "Sem efeito", "Sans effet", "Kein Effekt"),
    content: node.tablero ? S.tablero.title : node.smartArt ? S.smartart.title : undefined,
    organize: node.pinned === true ? t("Fijado", "Pinned", "Fixado", "Épinglé", "Angeheftet") : undefined,
    smartart: node.smartArt ? pick(SMART_ART_LABELS[node.smartArt.layout], lang) : undefined,
    tablero: node.tablero ? tableroLabel(TABLERO_LABELS[node.tablero.tipo], lang) : undefined,
  };

  /* Hover/focus en un chip de formato = preview en vivo en el mapa sobre ESTE
   * nodo (transitorio, sin tocar el documento); al salir se limpia. */
  const hoverOn = (
    kind: FormatPreviewKind,
    value: string,
  ): {
    onPointerEnter: () => void;
    onPointerLeave: () => void;
    onFocus: () => void;
    onBlur: () => void;
  } => ({
    onPointerEnter: () => setFormatPreview({ kind, value, nodeId: node.id }),
    onPointerLeave: () => clearFormatPreview(),
    onFocus: () => setFormatPreview({ kind, value, nodeId: node.id }),
    onBlur: () => clearFormatPreview(),
  });

  /* --- apertura de grupos / galería de iconos --- */
  const openGroupFrom = (g: GroupId, viaKeyboard: boolean): void => {
    cancelHoverTimer();
    setOpenGroup(g);
    setIconOpen(false);
    if (viaKeyboard) {
      pendingFocusRef.current = compact ? { kind: "main-first" } : { kind: "sub-first", group: g };
    }
  };
  const hoverOpenGroup = (g: GroupId, e: ReactPointerEvent<HTMLButtonElement>): void => {
    if (compact || e.pointerType !== "mouse" || openGroup === g) return;
    cancelHoverTimer();
    hoverTimerRef.current = window.setTimeout(() => {
      hoverTimerRef.current = null;
      setOpenGroup(g);
      setIconOpen(false);
    }, HOVER_OPEN_MS);
  };
  const openIconFrom = (viaKeyboard: boolean): void => {
    cancelHoverTimer();
    if (compact) {
      setIconOpen(true);
      if (viaKeyboard) pendingFocusRef.current = { kind: "icon-search" };
      return;
    }
    if (iconOpen) {
      iconScope()?.querySelector<HTMLInputElement>('[data-testid="ctx-icon-search"]')?.focus();
      return;
    }
    iconFocusRef.current = true;
    setIconOpen(true);
  };
  const hoverOpenIcon = (e: ReactPointerEvent<HTMLButtonElement>): void => {
    if (compact || e.pointerType !== "mouse" || iconOpen) return;
    cancelHoverTimer();
    hoverTimerRef.current = window.setTimeout(() => {
      hoverTimerRef.current = null;
      setIconOpen(true);
    }, HOVER_OPEN_MS);
  };
  const goBack = (): void => {
    cancelHoverTimer();
    if (iconOpen) {
      pendingFocusRef.current = { kind: "icon-trigger" };
      setIconOpen(false);
      return;
    }
    if (openGroup) {
      const g = openGroup;
      pendingFocusRef.current = { kind: "main-group", group: g };
      setOpenGroup(null);
    }
  };

  /* --- acciones de las filas directas --- */
  const onTaskRow = (): void => {
    close();
    if (!node.task) {
      setNodeTask(node.id, { status: "todo", progress: 0, priority: "medium", owner: "" });
    }
    /* Tarea inline: Stage escucha y abre su popover anclado al pie del nodo. */
    window.dispatchEvent(new CustomEvent("enr-task-edit", { detail: { nodeId: node.id } }));
  };
  const pickColor = (color: string | null): void => {
    close();
    setNodeColor(node.id, color);
  };
  const pickColorTheme = (): void => {
    close();
    setNodeColorTheme(node.id);
  };
  const pickColorInherit = (): void => {
    close();
    setNodeColorInherit(node.id);
  };
  const commitLinkText = (raw: string): void => {
    const clean = cleanEnramadaLinkText(raw) ?? "";
    if (clean === (node.linkText ?? "")) return;
    setNodeLinkText(node.id, clean || null);
  };
  const applyEmph = (emphasis: EnramadaEmphasis | null): void => {
    const st = useApp.getState();
    const at = st.tabs.find((x) => x.id === st.activeTabId);
    if (at?.ui.multiSelection && at.ui.multiSelection.length > 0) st.clearMultiSelection();
    if (at && at.selectionId !== node.id) st.select(node.id);
    st.applyEmphasis(emphasis, false);
  };
  const emphHover = (emphasis: EnramadaEmphasis | null): { onPointerEnter: () => void; onPointerLeave: () => void } => ({
    onPointerEnter: () => useApp.getState().setEmphasisPreview([node.id], emphasis),
    onPointerLeave: () => useApp.getState().setEmphasisPreview([node.id], null),
  });
  const openRichNotes = (): void => {
    close();
    window.dispatchEvent(new CustomEvent("enr-richnotes-open", { detail: { nodeId: node.id } }));
  };

  /* --- fila de acción directa del menú principal --- */
  const actionRow = (
    icon: IconName,
    label: string,
    testId: string,
    fn: () => void,
    opts?: { disabled?: boolean; danger?: boolean; current?: boolean },
  ): JSX.Element => (
    <Row
      icon={icon}
      label={label}
      testId={testId}
      disabled={opts?.disabled}
      danger={opts?.danger}
      current={opts?.current}
      onClick={() => {
        close();
        fn();
      }}
      onPointerEnter={() => {
        if (!compact && openGroup) {
          cancelHoverTimer();
          setOpenGroup(null);
          setIconOpen(false);
        }
      }}
    />
  );

  /* ====================================================================== */
  /* Contenido de los submenús                                              */
  /* ====================================================================== */

  const aspectContent = (
    <>
      <div className="nmenu-cap">{S.inspector.style}</div>
      <div className="nmenu-grid nmenu-grid-styles" role="group" aria-label={S.inspector.style}>
        {NODE_STYLES.map((st) => (
          <button
            key={st}
            type="button"
            role="menuitemradio"
            aria-checked={node.style === st}
            className={`nmenu-opt nmenu-opt-style${node.style === st ? " is-on" : ""}`}
            data-testid={`ctx-style-${st}`}
            {...hoverOn("style", st)}
            onClick={() => {
              clearFormatPreview();
              close();
              editNode(node.id, { style: st });
            }}
          >
            <FormatGlyph kind="style" value={st} theme={doc.theme} width={26} height={17} />
            <span>{S.inspector.styles[st]}</span>
          </button>
        ))}
      </div>
      {descendants > 0 ? (
        <button
          type="button"
          role="menuitem"
          className="nmenu-linkbtn"
          data-testid="ctx-style-branch"
          onClick={() => {
            close();
            applyStyleToBranch(node.id);
          }}
        >
          <Icon name="sibling" size={14} />
          <span>{S.inspector.applyStyleBranch}</span>
        </button>
      ) : null}

      <div className="nmenu-sep" role="separator" />

      <div className="nmenu-cap">{S.iconLib.section}</div>
      <button
        ref={(el) => {
          iconRowRef.current = el;
        }}
        type="button"
        role="menuitem"
        aria-haspopup="menu"
        aria-expanded={iconOpen}
        className={`nmenu-item nmenu-item-icon${iconOpen ? " is-open" : ""}`}
        data-testid="ctx-icon-open"
        data-nmenu-icon-trigger="1"
        onClick={(e) => openIconFrom(e.detail === 0)}
        onPointerEnter={hoverOpenIcon}
        onPointerLeave={cancelHoverTimer}
      >
        <span
          className={`nmenu-item-ico nmenu-item-ico-art${iconArtCollectionOf(iconArtId) === "iso" ? " is-iso" : ""}`}
          aria-hidden="true"
        >
          {iconArtId ? (
            <IconArtGlyph id={iconArtId} className="nmenu-icon-current" />
          ) : (
            <Icon name="image" size={16} />
          )}
        </span>
        <span className="nmenu-item-text">
          <span className="nmenu-item-label">{iconArtId ? t("Cambiar icono…", "Change icon…", "Trocar ícone…", "Changer d'icône…", "Symbol ändern…") : t("Elegir icono…", "Choose icon…", "Escolher ícone…", "Choisir une icône…", "Symbol wählen…")}</span>
          <span className="nmenu-item-hint" data-testid="ctx-icon-current-name">
            {iconArtId ? iconArtName : S.iconLib.none}
          </span>
        </span>
        <span className="nmenu-chev" aria-hidden="true">
          <Icon name="chevronRight" size={14} />
        </span>
      </button>

      <div className="nmenu-sep" role="separator" />

      <div className="nmenu-cap">{colorCascadeOn ? S.marks.branchColor : t("Color del nodo", "Node color", "Cor do nó", "Couleur du nœud", "Knotenfarbe")}</div>
      {colorCascadeOn && effColor.source === "inherited" ? (
        <div className="nmenu-cap bz-inherit-note" data-testid="ctx-color-inherited">
          <span
            className="bz-inherit-dot"
            style={effColor.color ? { background: effColor.color } : undefined}
            aria-hidden="true"
          />
          <span>{tf(S.marks.inheritedFrom, { name: inheritedTitle || S.inspector.node })}</span>
        </div>
      ) : null}
      <div className="nmenu-swatches" role="group" aria-label={colorCascadeOn ? S.marks.branchColor : t("Color del nodo", "Node color", "Cor do nó", "Couleur du nœud", "Knotenfarbe")}>
        <button
          type="button"
          role="menuitemradio"
          aria-checked={!node.color}
          className={`nmenu-swatch nmenu-swatch-none${!node.color ? " is-on" : ""}`}
          data-testid="ctx-color-none"
          title={t("Color del tema", "Theme color", "Cor do tema", "Couleur du thème", "Designfarbe")}
          aria-label={t("Color del tema", "Theme color", "Cor do tema", "Couleur du thème", "Designfarbe")}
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
              role="menuitemradio"
              aria-checked={on}
              className={`nmenu-swatch${on ? " is-on" : ""}`}
              data-testid={`ctx-color-${c.slice(1)}`}
              title={c}
              aria-label={c}
              style={{ background: c }}
              onClick={() => pickColor(on ? null : c)}
            />
          );
        })}
      </div>
      {colorCascadeOn ? (
        <div className="nmenu-row nmenu-wrap" role="group" aria-label={t("Color de rama", "Branch color", "Cor do ramo", "Couleur de branche", "Zweigfarbe")}>
          <button
            type="button"
            role="menuitemradio"
            aria-checked={themeOptOutOn}
            className={`nmenu-chip${themeOptOutOn ? " is-on" : ""}`}
            data-testid="ctx-color-theme"
            title={S.marks.themeOptOutHint}
            onClick={pickColorTheme}
          >
            {S.marks.themeOption}
          </button>
          <button
            type="button"
            role="menuitemradio"
            aria-checked={effColor.source === "inherited"}
            className={`nmenu-chip${effColor.source === "inherited" ? " is-on" : ""}`}
            data-testid="ctx-color-inherit"
            title={S.marks.inheritColorHint}
            disabled={!node.color && node.colorOptOut !== true}
            onClick={pickColorInherit}
          >
            {S.marks.inheritBranch}
          </button>
        </div>
      ) : null}

      <div className="nmenu-sep" role="separator" />

      <div className="nmenu-cap">{t("Ancho del nodo", "Node width", "Largura do nó", "Largeur du nœud", "Knotenbreite")}</div>
      <div className="nmenu-row nmenu-wrap" role="group" aria-label={t("Ancho del nodo", "Node width", "Largura do nó", "Largeur du nœud", "Knotenbreite")}>
        {BOX_WIDTH_PRESETS.map((p) => {
          const on =
            p.value == null
              ? node.boxWidth == null
              : node.boxWidth != null && Math.abs(node.boxWidth - p.value) < 0.5;
          return (
            <button
              key={p.key}
              type="button"
              role="menuitemradio"
              aria-checked={on}
              className={`nmenu-chip${on ? " is-on" : ""}`}
              data-testid={`ctx-width-${p.key}`}
              onClick={() => setNodeBoxWidth(node.id, p.value)}
            >
              {boxPresetLabel(p, lang)}
            </button>
          );
        })}
      </div>
      <div className="nmenu-slider">
        <input
          type="range"
          className="nmenu-range"
          data-testid="ctx-width-range"
          min={ENRAMADA_MIN_BOX_WIDTH}
          max={ENRAMADA_MAX_BOX_WIDTH}
          step={4}
          value={Math.round(node.boxWidth ?? autoBox)}
          aria-label={t("Ancho del nodo", "Node width", "Largura do nó", "Largeur du nœud", "Knotenbreite")}
          onChange={(e) => setNodeBoxWidth(node.id, Number(e.target.value))}
        />
        <span className="nmenu-slider-val" data-testid="ctx-width-value">
          {node.boxWidth != null ? `${Math.round(node.boxWidth)} px` : `${t("Auto", "Auto", "Auto", "Auto", "Auto")} · ${Math.round(autoBox)} px`}
        </span>
      </div>

      <div className="nmenu-cap">{t("Alto del nodo", "Node height", "Altura do nó", "Hauteur du nœud", "Knotenhöhe")}</div>
      <div className="nmenu-row nmenu-wrap" role="group" aria-label={t("Alto del nodo", "Node height", "Altura do nó", "Hauteur du nœud", "Knotenhöhe")}>
        {BOX_HEIGHT_PRESETS.map((p) => {
          const on =
            p.value == null
              ? node.boxHeight == null
              : node.boxHeight != null && Math.abs(node.boxHeight - p.value) < 0.5;
          return (
            <button
              key={p.key}
              type="button"
              role="menuitemradio"
              aria-checked={on}
              className={`nmenu-chip${on ? " is-on" : ""}`}
              data-testid={`ctx-height-${p.key}`}
              onClick={() => setNodeBoxHeight(node.id, p.value)}
            >
              {boxPresetLabel(p, lang)}
            </button>
          );
        })}
      </div>
      <div className="nmenu-slider">
        <input
          type="range"
          className="nmenu-range"
          data-testid="ctx-height-range"
          min={minBoxH}
          max={ENRAMADA_MAX_BOX_HEIGHT}
          step={4}
          value={Math.round(node.boxHeight ?? autoBoxH)}
          aria-label={t("Alto del nodo", "Node height", "Altura do nó", "Hauteur du nœud", "Knotenhöhe")}
          onChange={(e) => setNodeBoxHeight(node.id, Number(e.target.value))}
        />
        <span className="nmenu-slider-val" data-testid="ctx-height-value">
          {node.boxHeight != null ? `${Math.round(node.boxHeight)} px` : `${t("Auto", "Auto", "Auto", "Auto", "Auto")} · ${Math.round(autoBoxH)} px`}
        </span>
      </div>

      <div className="nmenu-sep" role="separator" />

      <div className="nmenu-cap">{t("Énfasis", "Emphasis", "Ênfase", "Accent", "Betonung")}</div>
      <div className="nmenu-row nmenu-wrap" role="group" aria-label={t("Énfasis", "Emphasis", "Ênfase", "Accent", "Betonung")}>
        <button
          type="button"
          role="menuitemradio"
          aria-checked={!node.emphasis}
          className={`nmenu-chip${!node.emphasis ? " is-on" : ""}`}
          data-testid="ctx-emphasis-none"
          {...emphHover(null)}
          onClick={() => applyEmph(null)}
        >
          {t("Ninguno", "None", "Nenhum", "Aucun", "Keines")}
        </button>
        {ENRAMADA_EMPHASES.map((id) => {
          const on = node.emphasis === id;
          return (
            <button
              key={id}
              type="button"
              role="menuitemradio"
              aria-checked={on}
              className={`nmenu-chip${on ? " is-on" : ""}`}
              data-testid={`ctx-emphasis-${id}`}
              {...emphHover(id)}
              onClick={() => applyEmph(id)}
            >
              {emphasisLabelOf(id, lang)}
            </button>
          );
        })}
      </div>
    </>
  );

  const linkContent = (
    <>
      {isRoot ? (
        <p className="nmenu-note" data-testid="ctx-link-root-hint">
          {S.inspector.rootHint}
        </p>
      ) : null}
      <div className="nmenu-cap">{S.inspector.link}</div>
      <div className="nmenu-grid nmenu-grid-links" role="group" aria-label={S.inspector.link}>
        {LINK_STYLES.map((lk) => {
          const on = !isRoot && effectiveLink === lk;
          return (
            <button
              key={lk}
              type="button"
              role="menuitemradio"
              aria-checked={on}
              className={`nmenu-opt nmenu-opt-link${on ? " is-on" : ""}`}
              data-testid={`ctx-link-${lk}`}
              disabled={isRoot}
              {...hoverOn("link", lk)}
              onClick={() => {
                clearFormatPreview();
                close();
                editNode(node.id, { link: lk });
              }}
            >
              <FormatGlyph kind="link" value={lk} theme={doc.theme} width={30} height={17} />
              <span>{S.inspector.links[lk]}</span>
            </button>
          );
        })}
      </div>

      <div className="nmenu-cap">{S.inspector.route}</div>
      <div className="nmenu-grid nmenu-grid-routes" role="group" aria-label={S.inspector.route}>
        {ENRAMADA_ROUTES.map((rt) => {
          const on = !isRoot && effectiveRoute === rt;
          return (
            <button
              key={rt}
              type="button"
              role="menuitemradio"
              aria-checked={on}
              className={`nmenu-opt nmenu-opt-route${on ? " is-on" : ""}`}
              data-testid={`ctx-route-${rt}`}
              disabled={isRoot}
              {...hoverOn("route", rt)}
              onClick={() => {
                clearFormatPreview();
                close();
                setNodeRoute(node.id, rt === "auto" ? null : rt);
              }}
            >
              <FormatGlyph kind="route" value={rt} theme={doc.theme} routeLink={effectiveLink} width={30} height={17} />
              <span>{S.inspector.routes[rt]}</span>
            </button>
          );
        })}
      </div>

      <div className="nmenu-sep" role="separator" />

      <label className="nmenu-field">
        <span className="nmenu-cap">{t("Texto del nexo", "Link text", "Texto do nexo", "Texte du lien", "Link-Text")}</span>
        <input
          key={`${node.id}:${node.linkText ?? ""}`}
          type="text"
          className="nmenu-input"
          data-testid="ctx-link-text"
          defaultValue={node.linkText ?? ""}
          maxLength={ENRAMADA_MAX_LINK_TEXT}
          placeholder={t("causa, incluye, ejemplo…", "causes, includes, example…", "causa, inclui, exemplo…", "cause, inclut, exemple…", "Ursache, enthält, Beispiel…")}
          disabled={isRoot}
          autoComplete="off"
          spellCheck={false}
          onBlur={(e) => commitLinkText(e.currentTarget.value)}
          onKeyDown={(e: ReactKeyboardEvent<HTMLInputElement>) => {
            if (e.key === "Enter") {
              e.preventDefault();
              commitLinkText(e.currentTarget.value);
              e.currentTarget.blur();
            }
          }}
        />
      </label>

      <div className="nmenu-cap">{t("Acabado del texto", "Text finish", "Acabamento do texto", "Finition du texte", "Text-Finish")}</div>
      <div
        className="nmenu-row nmenu-wrap"
        role="group"
        aria-label={t("Acabado del texto del nexo", "Link text finish", "Acabamento do texto do nexo", "Finition du texte du lien", "Text-Finish des Links")}
      >
        {linkTextArts.map((id) => {
          const on = activeTextArt === id;
          return (
            <button
              key={id}
              type="button"
              role="menuitemradio"
              aria-checked={on}
              className={`nmenu-chip${on ? " is-on" : ""}`}
              data-testid={`ctx-link-text-art-${id}`}
              disabled={isRoot}
              title={linkTextArtLabelOf(id, lang)}
              onClick={() => setNodeLinkTextArt(node.id, id === "none" ? null : id)}
            >
              {linkTextArtLabelOf(id, lang)}
            </button>
          );
        })}
      </div>
      {descendants > 0 && !isRoot ? (
        <button
          type="button"
          role="menuitem"
          className="nmenu-linkbtn"
          data-testid="ctx-link-text-cascade"
          onClick={() => setLinkTextArtCascade(node.id, node.linkTextArt ?? null)}
        >
          <Icon name="sibling" size={14} />
          <span>{t("Aplicar acabado a los hijos", "Apply finish to children", "Aplicar acabamento aos filhos", "Appliquer la finition aux enfants", "Finish auf Kinder anwenden")}</span>
        </button>
      ) : null}
    </>
  );

  const effectContent = (
    <>
      <div className="nmenu-cap">{S.ribbon.effect}</div>
      <div className="nmenu-grid nmenu-grid-effects" role="group" aria-label={S.ribbon.effect}>
        {ENRAMADA_EFFECTS.map((id) => {
          const on = node.effect === id;
          return (
            <button
              key={id}
              type="button"
              role="menuitemradio"
              aria-checked={on}
              className={`nmenu-opt nmenu-opt-effect${on ? " is-on" : ""}`}
              data-testid={`ctx-effect-${id}`}
              title={effectDescOf(id, lang)}
              onClick={() => setNodeEffect(node.id, on ? null : id)}
            >
              <span className="nmenu-effect-dot" aria-hidden="true" />
              <span>{effectLabelOf(id, lang)}</span>
            </button>
          );
        })}
      </div>
      <div className="nmenu-sep" role="separator" />
      <div className="nmenu-row nmenu-wrap">
        <button
          type="button"
          role="menuitem"
          className="nmenu-linkbtn nmenu-linkbtn-accent"
          data-testid="ctx-effect-gallery"
          onClick={() => {
            close();
            window.dispatchEvent(new CustomEvent("enr-effect-gallery", { detail: { nodeId: node.id } }));
          }}
        >
          <Icon name="sparkles" size={14} />
          <span>{t("Abrir galería de efectos…", "Open effect gallery…", "Abrir galeria de efeitos…", "Ouvrir la galerie d'effets…", "Effektgalerie öffnen…")}</span>
        </button>
        <button
          type="button"
          role="menuitem"
          className="nmenu-linkbtn"
          data-testid="ctx-effect-clear"
          disabled={!node.effect}
          onClick={() => setNodeEffect(node.id, null)}
        >
          <span>{t("Quitar efecto", "Remove effect", "Remover efeito", "Retirer l'effet", "Effekt entfernen")}</span>
        </button>
      </div>
      {node.effect ? (
        <label className="nmenu-field">
          <span className="nmenu-cap">
            {t("Duración", "Duration", "Duração", "Durée", "Dauer")} · <span data-testid="ctx-effect-ms-value">{(durationMs / 1000).toFixed(1)} s</span>
          </span>
          <input
            type="range"
            className="nmenu-range"
            data-testid="ctx-effect-ms"
            min={EFFECT_MS_MIN}
            max={EFFECT_MS_MAX}
            step={100}
            value={durationMs}
            aria-label={t("Duración del efecto", "Effect duration", "Duração do efeito", "Durée de l'effet", "Effektdauer")}
            onChange={(e) => setNodeEffectMs(node.id, Number(e.target.value), "menu")}
          />
        </label>
      ) : null}
    </>
  );

  /* Filas de «Contenido»: cada una abre un panel real (Ficha o evento), nunca un botón muerto. */
  const contentRow = (icon: IconName, label: string, testId: string, fn: () => void): JSX.Element => (
    <Row
      icon={icon}
      label={label}
      testId={testId}
      onClick={() => {
        close();
        fn();
      }}
    />
  );

  const contentContent = (
    <>
      <div className="nmenu-cap">{groupLabel.content}</div>
      {contentRow("outline", t("Notas ricas…", "Rich notes…", "Notas ricas…", "Notes enrichies…", "Erweiterte Notizen…"), "ctx-richnotes", openRichNotes)}

      {contentRow("plus", t("Añadir contenido…", "Add content…", "Adicionar conteúdo…", "Ajouter du contenu…", "Inhalt hinzufügen…"), "ctx-content", () => openInspectorSection("content", "content-add"))}
      {contentRow("template", t("SmartArt y actividad…", "SmartArt & activity…", "SmartArt e atividade…", "SmartArt et activité…", "SmartArt & Aktivität…"), "ctx-smartart", () =>
        window.dispatchEvent(new CustomEvent("enr-smartart-gallery", { detail: { nodeId: node.id } })),
      )}
      {contentRow("table", t("Tablero analítico…", "Analytical board…", "Painel analítico…", "Tableau analytique…", "Analytische Tafel…"), "ctx-tablero", () =>
        window.dispatchEvent(new CustomEvent("enr-tablero-gallery", { detail: { nodeId: node.id } })),
      )}
      {contentRow("film", t("Fondo al presentar…", "Present background…", "Fundo ao apresentar…", "Fond de présentation…", "Präsentationshintergrund…"), "ctx-present-background", () =>
        openDialog({ kind: "nodeBackground", nodeId: node.id }),
      )}
      {contentRow("image", t("Contexto (imágenes)…", "Context (images)…", "Contexto (imagens)…", "Contexte (images)…", "Kontext (Bilder)…"), "ctx-context", () =>
        openInspectorSection("context", "node-context-section"),
      )}
    </>
  );

  const organizeContent = (
    <>
      <div className="nmenu-cap">{t("Orden", "Order", "Ordem", "Ordre", "Reihenfolge")}</div>
      <Row
        icon="collapse"
        label={S.outline.moveUp}
        testId="ctx-up"
        disabled={!canMoveUp}
        onClick={() => {
          close();
          moveSibling(node.id, -1);
        }}
      />
      <Row
        icon="expand"
        label={S.outline.moveDown}
        testId="ctx-down"
        disabled={!canMoveDown}
        onClick={() => {
          close();
          moveSibling(node.id, 1);
        }}
      />
      <div className="nmenu-sep" role="separator" />
      <Row
        icon={node.collapsed ? "expand" : "collapse"}
        label={`${node.collapsed ? S.hud.expand : S.hud.collapse}${descendants > 0 ? ` (${descendants})` : ""}`}
        testId="ctx-collapse"
        disabled={descendants === 0}
        onClick={() => {
          close();
          toggleCollapsed(node.id);
        }}
      />
      {canPromote ? (
        <Row
          icon="undo"
          label={`${S.hud.promote} (Shift+Tab)`}
          testId="ctx-promote"
          onClick={() => {
            close();
            promoteNode(node.id);
          }}
        />
      ) : null}
      <Row
        icon="pin"
        label={node.pinned === true ? S.layout.unpin : S.layout.pin}
        testId="ctx-pin"
        current={node.pinned === true}
        onClick={() => {
          close();
          togglePinned(node.id);
        }}
      />
      <div className="nmenu-sep" role="separator" />
      <div className="nmenu-cap">{t("Contorno", "Contour", "Contorno", "Contour", "Kontur")}</div>
      <button
        type="button"
        role="menuitemcheckbox"
        aria-checked={contourDescendants}
        className={`nmenu-item nmenu-check${contourDescendants ? " is-checked" : ""}`}
        data-testid="ctx-group-contour-descendants"
        title={t(
          "Incluir también todos los hijos y nietos de lo seleccionado",
          "Also include every child and grandchild of the selection",
          "Incluir também todos os filhos e netos da seleção",
          "Inclure aussi tous les enfants et petits-enfants de la sélection",
          "Auch alle Kinder und Enkel der Auswahl einschließen",
        )}
        onClick={() => setContourDescendants((v) => !v)}
      >
        <span className="nmenu-item-ico" aria-hidden="true">
          <span className={`nmenu-check-box${contourDescendants ? " is-on" : ""}`}>
            {contourDescendants ? <Icon name="check" size={12} /> : null}
          </span>
        </span>
        <span className="nmenu-item-label">{t("Incluir descendientes", "Include descendants", "Incluir descendentes", "Inclure les descendants", "Nachfahren einschließen")}</span>
      </button>
      <Row
        icon="outline"
        label={t("Crear contorno", "Create contour", "Criar contorno", "Créer un contour", "Kontur erstellen")}
        testId="ctx-group-contour"
        onClick={() => {
          const ok = groupContour(contourDescendants);
          close();
          if (ok) notify(S.staging.grouped);
        }}
      />
    </>
  );


  /* SmartArt y Tablero de primer nivel: crear SIEMPRE un ítem hijo nuevo con
   * plantilla sembrada (en vivo, sin cerrar la galería al probar), o convertir
   * ESTE ítem como acción explícita aparte (galería modal clásica). */
  const openSmartGalleryEvent = (detail: { createChildOf?: string; nodeId?: string; layout?: SmartArtLayout }): void => {
    window.dispatchEvent(new CustomEvent("enr-smartart-gallery", { detail }));
  };
  const openTableroGalleryEvent = (detail: { createChildOf?: string; nodeId?: string; tipo?: TableroTipo }): void => {
    window.dispatchEvent(new CustomEvent("enr-tablero-gallery", { detail }));
  };

  const smartartContent = (
    <>
      <div className="nmenu-cap">{t("Ítem hijo nuevo", "New child item", "Item filho novo", "Nouvel élément enfant", "Neues Unterelement")}</div>
      <Row
        icon="template"
        label={t("SmartArt nuevo (elegir en galería)…", "New SmartArt (choose in gallery)…", "Novo SmartArt (escolher na galeria)…", "Nouveau SmartArt (choisir dans la galerie)…", "Neues SmartArt (in Galerie wählen)…")}
        testId="ctx-smartart-new"
        onClick={() => {
          close();
          openSmartGalleryEvent({ createChildOf: node.id });
        }}
      />
      {SMART_ART_LAYOUTS.map((layout) => (
        <Row
          key={layout}
          icon="template"
          label={pick(SMART_ART_LABELS[layout], lang)}
          testId={`ctx-smartart-tpl-${layout}`}
          onClick={() => {
            close();
            openSmartGalleryEvent({ createChildOf: node.id, layout });
          }}
        />
      ))}
      <div className="nmenu-sep" role="separator" />
      <div className="nmenu-cap">{t("Convertir este ítem", "Convert this item", "Converter este item", "Convertir cet élément", "Dieses Element umwandeln")}</div>
      <Row
        icon="layout"
        label={
          node.smartArt
            ? t("Cambiar estructura de este ítem…", "Change this item's structure…", "Alterar estrutura deste item…", "Changer la structure de cet élément…", "Struktur dieses Elements ändern…")
            : t("Convertir en SmartArt…", "Convert to SmartArt…", "Converter em SmartArt…", "Convertir en SmartArt…", "In SmartArt umwandeln…")
        }
        testId="ctx-smartart-convert"
        onClick={() => {
          close();
          openSmartGalleryEvent({ nodeId: node.id });
        }}
      />
    </>
  );

  const tableroContent = (
    <>
      {node.tablero ? (
        <>
          <Row
            icon="pencil"
            label={t("Editar en el tablero", "Edit on the board", "Editar no painel", "Modifier sur le tableau", "Auf dem Board bearbeiten")}
            testId="ctx-tablero-edit-inline"
            onClick={() => {
              close();
              window.dispatchEvent(new CustomEvent("enr-tablero-inline-edit", { detail: { nodeId: node.id, toggle: true } }));
            }}
          />
          <div className="nmenu-sep" role="separator" />
        </>
      ) : null}
      <div className="nmenu-cap">{t("Ítem hijo nuevo", "New child item", "Item filho novo", "Nouvel élément enfant", "Neues Unterelement")}</div>
      <Row
        icon="table"
        label={t("Tablero nuevo (elegir en galería)…", "New board (choose in gallery)…", "Novo painel (escolher na galeria)…", "Nouveau tableau (choisir dans la galerie)…", "Neues Board (in Galerie wählen)…")}
        testId="ctx-tablero-new"
        onClick={() => {
          close();
          openTableroGalleryEvent({ createChildOf: node.id });
        }}
      />
      {TABLERO_TIPOS.map((tipo) => (
        <Row
          key={tipo}
          icon="table"
          label={tableroLabel(TABLERO_LABELS[tipo], lang)}
          testId={`ctx-tablero-tpl-${tipo}`}
          onClick={() => {
            close();
            openTableroGalleryEvent({ createChildOf: node.id, tipo });
          }}
        />
      ))}
      <div className="nmenu-sep" role="separator" />
      <div className="nmenu-cap">{t("Convertir este ítem", "Convert this item", "Converter este item", "Convertir cet élément", "Dieses Element umwandeln")}</div>
      <Row
        icon="table"
        label={
          node.tablero
            ? t("Cambiar receta de este tablero…", "Change this board's recipe…", "Alterar receita deste painel…", "Changer la recette de ce tableau…", "Rezept dieses Boards ändern…")
            : t("Convertir en tablero…", "Convert to board…", "Converter em painel…", "Convertir en tableau…", "In Board umwandeln…")
        }
        testId="ctx-tablero-convert"
        onClick={() => {
          close();
          openTableroGalleryEvent({ nodeId: node.id });
        }}
      />
    </>
  );

  const groupContent = (g: GroupId): JSX.Element => {
    if (g === "aspect") return aspectContent;
    if (g === "link") return linkContent;
    if (g === "effect") return effectContent;
    if (g === "content") return contentContent;
    if (g === "smartart") return smartartContent;
    if (g === "tablero") return tableroContent;
    return organizeContent;
  };

  /* ====================================================================== */
  /* Render                                                                 */
  /* ====================================================================== */

  const mainList = (
    <>
      <div className="nmenu-head" data-testid="ctx-head">
        <div className="nmenu-head-title" title={node.title}>
          {node.title}
        </div>
        <div className="nmenu-head-meta">
          <span className="nmenu-head-style">
            <FormatGlyph kind="style" value={node.style} theme={doc.theme} width={24} height={16} />
            <span>{S.inspector.styles[node.style]}</span>
          </span>
          {iconArtId ? (
            <span className={`nmenu-head-icon${iconArtCollectionOf(iconArtId) === "iso" ? " is-iso" : ""}`} data-testid="ctx-head-icon" title={iconArtName}>
              <IconArtGlyph id={iconArtId} />
            </span>
          ) : null}
          {node.color ? (
            <span
              className="nmenu-head-color"
              data-testid="ctx-head-color"
              title={node.color}
              style={{ background: node.color }}
            />
          ) : null}
        </div>
      </div>

      {actionRow("child", S.hud.child, "ctx-child", () => addChild(node.id))}
      {actionRow("image", S.picture.childAction, "ctx-child-image", () => pickImageChild(node.id))}
      {actionRow("sibling", S.hud.sibling, "ctx-sibling", () => addSibling(node.id), { disabled: isRoot })}

      {actionRow("pencil", S.hud.rename, "ctx-rename", () => beginRename(node.id))}
      {actionRow("copy", S.hud.duplicate, "ctx-duplicate", () => duplicateNode(node.id), { disabled: isRoot })}
      <Row
        icon="copy"
        label={S.clipboard.copySubtree}
        testId="ctx-copy-subtree"
        disabled={isRoot}
        onClick={() => {
          close();
          copySubtree(node.id);
        }}
      />
      <Row
        icon="child"
        label={S.clipboard.pasteSubtree}
        testId="ctx-paste-subtree"
        disabled={!hasClipboard}
        onClick={() => {
          close();
          pasteSubtree(node.id);
        }}
      />
      {node.task
        ? actionRow("check", S.tasks.editInPlace, "ctx-task-edit", onTaskRow, { current: true })
        : actionRow("task", S.tasks.add, "ctx-task", onTaskRow)}
      {node.href
        ? actionRow("external", `${S.marks.open}: ${node.href}`, "ctx-open-link", () =>
            openDialog({ kind: "link", href: node.href as string, title: node.title }),
          )
        : null}
      {node.mapFile ? (
        <>
          <Row
            icon="map"
            label={`${S.mapLink.contextOpen}: ${node.mapLabel || node.mapFile}`}
            testId="ctx-open-map"
            onClick={() => {
              close();
              void openLinkedMap(tab.id, node.id);
            }}
          />
          <Row
            icon="external"
            label={`${S.mapLink.openWindow}: ${node.mapLabel || node.mapFile}`}
            testId="ctx-open-map-window"
            onClick={() => {
              close();
              void openLinkedMap(tab.id, node.id, { newWindow: true });
            }}
          />
        </>
      ) : null}

      <div className="nmenu-sep" role="separator" />

      {GROUP_ORDER.map((g) => (
        <Row
          key={g}
          icon={groupIcon[g]}
          label={groupLabel[g]}
          value={groupValue[g]}
          testId={`ctx-group-${g}`}
          group={g}
          submenu
          expanded={openGroup === g}
          rowRef={(el) => {
            groupRowRefs.current[g] = el;
          }}
          onClick={(e) => openGroupFrom(g, e.detail === 0)}
          onPointerEnter={(e) => hoverOpenGroup(g, e)}
          onPointerLeave={cancelHoverTimer}
        />
      ))}

      <div className="nmenu-sep" role="separator" />
      {actionRow("trash", S.hud.delete, "ctx-delete", () => deleteNode(node.id), { danger: true, disabled: isRoot })}
    </>
  );

  const iconPicker = (
    <NodeIconPicker
      nodeId={node.id}
      current={iconArtId}
      onCatalog={() => setCatalogTick((n) => n + 1)}
    />
  );

  const pageTitle = iconOpen ? S.iconLib.section : openGroup ? groupLabel[openGroup] : "";

  return (
    <>
      <div
        className="ctx-backdrop"
        onPointerDown={close}
        onContextMenu={(e) => {
          e.preventDefault();
          close();
        }}
      />
      <div
        ref={menuRef}
        className={`ctx-menu nmenu${compact ? " nmenu-compact" : ""}${compact && openGroup ? " nmenu-subpage" : ""}`}
        role="menu"
        aria-label={node.title}
        data-testid="ctx-menu"
        data-nmenu-panel="main"
        data-node-id={node.id}
        data-mode={compact ? "sheet" : "flyout"}
        data-group={openGroup ?? undefined}
        data-icon-open={iconOpen ? "1" : undefined}
        style={{ left: pos?.left ?? menu.x, top: pos?.top ?? menu.y }}
      >
        {compact && openGroup ? (
          <>
            <div className="nmenu-subhead">
              <button
                type="button"
                role="menuitem"
                className="nmenu-back"
                data-testid="ctx-sub-back"
                aria-label={t("Volver", "Back", "Voltar", "Retour", "Zurück")}
                onClick={goBack}
              >
                <Icon name="chevronLeft" size={16} />
                <span>{pageTitle}</span>
              </button>
            </div>
            {iconOpen ? <div className="nmenu-iconpage" data-testid="ctx-page-icon">{iconPicker}</div> : groupContent(openGroup)}
          </>
        ) : (
          mainList
        )}
      </div>

      {!compact && openGroup ? (
        <NodeMenuSubmenu
          key={openGroup}
          anchor={groupRowRefs.current[openGroup]}
          testId={`ctx-sub-${openGroup}`}
          ariaLabel={groupLabel[openGroup]}
          className={`nmenu-sub-${openGroup}`}
          panelRef={subPanelRef(openGroup)}
          onSide={openGroup === "aspect" ? setAspectSide : undefined}
        >
          <div className="nmenu-cap nmenu-cap-top">{groupLabel[openGroup]}</div>
          {groupContent(openGroup)}
        </NodeMenuSubmenu>
      ) : null}
      {!compact && openGroup === "aspect" && iconOpen ? (
        <NodeMenuSubmenu
          anchor={iconRowRef.current}
          preferSide={aspectSide}
          testId="ctx-sub-icon"
          ariaLabel={S.iconLib.section}
          className="nmenu-sub-icon"
          panelRef={iconPanelRef}
        >
          <div className="nmenu-cap nmenu-cap-top">{S.iconLib.section}</div>
          {iconPicker}
        </NodeMenuSubmenu>
      ) : null}
    </>
  );
}
