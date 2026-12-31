import { useEffect, useId, useRef, useState, type ChangeEvent, type PointerEvent as ReactPointerEvent } from "react";import { ACTIVITY_IMAGE_MAX_SIDE, ACTIVITY_KINDS, ACTIVITY_KIND_LABELS, ACTIVITY_MAX_EXPLANATION, ACTIVITY_MAX_IMAGE_CHARS, ACTIVITY_MAX_OPTION, ACTIVITY_MAX_OPTIONS, ACTIVITY_MAX_ORDER, ACTIVITY_MAX_ORDER_ITEM, ACTIVITY_MAX_PAIR_SIDE, ACTIVITY_MAX_PAIRS, ACTIVITY_MAX_PROMPT, ACTIVITY_MAX_QUESTION, ACTIVITY_MAX_STEPS, ACTIVITY_MAX_ZONES, ACTIVITY_MAX_ZONE_LABEL, ACTIVITY_MEDIA_LABELS, ACTIVITY_MIN_OPTIONS, ACTIVITY_MIN_ORDER, ACTIVITY_MIN_PAIRS, ACTIVITY_MIN_ZONE, activityDefaultQuestion, activityImageSrc, activityStepProblems, isActivityKind, sanitizeActivityImageDataUrl, type ActivityHotspotStep, type ActivityKind, type ActivityMedia, type ActivityMediaKind, type ActivityPair, type ActivityProblemCode, type ActivityStep, type ActivityZone, type SmartArtActivity } from "../../core/smartArtActivity";import { Icon } from "./Icon";
import type { Lang } from "../../strings";import { cxT , normLang} from "../../i18n/cx";import { cxFmt, cxFlat } from "../i18nText";

export interface SmartArtActivityEditorProps {
  activity: SmartArtActivity;
  lang: Lang;
  /** Nuevo borrador limpio + clave de coalescencia opcional (Undo). */
  onChange: (next: SmartArtActivity, coalesceKey?: string) => void;
}

const LETTERS = ["A", "B", "C", "D", "E", "F"];
const ZONE_COLORS = ["#61e8ff", "#ff6ee1", "#ffd27a", "#34d399"];
const IMAGE_TYPES = /^image\/(png|jpe?g|webp|gif)$/i;
const MAX_IMAGE_FILE_BYTES = 20 * 1024 * 1024;

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function round4(v: number): number {
  if (!Number.isFinite(v)) return 0;
  const r = Math.round(v * 10000) / 10000;
  return Object.is(r, -0) ? 0 : r;
}

/* ------------------------------------------------------------------ */
/* Imagen: lectura + redimensionado a data URL ligera                  */
/* ------------------------------------------------------------------ */

type ImageErrorCode = "type" | "size" | "big" | "decode" | "canvas" | "encode";

class ImagePrepError extends Error {
  code: ImageErrorCode;
  constructor(code: ImageErrorCode) {
    super(code);
    this.code = code;
  }
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const fr = new FileReader();
    fr.onload = () => resolve(typeof fr.result === "string" ? fr.result : "");
    fr.onerror = () => reject(new ImagePrepError("decode"));
    fr.readAsDataURL(file);
  });
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new ImagePrepError("decode"));
    img.src = src;
  });
}

function encodeCanvas(canvas: HTMLCanvasElement, withBackdrop: boolean, source: HTMLImageElement): string {
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new ImagePrepError("canvas");
  if (withBackdrop) {
    ctx.fillStyle = "#0b0f14";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }
  ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
  let out = "";
  try {
    out = canvas.toDataURL("image/webp", 0.86);
  } catch {
    out = "";
  }
  if (/^data:image\/webp/i.test(out)) return out;
  /* Respaldo JPEG (sin transparencia: fondo oscuro). */
  const c2 = document.createElement("canvas");
  c2.width = canvas.width;
  c2.height = canvas.height;
  const ctx2 = c2.getContext("2d");
  if (!ctx2) throw new ImagePrepError("canvas");
  ctx2.fillStyle = "#0b0f14";
  ctx2.fillRect(0, 0, c2.width, c2.height);
  ctx2.drawImage(source, 0, 0, c2.width, c2.height);
  try {
    return c2.toDataURL("image/jpeg", 0.86);
  } catch {
    throw new ImagePrepError("encode");
  }
}

/**
 * Convierte un archivo de imagen en data URL válida para la actividad:
 * conserva el original si ya es ligero (≤900 000 chars y ≤1280 px; GIF animado
 * ligero se conserva tal cual) o lo redimensiona a 1280 px y recodifica
 * (WebP con transparencia; JPEG de respaldo).
 */
async function prepareActivityImage(file: File): Promise<string> {
  const type = (file.type || "").toLowerCase();
  if (!IMAGE_TYPES.test(type)) throw new ImagePrepError("type");
  if (file.size > MAX_IMAGE_FILE_BYTES) throw new ImagePrepError("size");
  const raw = await readFileAsDataUrl(file);
  const isGif = type === "image/gif";
  if (isGif && raw.length <= ACTIVITY_MAX_IMAGE_CHARS) {
    const ok = sanitizeActivityImageDataUrl(raw);
    if (!ok) throw new ImagePrepError("decode");
    return ok;
  }
  const img = await loadImageElement(raw);
  const w0 = img.naturalWidth || img.width;
  const h0 = img.naturalHeight || img.height;
  if (!w0 || !h0) throw new ImagePrepError("decode");
  const maxSide = Math.max(w0, h0);
  if (!isGif && raw.length <= ACTIVITY_MAX_IMAGE_CHARS && maxSide <= ACTIVITY_IMAGE_MAX_SIDE) {
    const ok = sanitizeActivityImageDataUrl(raw);
    if (ok) return ok;
  }
  const scale = Math.min(1, ACTIVITY_IMAGE_MAX_SIDE / maxSide);
  const w = Math.max(1, Math.round(w0 * scale));
  const h = Math.max(1, Math.round(h0 * scale));
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const out = sanitizeActivityImageDataUrl(encodeCanvas(canvas, false, img));
  if (!out) throw new ImagePrepError("encode");
  if (out.length > ACTIVITY_MAX_IMAGE_CHARS) throw new ImagePrepError("big");
  return out;
}

/* ------------------------------------------------------------------ */
/* Constructores / conversores de pasos                                */
/* ------------------------------------------------------------------ */

function newActivityStep(kind: ActivityKind): ActivityStep {
  switch (kind) {
    case "choice":
      return {
        kind: "choice",
        options: [
          { text: "", correct: true },
          { text: "" },
          { text: "" },
        ],
      };
    case "pairs":
      return {
        kind: "pairs",
        pairs: [
          { left: "", right: "" },
          { left: "", right: "" },
        ],
      };
    case "order":
      return { kind: "order", items: ["", "", ""] };
    case "hotspot":
    default:
      return { kind: "hotspot", zones: [] };
  }
}

function convertActivityStep(prev: ActivityStep, kind: ActivityKind): ActivityStep {
  const q = typeof prev.question === "string" && prev.question ? { question: prev.question } : {};
  const ex = typeof prev.explanation === "string" && prev.explanation ? { explanation: prev.explanation } : {};
  switch (kind) {
    case "choice":
      return {
        kind: "choice",
        ...q,
        ...ex,
        options: [
          { text: "", correct: true },
          { text: "" },
          { text: "" },
        ],
      };
    case "pairs":
      return {
        kind: "pairs",
        ...q,
        ...ex,
        pairs: [
          { left: "", right: "" },
          { left: "", right: "" },
        ],
      };
    case "order":
      return { kind: "order", ...q, ...ex, items: ["", "", ""] };
    case "hotspot":
    default:
      return { kind: "hotspot", ...q, ...ex, zones: [] };
  }
}

function withField(step: ActivityStep, field: "question" | "explanation", value: string): ActivityStep {
  const max = field === "question" ? ACTIVITY_MAX_QUESTION : ACTIVITY_MAX_EXPLANATION;
  const v = value.slice(0, max);
  const out: Record<string, unknown> = { ...(step as unknown as Record<string, unknown>) };
  if (v) out[field] = v;
  else delete out[field];
  return out as unknown as ActivityStep;
}

/* ------------------------------------------------------------------ */
/* Editor de zonas de hotspot (arrastre con pointer sobre el medio)    */
/* ------------------------------------------------------------------ */

interface HotspotZoneEditorProps {
  step: ActivityHotspotStep;
  index: number;
  lang: Lang;
  media: ActivityMedia;
  onZones: (zones: ActivityZone[], key?: string) => void;
}

interface ZoneDraft {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

function HotspotZoneEditor({ step, index, lang, media, onZones }: HotspotZoneEditorProps): JSX.Element {
  const t = (es: string, en: string, pt: string, fr: string, de: string): string =>
    cxT(lang, es, en, pt, fr, de);
  const frameRef = useRef<HTMLDivElement | null>(null);
  const [draft, setDraft] = useState<ZoneDraft | null>(null);
  const [hint, setHint] = useState<string>("");
  const imgSrc = media.kind === "image" ? activityImageSrc(media) : "";
  const ready = !!imgSrc;
  const zones = Array.isArray(step.zones) ? step.zones : [];
  const full = zones.length >= ACTIVITY_MAX_ZONES;

  /* Si cambia el medio o el reto, descarta el borrador en curso. */
  useEffect(() => {
    setDraft(null);
    setHint("");
  }, [media.kind, imgSrc, step.zones.length]);

  const pointOf = (clientX: number, clientY: number): { x: number; y: number } | null => {
    const el = frameRef.current;
    if (!el) return null;
    const r = el.getBoundingClientRect();
    if (r.width <= 0 || r.height <= 0) return null;
    return { x: clamp((clientX - r.left) / r.width, 0, 1), y: clamp((clientY - r.top) / r.height, 0, 1) };
  };

  const onDown = (e: ReactPointerEvent<HTMLDivElement>): void => {
    if (!ready) return;
    if (e.pointerType === "mouse" && e.button !== 0) return;
    if (full) {
      setHint(t("Máximo 4 zonas: elimina una para dibujar otra.", "Up to 4 zones: remove one to draw another.", "Máximo de 4 zonas: exclua uma para desenhar outra.", "Maximum 4 zones : supprimez-en une pour en dessiner une autre.", "Höchstens 4 Zonen: Entferne eine, um eine weitere zu zeichnen."));
      return;
    }
    const pt = pointOf(e.clientX, e.clientY);
    if (!pt) return;
    e.preventDefault();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      /* sin captura de puntero */
    }
    setHint("");
    setDraft({ x0: pt.x, y0: pt.y, x1: pt.x, y1: pt.y });
  };

  const onMove = (e: ReactPointerEvent<HTMLDivElement>): void => {
    if (!draft) return;
    const pt = pointOf(e.clientX, e.clientY);
    if (!pt) return;
    setDraft((cur) => (cur ? { ...cur, x1: pt.x, y1: pt.y } : cur));
  };

  const finish = (e: ReactPointerEvent<HTMLDivElement>, commit: boolean): void => {
    if (!draft) return;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      /* ya liberado */
    }
    const start = draft;
    setDraft(null);
    if (!commit) return;
    const pt = pointOf(e.clientX, e.clientY);
    if (!pt) return;
    const x1 = pt.x;
    const y1 = pt.y;
    const w = Math.abs(x1 - start.x0);
    const h = Math.abs(y1 - start.y0);
    if (w < ACTIVITY_MIN_ZONE || h < ACTIVITY_MIN_ZONE) {
      setHint(t("Arrastra para dibujar una zona (mantén pulsado y arrastra).", "Drag to draw a zone (press and drag).", "Arraste para desenhar uma zona (mantenha pressionado e arraste).", "Faites glisser pour dessiner une zone (maintenez appuyé et faites glisser).", "Zum Zeichnen einer Zone ziehen (gedrückt halten und ziehen)."));
      return;
    }
    if (zones.length >= ACTIVITY_MAX_ZONES) return;
    const xr = round4(clamp(Math.min(start.x0, x1), 0, 1 - ACTIVITY_MIN_ZONE));
    const yr = round4(clamp(Math.min(start.y0, y1), 0, 1 - ACTIVITY_MIN_ZONE));
    let wr = round4(w);
    let hr = round4(h);
    if (xr + wr > 1) wr = round4(1 - xr);
    if (yr + hr > 1) hr = round4(1 - yr);
    if (wr < ACTIVITY_MIN_ZONE || hr < ACTIVITY_MIN_ZONE) {
      setHint(t("La zona es demasiado pequeña: arrastra un poco más.", "The zone is too small: drag a little further.", "A zona é pequena demais: arraste um pouco mais.", "La zone est trop petite : faites glisser un peu plus loin.", "Die Zone ist zu klein: zieh etwas weiter."));
      return;
    }
    onZones([...zones, { x: xr, y: yr, w: wr, h: hr }]);
  };

  if (!ready) {
    const msg =
      media.kind === "image"
        ? t("Sube una imagen en «Medio» para dibujar zonas correctas.", "Upload an image in “Media” to draw correct zones.", "Envie uma imagem em «Meio» para desenhar zonas corretas.", "Importez une image dans « Média » pour dessiner les bonnes zones.", "Lade in „Medien“ ein Bild hoch, um die richtigen Zonen zu zeichnen.")
        : t("Elige «Imagen» en «Medio» y añade el estímulo para dibujar zonas.", "Choose “Image” in “Media” and add the stimulus to draw zones.", "Escolha «Imagem» em «Meio» e adicione o estímulo para desenhar zonas.", "Choisissez « Image » dans « Média » et ajoutez le support pour dessiner les zones.", "Wähle in „Medien“ „Bild“ und füge das Material hinzu, um Zonen zu zeichnen.");
    return (
      <div className="acte-field">
        <span className="acte-field-label">{t("Zona correcta", "Correct zone", "Zona correta", "Zone correcte", "Richtige Zone")}</span>
        <p className="acte-warn" data-testid={`activity-step-${index}-hotspot-nomedia`}>
          {msg}
        </p>
      </div>
    );
  }

  const draftLeft = draft ? Math.min(draft.x0, draft.x1) * 100 : 0;
  const draftTop = draft ? Math.min(draft.y0, draft.y1) * 100 : 0;
  const draftW = draft ? Math.abs(draft.x1 - draft.x0) * 100 : 0;
  const draftH = draft ? Math.abs(draft.y1 - draft.y0) * 100 : 0;

  return (
    <div className="acte-field">
      <span className="acte-field-label">
        {t("Zonas correctas", "Correct zones", "Zonas corretas", "Zones correctes", "Richtige Zonen")} · {zones.length}/{ACTIVITY_MAX_ZONES}
      </span>
      <p className="acte-hint" data-testid={`activity-step-${index}-hotspot-hint`}>
        {t("Arrastra sobre la imagen para dibujar cada zona correcta.", "Drag over the image to draw each correct zone.", "Arraste sobre a imagem para desenhar cada zona correta.", "Faites glisser sur l'image pour dessiner chaque zone correcte.", "Ziehe über das Bild, um jede richtige Zone zu zeichnen.")}
      </p>
      <div
        ref={frameRef}
        className="acte-zone-frame"
        data-testid={`activity-step-${index}-hotspot-frame`}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={(e) => finish(e, true)}
        onPointerCancel={(e) => finish(e, false)}
      >
        <img src={imgSrc} alt={media.alt ?? ""} draggable={false} />
        {zones.map((z, zi) => (
          <span
            key={zi}
            className="acte-zone"
            style={{
              left: `${z.x * 100}%`,
              top: `${z.y * 100}%`,
              width: `${z.w * 100}%`,
              height: `${z.h * 100}%`,
              ["--zc" as string]: ZONE_COLORS[zi % ZONE_COLORS.length],
            }}
          >
            <span className="acte-zone-num" aria-hidden="true">
              {zi + 1}
            </span>
          </span>
        ))}
        {draft ? (
          <span
            className="acte-zone-draft"
            style={{ left: `${draftLeft}%`, top: `${draftTop}%`, width: `${draftW}%`, height: `${draftH}%` }}
            aria-hidden="true"
          />
        ) : null}
      </div>
      {hint ? (
        <p className="acte-hint" role="status" data-testid={`activity-step-${index}-hotspot-msg`}>
          {hint}
        </p>
      ) : null}
      {zones.length > 0 ? (
        <div className="acte-zone-list">
          {zones.map((z, zi) => (
            <div className="acte-zone-row" key={zi}>
              <span className="acte-zone-chip" style={{ ["--zc" as string]: ZONE_COLORS[zi % ZONE_COLORS.length] }} aria-hidden="true">
                {zi + 1}
              </span>
              <input
                className="field-input"
                data-testid={`activity-step-${index}-zone-${zi}-label`}
                maxLength={ACTIVITY_MAX_ZONE_LABEL}
                value={z.label ?? ""}
                placeholder={t("Etiqueta (opcional)", "Label (optional)", "Rótulo (opcional)", "Libellé (facultatif)", "Beschriftung (optional)")}
                aria-label={cxFmt(lang, "Etiqueta de la zona {v0}", "Label for zone {v0}", { v0: zi + 1 }, "Rótulo da zona {v0}", "Libellé de la zone {v0}", "Beschriftung der Zone {v0}")}
                onChange={(e) => {
                  const v = e.target.value.slice(0, ACTIVITY_MAX_ZONE_LABEL);
                  onZones(
                    zones.map((zz, k) => {
                      if (k !== zi) return zz;
                      return v ? { x: zz.x, y: zz.y, w: zz.w, h: zz.h, label: v } : { x: zz.x, y: zz.y, w: zz.w, h: zz.h };
                    }),
                    `act:s${index}:z${zi}`,
                  );
                }}
              />
              <button
                type="button"
                className="acte-row-remove"
                data-testid={`activity-step-${index}-zone-${zi}-remove`}
                title={t("Eliminar zona", "Remove zone", "Excluir zona", "Supprimer la zone", "Zone entfernen")}
                aria-label={cxFmt(lang, "Eliminar zona {v0}", "Remove zone {v0}", { v0: zi + 1 }, "Excluir zona {v0}", "Supprimer la zone {v0}", "Zone {v0} entfernen")}
                onClick={() => onZones(zones.filter((_, k) => k !== zi))}
              >
                <Icon name="close" size={11} />
              </button>
            </div>
          ))}
        </div>
      ) : (
        <p className="acte-hint" data-testid={`activity-step-${index}-hotspot-empty`}>
          {t("Aún no hay zonas: arrastra sobre el medio para crear la primera.", "No zones yet: drag over the media to create the first one.", "Ainda não há zonas: arraste sobre a mídia para criar a primeira.", "Aucune zone pour l'instant : faites glisser sur le média pour créer la première.", "Noch keine Zonen: Ziehe über das Medium, um die erste zu erstellen.")}
        </p>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Editor de un reto                                                   */
/* ------------------------------------------------------------------ */

interface StepEditorProps {
  step: ActivityStep;
  index: number;
  total: number;
  media: ActivityMedia;
  lang: Lang;
  uid: string;
  onPatch: (next: ActivityStep, key?: string) => void;
  onKind: (kind: ActivityKind) => void;
  onMove: (dir: -1 | 1) => void;
  onRemove: () => void;
}

function StepEditor({ step, index, total, media, lang, uid, onPatch, onKind, onMove, onRemove }: StepEditorProps): JSX.Element {
  const t = (es: string, en: string, pt: string, fr: string, de: string): string =>
    cxT(lang, es, en, pt, fr, de);
  const problems = activityStepProblems(step, media);

  const problemText = (): string => {
    const names: Record<ActivityProblemCode, string> = {
      options: t("Escribe al menos 2 opciones (máx. 6).", "Write at least 2 options (max. 6).", "Escreva pelo menos 2 opções (máx. 6).", "Saisissez au moins 2 options (max. 6).", "Gib mindestens 2 Optionen ein (max. 6)."),
      "choice-correct": t("Marca al menos una opción correcta.", "Mark at least one correct option.", "Marque pelo menos uma opção correta.", "Cochez au moins une option correcte.", "Markiere mindestens eine richtige Option."),
      pairs: t("Completa al menos 2 parejas con ambos lados.", "Complete at least 2 pairs with both sides.", "Complete pelo menos 2 pares com ambos os lados.", "Complétez au moins 2 paires avec les deux côtés.", "Vervollständige mindestens 2 Paare mit beiden Seiten."),
      order: t("Escribe al menos 3 elementos.", "Write at least 3 items.", "Escreva pelo menos 3 itens.", "Saisissez au moins 3 éléments.", "Gib mindestens 3 Elemente ein."),
      zones: t("Dibuja al menos una zona correcta sobre el medio.", "Draw at least one correct zone over the media.", "Desenhe pelo menos uma zona correta sobre a mídia.", "Dessinez au moins une zone correcte sur le média.", "Zeichne mindestens eine richtige Zone über dem Medium."),
      media: t("Falta una imagen en «Medio» para este reto.", "An image is missing in “Media” for this challenge.", "Falta uma imagem em «Meio» para este desafio.", "Il manque une image dans « Média » pour ce défi.", "Für diese Herausforderung fehlt in „Medien“ ein Bild."),
    };
    return problems.map((p) => names[p]).join(" ");
  };

  /* --- opción múltiple --- */
  const setOptionText = (oi: number, value: string): void => {
    if (step.kind !== "choice") return;
    const options = step.options.map((o, i) => (i === oi ? { ...o, text: value.slice(0, ACTIVITY_MAX_OPTION) } : o));
    onPatch({ ...step, options }, `act:s${index}:o${oi}`);
  };
  const setOptionCorrect = (oi: number, on: boolean): void => {
    if (step.kind !== "choice") return;
    if (step.multiple === true) {
      const options = step.options.map((o, i) => {
        if (i !== oi) return o;
        return on ? { text: o.text, correct: true } : { text: o.text };
      });
      onPatch({ ...step, options });
    } else {
      const options = step.options.map((o, i) => (i === oi ? { text: o.text, correct: true } : { text: o.text }));
      onPatch({ ...step, options });
    }
  };
  const addOption = (): void => {
    if (step.kind !== "choice" || step.options.length >= ACTIVITY_MAX_OPTIONS) return;
    onPatch({ ...step, options: [...step.options, { text: "" }] });
  };
  const removeOption = (oi: number): void => {
    if (step.kind !== "choice" || step.options.length <= ACTIVITY_MIN_OPTIONS) return;
    onPatch({ ...step, options: step.options.filter((_, i) => i !== oi) });
  };
  const setMultiple = (on: boolean): void => {
    if (step.kind !== "choice") return;
    if (on) {
      onPatch({ ...step, multiple: true });
      return;
    }
    let kept = false;
    const options = step.options.map((o) => {
      const want = o.correct === true && !kept;
      if (want) kept = true;
      return want ? { text: o.text, correct: true } : { text: o.text };
    });
    const next: ActivityStep = {
      kind: "choice",
      ...(step.question ? { question: step.question } : {}),
      ...(step.explanation ? { explanation: step.explanation } : {}),
      options,
    };
    onPatch(next);
  };

  /* --- parejas --- */
  const setPairSide = (pi: number, side: "left" | "right", value: string): void => {
    if (step.kind !== "pairs") return;
    const pairs: ActivityPair[] = step.pairs.map((p, i) =>
      i === pi ? { ...p, [side]: value.slice(0, ACTIVITY_MAX_PAIR_SIDE) } : p,
    );
    onPatch({ ...step, pairs }, `act:s${index}:p${pi}:${side}`);
  };
  const addPair = (): void => {
    if (step.kind !== "pairs" || step.pairs.length >= ACTIVITY_MAX_PAIRS) return;
    const pairs: ActivityPair[] = [...step.pairs, { left: "", right: "" }];
    onPatch({ ...step, pairs });
  };
  const removePair = (pi: number): void => {
    if (step.kind !== "pairs" || step.pairs.length <= ACTIVITY_MIN_PAIRS) return;
    const pairs: ActivityPair[] = step.pairs.filter((_, i) => i !== pi);
    onPatch({ ...step, pairs });
  };

  /* --- ordenar --- */
  const setOrderItem = (oi: number, value: string): void => {
    if (step.kind !== "order") return;
    const items = step.items.map((it, i) => (i === oi ? value.slice(0, ACTIVITY_MAX_ORDER_ITEM) : it));
    onPatch({ ...step, items }, `act:s${index}:i${oi}`);
  };
  const moveOrderItem = (oi: number, dir: -1 | 1): void => {
    if (step.kind !== "order") return;
    const j = oi + dir;
    if (j < 0 || j >= step.items.length) return;
    const items = step.items.slice();
    [items[oi], items[j]] = [items[j], items[oi]];
    onPatch({ ...step, items });
  };
  const addOrderItem = (): void => {
    if (step.kind !== "order" || step.items.length >= ACTIVITY_MAX_ORDER) return;
    onPatch({ ...step, items: [...step.items, ""] });
  };
  const removeOrderItem = (oi: number): void => {
    if (step.kind !== "order" || step.items.length <= ACTIVITY_MIN_ORDER) return;
    onPatch({ ...step, items: step.items.filter((_, i) => i !== oi) });
  };

  return (
    <div className={`acte-step acte-step-${step.kind}`} data-testid={`activity-step-${index}`} data-kind={step.kind}>
      <div className="acte-step-head">
        <span className="acte-step-num" aria-hidden="true">
          {index + 1}
        </span>
        <select
          className="field-input acte-kind"
          data-testid={`activity-step-${index}-kind`}
          aria-label={cxFmt(lang, "Tipo del reto {v0}", "Type of challenge {v0}", { v0: index + 1 }, "Tipo do desafio {v0}", "Type de défi {v0}", "Typ der Herausforderung {v0}")}
          value={step.kind}
          onChange={(e) => {
            const k = e.target.value;
            if (isActivityKind(k)) onKind(k);
          }}
        >
          {ACTIVITY_KINDS.map((k) => (
            <option key={k} value={k}>
              {cxFlat(ACTIVITY_KIND_LABELS[k], lang)}
            </option>
          ))}
        </select>
        <div className="acte-step-tools">
          <button
            type="button"
            className="icon-btn acte-up"
            data-testid={`activity-step-${index}-up`}
            disabled={index === 0}
            title={t("Subir reto", "Move challenge up", "Mover desafio para cima", "Monter le défi", "Herausforderung nach oben")}
            aria-label={cxFmt(lang, "Subir reto {v0}", "Move challenge {v0} up", { v0: index + 1 }, "Mover desafio {v0} para cima", "Monter le défi {v0}", "Herausforderung {v0} nach oben")}
            onClick={() => onMove(-1)}
          >
            <Icon name="chevronDown" size={12} />
          </button>
          <button
            type="button"
            className="icon-btn"
            data-testid={`activity-step-${index}-down`}
            disabled={index === total - 1}
            title={t("Bajar reto", "Move challenge down", "Mover desafio para baixo", "Descendre le défi", "Herausforderung nach unten")}
            aria-label={cxFmt(lang, "Bajar reto {v0}", "Move challenge {v0} down", { v0: index + 1 }, "Mover desafio {v0} para baixo", "Descendre le défi {v0}", "Herausforderung {v0} nach unten")}
            onClick={() => onMove(1)}
          >
            <Icon name="chevronDown" size={12} />
          </button>
          <button
            type="button"
            className="icon-btn"
            data-testid={`activity-step-${index}-remove`}
            title={t("Eliminar reto", "Remove challenge", "Excluir desafio", "Supprimer le défi", "Herausforderung entfernen")}
            aria-label={cxFmt(lang, "Eliminar reto {v0}", "Remove challenge {v0}", { v0: index + 1 }, "Excluir desafio {v0}", "Supprimer le défi {v0}", "Herausforderung {v0} entfernen")}
            onClick={onRemove}
          >
            <Icon name="close" size={12} />
          </button>
        </div>
      </div>

      <label className="acte-field">
        <span className="acte-field-label">{t("Pregunta / consigna", "Question / prompt", "Pergunta / enunciado", "Question / consigne", "Frage / Aufgabe")}</span>
        <input
          className="field-input"
          data-testid={`activity-step-${index}-question`}
          maxLength={ACTIVITY_MAX_QUESTION}
          value={step.question ?? ""}
          placeholder={activityDefaultQuestion(step.kind, normLang(lang), step.kind === "choice" && step.multiple === true)}
          onChange={(e) => onPatch(withField(step, "question", e.target.value), `act:s${index}:q`)}
        />
      </label>

      {step.kind === "choice" ? (
        <>
          <label className={`acte-switch${step.multiple === true ? " is-on" : ""}`}>
            <input
              type="checkbox"
              className="acte-switch-input"
              data-testid={`activity-step-${index}-multiple`}
              checked={step.multiple === true}
              onChange={(e) => setMultiple(e.target.checked)}
            />
            <span className="acte-switch-track" aria-hidden="true" />
            <span>{t("Varias correctas", "Multiple correct", "Várias corretas", "Plusieurs correctes", "Mehrere richtig")}</span>
          </label>
          <div className="acte-field">
            <span className="acte-field-label">
              {t("Opciones", "Options", "Opções", "Options", "Optionen")} · {step.multiple === true ? t("marca todas las correctas", "mark all correct ones", "marque todas as corretas", "cochez toutes les bonnes", "markiere alle richtigen") : t("marca la correcta", "mark the correct one", "marque a correta", "cochez la bonne", "markiere die richtige")}
            </span>
            {step.options.map((o, oi) => {
              const letter = LETTERS[oi] ?? String(oi + 1);
              const isCorr = o.correct === true;
              return (
                <div className="acte-opt-row" key={oi}>
                  <span className="acte-opt-key" aria-hidden="true">
                    {letter}
                  </span>
                  <input
                    className="field-input"
                    data-testid={`activity-step-${index}-option-${oi}-text`}
                    maxLength={ACTIVITY_MAX_OPTION}
                    value={o.text}
                    placeholder={cxFmt(lang, "Opción {v0}", "Option {v0}", { v0: letter }, "Opção {v0}", "Option {v0}", "Option {v0}")}
                    aria-label={cxFmt(lang, "Texto de la opción {v0}", "Option {v0} text", { v0: letter }, "Texto da opção {v0}", "Texte de l'option {v0}", "Text der Option {v0}")}
                    onChange={(e) => setOptionText(oi, e.target.value)}
                  />
                  <label className={`acte-correct${isCorr ? " is-on" : ""}`} title={t("Correcta", "Correct", "Correta", "Correcte", "Richtig")}>
                    <input
                      type={step.multiple === true ? "checkbox" : "radio"}
                      name={`${uid}-choice-${index}`}
                      className="acte-correct-input"
                      data-testid={`activity-step-${index}-option-${oi}-correct`}
                      checked={isCorr}
                      aria-label={cxFmt(lang, "Marcar opción {v0} como correcta", "Mark option {v0} as correct", { v0: letter }, "Marcar opção {v0} como correta", "Marquer l'option {v0} comme correcte", "Option {v0} als richtig markieren")}
                      onChange={(e) => setOptionCorrect(oi, e.target.checked)}
                    />
                    <span aria-hidden="true">{isCorr ? "✓" : ""}</span>
                  </label>
                  <button
                    type="button"
                    className="acte-row-remove"
                    data-testid={`activity-step-${index}-option-${oi}-remove`}
                    disabled={step.options.length <= ACTIVITY_MIN_OPTIONS}
                    title={t("Quitar opción", "Remove option", "Remover opção", "Retirer l'option", "Option entfernen")}
                    aria-label={cxFmt(lang, "Quitar opción {v0}", "Remove option {v0}", { v0: letter }, "Remover opção {v0}", "Retirer l'option {v0}", "Option {v0} entfernen")}
                    onClick={() => removeOption(oi)}
                  >
                    <Icon name="close" size={11} />
                  </button>
                </div>
              );
            })}
            <button
              type="button"
              className="acte-mini-btn"
              data-testid={`activity-step-${index}-option-add`}
              disabled={step.options.length >= ACTIVITY_MAX_OPTIONS}
              onClick={addOption}
            >
              <Icon name="plus" size={11} />
              <span>{t("Añadir opción", "Add option", "Adicionar opção", "Ajouter une option", "Option hinzufügen")}</span>
            </button>
          </div>
        </>
      ) : null}

      {step.kind === "pairs" ? (
        <div className="acte-field">
          <span className="acte-field-label">{t("Parejas", "Pairs", "Pares", "Paires", "Paare")}</span>
          <div className="acte-pair-head" aria-hidden="true">
            <span>{t("Izquierda", "Left", "Esquerda", "Gauche", "Links")}</span>
            <span>{t("Derecha", "Right", "Direita", "Droite", "Rechts")}</span>
            <span />
          </div>
          {step.pairs.map((pr, pi) => (
            <div className="acte-pair-row" key={pi}>
              <input
                className="field-input"
                data-testid={`activity-step-${index}-pair-${pi}-left`}
                maxLength={ACTIVITY_MAX_PAIR_SIDE}
                value={pr.left}
                placeholder={t("Elemento", "Item", "Elemento", "Élément", "Element")}
                aria-label={cxFmt(lang, "Pareja {v0} izquierda", "Pair {v0} left", { v0: pi + 1 }, "Par {v0} esquerda", "Paire {v0} gauche", "Paar {v0} links")}
                onChange={(e) => setPairSide(pi, "left", e.target.value)}
              />
              <input
                className="field-input"
                data-testid={`activity-step-${index}-pair-${pi}-right`}
                maxLength={ACTIVITY_MAX_PAIR_SIDE}
                value={pr.right}
                placeholder={t("Su pareja", "Its pair", "Seu par", "Sa paire", "Sein Paar")}
                aria-label={cxFmt(lang, "Pareja {v0} derecha", "Pair {v0} right", { v0: pi + 1 }, "Par {v0} direita", "Paire {v0} droite", "Paar {v0} rechts")}
                onChange={(e) => setPairSide(pi, "right", e.target.value)}
              />
              <button
                type="button"
                className="acte-row-remove"
                data-testid={`activity-step-${index}-pair-${pi}-remove`}
                disabled={step.pairs.length <= ACTIVITY_MIN_PAIRS}
                title={t("Quitar pareja", "Remove pair", "Remover par", "Retirer la paire", "Paar entfernen")}
                aria-label={cxFmt(lang, "Quitar pareja {v0}", "Remove pair {v0}", { v0: pi + 1 }, "Remover par {v0}", "Retirer la paire {v0}", "Paar {v0} entfernen")}
                onClick={() => removePair(pi)}
              >
                <Icon name="close" size={11} />
              </button>
            </div>
          ))}
          <button
            type="button"
            className="acte-mini-btn"
            data-testid={`activity-step-${index}-pair-add`}
            disabled={step.pairs.length >= ACTIVITY_MAX_PAIRS}
            onClick={addPair}
          >
            <Icon name="plus" size={11} />
            <span>{t("Añadir pareja", "Add pair", "Adicionar par", "Ajouter une paire", "Paar hinzufügen")}</span>
          </button>
          <p className="acte-hint">{t("Al jugar, la columna derecha aparece desordenada.", "When played, the right column appears shuffled.", "Ao jogar, a coluna direita aparece embaralhada.", "En jeu, la colonne de droite apparaît mélangée.", "Beim Spielen erscheint die rechte Spalte in gemischter Reihenfolge.")}</p>
        </div>
      ) : null}

      {step.kind === "order" ? (
        <div className="acte-field">
          <span className="acte-field-label">{t("Elementos en orden correcto", "Items in correct order", "Itens em ordem correta", "Éléments dans le bon ordre", "Elemente in richtiger Reihenfolge")}</span>
          {step.items.map((it, oi) => (
            <div className="acte-order-row" key={oi}>
              <span className="acte-order-pos" aria-hidden="true">
                {oi + 1}
              </span>
              <input
                className="field-input"
                data-testid={`activity-step-${index}-order-${oi}-text`}
                maxLength={ACTIVITY_MAX_ORDER_ITEM}
                value={it}
                placeholder={t("Paso o elemento", "Step or item", "Passo ou elemento", "Étape ou élément", "Schritt oder Element")}
                aria-label={cxFmt(lang, "Elemento {v0}", "Item {v0}", { v0: oi + 1 }, "Elemento {v0}", "Élément {v0}", "Element {v0}")}
                onChange={(e) => setOrderItem(oi, e.target.value)}
              />
              <span className="acte-order-moves">
                <button
                  type="button"
                  className="acte-row-remove acte-up"
                  data-testid={`activity-step-${index}-order-${oi}-up`}
                  disabled={oi === 0}
                  title={t("Subir", "Move up", "Mover para cima", "Monter", "Nach oben")}
                  aria-label={cxFmt(lang, "Subir elemento {v0}", "Move item {v0} up", { v0: oi + 1 }, "Mover elemento {v0} para cima", "Monter l'élément {v0}", "Element {v0} nach oben")}
                  onClick={() => moveOrderItem(oi, -1)}
                >
                  <Icon name="chevronDown" size={11} />
                </button>
                <button
                  type="button"
                  className="acte-row-remove"
                  data-testid={`activity-step-${index}-order-${oi}-down`}
                  disabled={oi === step.items.length - 1}
                  title={t("Bajar", "Move down", "Mover para baixo", "Descendre", "Nach unten")}
                  aria-label={cxFmt(lang, "Bajar elemento {v0}", "Move item {v0} down", { v0: oi + 1 }, "Mover elemento {v0} para baixo", "Descendre l'élément {v0}", "Element {v0} nach unten")}
                  onClick={() => moveOrderItem(oi, 1)}
                >
                  <Icon name="chevronDown" size={11} />
                </button>
              </span>
              <button
                type="button"
                className="acte-row-remove"
                data-testid={`activity-step-${index}-order-${oi}-remove`}
                disabled={step.items.length <= ACTIVITY_MIN_ORDER}
                title={t("Quitar elemento", "Remove item", "Remover elemento", "Retirer l'élément", "Element entfernen")}
                aria-label={cxFmt(lang, "Quitar elemento {v0}", "Remove item {v0}", { v0: oi + 1 }, "Remover elemento {v0}", "Retirer l'élément {v0}", "Element {v0} entfernen")}
                onClick={() => removeOrderItem(oi)}
              >
                <Icon name="close" size={11} />
              </button>
            </div>
          ))}
          <button
            type="button"
            className="acte-mini-btn"
            data-testid={`activity-step-${index}-order-add`}
            disabled={step.items.length >= ACTIVITY_MAX_ORDER}
            onClick={addOrderItem}
          >
            <Icon name="plus" size={11} />
            <span>{t("Añadir elemento", "Add item", "Adicionar elemento", "Ajouter un élément", "Element hinzufügen")}</span>
          </button>
          <p className="acte-hint">
            {t("Escríbelos en el orden correcto: al jugar se muestran desordenados y el usuario los reordena.", "Write them in the correct order: when played they appear shuffled and the user reorders them.", "Escreva-os na ordem correta: ao jogar são exibidos embaralhados e o usuário os reordena.", "Saisissez-les dans le bon ordre : en jeu, ils s'affichent mélangés et l'utilisateur les réordonne.", "Gib sie in der richtigen Reihenfolge ein: Beim Spielen erscheinen sie gemischt und der Nutzer ordnet sie neu.")}
          </p>
        </div>
      ) : null}

      {step.kind === "hotspot" ? (
        <HotspotZoneEditor
          step={step}
          index={index}
          lang={lang}
          media={media}
          onZones={(zones, key) =>
            onPatch(
              {
                kind: "hotspot",
                ...(step.question ? { question: step.question } : {}),
                ...(step.explanation ? { explanation: step.explanation } : {}),
                zones,
              },
              key,
            )
          }
        />
      ) : null}

      <label className="acte-field">
        <span className="acte-field-label">{t("Explicación (opcional)", "Explanation (optional)", "Explicação (opcional)", "Explication (facultatif)", "Erklärung (optional)")}</span>
        <textarea
          className="field-input acte-textarea"
          data-testid={`activity-step-${index}-explanation`}
          rows={2}
          maxLength={ACTIVITY_MAX_EXPLANATION}
          value={step.explanation ?? ""}
          placeholder={t("Se muestra después de comprobar el reto", "Shown after checking the challenge", "É exibido depois de verificar o desafio", "Affiché après avoir vérifié le défi", "Wird nach dem Prüfen der Herausforderung angezeigt")}
          onChange={(e) => onPatch(withField(step, "explanation", e.target.value), `act:s${index}:ex`)}
        />
      </label>

      {problems.length > 0 ? (
        <p className="acte-warn" data-testid={`activity-step-${index}-warn`}>
          {problemText()}
        </p>
      ) : null}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Editor principal                                                    */
/* ------------------------------------------------------------------ */

export function SmartArtActivityEditor({ activity, lang, onChange }: SmartArtActivityEditorProps): JSX.Element {
  const t = (es: string, en: string, pt: string, fr: string, de: string): string =>
    cxT(lang, es, en, pt, fr, de);
  const uid = useId();
  const media: ActivityMedia = activity.media && typeof activity.media === "object" ? activity.media : { kind: "none" };
  const steps: ActivityStep[] = Array.isArray(activity.steps) ? activity.steps : [];
  const mediaKind: ActivityMediaKind = media.kind === "image" ? "image" : "none";

  /* --- prompt --- */
  const setPrompt = (value: string): void => {
    const v = value.slice(0, ACTIVITY_MAX_PROMPT);
    if (v) onChange({ ...activity, prompt: v }, "act:prompt");
    else {
      const next: SmartArtActivity = { ...activity };
      delete next.prompt;
      onChange(next, "act:prompt");
    }
  };

  /* --- medio --- */
  /* `activityRef` evita pisar cambios hechos mientras se procesa una imagen
   * (proceso asíncrono) y `mediaSeqRef` descarta resultados de un medio que
   * el usuario ya cambió. */
  const activityRef = useRef(activity);
  activityRef.current = activity;
  const mediaSeqRef = useRef(0);
  const setMedia = (next: ActivityMedia, key?: string): void => {
    onChange({ ...activityRef.current, media: next }, key);
  };
  const pickMediaKind = (kind: ActivityMediaKind): void => {
    if (kind === mediaKind) return;
    mediaSeqRef.current += 1;
    setImgError("");
    setImgBusy(false);
    setMedia({ kind });
  };

  /* Imagen */
  const [imgError, setImgError] = useState<string>("");
  const [imgBusy, setImgBusy] = useState(false);
  const imgSrc = mediaKind === "image" ? activityImageSrc(media) : "";
  const imageInputId = `${uid}-image`;
  const onPickImage = async (e: ChangeEvent<HTMLInputElement>): Promise<void> => {
    const input = e.currentTarget;
    const file = input.files && input.files[0] ? input.files[0] : null;
    input.value = "";
    if (!file) return;
    const seq = mediaSeqRef.current;
    setImgError("");
    setImgBusy(true);
    try {
      const dataUrl = await prepareActivityImage(file);
      if (mediaSeqRef.current !== seq) return;
      setMedia({ kind: "image", src: dataUrl });
    } catch (err) {
      if (mediaSeqRef.current !== seq) return;
      const code: ImageErrorCode = err instanceof ImagePrepError ? err.code : "decode";
      const msg =
        code === "type"
          ? t("Formato no compatible. Usa JPG, PNG, WebP o GIF.", "Unsupported format. Use JPG, PNG, WebP or GIF.", "Formato incompatível. Use JPG, PNG, WebP ou GIF.", "Format non pris en charge. Utilisez JPG, PNG, WebP ou GIF.", "Nicht unterstütztes Format. Verwende JPG, PNG, WebP oder GIF.")
          : code === "size"
            ? t("La imagen supera los 20 MB.", "The image is larger than 20 MB.", "A imagem excede 20 MB.", "L'image dépasse 20 Mo.", "Das Bild ist größer als 20 MB.")
            : code === "big"
              ? t("La imagen sigue siendo muy pesada tras optimizarla. Prueba con una más ligera.", "The image is still too heavy after optimizing. Try a lighter one.", "A imagem continua muito pesada após otimizá-la. Tente uma mais leve.", "L'image reste trop lourde après optimisation. Essayez-en une plus légère.", "Das Bild ist nach der Optimierung immer noch zu schwer. Versuche ein leichteres.")
              : t("No se pudo procesar la imagen. Prueba con otra.", "The image could not be processed. Try another one.", "Não foi possível processar a imagem. Tente outra.", "Impossible de traiter l'image. Essayez-en une autre.", "Das Bild konnte nicht verarbeitet werden. Versuche ein anderes.");
      setImgError(msg);
    } finally {
      if (mediaSeqRef.current === seq) setImgBusy(false);
    }
  };
  const clearImage = (): void => {
    setImgError("");
    setMedia({ kind: "image" });
  };



  /* --- pasos --- */
  const setSteps = (next: ActivityStep[], key?: string): void => {
    onChange({ ...activity, steps: next }, key);
  };
  const patchStep = (index: number, next: ActivityStep, key?: string): void => {
    setSteps(steps.map((s, i) => (i === index ? next : s)), key);
  };
  const moveStep = (index: number, dir: -1 | 1): void => {
    const j = index + dir;
    if (j < 0 || j >= steps.length) return;
    const next = steps.slice();
    [next[index], next[j]] = [next[j], next[index]];
    setSteps(next);
  };
  const removeStep = (index: number): void => {
    setSteps(steps.filter((_, i) => i !== index));
  };
  const addStep = (): void => {
    if (steps.length >= ACTIVITY_MAX_STEPS) return;
    setSteps([...steps, newActivityStep("choice")]);
  };
  const changeStepKind = (index: number, kind: ActivityKind): void => {
    const cur = steps[index];
    if (!cur || cur.kind === kind) return;
    patchStep(index, convertActivityStep(cur, kind));
  };

  return (
    <div className="acte" data-testid="activity-editor">
      {/* 1. Medio */}
      <section className="acte-sec">
        <div className="acte-sec-head">
          <span className="acte-label">{t("Medio de estímulo", "Stimulus media", "Mídia de estímulo", "Média de support", "Stimulus-Medium")}</span>
        </div>
        <div className="seg acte-media-seg" role="group" aria-label={t("Medio de estímulo", "Stimulus media", "Mídia de estímulo", "Média de support", "Stimulus-Medium")}>
          {(["none", "image"] as const).map((k) => {
            const on = mediaKind === k;
            return (
              <button
                key={k}
                type="button"
                className={`seg-btn${on ? " is-on" : ""}`}
                data-testid={`activity-media-kind-${k}`}
                aria-pressed={on}
                onClick={() => pickMediaKind(k)}
              >
                {cxFlat(ACTIVITY_MEDIA_LABELS[k], lang)}
              </button>
            );
          })}
        </div>

        {mediaKind === "image" ? (
          <div className="acte-media-body">
            {imgSrc ? (
              <div className="acte-media-prev" data-testid="activity-image-preview">
                <img src={imgSrc} alt={media.alt ?? ""} draggable={false} />
              </div>
            ) : null}
            <div className="acte-media-bar">
              <label className="btn btn-sm acte-file-btn" htmlFor={imageInputId}>
                <Icon name="image" size={13} />
                <span>{imgSrc ? t("Cambiar imagen…", "Change image…", "Alterar imagem…", "Changer d'image…", "Bild ändern…") : t("Subir imagen…", "Upload image…", "Enviar imagem…", "Importer une image…", "Bild hochladen…")}</span>
              </label>
              <input
                id={imageInputId}
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif"
                className="acte-file-input"
                data-testid="activity-image-file"
                aria-label={t("Subir imagen de la actividad", "Upload activity image", "Enviar imagem da atividade", "Importer l'image de l'activité", "Bild der Aktivität hochladen")}
                onChange={(e) => {
                  void onPickImage(e);
                }}
              />
              {imgSrc ? (
                <button type="button" className="btn btn-sm" data-testid="activity-image-remove" onClick={clearImage}>
                  {t("Quitar imagen", "Remove image", "Remover imagem", "Retirer l'image", "Bild entfernen")}
                </button>
              ) : null}
            </div>
            {imgBusy ? (
              <p className="acte-busy" role="status" data-testid="activity-image-busy">
                {t("Procesando imagen…", "Processing image…", "Processando imagem…", "Traitement de l'image…", "Bild wird verarbeitet…")}
              </p>
            ) : null}
            {imgError ? (
              <p className="acte-error" role="alert" data-testid="activity-image-error">
                {imgError}
              </p>
            ) : null}
            <p className="acte-hint">
              {t("JPG, PNG, WebP o GIF (máx. 20 MB). Se optimiza a 1280 px; también define el lienzo de los retos de zona.", "JPG, PNG, WebP or GIF (max 20 MB). Optimized to 1280 px; it also sets the canvas for hotspot challenges.", "JPG, PNG, WebP ou GIF (máx. 20 MB). É otimizada para 1280 px; também define a tela dos desafios de zona.", "JPG, PNG, WebP ou GIF (max. 20 Mo). Optimisée à 1280 px ; elle définit aussi le canevas des défis de zone.", "JPG, PNG, WebP oder GIF (max. 20 MB). Wird auf 1280 px optimiert; legt auch die Fläche für Zonen-Herausforderungen fest.")}
            </p>
          </div>
        ) : null}


      </section>

      {/* 2. Instrucciones */}
      <section className="acte-sec">
        <label className="acte-textarea-wrap" htmlFor={`${uid}-prompt`}>
          <span className="acte-label">{t("Instrucciones (opcional)", "Instructions (optional)", "Instruções (opcional)", "Instructions (facultatif)", "Anweisungen (optional)")}</span>
          <textarea
            id={`${uid}-prompt`}
            className="field-input acte-textarea"
            data-testid="activity-prompt"
            rows={2}
            maxLength={ACTIVITY_MAX_PROMPT}
            value={activity.prompt ?? ""}
            placeholder={t("Contexto o instrucciones para toda la actividad…", "Context or instructions for the whole activity…", "Contexto ou instruções para toda a atividade…", "Contexte ou instructions pour toute l'activité…", "Kontext oder Anweisungen für die gesamte Aktivität…")}
            onChange={(e) => setPrompt(e.target.value)}
          />
        </label>
      </section>

      {/* 3. Retos */}
      <section className="acte-sec">
        <div className="acte-sec-head">
          <span className="acte-label">{t("Retos", "Challenges", "Desafios", "Défis", "Herausforderungen")}</span>
          <span className="sa-count" aria-hidden="true">
            {steps.length}/{ACTIVITY_MAX_STEPS}
          </span>
        </div>
        <div className="acte-steps" data-testid="activity-steps">
          {steps.length === 0 ? (
            <p className="acte-empty" data-testid="activity-steps-empty">
              {t("Aún no hay retos. Añade el primero para empezar.", "No challenges yet. Add the first one to start.", "Ainda não há desafios. Adicione o primeiro para começar.", "Aucun défi pour l'instant. Ajoutez le premier pour commencer.", "Noch keine Herausforderungen. Füge die erste hinzu, um zu starten.")}
            </p>
          ) : (
            steps.map((step, i) => (
              <StepEditor
                key={i}
                step={step}
                index={i}
                total={steps.length}
                media={media}
                lang={lang}
                uid={uid}
                onPatch={(next, key) => patchStep(i, next, key)}
                onKind={(kind) => changeStepKind(i, kind)}
                onMove={(dir) => moveStep(i, dir)}
                onRemove={() => removeStep(i)}
              />
            ))
          )}
        </div>
        <button
          type="button"
          className="btn btn-sm smartart-add acte-add-btn"
          data-testid="activity-step-add"
          disabled={steps.length >= ACTIVITY_MAX_STEPS}
          title={steps.length >= ACTIVITY_MAX_STEPS ? t("Máximo 8 retos", "Up to 8 challenges", "Máximo de 8 desafios", "8 défis maximum", "Maximal 8 Herausforderungen") : t("Añadir reto", "Add challenge", "Adicionar desafio", "Ajouter un défi", "Herausforderung hinzufügen")}
          onClick={addStep}
        >
          <Icon name="plus" size={13} />
          <span>{t("Añadir reto", "Add challenge", "Adicionar desafio", "Ajouter un défi", "Herausforderung hinzufügen")}</span>
        </button>
      </section>
    </div>
  );
}
