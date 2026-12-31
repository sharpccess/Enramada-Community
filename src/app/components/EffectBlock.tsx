import { useEffect, useMemo, useRef, useState } from "react";import { isEnramadaEffect, type EnramadaEffectId, type EnramadaWorldId } from "../../core/model";import { EFFECT_LABELS, EFFECT_MS_DEFAULT, EFFECT_WORLD, drawEffectPreview, effectDurationMs } from "../../core/effects";import { enramadaThemeOf } from "../../core/render";
import type { Lang } from "../../strings";import { useApp } from "../store";import { Icon } from "./Icon";import { cxT, isNewSixLang } from "../../i18n/cx";import { cxFmt } from "../i18nText";

/** Evento global que abre la galería de efectos para un nodo. */
export const EFFECT_GALLERY_EVENT = "enr-effect-gallery";
/** Evento global que pide reproducir «Probar» el efecto de un nodo. */
export const EFFECT_PROBE_EVENT = "enr-effect-probe";

/** Nombres y descripciones fr/de de los efectos (el núcleo solo trae es/en/pt). */
export const EFFECT_LABELS_FR: Record<EnramadaEffectId, string> = {
  "alien-egg": "Œuf alien",
  pumpkin: "Citrouille",
  gift: "Cadeau",
  "heart-bloom": "Cœur en fleur",
  crypt: "Crypte",
  confetti: "Piñata de confettis",
  portal: "Portail",
  blast: "Explosion",
  candle: "Bougie des morts",
  chest: "Coffre au trésor",
  potion: "Potion",
  relic: "Relique",
  bloom: "Floraison",
  seed: "Graine",
  butterfly: "Papillon",
  holo: "Hologramme",
  rocket: "Fusée",
  teleport: "Téléportation",
  dice: "Dé",
  typewriter: "Machine à écrire",
  cake: "Gâteau",
  assembly: "Assemblage",
  hammer: "Marteau et enclume",
  gears: "Engrenages",
  bulb: "Ampoule",
  scales: "Balance",
  key: "Clé qui ouvre",
  flag: "Drapeau et objectif",
  shield: "Bouclier",
  beacon: "Phare",
  bridge: "Pont",
  hourglass: "Sablier",
  bloque: "Bloc",
};

export const EFFECT_LABELS_DE: Record<EnramadaEffectId, string> = {
  "alien-egg": "Alien-Ei",
  pumpkin: "Kürbis",
  gift: "Geschenk",
  "heart-bloom": "Herzblüte",
  crypt: "Krypta",
  confetti: "Konfetti-Piñata",
  portal: "Portal",
  blast: "Explosion",
  candle: "Totenkerze",
  chest: "Schatztruhe",
  potion: "Trank",
  relic: "Reliquie",
  bloom: "Blüte",
  seed: "Samen",
  butterfly: "Schmetterling",
  holo: "Hologramm",
  rocket: "Rakete",
  teleport: "Teleportation",
  dice: "Würfel",
  typewriter: "Schreibmaschine",
  cake: "Kuchen",
  assembly: "Montage",
  hammer: "Hammer & Amboss",
  gears: "Zahnräder",
  bulb: "Glühbirne",
  scales: "Waage",
  key: "Schlüssel, der öffnet",
  flag: "Flagge & Ziel",
  shield: "Schild",
  beacon: "Leuchtturm",
  bridge: "Brücke",
  hourglass: "Sanduhr",
  bloque: "Block",
};

export const EFFECT_DESC_FR: Record<EnramadaEffectId, string> = {
  "alien-egg": "Œuf organique qui s'ouvre en pétales avec des spores lumineuses.",
  pumpkin: "Citrouille sculptée dont le couvercle se soulève parmi les braises.",
  gift: "Boîte cadeau avec ruban qui saute et révèle l'intérieur.",
  "heart-bloom": "Bouton de cœur qui éclot en pétales et petits cœurs.",
  crypt: "Crypte de pierre qui s'ouvre avec une brume spectrale.",
  confetti: "Boule de fête qui éclate en confettis et serpentins.",
  portal: "Faille d'énergie qui se déchire et s'ouvre en étincelles.",
  blast: "Caisse de ravitaillement qui explose en éclair et étincelles.",
  candle: "Bougie et souci qui fleurissent d'une lumière chaude.",
  chest: "Coffre en bois et or qui fait sauter son couvercle dans un éclat de pièces.",
  potion: "Fiole bouillonnante qui éclate en vapeur colorée.",
  relic: "Amulette ancienne qui tourne, scintille et libère sa lumière dorée.",
  bloom: "Bouton qui déploie ses pétales et un pollen lumineux.",
  seed: "Graine qui germe en pousses et feuilles instantanément.",
  butterfly: "Cocon d'ailes qui s'ouvrent et prennent leur envol.",
  holo: "Projection numérique qui grésille, scanne et se matérialise.",
  rocket: "Fusée qui allume sa mèche et décolle dans les flammes et la fumée.",
  teleport: "Faisceau de lumière qui désintègre la capsule et la recompose.",
  dice: "Dé qui roule, rebondit et éclate en confettis colorés.",
  typewriter: "Chariot qui tape, avance et envoie la feuille au vent.",
  cake: "Gâteau avec bougies qui s'éteignent dans des confettis et des bonbons.",
  assembly: "Plaques d'armure qui se déploient, tournent et s'emboîtent pour révéler le nœud.",
  hammer: "Marteau qui se lève, frappe l'enclume et jaillit en étincelles : travail et exécution.",
  gears: "Roues dentées qui s'engrènent et tournent : processus, opération et équipe.",
  bulb: "Ampoule qui s'allume avec filament et rayons : idée et innovation.",
  scales: "Balance qui penche et s'équilibre avec des poids : décision et évaluation.",
  key: "Clé qui tourne et ouvre un cadenas dans un éclair : solution et déblocage.",
  flag: "Mât planté et drapeau qui flotte au vent : objectif, jalon et réussite.",
  shield: "Bouclier qui se forme et bloque un impact en ondes de choc : risque et protection.",
  beacon: "Faisceau de lumière qui balaie depuis la tour : vision, direction et leadership.",
  bridge: "Planches et arche qui se déploient pour relier deux rives : alliance et intégration.",
  hourglass: "Sable qui tombe et sablier qui se retourne : délai, urgence et temps.",
  bloque: "Bloc voxel qui se fissure et éclate en petits cubes pour révéler le nœud.",
};

export const EFFECT_DESC_DE: Record<EnramadaEffectId, string> = {
  "alien-egg": "Organisches Ei, das sich in Blütenblättern mit leuchtenden Sporen öffnet.",
  pumpkin: "Geschnitzter Kürbis, dessen Deckel sich zwischen Glut hebt.",
  gift: "Geschenkbox mit Schleife, die aufspringt und das Innere zeigt.",
  "heart-bloom": "Herzknospe, die zu Blütenblättern und kleinen Herzen aufblüht.",
  crypt: "Steinkrypta, die sich mit geisterhaftem Nebel öffnet.",
  confetti: "Partyball, der in Konfetti und Luftschlangen explodiert.",
  portal: "Energieriss, der mit Funken aufreißt und sich öffnet.",
  blast: "Vorratskiste, die in Blitz und Funken explodiert.",
  candle: "Kerze und Ringelblume, die in warmem Licht erblühen.",
  chest: "Holztruhe mit Gold, die ihren Deckel zwischen Münzen und Glitzern aufsprengt.",
  potion: "Blubbernde Phiole, die in farbigen Dampf explodiert.",
  relic: "Uraltes Amulett, das sich dreht, funkelt und goldenes Licht freisetzt.",
  bloom: "Knospe, die Blütenblätter und leuchtenden Pollen entfaltet.",
  seed: "Samen, der sofort zu Trieben und Blättern keimt.",
  butterfly: "Flügelkokon, der sich öffnet und abhebt.",
  holo: "Digitale Projektion, die flackert, scannt und sich materialisiert.",
  rocket: "Rakete, die die Lunte entzündet und zwischen Flammen und Rauch abhebt.",
  teleport: "Lichtstrahl, der die Kapsel auflöst und neu zusammensetzt.",
  dice: "Würfel, der rollt, springt und in buntem Konfetti explodiert.",
  typewriter: "Wagen, der tippt, vorrückt und das Blatt in den Wind schleudert.",
  cake: "Kuchen mit Kerzen, die zwischen Konfetti und Süßigkeiten ausgehen.",
  assembly: "Rüstungsplatten, die sich entfalten, drehen und einrasten, um den Knoten zu zeigen.",
  hammer: "Hammer, der sich hebt, den Amboss schlägt und Funken sprüht: Arbeit und Ausführung.",
  gears: "Ineinandergreifende Zahnräder, die sich drehen: Prozess, Ablauf und Team.",
  bulb: "Glühbirne, die mit Glühfaden und Strahlen aufleuchtet: Idee und Innovation.",
  scales: "Waage, die sich neigt und mit Gewichten ausgleicht: Entscheidung und Bewertung.",
  key: "Schlüssel, der sich dreht und ein Schloss mit Blitz öffnet: Lösung und Entsperren.",
  flag: "Mast eingepflanzt und Flagge im Wind: Ziel, Meilenstein und Erfolg.",
  shield: "Schild, das sich bildet und einen Aufprall mit Schockwellen abwehrt: Risiko und Schutz.",
  beacon: "Lichtstrahl, der vom Turm schwenkt: Vision, Richtung und Führung.",
  bridge: "Planken und Bogen, die sich entfalten und zwei Ufer verbinden: Bündnis und Integration.",
  hourglass: "Fallender Sand und Sanduhr, die sich dreht: Frist, Eile und Zeit.",
  bloque: "Voxelblock, der aufbricht und in kleine Würfel zerspringt, um den Knoten zu zeigen.",
};

/** Nombre localizado de un efecto (es/en/pt del núcleo + fr/de locales). */
export function effectLabelOf(id: EnramadaEffectId, lang: Lang): string {
  const copy = EFFECT_LABELS[id];
  if (lang === "fr") return EFFECT_LABELS_FR[id] ?? copy?.en ?? id;
  if (lang === "de") return EFFECT_LABELS_DE[id] ?? copy?.en ?? id;
  if (lang === "pt") return copy?.pt ?? copy?.es ?? id;
  if (isNewSixLang(lang) && copy) return cxT(lang, copy.es, copy.en, copy.pt ?? copy.en, EFFECT_LABELS_FR[id] ?? copy.en, EFFECT_LABELS_DE[id] ?? copy.en);
  if (lang === "en") return copy?.en ?? id;
  return copy?.es ?? id;
}

/** Descripción localizada de un efecto (es/en/pt del núcleo + fr/de locales). */
export function effectDescOf(id: EnramadaEffectId, lang: Lang): string {
  const copy = EFFECT_LABELS[id];
  if (lang === "fr") return EFFECT_DESC_FR[id] ?? copy?.descEn ?? "";
  if (lang === "de") return EFFECT_DESC_DE[id] ?? copy?.descEn ?? "";
  if (lang === "pt") return copy?.descPt ?? copy?.descEs ?? "";
  if (isNewSixLang(lang) && copy) return cxT(lang, copy.descEs ?? "", copy.descEn ?? "", copy.descPt ?? copy.descEn ?? "", EFFECT_DESC_FR[id] ?? copy.descEn ?? "", EFFECT_DESC_DE[id] ?? copy.descEn ?? "");
  if (lang === "en") return copy?.descEn ?? "";
  return copy?.descEs ?? "";
}

export interface EffectBlockProps {
  nodeId: string;
  effect?: EnramadaEffectId | null;
  lang: Lang;
  themeName: string;
  world?: EnramadaWorldId | null;
}

/** Tamaño CSS de la miniatura; el canvas se dibuja a DPR 2 (240×152). */
const PREVIEW_W = 120;
const PREVIEW_H = 76;
const PREVIEW_DPR = 2;
/** ~30 fps: bucle de apertura suave y barato para una miniatura pequeña. */
const FRAME_MS = 33;
/** Pausa abierta del bucle: durante ella se anima la cola residual del efecto. */
const HOLD_OPEN_MS = 1400;
/** Límites del bucle de la miniatura (la duración real del nodo es 500..4000 ms). */
const PREVIEW_MIN_OPEN_MS = 900;
const PREVIEW_MAX_OPEN_MS = 2600;

function prefersReducedMotion(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

/** Glifo de altavoz (encendido con ondas, apagado con aspa); compartido con la galería. */
export function EffectSoundGlyph({ on }: { on: boolean }): JSX.Element {
  return (
    <svg
      className="effect-sound-glyph"
      width="13"
      height="13"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M4 9.5v5h3.5L12 18V6L7.5 9.5z" fill="currentColor" stroke="none" />
      {on ? (
        <>
          <path d="M15.5 9a4.2 4.2 0 0 1 0 6" />
          <path d="M18.2 6.4a8 8 0 0 1 0 11.2" />
        </>
      ) : (
        <path d="M16 9.5l5 5m0-5l-5 5" />
      )}
    </svg>
  );
}

export function EffectBlock({ nodeId, effect, lang, themeName, world }: EffectBlockProps): JSX.Element {
  const setNodeEffect = useApp((s) => s.setNodeEffect);
  const setNodeEffectMs = useApp((s) => s.setNodeEffectMs);
  const effectSound = useApp((s) => s.effectSound);
  const setEffectSound = useApp((s) => s.setEffectSound);
  /** Duración guardada del nodo (ms) o null si usa la de por defecto. */
  const effectMs = useApp((s) => {
    const tab = s.tabs.find((t) => t.id === s.activeTabId);
    const node = tab?.doc.nodes.find((n) => n.id === nodeId);
    return typeof node?.effectMs === "number" ? node.effectMs : null;
  });
  const [replayTick, setReplayTick] = useState(0);
  const t = (es: string, en: string, pt: string, fr: string, de: string): string =>
    cxT(lang, es, en, pt, fr, de);

  /* Cualquier valor ausente o no reconocido se trata como «sin efecto». */
  const active: EnramadaEffectId | null = isEnramadaEffect(effect) ? effect : null;
  const theme = useMemo(() => enramadaThemeOf(themeName), [themeName]);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  /** Duración efectiva (saneada 500..4000; 1800 por defecto). */
  const durationMs = effectDurationMs(effectMs ?? undefined);
  const seconds = durationMs / 1000;
  const isDefaultMs = durationMs === EFFECT_MS_DEFAULT;

  /* Miniatura viva: mismo bucle que la galería (revelado lineal + cola residual
   * en la pausa), con un único fotograma abierto si hay movimiento reducido. Se
   * pausa con la pestaña oculta y se cancela al desmontar, cambiar de efecto,
   * cambiar la duración o pulsar «Probar» (reinicia el bucle). */
  useEffect(() => {
    if (!active) return;
    const cv = canvasRef.current;
    if (!cv) return;
    const ctx = cv.getContext("2d");
    if (!ctx) return;

    const cw = PREVIEW_W * PREVIEW_DPR;
    const ch = PREVIEW_H * PREVIEW_DPR;
    const openMs = Math.max(PREVIEW_MIN_OPEN_MS, Math.min(PREVIEW_MAX_OPEN_MS, effectDurationMs(effectMs ?? undefined)));
    const paint = (progress: number, elapsedMs: number, timeMs: number, reduced: boolean): void => {
      if (cv.width !== cw) cv.width = cw;
      if (cv.height !== ch) cv.height = ch;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, cw, ch);
      ctx.save();
      ctx.scale(PREVIEW_DPR, PREVIEW_DPR);
      try {
        drawEffectPreview(ctx, PREVIEW_W, PREVIEW_H, active, progress, timeMs, theme, reduced, {
          durationMs: openMs,
          elapsedMs,
        });
      } catch {
        /* Un efecto sin dibujo disponible deja el marco con su fondo. */
      }
      ctx.restore();
    };

    if (prefersReducedMotion()) {
      paint(1, 0, 0, true);
      return;
    }

    const cycleMs = openMs + HOLD_OPEN_MS;
    let raf = 0;
    let last = -1;
    let start = performance.now();
    let visible = true;

    const stop = (): void => {
      if (raf) {
        cancelAnimationFrame(raf);
        raf = 0;
      }
    };
    const frame = (now: number): void => {
      raf = requestAnimationFrame(frame);
      if (!visible) return;
      if (last >= 0 && now - last < FRAME_MS) return;
      last = now;
      const elapsed = Math.max(0, now - start);
      const phase = elapsed % cycleMs;
      if (phase < openMs) {
        /* Apertura: progreso LINEAL 0..1 (el core aplica su propia coreografía). */
        paint(phase / openMs, phase, elapsed, false);
      } else {
        /* Abierto: la cola residual avanza durante la pausa (el core la corta a EFFECT_RESIDUAL_MS). */
        paint(1, openMs + (phase - openMs), elapsed, false);
      }
    };
    const startLoop = (): void => {
      if (raf) return;
      if (typeof document !== "undefined" && document.visibilityState === "hidden") return;
      if (!visible) return;
      last = -1;
      start = performance.now();
      raf = requestAnimationFrame(frame);
    };
    const onVisibility = (): void => {
      if (typeof document === "undefined") return;
      if (document.visibilityState === "hidden") stop();
      else startLoop();
    };
    document.addEventListener("visibilitychange", onVisibility);
    /* Miniatura fuera de pantalla/plegada: no gasta rAF mientras no se ve. */
    let io: IntersectionObserver | null = null;
    if (typeof IntersectionObserver !== "undefined") {
      try {
        io = new IntersectionObserver((entries) => {
          visible = entries.some((e) => e.isIntersecting);
          if (visible) startLoop();
          else stop();
        });
        io.observe(cv);
      } catch {
        io = null;
      }
    }
    startLoop();
    return () => {
      stop();
      document.removeEventListener("visibilitychange", onVisibility);
      try {
        io?.disconnect();
      } catch {
        // observer ya cerrado
      }
    };
  }, [active, theme, effectMs, replayTick]);

  const openGallery = (): void => {
    window.dispatchEvent(new CustomEvent(EFFECT_GALLERY_EVENT, { detail: { nodeId } }));
  };
  const probeEffect = (): void => {
    /* El sonido de «Probar» lo reproduce Stage al recibir el evento (dueño único). */
    window.dispatchEvent(new CustomEvent(EFFECT_PROBE_EVENT, { detail: { nodeId } }));
    setReplayTick((v) => v + 1);
  };
  const removeEffect = (): void => {
    setNodeEffect(nodeId, null);
  };
  const toggleSound = (): void => {};
  const onDuration = (raw: string): void => {
    const v = Number(raw);
    if (!Number.isFinite(v)) return;
    setNodeEffectMs(nodeId, Math.round(v * 10) * 100, "slider");
  };

  if (!active) {
    return (
      <div className="effect-empty sa-empty" data-testid="effect-empty">
        <p className="insp-hint effect-empty-hint">
          {t(
            "Envuelve este nodo en uno de los 31 efectos (cohete, martillo, engranajes, bombilla, huevo alien, regalo…) que se abren para revelar su contenido y reforzar su significado.",
            "Wrap this node in one of the 21 effects (alien egg, gift, pumpkin, chest, rocket…) that open to reveal its content.",
            "Envolva este nó em um dos 31 efeitos (foguete, martelo, engrenagens, lâmpada, ovo alienígena, presente…) que se abrem para revelar seu conteúdo e reforçar seu significado.",
            "Enveloppez ce nœud dans l'un des 31 effets (fusée, marteau, engrenages, ampoule, œuf alien, cadeau…) qui s'ouvrent pour révéler son contenu et renforcer son sens.",
            "Hülle diesen Knoten in einen der 31 Effekte (Rakete, Hammer, Zahnräder, Glühbirne, Alien-Ei, Geschenk…), die sich öffnen, um seinen Inhalt zu zeigen und seine Bedeutung zu verstärken.",
          )}
        </p>
        <div className="effect-empty-actions sa-empty-actions">
          <button
            type="button"
            className="btn btn-primary btn-sm sa-btn effect-btn effect-choose"
            data-testid="effect-choose"
            onClick={openGallery}
          >
            <Icon name="sparkles" size={14} />
            <span>{t("Elegir efecto…", "Choose effect…", "Escolher efeito…", "Choisir un effet…", "Effekt wählen…")}</span>
          </button>
        </div>
      </div>
    );
  }

  const name = effectLabelOf(active, lang);
  const desc = effectDescOf(active, lang);
  const suggested = world != null && EFFECT_WORLD[active] === world;
  const suggestedTitle = t("Sugerido para este mundo", "Suggested for this world", "Sugerido para este mundo", "Suggéré pour ce monde", "Für diese Welt vorgeschlagen");
  const defaultLabel = `${(EFFECT_MS_DEFAULT / 1000).toFixed(1)} s`;

  return (
    <div className="effect-block sa-block" data-testid="effect-block" data-effect={active}>
      <div className="effect-head sa-head">
        <div className="effect-head-main sa-head-main">
          <span className="sa-badge effect-badge">{t("Efecto", "Effect", "Efeito", "Effet", "Effekt")}</span>
          <span className="effect-summary">{name}</span>
          {suggested ? (
            <span className="effect-chip" data-testid="effect-suggested" title={suggestedTitle}>
              <Icon name="sparkles" size={11} />
              <span>{t("Sugerido", "Suggested", "Sugerido", "Suggéré", "Vorgeschlagen")}</span>
            </span>
          ) : null}
        </div>
      </div>

      <div className="effect-main">
        <span className="effect-preview">
          <canvas
            ref={canvasRef}
            className="effect-preview-canvas"
            width={PREVIEW_W * PREVIEW_DPR}
            height={PREVIEW_H * PREVIEW_DPR}
            aria-hidden="true"
          />
        </span>
        <div className="effect-info">
          {desc ? (
            <p className="effect-desc" title={desc}>
              {desc}
            </p>
          ) : null}
          {suggested ? <span className="effect-note">{suggestedTitle}</span> : null}
        </div>
      </div>

      <div className="effect-duration-row">
        <label className="effect-duration-label" htmlFor={`effect-duration-${nodeId}`}>
          {t("Duración", "Duration", "Duração", "Durée", "Dauer")}
        </label>
        <input
          id={`effect-duration-${nodeId}`}
          type="range"
          className="effect-duration-range"
          data-testid="effect-duration"
          min={0.5}
          max={4}
          step={0.1}
          value={seconds}
          aria-valuetext={`${seconds.toFixed(1)} s`}
          onChange={(e) => onDuration(e.target.value)}
        />
        <strong className="effect-duration-value" data-testid="effect-duration-value">
          {seconds.toFixed(1)} s
        </strong>
        {!isDefaultMs ? (
          <button
            type="button"
            className="effect-duration-reset"
            data-testid="effect-duration-reset"
            title={cxFmt(lang, "Restablecer duración ({v0})", "Reset duration ({v0})", { v0: defaultLabel }, "Redefinir duração ({v0})", "Réinitialiser la durée ({v0})", "Dauer zurücksetzen ({v0})")}
            onClick={() => setNodeEffectMs(nodeId, null)}
          >
            {defaultLabel}
          </button>
        ) : null}
      </div>

      <div className="effect-actions sa-head-actions">
        <button
          type="button"
          className="btn btn-sm sa-btn effect-btn effect-choose"
          data-testid="effect-choose"
          onClick={openGallery}
        >
          <Icon name="sparkles" size={13} />
          <span>{t("Cambiar efecto…", "Change effect…", "Alterar efeito…", "Changer d'effet…", "Effekt ändern…")}</span>
        </button>
        <button
          type="button"
          className="btn btn-sm sa-btn effect-btn effect-probe"
          data-testid="effect-probe"
          onClick={probeEffect}
        >
          <Icon name="present" size={12} />
          <span>{t("Probar", "Test", "Testar", "Tester", "Testen")}</span>
        </button>

        <button
          type="button"
          className="btn btn-sm sa-btn effect-btn effect-remove"
          data-testid="effect-remove"
          onClick={removeEffect}
        >
          <span>{t("Quitar", "Remove", "Remover", "Retirer", "Entfernen")}</span>
        </button>
      </div>

    </div>
  );
}
