/**
 * Runtime vivo del SmartArt físico (registro por renderer, no persistente).
 *
 * Mantiene una simulación por nodo con layout físico (`cycle` | `org`),
 * asienta hacia la escena canónica y conserva la última escena para dibujar.
 * Sin timers propios: el renderer llama `step(nowMs)` y `sync(map, reduced)`.
 *
 * Reflujo con identidad: al reordenar ítems (misma cantidad y estructura) o al
 * añadir/quitar/cambiar layout o tamaño, cada ítem arranca en el centro que
 * tenía (emparejando por `text`+`sub`, con fallback por índice) y anima hasta
 * la escena canónica nueva. Editar solo el texto de un ítem no reinicia nada.
 * La física final converge EXACTAMENTE a `settleSmartArtScene`.
 */
import { smartArtSize, type SmartArt, type SmartArtRect } from "./smartArt";
import { cleanEnramadaBoxHeight, enramadaScaledBoxSize, ENRAMADA_MIN_SMARTART_BOX_HEIGHT } from "./model";
import {
  createSmartArtSim,
  isSmartArtPhysicsLayout,
  settleSmartArtScene,
  smartArtContentBox,
  type SmartArtBox,
  type SmartArtPhysicsLayout,
  type SmartArtScene,
  type SmartArtSim,
} from "./smartArtPhysics";
import { mapSmartArtPrevRectsByKeys, smartArtItemKeys, smartArtKeysReordered } from "./smartArtEdit";

interface LiveNodeLike {
  id: string;
  parentId?: string | null;
  smartArt?: SmartArt;
  /** Ancho de caja override (88..720); ausente = tamaño propio del SmartArt. */
  boxWidth?: number;
  /** Alto de caja override (100..1000); ausente = alto propio/por aspecto. */
  boxHeight?: number;
}

interface LiveMapLike {
  nodes: LiveNodeLike[];
}

type Phase = "running" | "aligning" | "settled";

interface Entry {
  nodeId: string;
  layout: SmartArtPhysicsLayout;
  count: number;
  box: SmartArtBox;
  sig: string;
  /** Claves de identidad (`text`+`sub`) de los ítems con los que se creó la entrada. */
  keys: string[];
  /** Firma barata de `keys` para saltar el emparejamiento si nada cambió. */
  keysSig: string;
  sim: SmartArtSim | null;
  target: SmartArtScene;
  scene: SmartArtScene;
  phase: Phase;
  acc: number;
  lastStepMs: number | null;
  alignFrom: SmartArtScene | null;
  alignStart: number;
  frozen: boolean;
  /** Ítem sujeto al puntero ahora mismo (la simulación sigue viva alrededor). */
  dragIndex: number | null;
}

const TICK_MS = 1000 / 60;
const MAX_TICKS_PER_STEP = 4;
const ALIGN_MS = 160;

function maxCenterDiff(a: SmartArtScene, b: SmartArtScene): number {
  let max = 0;
  const n = Math.min(a.rects.length, b.rects.length);
  for (let i = 0; i < n; i++) {
    const ra = a.rects[i];
    const rb = b.rects[i];
    const d = Math.hypot(ra.x + ra.w / 2 - (rb.x + rb.w / 2), ra.y + ra.h / 2 - (rb.y + rb.h / 2));
    if (d > max) max = d;
  }
  return max;
}

function lerpScene(from: SmartArtScene, to: SmartArtScene, u: number): SmartArtScene {
  const e = 1 - Math.pow(1 - Math.max(0, Math.min(1, u)), 3);
  const rects: SmartArtRect[] = to.rects.map((tb, i) => {
    const fb = from.rects[i] ?? tb;
    return {
      x: fb.x + (tb.x - fb.x) * e,
      y: fb.y + (tb.y - fb.y) * e,
      w: fb.w + (tb.w - fb.w) * e,
      h: fb.h + (tb.h - fb.h) * e,
    };
  });
  const out: SmartArtScene = { layout: to.layout, rects, links: to.links, settled: false };
  if (to.busY != null) {
    const fb = from.busY ?? to.busY;
    out.busY = fb + (to.busY - fb) * e;
  }
  return out;
}

export class SmartArtLiveRuntime {
  private entries = new Map<string, Entry>();
  /** Nodos congelados explícitamente (sobrevive a reinicios/ausencias de entrada). */
  private frozenIds = new Set<string>();

  /** Sincroniza simulaciones con el mapa (crea/re-targeta/elimina). */
  sync(map: LiveMapLike, reduced: boolean): void {
    if (reduced) {
      if (this.entries.size > 0) this.entries.clear();
      /* Un nodo congelado que ya no está en el mapa (o dejó de ser físico) no
       * debe dejar marca colgada; uno aún presente la conserva mientras dure
       * su edición en línea (sin entradas ni frames con reduced). */
      if (this.frozenIds.size > 0) {
        const present = new Set<string>();
        for (const node of map.nodes) {
          if (node.smartArt && isSmartArtPhysicsLayout(node.smartArt.layout)) present.add(node.id);
        }
        for (const id of [...this.frozenIds]) {
          if (!present.has(id)) this.frozenIds.delete(id);
        }
      }
      return;
    }
    const seen = new Set<string>();
    const root = map.nodes.find((n) => n.parentId === null) ?? map.nodes[0] ?? null;
    for (const node of map.nodes) {
      const art = node.smartArt;
      if (!art || !isSmartArtPhysicsLayout(art.layout)) continue;
      const layout = art.layout;
      const items = Array.isArray(art.items) ? art.items : [];
      const count = Math.min(8, Math.max(0, items.length));
      if (count < 1) continue;
      seen.add(node.id);
      const isRoot = node === root;
      const baseSz = smartArtSize(art, isRoot);
      /* Misma caja que `enramadaNodeBox`: con `boxWidth` el ancho se fija (y el
       * alto se deriva por aspecto); con `boxHeight` el alto queda fijo. */
      const scaled = enramadaScaledBoxSize(baseSz.w, baseSz.h, node.boxWidth, 100);
      const w = scaled.w;
      const h = cleanEnramadaBoxHeight(node.boxHeight, ENRAMADA_MIN_SMARTART_BOX_HEIGHT) ?? scaled.h;
      const box = smartArtContentBox(w, h);
      const sig = `${layout}|${w}x${h}|${count}`;
      const keys = smartArtItemKeys(items, count);
      const keysSig = keys.join("\u0001");
      const prev = this.entries.get(node.id);
      if (prev && prev.sig === sig) {
        if (prev.keysSig === keysSig) continue;
        if (!smartArtKeysReordered(prev.keys, keys)) {
          /* Mismo orden y estructura: editar solo texto/sub no reinicia la física. */
          prev.keys = keys;
          prev.keysSig = keysSig;
          continue;
        }
        /* Reordenación con identidad visual: cada ítem conserva su centro previo
         * (emparejado por text+sub) y anima hasta la escena canónica nueva. */
        this.start(node.id, layout, count, box, sig, keys, keysSig, mapSmartArtPrevRectsByKeys(prev.keys, keys, prev.scene.rects));
        continue;
      }
      this.start(
        node.id,
        layout,
        count,
        box,
        sig,
        keys,
        keysSig,
        prev ? mapSmartArtPrevRectsByKeys(prev.keys, keys, prev.scene.rects) : null,
      );
    }
    for (const id of [...this.entries.keys()]) {
      if (!seen.has(id)) this.entries.delete(id);
    }
    for (const id of [...this.frozenIds]) {
      if (!seen.has(id)) this.frozenIds.delete(id);
    }
  }

  private start(
    nodeId: string,
    layout: SmartArtPhysicsLayout,
    count: number,
    box: SmartArtBox,
    sig: string,
    keys: string[],
    keysSig: string,
    prevRects: Array<SmartArtRect | undefined> | null,
  ): void {
    const target = settleSmartArtScene(layout, count, box);
    const sim = createSmartArtSim(layout, count, box, {
      prevRects: (prevRects ?? null) as unknown as SmartArtRect[] | null,
      ...(prevRects ? {} : { kick: 10 }),
    });
    this.entries.set(nodeId, {
      nodeId,
      layout,
      count,
      box,
      sig,
      keys,
      keysSig,
      sim,
      target,
      scene: sim.scene(),
      phase: "running",
      acc: 0,
      lastStepMs: null,
      alignFrom: null,
      alignStart: 0,
      frozen: this.frozenIds.has(nodeId),
      dragIndex: null,
    });
  }

  /**
   * Sujeta un ítem al centro local (x,y) mientras se arrastra. Nace una
   * simulación viva desde la escena actual si no había una en curso; los
   * demás ítems reaccionan (colisión, enlaces, anclas).
   */
  drag(nodeId: string, index: number, x: number, y: number): boolean {
    const e = this.entries.get(nodeId);
    if (!e || e.frozen) return false;
    if (!Number.isFinite(x) || !Number.isFinite(y)) return false;
    if (!Number.isInteger(index) || index < 0 || index >= e.count) return false;
    if (e.dragIndex === null || !e.sim) {
      const prevRects = e.scene.rects.map((r) => ({ x: r.x, y: r.y, w: r.w, h: r.h }));
      const sim = createSmartArtSim(e.layout, e.count, e.box, { prevRects });
      e.sim = sim;
      e.alignFrom = null;
      e.phase = "running";
      e.acc = 0;
      e.lastStepMs = null;
      e.dragIndex = index;
    }
    e.sim.setPin(index, x, y);
    /* Avance inmediato: el ítem sujeto queda bajo el puntero en el mismo
     * evento (sin esperar al siguiente frame) y el resto reacciona ya. */
    const st = e.sim.tick();
    e.scene = st.scene;
    return true;
  }

  /** Suelta el ítem sujeto: la simulación lo devuelve a su lugar con física. */
  releaseDrag(nodeId: string): boolean {
    const e = this.entries.get(nodeId);
    if (!e || e.dragIndex === null) return false;
    e.dragIndex = null;
    e.sim?.setPin(null);
    e.alignFrom = null;
    e.phase = "running";
    e.acc = 0;
    e.lastStepMs = null;
    return true;
  }

  /** Sacude el SmartArt con un impulso determinista (botón «Probar física»). */
  kick(nodeId: string, power = 1): boolean {
    const e = this.entries.get(nodeId);
    if (!e || e.frozen) return false;
    const k = Number.isFinite(power) ? Math.max(0.2, Math.min(2.5, power)) : 1;
    if (e.dragIndex !== null) e.sim?.setPin(null);
    e.dragIndex = null;
    const prevRects = e.scene.rects.map((r) => ({ x: r.x, y: r.y, w: r.w, h: r.h }));
    e.sim = createSmartArtSim(e.layout, e.count, e.box, { prevRects, kick: 48 * k });
    e.alignFrom = null;
    e.phase = "running";
    e.acc = 0;
    e.lastStepMs = null;
    return true;
  }

  /** Avanza simulaciones vivas hasta `nowMs` (paso fijo determinista). */
  step(nowMs: number): void {
    if (!Number.isFinite(nowMs)) return;
    for (const e of this.entries.values()) {
      if (e.frozen) continue;
      if (e.phase === "aligning") {
        const u = (nowMs - e.alignStart) / ALIGN_MS;
        if (u >= 1 || !e.alignFrom) {
          e.scene = e.target;
          e.alignFrom = null;
          e.phase = "settled";
        } else {
          e.scene = lerpScene(e.alignFrom, e.target, u);
        }
        continue;
      }
      if (e.phase !== "running" || !e.sim) continue;
      if (e.lastStepMs == null) {
        e.lastStepMs = nowMs;
        continue;
      }
      const dt = Math.max(0, Math.min(96, nowMs - e.lastStepMs));
      e.lastStepMs = nowMs;
      e.acc = Math.min(TICK_MS * MAX_TICKS_PER_STEP, e.acc + dt);
      let ticks = 0;
      while (e.acc >= TICK_MS && ticks < MAX_TICKS_PER_STEP && e.phase === "running") {
        if (!e.sim) break;
        e.acc -= TICK_MS;
        const st = e.sim.tick();
        e.scene = st.scene;
        ticks++;
        if (st.done) {
          if (maxCenterDiff(e.scene, e.target) <= 0.6) {
            e.scene = e.target;
            e.sim = null;
            e.phase = "settled";
          } else {
            e.alignFrom = e.scene;
            e.alignStart = nowMs;
            e.sim = null;
            e.phase = "aligning";
          }
          break;
        }
      }
    }
  }

  sceneFor(nodeId: string): SmartArtScene | null {
    const e = this.entries.get(nodeId);
    return e ? e.scene : null;
  }

  rectsFor(nodeId: string): SmartArtRect[] | null {
    const e = this.entries.get(nodeId);
    return e ? e.scene.rects : null;
  }

  hasActive(): boolean {
    for (const e of this.entries.values()) {
      if (!e.frozen && (e.phase === "running" || e.phase === "aligning")) return true;
    }
    return false;
  }

  activeForNode(nodeId: string): boolean {
    const e = this.entries.get(nodeId);
    return !!e && !e.frozen && (e.phase === "running" || e.phase === "aligning");
  }

  /** ¿El nodo está congelado explícitamente (aunque aún no tenga entrada)? */
  isFrozen(nodeId: string): boolean {
    return this.frozenIds.has(nodeId);
  }

  /**
   * Congela/reanuda un nodo (p. ej. mientras se edita un ítem en línea).
   * La marca se recuerda aunque la entrada aún no exista o se reinicie por un
   * cambio de estructura: el nodo sigue congelado hasta soltarlo (o hasta que
   * desaparezca del mapa / `dispose` / `reduced`).
   */
  freeze(nodeId: string, on: boolean): void {
    if (on === true) this.frozenIds.add(nodeId);
    else this.frozenIds.delete(nodeId);
    const e = this.entries.get(nodeId);
    if (!e) return;
    e.frozen = on === true;
    if (!e.frozen) {
      e.lastStepMs = null;
      e.acc = 0;
    }
  }

  dispose(): void {
    this.entries.clear();
    this.frozenIds.clear();
  }
}
