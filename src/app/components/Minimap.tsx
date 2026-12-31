import { useMemo, useRef, type PointerEvent as ReactPointerEvent } from "react";import { MINIMAP_MARGIN, minimapBoundsOf, minimapNodesOf, minimapProjection, panForMinimapPoint, visibleRectInMinimap, visibleWorldRect, worldToMinimap } from "../../core/minimap";import { docToMap } from "../../core/model";import { activeTabOf, useApp, useStrings } from "../store";import { setTabViewport } from "../tabs";

/** Tamaño lógico del minimapa (px del viewBox); el CSS lo adapta al panel. */
export const MINIMAP_W = 232;
export const MINIMAP_H = 140;

export interface MinimapProps {
  /**
   * Pestaña cuyo mapa se muestra (vista dividida: cada Stage pasa la suya).
   * Sin prop usa la pestaña activa, como el resto del panel Esquema.
   */
  tabId?: string;
}

interface MinimapDot {
  id: string;
  parentId: string | null;
  color: string | null;
  isRoot: boolean;
  mx: number;
  my: number;
}

export function Minimap({ tabId }: MinimapProps = {}): JSX.Element | null {
  const S = useStrings();
  const tab = useApp(
    (s) =>
      (tabId ? s.tabs.find((t) => t.id === tabId) : undefined) ??
      activeTabOf({ tabs: s.tabs, activeTabId: s.activeTabId }),
  );
  const stageW = useApp((s) => s.stageW);
  const stageH = useApp((s) => s.stageH);
  const doc = tab.doc;
  const selectedId = tab.selectionId;

  const map = useMemo(() => docToMap(doc), [doc]);
  const nodes = useMemo(() => minimapNodesOf(map), [map]);
  const bounds = useMemo(() => minimapBoundsOf(map), [map]);
  const proj = useMemo(
    () => minimapProjection(bounds, { x: 0, y: 0, w: MINIMAP_W, h: MINIMAP_H }, MINIMAP_MARGIN),
    [bounds],
  );
  const projRef = useRef(proj);
  projRef.current = proj;

  const dots = useMemo<MinimapDot[]>(
    () =>
      nodes.map((n) => {
        const p = worldToMinimap(proj, n.x, n.y);
        return { id: n.id, parentId: n.parentId, color: n.color, isRoot: n.isRoot, mx: p.x, my: p.y };
      }),
    [nodes, proj],
  );
  const edges = useMemo(() => {
    const byId = new Map(dots.map((d) => [d.id, d]));
    const out: { id: string; x1: number; y1: number; x2: number; y2: number }[] = [];
    for (const d of dots) {
      const parent = d.parentId ? byId.get(d.parentId) : undefined;
      if (parent) out.push({ id: d.id, x1: parent.mx, y1: parent.my, x2: d.mx, y2: d.my });
    }
    return out;
  }, [dots]);
  const cam = useMemo(
    () => visibleRectInMinimap(proj, visibleWorldRect(stageW, stageH, tab.viewport)),
    [proj, stageW, stageH, tab.viewport],
  );

  const dragRef = useRef<number | null>(null);

  if (nodes.length === 0) return null;

  /** Coordenadas del puntero en el viewBox del SVG (independiente del tamaño CSS). */
  const viewPointOf = (e: ReactPointerEvent<SVGSVGElement>): { x: number; y: number } => {
    const el = e.currentTarget;
    const rect = el.getBoundingClientRect();
    const left = rect.left + (el.clientLeft || 0);
    const top = rect.top + (el.clientTop || 0);
    const w = el.clientWidth || rect.width;
    const h = el.clientHeight || rect.height;
    const mx = w > 0 ? ((e.clientX - left) / w) * MINIMAP_W : MINIMAP_W / 2;
    const my = h > 0 ? ((e.clientY - top) / h) * MINIMAP_H : MINIMAP_H / 2;
    return {
      x: Math.min(MINIMAP_W, Math.max(0, mx)),
      y: Math.min(MINIMAP_H, Math.max(0, my)),
    };
  };

  /** Centra en el escenario el punto del minimapa, sobre la pestaña mostrada. */
  const panToMinimapPoint = (mx: number, my: number): void => {
    const st = useApp.getState();
    const cur =
      (tabId ? st.tabs.find((t) => t.id === tabId) : undefined) ??
      activeTabOf({ tabs: st.tabs, activeTabId: st.activeTabId });
    const pan = panForMinimapPoint(projRef.current, cur.viewport.zoom, mx, my);
    if (cur.id === st.activeTabId) {
      st.setPan(pan.panX, pan.panY);
      return;
    }
    // Vista dividida: el panel muestra una pestaña que no es la activa; se
    // mueve SÓLO la cámara de esa pestaña (misma operación pura que setPan).
    const next = setTabViewport({ tabs: st.tabs, activeTabId: st.activeTabId }, cur.id, {
      panX: pan.panX,
      panY: pan.panY,
      fitPending: false,
    });
    if (next.tabs !== st.tabs) useApp.setState({ tabs: next.tabs });
  };

  const onPointerDown = (e: ReactPointerEvent<SVGSVGElement>): void => {
    if (e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    dragRef.current = e.pointerId;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Sin captura el arrastre sigue mientras el puntero esté sobre el minimapa.
    }
    const p = viewPointOf(e);
    panToMinimapPoint(p.x, p.y);
  };

  const onPointerMove = (e: ReactPointerEvent<SVGSVGElement>): void => {
    if (dragRef.current !== e.pointerId) return;
    e.preventDefault();
    const p = viewPointOf(e);
    panToMinimapPoint(p.x, p.y);
  };

  const endDrag = (e: ReactPointerEvent<SVGSVGElement>): void => {
    if (dragRef.current !== e.pointerId) return;
    dragRef.current = null;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // El puntero ya no estaba capturado.
    }
  };

  return (
    <div className="minimap" data-testid="minimap">
      <div className="minimap-head">
        <span className="minimap-title">{S.minimap.title}</span>
      </div>
      <svg
        className="minimap-view"
        data-testid="minimap-view"
        viewBox={`0 0 ${MINIMAP_W} ${MINIMAP_H}`}
        width={MINIMAP_W}
        height={MINIMAP_H}
        role="img"
        aria-label={`${S.minimap.title}: ${S.minimap.hint}`}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onLostPointerCapture={() => {
          dragRef.current = null;
        }}
      >
        <g className="minimap-edges" aria-hidden="true">
          {edges.map((ed) => (
            <line key={ed.id} x1={ed.x1} y1={ed.y1} x2={ed.x2} y2={ed.y2} />
          ))}
        </g>
        <g className="minimap-nodes" aria-hidden="true">
          {dots.map((d) => (
            <circle
              key={d.id}
              cx={d.mx}
              cy={d.my}
              r={d.isRoot ? 4.4 : d.id === selectedId ? 3.4 : 2.6}
              className={`minimap-dot${d.isRoot ? " is-root" : ""}${d.id === selectedId ? " is-selected" : ""}`}
              style={d.color ? { fill: d.color } : undefined}
            />
          ))}
        </g>
        {cam.w > 0.5 && cam.h > 0.5 ? (
          <rect
            className="minimap-cam"
            x={cam.x}
            y={cam.y}
            width={cam.w}
            height={cam.h}
            rx={2}
            aria-hidden="true"
          />
        ) : null}
      </svg>
      <p className="minimap-hint" title={S.minimap.hint}>
        {S.minimap.hint}
      </p>
    </div>
  );
}
