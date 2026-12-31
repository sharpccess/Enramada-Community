/**
 * Galería de recetas de Tablero analítico (diálogo modal).
 *
 * Seis tarjetas grandes (pros y contras, FODA, comparador, decisión ponderada,
 * tabla de características y checklist), cada una con una miniatura HTML real
 * de la receta usando el ejemplo curado de `TABLERO_EJEMPLOS`, nombre,
 * familia y una línea de qué resuelve. Se abre desde la Ficha o la barra
 * (evento `enr-tablero-gallery`); al pulsar una tarjeta llama `onPick(tipo)`
 * y `onClose()`. Cierra con Esc, con el botón × o con clic en el fondo.
 */
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { CSSProperties } from "react";import { createPortal } from "react-dom";import { TABLERO_DESCS, TABLERO_EJEMPLOS, TABLERO_ESTADO_COLOR, TABLERO_ESTADO_SIMBOLO, TABLERO_FODA_COLOR, TABLERO_FODA_GRUPOS, TABLERO_FODA_LABELS, TABLERO_LABELS, TABLERO_LADO_LABELS, TABLERO_MARCA_COLOR, TABLERO_MARCA_SIMBOLO, TABLERO_TIPOS, TABLERO_UI_LABELS, tableroColumnaTotales, tableroDecisionScores, tableroLabel, tableroResumen, type Tablero, type TableroTipo, type TableroLabels5 } from "../../core/tablero";import { localizarTableroEjemplo } from "../../core/tableroEjemplosI18n";import { Icon, type IconName } from "./Icon";
import type { Lang } from "../../strings";
import "../tablero.css";import { cxT } from "../../i18n/cx";

export interface TableroGalleryDialogProps {
  open: boolean;
  lang: Lang;
  themeName: string;
  /** Pista de qué hará la receta elegida (según la selección actual). */
  hint?: string;
  onPick: (tipo: TableroTipo) => void;
  onClose: () => void;
  /** Modo en vivo: no modal, anclado a un lado del escenario, NO cierra al elegir (cierra con ×, Esc o clic fuera). */
  stayOpenOnPick?: boolean;
  /** Receta actualmente aplicada en el ítem destino (resalta su tarjeta). */
  currentKey?: string | null;
}

const FAMILY: Record<TableroTipo, TableroLabels5> = {
  pros: { es: "Lista", en: "List", pt: "Lista", fr: "Liste", de: "Liste" },
  foda: { es: "Matriz 2×2", en: "2×2 matrix", pt: "Matriz 2×2", fr: "Matrice 2×2", de: "2×2-Matrix" },
  comparador: { es: "Rejilla", en: "Grid", pt: "Grade", fr: "Grille", de: "Raster" },
  decision: { es: "Puntuación", en: "Scoring", pt: "Pontuação", fr: "Score", de: "Bewertung" },
  tabla: { es: "Tabla", en: "Table", pt: "Tabela", fr: "Tableau", de: "Tabelle" },
  checklist: { es: "Tareas", en: "Tasks", pt: "Tarefas", fr: "Tâches", de: "Aufgaben" },
};

const CARD_ICON: Record<TableroTipo, IconName> = {
  pros: "scale",
  foda: "layout",
  comparador: "table",
  decision: "chart",
  tabla: "table",
  checklist: "checklist",
};

export function TableroGalleryDialog(props: TableroGalleryDialogProps): JSX.Element | null {
  if (!props.open) return null;
  if (typeof document === "undefined") return null;
  return createPortal(<GalleryPanel {...props} />, document.body);
}

/* ------------------------------------------------------------------ */
/* Miniaturas HTML reales de cada receta                               */
/* ------------------------------------------------------------------ */

function PreviewMark({ marca }: { marca: keyof typeof TABLERO_MARCA_SIMBOLO | undefined }): JSX.Element | null {
  if (!marca) return null;
  return (
    <span className="tboard-gp-mark" style={{ color: TABLERO_MARCA_COLOR[marca] }}>
      {TABLERO_MARCA_SIMBOLO[marca]}
    </span>
  );
}

function PreviewPros({ tab, lang }: { tab: Tablero; lang: Lang }): JSX.Element {
  return (
    <span className="tboard-gp tboard-gp-pros">
      {(["pro", "contra"] as const).map((lado) => (
        <span key={lado} className={`tboard-gp-col tboard-gp-${lado}`}>
          <span className="tboard-gp-colhead">{tableroLabel(TABLERO_LADO_LABELS[lado], lang)}</span>
          {tab.filas
            .filter((f) => (f.lado ?? "pro") === lado)
            .slice(0, 2)
            .map((f) => (
              <span key={f.id} className="tboard-gp-line">
                {f.texto}
              </span>
            ))}
        </span>
      ))}
    </span>
  );
}

function PreviewFoda({ tab, lang }: { tab: Tablero; lang: Lang }): JSX.Element {
  const shortLabel = (g: (typeof TABLERO_FODA_GRUPOS)[number]): string => {
    const full = tableroLabel(TABLERO_FODA_LABELS[g], lang);
    return full.length > 13 ? `${full.slice(0, 12)}…` : full;
  };
  return (
    <span className="tboard-gp tboard-gp-foda">
      {TABLERO_FODA_GRUPOS.map((g) => (
        <span
          key={g}
          className="tboard-gp-quad"
          style={{ "--tboard-group-color": TABLERO_FODA_COLOR[g] } as CSSProperties}
        >
          <span className="tboard-gp-quadhead">{shortLabel(g)}</span>
          <span className="tboard-gp-line">{tab.filas.find((f) => (f.grupo ?? "f") === g)?.texto ?? "—"}</span>
        </span>
      ))}
    </span>
  );
}

function PreviewComparador({ tab, lang }: { tab: Tablero; lang: Lang }): JSX.Element {
  const rows = tab.filas.filter((f) => f.celdas && Object.keys(f.celdas).length > 0).slice(0, 3);
  return (
    <span className="tboard-gp tboard-gp-table">
      <span className="tboard-gp-row tboard-gp-headrow">
        <span className="tboard-gp-rh tboard-gp-corner">{tableroLabel(TABLERO_UI_LABELS.corner, lang)}</span>
        {tab.columnas.map((c) => (
          <span key={c.id} className="tboard-gp-cell tboard-gp-th">
            {c.texto}
          </span>
        ))}
      </span>
      {rows.map((f) => (
        <span key={f.id} className="tboard-gp-row">
          <span className="tboard-gp-rh">{f.texto}</span>
          {tab.columnas.map((c) => {
            const cell = f.celdas?.[c.id];
            return (
              <span key={c.id} className="tboard-gp-cell">
                <PreviewMark marca={cell?.marca} />
                {cell?.texto ? <span className="tboard-gp-txt">{cell.texto}</span> : null}
              </span>
            );
          })}
        </span>
      ))}
    </span>
  );
}

function PreviewDecision({ tab, lang }: { tab: Tablero; lang: Lang }): JSX.Element {
  const scores = tableroDecisionScores(tab);
  const rows = tab.filas.slice(0, 3);
  return (
    <span className="tboard-gp tboard-gp-table tboard-gp-decision">
      <span className="tboard-gp-row tboard-gp-headrow">
        <span className="tboard-gp-rh tboard-gp-corner">{tableroLabel(TABLERO_UI_LABELS.weight, lang)}</span>
        {tab.columnas.map((c) => (
          <span
            key={c.id}
            className={`tboard-gp-cell tboard-gp-th${scores.ganadorId === c.id ? " is-win" : ""}`}
          >
            {c.texto}
          </span>
        ))}
      </span>
      {rows.map((f) => (
        <span key={f.id} className="tboard-gp-row">
          <span className="tboard-gp-rh">
            {f.texto} <span className="tboard-gp-peso">({f.peso ?? 10})</span>
          </span>
          {tab.columnas.map((c) => (
            <span key={c.id} className="tboard-gp-cell tboard-gp-num">
              {f.celdas?.[c.id]?.valor ?? "—"}
            </span>
          ))}
        </span>
      ))}
      <span className="tboard-gp-row tboard-gp-totalrow">
        <span className="tboard-gp-rh tboard-gp-corner tboard-gp-total">★</span>
        {tab.columnas.map((c) => {
          const s = scores.columnas.find((x) => x.id === c.id);
          return (
            <span key={c.id} className={`tboard-gp-cell tboard-gp-num${scores.ganadorId === c.id ? " is-win" : ""}`}>
              {s ? `${s.porcentaje}%` : "—"}
            </span>
          );
        })}
      </span>
    </span>
  );
}

function PreviewTabla({ tab, lang }: { tab: Tablero; lang: Lang }): JSX.Element {
  const rows = tab.filas.slice(0, 3);
  const totals = tableroColumnaTotales(tab);
  return (
    <span className="tboard-gp tboard-gp-table tboard-gp-tabla">
      <span className="tboard-gp-row tboard-gp-headrow">
        <span className="tboard-gp-rh tboard-gp-corner">{tableroLabel(TABLERO_UI_LABELS.corner, lang)}</span>
        {tab.columnas.map((c) => (
          <span key={c.id} className="tboard-gp-cell tboard-gp-th">
            {c.texto}
          </span>
        ))}
      </span>
      {rows.map((f) => (
        <span key={f.id} className="tboard-gp-row">
          <span className="tboard-gp-rh">{f.texto}</span>
          {tab.columnas.map((c) => {
            const cell = f.celdas?.[c.id];
            return (
              <span key={c.id} className="tboard-gp-cell">
                <PreviewMark marca={cell?.marca} />
                {cell?.texto ? <span className="tboard-gp-txt">{cell.texto}</span> : null}
                {cell?.valor !== undefined ? <span className="tboard-gp-num">{cell.valor}</span> : null}
              </span>
            );
          })}
        </span>
      ))}
      <span className="tboard-gp-row tboard-gp-totalrow">
        <span className="tboard-gp-rh tboard-gp-total">{tableroLabel(TABLERO_UI_LABELS.total, lang)}</span>
        {totals.map((c) => (
          <span key={c.id} className="tboard-gp-cell tboard-gp-num">
            {c.numeros > 0 ? c.suma : ""}
          </span>
        ))}
      </span>
    </span>
  );
}

function PreviewChecklist({ tab }: { tab: Tablero }): JSX.Element {
  const sum = tableroResumen(tab);
  const rows = tab.filas.slice(0, 4);
  return (
    <span className="tboard-gp tboard-gp-check">
      <span className="tboard-gp-progress">
        <span className="tboard-gp-progress-fill" style={{ width: `${sum.progreso}%` }} />
      </span>
      {rows.map((f) => {
        const estado = f.estado ?? "pendiente";
        return (
          <span key={f.id} className="tboard-gp-checkrow">
            <span className="tboard-gp-state" style={{ color: TABLERO_ESTADO_COLOR[estado], borderColor: TABLERO_ESTADO_COLOR[estado] }}>
              {TABLERO_ESTADO_SIMBOLO[estado]}
            </span>
            <span className="tboard-gp-line">{f.texto}</span>
          </span>
        );
      })}
    </span>
  );
}

function RecipePreview({ tipo, lang }: { tipo: TableroTipo; lang: Lang }): JSX.Element {
  const tab = localizarTableroEjemplo(TABLERO_EJEMPLOS[tipo], lang);
  if (tipo === "pros") return <PreviewPros tab={tab} lang={lang} />;
  if (tipo === "foda") return <PreviewFoda tab={tab} lang={lang} />;
  if (tipo === "comparador") return <PreviewComparador tab={tab} lang={lang} />;
  if (tipo === "decision") return <PreviewDecision tab={tab} lang={lang} />;
  if (tipo === "tabla") return <PreviewTabla tab={tab} lang={lang} />;
  return <PreviewChecklist tab={tab} />;
}

/* ------------------------------------------------------------------ */
/* Panel                                                               */
/* ------------------------------------------------------------------ */

function GalleryPanel({ lang, themeName, hint, onPick, onClose, stayOpenOnPick = false, currentKey }: TableroGalleryDialogProps): JSX.Element {
  const t = (es: string, en: string, pt: string, fr: string, de: string): string =>
    cxT(lang, es, en, pt, fr, de);
  const panelRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  /* Distingue el cierre por puntero en el fondo del clic sintético posterior. */
  const overlayDown = useRef(false);
  const [dock, setDock] = useState<{ top: number; right: number; bottom: number } | null>(null);

  useEffect(() => {
    if (!stayOpenOnPick) return undefined;
    const onDown = (e: PointerEvent): void => {
      const target = e.target instanceof Element ? e.target : null;
      if (!target) return;
      if (panelRef.current?.contains(target)) return;
      if (target.closest('[data-testid="node-quick-tablero"], [data-testid="ribbon-tablero"]')) return;
      closeRef.current();
    };
    window.addEventListener("pointerdown", onDown, true);
    return () => window.removeEventListener("pointerdown", onDown, true);
  }, [stayOpenOnPick]);

  useLayoutEffect(() => {
    if (!stayOpenOnPick) return undefined;
    const place = (): void => {
      const stage = document.querySelector<HTMLElement>('[data-testid="stage"]');
      if (!stage) {
        setDock(null);
        return;
      }
      const r = stage.getBoundingClientRect();
      setDock({
        top: Math.max(8, Math.round(r.top) + 10),
        right: Math.max(8, Math.round(window.innerWidth - r.right) + 10),
        bottom: Math.max(8, Math.round(window.innerHeight - r.bottom) + 10),
      });
    };
    place();
    window.addEventListener("resize", place);
    return () => window.removeEventListener("resize", place);
  }, [stayOpenOnPick]);

  /* Esc cierra aunque el foco esté en cualquier tarjeta; corta la propagación
   * para que los atajos globales de la app no se enteren. */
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

  const galleryTitle = t("Elegir tablero", "Choose board", "Escolher painel", "Choisir un tableau", "Tafel wählen");
  const gallerySubtitle = t("Tablero analítico", "Analytical board", "Painel analítico", "Tableau analytique", "Analytisches Board");
  const hintText =
    hint ??
    t(
      "Elige una receta para el nodo seleccionado; después podrás cambiar receta, tamaño y textos en la Ficha.",
      "Pick a recipe for the selected node; you can change recipe, size and texts in the Inspector afterwards.",
      "Escolha uma receita para o nó selecionado; depois poderá alterar receita, tamanho e textos no Inspetor.",
      "Choisissez une recette pour le nœud sélectionné ; vous pourrez ensuite changer de recette, de taille et de textes dans l'Inspecteur.",
      "Wähle ein Rezept für den ausgewählten Knoten; danach kannst du Rezept, Größe und Texte im Inspektor ändern.",
    );
  const closeLabel = t("Cerrar", "Close", "Fechar", "Fermer", "Schließen");

  return (
    <div
      className={`modal-overlay tboard-gallery-overlay${stayOpenOnPick ? " is-live" : ""}`}
      data-testid="tablero-gallery-dialog"
      role="dialog"
      aria-modal={stayOpenOnPick ? "false" : "true"}
      data-live={stayOpenOnPick ? "1" : undefined}
      aria-label={`${galleryTitle} / ${gallerySubtitle}`}
      onPointerDown={(e) => {
        if (stayOpenOnPick) return;
        overlayDown.current = e.target === e.currentTarget;
        if (overlayDown.current) closeRef.current();
      }}
      onClick={(e) => {
        if (stayOpenOnPick) return;
        if (e.target === e.currentTarget && !overlayDown.current) closeRef.current();
        overlayDown.current = false;
      }}
    >
      <div
        className={`tboard-gallery-panel${stayOpenOnPick ? " is-live" : ""}`}
        data-testid="tablero-gallery"
        data-theme={themeName}
        ref={panelRef}
        tabIndex={-1}
        style={stayOpenOnPick && dock ? dock : undefined}
      >
        <header className="tboard-gallery-head">
          <div className="tboard-gallery-heading">
            <span className="tboard-gallery-kicker">
              <Icon name="table" size={14} />
              <span>{TABLERO_UI_LABELS.badge}</span>
              <span className="tboard-gallery-count" aria-hidden="true">
                {TABLERO_TIPOS.length}
              </span>
            </span>
            <h2 className="tboard-gallery-title">
              <span className="tboard-gallery-title-main">{galleryTitle}</span>
              <span className="tboard-gallery-title-sep" aria-hidden="true">
                /
              </span>
              <span className="tboard-gallery-title-alt">{gallerySubtitle}</span>
            </h2>
            <p className="tboard-gallery-hint">{hintText}</p>
          </div>
          <button
            type="button"
            className="icon-btn tboard-gallery-close"
            data-testid="tablero-gallery-close"
            aria-label={closeLabel}
            title={closeLabel}
            onClick={() => closeRef.current()}
          >
            <Icon name="close" size={16} />
          </button>
        </header>

        <div className="tboard-gallery-body">
          <div className="tboard-gallery-grid" role="group" aria-label={galleryTitle}>
            {TABLERO_TIPOS.map((tipo) => {
              const name = tableroLabel(TABLERO_LABELS[tipo], lang);
              const desc = tableroLabel(TABLERO_DESCS[tipo], lang);
              const family = tableroLabel(FAMILY[tipo], lang);
              const isCurrent = currentKey === tipo;
              return (
                <button
                  key={tipo}
                  type="button"
                  className={`tboard-gcard${isCurrent ? " is-current" : ""}`}
                  data-testid={`tablero-gallery-${tipo}`}
                  data-tipo={tipo}
                  data-family={family}
                  title={desc}
                  aria-label={`${name}. ${desc}`}
                  aria-pressed={stayOpenOnPick ? isCurrent : undefined}
                  onClick={() => {
                    onPick(tipo);
                    if (!stayOpenOnPick) closeRef.current();
                  }}
                >
                  <span className="tboard-gcard-preview" aria-hidden="true">
                    <RecipePreview tipo={tipo} lang={lang} />
                  </span>
                  <span className="tboard-gcard-meta">
                    <span className="tboard-gcard-top">
                      <span className="tboard-gcard-name">
                        <Icon name={CARD_ICON[tipo]} size={13} />
                        <span>{name}</span>
                      </span>
                      <span className="tboard-gcard-family">{family}</span>
                    </span>
                    <span className="tboard-gcard-desc">{desc}</span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
