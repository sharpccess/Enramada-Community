import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ChangeEvent as ReactChangeEvent, type ClipboardEvent as ReactClipboardEvent, type KeyboardEvent as ReactKeyboardEvent, type MouseEvent as ReactMouseEvent, type PointerEvent as ReactPointerEvent } from "react";import { RICH_MAX_HTML, isSafeRichHref, isSafeRichImageSrc, richHasContent, richTextStats, sanitizeRichHtml } from "../../core/richtext";import { Icon } from "./Icon";
import type { Lang } from "../../strings";
import "../richtext.css";import { type Lang5, cxPick } from "../../i18n/cx";

export interface RichNotesPanelProps {
  /** Visible sólo si es true. */
  open: boolean;
  /** Título del nodo al que pertenecen las notas (cabecera). */
  nodeTitle: string;
  /** HTML rico de las notas (se sanea al entrar y al salir). */
  valueHtml: string;
  /** Idioma de los textos internos del panel. */
  lang: Lang;
  /** Emite el HTML saneado (debounce ~320 ms; "" si no hay contenido). */
  onChange: (html: string) => void;
  /** Cerrar (botón cerrar, «Listo» o Esc). */
  onClose: () => void;
  /** Ancho inicial en px (300–720; por defecto 380 o el recordado). */
  width?: number;
  /** Se llama al confirmar con «Listo»/cerrar/Esc, tras vaciar el pendiente. */
  onCommit?: () => void;
  /** `inline` (por defecto, en el layout) o `fixed` (lateral derecho fijo). */
  dock?: "inline" | "fixed";
}

/* ------------------------------------------------------------------ */
/* Textos internos ES / EN (no tocan strings.ts)                       */
/* ------------------------------------------------------------------ */

interface RichNotesTexts {
  kicker: string;
  panelAria: string;
  untitled: string;
  placeholder: string;
  editorAria: string;
  toolbarAria: string;
  bold: string;
  italic: string;
  underline: string;
  strike: string;
  h2: string;
  h3: string;
  ul: string;
  ol: string;
  checklist: string;
  quote: string;
  code: string;
  link: string;
  image: string;
  undo: string;
  redo: string;
  preview: string;
  edit: string;
  previewTitle: string;
  editTitle: string;
  done: string;
  close: string;
  resizeAria: string;
  resizeTitle: string;
  previewAria: string;
  previewEmpty: string;
  words: (n: number) => string;
  chars: (n: number) => string;
  hint: string;
  linkPrompt: string;
  linkDefault: string;
  linkInvalid: string;
  imageTooBig: string;
  imageInvalid: string;
  imageReadError: string;
}

const TEXTS: Record<Lang5, RichNotesTexts> = {
  es: {
    kicker: "Notas ricas",
    panelAria: "Panel de notas ricas",
    untitled: "Sin título",
    placeholder: "Escribe aquí tus notas… **negrita**, *cursiva*, - listas, - [ ] tareas",
    editorAria: "Editor de notas ricas",
    toolbarAria: "Herramientas de formato",
    bold: "Negrita (Ctrl+B)",
    italic: "Cursiva (Ctrl+I)",
    underline: "Subrayado (Ctrl+U)",
    strike: "Tachado",
    h2: "Título H2",
    h3: "Subtítulo H3",
    ul: "Lista con viñetas",
    ol: "Lista numerada",
    checklist: "Lista de tareas (casilla)",
    quote: "Cita",
    code: "Bloque de código",
    link: "Insertar enlace",
    image: "Insertar imagen",
    undo: "Deshacer",
    redo: "Rehacer",
    preview: "Vista de lectura",
    edit: "Volver a editar",
    previewTitle: "Ver el HTML saneado en modo lectura",
    editTitle: "Volver al editor",
    done: "Listo",
    close: "Cerrar",
    resizeAria: "Ajustar ancho de notas ricas",
    resizeTitle: "Arrastra para cambiar el ancho (doble clic para restablecer · ←/→)",
    previewAria: "Vista de lectura de las notas",
    previewEmpty: "Aún no hay notas. Vuelve a editar para escribir.",
    words: (n) => (n === 1 ? "1 palabra" : `${n} palabras`),
    chars: (n) => (n === 1 ? "1 carácter" : `${n} caracteres`),
    hint: "Ctrl/Cmd+B · I · U · Esc para cerrar",
    linkPrompt: "Dirección del enlace (https://… o correo@ejemplo.com):",
    linkDefault: "https://",
    linkInvalid: "Enlace no válido: sólo http(s):// o mailto:",
    imageTooBig: "Imagen demasiado grande para la nota (máx. ~60 KB).",
    imageInvalid: "Archivo de imagen no válido o no permitido.",
    imageReadError: "No se pudo leer la imagen.",
  },
  pt: {
    kicker: "Notas ricas",
    panelAria: "Painel de notas ricas",
    untitled: "Sem título",
    placeholder: "Escreva aqui suas notas… **negrito**, *itálico*, - listas, - [ ] tarefas",
    editorAria: "Editor de notas ricas",
    toolbarAria: "Ferramentas de formatação",
    bold: "Negrito (Ctrl+B)",
    italic: "Itálico (Ctrl+I)",
    underline: "Sublinhado (Ctrl+U)",
    strike: "Tachado",
    h2: "Título H2",
    h3: "Subtítulo H3",
    ul: "Lista com marcadores",
    ol: "Lista numerada",
    checklist: "Lista de tarefas (caixa)",
    quote: "Citação",
    code: "Bloco de código",
    link: "Inserir link",
    image: "Inserir imagem",
    undo: "Desfazer",
    redo: "Refazer",
    preview: "Vista de leitura",
    edit: "Voltar a editar",
    previewTitle: "Ver o HTML saneado no modo de leitura",
    editTitle: "Voltar ao editor",
    done: "Pronto",
    close: "Fechar",
    resizeAria: "Ajustar largura das notas ricas",
    resizeTitle: "Arraste para alterar a largura (duplo clique para redefinir · ←/→)",
    previewAria: "Vista de leitura das notas",
    previewEmpty: "Ainda não há notas. Volte a editar para escrever.",
    words: (n) => (n === 1 ? "1 palavra" : `${n} palavras`),
    chars: (n) => (n === 1 ? "1 caractere" : `${n} caracteres`),
    hint: "Ctrl/Cmd+B · I · U · Esc para fechar",
    linkPrompt: "Endereço do link (https://… ou nome@exemplo.com):",
    linkDefault: "https://",
    linkInvalid: "Link inválido: apenas http(s):// ou mailto:",
    imageTooBig: "Imagem muito grande para a nota (máx. ~60 KB).",
    imageInvalid: "Arquivo de imagem inválido ou não permitido.",
    imageReadError: "Não foi possível ler a imagem.",
  },
  en: {
    kicker: "Rich notes",
    panelAria: "Rich notes panel",
    untitled: "Untitled",
    placeholder: "Write your notes here… **bold**, *italic*, - lists, - [ ] tasks",
    editorAria: "Rich notes editor",
    toolbarAria: "Formatting tools",
    bold: "Bold (Ctrl+B)",
    italic: "Italic (Ctrl+I)",
    underline: "Underline (Ctrl+U)",
    strike: "Strikethrough",
    h2: "Heading H2",
    h3: "Subheading H3",
    ul: "Bulleted list",
    ol: "Numbered list",
    checklist: "Task list (checkbox)",
    quote: "Quote",
    code: "Code block",
    link: "Insert link",
    image: "Insert image",
    undo: "Undo",
    redo: "Redo",
    preview: "Reading view",
    edit: "Back to editing",
    previewTitle: "View the sanitized HTML in reading mode",
    editTitle: "Back to the editor",
    done: "Done",
    close: "Close",
    resizeAria: "Resize rich notes panel",
    resizeTitle: "Drag to resize (double-click to reset · ←/→)",
    previewAria: "Reading view of the notes",
    previewEmpty: "No notes yet. Go back to editing to write.",
    words: (n) => (n === 1 ? "1 word" : `${n} words`),
    chars: (n) => (n === 1 ? "1 character" : `${n} characters`),
    hint: "Ctrl/Cmd+B · I · U · Esc to close",
    linkPrompt: "Link address (https://… or name@example.com):",
    linkDefault: "https://",
    linkInvalid: "Invalid link: only http(s):// or mailto:",
    imageTooBig: "Image too large for the note (max ~60 KB).",
    imageInvalid: "Invalid or unsupported image file.",
    imageReadError: "The image could not be read.",
  },
  fr: {
    kicker: "Notes enrichies",
    panelAria: "Panneau des notes enrichies",
    untitled: "Sans titre",
    placeholder: "Écrivez vos notes ici… **gras**, *italique*, - listes, - [ ] tâches",
    editorAria: "Éditeur de notes enrichies",
    toolbarAria: "Outils de mise en forme",
    bold: "Gras (Ctrl+B)",
    italic: "Italique (Ctrl+I)",
    underline: "Souligné (Ctrl+U)",
    strike: "Barré",
    h2: "Titre H2",
    h3: "Sous-titre H3",
    ul: "Liste à puces",
    ol: "Liste numérotée",
    checklist: "Liste de tâches (case à cocher)",
    quote: "Citation",
    code: "Bloc de code",
    link: "Insérer un lien",
    image: "Insérer une image",
    undo: "Annuler",
    redo: "Rétablir",
    preview: "Mode lecture",
    edit: "Revenir à l’édition",
    previewTitle: "Voir le HTML assaini en mode lecture",
    editTitle: "Revenir à l’éditeur",
    done: "Terminé",
    close: "Fermer",
    resizeAria: "Ajuster la largeur des notes enrichies",
    resizeTitle: "Faites glisser pour ajuster la largeur (double-clic pour réinitialiser · ←/→)",
    previewAria: "Mode lecture des notes",
    previewEmpty: "Aucune note pour le moment. Revenez à l’édition pour écrire.",
    words: (n) => (n === 1 ? "1 mot" : `${n} mots`),
    chars: (n) => (n === 1 ? "1 caractère" : `${n} caractères`),
    hint: "Ctrl/Cmd+B · I · U · Échap pour fermer",
    linkPrompt: "Adresse du lien (https://… ou nom@exemple.com) :",
    linkDefault: "https://",
    linkInvalid: "Lien non valide : uniquement http(s):// ou mailto:",
    imageTooBig: "Image trop volumineuse pour la note (max. ~60 Ko).",
    imageInvalid: "Fichier image non valide ou non autorisé.",
    imageReadError: "Impossible de lire l’image.",
  },
  de: {
    kicker: "Erweiterte Notizen",
    panelAria: "Bereich für erweiterte Notizen",
    untitled: "Ohne Titel",
    placeholder: "Schreibe hier deine Notizen… **fett**, *kursiv*, - Listen, - [ ] Aufgaben",
    editorAria: "Editor für erweiterte Notizen",
    toolbarAria: "Formatierungswerkzeuge",
    bold: "Fett (Ctrl+B)",
    italic: "Kursiv (Ctrl+I)",
    underline: "Unterstrichen (Ctrl+U)",
    strike: "Durchgestrichen",
    h2: "Überschrift H2",
    h3: "Unterüberschrift H3",
    ul: "Aufzählung",
    ol: "Nummerierte Liste",
    checklist: "Aufgabenliste (Kästchen)",
    quote: "Zitat",
    code: "Codeblock",
    link: "Link einfügen",
    image: "Bild einfügen",
    undo: "Rückgängig",
    redo: "Wiederholen",
    preview: "Lesansicht",
    edit: "Zurück zum Bearbeiten",
    previewTitle: "Das bereinigte HTML in der Lesansicht anzeigen",
    editTitle: "Zurück zum Editor",
    done: "Fertig",
    close: "Schließen",
    resizeAria: "Breite der erweiterten Notizen anpassen",
    resizeTitle: "Zum Ändern der Breite ziehen (Doppelklick zum Zurücksetzen · ←/→)",
    previewAria: "Lesansicht der Notizen",
    previewEmpty: "Noch keine Notizen. Gehe zum Bearbeiten zurück, um zu schreiben.",
    words: (n) => (n === 1 ? "1 Wort" : `${n} Wörter`),
    chars: (n) => (n === 1 ? "1 Zeichen" : `${n} Zeichen`),
    hint: "Ctrl/Cmd+B · I · U · Esc zum Schließen",
    linkPrompt: "Linkadresse (https://… oder name@beispiel.com):",
    linkDefault: "https://",
    linkInvalid: "Ungültiger Link: nur http(s):// oder mailto:",
    imageTooBig: "Bild zu groß für die Notiz (max. ~60 KB).",
    imageInvalid: "Ungültige oder nicht erlaubte Bilddatei.",
    imageReadError: "Das Bild konnte nicht gelesen werden.",
  },
};

/* ------------------------------------------------------------------ */
/* Constantes y utilidades                                             */
/* ------------------------------------------------------------------ */

const DEBOUNCE_MS = 320;
const MIN_WIDTH = 300;
const MAX_WIDTH = 720;
const DEFAULT_WIDTH = 380;
const RICHNOTES_W_KEY = "enramada.richnotes.width.v1";
/** Tope del dataURL de imagen (base64) para que quepa de sobra en RICH_MAX_HTML. */
const MAX_IMAGE_DATA_URL = Math.min(90_000, RICH_MAX_HTML - 12_000);
/** Tope del archivo original (≈ 4/3 del dataURL). */
const MAX_IMAGE_FILE_BYTES = 64_000;

function clampWidth(width: number | undefined, maxW: number = MAX_WIDTH): number {
  if (typeof width !== "number" || !Number.isFinite(width)) return Math.min(maxW, Math.max(MIN_WIDTH, DEFAULT_WIDTH));
  return Math.min(maxW, Math.max(MIN_WIDTH, Math.round(width)));
}

/** Tope efímero según ventana: el panel nunca pasa del 55 % del viewport. */
function maxWidthForViewport(): number {
  if (typeof window === "undefined") return MAX_WIDTH;
  const vw = Number.isFinite(window.innerWidth) && window.innerWidth > 0 ? window.innerWidth : 1440;
  return Math.max(MIN_WIDTH, Math.min(MAX_WIDTH, Math.floor(vw * 0.55)));
}

function readStoredWidth(fallback: number = DEFAULT_WIDTH): number {
  try {
    const raw = localStorage.getItem(RICHNOTES_W_KEY);
    const n = raw ? Number(raw) : NaN;
    if (Number.isFinite(n)) return n;
  } catch {
    // sin almacenamiento
  }
  return fallback;
}

/** HTML saneado del editor; "" si no queda contenido real. */
function editableHtml(editor: HTMLElement | null): string {
  if (!editor) return "";
  const safe = sanitizeRichHtml(editor.innerHTML);
  return richHasContent(safe) ? safe : "";
}

/** Deja las casillas utilizables en el DOM del editor (sin `disabled`). */
function hydrateCheckboxes(root: HTMLElement | null): void {
  if (!root) return;
  const boxes = root.querySelectorAll('input[type="checkbox"]');
  boxes.forEach((box) => {
    box.removeAttribute("disabled");
    box.setAttribute("contenteditable", "false");
  });
}

/** Pinta HTML ya saneado en el editor y lo deja editable (casillas activas). */
function hydrateEditor(editor: HTMLElement, safeHtml: string): void {
  editor.innerHTML = safeHtml;
  hydrateCheckboxes(editor);
}

/* ------------------------------------------------------------------ */
/* Componente                                                          */
/* ------------------------------------------------------------------ */

export function RichNotesPanel({
  open,
  nodeTitle,
  valueHtml,
  lang,
  onChange,
  onClose,
  width,
  onCommit,
  dock = "inline",
}: RichNotesPanelProps): JSX.Element | null {
  const t = cxPick<RichNotesTexts>(TEXTS, lang);

  const [preview, setPreview] = useState(false);
  const [liveHtml, setLiveHtml] = useState("");
  const [status, setStatus] = useState<{ error: boolean; text: string } | null>(null);

  /* Splitter del panel: ancho recordado por navegador (300–720, tope 55 % del
   * viewport), arrastrable con ratón/táctil y ajustable con teclado. */
  const [panelWidth, setPanelWidth] = useState<number>(() =>
    clampWidth(typeof width === "number" ? width : readStoredWidth(width ?? DEFAULT_WIDTH), maxWidthForViewport()),
  );
  const panelWidthRef = useRef(panelWidth);
  panelWidthRef.current = panelWidth;
  const [maxPanelW, setMaxPanelW] = useState<number>(() => maxWidthForViewport());
  const [resizing, setResizing] = useState(false);
  const resizeDragRef = useRef<{ startX: number; startW: number } | null>(null);
  useEffect(() => {
    try {
      localStorage.setItem(RICHNOTES_W_KEY, String(panelWidth));
    } catch {
      // sin almacenamiento
    }
  }, [panelWidth]);
  useEffect(() => {
    if (typeof width !== "number" || !Number.isFinite(width)) return;
    setPanelWidth(clampWidth(width, maxWidthForViewport()));
  }, [width]);
  useEffect(() => {
    const onWinResize = (): void => {
      const m = maxWidthForViewport();
      setMaxPanelW(m);
      setPanelWidth((w) => clampWidth(w, m));
    };
    window.addEventListener("resize", onWinResize);
    return () => window.removeEventListener("resize", onWinResize);
  }, []);
  useEffect(() => {
    if (!resizing) return undefined;
    const onMove = (ev: PointerEvent): void => {
      const d = resizeDragRef.current;
      if (!d) return;
      setPanelWidth(clampWidth(d.startW + (d.startX - ev.clientX), maxWidthForViewport()));
    };
    const onUp = (): void => {
      resizeDragRef.current = null;
      setResizing(false);
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
    try {
      document.body.classList.add("richnotes-resizing");
    } catch {
      // sin body
    }
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      try {
        document.body.classList.remove("richnotes-resizing");
      } catch {
        // sin body
      }
    };
  }, [resizing]);
  const onResizeDown = (e: ReactPointerEvent<HTMLDivElement>): void => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    e.preventDefault();
    resizeDragRef.current = { startX: e.clientX, startW: panelWidthRef.current };
    setResizing(true);
  };
  const onResizeKey = (e: ReactKeyboardEvent<HTMLDivElement>): void => {
    const step = e.shiftKey ? 48 : 24;
    if (e.key === "ArrowLeft") {
      e.preventDefault();
      setPanelWidth((w) => clampWidth(w + step, maxWidthForViewport()));
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      setPanelWidth((w) => clampWidth(w - step, maxWidthForViewport()));
    } else if (e.key === "Home") {
      e.preventDefault();
      setPanelWidth(clampWidth(DEFAULT_WIDTH, maxWidthForViewport()));
    }
  };
  const resetPanelWidth = (): void => setPanelWidth(clampWidth(DEFAULT_WIDTH, maxWidthForViewport()));

  const panelRef = useRef<HTMLElement | null>(null);
  const editorRef = useRef<HTMLDivElement | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const savedRangeRef = useRef<Range | null>(null);
  const timerRef = useRef<number | null>(null);
  const pendingRef = useRef<string | null>(null);
  const dirtyRef = useRef(false);
  const wasOpenRef = useRef(false);
  const lastTitleRef = useRef(nodeTitle);

  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const onCommitRef = useRef(onCommit);
  onCommitRef.current = onCommit;

  const stats = useMemo(() => richTextStats(liveHtml), [liveHtml]);
  const previewHtml = useMemo(() => (preview ? sanitizeRichHtml(liveHtml) : ""), [preview, liveHtml]);

  /* --- carga / sincronización con el padre ------------------------- */

  useLayoutEffect(() => {
    if (!open) {
      if (wasOpenRef.current) {
        wasOpenRef.current = false;
        if (timerRef.current !== null) {
          window.clearTimeout(timerRef.current);
          timerRef.current = null;
        }
        if (pendingRef.current !== null) {
          const pending = pendingRef.current;
          pendingRef.current = null;
          dirtyRef.current = false;
          onChangeRef.current(pending);
        }
      }
      return;
    }
    const ed = editorRef.current;
    if (!ed) return;
    const incoming = sanitizeRichHtml(valueHtml);
    const incomingSafe = richHasContent(incoming) ? incoming : "";
    const justOpened = !wasOpenRef.current;
    const switchedNode = lastTitleRef.current !== nodeTitle;
    wasOpenRef.current = true;
    lastTitleRef.current = nodeTitle;

    if (justOpened || switchedNode) {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      pendingRef.current = null;
      dirtyRef.current = false;
      savedRangeRef.current = null;
      hydrateEditor(ed, incomingSafe);
      setLiveHtml(incomingSafe);
      setPreview(false);
      setStatus(null);
      return;
    }
    // Cambio externo (p. ej. deshacer del documento): sólo si no hay edición pendiente.
    if (!dirtyRef.current && pendingRef.current === null && incomingSafe !== editableHtml(ed)) {
      savedRangeRef.current = null;
      hydrateEditor(ed, incomingSafe);
      setLiveHtml(incomingSafe);
    }
  }, [open, valueHtml, nodeTitle]);

  /* --- vaciado de pendientes y emisión ----------------------------- */

  const emitPending = useCallback((): void => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    const pending = pendingRef.current;
    if (pending === null) return;
    pendingRef.current = null;
    dirtyRef.current = false;
    onChangeRef.current(pending);
  }, []);

  const requestClose = useCallback((): void => {
    emitPending();
    onCommitRef.current?.();
    onCloseRef.current();
  }, [emitPending]);
  const requestCloseRef = useRef(requestClose);
  requestCloseRef.current = requestClose;

  // Esc cierra el panel (captura en window: no lo roban otros manejadores).
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent): void => {
      if (e.key !== "Escape" || e.defaultPrevented) return;
      const panel = panelRef.current;
      const target = e.target as Node | null;
      if (!panel || !target || !panel.contains(target)) return;
      e.preventDefault();
      e.stopPropagation();
      e.stopImmediatePropagation();
      requestCloseRef.current();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [open]);

  // Al desmontar con cambios pendientes, no se pierden.
  useEffect(() => () => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    if (pendingRef.current !== null) {
      const pending = pendingRef.current;
      pendingRef.current = null;
      onChangeRef.current(pending);
    }
  }, []);

  /* --- selección ---------------------------------------------------- */

  const rememberSelection = useCallback((): void => {
    const ed = editorRef.current;
    const sel = window.getSelection();
    if (!ed || !sel || sel.rangeCount === 0) return;
    const r = sel.getRangeAt(0);
    if (ed.contains(r.commonAncestorContainer)) savedRangeRef.current = r.cloneRange();
  }, []);

  useEffect(() => {
    if (!open) return;
    const onSel = (): void => rememberSelection();
    document.addEventListener("selectionchange", onSel);
    return () => document.removeEventListener("selectionchange", onSel);
  }, [open, rememberSelection]);

  const restoreSelection = useCallback((): void => {
    const ed = editorRef.current;
    if (!ed) return;
    try { ed.focus({ preventScroll: true }); } catch { ed.focus(); }
    const sel = window.getSelection();
    if (!sel) return;
    const saved = savedRangeRef.current;
    if (saved && ed.contains(saved.commonAncestorContainer)) {
      sel.removeAllRanges();
      sel.addRange(saved.cloneRange());
      return;
    }
    if (sel.rangeCount === 0 || !ed.contains(sel.getRangeAt(0).commonAncestorContainer)) {
      const r = document.createRange();
      r.selectNodeContents(ed);
      r.collapse(false);
      sel.removeAllRanges();
      sel.addRange(r);
    }
  }, []);

  /* --- edición: onInput con debounce ------------------------------- */

  const handleInput = useCallback((): void => {
    const ed = editorRef.current;
    if (!ed) return;
    const html = editableHtml(ed);
    setLiveHtml(html);
    setStatus(null);
    pendingRef.current = html;
    dirtyRef.current = true;
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => {
      timerRef.current = null;
      const pending = pendingRef.current;
      if (pending !== null) {
        pendingRef.current = null;
        dirtyRef.current = false;
        onChangeRef.current(pending);
      }
    }, DEBOUNCE_MS);
  }, []);

  /* --- comandos de formato ----------------------------------------- */

  const runCommand = useCallback((cmd: string, value?: string): void => {
    const ed = editorRef.current;
    if (!ed) return;
    restoreSelection();
    try {
      if (typeof document.execCommand === "function") document.execCommand(cmd, false, value);
    } catch {
      // comando no soportado por el WebView: se ignora sin romper
    }
    rememberSelection();
    handleInput();
  }, [restoreSelection, rememberSelection, handleInput]);

  const currentBlockTag = (ed: HTMLElement): string => {
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0) return "";
    let node: Node | null = sel.getRangeAt(0).startContainer;
    if (node.nodeType === Node.TEXT_NODE) node = node.parentNode;
    const el = node instanceof HTMLElement ? node : null;
    if (!el || !ed.contains(el)) return "";
    const block = el.closest("h2, h3, blockquote, pre, p, li, div");
    if (!block || !ed.contains(block) || block === ed) return "";
    return block.tagName.toLowerCase();
  };

  const toggleBlock = useCallback((tag: "h2" | "h3" | "blockquote" | "pre"): void => {
    const ed = editorRef.current;
    if (!ed) return;
    restoreSelection();
    const cur = currentBlockTag(ed);
    const next = cur === tag ? "p" : tag;
    try {
      if (typeof document.execCommand === "function") document.execCommand("formatBlock", false, next);
    } catch {
      // sin formatBlock: se ignora
    }
    rememberSelection();
    handleInput();
  }, [restoreSelection, rememberSelection, handleInput]);

  /* --- inserción de nodos en el cursor ----------------------------- */

  const insertNodeAtCaret = useCallback((node: Node, trailing: string): void => {
    const ed = editorRef.current;
    if (!ed) return;
    restoreSelection();
    const sel = window.getSelection();
    let range: Range;
    if (sel && sel.rangeCount > 0 && ed.contains(sel.getRangeAt(0).commonAncestorContainer)) {
      range = sel.getRangeAt(0);
    } else {
      range = document.createRange();
      range.selectNodeContents(ed);
      range.collapse(false);
    }
    range.deleteContents();
    range.insertNode(node);
    let caretNode: Node = node;
    let caretOffset = 0;
    if (trailing) {
      const after = document.createTextNode(trailing);
      if (node.parentNode) node.parentNode.insertBefore(after, node.nextSibling);
      caretNode = after;
      caretOffset = trailing.length;
    } else if (node.parentNode) {
      const afterRange = document.createRange();
      afterRange.setStartAfter(node);
      afterRange.collapse(true);
      caretNode = afterRange.startContainer;
      caretOffset = afterRange.startOffset;
    }
    const r2 = document.createRange();
    try {
      r2.setStart(caretNode, caretOffset);
      r2.collapse(true);
    } catch {
      r2.selectNodeContents(ed);
      r2.collapse(false);
    }
    if (sel) {
      sel.removeAllRanges();
      sel.addRange(r2);
    }
    savedRangeRef.current = r2.cloneRange();
  }, [restoreSelection]);

  const insertChecklist = useCallback((): void => {
    const ed = editorRef.current;
    if (!ed) return;
    restoreSelection();
    const input = document.createElement("input");
    input.type = "checkbox";
    input.setAttribute("contenteditable", "false");
    input.removeAttribute("disabled");
    insertNodeAtCaret(input, "\u00A0");
    handleInput();
  }, [restoreSelection, insertNodeAtCaret, handleInput]);

  const insertLink = useCallback((): void => {
    const ed = editorRef.current;
    if (!ed) return;
    rememberSelection();
    restoreSelection();
    let raw: string | null = null;
    try {
      raw = window.prompt(t.linkPrompt, t.linkDefault);
    } catch {
      raw = null;
    }
    if (raw === null) {
      restoreSelection();
      return;
    }
    let url = raw.trim();
    if (!url) {
      restoreSelection();
      return;
    }
    if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(url)) url = `mailto:${url}`;
    else if (!/^[a-z][a-z0-9+.-]*:/i.test(url)) url = `https://${url}`;
    if (!isSafeRichHref(url)) {
      setStatus({ error: true, text: t.linkInvalid });
      restoreSelection();
      return;
    }
    restoreSelection();
    const sel = window.getSelection();
    const hasSelection = !!sel && sel.rangeCount > 0 && !sel.getRangeAt(0).collapsed
      && ed.contains(sel.getRangeAt(0).commonAncestorContainer);
    if (hasSelection) {
      try {
        if (typeof document.execCommand === "function") document.execCommand("createLink", false, url);
      } catch {
        // sin createLink: se ignora
      }
    } else {
      const a = document.createElement("a");
      a.href = url;
      a.textContent = url;
      insertNodeAtCaret(a, "");
    }
    rememberSelection();
    handleInput();
  }, [t, restoreSelection, rememberSelection, insertNodeAtCaret, handleInput]);

  const insertImage = useCallback((dataUrl: string): void => {
    if (!isSafeRichImageSrc(dataUrl)) {
      setStatus({ error: true, text: t.imageInvalid });
      return;
    }
    if (dataUrl.length > MAX_IMAGE_DATA_URL) {
      setStatus({ error: true, text: t.imageTooBig });
      return;
    }
    const img = document.createElement("img");
    img.src = dataUrl;
    img.alt = "";
    insertNodeAtCaret(img, "");
    handleInput();
  }, [t, insertNodeAtCaret, handleInput]);

  const readImageFile = useCallback((file: File): void => {
    if (!file || !/^image\//i.test(file.type)) {
      setStatus({ error: true, text: t.imageInvalid });
      return;
    }
    if (file.size > MAX_IMAGE_FILE_BYTES) {
      setStatus({ error: true, text: t.imageTooBig });
      return;
    }
    try {
      const reader = new FileReader();
      reader.onload = () => {
        const result = typeof reader.result === "string" ? reader.result : "";
        if (result) insertImage(result);
        else setStatus({ error: true, text: t.imageReadError });
      };
      reader.onerror = () => setStatus({ error: true, text: t.imageReadError });
      reader.readAsDataURL(file);
    } catch {
      setStatus({ error: true, text: t.imageReadError });
    }
  }, [t, insertImage]);

  /* --- manejadores del editor -------------------------------------- */

  const preventBlur = useCallback((e: ReactMouseEvent): void => {
    e.preventDefault();
  }, []);

  const handleEditorClick = useCallback((e: ReactMouseEvent<HTMLDivElement>): void => {
    const target = e.target as HTMLElement | null;
    if (!target) return;
    if (target instanceof HTMLInputElement && target.type === "checkbox") {
      // El navegador ya alternó `checked`: se refleja en el atributo y se emite.
      if (target.checked) target.setAttribute("checked", "");
      else target.removeAttribute("checked");
      handleInput();
      return;
    }
    const anchor = target.closest("a");
    if (anchor) {
      e.preventDefault();
      if (e.ctrlKey || e.metaKey) {
        const href = anchor.getAttribute("href") ?? "";
        if (isSafeRichHref(href)) window.open(href, "_blank", "noopener,noreferrer");
      }
    }
  }, [handleInput]);

  const handleEditorKeyDown = useCallback((e: ReactKeyboardEvent<HTMLDivElement>): void => {
    if (e.nativeEvent.isComposing) return;
    const mod = e.ctrlKey || e.metaKey;
    if (!mod || e.altKey) return;
    const key = e.key.toLowerCase();
    if (key === "b") {
      e.preventDefault();
      e.stopPropagation();
      runCommand("bold");
    } else if (key === "i") {
      e.preventDefault();
      e.stopPropagation();
      runCommand("italic");
    } else if (key === "u") {
      e.preventDefault();
      e.stopPropagation();
      runCommand("underline");
    }
  }, [runCommand]);

  const handlePaste = useCallback((e: ReactClipboardEvent<HTMLDivElement>): void => {
    const cd = e.clipboardData;
    if (!cd) return;
    const files = cd.files ? Array.from(cd.files) : [];
    const imageFile = files.find((f) => /^image\//i.test(f.type));
    if (imageFile) {
      e.preventDefault();
      rememberSelection();
      readImageFile(imageFile);
      return;
    }
    const text = cd.getData("text/plain") || "";
    const trimmed = text.trim();
    if (/^data:image\/[a-z0-9.+-]+;base64,/i.test(trimmed)) {
      e.preventDefault();
      rememberSelection();
      insertImage(trimmed);
      return;
    }
    const html = cd.getData("text/html");
    if (html) {
      e.preventDefault();
      rememberSelection();
      restoreSelection();
      const safe = sanitizeRichHtml(html);
      if (safe) {
        try {
          if (typeof document.execCommand === "function") document.execCommand("insertHTML", false, safe);
        } catch {
          // sin insertHTML: se ignora
        }
        hydrateCheckboxes(editorRef.current);
        handleInput();
      }
    }
  }, [readImageFile, insertImage, rememberSelection, restoreSelection, handleInput]);

  const handleFileChange = useCallback((e: ReactChangeEvent<HTMLInputElement>): void => {
    const file = e.target.files && e.target.files[0];
    e.target.value = "";
    if (file) {
      rememberSelection();
      readImageFile(file);
    }
  }, [rememberSelection, readImageFile]);

  const openImagePicker = useCallback((): void => {
    rememberSelection();
    fileRef.current?.click();
  }, [rememberSelection]);

  const togglePreview = useCallback((): void => {
    if (preview) {
      setPreview(false);
      window.setTimeout(() => restoreSelection(), 0);
    } else {
      emitPending();
      setPreview(true);
    }
  }, [preview, emitPending, restoreSelection]);

  /* --- render ------------------------------------------------------- */

  if (!open) return null;

  const style = { "--richnotes-w": `${clampWidth(panelWidth, maxPanelW)}px` } as CSSProperties;
  const title = nodeTitle.trim() || t.untitled;

  const toolButton = (
    id: string,
    label: string,
    glyph: string,
    onClick: () => void,
    extra?: { glyphClass?: string; icon?: "link" | "image" | "undo" | "redo"; pressed?: boolean },
  ): JSX.Element => (
    <button
      type="button"
      className={`richnotes-tool${extra?.pressed ? " is-on" : ""}`}
      data-testid={`richnotes-${id}`}
      aria-label={label}
      title={label}
      onMouseDown={preventBlur}
      onClick={onClick}
    >
      {extra?.icon ? (
        <Icon name={extra.icon} size={17} />
      ) : (
        <span className={`richnotes-glyph${extra?.glyphClass ? ` ${extra.glyphClass}` : ""}`} aria-hidden="true">{glyph}</span>
      )}
    </button>
  );

  return (
    <aside
      ref={panelRef}
      className={`richnotes-panel${dock === "fixed" ? " is-fixed" : ""}${resizing ? " is-resizing" : ""}`}
      data-testid="richnotes-panel"
      data-dock={dock}
      role="complementary"
      aria-label={t.panelAria}
      style={style}
    >
      <div
        className="richnotes-resizer"
        data-testid="richnotes-resizer"
        role="separator"
        aria-orientation="vertical"
        aria-label={t.resizeAria}
        title={t.resizeTitle}
        aria-valuemin={MIN_WIDTH}
        aria-valuemax={maxPanelW}
        aria-valuenow={clampWidth(panelWidth, maxPanelW)}
        tabIndex={0}
        onPointerDown={onResizeDown}
        onDoubleClick={resetPanelWidth}
        onKeyDown={onResizeKey}
      />
      <header className="richnotes-head" data-testid="richnotes-head">
        <div className="richnotes-titles">
          <span className="richnotes-kicker">{t.kicker}</span>
          <h2 className="richnotes-title" data-testid="richnotes-title" title={title}>{title}</h2>
        </div>
        <div className="richnotes-head-actions">
          <button
            type="button"
            className={`richnotes-btn richnotes-preview-toggle${preview ? " is-on" : ""}`}
            data-testid="richnotes-preview-toggle"
            aria-pressed={preview}
            title={preview ? t.editTitle : t.previewTitle}
            onMouseDown={preventBlur}
            onClick={togglePreview}
          >
            <Icon name="markdown" size={16} />
            <span>{preview ? t.edit : t.preview}</span>
          </button>
          <button
            type="button"
            className="richnotes-btn richnotes-done"
            data-testid="richnotes-done"
            title={t.done}
            onMouseDown={preventBlur}
            onClick={requestClose}
          >
            <Icon name="check" size={16} />
            <span>{t.done}</span>
          </button>
          <button
            type="button"
            className="richnotes-iconbtn"
            data-testid="richnotes-close"
            aria-label={t.close}
            title={`${t.close} (Esc)`}
            onMouseDown={preventBlur}
            onClick={requestClose}
          >
            <Icon name="close" size={16} />
          </button>
        </div>
      </header>

      <div
        className="richnotes-toolbar"
        data-testid="richnotes-toolbar"
        role="toolbar"
        aria-label={t.toolbarAria}
        aria-controls="richnotes-editor"
        aria-hidden={preview || undefined}
      >
        <div className="richnotes-toolgroup">
          {toolButton("undo", t.undo, "", () => runCommand("undo"), { icon: "undo" })}
          {toolButton("redo", t.redo, "", () => runCommand("redo"), { icon: "redo" })}
        </div>
        <span className="richnotes-toolsep" aria-hidden="true" />
        <div className="richnotes-toolgroup">
          {toolButton("bold", t.bold, "B", () => runCommand("bold"), { glyphClass: "richnotes-glyph-b" })}
          {toolButton("italic", t.italic, "I", () => runCommand("italic"), { glyphClass: "richnotes-glyph-i" })}
          {toolButton("underline", t.underline, "U", () => runCommand("underline"), { glyphClass: "richnotes-glyph-u" })}
          {toolButton("strike", t.strike, "S", () => runCommand("strikeThrough"), { glyphClass: "richnotes-glyph-s" })}
        </div>
        <span className="richnotes-toolsep" aria-hidden="true" />
        <div className="richnotes-toolgroup">
          {toolButton("h2", t.h2, "H2", () => toggleBlock("h2"))}
          {toolButton("h3", t.h3, "H3", () => toggleBlock("h3"))}
        </div>
        <span className="richnotes-toolsep" aria-hidden="true" />
        <div className="richnotes-toolgroup">
          {toolButton("ul", t.ul, "•", () => runCommand("insertUnorderedList"), { glyphClass: "richnotes-glyph-list" })}
          {toolButton("ol", t.ol, "1.", () => runCommand("insertOrderedList"), { glyphClass: "richnotes-glyph-ol" })}
          {toolButton("checklist", t.checklist, "☑", insertChecklist, { glyphClass: "richnotes-glyph-check" })}
        </div>
        <span className="richnotes-toolsep" aria-hidden="true" />
        <div className="richnotes-toolgroup">
          {toolButton("quote", t.quote, "❝", () => toggleBlock("blockquote"))}
          {toolButton("code", t.code, "</>", () => toggleBlock("pre"), { glyphClass: "richnotes-glyph-code" })}
        </div>
        <span className="richnotes-toolsep" aria-hidden="true" />
        <div className="richnotes-toolgroup">
          {toolButton("link", t.link, "", insertLink, { icon: "link" })}
          {toolButton("image", t.image, "", openImagePicker, { icon: "image" })}
        </div>
      </div>

      <div className="richnotes-body" data-testid="richnotes-body">
        <div
          ref={editorRef}
          id="richnotes-editor"
          className="richnotes-editor richnotes-prose"
          data-testid="richnotes-editor"
          contentEditable={!preview}
          suppressContentEditableWarning
          role="textbox"
          aria-multiline="true"
          aria-label={t.editorAria}
          aria-hidden={preview || undefined}
          spellCheck
          data-placeholder={t.placeholder}
          hidden={preview}
          onInput={handleInput}
          onKeyDown={handleEditorKeyDown}
          onClick={handleEditorClick}
          onPaste={handlePaste}
          onBlur={rememberSelection}
          onKeyUp={rememberSelection}
          onMouseUp={rememberSelection}
        />
        {preview ? (
          <div
            className="richnotes-preview richnotes-prose"
            data-testid="richnotes-preview"
            role="document"
            aria-label={t.previewAria}
            tabIndex={0}
          >
            {previewHtml ? (
              <div dangerouslySetInnerHTML={{ __html: previewHtml }} />
            ) : (
              <p className="richnotes-preview-empty">{t.previewEmpty}</p>
            )}
          </div>
        ) : null}
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          className="richnotes-file"
          data-testid="richnotes-image-file"
          tabIndex={-1}
          aria-hidden="true"
          onChange={handleFileChange}
        />
      </div>

      <footer className="richnotes-foot" data-testid="richnotes-footer">
        <span className="richnotes-count" data-testid="richnotes-count" aria-live="polite">
          {t.words(stats.words)} · {t.chars(stats.chars)}
        </span>
        <span
          className={`richnotes-status${status?.error ? " is-error" : ""}`}
          data-testid="richnotes-status"
          role="status"
          aria-live="polite"
        >
          {status ? status.text : t.hint}
        </span>
      </footer>
    </aside>
  );
}

