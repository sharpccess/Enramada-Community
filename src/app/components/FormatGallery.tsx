import { useCallback, useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";import { createPortal } from "react-dom";import { ENRAMADA_BACKDROP_FAMILY_LABELS, ENRAMADA_BACKDROP_GROUPS, ENRAMADA_BACKDROP_LABELS, backdropFamilyOf, type EnramadaBackdrop, type EnramadaBackdropFamily } from "../../core/backdrops";
import type { Lang } from "../../strings";import { useApp, useStrings } from "../store";import { Icon } from "./Icon";import { FormatGlyph, type FormatKind } from "./FormatPreview";import { cxT } from "../../i18n/cx";import { cxFlat } from "../i18nText";

const PT_FAMILY_LABELS: Record<EnramadaBackdropFamily, string> = {
  sky: "Céu e espaço",
  water: "Água e ar",
  weather: "Clima",
  light: "Luz e partículas",
  tech: "Abstrato e tech",
  retro3d: "Perspectiva 3D",
  scenes: "Cenas",
};

const FR_FAMILY_LABELS: Record<EnramadaBackdropFamily, string> = {
  sky: "Ciel et espace",
  water: "Eau et air",
  weather: "Climat",
  light: "Lumière et particules",
  tech: "Abstrait et tech",
  retro3d: "Perspective 3D",
  scenes: "Scènes",
};

const DE_FAMILY_LABELS: Record<EnramadaBackdropFamily, string> = {
  sky: "Himmel & Weltraum",
  water: "Wasser & Luft",
  weather: "Wetter",
  light: "Licht & Partikel",
  tech: "Abstrakt & Tech",
  retro3d: "3D-Perspektive",
  scenes: "Szenen",
};

const BACKDROP_LABEL_FR: Record<EnramadaBackdrop, string> = {
  none: "Aucun",
  starfield: "Champ d'étoiles",
  aurora: "Aurore",
  nebula: "Nébuleuse",
  galaxy: "Galaxie",
  planets: "Planètes",
  bubbles: "Bulles",
  waves: "Vagues",
  ripples: "Reflets",
  petals: "Pétales",
  rain: "Pluie",
  snow: "Neige",
  storm: "Tempête",
  ash: "Cendres",
  bokeh: "Bokeh",
  golddust: "Poussière dorée",
  fireflies: "Lucioles",
  sparks: "Étincelles",
  grid: "Grille",
  plasma: "Plasma",
  tunnel: "Tunnel",
  hex: "Hexagones",
  forest: "Brume de forêt",
  ocean: "Fond marin",
  highway: "Autoroute",
  ridge: "Crête",
  corridor: "Couloir",
  dome: "Dôme",
  cubes: "Cubes",
  mesh: "Maillage",
  circuit: "Circuit",
  datanet: "Réseau de données",
};

const BACKDROP_LABEL_DE: Record<EnramadaBackdrop, string> = {
  none: "Keines",
  starfield: "Sternenfeld",
  aurora: "Polarlicht",
  nebula: "Nebel",
  galaxy: "Galaxie",
  planets: "Planeten",
  bubbles: "Blasen",
  waves: "Wellen",
  ripples: "Spiegelungen",
  petals: "Blütenblätter",
  rain: "Regen",
  snow: "Schnee",
  storm: "Sturm",
  ash: "Asche",
  bokeh: "Bokeh",
  golddust: "Goldstaub",
  fireflies: "Glühwürmchen",
  sparks: "Funken",
  grid: "Raster",
  plasma: "Plasma",
  tunnel: "Tunnel",
  hex: "Sechsecke",
  forest: "Waldnebel",
  ocean: "Tiefsee",
  highway: "Autobahn",
  ridge: "Bergkamm",
  corridor: "Korridor",
  dome: "Kuppel",
  cubes: "Würfel",
  mesh: "Netz",
  circuit: "Schaltung",
  datanet: "Datennetz",
};

/** Nombre localizado de una familia de fondos vivos (es/en/pt del núcleo + fr/de locales). */
export function backdropFamilyLabelOf(f: EnramadaBackdropFamily, lang: Lang): string {
  if (lang === "fr") return FR_FAMILY_LABELS[f];
  if (lang === "de") return DE_FAMILY_LABELS[f];
  if (lang === "pt") return PT_FAMILY_LABELS[f];
  const l = ENRAMADA_BACKDROP_FAMILY_LABELS[f];
  return cxT(lang, l.es, l.en, l.es, l.es, l.es);
}

/** Nombre localizado de un fondo vivo (es/en/pt del núcleo + fr/de locales). */
export function backdropLabelOf(bd: EnramadaBackdrop, lang: Lang): string {
  if (lang === "fr") return BACKDROP_LABEL_FR[bd];
  if (lang === "de") return BACKDROP_LABEL_DE[bd];
  const l = ENRAMADA_BACKDROP_LABELS[bd];
  return cxT(lang, l.es, l.en, l.pt, l.es, l.es);
}

export interface FormatOption {
  value: string;
  label: string;
  disabled?: boolean;
  /** data-testid propio de la opción (p. ej. `ribbon-style-pod`). */
  testId?: string;
}

export interface FormatPickerProps {
  kind: FormatKind;
  /** Valor actual: se dibuja su muestra en el botón. */
  value: string;
  options: FormatOption[];
  /** Título corto (cabecera de la galería, aria-label del botón). */
  title: string;
  /** Ayuda (title del botón y nota de la galería). */
  hint?: string;
  /** Tema del mapa con el que se pintan las muestras (nombre). */
  theme?: string | null;
  /** Nexo de referencia para la muestra de trazado «auto». */
  routeLink?: string | null;
  disabled?: boolean;
  /** Variante compacta de cinta: muestra arriba, valor + caret abajo. */
  compact?: boolean;
  /** testid del botón (por defecto `format-picker-<kind>`). */
  testId?: string;
  onPick: (value: string) => void;
  /** Hover/focus en una opción de la galería (o null al salir). */
  onHover?: (value: string | null) => void;
}

export function FormatPicker({
  kind,
  value,
  options,
  title,
  hint,
  theme,
  routeLink,
  disabled,
  compact,
  testId,
  onPick,
  onHover,
}: FormatPickerProps): JSX.Element {
  const [open, setOpen] = useState(false);
  const btnRef = useRef<HTMLButtonElement>(null);
  const hoverRef = useRef(onHover);
  hoverRef.current = onHover;
  const current = options.find((o) => o.value === value) ?? options[0];
  const pickerId = testId ?? `format-picker-${kind}`;

  const hover = useCallback((v: string | null): void => {
    const fn = hoverRef.current;
    if (fn) fn(v);
  }, []);

  const close = useCallback(
    (restoreFocus?: boolean): void => {
      setOpen(false);
      hover(null);
      if (restoreFocus) btnRef.current?.focus();
    },
    [hover],
  );

  /* Se deshabilita con la galería abierta: se cierra sin dejar preview colgado. */
  useEffect(() => {
    if (disabled && open) close(false);
  }, [disabled, open, close]);

  /* Al desmontar: suelta cualquier preview que hubiera dejado el hover. */
  useEffect(
    () => () => {
      const fn = hoverRef.current;
      if (fn) fn(null);
    },
    [],
  );

  return (
    <div className={`format-picker${compact ? " is-compact" : ""}`} data-kind={kind} data-open={open ? "true" : undefined}>
      <button
        ref={btnRef}
        type="button"
        className="format-picker-btn"
        data-testid={pickerId}
        disabled={disabled}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={`${title}: ${current?.label ?? value}`}
        title={hint ?? title}
        onClick={() => {
          if (open) close(false);
          else setOpen(true);
        }}
      >
        <FormatGlyph
          kind={kind}
          value={current?.value ?? value}
          theme={theme}
          routeLink={routeLink}
          width={compact ? 44 : 48}
          height={compact ? 26 : 28}
          className="format-picker-glyph"
        />
        <span className="format-picker-meta">
          <span className="format-picker-val">{current?.label ?? value}</span>
          <span className="format-picker-caret" aria-hidden="true">
            <Icon name="expand" size={11} />
          </span>
        </span>
      </button>
      {open ? (
        <FormatGallery
          kind={kind}
          value={value}
          options={options}
          title={title}
          hint={hint}
          theme={theme}
          routeLink={routeLink}
          anchor={btnRef}
          onHover={hover}
          onClose={close}
          onPick={(v) => {
            close(true);
            onPick(v);
          }}
        />
      ) : null}
    </div>
  );
}

interface FormatGalleryProps {
  kind: FormatKind;
  value: string;
  options: FormatOption[];
  title: string;
  hint?: string;
  theme?: string | null;
  routeLink?: string | null;
  anchor: RefObject<HTMLButtonElement>;
  onHover: (value: string | null) => void;
  onClose: (restoreFocus?: boolean) => void;
  onPick: (value: string) => void;
}

/** Galería emergente (popover en portal, role=dialog) con las opciones dibujadas. */
export function FormatGallery({
  kind,
  value,
  options,
  title,
  hint,
  theme,
  routeLink,
  anchor,
  onHover,
  onClose,
  onPick,
}: FormatGalleryProps): JSX.Element | null {
  const S = useStrings();
  const lang = useApp((s) => s.lang);
  const popRef = useRef<HTMLDivElement>(null);
  const navRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  const hoverRef = useRef(onHover);
  hoverRef.current = onHover;

  /* Fondo vivo: submenú por familias. Si el valor actual pertenece a una
   * familia se abre directamente en ella (con «Volver» a la raíz); «none» y
   * cualquier otro formato abren la vista raíz / rejilla plana. */
  const isBackdrop = kind === "backdrop";
  const initialFamily = (): EnramadaBackdropFamily | "root" => (isBackdrop ? backdropFamilyOf(value) ?? "root" : "root");
  const [view, setView] = useState<EnramadaBackdropFamily | "root">(initialFamily);
  const pendingFocusRef = useRef<string | null>(null);

  const groups = ENRAMADA_BACKDROP_GROUPS.map((g) => ({
    family: g.family,
    label: { es: g.label.es, en: g.label.en, pt: PT_FAMILY_LABELS[g.family], fr: FR_FAMILY_LABELS[g.family], de: DE_FAMILY_LABELS[g.family] },
    items: g.items.map((id) => options.find((o) => o.value === id)).filter((o): o is FormatOption => !!o),
  })).filter((g) => g.items.length > 0);
  const noneOpt = options.find((o) => o.value === "none") ?? null;
  const viewGroup = isBackdrop && view !== "root" ? groups.find((g) => g.family === view) ?? null : null;
  const subOptions = isBackdrop ? (viewGroup ? viewGroup.items : []) : options;

  const place = useCallback((): void => {
    const a = anchor.current;
    const pop = popRef.current;
    if (!a || !pop) return;
    const r = a.getBoundingClientRect();
    const vw = window.innerWidth || 1280;
    const vh = window.innerHeight || 800;
    const pr = pop.getBoundingClientRect();
    const gap = 6;
    const margin = 8;
    let top = r.bottom + gap;
    if (top + pr.height > vh - margin) {
      const above = r.top - gap - pr.height;
      top = above >= margin ? above : Math.max(margin, vh - margin - pr.height);
    }
    const left = Math.min(Math.max(margin, r.left), Math.max(margin, vw - margin - pr.width));
    setPos((prev) => (prev && Math.abs(prev.left - left) < 0.5 && Math.abs(prev.top - top) < 0.5 ? prev : { left, top }));
  }, [anchor]);

  useLayoutEffect(() => {
    place();
  }, [place, view]);

  useEffect(() => {
    const onDown = (e: PointerEvent): void => {
      const t = e.target as Node | null;
      if (!t) return;
      if (popRef.current?.contains(t)) return;
      if (anchor.current?.contains(t)) return;
      closeRef.current(false);
    };
    const onResize = (): void => place();
    window.addEventListener("pointerdown", onDown, true);
    window.addEventListener("resize", onResize);
    window.addEventListener("scroll", onResize, true);
    return () => {
      window.removeEventListener("pointerdown", onDown, true);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("scroll", onResize, true);
    };
  }, [anchor, place]);

  const goRoot = useCallback((focusFamily?: EnramadaBackdropFamily): void => {
    hoverRef.current(null);
    pendingFocusRef.current = focusFamily ? `family:${focusFamily}` : null;
    setView("root");
  }, []);

  const openFamily = useCallback((family: EnramadaBackdropFamily): void => {
    hoverRef.current(null);
    pendingFocusRef.current = null;
    setView(family);
  }, []);

  /* Teclado dentro de la galería: se escucha en el propio popover (burbuja),
   * DESPUÉS del botón enfocado y ANTES de los atajos globales de la app, para
   * que Enter/Espacio activen la opción sin que la app añada nodos ni mueva la
   * selección. Esc vuelve a las familias (si estamos en un submenú) o cierra;
   * flechas/Inicio/Fin mueven el foco; Tab cierra. */
  useEffect(() => {
    const pop = popRef.current;
    if (!pop) return;
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        if (isBackdrop && view !== "root") {
          goRoot(view);
          return;
        }
        closeRef.current(true);
        return;
      }
      if (e.key === "Tab") {
        e.preventDefault();
        e.stopPropagation();
        closeRef.current(true);
        return;
      }
      if (e.key === "ArrowDown" || e.key === "ArrowRight" || e.key === "ArrowUp" || e.key === "ArrowLeft" || e.key === "Home" || e.key === "End") {
        e.preventDefault();
        e.stopPropagation();
        const list = navRefs.current;
        const active = document.activeElement as HTMLElement | null;
        const curIdx = list.findIndex((b) => b === active);
        const enabled: number[] = [];
        list.forEach((b, i) => {
          if (b && !b.disabled) enabled.push(i);
        });
        if (!enabled.length) return;
        let nextIdx: number;
        if (e.key === "Home") nextIdx = enabled[0];
        else if (e.key === "End") nextIdx = enabled[enabled.length - 1];
        else {
          const dir = e.key === "ArrowDown" || e.key === "ArrowRight" ? 1 : -1;
          const at = enabled.indexOf(curIdx);
          nextIdx = at < 0 ? (dir > 0 ? enabled[0] : enabled[enabled.length - 1]) : enabled[(at + dir + enabled.length) % enabled.length];
        }
        const next = list[nextIdx];
        if (next) next.focus({ preventScroll: true });
        return;
      }
      /* Enter/Espacio y cualquier otra tecla: que llegue al botón (clic nativo)
       * pero NO a los atajos globales de la app (añadir hermano, borrar, etc.). */
      e.stopPropagation();
    };
    pop.addEventListener("keydown", onKey);
    return () => pop.removeEventListener("keydown", onKey);
  }, [isBackdrop, view, goRoot]);

  /* Al abrir o cambiar de vista (raíz ↔ familia): enfoca el botón pendiente
   * (la familia de la que volvemos), la opción actual o la primera habilitada. */
  useEffect(() => {
    const list = navRefs.current;
    const want = pendingFocusRef.current;
    pendingFocusRef.current = null;
    let cur: HTMLButtonElement | null = null;
    if (want) cur = list.find((b) => b && b.dataset.value === want) ?? null;
    if (!cur) cur = list.find((b) => b && !b.disabled && b.dataset.value === value) ?? null;
    if (!cur) cur = list.find((b) => b && !b.disabled) ?? null;
    cur?.focus({ preventScroll: true });
    // Sólo al montar o al cambiar de vista.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view]);

  /* Al desmontar: suelta el preview por si quedó alguno activo. */
  useEffect(
    () => () => {
      hoverRef.current(null);
    },
    [],
  );

  if (typeof document === "undefined") return null;

  const optionButton = (opt: FormatOption, i: number): JSX.Element => {
    const on = opt.value === value;
    const pick = (): void => {
      if (opt.disabled) return;
      hoverRef.current(null);
      onPick(opt.value);
    };
    return (
      <button
        key={opt.value}
        ref={(el) => {
          navRefs.current[i] = el;
        }}
        type="button"
        className={`format-opt${on ? " is-on" : ""}`}
        data-value={opt.value}
        data-testid={opt.testId ?? `format-opt-${kind}-${opt.value}`}
        aria-pressed={on}
        disabled={opt.disabled}
        title={opt.label}
        onPointerEnter={() => {
          if (!opt.disabled) hoverRef.current(opt.value);
        }}
        onPointerLeave={(e) => {
          /* Al pasar de una opción a otra (o a una deshabilitada) no se
           * limpia a mitad de camino: la siguiente enter fija el preview.
           * Sólo al salir de la rejilla (o al hueco entre opciones) vuelve. */
          const next = e.relatedTarget as Element | null;
          if (next && popRef.current?.contains(next) && typeof next.closest === "function" && next.closest(".format-opt:not(:disabled)")) return;
          hoverRef.current(null);
        }}
        onFocus={() => {
          if (!opt.disabled) hoverRef.current(opt.value);
        }}
        onBlur={(e) => {
          const next = e.relatedTarget as Node | null;
          if (!popRef.current?.contains(next)) hoverRef.current(null);
        }}
        onClick={pick}
      >
        <span className="format-opt-glyph">
          <FormatGlyph kind={kind} value={opt.value} theme={theme} routeLink={routeLink} width={68} height={40} />
        </span>
        <span className="format-opt-lbl">{opt.label}</span>
      </button>
    );
  };

  const rootBackdrop = isBackdrop && view === "root";

  const node = (
    <div
      ref={popRef}
      className={`format-gallery${rootBackdrop ? " is-families" : ""}`}
      role="dialog"
      aria-label={viewGroup ? `${title} · ${cxFlat(viewGroup.label, lang)}` : title}
      data-testid="format-gallery"
      data-kind={kind}
      data-view={isBackdrop ? view : undefined}
      style={pos ? { left: `${pos.left}px`, top: `${pos.top}px` } : { left: "-9999px", top: "-9999px" }}
    >
      <div className="format-gallery-head">
        {viewGroup ? (
          <button
            type="button"
            className="format-gallery-back"
            data-testid="format-gallery-back"
            aria-label={
              cxT(lang, "Volver a familias", "Back to families", "Voltar às famílias", "Retour aux familles", "Zurück zu den Familien")
            }
            title={
              cxT(lang, "Volver a familias", "Back to families", "Voltar às famílias", "Retour aux familles", "Zurück zu den Familien")
            }
            onClick={() => goRoot(viewGroup.family)}
          >
            <Icon name="chevronLeft" size={14} />
            <span>{cxT(lang, "Familias", "Families", "Famílias", "Familles", "Familien")}</span>
          </button>
        ) : null}
        <span className="format-gallery-title">
          {title}
          {viewGroup ? ` · ${cxFlat(viewGroup.label, lang)}` : ""}
        </span>
        <button
          type="button"
          className="format-gallery-close"
          data-testid="format-gallery-close"
          aria-label={S.actions.close}
          title={S.actions.close}
          onClick={() => closeRef.current(true)}
        >
          <Icon name="close" size={14} />
        </button>
      </div>
      {hint ? <p className="format-gallery-hint">{hint}</p> : null}
      {rootBackdrop ? (
        <div className="format-gallery-grid format-family-grid" role="group" aria-label={title}>
          {noneOpt ? (
            <button
              key="none"
              ref={(el) => {
                navRefs.current[0] = el;
              }}
              type="button"
              className={`format-opt format-family-none${noneOpt.value === value ? " is-on" : ""}`}
              data-value="none"
              data-testid={noneOpt.testId ?? "format-opt-backdrop-none"}
              aria-pressed={noneOpt.value === value}
              disabled={noneOpt.disabled}
              title={noneOpt.label}
              onPointerEnter={() => {
                if (!noneOpt.disabled) hoverRef.current("none");
              }}
              onPointerLeave={() => hoverRef.current(null)}
              onFocus={() => {
                if (!noneOpt.disabled) hoverRef.current("none");
              }}
              onBlur={(e) => {
                const next = e.relatedTarget as Node | null;
                if (!popRef.current?.contains(next)) hoverRef.current(null);
              }}
              onClick={() => {
                if (noneOpt.disabled) return;
                hoverRef.current(null);
                onPick("none");
              }}
            >
              <span className="format-opt-glyph">
                <FormatGlyph kind={kind} value="none" theme={theme} width={68} height={40} />
              </span>
              <span className="format-opt-lbl">{noneOpt.label}</span>
            </button>
          ) : null}
          {groups.map((g, gi) => (
            <button
              key={g.family}
              ref={(el) => {
                navRefs.current[(noneOpt ? 1 : 0) + gi] = el;
              }}
              type="button"
              className="format-family-opt"
              data-value={`family:${g.family}`}
              data-testid={`format-family-${g.family}`}
              aria-haspopup="menu"
              title={`${cxFlat(g.label, lang)} · ${g.items.length}`}
              onPointerEnter={() => hoverRef.current(null)}
              onClick={() => openFamily(g.family)}
            >
              <span className="format-family-thumbs" aria-hidden="true">
                {g.items.slice(0, 3).map((it) => (
                  <FormatGlyph key={it.value} kind="backdrop" value={it.value} theme={theme} width={34} height={20} />
                ))}
              </span>
              <span className="format-family-meta">
                <span className="format-family-lbl">{cxFlat(g.label, lang)}</span>
                <span className="format-family-count">
                  {g.items.length}
                  <Icon name="chevronRight" size={12} />
                </span>
              </span>
            </button>
          ))}
        </div>
      ) : (
        <div className="format-gallery-grid" role="group" aria-label={viewGroup ? `${title} · ${cxFlat(viewGroup.label, lang)}` : title}>
          {subOptions.map((opt, i) => optionButton(opt, i))}
        </div>
      )}
    </div>
  );

  return createPortal(node, document.body);
}
