import { useCallback, useEffect, useMemo, useRef, useState } from "react";import { countIconsByCollection, filterIconCatalog, isIconArtId, loadIconCatalog, type IconArtCollection, type IconCatalog, type IconCatalogItem } from "../../core/iconLibrary";import { useApp, useStrings } from "../store";
import { Icon } from "./Icon";import { IconArtGlyph } from "./IconArtGlyph";import { type Lang5, cxT, cxPick } from "../../i18n/cx";/** Recientes (ids `coleccion/slug`) persistidos en localStorage. */
const RECENT_KEY = "enramada.iconart.recent.v1";
const RECENT_MAX = 10;
/** Tope de miniaturas pintadas a la vez (el resto se afina con la búsqueda). */
const GRID_LIMIT = 120;

type LoadStatus = "loading" | "error" | "ready";

function readRecents(): string[] {
  try {
    const raw = typeof localStorage !== "undefined" ? localStorage.getItem(RECENT_KEY) : null;
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((x): x is string => isIconArtId(x)).slice(0, RECENT_MAX);
  } catch {
    return [];
  }
}

function writeRecents(ids: string[]): void {
  try {
    if (typeof localStorage !== "undefined") localStorage.setItem(RECENT_KEY, JSON.stringify(ids));
  } catch {
    // sin almacenamiento disponible: los recientes viven sólo en memoria
  }
}

function slugOf(id: string): string {
  return id.replace(/[^a-z0-9]+/gi, "-");
}

export interface NodeIconPickerProps {
  nodeId: string;
  /** Icono actual del nodo (`node.iconArt`) o null. */
  current: string | null;
  /** Enfoca el buscador al montar (apertura por clic/teclado, no por hover). */
  autoFocusSearch?: boolean;
  /** Avisa cuando el catálogo terminó de cargar (para refrescar etiquetas del menú). */
  onCatalog?: () => void;
  onChange?: (id: string | null) => void;
}

export function NodeIconPicker({ nodeId, current, autoFocusSearch, onCatalog, onChange }: NodeIconPickerProps): JSX.Element {
  const S = useStrings();
  const lang = useApp((s) => s.lang);
  const persistIconArt = useApp((s) => s.setNodeIconArt);
  const setNodeIconArt: typeof persistIconArt = (id, value) => {
    if (onChange) onChange(value ?? null);
    else persistIconArt(id, value);
  };
  const t = (es: string, en: string, pt: string, fr: string, de: string): string =>
    cxT(lang, es, en, pt, fr, de);

  const [status, setStatus] = useState<LoadStatus>("loading");
  const [catalog, setCatalog] = useState<IconCatalog | null>(null);
  const [q, setQ] = useState("");
  const [collection, setCollection] = useState<string>("");
  const [recents, setRecents] = useState<string[]>(() => readRecents());
  const reqRef = useRef(0);
  const onCatalogRef = useRef(onCatalog);
  onCatalogRef.current = onCatalog;

  const loadCatalog = useCallback((force: boolean): void => {
    const req = ++reqRef.current;
    setStatus("loading");
    loadIconCatalog(force ? { force: true } : undefined)
      .then((cat) => {
        if (reqRef.current !== req) return;
        setCatalog(cat);
        setStatus("ready");
        onCatalogRef.current?.();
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

  const searching = q.trim().length > 0;
  const result = useMemo(() => {
    if (!catalog) return null;
    return filterIconCatalog(catalog, { q, collection, limit: GRID_LIMIT });
  }, [catalog, q, collection]);
  const items = useMemo<IconCatalogItem[]>(
    () => (result ? result.groups.flatMap((g) => g.iconos) : []),
    [result],
  );

  /** Colecciones con iconos reales en el catálogo, en su orden. */
  const collections = useMemo(() => {
    if (!catalog) return [];
    const counts = countIconsByCollection(catalog);
    return catalog.colecciones.filter((c) => (counts[c.id as IconArtCollection] ?? 0) > 0);
  }, [catalog]);

  /* La colección activa puede desaparecer si el catálogo cambia: se ignora al filtrar. */
  const activeCollection = collections.some((c) => c.id === collection) ? collection : "";

  const pick = (id: string | null): void => {
    setNodeIconArt(nodeId, id);
    if (id) {
      setRecents((prev) => {
        const next = [id, ...prev.filter((x) => x !== id)].slice(0, RECENT_MAX);
        writeRecents(next);
        return next;
      });
    }
  };

  const labelOf = (item: IconCatalogItem): string => {
    const byLang: Record<Lang5, string | undefined> = {
      es: item.es,
      en: item.en,
      pt: item.pt,
      fr: item.fr,
      de: item.de,
    };
    return cxPick<string | undefined>(byLang, lang) || item.en || item.es;
  };

  const tile = (item: IconCatalogItem, prefix: string): JSX.Element => {
    const on = item.id === current;
    const label = labelOf(item);
    return (
      <button
        key={`${prefix}:${item.id}`}
        type="button"
        role="menuitemradio"
        aria-checked={on}
        aria-label={label}
        title={label}
        className={`nmenu-icon-tile${on ? " is-on" : ""}`}
        data-testid={`${prefix}-${slugOf(item.id)}`}
        data-icon-id={item.id}
        onClick={() => pick(item.id)}
      >
        <span className="nmenu-icon-thumb">
          <IconArtGlyph id={item.id} className="nmenu-icon-glyph" />
        </span>
        <span className="nmenu-icon-name">{label}</span>
      </button>
    );
  };

  return (
    <div className="nmenu-icon" data-testid="ctx-icon-picker">
      <div className="nmenu-icon-searchwrap">
        <span className="nmenu-icon-searchico" aria-hidden="true">
          <Icon name="search" size={14} />
        </span>
        <input
          type="text"
          className="nmenu-icon-search"
          data-testid="ctx-icon-search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={S.iconLib.search}
          aria-label={S.iconLib.search}
          autoFocus={autoFocusSearch === true}
          autoComplete="off"
          spellCheck={false}
        />
        {q ? (
          <button
            type="button"
            className="nmenu-icon-searchclear"
            data-testid="ctx-icon-search-clear"
            aria-label={t("Limpiar búsqueda", "Clear search", "Limpar pesquisa", "Effacer la recherche", "Suche löschen")}
            title={t("Limpiar búsqueda", "Clear search", "Limpar pesquisa", "Effacer la recherche", "Suche löschen")}
            onClick={() => setQ("")}
          >
            ×
          </button>
        ) : null}
      </div>

      {status === "ready" && catalog ? (
        <div className="nmenu-icon-tabs" role="group" aria-label={t("Colecciones de iconos", "Icon collections", "Coleções de ícones", "Collections d’icônes", "Symbolsammlungen")}>
          <button
            type="button"
            className={`nmenu-chip${activeCollection === "" ? " is-on" : ""}`}
            data-testid="ctx-icon-col-all"
            aria-pressed={activeCollection === ""}
            onClick={() => setCollection("")}
          >
            {S.iconLib.allStyles}
          </button>
          {collections.map((c) => (
            <button
              key={c.id}
              type="button"
              className={`nmenu-chip${activeCollection === c.id ? " is-on" : ""}`}
              data-testid={`ctx-icon-col-${c.id}`}
              aria-pressed={activeCollection === c.id}
              title={c.credito || c.nombre}
              onClick={() => setCollection(c.id)}
            >
              {c.nombre}
            </button>
          ))}
        </div>
      ) : null}

      {status === "loading" ? (
        <div className="nmenu-icon-state" data-testid="ctx-icon-loading" role="status">
          {S.iconLib.loading}
        </div>
      ) : status === "error" || !catalog || !result ? (
        <div className="nmenu-icon-state nmenu-icon-error" data-testid="ctx-icon-error" role="alert">
          <span>{S.iconLib.loadError}</span>
          <button
            type="button"
            className="nmenu-btn"
            data-testid="ctx-icon-retry"
            onClick={() => loadCatalog(true)}
          >
            {S.iconLib.retry}
          </button>
        </div>
      ) : (
        <div className="nmenu-icon-scroll" data-testid="ctx-icon-scroll">
          {!searching && recents.length > 0 ? (
            <div className="nmenu-icon-section" data-testid="ctx-icon-recents">
              <div className="nmenu-cap">{t("Recientes", "Recent", "Recentes", "Récents", "Zuletzt verwendet")}</div>
              <div className="nmenu-icon-grid nmenu-icon-grid-recent">
                {recents.map((id) =>
                  tile({ id, es: id.slice(id.indexOf("/") + 1), en: id.slice(id.indexOf("/") + 1) }, "ctx-icon-recent"),
                )}
              </div>
            </div>
          ) : null}

          <div className="nmenu-icon-grid" data-testid="ctx-icon-grid">
            <button
              type="button"
              role="menuitemradio"
              aria-checked={!current}
              aria-label={S.iconLib.clear}
              title={S.iconLib.clear}
              className={`nmenu-icon-tile nmenu-icon-none${!current ? " is-on" : ""}`}
              data-testid="ctx-icon-none"
              onClick={() => pick(null)}
            >
              <span className="nmenu-icon-thumb" aria-hidden="true">
                ∅
              </span>
              <span className="nmenu-icon-name">{t("Sin icono", "No icon", "Sem ícone", "Sans icône", "Kein Symbol")}</span>
            </button>
            {items.map((item) => tile(item, "ctx-icon"))}
          </div>

          {items.length === 0 ? (
            <div className="nmenu-icon-state" data-testid="ctx-icon-empty">
              {S.iconLib.empty}
            </div>
          ) : null}
          {result.total > result.shown ? (
            <p className="nmenu-icon-more" data-testid="ctx-icon-more">
              {S.iconLib.moreResults.replace("{n}", String(result.total - result.shown))}
            </p>
          ) : null}
        </div>
      )}
    </div>
  );
}
