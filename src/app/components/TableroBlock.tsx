/**
 * Editor del Tablero analítico en la Ficha (panel lateral).
 *
 * Hermano de `SmartArtBlock`: convierte un nodo en tablero (o lo edita si ya
 * lo es), cambia de receta, acabado Vivo/Sobrio, tamaño S/M/L/XL/Pantalla y
 * ofrece dos modos de edición:
 *  - Rejilla: tabla editable con scroll propio (comparador/decisión/tabla),
 *    dos columnas pros/contras, cuadrantes FODA o checklist con progreso.
 *  - Esquema de texto: textarea con `tableroToEsquema` + «Aplicar esquema».
 *
 * Los inputs mantienen un borrador local por campo mientras tienen el foco
 * para poder escribir espacios intermedios ("Hola mundo") aunque
 * `cleanTablero` recorte; al perder el foco el borrador se descarta y manda
 * el valor saneado del store. Cada cambio se persiste con
 * `setNodeTablero(nodeId, next, coalesceKey)` (o `onChange` si se pasa).
 *
 * La galería de recetas se abre con `TABLERO_GALLERY_EVENT` (o
 * `onChooseTemplate`), igual que en SmartArt.
 */
import { useEffect, useRef, useState } from "react";
import type { CSSProperties, ClipboardEvent as ReactClipboardEvent } from "react";import { TABLERO_DESCS, TABLERO_ESTADO_COLOR, TABLERO_ESTADO_LABELS, TABLERO_FODA_COLOR, TABLERO_FODA_GRUPOS, TABLERO_FODA_LABELS, TABLERO_LABELS, TABLERO_LADO_LABELS, TABLERO_LADOS, TABLERO_MARCA_COLOR, TABLERO_MARCA_LABELS, TABLERO_MAX_CELDA_TEXTO, TABLERO_MAX_COLUMNAS, TABLERO_MAX_FILAS, TABLERO_MAX_NOTA, TABLERO_MAX_TEXTO, TABLERO_MAX_VEREDICTO, TABLERO_TIPOS, TABLERO_UI_LABELS, TABLERO_VALOR_MAX, isTableroFodaGrupo, parseTableroEsquema, parseTableroTSV, tableroAddColumna, tableroAddFila, tableroConvertir, tableroDecisionScores, tableroEsRejilla, tableroLabel, tableroMoveColumna, tableroMoveFila, tableroRemoveColumna, tableroRemoveFila, tableroResumen, tableroSize, tableroToEsquema, tableroToTSV, tableroUpdateColumna, tableroUpdateFila, type Tablero, type TableroAcabado, type TableroFila, type TableroFodaGrupo, type TableroLado, type TableroTipo } from "../../core/tablero";import { TABLERO_SIZE_PRESETS, asTableroTipo, buildTableroAiPrompt, nextTableroEstado, otherTableroLado, tableroActiveSizePreset, tableroAplicarCellText, tableroAplicarDecisionValor, tableroAplicarPeso, tableroCellInputText, tableroCiclarMarca, tableroCoalesceKey, tableroDecisionInputText, tableroDraftValue, tableroEsquemaHint, tableroEstadoSimbolo, tableroMarcaSimbolo, tableroPesoInputText, tableroQuickInit, tableroSizePresetLabel, type TableroSizePreset } from "../../core/tableroEdit";import { useApp } from "../store";import { tableroSvg, TABLERO_SVG_CSS } from "../../core/tableroSvg";import { enramadaThemeOf } from "../../core/render";import { tableroPaletteFromTheme } from "../../core/tableroLayout";import { Icon, type IconName } from "./Icon";
import type { Lang } from "../../strings";
import "../tablero.css";
import { cxT , normLang} from "../../i18n/cx";
import { TABLERO_TEXTO_ESCALA_MAX, TABLERO_TEXTO_ESCALA_MIN, cleanTableroTextoEscala, tableroSetTextoEscala, tableroTextoEscalaDe } from "../../core/tablero";
import { tableroPasoTextoEscala } from "../../core/tableroEdit";
import { tableroTextSizeLabels } from "../tableroTextSizeLabels";

/** Evento global que abre la galería de recetas de tablero para un nodo. */
export const TABLERO_GALLERY_EVENT = "enr-tablero-gallery";

export interface TableroBlockProps {
  nodeId: string;
  tablero?: Tablero;
  themeName: string;
  lang: Lang;
  seeds: string[];
  onChange?: (value: Tablero | null) => void;
  onChooseTemplate?: () => void;
  /** Posición actual del nodo en el mapa (si falta se lee de la pestaña activa). */
  nodeX?: number;
  nodeY?: number;
  /** Título del nodo para el prompt de IA (si falta se lee de la pestaña activa). */
  nodeTitle?: string;
  /** El nodo es la raíz del mapa (afecta al tamaño por defecto). */
  isRoot?: boolean;
}

const RECIPE_ICON: Record<TableroTipo, IconName> = {
  pros: "scale",
  foda: "layout",
  comparador: "table",
  decision: "chart",
  tabla: "table",
  checklist: "checklist",
};

export function TableroBlock({
  nodeId,
  tablero,
  themeName,
  lang,
  seeds,
  onChange,
  onChooseTemplate,
  nodeX,
  nodeY,
  nodeTitle,
  isRoot = false,
}: TableroBlockProps): JSX.Element {
  const persistTablero = useApp((s) => s.setNodeTablero);
  const resizeTablero = useApp((s) => s.resizeTablero);
  const storeX = useApp((s) => {
    const tab = s.tabs.find((t) => t.id === s.activeTabId);
    const n = tab?.doc.nodes.find((x) => x.id === nodeId);
    return typeof n?.x === "number" ? n.x : null;
  });
  const storeY = useApp((s) => {
    const tab = s.tabs.find((t) => t.id === s.activeTabId);
    const n = tab?.doc.nodes.find((x) => x.id === nodeId);
    return typeof n?.y === "number" ? n.y : null;
  });
  const storeTitle = useApp((s) => {
    const tab = s.tabs.find((t) => t.id === s.activeTabId);
    const n = tab?.doc.nodes.find((x) => x.id === nodeId);
    return typeof n?.title === "string" ? n.title : "";
  });
  const storeNote = useApp((s) => {
    const tab = s.tabs.find((t) => t.id === s.activeTabId);
    const n = tab?.doc.nodes.find((x) => x.id === nodeId);
    return typeof n?.note === "string" ? n.note : "";
  });
  const notify = useApp((s) => s.notify);

  const t = (es: string, en: string, pt: string, fr: string, de: string): string =>
    cxT(lang, es, en, pt, fr, de);

  const [mode, setMode] = useState<"grid" | "text">("grid");
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [esquemaDraft, setEsquemaDraft] = useState<string | null>(null);
  const [avisos, setAvisos] = useState<string[]>([]);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const textRef = useRef<HTMLTextAreaElement>(null);
  const prevTipoRef = useRef<TableroTipo | undefined>(tablero?.tipo);

  /* Al cambiar de nodo se limpia todo el estado de edición local. */
  useEffect(() => {
    setMode("grid");
    setDrafts({});
    setEsquemaDraft(null);
    setAvisos([]);
    setConfirmRemove(false);
    prevTipoRef.current = tablero?.tipo;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nodeId]);

  /* Si la receta cambia desde fuera (galería, store, etc.), resincroniza el
   * textarea sólo si el usuario no está escribiendo en él. */
  useEffect(() => {
    const tipo = tablero?.tipo;
    if (prevTipoRef.current === tipo) return;
    prevTipoRef.current = tipo;
    setDrafts({});
    setAvisos([]);
    if (typeof document === "undefined" || document.activeElement !== textRef.current) setEsquemaDraft(null);
  }, [tablero?.tipo]);

  const openGallery = (): void => {
    if (onChooseTemplate) onChooseTemplate();
    else window.dispatchEvent(new CustomEvent(TABLERO_GALLERY_EVENT, { detail: { nodeId } }));
  };

  const setNodeTablero = (id: string, value: Tablero | null, key?: string): void => {
    if (onChange) onChange(value);
    else persistTablero(id, value, key);
  };

  const setDraft = (key: string, value: string): void => {
    setDrafts((d) => ({ ...d, [key]: value }));
  };
  const clearDraft = (key: string): void => {
    setDrafts((d) => {
      if (!(key in d)) return d;
      const next = { ...d };
      delete next[key];
      return next;
    });
  };
  const draftValue = (key: string, fallback: string): string => tableroDraftValue(drafts, key, fallback);

  const copyText = (text: string, okMsg: string): void => {
    try {
      const clip = typeof navigator !== "undefined" ? navigator.clipboard : undefined;
      if (clip && typeof clip.writeText === "function") {
        clip.writeText(text).then(
          () => setAvisos([okMsg]),
          () => undefined,
        );
      }
    } catch {
      /* fallback silencioso: sin portapapeles no pasa nada */
    }
  };

  /* ---------------------------- sin tablero --------------------------- */
  if (!tablero) {
    const applyQuick = (tipo: TableroTipo): void => {
      setAvisos([]);
      setNodeTablero(nodeId, tableroQuickInit(tipo, seeds, lang), tableroCoalesceKey("init"));
    };
    return (
      <div className="tablero-empty tboard-empty" data-testid="tboard-empty" data-theme={themeName}>
        <p className="insp-hint tboard-empty-hint">
          {t(
            "Convierte este nodo en un tablero analítico: pros y contras, FODA, comparador, decisión, tabla o checklist.",
            "Turn this node into an analytical board: pros & cons, SWOT, comparison, decision, table or checklist.",
            "Converta este nó em um painel analítico: prós e contras, FOFA, comparador, decisão, tabela ou checklist.",
            "Transformez ce nœud en tableau analytique : pour et contre, FFOM, comparateur, décision, tableau ou checklist.",
            "Mache diesen Knoten zu einem analytischen Board: Pro & Contra, SWOT, Vergleich, Entscheidung, Tabelle oder Checkliste.",
          )}
        </p>
        <div className="tboard-empty-actions">
          <button type="button" className="btn btn-primary btn-sm tboard-btn" data-testid="tboard-choose" onClick={openGallery}>
            <Icon name="table" size={14} />
            <span>{t("Elegir receta…", "Choose recipe…", "Escolher receita…", "Choisir une recette…", "Rezept wählen…")}</span>
          </button>
        </div>
        <div
          className="tboard-quick"
          role="group"
          aria-label={t("Crear desde cero con una receta", "Create from scratch with a recipe", "Criar do zero com uma receita", "Créer de zéro avec une recette", "Mit einem Rezept neu erstellen")}
        >
          {TABLERO_TIPOS.map((tipo) => (
            <button
              key={tipo}
              type="button"
              className="tboard-quick-btn"
              data-testid={`tboard-quick-${tipo}`}
              data-tipo={tipo}
              title={tableroLabel(TABLERO_DESCS[tipo], lang)}
              onClick={() => applyQuick(tipo)}
            >
              <Icon name={RECIPE_ICON[tipo]} size={13} />
              <span>{tableroLabel(TABLERO_LABELS[tipo], lang)}</span>
            </button>
          ))}
        </div>
      </div>
    );
  }

  /* ----------------------------- con tablero -------------------------- */
  const tab = tablero;
  const tipo = tab.tipo;
  const acabado: TableroAcabado = tab.acabado ?? "vivo";
  const size = tableroSize(tab, isRoot);
  const activeSize = tableroActiveSizePreset(size);
  const rejilla = tableroEsRejilla(tipo);
  const nodeXResolved = typeof nodeX === "number" && Number.isFinite(nodeX) ? nodeX : storeX;
  const nodeYResolved = typeof nodeY === "number" && Number.isFinite(nodeY) ? nodeY : storeY;
  const titleForPrompt = (nodeTitle ?? storeTitle ?? "").trim();

  const exportFileName = (ext: string): string => {
    const base = (titleForPrompt || (tablero ? tableroLabel(TABLERO_LABELS[tablero.tipo], lang) : "tablero"))
      .replace(/[\\/:*?"<>|]+/g, " ")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 60) || "tablero";
    return `${base}.${ext}`;
  };

  /** PNG 2× del tablero: SVG con cabecera (tema actual) → <canvas> → descarga. */
  const exportPng = async (): Promise<void> => {
    if (!tablero || typeof document === "undefined") return;
    try {
      const palette = tableroPaletteFromTheme(enramadaThemeOf(themeName), tablero.acabado === "sobrio" ? "sobrio" : "vivo");
      let svg = tableroSvg(tablero, { header: true, title: titleForPrompt || "Tablero", lang, palette });
      /* El SVG va dentro de una imagen: incrusta el CSS de fuente para que no
       * dependa de la hoja de la app (y escapa cierres de etiqueta). */
      const css = TABLERO_SVG_CSS.replace(/</g, "&lt;");
      svg = svg.replace(/(<svg\b[^>]*>)/, `$1<style>${css}</style>`);
      const blob = new Blob([svg], { type: "image/svg+xml;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const img = new Image();
      const done = (ok: boolean): void => {
        URL.revokeObjectURL(url);
        if (!ok) notify(t("No se pudo exportar el PNG", "Could not export the PNG", "Não foi possível exportar o PNG", "Impossible d'exporter le PNG", "PNG konnte nicht exportiert werden"), "error");
      };
      await new Promise<void>((resolve) => {
        img.onload = () => {
          try {
            const W = 1440;
            const H = 920;
            const canvas = document.createElement("canvas");
            canvas.width = W;
            canvas.height = H;
            const ctx = canvas.getContext("2d");
            if (!ctx) throw new Error("no 2d ctx");
            ctx.drawImage(img, 0, 0, W, H);
            canvas.toBlob((out) => {
              if (!out) {
                done(false);
                resolve();
                return;
              }
              const a = document.createElement("a");
              a.href = URL.createObjectURL(out);
              a.download = exportFileName("png");
              document.body.appendChild(a);
              a.click();
              a.remove();
              window.setTimeout(() => URL.revokeObjectURL(a.href), 3000);
              done(true);
              resolve();
            }, "image/png");
          } catch {
            done(false);
            resolve();
          }
        };
        img.onerror = () => {
          done(false);
          resolve();
        };
        img.src = url;
      });
    } catch {
      notify(t("No se pudo exportar el PNG", "Could not export the PNG", "Não foi possível exportar o PNG", "Impossible d'exporter le PNG", "PNG konnte nicht exportiert werden"), "error");
    }
  };



  const patch = (next: Tablero, key?: string): void => {
    setNodeTablero(nodeId, next, key);
  };

  const changeTipo = (nextTipo: TableroTipo): void => {
    const next = tableroConvertir(tab, nextTipo);
    if (next === tab) return;
    setDrafts({});
    setAvisos([]);
    setEsquemaDraft(null);
    patch(next, tableroCoalesceKey("convert", nextTipo));
  };

  const setFinish = (nextAcabado: TableroAcabado): void => {
    if (acabado === nextAcabado) return;
    patch({ ...tab, acabado: nextAcabado }, tableroCoalesceKey("finish"));
  };

  const LSize = tableroTextSizeLabels(lang);
  const textoEscala = tableroTextoEscalaDe(tab);
  const textoAuto = cleanTableroTextoEscala(tab.textoEscala) === undefined;
  const setTextoEscala = (next: number | null): void => {
    const updated = tableroSetTextoEscala(tab, next);
    if (updated !== tab) patch(updated, tableroCoalesceKey("textsize"));
  };
  const stepTextoEscala = (delta: number): void => {
    setTextoEscala(tableroPasoTextoEscala(tab.textoEscala, delta));
  };

  const applySize = (preset: TableroSizePreset): void => {
    if (onChange) {
      /* Modo borrador local (p. ej. ajustes de nodo): igual que SmartArt. */
      setNodeTablero(nodeId, { ...tab, w: preset.w, h: preset.h }, tableroCoalesceKey("size", preset.id));
      return;
    }
    if (nodeXResolved === null || nodeYResolved === null) return;
    resizeTablero(nodeId, nodeXResolved, nodeYResolved, preset.w, preset.h);
  };

  const removeTablero = (): void => {
    setConfirmRemove(false);
    setDrafts({});
    setAvisos([]);
    setNodeTablero(nodeId, null, tableroCoalesceKey("remove"));
  };

  /* --- edición de filas / columnas / celdas ------------------------- */

  const setRowText = (filaId: string, raw: string): void => {
    patch(tableroUpdateFila(tab, filaId, { texto: raw }), tableroCoalesceKey("row", filaId, "text"));
  };
  const setRowNota = (filaId: string, raw: string): void => {
    patch(tableroUpdateFila(tab, filaId, { nota: raw }), tableroCoalesceKey("row", filaId, "note"));
  };
  const addRow = (init: Partial<TableroFila>, suffix?: string): void => {
    if (tab.filas.length >= TABLERO_MAX_FILAS) return;
    patch(tableroAddFila(tab, init), suffix ? tableroCoalesceKey("row", "add", suffix) : tableroCoalesceKey("row", "add"));
  };
  const removeRow = (filaId: string): void => {
    setDrafts({});
    patch(tableroRemoveFila(tab, filaId), tableroCoalesceKey("row", "del", filaId));
  };
  const moveRow = (filaId: string, delta: number): void => {
    patch(tableroMoveFila(tab, filaId, delta), tableroCoalesceKey("row", "move", filaId));
  };
  const setColText = (colId: string, raw: string): void => {
    patch(tableroUpdateColumna(tab, colId, { texto: raw }), tableroCoalesceKey("col", colId, "text"));
  };
  const addCol = (): void => {
    if (tab.columnas.length >= TABLERO_MAX_COLUMNAS) return;
    patch(tableroAddColumna(tab, ""), tableroCoalesceKey("col", "add"));
  };
  const removeCol = (colId: string): void => {
    setDrafts({});
    patch(tableroRemoveColumna(tab, colId), tableroCoalesceKey("col", "del", colId));
  };
  const moveCol = (colId: string, delta: number): void => {
    patch(tableroMoveColumna(tab, colId, delta), tableroCoalesceKey("col", "move", colId));
  };
  const cycleMark = (filaId: string, colId: string): void => {
    patch(tableroCiclarMarca(tab, filaId, colId), tableroCoalesceKey("cell", filaId, colId, "mark"));
  };
  const setCellText = (filaId: string, colId: string, raw: string): void => {
    const next = tableroAplicarCellText(tab, filaId, colId, raw);
    if (next !== tab) patch(next, tableroCoalesceKey("cell", filaId, colId, "text"));
  };
  const setDecisionVal = (filaId: string, colId: string, raw: string): void => {
    const next = tableroAplicarDecisionValor(tab, filaId, colId, raw);
    if (next !== tab) patch(next, tableroCoalesceKey("cell", filaId, colId, "val"));
  };
  const setWeight = (filaId: string, raw: string): void => {
    const next = tableroAplicarPeso(tab, filaId, raw);
    if (next !== tab) patch(next, tableroCoalesceKey("weight", filaId));
  };
  const toggleSide = (filaId: string, current: TableroLado | undefined): void => {
    const next = otherTableroLado(current ?? "pro");
    patch(tableroUpdateFila(tab, filaId, { lado: next }), tableroCoalesceKey("side", filaId));
  };
  const setGroup = (filaId: string, raw: string): void => {
    if (!isTableroFodaGrupo(raw)) return;
    const grupo: TableroFodaGrupo = raw;
    patch(tableroUpdateFila(tab, filaId, { grupo }), tableroCoalesceKey("group", filaId));
  };
  const cycleEstado = (filaId: string, current: TableroFila["estado"]): void => {
    const next = nextTableroEstado(current);
    patch(tableroUpdateFila(tab, filaId, { estado: next }), tableroCoalesceKey("state", filaId));
  };
  const setVerdict = (raw: string): void => {
    setDraft("verdict", raw);
    patch({ ...tab, veredicto: raw }, tableroCoalesceKey("verdict"));
  };

  const onPasteGrid = (e: ReactClipboardEvent<HTMLDivElement>): void => {
    const text = e.clipboardData?.getData("text/plain") ?? "";
    if (!text) return;
    /* Sólo intercepta si tiene forma de hoja (Tab, barra o varias líneas). */
    if (!/[\t\n]|\|/.test(text)) return;
    e.preventDefault();
    const parsed = parseTableroTSV(text, tab.tipo);
    setDrafts({});
    setAvisos(parsed.avisos);
    patch(parsed.tablero, tableroCoalesceKey("paste", tab.tipo));
  };

  const copyTSV = (): void => {
    copyText(tableroToTSV(tab), t("TSV copiado", "TSV copied", "TSV copiado", "TSV copié", "TSV kopiert"));
  };

  const computedEsquema = tableroToEsquema(tab);
  const esquemaValue = esquemaDraft ?? computedEsquema;
  const applyEsquema = (): void => {
    const res = parseTableroEsquema(esquemaValue, tab.tipo);
    setDrafts({});
    setAvisos(res.avisos);
    patch(res.tablero, tableroCoalesceKey("esquema", tab.tipo));
    setEsquemaDraft(null);
  };
  const copyEsquema = (): void => {
    copyText(esquemaValue, t("Esquema copiado", "Outline copied", "Esquema copiado", "Plan copié", "Gliederung kopiert"));
  };
  const copyPrompt = (): void => {
    copyText(
      buildTableroAiPrompt(tab.tipo, normLang(lang), titleForPrompt),
      t("Prompt copiado", "Prompt copied", "Prompt copiado", "Prompt copié", "Prompt kopiert"),
    );
  };

  const verdictInput = (
    <label className="tboard-field tboard-verdict-field">
      <span className="tboard-label">{tableroLabel(TABLERO_UI_LABELS.verdict, lang)}</span>
      <input
        className="tboard-input"
        data-testid="tboard-verdict"
        value={draftValue("verdict", tab.veredicto ?? "")}
        maxLength={TABLERO_MAX_VEREDICTO}
        placeholder={t("Conclusión breve…", "Short conclusion…", "Conclusão breve…", "Conclusion brève…", "Kurzes Fazit…")}
        aria-label={tableroLabel(TABLERO_UI_LABELS.verdict, lang)}
        onChange={(e) => setVerdict(e.target.value)}
        onBlur={() => clearDraft("verdict")}
      />
    </label>
  );

  const labelTxt = (es: string, en: string, pt: string, fr: string, de: string): string => cxT(lang, es, en, pt, fr, de);
  const optionWord = labelTxt("Opción", "Option", "Opção", "Option", "Option");
  const rowWord = labelTxt("Fila", "Row", "Linha", "Ligne", "Zeile");
  const colWord = labelTxt("Columna", "Column", "Coluna", "Colonne", "Spalte");
  const cornerLabel = tableroLabel(TABLERO_UI_LABELS.corner, lang);
  const weightLabel = tableroLabel(TABLERO_UI_LABELS.weight, lang);
  const scores = tipo === "decision" ? tableroDecisionScores(tab) : null;
  const tie = !!scores && scores.empate.length > 1;
  const summary = tipo === "checklist" ? tableroResumen(tab) : null;

  return (
    <div className="tablero-block tboard-block" data-testid="tboard-block" data-tipo={tipo} data-theme={themeName}>
      <div className="tboard-head">
        <div className="tboard-head-main">
          <span className="tboard-badge">{TABLERO_UI_LABELS.badge}</span>
          <span className="tboard-recipe-name" data-testid="tboard-recipe-name">
            {tableroLabel(TABLERO_LABELS[tipo], lang)}
          </span>
        </div>
        <div className="tboard-head-actions">
          <button type="button" className="btn btn-sm tboard-btn" data-testid="tboard-change-layout" onClick={openGallery}>
            <Icon name="template" size={13} />
            <span>{t("Cambiar receta…", "Change recipe…", "Alterar receita…", "Changer de recette…", "Rezept ändern…")}</span>
          </button>
          <button
            type="button"
            className={`btn btn-sm tboard-btn tboard-remove-btn${confirmRemove ? " is-confirm" : ""}`}
            data-testid="tboard-remove"
            title={t("Quitar el tablero y volver a nodo de texto", "Remove the board and turn back into a text node", "Remover o painel e voltar a nó de texto", "Retirer le tableau et revenir à un nœud texte", "Board entfernen und wieder Textknoten werden")}
            onClick={() => {
              if (confirmRemove) removeTablero();
              else setConfirmRemove(true);
            }}
            onBlur={() => setConfirmRemove(false)}
          >
            <Icon name="trash" size={13} />
            <span>
              {confirmRemove
                ? t("¿Quitar? Pulsa otra vez", "Remove? Click again", "Remover? Clique novamente", "Retirer ? Cliquez encore", "Entfernen? Nochmal klicken")
                : t("Quitar tablero", "Remove board", "Remover painel", "Retirer le tableau", "Board entfernen")}
            </span>
          </button>
        </div>
      </div>

      <div className="tboard-section">
        <div className="tboard-row">
          <label className="tboard-field tboard-field-grow">
            <span className="tboard-label">{t("Receta", "Recipe", "Receita", "Recette", "Rezept")}</span>
            <select
              className="tboard-select"
              data-testid="tboard-tipo"
              value={tipo}
              onChange={(e) => {
                const nextTipo = asTableroTipo(e.target.value);
                if (nextTipo) changeTipo(nextTipo);
              }}
            >
              {TABLERO_TIPOS.map((tt) => (
                <option key={tt} value={tt}>
                  {tableroLabel(TABLERO_LABELS[tt], lang)}
                </option>
              ))}
            </select>
          </label>
          <div className="tboard-field">
            <span className="tboard-label">{t("Acabado", "Finish", "Acabamento", "Finition", "Ausführung")}</span>
            <div className="seg tboard-seg" role="group" aria-label={t("Acabado", "Finish", "Acabamento", "Finition", "Ausführung")}>
              <button
                type="button"
                className={`seg-btn tboard-seg-btn${acabado === "vivo" ? " is-on" : ""}`}
                data-testid="tboard-finish-vivo"
                aria-pressed={acabado === "vivo"}
                onClick={() => setFinish("vivo")}
              >
                {t("Vivo", "Vivid", "Vivo", "Vif", "Lebendig")}
              </button>
              <button
                type="button"
                className={`seg-btn tboard-seg-btn${acabado === "sobrio" ? " is-on" : ""}`}
                data-testid="tboard-finish-sobrio"
                aria-pressed={acabado === "sobrio"}
                onClick={() => setFinish("sobrio")}
              >
                {t("Sobrio", "Sober", "Sóbrio", "Sobre", "Schlicht")}
              </button>
            </div>
          </div>
        </div>

        <div className="tboard-section tboard-size-section">
          <div className="tboard-row-head">
            <span className="tboard-label">{t("Tamaño", "Size", "Tamanho", "Taille", "Größe")}</span>
            <span
              className="tboard-size-current"
              data-testid="tboard-size-current"
              title={t("Dimensiones actuales en el mapa", "Current dimensions on the map", "Dimensões atuais no mapa", "Dimensions actuelles sur la carte", "Aktuelle Abmessungen auf der Karte")}
            >
              {size.w} × {size.h}
            </span>
          </div>
          <div className="seg tboard-seg tboard-sizes" role="group" aria-label={t("Tamaño", "Size", "Tamanho", "Taille", "Größe")}>
            {TABLERO_SIZE_PRESETS.map((preset) => {
              const on = activeSize === preset.id;
              const label = tableroSizePresetLabel(preset, lang);
              return (
                <button
                  key={preset.id}
                  type="button"
                  className={`seg-btn tboard-seg-btn${on ? " is-on" : ""}`}
                  data-testid={`tboard-size-${preset.id}`}
                  aria-pressed={on}
                  title={`${label} · ${preset.w} × ${preset.h}`}
                  onClick={() => applySize(preset)}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="tboard-section tboard-textsize-section">
          <div className="tboard-row-head">
            <span className="tboard-label">{LSize.groupLabel}</span>
          </div>
          <div
            className="tboard-textsize-ctl"
            role="group"
            aria-label={LSize.groupLabel}
            title={LSize.hint}
            data-testid="tboard-textsize"
            data-escala={textoAuto ? "" : String(textoEscala)}
            data-auto={textoAuto ? "1" : "0"}
          >
            <button
              type="button"
              className="tboard-textsize-btn"
              data-testid="tboard-textsize-dec"
              aria-label={LSize.decAria}
              title={LSize.decAria}
              disabled={textoEscala <= TABLERO_TEXTO_ESCALA_MIN}
              onClick={() => stepTextoEscala(-1)}
            >
              {LSize.dec}
            </button>
            <span
              className={`tboard-textsize-val${textoAuto ? " is-auto" : ""}`}
              data-testid="tboard-textsize-value"
              aria-label={`${LSize.valueAria}: ${textoEscala} %`}
            >
              {textoEscala} %
            </span>
            <button
              type="button"
              className="tboard-textsize-btn"
              data-testid="tboard-textsize-inc"
              aria-label={LSize.incAria}
              title={LSize.incAria}
              disabled={textoEscala >= TABLERO_TEXTO_ESCALA_MAX}
              onClick={() => stepTextoEscala(1)}
            >
              {LSize.inc}
            </button>
            <button
              type="button"
              className={`tboard-textsize-auto${textoAuto ? " is-on" : ""}`}
              data-testid="tboard-textsize-auto"
              aria-label={`${LSize.auto}: ${LSize.autoTitle}`}
              aria-pressed={textoAuto}
              title={LSize.autoTitle}
              disabled={textoAuto}
              onClick={() => setTextoEscala(null)}
            >
              {LSize.auto}
            </button>
          </div>
          <p className="tboard-textsize-hint" data-testid="tboard-textsize-hint">
            {LSize.hint}
          </p>
        </div>
      </div>

      <div
        className="tboard-modes"
        role="group"
        aria-label={t("Modo de edición", "Editing mode", "Modo de edição", "Mode d'édition", "Bearbeitungsmodus")}
      >
        <button
          type="button"
          className={`tboard-mode-btn${mode === "grid" ? " is-on" : ""}`}
          data-testid="tboard-mode-grid"
          aria-pressed={mode === "grid"}
          onClick={() => setMode("grid")}
        >
          <Icon name="table" size={13} />
          <span>{t("Rejilla", "Grid", "Grade", "Grille", "Raster")}</span>
        </button>
        <button
          type="button"
          className={`tboard-mode-btn${mode === "text" ? " is-on" : ""}`}
          data-testid="tboard-mode-text"
          aria-pressed={mode === "text"}
          onClick={() => setMode("text")}
        >
          <Icon name="outline" size={13} />
          <span>{t("Esquema de texto", "Text outline", "Esquema de texto", "Plan texte", "Textgliederung")}</span>
        </button>
      </div>

      {mode === "grid" ? (
        <div className="tboard-grid" data-testid="tboard-grid">
          {rejilla ? (
            <>
              <p className="tboard-grid-hint">
                {t(
                  "Pega desde Excel/Sheets (Tab) o escribe en Esquema de texto.",
                  "Paste from Excel/Sheets (Tab) or write in Text outline.",
                  "Cole do Excel/Sheets (Tab) ou escreva em Esquema de texto.",
                  "Collez depuis Excel/Sheets (Tab) ou écrivez dans Plan texte.",
                  "Füge aus Excel/Sheets ein (Tab) oder schreibe in der Textgliederung.",
                )}
              </p>
              <div className="tboard-table-wrap" onPaste={onPasteGrid}>
                <table className="tboard-table" data-tipo={tipo}>
                  <thead>
                    <tr>
                      <th scope="col" className="tboard-corner">
                        {cornerLabel}
                      </th>
                      {tab.columnas.map((c, ci) => {
                        const ckey = `col:${c.id}:text`;
                        return (
                          <th scope="col" key={c.id} className="tboard-th">
                            <div className="tboard-col-head-wrap">
                              <input
                                className="tboard-input tboard-col-head"
                                data-testid={`tboard-col-${c.id}`}
                                value={draftValue(ckey, c.texto)}
                                maxLength={TABLERO_MAX_TEXTO}
                                placeholder={`${optionWord} ${ci + 1}`}
                                aria-label={`${t("Nombre de la columna", "Column name", "Nome da coluna", "Nom de la colonne", "Spaltenname")} ${ci + 1}`}
                                onChange={(e) => {
                                  const raw = e.target.value;
                                  setDraft(ckey, raw);
                                  setColText(c.id, raw);
                                }}
                                onBlur={() => clearDraft(ckey)}
                              />
                              <div className="tboard-col-tools">
                                <button
                                  type="button"
                                  className="icon-btn tboard-tool tboard-move"
                                  data-testid={`tboard-col-left-${c.id}`}
                                  disabled={ci === 0}
                                  title={t("Mover columna a la izquierda", "Move column left", "Mover coluna para a esquerda", "Déplacer la colonne à gauche", "Spalte nach links verschieben")}
                                  aria-label={t("Mover columna a la izquierda", "Move column left", "Mover coluna para a esquerda", "Déplacer la colonne à gauche", "Spalte nach links verschieben")}
                                  onClick={() => moveCol(c.id, -1)}
                                >
                                  <span aria-hidden="true">‹</span>
                                </button>
                                <button
                                  type="button"
                                  className="icon-btn tboard-tool tboard-move"
                                  data-testid={`tboard-col-right-${c.id}`}
                                  disabled={ci === tab.columnas.length - 1}
                                  title={t("Mover columna a la derecha", "Move column right", "Mover coluna para a direita", "Déplacer la colonne à droite", "Spalte nach rechts verschieben")}
                                  aria-label={t("Mover columna a la derecha", "Move column right", "Mover coluna para a direita", "Déplacer la colonne à droite", "Spalte nach rechts verschieben")}
                                  onClick={() => moveCol(c.id, 1)}
                                >
                                  <span aria-hidden="true">›</span>
                                </button>
                                <button
                                  type="button"
                                  className="icon-btn tboard-tool"
                                  data-testid={`tboard-col-del-${c.id}`}
                                  title={t("Quitar columna", "Remove column", "Remover coluna", "Retirer la colonne", "Spalte entfernen")}
                                  aria-label={t("Quitar columna", "Remove column", "Remover coluna", "Retirer la colonne", "Spalte entfernen")}
                                  onClick={() => removeCol(c.id)}
                                >
                                  <span aria-hidden="true">×</span>
                                </button>
                              </div>
                            </div>
                          </th>
                        );
                      })}
                    </tr>
                  </thead>
                  <tbody>
                    {tab.filas.map((f, fi) => {
                      const rkey = `row:${f.id}:text`;
                      return (
                        <tr key={f.id}>
                          <th scope="row" className="tboard-rowhead">
                            <div className="tboard-rowhead-wrap">
                              <input
                                className="tboard-input tboard-row-label"
                                data-testid={`tboard-row-${f.id}`}
                                value={draftValue(rkey, f.texto)}
                                maxLength={TABLERO_MAX_TEXTO}
                                placeholder={`${cornerLabel} ${fi + 1}`}
                                aria-label={`${t("Nombre de la fila", "Row name", "Nome da linha", "Nom de la ligne", "Zeilenname")} ${fi + 1}`}
                                onChange={(e) => {
                                  const raw = e.target.value;
                                  setDraft(rkey, raw);
                                  setRowText(f.id, raw);
                                }}
                                onBlur={() => clearDraft(rkey)}
                              />
                              {tipo === "decision" ? (
                                <input
                                  className="tboard-input tboard-num tboard-weight"
                                  type="number"
                                  min={1}
                                  max={100}
                                  step={1}
                                  data-testid={`tboard-weight-${f.id}`}
                                  value={draftValue(`weight:${f.id}`, tableroPesoInputText(f.peso))}
                                  title={weightLabel}
                                  aria-label={`${weightLabel} · ${f.texto || `${rowWord} ${fi + 1}`}`}
                                  onChange={(e) => {
                                    const raw = e.target.value;
                                    setDraft(`weight:${f.id}`, raw);
                                    setWeight(f.id, raw);
                                  }}
                                  onBlur={() => clearDraft(`weight:${f.id}`)}
                                />
                              ) : null}
                              <div className="tboard-row-tools">
                                <button
                                  type="button"
                                  className="icon-btn tboard-tool tboard-move"
                                  data-testid={`tboard-row-up-${f.id}`}
                                  disabled={fi === 0}
                                  title={t("Subir fila", "Move row up", "Mover linha para cima", "Monter la ligne", "Zeile nach oben")}
                                  aria-label={t("Subir fila", "Move row up", "Mover linha para cima", "Monter la ligne", "Zeile nach oben")}
                                  onClick={() => moveRow(f.id, -1)}
                                >
                                  <span className="tboard-ico-up" aria-hidden="true">
                                    ‹
                                  </span>
                                </button>
                                <button
                                  type="button"
                                  className="icon-btn tboard-tool tboard-move"
                                  data-testid={`tboard-row-down-${f.id}`}
                                  disabled={fi === tab.filas.length - 1}
                                  title={t("Bajar fila", "Move row down", "Mover linha para baixo", "Descendre la ligne", "Zeile nach unten")}
                                  aria-label={t("Bajar fila", "Move row down", "Mover linha para baixo", "Descendre la ligne", "Zeile nach unten")}
                                  onClick={() => moveRow(f.id, 1)}
                                >
                                  <span className="tboard-ico-down" aria-hidden="true">
                                    ›
                                  </span>
                                </button>
                                <button
                                  type="button"
                                  className="icon-btn tboard-tool"
                                  data-testid={`tboard-row-del-${f.id}`}
                                  title={t("Quitar fila", "Remove row", "Remover linha", "Retirer la ligne", "Zeile entfernen")}
                                  aria-label={t("Quitar fila", "Remove row", "Remover linha", "Retirer la ligne", "Zeile entfernen")}
                                  onClick={() => removeRow(f.id)}
                                >
                                  <span aria-hidden="true">×</span>
                                </button>
                              </div>
                            </div>
                          </th>
                          {tab.columnas.map((c, ci) => {
                            const cell = f.celdas?.[c.id];
                            const colName = c.texto || `${optionWord} ${ci + 1}`;
                            if (tipo === "decision") {
                              const vkey = `val:${f.id}:${c.id}`;
                              return (
                                <td key={c.id} className="tboard-td">
                                  <input
                                    className="tboard-input tboard-num tboard-cell-val"
                                    type="number"
                                    min={0}
                                    max={TABLERO_VALOR_MAX}
                                    step={0.5}
                                    inputMode="decimal"
                                    data-testid={`tboard-cell-val-${f.id}-${c.id}`}
                                    value={draftValue(vkey, tableroDecisionInputText(cell))}
                                    aria-label={`${colName} · ${f.texto || `${rowWord} ${fi + 1}`} · ${t("valor 0 a 10", "value 0 to 10", "valor 0 a 10", "valeur 0 à 10", "Wert 0 bis 10")}`}
                                    onChange={(e) => {
                                      const raw = e.target.value;
                                      setDraft(vkey, raw);
                                      setDecisionVal(f.id, c.id, raw);
                                    }}
                                    onBlur={() => clearDraft(vkey)}
                                  />
                                </td>
                              );
                            }
                            const tkey = `cell:${f.id}:${c.id}:text`;
                            const marca = cell?.marca;
                            const marcaLabel = marca ? tableroLabel(TABLERO_MARCA_LABELS[marca], lang) : t("Sin marca", "No mark", "Sem marca", "Sans marque", "Keine Markierung");
                            return (
                              <td key={c.id} className="tboard-td">
                                <div className="tboard-cell">
                                  <button
                                    type="button"
                                    className="tboard-mark"
                                    data-testid={`tboard-cell-mark-${f.id}-${c.id}`}
                                    data-marca={marca ?? ""}
                                    style={marca ? ({ color: TABLERO_MARCA_COLOR[marca], borderColor: TABLERO_MARCA_COLOR[marca] } as CSSProperties) : undefined}
                                    title={`${marcaLabel} · ${t("pulsa para cambiar la marca", "click to cycle the mark", "clique para mudar a marca", "cliquez pour changer la marque", "klicken zum Wechseln")}`}
                                    aria-label={`${t("Marca", "Mark", "Marca", "Marque", "Markierung")}: ${marcaLabel} · ${colName} · ${f.texto || `${rowWord} ${fi + 1}`}`}
                                    onClick={() => cycleMark(f.id, c.id)}
                                  >
                                    {tableroMarcaSimbolo(marca)}
                                  </button>
                                  <input
                                    className="tboard-input tboard-cell-text"
                                    data-testid={`tboard-cell-text-${f.id}-${c.id}`}
                                    value={draftValue(tkey, tableroCellInputText(cell))}
                                    placeholder="—"
                                    maxLength={TABLERO_MAX_CELDA_TEXTO}
                                    aria-label={`${t("Texto de la celda", "Cell text", "Texto da célula", "Texte de la cellule", "Zellentext")}: ${colName} · ${f.texto || `${rowWord} ${fi + 1}`}`}
                                    onChange={(e) => {
                                      const raw = e.target.value;
                                      setDraft(tkey, raw);
                                      setCellText(f.id, c.id, raw);
                                    }}
                                    onBlur={() => clearDraft(tkey)}
                                  />
                                </div>
                              </td>
                            );
                          })}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              {tab.filas.length === 0 || tab.columnas.length === 0 ? (
                <p className="tboard-muted">
                  {t(
                    "Añade filas y columnas para empezar; también puedes pegar una tabla copiada de una hoja de cálculo.",
                    "Add rows and columns to start; you can also paste a table copied from a spreadsheet.",
                    "Adicione linhas e colunas para começar; também pode colar uma tabela copiada de uma planilha.",
                    "Ajoutez des lignes et des colonnes pour commencer ; vous pouvez aussi coller un tableau copié d'une feuille de calcul.",
                    "Füge Zeilen und Spalten hinzu; du kannst auch eine Tabelle aus einer Tabellenkalkulation einfügen.",
                  )}
                </p>
              ) : null}
              <div className="tboard-grid-actions">
                <button
                  type="button"
                  className="tboard-add-btn"
                  data-testid="tboard-add-col"
                  disabled={tab.columnas.length >= TABLERO_MAX_COLUMNAS}
                  onClick={addCol}
                >
                  + {colWord}
                </button>
                <button
                  type="button"
                  className="tboard-add-btn"
                  data-testid="tboard-add-row"
                  disabled={tab.filas.length >= TABLERO_MAX_FILAS}
                  onClick={() => addRow({})}
                >
                  + {rowWord}
                </button>
                <button type="button" className="btn btn-sm tboard-btn tboard-btn-ghost" data-testid="tboard-copy-tsv" onClick={copyTSV}>
                  <Icon name="copy" size={12} />
                  <span>{t("Copiar TSV", "Copy TSV", "Copiar TSV", "Copier TSV", "TSV kopieren")}</span>
                </button>
              </div>
            </>
          ) : tipo === "pros" ? (
            <>
              <div className="tboard-pros">
                {TABLERO_LADOS.map((lado) => {
                  const items = tab.filas.filter((f) => (f.lado ?? "pro") === lado);
                  const ladoLabel = tableroLabel(TABLERO_LADO_LABELS[lado], lang);
                  const otherLabel = tableroLabel(TABLERO_LADO_LABELS[otherTableroLado(lado)], lang);
                  return (
                    <section key={lado} className={`tboard-pros-col tboard-pros-${lado}`} data-lado={lado}>
                      <header className="tboard-list-head">
                        <span className="tboard-side-mark" aria-hidden="true">
                          {lado === "pro" ? "+" : "−"}
                        </span>
                        <span className="tboard-list-title">{ladoLabel}</span>
                        <span className="tboard-count" aria-hidden="true">
                          {items.length}
                        </span>
                      </header>
                      <div className="tboard-list">
                        {items.map((f) => {
                          const tkey = `row:${f.id}:text`;
                          const nkey = `row:${f.id}:note`;
                          return (
                            <div className="tboard-item" key={f.id}>
                              <div className="tboard-item-fields">
                                <input
                                  className="tboard-input"
                                  data-testid={`tboard-text-${f.id}`}
                                  value={draftValue(tkey, f.texto)}
                                  maxLength={TABLERO_MAX_TEXTO}
                                  placeholder={t("Idea…", "Idea…", "Ideia…", "Idée…", "Idee…")}
                                  aria-label={`${t("Texto del ítem", "Item text", "Texto do item", "Texte de l'élément", "Elementtext")} · ${ladoLabel}`}
                                  onChange={(e) => {
                                    const raw = e.target.value;
                                    setDraft(tkey, raw);
                                    setRowText(f.id, raw);
                                  }}
                                  onBlur={() => clearDraft(tkey)}
                                />
                                <input
                                  className="tboard-input tboard-input-sub"
                                  data-testid={`tboard-nota-${f.id}`}
                                  value={draftValue(nkey, f.nota ?? "")}
                                  maxLength={TABLERO_MAX_NOTA}
                                  placeholder={t("Nota (opcional)", "Note (optional)", "Nota (opcional)", "Note (facultatif)", "Notiz (optional)")}
                                  aria-label={`${t("Nota", "Note", "Nota", "Note", "Notiz")} · ${ladoLabel}`}
                                  onChange={(e) => {
                                    const raw = e.target.value;
                                    setDraft(nkey, raw);
                                    setRowNota(f.id, raw);
                                  }}
                                  onBlur={() => clearDraft(nkey)}
                                />
                              </div>
                              <div className="tboard-item-tools">
                                <button
                                  type="button"
                                  className="icon-btn tboard-tool"
                                  data-testid={`tboard-side-${f.id}`}
                                  title={`${t("Mover a", "Move to", "Mover para", "Déplacer vers", "Verschieben nach")} ${otherLabel}`}
                                  aria-label={`${t("Mover a", "Move to", "Mover para", "Déplacer vers", "Verschieben nach")} ${otherLabel}`}
                                  onClick={() => toggleSide(f.id, f.lado)}
                                >
                                  <span aria-hidden="true">↔</span>
                                </button>
                                <button
                                  type="button"
                                  className="icon-btn tboard-tool"
                                  data-testid={`tboard-del-${f.id}`}
                                  title={t("Quitar ítem", "Remove item", "Remover item", "Retirer l'élément", "Element entfernen")}
                                  aria-label={t("Quitar ítem", "Remove item", "Remover item", "Retirer l'élément", "Element entfernen")}
                                  onClick={() => removeRow(f.id)}
                                >
                                  <Icon name="close" size={12} />
                                </button>
                              </div>
                            </div>
                          );
                        })}
                        {items.length === 0 ? (
                          <p className="tboard-muted tboard-empty-col">{t("Sin elementos todavía.", "No items yet.", "Sem itens ainda.", "Aucun élément pour l'instant.", "Noch keine Elemente.")}</p>
                        ) : null}
                      </div>
                      <button
                        type="button"
                        className="tboard-add-btn"
                        data-testid={lado === "pro" ? "tboard-add-pro" : "tboard-add-contra"}
                        disabled={tab.filas.length >= TABLERO_MAX_FILAS}
                        onClick={() => addRow({ lado }, lado)}
                      >
                        + {ladoLabel}
                      </button>
                    </section>
                  );
                })}
              </div>
              {verdictInput}
            </>
          ) : tipo === "foda" ? (
            <div className="tboard-foda">
              {TABLERO_FODA_GRUPOS.map((g) => {
                const items = tab.filas.filter((f) => (f.grupo ?? "f") === g);
                const gLabel = tableroLabel(TABLERO_FODA_LABELS[g], lang);
                return (
                  <section
                    key={g}
                    className="tboard-foda-quad"
                    data-grupo={g}
                    style={{ "--tboard-group-color": TABLERO_FODA_COLOR[g] } as CSSProperties}
                  >
                    <header className="tboard-list-head">
                      <span className="tboard-group-dot" aria-hidden="true" />
                      <span className="tboard-list-title">{gLabel}</span>
                      <span className="tboard-count" aria-hidden="true">
                        {items.length}
                      </span>
                    </header>
                    <div className="tboard-list">
                      {items.map((f) => {
                        const tkey = `row:${f.id}:text`;
                        const nkey = `row:${f.id}:note`;
                        return (
                          <div className="tboard-item tboard-item-foda" key={f.id}>
                            <div className="tboard-item-fields">
                              <input
                                className="tboard-input"
                                data-testid={`tboard-text-${f.id}`}
                                value={draftValue(tkey, f.texto)}
                                maxLength={TABLERO_MAX_TEXTO}
                                placeholder={t("Idea…", "Idea…", "Ideia…", "Idée…", "Idee…")}
                                aria-label={`${t("Texto del ítem", "Item text", "Texto do item", "Texte de l'élément", "Elementtext")} · ${gLabel}`}
                                onChange={(e) => {
                                  const raw = e.target.value;
                                  setDraft(tkey, raw);
                                  setRowText(f.id, raw);
                                }}
                                onBlur={() => clearDraft(tkey)}
                              />
                              <input
                                className="tboard-input tboard-input-sub"
                                data-testid={`tboard-nota-${f.id}`}
                                value={draftValue(nkey, f.nota ?? "")}
                                maxLength={TABLERO_MAX_NOTA}
                                placeholder={t("Nota (opcional)", "Note (optional)", "Nota (opcional)", "Note (facultatif)", "Notiz (optional)")}
                                aria-label={`${t("Nota", "Note", "Nota", "Note", "Notiz")} · ${gLabel}`}
                                onChange={(e) => {
                                  const raw = e.target.value;
                                  setDraft(nkey, raw);
                                  setRowNota(f.id, raw);
                                }}
                                onBlur={() => clearDraft(nkey)}
                              />
                              <div className="tboard-item-row">
                                <select
                                  className="tboard-select tboard-group-select"
                                  data-testid={`tboard-grupo-${f.id}`}
                                  value={f.grupo ?? "f"}
                                  aria-label={t("Cuadrante FODA", "SWOT quadrant", "Quadrante FOFA", "Quadrant FFOM", "SWOT-Quadrant")}
                                  onChange={(e) => setGroup(f.id, e.target.value)}
                                >
                                  {TABLERO_FODA_GRUPOS.map((g2) => (
                                    <option key={g2} value={g2}>
                                      {tableroLabel(TABLERO_FODA_LABELS[g2], lang)}
                                    </option>
                                  ))}
                                </select>
                                <button
                                  type="button"
                                  className="icon-btn tboard-tool"
                                  data-testid={`tboard-del-${f.id}`}
                                  title={t("Quitar ítem", "Remove item", "Remover item", "Retirer l'élément", "Element entfernen")}
                                  aria-label={t("Quitar ítem", "Remove item", "Remover item", "Retirer l'élément", "Element entfernen")}
                                  onClick={() => removeRow(f.id)}
                                >
                                  <Icon name="close" size={12} />
                                </button>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                      {items.length === 0 ? (
                        <p className="tboard-muted tboard-empty-col">{t("Sin elementos todavía.", "No items yet.", "Sem itens ainda.", "Aucun élément pour l'instant.", "Noch keine Elemente.")}</p>
                      ) : null}
                    </div>
                    <button
                      type="button"
                      className="tboard-add-btn"
                      data-testid={`tboard-add-${g}`}
                      disabled={tab.filas.length >= TABLERO_MAX_FILAS}
                      onClick={() => addRow({ grupo: g }, g)}
                    >
                      + {gLabel}
                    </button>
                  </section>
                );
              })}
            </div>
          ) : (
            <div className="tboard-checklist">
              {summary ? (
                <div className="tboard-progress" data-testid="tboard-progress">
                  <div className="tboard-progress-head">
                    <span className="tboard-label">{tableroLabel(TABLERO_UI_LABELS.progress, lang)}</span>
                    <span className="tboard-progress-text" data-testid="tboard-progress-text">
                      {summary.hechas}/{summary.filas} · {summary.progreso}%
                    </span>
                  </div>
                  <div
                    className="tboard-progress-track"
                    role="progressbar"
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={summary.progreso}
                    aria-label={tableroLabel(TABLERO_UI_LABELS.progress, lang)}
                  >
                    <span className="tboard-progress-fill" style={{ width: `${summary.progreso}%` }} />
                  </div>
                </div>
              ) : null}
              <div className="tboard-list">
                {tab.filas.map((f) => {
                  const estado = f.estado ?? "pendiente";
                  const estadoLabel = tableroLabel(TABLERO_ESTADO_LABELS[estado], lang);
                  const tkey = `row:${f.id}:text`;
                  const nkey = `row:${f.id}:note`;
                  return (
                    <div className="tboard-item tboard-item-check" key={f.id}>
                      <button
                        type="button"
                        className="tboard-state-btn"
                        data-testid={`tboard-state-${f.id}`}
                        data-estado={estado}
                        style={{ color: TABLERO_ESTADO_COLOR[estado], borderColor: TABLERO_ESTADO_COLOR[estado] } as CSSProperties}
                        title={`${estadoLabel} · ${t("pulsa para cambiar el estado", "click to cycle the status", "clique para mudar o status", "cliquez pour changer le statut", "klicken zum Wechseln")}`}
                        aria-label={`${t("Estado", "Status", "Status", "Statut", "Status")}: ${estadoLabel} · ${f.texto || t("tarea", "task", "tarefa", "tâche", "Aufgabe")}`}
                        onClick={() => cycleEstado(f.id, f.estado)}
                      >
                        {tableroEstadoSimbolo(estado)}
                      </button>
                      <div className="tboard-item-fields">
                        <input
                          className="tboard-input"
                          data-testid={`tboard-text-${f.id}`}
                          value={draftValue(tkey, f.texto)}
                          maxLength={TABLERO_MAX_TEXTO}
                          placeholder={t("Tarea…", "Task…", "Tarefa…", "Tâche…", "Aufgabe…")}
                          aria-label={`${t("Texto de la tarea", "Task text", "Texto da tarefa", "Texte de la tâche", "Aufgabentext")} · ${estadoLabel}`}
                          onChange={(e) => {
                            const raw = e.target.value;
                            setDraft(tkey, raw);
                            setRowText(f.id, raw);
                          }}
                          onBlur={() => clearDraft(tkey)}
                        />
                        <input
                          className="tboard-input tboard-input-sub"
                          data-testid={`tboard-nota-${f.id}`}
                          value={draftValue(nkey, f.nota ?? "")}
                          maxLength={TABLERO_MAX_NOTA}
                          placeholder={t("Nota (opcional)", "Note (optional)", "Nota (opcional)", "Note (facultatif)", "Notiz (optional)")}
                          aria-label={`${t("Nota", "Note", "Nota", "Note", "Notiz")} · ${estadoLabel}`}
                          onChange={(e) => {
                            const raw = e.target.value;
                            setDraft(nkey, raw);
                            setRowNota(f.id, raw);
                          }}
                          onBlur={() => clearDraft(nkey)}
                        />
                      </div>
                      <div className="tboard-item-tools">
                        <button
                          type="button"
                          className="icon-btn tboard-tool"
                          data-testid={`tboard-del-${f.id}`}
                          title={t("Quitar ítem", "Remove item", "Remover item", "Retirer l'élément", "Element entfernen")}
                          aria-label={t("Quitar ítem", "Remove item", "Remover item", "Retirer l'élément", "Element entfernen")}
                          onClick={() => removeRow(f.id)}
                        >
                          <Icon name="close" size={12} />
                        </button>
                      </div>
                    </div>
                  );
                })}
                {tab.filas.length === 0 ? (
                  <p className="tboard-muted">{t("Sin tareas todavía.", "No tasks yet.", "Sem tarefas ainda.", "Aucune tâche pour l'instant.", "Noch keine Aufgaben.")}</p>
                ) : null}
              </div>
              <div className="tboard-grid-actions">
                <button
                  type="button"
                  className="tboard-add-btn"
                  data-testid="tboard-add-row"
                  disabled={tab.filas.length >= TABLERO_MAX_FILAS}
                  onClick={() => addRow({ estado: "pendiente" }, "checklist")}
                >
                  + {rowWord}
                </button>
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="tboard-text" data-testid="tboard-text">
          <p className="tboard-text-hint" data-testid="tboard-esquema-hint">
            {t("Formato:", "Format:", "Formato:", "Format :", "Format:")}
            {"\n"}
            {tableroEsquemaHint(tipo, lang)}
          </p>
          <textarea
            ref={textRef}
            className="tboard-textarea"
            data-testid="tboard-esquema"
            value={esquemaValue}
            rows={Math.min(14, Math.max(6, esquemaValue.split("\n").length + 1))}
            spellCheck={false}
            aria-label={t("Esquema de texto del tablero", "Board text outline", "Esquema de texto do painel", "Plan texte du tableau", "Textgliederung des Boards")}
            onChange={(e) => setEsquemaDraft(e.target.value)}
          />
          <div className="tboard-grid-actions">
            <button type="button" className="btn btn-sm btn-primary tboard-btn" data-testid="tboard-apply-text" onClick={applyEsquema}>
              {t("Aplicar esquema", "Apply outline", "Aplicar esquema", "Appliquer le plan", "Gliederung anwenden")}
            </button>
            <button type="button" className="btn btn-sm tboard-btn tboard-btn-ghost" data-testid="tboard-copy-esquema" onClick={copyEsquema}>
              <Icon name="copy" size={12} />
              <span>{t("Copiar esquema", "Copy outline", "Copiar esquema", "Copier le plan", "Gliederung kopieren")}</span>
            </button>
          </div>
        </div>
      )}

      {tipo === "decision" && scores ? (
        <div className="tboard-scores" data-testid="tboard-scores">
          <div className="tboard-row-head">
            <span className="tboard-label">{t("Puntaje ponderado", "Weighted score", "Pontuação ponderada", "Score pondéré", "Gewichtete Punkte")}</span>
            <span className="tboard-scores-weight">
              {weightLabel}: {scores.pesoTotal}
            </span>
          </div>
          <div className="tboard-score-list">
            {scores.columnas.length === 0 ? (
              <p className="tboard-muted">{t("Añade al menos una opción (columna).", "Add at least one option (column).", "Adicione pelo menos uma opção (coluna).", "Ajoutez au moins une option (colonne).", "Füge mindestens eine Option (Spalte) hinzu.")}</p>
            ) : null}
            {scores.columnas.map((c, i) => {
              const win = scores.ganadorId === c.id;
              const tied = tie && scores.empate.includes(c.id);
              return (
                <div key={c.id} className={`tboard-score${win ? " is-win" : ""}${tied ? " is-tie" : ""}`} data-col={c.id}>
                  <div className="tboard-score-top">
                    <span className="tboard-score-name">{c.texto || `${optionWord} ${i + 1}`}</span>
                    {win ? (
                      <span className="tboard-chip tboard-chip-win">
                        <span aria-hidden="true">★</span> {tableroLabel(TABLERO_UI_LABELS.winner, lang)}
                      </span>
                    ) : null}
                    {tied ? (
                      <span className="tboard-chip tboard-chip-tie">
                        <span aria-hidden="true">★</span> {t("Empate", "Tie", "Empate", "Égalité", "Gleichstand")}
                      </span>
                    ) : null}
                  </div>
                  <div className="tboard-score-bar" aria-hidden="true">
                    <span className="tboard-score-fill" style={{ width: `${Math.max(0, Math.min(100, c.porcentaje))}%` }} />
                  </div>
                  <div className="tboard-score-meta">
                    <span className="tboard-score-pct">{c.porcentaje}%</span>
                    <span className="tboard-score-pts">
                      {c.puntos} {t("pts", "pts", "pts", "pts", "Pkt.")}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
          {verdictInput}
        </div>
      ) : null}

      <div className="tboard-tools tboard-exports">
        <button
          type="button"
          className="btn btn-sm tboard-btn tboard-btn-ghost"
          data-testid="tboard-export-png"
          title={t("Descargar el tablero como imagen PNG 2× (cabecera y tema incluidos)", "Download the board as a 2× PNG image (header and theme included)", "Baixar o painel como imagem PNG 2× (cabeçalho e tema incluídos)", "Télécharger le tableau en image PNG 2× (en-tête et thème inclus)", "Tafel als 2×-PNG-Bild herunterladen (Kopfzeile und Thema enthalten)")}
          onClick={() => void exportPng()}
        >
          <Icon name="image" size={13} />
          <span>{t("PNG del tablero", "Board PNG", "PNG do painel", "PNG du tableau", "Tafel als PNG")}</span>
        </button>

      </div>

      <div className="tboard-tools">
        <button
          type="button"
          className="btn btn-sm tboard-btn tboard-btn-ghost"
          data-testid="tboard-copy-prompt"
          title={t("Copia un prompt para que tu asistente de IA llene el tablero en JSON", "Copy a prompt so your AI assistant fills the board in JSON", "Copie um prompt para que seu assistente de IA preencha o painel em JSON", "Copiez un prompt pour que votre assistant IA remplisse le tableau en JSON", "Kopiere einen Prompt, damit dein KI-Assistent das Board als JSON füllt")}
          onClick={copyPrompt}
        >
          <Icon name="sparkles" size={13} />
          <span>{t("Copiar prompt", "Copy prompt", "Copiar prompt", "Copier le prompt", "Prompt kopieren")}</span>
        </button>
        <button type="button" className="btn btn-sm tboard-btn tboard-btn-ghost" data-testid="tboard-open-gallery" onClick={openGallery}>
          <Icon name="template" size={13} />
          <span>{t("Galería de recetas…", "Recipe gallery…", "Galeria de receitas…", "Galerie de recettes…", "Rezeptgalerie…")}</span>
        </button>
      </div>

      {avisos.length > 0 ? (
        <div className="tboard-avisos" role="status" data-testid="tboard-avisos">
          {avisos.map((a, i) => (
            <span key={i}>{a}</span>
          ))}
        </div>
      ) : null}
    </div>
  );
}
