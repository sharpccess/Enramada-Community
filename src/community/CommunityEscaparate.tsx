import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { EnramadaDoc } from "../app/doc";
import { docToMap, hiddenNodeIds, orderedNodes, rootOf, type EnramadaNode } from "../core/model";
import { nodePriceLabel } from "../core/priceText";
import { EnramadaRenderer, enramadaFocusCamera, enramadaThemeOf, type EnramadaCamera } from "../core/render";
import { useApp } from "../app/store";
import { parseDoc } from "../app/doc";
import { loadCommunityMap } from "./communityApi";
import "../app/escaparate.css";

const CURSOR_HIDE_MS = 3000;
const CURSOR_HIDDEN_CLASS = "enr-showcase-cursor-hidden";
const SHOWCASE_LIVE_CLASS = "enr-showcase-live";
const SHOWCASE_STARTED_CLASS = "enr-showcase-started";
const WORLD_W = 1600;
const WORLD_H = 900;

type WakeSentinel = {
  released?: boolean;
  release?: () => Promise<void> | void;
  addEventListener?: (type: string, listener: () => void) => void;
};
type WakeLockLike = { request?: (type: "screen") => Promise<WakeSentinel> };

function fsElement(): Element | null {
  try {
    return document.fullscreenElement ?? null;
  } catch {
    return null;
  }
}

function requestFullscreen(): void {
  try {
    const el = document.documentElement;
    if (!el || fsElement() || typeof el.requestFullscreen !== "function") return;
    const p = el.requestFullscreen();
    if (p && typeof p.catch === "function") p.catch(() => {});
  } catch {
    /* sin Fullscreen API o denegada */
  }
}

async function exitFullscreen(): Promise<void> {
  try {
    if (!fsElement() || typeof document.exitFullscreen !== "function") return;
    await document.exitFullscreen();
  } catch {
    /* sin pantalla completa activa */
  }
}

function prefersReducedMotion(): boolean {
  try {
    return typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  } catch {
    return false;
  }
}

function holdMsFor(node: EnramadaNode | null | undefined): number {
  const len = (node?.title?.length ?? 0) + (node?.note?.length ?? 0);
  return Math.max(3400, Math.min(9000, 2800 + len * 35));
}

function easeInOutCubic(t: number): number {
  const u = Math.min(1, Math.max(0, t));
  return u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
}

function CommunityKioskPlayer({ doc }: { doc: EnramadaDoc }): JSX.Element {
  const map = useMemo(() => docToMap(doc), [doc]);
  const nodes = useMemo(() => {
    const hidden = hiddenNodeIds(map);
    return orderedNodes(map).filter((n) => !hidden.has(n.id));
  }, [map]);
  const root = useMemo(() => rootOf(map), [map]);
  const [index, setIndex] = useState(0);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const indexRef = useRef(0);
  const lang = useApp((s) => s.lang);

  useEffect(() => {
    const cv = canvasRef.current;
    if (!cv) return undefined;
    const reduced = prefersReducedMotion();
    const st = useApp.getState();
    const engine = new EnramadaRenderer(map, {
      nowMs: performance.now(),
      reducedMotion: reduced,
      perfContext: "view",
      perfProfile: st.perfProfile === "high" ? "high" : "auto",
      life: st.life,
      effectsMode: "open",
      smartArtMotion: true,
      crispText: true,
      disableLayers: true,
      lang,
    });
    let alive = true;
    let raf = 0;
    let lastW = 0;
    let lastH = 0;
    let nextAt = 0;
    const first = nodes[0] ?? root;
    const firstCam: EnramadaCamera = first
      ? enramadaFocusCamera(first, first.id === root?.id, window.innerWidth || 1280, window.innerHeight || 720, WORLD_W, WORLD_H)
      : { x: WORLD_W / 2, y: WORLD_H / 2, zoom: 1 };
    const cam = {
      cur: firstCam,
      from: { ...firstCam },
      to: { ...firstCam },
      t0: 0,
      dur: 0,
      nodeId: first?.id ?? "",
    };
    indexRef.current = 0;
    setIndex(0);
    nextAt = performance.now() + holdMsFor(first);

    const frame = (now: number): void => {
      if (!alive) return;
      const w = Math.max(2, window.innerWidth || 1280);
      const h = Math.max(2, window.innerHeight || 720);
      const dpr = Math.min(2, Math.max(1, window.devicePixelRatio || 1));
      const pw = Math.round(w * dpr);
      const ph = Math.round(h * dpr);
      if (cv.width !== pw || cv.height !== ph) {
        cv.width = pw;
        cv.height = ph;
      }
      if (nodes.length > 0) {
        if (nextAt <= 0) nextAt = now + holdMsFor(nodes[indexRef.current]);
        if (now >= nextAt) {
          indexRef.current = (indexRef.current + 1) % nodes.length;
          setIndex(indexRef.current);
          nextAt = now + holdMsFor(nodes[indexRef.current]);
        }
      }
      const node = nodes.length > 0 ? nodes[Math.min(indexRef.current, nodes.length - 1)] : root;
      if (node) {
        const resized = w !== lastW || h !== lastH;
        if (cam.nodeId !== node.id || resized) {
          const tgt = enramadaFocusCamera(node, node.id === root?.id, w, h, WORLD_W, WORLD_H);
          if (resized && cam.nodeId === node.id) {
            cam.cur = tgt;
            cam.from = { ...tgt };
            cam.to = { ...tgt };
            cam.dur = 0;
          } else {
            cam.from = { ...cam.cur };
            cam.to = tgt;
            cam.t0 = now;
            cam.dur = reduced ? 0 : 1050;
          }
          cam.nodeId = node.id;
        }
        if (cam.dur > 0 && now < cam.t0 + cam.dur) {
          const u = easeInOutCubic((now - cam.t0) / cam.dur);
          cam.cur = {
            x: cam.from.x + (cam.to.x - cam.from.x) * u,
            y: cam.from.y + (cam.to.y - cam.from.y) * u,
            zoom: cam.from.zoom + (cam.to.zoom - cam.from.zoom) * u,
          };
        } else {
          cam.cur = { ...cam.to };
        }
      }
      lastW = w;
      lastH = h;
      const ctx = cv.getContext("2d");
      if (ctx) {
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, cv.width, cv.height);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        engine.step(now, null);
        engine.draw(ctx, {
          width: w,
          height: h,
          nowMs: now,
          camera: cam.cur,
          worldW: WORLD_W,
          worldH: WORLD_H,
          focusId: node?.id ?? null,
          dimOthers: false,
          drawBackdrop: true,
          pointer: null,
          selectedId: null,
          lang,
        });
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => {
      alive = false;
      cancelAnimationFrame(raf);
      try {
        engine.dispose();
      } catch {
        /* sin renderer */
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, nodes, root]);

  const current = nodes.length > 0 ? nodes[Math.min(index, nodes.length - 1)] : root;
  const price = nodePriceLabel(current, lang);
  const pictureSrc = current?.picture?.src || current?.image || "";
  const noteTrim = (current?.note || "").trim();
  const accent = enramadaThemeOf(doc.theme)?.accent || "#f0b35e";

  return (
    <div className="cm-esc-player" data-testid="community-showcase-player" data-esc-index={index} data-esc-total={nodes.length}>
      <canvas ref={canvasRef} className="cm-esc-canvas" data-testid="community-showcase-canvas" aria-hidden="true" />
      {current ? (
        <div className="cm-esc-caption" data-testid="community-showcase-caption" style={{ ["--cm-esc-accent" as string]: accent }}>
          {pictureSrc ? <img className="cm-esc-caption-img" src={pictureSrc} alt="" data-testid="community-showcase-image" /> : null}
          <div className="cm-esc-caption-text">
            <p className="cm-esc-caption-title" data-testid="community-showcase-title">{current.title}</p>
            {price ? <p className="cm-esc-caption-price" data-testid="community-showcase-price">{price}</p> : null}
            {noteTrim && noteTrim !== price ? <p className="cm-esc-caption-note" data-testid="community-showcase-note">{noteTrim}</p> : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}

export function CommunityEscaparate({ id }: { id: string }): JSX.Element {
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [doc, setDoc] = useState<EnramadaDoc | null>(null);
  const [title, setTitle] = useState("");
  const [started, setStarted] = useState(false);
  const startedRef = useRef(false);
  const wasFullscreenRef = useRef(false);
  const cursorTimerRef = useRef(0);
  const wakeRef = useRef<WakeSentinel | null>(null);

  const releaseWake = useCallback((): void => {
    const s = wakeRef.current;
    wakeRef.current = null;
    try {
      void s?.release?.();
    } catch {
      /* sin Wake Lock */
    }
  }, []);

  const acquireWake = useCallback(async (): Promise<void> => {
    if (!startedRef.current) return;
    try {
      const wl = (navigator as Navigator & { wakeLock?: WakeLockLike }).wakeLock;
      if (!wl || typeof wl.request !== "function") return;
      const existing = wakeRef.current;
      if (existing && !existing.released) return;
      const sentinel = await wl.request("screen");
      if (!startedRef.current) {
        try {
          await sentinel?.release?.();
        } catch {
          /* ignorar */
        }
        return;
      }
      wakeRef.current = sentinel;
      sentinel?.addEventListener?.("release", () => {
        if (wakeRef.current === sentinel) wakeRef.current = null;
      });
    } catch {
      /* Wake Lock no soportado o denegado: seguir sin error */
    }
  }, []);

  const stop = useCallback((): void => {
    if (!startedRef.current) return;
    startedRef.current = false;
    wasFullscreenRef.current = false;
    setStarted(false);
  }, []);

  useEffect(() => {
    let alive = true;
    setStatus("loading");
    setDoc(null);
    void (async () => {
      try {
        const loaded = await loadCommunityMap(id);
        const parsed = parseDoc(loaded.content);
        if (!alive) return;
        setDoc(parsed);
        setTitle(loaded.title || parsed.meta.title || "Mapa");
        setStatus("ready");
      } catch {
        if (alive) setStatus("error");
      }
    })();
    return () => {
      alive = false;
    };
  }, [id]);

  const start = useCallback((): void => {
    if (startedRef.current || status !== "ready" || !doc) return;
    requestFullscreen();
    startedRef.current = true;
    setStarted(true);
  }, [status, doc]);

  useEffect(() => {
    const onFs = (): void => {
      const el = fsElement();
      if (el) {
        wasFullscreenRef.current = true;
        return;
      }
      if (startedRef.current && wasFullscreenRef.current) {
        wasFullscreenRef.current = false;
        stop();
      }
    };
    document.addEventListener("fullscreenchange", onFs);
    return () => document.removeEventListener("fullscreenchange", onFs);
  }, [stop]);

  useEffect(() => {
    if (!started) return undefined;
    const onKey = (e: KeyboardEvent): void => {
      if (!startedRef.current) return;
      if (e.key === "Escape" || e.key === "Esc") {
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();
        stop();
        void exitFullscreen();
        return;
      }
      e.stopPropagation();
      e.stopImmediatePropagation();
    };
    window.addEventListener("keydown", onKey, true);
    window.addEventListener("keyup", onKey, true);
    return () => {
      window.removeEventListener("keydown", onKey, true);
      window.removeEventListener("keyup", onKey, true);
    };
  }, [started, stop]);

  useEffect(() => {
    if (!started) return undefined;
    const rootEl = document.documentElement;
    const clear = (): void => {
      if (cursorTimerRef.current) {
        window.clearTimeout(cursorTimerRef.current);
        cursorTimerRef.current = 0;
      }
    };
    const schedule = (): void => {
      clear();
      cursorTimerRef.current = window.setTimeout(() => {
        cursorTimerRef.current = 0;
        rootEl.classList.add(CURSOR_HIDDEN_CLASS);
      }, CURSOR_HIDE_MS);
    };
    const onMove = (): void => {
      rootEl.classList.remove(CURSOR_HIDDEN_CLASS);
      schedule();
    };
    rootEl.classList.add(SHOWCASE_LIVE_CLASS);
    rootEl.classList.add(SHOWCASE_STARTED_CLASS);
    onMove();
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("pointerdown", onMove, { passive: true });
    window.addEventListener("mousemove", onMove, { passive: true });
    window.addEventListener("touchstart", onMove, { passive: true });
    return () => {
      clear();
      rootEl.classList.remove(CURSOR_HIDDEN_CLASS, SHOWCASE_LIVE_CLASS, SHOWCASE_STARTED_CLASS);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerdown", onMove);
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("touchstart", onMove);
    };
  }, [started]);

  useEffect(() => {
    if (!started) return undefined;
    void acquireWake();
    const onVisibility = (): void => {
      if (document.visibilityState === "visible") void acquireWake();
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      releaseWake();
    };
  }, [started, acquireWake, releaseWake]);

  useEffect(
    () => () => {
      startedRef.current = false;
      try {
        wakeRef.current?.release?.();
      } catch {
        /* sin Wake Lock */
      }
      wakeRef.current = null;
      void exitFullscreen();
      try {
        document.documentElement.classList.remove(CURSOR_HIDDEN_CLASS, SHOWCASE_LIVE_CLASS, SHOWCASE_STARTED_CLASS);
      } catch {
        /* sin DOM */
      }
    },
    [],
  );

  if (!started) {
    return (
      <div className="enr-showcase enr-showcase-start" data-testid="escaparate" data-showcase-id={id} data-showcase-state={status}>
        <div className="enr-showcase-card" data-testid="escaparate-minimal">
          <span className="enr-showcase-brand">Enramada Community</span>
          <span className="enr-showcase-kicker">Modo escaparate</span>
          <h1 className="enr-showcase-title">{title || "Mapa"}</h1>
          {status === "error" ? (
            <>
              <p className="enr-showcase-error" role="alert">
                No se pudo cargar el mapa. Revisa la conexión e inténtalo de nuevo.
              </p>
              <button type="button" className="enr-showcase-start-btn" data-testid="escaparate-start" onClick={() => window.location.reload()}>
                ▶ Reintentar
              </button>
            </>
          ) : (
            <button type="button" className="enr-showcase-start-btn" data-testid="escaparate-start" disabled={status !== "ready"} onClick={start}>
              {status === "ready" ? "▶ Iniciar escaparate" : "Preparando escaparate…"}
            </button>
          )}
          <p className="enr-showcase-hint">Pantalla completa en bucle. Pulsa Esc para salir.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="enr-showcase enr-showcase-live" data-testid="escaparate-live" data-showcase-id={id} data-showcase-state="live" data-showcase-signature="0">
      {doc ? <CommunityKioskPlayer doc={doc} /> : null}
    </div>
  );
}

export default CommunityEscaparate;
