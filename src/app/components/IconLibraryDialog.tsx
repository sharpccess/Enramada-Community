import { useCallback, useEffect, useMemo, useRef, useState } from "react";import { createPortal } from "react-dom";import { filterIconCatalog, iconArtCollectionOf, loadIconCatalog, type IconArtCollection, type IconCatalog } from "../../core/iconLibrary";import { useApp, useStrings } from "../store";
import type { Lang } from "../../strings";import { Icon } from "./Icon";import { IconArtGlyph } from "./IconArtGlyph";import { type Lang5, cxPick } from "../../i18n/cx";

type CatalogLabeled = { es: string; en: string; pt?: string; fr?: string; de?: string };

/** Etiqueta del catálogo en el idioma activo (fr/de/pt si existen; si no, en → es). */
function iconLabelOf(entry: CatalogLabeled, lang: Lang): string {
  const byLang: Record<Lang5, string | undefined> = {
    es: entry.es,
    en: entry.en,
    pt: entry.pt,
    fr: entry.fr,
    de: entry.de,
  };
  return cxPick<string | undefined>(byLang, lang) || entry.en || entry.es;
}

export interface IconLibraryDialogProps {
  nodeId: string;
  current: string | null;
  onClose: () => void;
}

type LoadStatus = "loading" | "error" | "ready";
type StyleFilter = "" | IconArtCollection;

interface StyleChipDef {
  value: StyleFilter;
  testId: string;
}

const STYLE_CHIPS: readonly StyleChipDef[] = [
  { value: "", testId: "icon-lib-style-all" },
  { value: "fluent3d", testId: "icon-lib-style-fluent3d" },
  { value: "iso", testId: "icon-lib-style-iso" },
];

/** Tope de resultados al buscar en todos los grupos. */
const SEARCH_LIMIT = 240;
/** Grupo que se abre por defecto si el catálogo lo trae. */
const PREFERRED_GROUP = "objetos";

function initialGroupOf(catalog: IconCatalog): string {
  if (catalog.grupos.some((g) => g.id === PREFERRED_GROUP)) return PREFERRED_GROUP;
  return catalog.grupos[0]?.id ?? "";
}

export function IconLibraryDialog({ nodeId, current, onClose }: IconLibraryDialogProps): JSX.Element {
  const S = useStrings();
  const lang = useApp((s) => s.lang);
  const setNodeIconArt = useApp((s) => s.setNodeIconArt);

  const [status, setStatus] = useState<LoadStatus>("loading");
  const [catalog, setCatalog] = useState<IconCatalog | null>(null);
  const [q, setQ] = useState("");
  const [style, setStyle] = useState<StyleFilter>("");
  const [group, setGroup] = useState("");

  const reqRef = useRef(0);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  const downTargetRef = useRef<EventTarget | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  const loadCatalog = useCallback((force: boolean): void => {
    const req = ++reqRef.current;
    setStatus("loading");
    loadIconCatalog(force ? { force: true } : undefined)
      .then((cat) => {
        if (reqRef.current !== req) return;
        setCatalog(cat);
        setGroup(initialGroupOf(cat));
        setStatus("ready");
      })
      .catch(() => {
        if (reqRef.current !== req) return;
        setCatalog(null);
        setStatus("error");
      });
  }, []);

  useEffect(() => {
    loadCatalog(false);
    return () => {
      reqRef.current += 1;
    };
  }, [loadCatalog]);

  /* Esc cierra aunque el foco esté en el buscador; corta la propagación para
   * que los atajos globales de la app no se enteren. */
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

  const searching = q.trim().length > 0;
  const result = useMemo(() => {
    if (!catalog) return null;
    if (searching) return filterIconCatalog(catalog, { q, collection: style, limit: SEARCH_LIMIT });
    return filterIconCatalog(catalog, { group, collection: style });
  }, [catalog, searching, q, style, group]);

  /* Al cambiar búsqueda o filtros, la lista vuelve arriba. */
  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = 0;
  }, [searching, q, style, group]);

  const styleLabel = (value: StyleFilter): string => {
    if (value === "fluent3d") return S.iconLib.styleFluent3d;
    if (value === "iso") return S.iconLib.styleIso;
    return S.iconLib.allStyles;
  };

  return createPortal(
    <div
      className="icon-lib-overlay"
      data-testid="icon-lib-overlay"
      onPointerDown={(e) => {
        downTargetRef.current = e.target;
      }}
      onClick={(e) => {
        const start = downTargetRef.current;
        downTargetRef.current = null;
        if (e.target === e.currentTarget && (start === null || start === e.currentTarget)) {
          closeRef.current();
        }
      }}
    >
      <div
        className="icon-lib-panel"
        role="dialog"
        aria-modal="true"
        aria-label={S.iconLib.dialogTitle}
        data-testid="icon-lib-dialog"
        onClick={(e) => {
          e.stopPropagation();
          downTargetRef.current = null;
        }}
      >
        <header className="icon-lib-head">
          <div className="icon-lib-head-text">
            <h2 className="icon-lib-title">{S.iconLib.dialogTitle}</h2>
            <p className="icon-lib-subtitle">{S.iconLib.dialogSubtitle}</p>
          </div>
          <button
            type="button"
            className="icon-lib-close"
            data-testid="icon-lib-close"
            aria-label={S.iconLib.close}
            title={S.iconLib.close}
            onClick={onClose}
          >
            <Icon name="close" size={16} />
          </button>
        </header>

        {status === "loading" ? (
          <div className="icon-lib-state icon-lib-state-loading" data-testid="icon-lib-loading" role="status">
            {S.iconLib.loading}
          </div>
        ) : status === "error" || !catalog || !result ? (
          <div className="icon-lib-state icon-lib-state-error" data-testid="icon-lib-error" role="alert">
            <p className="icon-lib-state-msg">{S.iconLib.loadError}</p>
            <button
              type="button"
              className="icon-lib-retry"
              data-testid="icon-lib-retry"
              onClick={() => loadCatalog(true)}
            >
              {S.iconLib.retry}
            </button>
          </div>
        ) : (
          <>
            <div className="icon-lib-controls">
              <div className="icon-lib-search-wrap">
                <svg
                  className="icon-lib-search-ico"
                  width="15"
                  height="15"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={1.9}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                  focusable="false"
                >
                  <circle cx="11" cy="11" r="6.5" />
                  <path d="M16 16l4.5 4.5" />
                </svg>
                <input
                  type="text"
                  className="icon-lib-search"
                  data-testid="icon-lib-search"
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  placeholder={S.iconLib.search}
                  aria-label={S.iconLib.search}
                  autoFocus
                  autoComplete="off"
                  spellCheck={false}
                />
              </div>
              <div className="icon-lib-chiprow">
                {STYLE_CHIPS.map((chip) => {
                  const on = style === chip.value;
                  return (
                    <button
                      key={chip.value || "all"}
                      type="button"
                      className={`icon-lib-chip${on ? " is-on" : ""}`}
                      data-testid={chip.testId}
                      aria-pressed={on}
                      onClick={() => setStyle(chip.value)}
                    >
                      {styleLabel(chip.value)}
                    </button>
                  );
                })}
              </div>
              <div className="icon-lib-chiprow">
                <button
                  type="button"
                  className={`icon-lib-chip${group === "" ? " is-on" : ""}`}
                  data-testid="icon-lib-group-all"
                  aria-pressed={group === ""}
                  onClick={() => setGroup("")}
                >
                  {S.iconLib.allGroups}
                </button>
                {catalog.grupos.map((g) => {
                  const on = group === g.id;
                  return (
                    <button
                      key={g.id}
                      type="button"
                      className={`icon-lib-chip${on ? " is-on" : ""}`}
                      data-testid={`icon-lib-group-${g.id}`}
                      aria-pressed={on}
                      onClick={() => setGroup(g.id)}
                    >
                      {iconLabelOf(g, lang)}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="icon-lib-scroll" ref={scrollRef}>
              {result.total > result.shown ? (
                <p className="icon-lib-more" data-testid="icon-lib-more">
                  {S.iconLib.moreResults.replace("{n}", String(result.total - result.shown))}
                </p>
              ) : null}
              {result.groups.length === 0 ? (
                <div className="icon-lib-empty" data-testid="icon-lib-empty">
                  {S.iconLib.empty}
                </div>
              ) : (
                result.groups.map((g) => (
                  <section key={g.id} className="icon-lib-section" data-group-id={g.id}>
                    <h4 className="icon-lib-group-title">
                      <span className="icon-lib-group-name">{iconLabelOf(g, lang)}</span>
                      <span className="icon-lib-group-count">{g.iconos.length}</span>
                    </h4>
                    <div className="icon-lib-grid">
                      {g.iconos.map((item) => {
                        const label = iconLabelOf(item, lang);
                        const on = item.id === current;
                        const iso = iconArtCollectionOf(item.id) === "iso";
                        return (
                          <button
                            key={item.id}
                            type="button"
                            className={`icon-lib-item${on ? " is-on" : ""}${iso ? " is-iso" : ""}`}
                            data-testid={`icon-lib-item-${item.id.replace(/[^a-z0-9]+/gi, "-")}`}
                            data-icon-id={item.id}
                            title={label}
                            aria-label={label}
                            aria-pressed={on}
                            onClick={() => {
                              setNodeIconArt(nodeId, item.id);
                              onClose();
                            }}
                          >
                            <span className="icon-lib-thumb">
                              <IconArtGlyph id={item.id} />
                            </span>
                            <span className="icon-lib-name">{label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </section>
                ))
              )}
            </div>
          </>
        )}

        <footer className="icon-lib-foot">
          <p className="icon-lib-credit">{S.iconLib.credit}</p>
          {current ? (
            <button
              type="button"
              className="icon-lib-clear"
              data-testid="icon-lib-clear"
              onClick={() => {
                setNodeIconArt(nodeId, null);
                onClose();
              }}
            >
              {S.iconLib.clearInDialog}
            </button>
          ) : null}
        </footer>
      </div>
    </div>,
    document.body,
  );
}
