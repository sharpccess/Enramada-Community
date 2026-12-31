import { useEffect, useMemo, useRef, useState } from "react";import { createPortal } from "react-dom";import { ENRAMADA_EFFECTS, docToMap, nodeById, type EnramadaEffectId, type EnramadaWorldId } from "../../core/model";import { EFFECT_LABELS, EFFECT_OPEN_MS, EFFECT_WORLD, drawEffectPreview } from "../../core/effects";import { EFFECT_FAMILIES, EFFECT_MEANING, effectFamilyOf, suggestEffectsForText, type EffectFamilyDef, type EffectFamilyId } from "../../core/effectSemantics";import { nodeSemanticInfo } from "../../core/autoEffects";import { enramadaThemeOf, type EnramadaTheme } from "../../core/render";
import type { Lang } from "../../strings";import { useApp } from "../store";import { EffectSoundGlyph, effectDescOf, effectLabelOf } from "./EffectBlock";import { Icon } from "./Icon";import { cxT } from "../../i18n/cx";import { cxFmt } from "../i18nText";

export interface EffectGalleryDialogProps {
  open: boolean;
  lang: Lang;
  themeName: string;
  world?: EnramadaWorldId | null;
  current?: EnramadaEffectId | null;
  hasSelection: boolean;
  onPick: (effect: EnramadaEffectId | null) => void;
  onClose: () => void;
}

const TITLE_ES = "Efecto de revelado";
const TITLE_EN = "Reveal effect";
const TITLE_PT = "Efeito de revelação";
const TITLE_FR = "Effet de révélation";
const TITLE_DE = "Aufdeckungseffekt";

const FAMILY_PT: Partial<Record<EffectFamilyId, { label: string; desc: string }>> = {
  arranque: { label: "Arranque", desc: "Inícios, lançamentos e primeiros passos." },
  trabajo: { label: "Trabalho", desc: "Esforço, execução e mãos à obra." },
  proceso: { label: "Processo", desc: "Operação, prazos, construção e alianças." },
  idea: { label: "Ideia", desc: "Descobertas, inovação, transformação e visão." },
  decision: { label: "Decisão", desc: "Avaliação, critério, solução e acaso." },
  riesgo: { label: "Risco", desc: "Proteção, mitigação e impacto." },
  logro: { label: "Conquista", desc: "Metas, marcos, recompensas e valor." },
  cierre: { label: "Fechamento", desc: "Entrega, celebração e agradecimento." },
  tematico: { label: "Temático", desc: "Sazonal, lúdico ou de ambiente." },
};

const FAMILY_FR: Partial<Record<EffectFamilyId, { label: string; desc: string }>> = {
  arranque: { label: "Démarrage", desc: "Débuts, lancements et premiers pas." },
  trabajo: { label: "Travail", desc: "Effort, exécution et mise au travail." },
  proceso: { label: "Processus", desc: "Opération, délais, construction et alliances." },
  idea: { label: "Idée", desc: "Découvertes, innovation, transformation et vision." },
  decision: { label: "Décision", desc: "Évaluation, critère, solution et hasard." },
  riesgo: { label: "Risque", desc: "Protection, atténuation et impact." },
  logro: { label: "Réussite", desc: "Objectifs, jalons, récompenses et valeur." },
  cierre: { label: "Clôture", desc: "Livraison, célébration et remerciement." },
  tematico: { label: "Thématique", desc: "Saisonnier, ludique ou d'ambiance." },
};

const FAMILY_DE: Partial<Record<EffectFamilyId, { label: string; desc: string }>> = {
  arranque: { label: "Start", desc: "Anfänge, Starts und erste Schritte." },
  trabajo: { label: "Arbeit", desc: "Aufwand, Ausführung und Handanlegen." },
  proceso: { label: "Prozess", desc: "Ablauf, Fristen, Aufbau und Allianzen." },
  idea: { label: "Idee", desc: "Entdeckungen, Innovation, Wandel und Vision." },
  decision: { label: "Entscheidung", desc: "Bewertung, Kriterium, Lösung und Zufall." },
  riesgo: { label: "Risiko", desc: "Schutz, Abmilderung und Wirkung." },
  logro: { label: "Erfolg", desc: "Ziele, Meilensteine, Belohnungen und Wert." },
  cierre: { label: "Abschluss", desc: "Übergabe, Feier und Dank." },
  tematico: { label: "Thematisch", desc: "Saisonal, spielerisch oder atmosphärisch." },
};

const MEANING_FR: Record<EnramadaEffectId, { label: string; summary: string }> = {
  rocket: { label: "Démarrage et lancement", summary: "Démarrage plein d'élan : lancer ou mettre en route." },
  seed: { label: "Début et origine", summary: "Commencement organique qui pousse depuis la racine." },
  portal: { label: "Ouverture et accès", summary: "Faille qui s'ouvre : seuil, transition et accès." },
  teleport: { label: "Saut et changement", summary: "Saut instantané : changement de lieu ou de point de vue." },
  hammer: { label: "Travail et exécution", summary: "Sur le terrain : effort et exécution qui façonnent le résultat." },
  gears: { label: "Processus et opération", summary: "Mécanique qui s'engrène : processus, opération et équipe." },
  assembly: { label: "Construction et assemblage", summary: "Pièces qui s'emboîtent : construction et intégration." },
  hourglass: { label: "Délai et temps", summary: "Le temps presse : échéance, urgence et date limite." },
  bridge: { label: "Alliance et connexion", summary: "Deux rives qui se rejoignent : alliance et intégration." },
  bulb: { label: "Idée et innovation", summary: "Étincelle d'idée : découverte, hypothèse et innovation." },
  bloom: { label: "Floraison et résultat", summary: "Éclosion : des résultats qui mûrissent et portent leurs fruits." },
  butterfly: { label: "Changement et transformation", summary: "Transformation : un changement qui prend son envol." },
  holo: { label: "Présentation et visuel", summary: "Projection numérique : présenter et visualiser." },
  beacon: { label: "Vision et direction", summary: "Phare qui oriente : vision, direction et leadership." },
  scales: { label: "Décision et équilibre", summary: "Balance qui pèse : décision, évaluation et équilibre." },
  key: { label: "Solution et déblocage", summary: "La clé qui ouvre : solution, déblocage et accès." },
  dice: { label: "Hasard et options", summary: "Un coup de dés : options et paris." },
  shield: { label: "Risque et protection", summary: "Bouclier solide : risque, atténuation et protection." },
  blast: { label: "Impact et rupture", summary: "Flash et rupture : impact fort ou crise." },
  flag: { label: "Objectif et jalon", summary: "Drapeau planté : objectif, jalon et réussite." },
  chest: { label: "Récompense et trésor", summary: "Coffre ouvert : récompense et trésor." },
  relic: { label: "Valeur et héritage", summary: "Relique précieuse : héritage et valeur." },
  gift: { label: "Remise et cadeau", summary: "Remise emballée : cadeau et clôture." },
  cake: { label: "Célébration et clôture", summary: "Gâteau et bougies : célébration et clôture." },
  confetti: { label: "Célébration et réussite", summary: "Confettis en l'air : célébration et succès." },
  "heart-bloom": { label: "Amour et gratitude", summary: "Cœur en fleur : amour et gratitude." },
  pumpkin: { label: "Halloween", summary: "Citrouille d'Halloween : nuit hantée." },
  crypt: { label: "Terreur et mystère", summary: "Crypte qui s'ouvre : terreur et mystère." },
  candle: { label: "Mémoire et lumière", summary: "Bougie chaude : mémoire et lumière." },
  potion: { label: "Magie et expérience", summary: "Fiole bouillonnante : magie et expérience." },
  "alien-egg": { label: "Espace et mystère", summary: "Œuf alien : mystère spatial." },
  typewriter: { label: "Texte et rédaction", summary: "Machine à écrire : texte et rédaction." },
  bloque: { label: "Construction et blocs", summary: "Bloc voxel qui se fissure et éclate : construction, pièces et jeu." },
};

const MEANING_DE: Record<EnramadaEffectId, { label: string; summary: string }> = {
  rocket: { label: "Start & Launch", summary: "Energiegeladener Start: loslegen oder in Gang bringen." },
  seed: { label: "Anfang & Ursprung", summary: "Organischer Beginn, der aus der Wurzel wächst." },
  portal: { label: "Öffnung & Zugang", summary: "Riss, der sich öffnet: Schwelle, Übergang und Zugang." },
  teleport: { label: "Sprung & Wechsel", summary: "Sofortiger Sprung: Orts- oder Perspektivwechsel." },
  hammer: { label: "Arbeit & Ausführung", summary: "Ran an die Arbeit: Einsatz und Ausführung, die Form geben." },
  gears: { label: "Prozess & Ablauf", summary: "Ineinandergreifende Mechanik: Prozess, Ablauf und Team." },
  assembly: { label: "Aufbau & Montage", summary: "Teile, die einrasten: Aufbau und Integration." },
  hourglass: { label: "Frist & Zeit", summary: "Die Zeit läuft: Frist, Eile und Termin." },
  bridge: { label: "Bündnis & Verbindung", summary: "Zwei Ufer, die sich verbinden: Bündnis und Integration." },
  bulb: { label: "Idee & Innovation", summary: "Ideenfunke: Erkenntnis, Hypothese und Innovation." },
  bloom: { label: "Aufblühen & Ergebnis", summary: "Aufblühen: Ergebnisse, die reifen und Früchte tragen." },
  butterfly: { label: "Wandel & Transformation", summary: "Transformation: ein Wandel, der abhebt." },
  holo: { label: "Präsentation & Visualisierung", summary: "Digitale Projektion: präsentieren und visualisieren." },
  beacon: { label: "Vision & Richtung", summary: "Wegweisender Leuchtturm: Vision, Richtung und Führung." },
  scales: { label: "Entscheidung & Balance", summary: "Wiegende Waage: Entscheidung, Bewertung und Balance." },
  key: { label: "Lösung & Entsperren", summary: "Der Schlüssel, der öffnet: Lösung, Entsperren und Zugang." },
  dice: { label: "Zufall & Optionen", summary: "Ein Würfelwurf: Optionen und Wetten." },
  shield: { label: "Risiko & Schutz", summary: "Starker Schild: Risiko, Abmilderung und Schutz." },
  blast: { label: "Aufprall & Bruch", summary: "Blitz und Bruch: starker Einschlag oder Krise." },
  flag: { label: "Ziel & Meilenstein", summary: "Gepflanzte Flagge: Ziel, Meilenstein und Erfolg." },
  chest: { label: "Belohnung & Schatz", summary: "Offene Truhe: Belohnung und Schatz." },
  relic: { label: "Wert & Vermächtnis", summary: "Wertvolle Reliquie: Vermächtnis und Wert." },
  gift: { label: "Übergabe & Geschenk", summary: "Verpackte Übergabe: Geschenk und Abschluss." },
  cake: { label: "Feier & Abschluss", summary: "Kuchen und Kerzen: Feier und Abschluss." },
  confetti: { label: "Feier & Erfolg", summary: "Konfetti in der Luft: Feier und Erfolg." },
  "heart-bloom": { label: "Liebe & Dankbarkeit", summary: "Herz in Blüte: Liebe und Dankbarkeit." },
  pumpkin: { label: "Halloween", summary: "Halloween-Kürbis: gruselige Nacht." },
  crypt: { label: "Horror & Geheimnis", summary: "Öffnende Krypta: Horror und Geheimnis." },
  candle: { label: "Erinnerung & Licht", summary: "Warme Kerze: Erinnerung und Licht." },
  potion: { label: "Magie & Experiment", summary: "Blubbernde Phiole: Magie und Experiment." },
  "alien-egg": { label: "Weltraum & Geheimnis", summary: "Alien-Ei: Geheimnis aus dem All." },
  typewriter: { label: "Text & Redaktion", summary: "Schreibmaschine: Text und Redaktion." },
  bloque: { label: "Aufbau & Bausteine", summary: "Voxelblock, der aufbricht und explodiert: Aufbau, Teile und Spiel." },
};

/** Tamaño CSS de la miniatura; el canvas se dibuja a DPR 2 (600×340). */
const PREVIEW_W = 300;
const PREVIEW_H = 170;
const PREVIEW_DPR = 2;
/** ~28 fps: suficiente para el revelado y barato gracias al recorte por visibilidad. */
const FRAME_MS = 36;
/** Apertura canónica del bucle de la galería (la del core). */
const PREVIEW_OPEN_MS = Number.isFinite(EFFECT_OPEN_MS) && EFFECT_OPEN_MS > 0 ? EFFECT_OPEN_MS : 1800;
/** Tiempo abierto antes de reiniciar el bucle: en la pausa se anima la cola residual. */
const HOLD_OPEN_MS = 1300;
/** Desfase inicial por tarjeta para que la rejilla se sienta viva. */
const STAGGER_MS = 140;

type FilterId = "all" | EffectFamilyId;

/** Orden de familias semánticas para agrupar tarjetas. */
const FAMILY_ORDER: readonly EffectFamilyId[] = EFFECT_FAMILIES.map((f) => f.id);
const FAMILY_BY_ID: ReadonlyMap<EffectFamilyId, EffectFamilyDef> = new Map(EFFECT_FAMILIES.map((f) => [f.id, f]));

function prefersReducedMotion(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

/** Rectángulo redondeado compatible con WebView2/Chrome de cualquier versión. */
function rr(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const rad = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

/** Vista estática para «Sin efecto»: un nodo limpio con el tema actual. */
function drawNonePreview(ctx: CanvasRenderingContext2D, w: number, h: number, theme: EnramadaTheme): void {
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, theme.bgTop);
  bg.addColorStop(0.55, theme.bgMid);
  bg.addColorStop(1, theme.bgBottom);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  const glow = ctx.createRadialGradient(w * 0.5, h * 0.46, 6, w * 0.5, h * 0.46, w * 0.55);
  glow.addColorStop(0, theme.backdropGlowA);
  glow.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h);

  const cw = Math.min(190, w * 0.64);
  const ch = 68;
  const x = (w - cw) / 2;
  const y = (h - ch) / 2;

  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,0.55)";
  ctx.shadowBlur = 20;
  ctx.shadowOffsetY = 9;
  rr(ctx, x, y, cw, ch, 13);
  ctx.fillStyle = theme.cardPlate;
  ctx.fill();
  ctx.restore();

  rr(ctx, x + 0.75, y + 0.75, cw - 1.5, ch - 1.5, 12.25);
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = theme.cardFrameLight;
  ctx.globalAlpha = 0.85;
  ctx.stroke();
  ctx.globalAlpha = 1;

  rr(ctx, x + 13, y + 14, 4, ch - 28, 2);
  ctx.fillStyle = theme.accent;
  ctx.fill();

  const tx = x + 27;
  const avail = cw - 27 - 16;
  rr(ctx, tx, y + 17, Math.min(avail * 0.6, 92), 9, 4.5);
  ctx.fillStyle = theme.textMain;
  ctx.fill();

  rr(ctx, tx, y + 34, avail * 0.94, 5, 2.5);
  ctx.fillStyle = theme.textNote;
  ctx.globalAlpha = 0.72;
  ctx.fill();

  rr(ctx, tx, y + 45, avail * 0.68, 5, 2.5);
  ctx.fill();
  ctx.globalAlpha = 1;
}

export function EffectGalleryDialog(props: EffectGalleryDialogProps): JSX.Element | null {
  if (!props.open) return null;
  if (typeof document === "undefined") return null;
  return createPortal(<GalleryPanel {...props} />, document.body);
}

function GalleryPanel({
  lang,
  themeName,
  world,
  current,
  hasSelection,
  onPick,
  onClose,
}: EffectGalleryDialogProps): JSX.Element {
  const t = (es: string, en: string, pt: string, fr: string, de: string): string =>
    cxT(lang, es, en, pt, fr, de);
  const effectSound = useApp((s) => s.effectSound);
  const setEffectSound = useApp((s) => s.setEffectSound);
  const panelRef = useRef<HTMLDivElement>(null);
  const canvases = useRef<Array<HTMLCanvasElement | null>>([]);
  /** Inicio (performance.now) del bucle propio de cada tarjeta tras pulsar ▶. */
  const replayAt = useRef<Map<string, number>>(new Map());
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  /** Distingue un clic real en el fondo de un arrastre que acaba fuera del panel. */
  const overlayDown = useRef(false);
  const [category, setCategory] = useState<FilterId>("all");

  /* Sólo efectos con etiqueta disponible: si el core aún no expone alguno,
   * la galería sigue siendo utilizable sin romperse. */
  const effects = useMemo<EnramadaEffectId[]>(
    () => ENRAMADA_EFFECTS.filter((id: EnramadaEffectId) => id !== "typewriter" && EFFECT_LABELS[id] != null),
    [],
  );
  const theme = useMemo(() => enramadaThemeOf(themeName), [themeName]);
  const cur: EnramadaEffectId | null = current ?? null;
  const worldId: EnramadaWorldId | null = world ?? null;

  const counts = useMemo(() => {
    const out: Record<string, number> = { all: effects.length };
    for (const f of FAMILY_ORDER) out[f] = 0;
    for (const id of effects) {
      const fam = effectFamilyOf(id);
      out[fam] = (out[fam] ?? 0) + 1;
    }
    return out;
  }, [effects]);

  /* Orden estable por familia semántica (orden de EFFECT_FAMILIES) y, dentro
   * de cada familia, por orden de catálogo. */
  const ordered = useMemo<EnramadaEffectId[]>(
    () => [...effects].sort((a, b) => FAMILY_ORDER.indexOf(effectFamilyOf(a)) - FAMILY_ORDER.indexOf(effectFamilyOf(b))),
    [effects],
  );

  const filtered = useMemo<EnramadaEffectId[]>(
    () => (category === "all" ? ordered : ordered.filter((id) => effectFamilyOf(id) === category)),
    [ordered, category],
  );

  const chips = useMemo<Array<{ id: FilterId; es: string; en: string; pt: string; fr: string; de: string; count: number }>>(
    () => [
      { id: "all" as FilterId, es: "Todas", en: "All", pt: "Todas", fr: "Toutes", de: "Alle", count: counts.all },
      ...EFFECT_FAMILIES.filter((f) => (counts[f.id] ?? 0) > 0).map((f) => ({
        id: f.id as FilterId,
        es: f.labelEs,
        en: f.labelEn,
        pt: FAMILY_PT[f.id]?.label ?? f.labelEs,
        fr: FAMILY_FR[f.id]?.label ?? f.labelEn,
        de: FAMILY_DE[f.id]?.label ?? f.labelEn,
        count: counts[f.id] ?? 0,
      })),
    ],
    [counts],
  );

  /* Sugerencias para el nodo seleccionado (título + nota + tarea + contenido):
   * se leen una vez de la tienda al abrir la galería; si no hay selección o el
   * nodo no tiene texto, no se muestra la banda. */
  const nodeCtx = useMemo<{ title: string; ids: EnramadaEffectId[] } | null>(() => {
    try {
      const st = useApp.getState();
      const tab = Array.isArray(st.tabs) ? st.tabs.find((t) => t.id === st.activeTabId) : undefined;
      const selId = tab?.selectionId ?? null;
      if (!tab || !selId) return null;
      const map = docToMap(tab.doc);
      const node = nodeById(map, selId);
      if (!node) return null;
      const info = nodeSemanticInfo(node);
      if (!info.text.trim() && info.roles.length === 0) return null;
      const ids = suggestEffectsForText(info.text, info.roles, 3).filter((id) => effects.includes(id));
      return ids.length > 0 ? { title: node.title, ids } : null;
    } catch {
      return null;
    }
  }, [effects]);
  const nodeSuggested = useMemo(() => new Set<EnramadaEffectId>(nodeCtx ? nodeCtx.ids : []), [nodeCtx]);

  /* Secciones por familia semántica conservando el slot de canvas de cada
   * tarjeta (slot = índice dentro de `filtered`, que es la lista animada). */
  const sections = useMemo(() => {
    const out: Array<{ fam: EffectFamilyDef; items: Array<{ id: EnramadaEffectId; slot: number }> }> = [];
    for (let i = 0; i < filtered.length; i++) {
      const id = filtered[i];
      const fid = effectFamilyOf(id);
      let sec = out.find((s) => s.fam.id === fid);
      if (!sec) {
        sec = { fam: FAMILY_BY_ID.get(fid) ?? EFFECT_FAMILIES[EFFECT_FAMILIES.length - 1], items: [] };
        out.push(sec);
      }
      sec.items.push({ id, slot: i });
    }
    return out;
  }, [filtered]);

  /* Esc cierra aunque el foco esté en cualquier tarjeta; corta la propagación
   * en captura para que los atajos globales de la app no se enteren. */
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

  /* Miniaturas reales 300×170 CSS a DPR 2 (600×340). «Sin efecto» es estático;
   * los efectos visibles comparten un único rAF con progreso lineal + cola
   * residual, arranque escalonado por tarjeta, recorte por IntersectionObserver
   * (no se pintan lienzos fuera de pantalla) y pausa con la pestaña oculta.
   * Con movimiento reducido se pinta un único fotograma abierto por efecto. */
  useEffect(() => {
    const reduced = prefersReducedMotion();
    const cw = PREVIEW_W * PREVIEW_DPR;
    const ch = PREVIEW_H * PREVIEW_DPR;
    const list = filtered;
    const openMs = PREVIEW_OPEN_MS;

    const paint = (
      slot: number,
      kind: EnramadaEffectId | null,
      progress: number,
      elapsedMs: number,
      timeMs: number,
      red: boolean,
    ): void => {
      const cv = canvases.current[slot];
      if (!cv) return;
      const ctx = cv.getContext("2d");
      if (!ctx) return;
      if (cv.width !== cw) cv.width = cw;
      if (cv.height !== ch) cv.height = ch;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, cw, ch);
      ctx.save();
      ctx.scale(PREVIEW_DPR, PREVIEW_DPR);
      try {
        if (kind) {
          drawEffectPreview(ctx, PREVIEW_W, PREVIEW_H, kind, progress, timeMs, theme, red, {
            durationMs: openMs,
            elapsedMs,
          });
        } else {
          drawNonePreview(ctx, PREVIEW_W, PREVIEW_H, theme);
        }
      } catch {
        /* Un efecto sin dibujo disponible no rompe la galería. */
      }
      ctx.restore();
    };

    /* «Sin efecto» (slot 0) es estático y sólo existe con el filtro «Todas». */
    paint(0, null, 1, 0, 0, true);

    if (reduced) {
      for (let i = 0; i < list.length; i++) {
        const kind = list[i];
        if (kind) paint(i + 1, kind, 1, 0, 0, true);
      }
      return;
    }

    const cycleMs = openMs + HOLD_OPEN_MS;
    const baseStart = performance.now();
    const visible = new Set<Element>();
    let io: IntersectionObserver | null = null;
    let ioReady = false;
    if (typeof IntersectionObserver !== "undefined") {
      try {
        io = new IntersectionObserver(
          (entries) => {
            ioReady = true;
            for (const en of entries) {
              if (en.isIntersecting) visible.add(en.target);
              else visible.delete(en.target);
            }
          },
          { root: null, rootMargin: "80px 0px", threshold: 0.01 },
        );
        for (let i = 0; i < list.length; i++) {
          const cv = canvases.current[i + 1];
          if (cv) io.observe(cv);
        }
      } catch {
        io = null;
      }
    }

    let raf = 0;
    let last = -1;
    const stopLoop = (): void => {
      if (raf) {
        cancelAnimationFrame(raf);
        raf = 0;
      }
    };
    const frame = (now: number): void => {
      raf = requestAnimationFrame(frame);
      if (last >= 0 && now - last < FRAME_MS) return;
      last = now;
      for (let i = 0; i < list.length; i++) {
        const kind = list[i];
        if (!kind) continue;
        const cv = canvases.current[i + 1];
        if (!cv) continue;
        if (io && ioReady && !visible.has(cv)) continue;
        const replay = replayAt.current.get(kind);
        const cardStart = replay !== undefined ? replay : baseStart + (i % 4) * STAGGER_MS;
        const elapsed = Math.max(0, now - cardStart);
        const phase = elapsed % cycleMs;
        if (phase < openMs) paint(i + 1, kind, phase / openMs, phase, elapsed, false);
        else paint(i + 1, kind, 1, openMs + (phase - openMs), elapsed, false);
      }
    };
    const startLoop = (): void => {
      if (raf) return;
      if (typeof document !== "undefined" && document.visibilityState === "hidden") return;
      last = -1;
      raf = requestAnimationFrame(frame);
    };
    const onVisibility = (): void => {
      if (typeof document === "undefined") return;
      if (document.visibilityState === "hidden") stopLoop();
      else startLoop();
    };
    if (typeof document !== "undefined") document.addEventListener("visibilitychange", onVisibility);
    startLoop();
    return () => {
      stopLoop();
      if (io) io.disconnect();
      if (typeof document !== "undefined") document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [filtered, theme]);

  const playFor = (_id: EnramadaEffectId): void => {};
  const replayEffect = (id: EnramadaEffectId): void => {
    replayAt.current.set(id, performance.now());
    if (effectSound) playFor(id);
  };
  const pickEffect = (id: EnramadaEffectId): void => {
    if (!hasSelection) return;
    onPick(id);
    if (effectSound) playFor(id);
  };
  const toggleSound = (): void => {
    const next = !effectSound;
    setEffectSound(next);
    if (next) playFor(cur ?? effects[0] ?? "gift");
  };

  const closeLabel = t("Cerrar", "Close", "Fechar", "Fermer", "Schließen");
  const replayLabel = t("Reproducir", "Replay", "Reproduzir", "Rejouer", "Erneut abspielen");
  const subtitle = cxFmt(lang, "{v0} efectos en {v1} familias semánticas: el nodo nace envuelto y se abre para revelar su contenido (texto, imagen o SmartArt). Cada efecto expresa una acción (arranque, trabajo, proceso, idea, decisión, riesgo, logro, cierre, temático) y se agrupa por su significado. Haz clic en una tarjeta para aplicarla y pulsa ▶ para repetir su animación; se reproduce al revelarse en Presentar, al hacer clic en el nodo y con Probar.", "{v0} effects in {v1} semantic families: the node is born wrapped and opens to reveal its content (text, image or SmartArt). Each effect expresses an action (kickoff, work, process, idea, decision, risk, achievement, closing, themed) and is grouped by meaning. Click a card to apply it and press ▶ to replay its animation; it plays when revealed in Present, when clicking the node and with Test.", { v0: effects.length, v1: EFFECT_FAMILIES.length }, "{v0} efeitos em {v1} famílias semânticas: o nó nasce envolvido e se abre para revelar seu conteúdo (texto, imagem ou SmartArt). Cada efeito expressa uma ação (arranque, trabalho, processo, ideia, decisão, risco, conquista, fechamento, temático) e é agrupado por seu significado. Clique em um cartão para aplicá-lo e pressione ▶ para repetir sua animação; ele se reproduz ao ser revelado em Apresentar, ao clicar no nó e com Testar.", "{v0} effets dans {v1} familles sémantiques : le nœud naît emballé et s'ouvre pour révéler son contenu (texte, image ou SmartArt). Chaque effet exprime une action (démarrage, travail, processus, idée, décision, risque, réussite, clôture, thématique) et est regroupé par son sens. Cliquez sur une carte pour l'appliquer et appuyez sur ▶ pour rejouer son animation ; il se joue à la révélation dans Présenter, au clic sur le nœud et avec Tester.", "{v0} Effekte in {v1} semantischen Familien: Der Knoten entsteht eingehüllt und öffnet sich, um seinen Inhalt zu zeigen (Text, Bild oder SmartArt). Jeder Effekt steht für eine Aktion (Start, Arbeit, Prozess, Idee, Entscheidung, Risiko, Erfolg, Abschluss, thematisch) und wird nach Bedeutung gruppiert. Klicke auf eine Karte, um ihn anzuwenden, und drücke ▶, um seine Animation erneut abzuspielen; er läuft beim Aufdecken in Präsentieren, beim Klick auf den Knoten und mit Testen.");
  const sfxHint = t(
    "Sonido sintetizado: pulsa una tarjeta o ▶ para escucharlo.",
    "Synthesized sound: click a card or ▶ to hear it.",
    "Som sintetizado: clique em um cartão ou ▶ para ouvi-lo.",
    "Son synthétisé : cliquez sur une carte ou ▶ pour l'écouter.",
    "Synthetischer Ton: Klicke auf eine Karte oder ▶, um ihn zu hören.",
  );
  const suggestedWorldText = t("Sugerido para este mundo", "Suggested for this world", "Sugerido para este mundo", "Suggéré pour ce monde", "Für diese Welt vorgeschlagen");
  const suggestedNodeText = t("Sugerido para este nodo", "Suggested for this node", "Sugerido para este nó", "Suggéré pour ce nœud", "Für diesen Knoten vorgeschlagen");
  const lockText = t(
    "Selecciona un nodo para aplicarle un efecto",
    "Select a node to apply an effect",
    "Selecione um nó para aplicar um efeito",
    "Sélectionnez un nœud pour lui appliquer un effet",
    "Wähle einen Knoten aus, um ihm einen Effekt zuzuweisen",
  );

  return (
    <div
      className="effect-gallery-overlay"
      data-testid="effect-gallery-dialog"
      role="dialog"
      aria-modal="true"
      aria-label={cxFmt(lang, "{v0} / {v1}", "{v1} / {v0}", { v0: TITLE_ES, v1: TITLE_EN }, "{v0} / {v1}", "{v0} / {v1}", "{v0} / {v1}")}
      onPointerDown={(e) => {
        overlayDown.current = e.target === e.currentTarget;
      }}
      onClick={(e) => {
        if (overlayDown.current && e.target === e.currentTarget) closeRef.current();
        overlayDown.current = false;
      }}
    >
      <div
        className={`effect-gallery-panel${hasSelection ? "" : " is-locked"}`}
        ref={panelRef}
        tabIndex={-1}
      >
        <header className="effect-gallery-head">
          <div className="effect-gallery-heading">
            <span className="effect-gallery-kicker">
              <Icon name="sparkles" size={14} />
              <span>{t("Revelado", "Reveal", "Revelação", "Révélation", "Aufdeckung")}</span>
              <span className="effect-gallery-count" data-testid="effect-gallery-count" aria-live="polite">
                {filtered.length}/{effects.length}
              </span>
            </span>
            <h2 className="effect-gallery-title">
              <span className="effect-gallery-title-main">{t(TITLE_ES, TITLE_EN, TITLE_PT, TITLE_FR, TITLE_DE)}</span>
              <span className="effect-gallery-title-sep" aria-hidden="true">
                /
              </span>
              <span className="effect-gallery-title-alt">{t(TITLE_EN, TITLE_ES, TITLE_EN, TITLE_EN, TITLE_EN)}</span>
            </h2>
            <p className="effect-gallery-sub">{subtitle}</p>
          </div>
          <div className="effect-gallery-tools">
            <button
              type="button"
              className="effect-gallery-auto"
              data-testid="effect-gallery-auto"
              title={t(
                "Asigna efectos de revelado a muchos nodos a la vez (todo el mapa, por niveles o solo hojas)",
                "Assign reveal effects to many nodes at once (whole map, by levels or leaves only)",
                "Atribui efeitos de revelação a muitos nós de uma vez (todo o mapa, por níveis ou somente folhas)",
                "Assigne des effets de révélation à plusieurs nœuds à la fois (toute la carte, par niveaux ou feuilles uniquement)",
                "Weise vielen Knoten gleichzeitig Aufdeckungseffekte zu (ganze Karte, nach Ebenen oder nur Blätter)",
              )}
              onClick={() => {
                try {
                  window.dispatchEvent(new CustomEvent("enr-effect-auto"));
                } catch {
                  /* sin window: no hay nada que abrir */
                }
                closeRef.current();
              }}
            >
              <Icon name="sparkles" size={14} />
              <span>{t("Auto efectos…", "Auto effects…", "Auto efeitos…", "Auto effets…", "Auto-Effekte…")}</span>
            </button>

            <button
              type="button"
              className="icon-btn effect-gallery-close"
              data-testid="effect-gallery-close"
              aria-label={closeLabel}
              title={closeLabel}
              onClick={() => closeRef.current()}
            >
              <Icon name="close" size={16} />
            </button>
          </div>
        </header>

        {!hasSelection ? (
          <div className="effect-gallery-lock" role="status" data-testid="effect-gallery-lock">
            <Icon name="pin" size={14} />
            <span>{lockText}</span>
          </div>
        ) : null}

        <div className="effect-gallery-chips" role="group" aria-label={t("Familia semántica", "Semantic family", "Família semântica", "Famille sémantique", "Semantische Familie")}>
          {chips.map((c) => {
            const on = category === c.id;
            return (
              <button
                key={c.id}
                type="button"
                className={`effect-gchip${on ? " is-on" : ""}`}
                data-testid={`effect-cat-${c.id}`}
                aria-pressed={on}
                onClick={() => setCategory(c.id)}
              >
                <span>{t(c.es, c.en, c.pt, c.fr, c.de)}</span>
                <span className="effect-gchip-count" aria-hidden="true">
                  {c.count}
                </span>
              </button>
            );
          })}

        </div>

        <div className="effect-gallery-body">
          {nodeCtx && nodeCtx.ids.length > 0 ? (
            <div className="effect-suggest" data-testid="effect-suggest-bar">
              <div className="effect-suggest-head">
                <Icon name="sparkles" size={12} />
                <span>{t("Sugeridos para este nodo", "Suggested for this node", "Sugeridos para este nó", "Suggérés pour ce nœud", "Für diesen Knoten vorgeschlagen")}</span>
                {nodeCtx.title ? <span className="effect-suggest-node">«{nodeCtx.title}»</span> : null}
              </div>
              <div className="effect-suggest-list">
                {nodeCtx.ids.map((id) => {
                  const sm = EFFECT_MEANING[id];
                  const sName = effectLabelOf(id, lang);
                  const sWhy = sm
                    ? cxT(lang, sm.summaryEs, sm.summaryEn, sm.summaryEs, MEANING_FR[id]?.summary ?? sm.summaryEn, MEANING_DE[id]?.summary ?? sm.summaryEn)
                    : "";
                  return (
                    <button
                      key={id}
                      type="button"
                      className={`effect-suggest-chip${cur === id ? " is-on" : ""}`}
                      data-testid={`effect-suggest-${id}`}
                      disabled={!hasSelection}
                      title={sWhy}
                      onClick={() => pickEffect(id)}
                    >
                      <span className="effect-suggest-name">{sName}</span>
                      {sm ? (
                        <span className="effect-suggest-tag">
                          {t(
                            sm.labelEs,
                            sm.labelEn,
                            sm.labelEs,
                            MEANING_FR[id]?.label ?? sm.labelEn,
                            MEANING_DE[id]?.label ?? sm.labelEn,
                          )}
                        </span>
                      ) : null}
                    </button>
                  );
                })}
              </div>
            </div>
          ) : null}
          <div
            className="effect-gallery-grid"
            role="group"
            aria-label={t(TITLE_ES, TITLE_EN, TITLE_PT, TITLE_FR, TITLE_DE)}
          >
            {category === "all" ? (
              <button
                type="button"
                className={`effect-gcard effect-gcard-none${cur === null ? " is-on" : ""}`}
                data-testid="effect-card-none"
                data-effect="none"
                aria-pressed={cur === null}
                aria-disabled={!hasSelection}
                disabled={!hasSelection}
                title={t(
                  "El nodo aparece tal cual, sin envoltura ni revelado.",
                  "The node appears as is, with no wrapper or reveal.",
                  "O nó aparece como está, sem envelope nem revelação.",
                  "Le nœud apparaît tel quel, sans enveloppe ni révélation.",
                  "Der Knoten erscheint unverändert, ohne Hülle oder Aufdeckung.",
                )}
                onClick={() => {
                  if (hasSelection) onPick(null);
                }}
              >
                <span className="effect-gcard-preview">
                  <canvas
                    ref={(el) => {
                      canvases.current[0] = el;
                    }}
                    className="effect-gcard-canvas"
                    width={PREVIEW_W * PREVIEW_DPR}
                    height={PREVIEW_H * PREVIEW_DPR}
                    aria-hidden="true"
                  />
                  {cur === null ? <span className="effect-gcard-check" aria-hidden="true" /> : null}
                </span>
                <span className="effect-gcard-meta">
                  <span className="effect-gcard-name">{t("Sin efecto", "No effect", "Sem efeito", "Sans effet", "Kein Effekt")}</span>
                  <span className="effect-gcard-desc">
                    {t(
                      "El nodo aparece tal cual, sin envoltura ni revelado.",
                      "The node appears as is, with no wrapper or reveal.",
                      "O nó aparece como está, sem envelope nem revelação.",
                      "Le nœud apparaît tel quel, sans enveloppe ni révélation.",
                      "Der Knoten erscheint unverändert, ohne Hülle oder Aufdeckung.",
                    )}
                  </span>
                </span>
              </button>
            ) : null}

            {sections.map((sec) => (
              <section
                key={sec.fam.id}
                className="effect-gfamily"
                data-testid={`effect-family-${sec.fam.id}`}
                aria-label={t(
                  sec.fam.labelEs,
                  sec.fam.labelEn,
                  FAMILY_PT[sec.fam.id]?.label ?? sec.fam.labelEs,
                  FAMILY_FR[sec.fam.id]?.label ?? sec.fam.labelEn,
                  FAMILY_DE[sec.fam.id]?.label ?? sec.fam.labelEn,
                )}
              >
                <header className="effect-gfamily-head">
                  <h3 className="effect-gfamily-title">
                    {t(
                      sec.fam.labelEs,
                      sec.fam.labelEn,
                      FAMILY_PT[sec.fam.id]?.label ?? sec.fam.labelEs,
                      FAMILY_FR[sec.fam.id]?.label ?? sec.fam.labelEn,
                      FAMILY_DE[sec.fam.id]?.label ?? sec.fam.labelEn,
                    )}
                  </h3>
                  <span className="effect-gfamily-count" aria-hidden="true">
                    {sec.items.length}
                  </span>
                  <span className="effect-gfamily-desc">
                    {t(
                      sec.fam.descEs,
                      sec.fam.descEn,
                      FAMILY_PT[sec.fam.id]?.desc ?? sec.fam.descEs,
                      FAMILY_FR[sec.fam.id]?.desc ?? sec.fam.descEn,
                      FAMILY_DE[sec.fam.id]?.desc ?? sec.fam.descEn,
                    )}
                  </span>
                </header>
                <div className="effect-gfamily-grid">
                  {sec.items.map(({ id, slot }) => {
                    const name = effectLabelOf(id, lang);
                    const desc = effectDescOf(id, lang);
                    const meaning = EFFECT_MEANING[id];
                    const meaningLabel = meaning
                      ? t(
                          meaning.labelEs,
                          meaning.labelEn,
                          meaning.labelEs,
                          MEANING_FR[id]?.label ?? meaning.labelEn,
                          MEANING_DE[id]?.label ?? meaning.labelEn,
                        )
                      : "";
                    const summary = meaning
                      ? cxT(lang, meaning.summaryEs, meaning.summaryEn, meaning.summaryEs, MEANING_FR[id]?.summary ?? meaning.summaryEn, MEANING_DE[id]?.summary ?? meaning.summaryEn)
                      : "";
                    const rolesText =
                      meaning && meaning.roles.length > 0
                        ? `${t("Roles", "Roles", "Papéis", "Rôles", "Rollen")}: ${meaning.roles.join(", ")}`
                        : "";
                    const tip = [desc, summary, rolesText].filter((s) => s.length > 0).join("\n");
                    const nodeSug = nodeSuggested.has(id);
                    const worldSug = worldId !== null && EFFECT_WORLD[id] === worldId;
                    const suggested = nodeSug || worldSug;
                    const on = cur === id;
                    const cls = `effect-gcard${on ? " is-on" : ""}${suggested ? " is-suggested" : ""}`;
                    return (
                      <div className="effect-gcard-wrap" key={id}>
                        <button
                          type="button"
                          className={cls}
                          data-testid={`effect-card-${id}`}
                          data-effect={id}
                          data-family={effectFamilyOf(id)}
                          aria-pressed={on}
                          aria-disabled={!hasSelection}
                          disabled={!hasSelection}
                          title={tip}
                          onClick={() => pickEffect(id)}
                        >
                          <span className="effect-gcard-preview">
                            <canvas
                              ref={(el) => {
                                canvases.current[slot + 1] = el;
                              }}
                              className="effect-gcard-canvas"
                              width={PREVIEW_W * PREVIEW_DPR}
                              height={PREVIEW_H * PREVIEW_DPR}
                              aria-hidden="true"
                            />
                            {suggested ? (
                              <span className="effect-gcard-suggest">
                                <Icon name="sparkles" size={10} />
                                <span className="effect-gcard-suggest-text">
                                  {nodeSug ? suggestedNodeText : suggestedWorldText}
                                </span>
                              </span>
                            ) : null}
                            {on ? <span className="effect-gcard-check" aria-hidden="true" /> : null}
                          </span>
                          <span className="effect-gcard-meta">
                            <span className="effect-gcard-name">{name}</span>
                            {meaning ? (
                              <span
                                className="effect-gcard-meaning"
                                data-testid={`effect-meaning-${id}`}
                                title={tip}
                              >
                                <span className="effect-gcard-meaning-tag">{meaningLabel}</span>
                                <span className="effect-gcard-meaning-sum">{summary}</span>
                              </span>
                            ) : null}
                            <span className="effect-gcard-desc">{desc}</span>
                          </span>
                        </button>
                        <button
                          type="button"
                          className="effect-gcard-replay"
                          data-testid={`effect-replay-${id}`}
                          aria-label={replayLabel}
                          title={replayLabel}
                          onClick={(e) => {
                            e.stopPropagation();
                            replayEffect(id);
                          }}
                        >
                          <svg width="12" height="12" viewBox="0 0 24 24" aria-hidden="true">
                            <path d="M7 4.5l12 7.5-12 7.5z" fill="currentColor" />
                          </svg>
                        </button>
                      </div>
                    );
                  })}
                </div>
              </section>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
