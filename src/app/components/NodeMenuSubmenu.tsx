import { useLayoutEffect, useRef, useState, type MutableRefObject, type ReactNode } from "react";

export type SubmenuSide = "right" | "left";

/** Margen mínimo al borde del viewport (px). */
const EDGE = 8;
/** Separación entre el ancla y el panel (px). Las filas van inset 6 px dentro
 * del panel principal, así que 8 px deja 2 px de aire entre paneles. */
const GAP = 8;

export interface NodeMenuSubmenuProps {
  /** Fila que abrió el submenú (se lee su rect en vivo). */
  anchor: HTMLElement | null;
  /** Lado preferido; si no cabe se prueba el contrario y luego se clampa. */
  preferSide?: SubmenuSide;
  /** Lado realmente usado tras colocar (para encadenar el siguiente nivel). */
  onSide?: (side: SubmenuSide) => void;
  testId: string;
  ariaLabel: string;
  className?: string;
  /** Ref externa al panel (para enfocar su primer ítem desde el menú padre). */
  panelRef?: MutableRefObject<HTMLDivElement | null>;
  children: ReactNode;
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.min(Math.max(lo, v), Math.max(lo, hi));
}

/** Ítems interactivos habilitados y visibles de un panel de menú. */
export function menuItemsOf(panel: ParentNode | null): HTMLElement[] {
  if (!panel) return [];
  return Array.from(
    panel.querySelectorAll<HTMLElement>(
      '[role="menuitem"]:not([disabled]), [role="menuitemradio"]:not([disabled]), [role="menuitemcheckbox"]:not([disabled])',
    ),
  ).filter((el) => el.getClientRects().length > 0);
}

/** Enfoca el primer ítem habilitado del panel; `false` si no hay ninguno. */
export function focusFirstMenuItem(panel: ParentNode | null): boolean {
  const first = menuItemsOf(panel)[0] ?? null;
  if (!first) return false;
  first.focus({ preventScroll: false });
  return true;
}

export function NodeMenuSubmenu({
  anchor,
  preferSide = "right",
  onSide,
  testId,
  ariaLabel,
  className,
  panelRef,
  children,
}: NodeMenuSubmenuProps): JSX.Element {
  const innerRef = useRef<HTMLDivElement | null>(null);
  const [pos, setPos] = useState<{ left: number; top: number; side: SubmenuSide } | null>(null);
  const onSideRef = useRef(onSide);
  onSideRef.current = onSide;
  const replacedSideRef = useRef<SubmenuSide | null>(null);
  /** Última posición aplicada: evita llamar a setPos (setState) si no cambia. */
  const posRef = useRef<{ left: number; top: number; side: SubmenuSide } | null>(null);

  const setRef = (el: HTMLDivElement | null): void => {
    innerRef.current = el;
    if (panelRef) panelRef.current = el;
  };

  /* Recoloca tras cada render (sin deps): el tamaño del panel puede cambiar
   * al cargar la galería de iconos, al filtrar o al cambiar de idioma. Sólo
   * actualiza el estado si la posición cambió de verdad (> 0.5 px). */
  useLayoutEffect(() => {
    const el = innerRef.current;
    if (!el || !anchor) return;
    const place = (): void => {
      const cur = innerRef.current;
      if (!cur || !anchor.isConnected) return;
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const a = anchor.getBoundingClientRect();
      /* offsetWidth/Height: tamaño real sin la escala/traslación de la animación. */
      const w = cur.offsetWidth;
      const h = cur.offsetHeight;
      /* Horizontal: lado preferido → contrario → clamp al viewport. */
      let side: SubmenuSide = preferSide;
      let left: number;
      if (preferSide === "right") {
        if (a.right + GAP + w <= vw - EDGE) {
          left = a.right + GAP;
          side = "right";
        } else if (a.left - GAP - w >= EDGE) {
          left = a.left - GAP - w;
          side = "left";
        } else {
          left = clamp(a.right + GAP, EDGE, Math.max(EDGE, vw - w - EDGE));
        }
      } else if (a.left - GAP - w >= EDGE) {
        left = a.left - GAP - w;
        side = "left";
      } else if (a.right + GAP + w <= vw - EDGE) {
        left = a.right + GAP;
        side = "right";
      } else {
        left = clamp(a.left - GAP - w, EDGE, Math.max(EDGE, vw - w - EDGE));
      }
      left = clamp(left, EDGE, Math.max(EDGE, vw - w - EDGE));
      /* Vertical: alineado con la fila, clamp dentro del viewport. */
      const top = clamp(a.top - 6, EDGE, Math.max(EDGE, vh - h - EDGE));
      /* Sólo se llama a setPos si la posición cambia de verdad (> 0.5 px):
       * llamar a setState en cada render/ResizeObserver con el mismo valor
       * puede encadenar renders anidados ("Maximum update depth exceeded"). */
      const next = { left: Math.round(left * 10) / 10, top: Math.round(top * 10) / 10, side };
      const prev = posRef.current;
      if (
        !prev ||
        prev.side !== next.side ||
        Math.abs(prev.left - next.left) >= 0.5 ||
        Math.abs(prev.top - next.top) >= 0.5
      ) {
        posRef.current = next;
        setPos(next);
      }
      if (replacedSideRef.current !== side) {
        replacedSideRef.current = side;
        onSideRef.current?.(side);
      }
    };
    place();
    window.addEventListener("resize", place);
    /* La galería de iconos crece/encoge al cargar el catálogo o filtrar: se
     * recoloca sola cuando cambia el tamaño del panel. */
    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== "undefined") {
      ro = new ResizeObserver(() => place());
      ro.observe(el);
    }
    return () => {
      window.removeEventListener("resize", place);
      if (ro) ro.disconnect();
    };
  });

  return (
    <div
      ref={setRef}
      className={`nmenu nmenu-sub${className ? ` ${className}` : ""}`}
      role="menu"
      aria-label={ariaLabel}
      data-testid={testId}
      data-nmenu-panel="sub"
      data-side={pos?.side}
      style={{ left: pos?.left ?? 0, top: pos?.top ?? 0, visibility: pos ? undefined : "hidden" }}
    >
      {children}
    </div>
  );
}
