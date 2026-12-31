/** Iconos SVG en línea (arsenal mínimo, sin dependencias externas).
 *
 * A color: cada icono puede teñir sus trazos secundarios con los acentos neón/
 * dorado de `ICON_ACCENTS` (variables CSS `--ic-a`, `--ic-b`, `--ic-c` que se
 * aplican con las clases `.ic-a`, `.ic-b`, `.ic-c` y sus rellenos `.ic-fa`,
 * `.ic-fb`, `.ic-fc`). El trazo principal sigue siendo `currentColor`, así los
 * iconos heredan el color del botón (y su estado activo/deshabilitado).
 */
import type { CSSProperties } from "react";

export type IconName =
  | "plus"
  | "minus"
  | "child"
  | "sibling"
  | "pencil"
  | "copy"
  | "trash"
  | "collapse"
  | "expand"
  | "close"
  | "undo"
  | "redo"
  | "outline"
  | "inspector"
  | "present"
  | "filePlus"
  | "folder"
  | "save"
  | "download"
  | "chevronDown"
  | "chevronLeft"
  | "chevronRight"
  | "fit"
  | "markdown"
  | "map"
  | "theme"
  | "menu"
  | "search"
  | "external"
  | "pin"
  | "image"
  | "link"
  | "layout"
  | "template"
  | "task"
  | "palette"
  | "filter"
  | "check"
  | "dice"
  | "sparkles"
  | "film"
  | "user"
  | "tag"
  | "checklist"
  | "table"
  | "chart"
  | "calendar"
  | "wallet"
  | "scale"
  | "code"
  | "globe"
  | "lock"
  | "unlock"
  | "mic"
  | "paperclip"
  | "target"
  | "eye"
  | "fullscreen"
  | "fullscreenExit";

const PATHS: Record<IconName, JSX.Element> = {
  plus: (
    <>
      <path d="M12 5v14" />
      <path d="M5 12h14" className="ic-a" />
    </>
  ),
  minus: <path d="M5 12h14" className="ic-a" />,
  child: (
    <>
      <path d="M6 4v9a4 4 0 0 0 4 4h4" />
      <path d="M14 13l4 4-4 4" className="ic-a" />
    </>
  ),
  sibling: (
    <>
      <path d="M4 12h15" />
      <path d="M14 7l5 5-5 5" className="ic-a" />
    </>
  ),
  pencil: (
    <>
      <path d="M4 20l4.4-1 10.1-10.1a2.1 2.1 0 0 0-3-3L5.4 16z" />
      <path d="M13.6 7.8l3 3" className="ic-a" />
    </>
  ),
  copy: (
    <>
      <rect x="9" y="9" width="11" height="11" rx="2" className="ic-a" />
      <path d="M5 15V6a2 2 0 0 1 2-2h9" />
    </>
  ),
  trash: (
    <>
      <path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13" />
      <path d="M10 11v6M14 11v6" className="ic-a" />
    </>
  ),
  collapse: <path d="M6 15l6-6 6 6" className="ic-a" />,
  expand: <path d="M6 9l6 6 6-6" className="ic-a" />,
  close: <path d="M6 6l12 12M18 6L6 18" />,
  undo: (
    <>
      <path d="M9 14L4 9l5-5" />
      <path d="M4 9h10a6 6 0 0 1 0 12h-3" />
      <path d="M4 9h10" className="ic-a" />
    </>
  ),
  redo: (
    <>
      <path d="M15 14l5-5-5-5" />
      <path d="M20 9H10a6 6 0 0 0 0 12h3" />
      <path d="M20 9H10" className="ic-a" />
    </>
  ),
  outline: (
    <>
      <rect x="3" y="4" width="18" height="16" rx="2" />
      <path d="M9 4v16" />
      <path d="M5.4 9h1.2M5.4 13h1.2" className="ic-a" />
    </>
  ),
  inspector: (
    <>
      <rect x="3" y="4" width="18" height="16" rx="2" />
      <path d="M15 4v16" />
      <path d="M17.2 9h1.2M17.2 13h1.2" className="ic-a" />
    </>
  ),
  present: <path d="M8 5l11 7-11 7z" fill="var(--ic-a, currentColor)" stroke="none" />,
  filePlus: (
    <>
      <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" />
      <path d="M14 3v5h5" />
      <path d="M12 11v6M9 14h6" className="ic-a" />
    </>
  ),
  folder: (
    <>
      <path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
      <path d="M3 11h18" className="ic-a" />
    </>
  ),
  save: (
    <>
      <path d="M5 3h11l3 3v13a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z" />
      <path d="M8 3v5h7V3" />
      <rect x="7" y="13" width="10" height="6" rx="1" className="ic-a" />
    </>
  ),
  download: (
    <>
      <path d="M12 4v11" />
      <path d="M7 11l5 5 5-5" className="ic-a" />
      <path d="M4 20h16" />
    </>
  ),
  chevronDown: <path d="M6 9l6 6 6-6" className="ic-a" />,
  chevronLeft: <path d="M15 6l-6 6 6 6" className="ic-a" />,
  chevronRight: <path d="M9 6l6 6-6 6" className="ic-a" />,
  fit: (
    <>
      <path d="M12 3.5V8M12 20.5V16M3.5 12H8M20.5 12H16" />
      <path d="M9.6 5.9L12 8.3l2.4-2.4M9.6 18.1L12 15.7l2.4 2.4M5.9 9.6L8.3 12l-2.4 2.4M18.1 9.6L15.7 12l2.4 2.4" className="ic-a" />
    </>
  ),
  markdown: (
    <>
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <path d="M6 15V9l3 3 3-3v6" />
      <path d="M17 9v6M14.5 13l2.5 2.5 2.5-2.5" className="ic-a" />
    </>
  ),
  map: (
    <>
      <path d="M4 6l5-2 6 2 5-2v14l-5 2-6-2-5 2z" />
      <path d="M9 4v14M15 6v14" />
      <path d="M4 6l5-2 6 2" className="ic-a" />
    </>
  ),
  theme: (
    <>
      <circle cx="12" cy="12" r="9" />
      <circle cx="8.8" cy="10" r="1.3" className="ic-fa" stroke="none" />
      <circle cx="13.8" cy="8.4" r="1.3" className="ic-fb" stroke="none" />
      <circle cx="15.4" cy="13.2" r="1.3" className="ic-fc" stroke="none" />
    </>
  ),
  menu: <path d="M4 7h16M4 12h16M4 17h16" />,
  search: (
    <>
      <circle cx="11" cy="11" r="6.5" />
      <path d="M16 16l4.5 4.5" className="ic-a" />
      <path d="M8.4 11a2.6 2.6 0 0 1 2.6-2.6" className="ic-b" />
    </>
  ),
  external: (
    <>
      <path d="M14 4h6v6" className="ic-a" />
      <path d="M20 4l-9 9" className="ic-a" />
      <path d="M19 14v4a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h4" />
    </>
  ),
  pin: (
    <>
      <path d="M9 4h6l-1 5 3 3v2H7v-2l3-3z" />
      <path d="M12 14v6" className="ic-a" />
    </>
  ),
  image: (
    <>
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <circle cx="8.5" cy="10" r="1.6" className="ic-fa" stroke="none" />
      <path d="M21 16l-5-5-7 7" className="ic-a" />
    </>
  ),
  film: (
    <>
      <rect x="3" y="5" width="18" height="14" rx="2.4" />
      <path d="M7 5v14M17 5v14M3 9.5h4M3 14.5h4M17 9.5h4M17 14.5h4" className="ic-a" />
      <path d="M10.2 9.4l4.2 2.6-4.2 2.6z" className="ic-fb" stroke="none" />
    </>
  ),
  link: (
    <>
      <path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1.2 1.2" />
      <path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1.2-1.2" className="ic-a" />
    </>
  ),
  layout: (
    <>
      <rect x="9" y="3" width="6" height="5" rx="1.4" className="ic-a" />
      <rect x="3" y="16" width="6" height="5" rx="1.4" className="ic-b" />
      <rect x="15" y="16" width="6" height="5" rx="1.4" />
      <path d="M12 8v4M6 16v-2a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v2" />
    </>
  ),
  template: (
    <>
      <rect x="3" y="4" width="18" height="16" rx="2" />
      <path d="M3 9h18M9 9v11" />
      <path d="M3 9h18" className="ic-a" />
    </>
  ),
  task: (
    <>
      <rect x="4" y="4" width="16" height="16" rx="3" />
      <path d="M8.2 12.4l2.6 2.6 5-5.4" className="ic-a" />
    </>
  ),
  palette: (
    <>
      <path d="M12 3a9 9 0 1 0 0 18c1.4 0 2-.9 2-1.9 0-1.4-1-1.9-1-3.1 0-1 .8-1.8 1.9-1.8H17a4 4 0 0 0 4-4.2A9 9 0 0 0 12 3z" />
      <circle cx="7.6" cy="11" r="1.3" className="ic-fa" stroke="none" />
      <circle cx="10.4" cy="7.4" r="1.3" className="ic-fb" stroke="none" />
      <circle cx="15" cy="7.8" r="1.3" className="ic-fc" stroke="none" />
    </>
  ),
  filter: <path d="M4 5h16l-6 7.4V19l-4 1.5v-8.1z" className="ic-a" />,
  check: <path d="M5 12.6l4.4 4.4L19 7.4" className="ic-a" />,
  dice: (
    <>
      <rect x="4" y="4" width="16" height="16" rx="4" />
      <circle cx="9" cy="9" r="1.4" className="ic-fa" stroke="none" />
      <circle cx="15" cy="15" r="1.4" className="ic-fa" stroke="none" />
      <circle cx="15" cy="9" r="1.4" className="ic-fb" stroke="none" />
      <circle cx="9" cy="15" r="1.4" className="ic-fb" stroke="none" />
    </>
  ),
  sparkles: (
    <>
      <path d="M11 3l1.9 5.1L18 10l-5.1 1.9L11 17l-1.9-5.1L4 10l5.1-1.9z" className="ic-fa" />
      <path d="M18.4 14.2l.9 2.1 2.1.9-2.1.9-.9 2.1-.9-2.1-2.1-.9 2.1-.9z" className="ic-fb" />
      <path d="M5 2.8l.6 1.4 1.4.6-1.4.6L5 6.8l-.6-1.4L3 4.8l1.4-.6z" className="ic-fc" />
    </>
  ),
  user: (
    <>
      <circle cx="12" cy="8" r="4" />
      <path d="M4.5 20a7.5 7.5 0 0 1 15 0" className="ic-a" />
    </>
  ),
  tag: (
    <>
      <path d="M3.5 12.2V4.5h7.7l9.3 9.3-7.7 7.7z" />
      <circle cx="8" cy="8.8" r="1.5" className="ic-fa" stroke="none" />
    </>
  ),
  checklist: (
    <>
      <path d="M4 7l1.8 1.8L9 5.6" className="ic-a" />
      <path d="M4 16l1.8 1.8L9 14.6" className="ic-a" />
      <path d="M12 7h8M12 12h8M12 17h8" />
    </>
  ),
  table: (
    <>
      <rect x="3" y="4" width="18" height="16" rx="2" />
      <path d="M3 9h18M3 14.5h18M9 4v16M15 4v16" className="ic-a" />
    </>
  ),
  chart: (
    <>
      <path d="M4 20h16" />
      <rect x="5.5" y="12" width="3.2" height="8" rx="1" className="ic-a" />
      <rect x="10.4" y="8" width="3.2" height="12" rx="1" className="ic-b" />
      <rect x="15.3" y="4.5" width="3.2" height="15.5" rx="1" />
    </>
  ),
  calendar: (
    <>
      <rect x="3.5" y="5" width="17" height="15" rx="2" />
      <path d="M3.5 10h17M8 3v4M16 3v4" />
      <path d="M8 14h2.2M13.8 14H16" className="ic-a" />
    </>
  ),
  wallet: (
    <>
      <path d="M4 7.5A2.5 2.5 0 0 1 6.5 5H17a2 2 0 0 1 2 2v1" />
      <rect x="3.5" y="8" width="17" height="11" rx="2.2" />
      <path d="M15.5 13.5h3" className="ic-a" />
      <circle cx="14.8" cy="13.5" r="1.4" className="ic-fb" stroke="none" />
    </>
  ),
  scale: (
    <>
      <path d="M12 4v16M7 20h10M5 7h14" />
      <path d="M5 7l-2.4 5a2.6 2.6 0 0 0 4.8 0z" className="ic-a" />
      <path d="M19 7l-2.4 5a2.6 2.6 0 0 0 4.8 0z" className="ic-b" />
    </>
  ),
  code: (
    <>
      <path d="M8.5 7L3.5 12l5 5" className="ic-a" />
      <path d="M15.5 7l5 5-5 5" className="ic-b" />
      <path d="M13.4 4.5l-2.8 15" />
    </>
  ),
  globe: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M3.5 12h17M12 3.5c2.6 2.4 3.9 5.3 3.9 8.5s-1.3 6.1-3.9 8.5c-2.6-2.4-3.9-5.3-3.9-8.5S9.4 5.9 12 3.5z" className="ic-a" />
    </>
  ),
  lock: (
    <>
      <rect x="5" y="11" width="14" height="9" rx="2" />
      <path d="M8 11V8a4 4 0 0 1 8 0v3" className="ic-a" />
    </>
  ),
  unlock: (
    <>
      <rect x="5" y="11" width="14" height="9" rx="2" />
      <path d="M8 11V8a4 4 0 0 1 7.5-2" className="ic-a" />
    </>
  ),
  mic: (
    <>
      <rect x="9" y="3.5" width="6" height="10.5" rx="3" />
      <path d="M5.8 11.5a6.2 6.2 0 0 0 12.4 0M12 17.7V21M9 21h6" className="ic-a" />
    </>
  ),
  paperclip: (
    <>
      <path d="M20 11.5l-8.2 8.2a5 5 0 0 1-7.1-7.1l8.5-8.5a3.4 3.4 0 0 1 4.8 4.8l-8.4 8.4a1.8 1.8 0 0 1-2.6-2.6l7.6-7.6" />
      <path d="M14.5 6.6l3.6 3.6" className="ic-a" />
    </>
  ),
  target: (
    <>
      <circle cx="12" cy="12" r="6.6" />
      <circle cx="12" cy="12" r="2" className="ic-fa" stroke="none" />
      <path d="M12 2.4v3M12 18.6v3M2.4 12h3M18.6 12h3" className="ic-a" />
    </>
  ),
  eye: (
    <>
      <path d="M2.6 12s3.4-6.2 9.4-6.2S21.4 12 21.4 12s-3.4 6.2-9.4 6.2S2.6 12 2.6 12z" />
      <circle cx="12" cy="12" r="2.8" className="ic-a" />
    </>
  ),
  fullscreen: (
    <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" className="ic-a" />
  ),
  fullscreenExit: (
    <path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5" className="ic-a" />
  ),
};

/** Acentos por icono: `a` neón/dorado principal, `b` secundario, `c` chispa. */
const ICON_ACCENTS: Partial<Record<IconName, { a: string; b?: string; c?: string }>> = {
  plus: { a: "#2ef2ff", b: "#ff6ec7" },
  minus: { a: "#2ef2ff" },
  child: { a: "#2ef2ff", b: "#ff6ec7" },
  sibling: { a: "#3dffb0", b: "#ffd27a" },
  pencil: { a: "#ffd27a", b: "#ff6ec7" },
  copy: { a: "#ffd27a", b: "#2ef2ff" },
  trash: { a: "#fb7185", b: "#ffb224" },
  collapse: { a: "#2ef2ff" },
  expand: { a: "#3dffb0" },
  undo: { a: "#2ef2ff", b: "#ffd27a" },
  redo: { a: "#ff6ec7", b: "#ffd27a" },
  outline: { a: "#2ef2ff", b: "#ffd27a" },
  inspector: { a: "#ffd27a", b: "#2ef2ff" },
  present: { a: "#ffd27a", b: "#ff6ec7" },
  filePlus: { a: "#2ef2ff", b: "#ff6ec7" },
  folder: { a: "#ffd27a", b: "#2ef2ff" },
  save: { a: "#2ef2ff", b: "#ffd27a" },
  download: { a: "#3dffb0", b: "#ffd27a" },
  chevronDown: { a: "#2ef2ff" },
  chevronLeft: { a: "#2ef2ff" },
  chevronRight: { a: "#2ef2ff" },
  fit: { a: "#2ef2ff", b: "#ffd27a" },
  markdown: { a: "#ffd27a", b: "#2ef2ff" },
  map: { a: "#ffd27a", b: "#3dffb0" },
  theme: { a: "#ff6ec7", b: "#2ef2ff", c: "#ffd27a" },
  search: { a: "#2ef2ff", b: "#ffd27a" },
  external: { a: "#2ef2ff", b: "#ffd27a" },
  pin: { a: "#fb7185", b: "#ffd27a" },
  image: { a: "#3dffb0", b: "#ffd27a" },
  link: { a: "#2ef2ff", b: "#ffd27a" },
  layout: { a: "#2ef2ff", b: "#ff6ec7" },
  template: { a: "#ffd27a", b: "#2ef2ff" },
  task: { a: "#3dffb0", b: "#ffd27a" },
  palette: { a: "#ff6ec7", b: "#2ef2ff", c: "#ffd27a" },
  filter: { a: "#ffd27a", b: "#2ef2ff" },
  check: { a: "#3dffb0" },
  dice: { a: "#ffd27a", b: "#ff6ec7" },
  sparkles: { a: "#ffd27a", b: "#ff6ec7", c: "#2ef2ff" },
  film: { a: "#2ef2ff", b: "#ff6ec7" },
  user: { a: "#ffd27a", b: "#2ef2ff" },
  tag: { a: "#2ef2ff", b: "#ffd27a" },
  checklist: { a: "#3dffb0", b: "#ffd27a" },
  table: { a: "#2ef2ff", b: "#ffd27a" },
  chart: { a: "#3dffb0", b: "#ff6ec7" },
  calendar: { a: "#ff6ec7", b: "#ffd27a" },
  wallet: { a: "#ffd27a", b: "#ff6ec7" },
  scale: { a: "#2ef2ff", b: "#ff6ec7" },
  code: { a: "#2ef2ff", b: "#3dffb0" },
  globe: { a: "#3dffb0", b: "#ffd27a" },
  lock: { a: "#a78bfa" },
  unlock: { a: "#3dffb0" },
  mic: { a: "#ff6ec7", b: "#ffd27a" },
  paperclip: { a: "#ffd27a", b: "#2ef2ff" },
  target: { a: "#2ef2ff", b: "#ffd27a" },
  eye: { a: "#ffd27a", b: "#2ef2ff" },
  fullscreen: { a: "#2ef2ff" },
  fullscreenExit: { a: "#ffd27a" },
};

export function Icon({ name, size = 18 }: { name: IconName; size?: number }): JSX.Element {
  const acc = ICON_ACCENTS[name];
  const style = acc
    ? ({
        "--ic-a": acc.a,
        ...(acc.b ? { "--ic-b": acc.b } : {}),
        ...(acc.c ? { "--ic-c": acc.c } : {}),
      } as CSSProperties)
    : undefined;
  return (
    <svg
      className={`icon icon-${name}`}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      style={style}
    >
      {PATHS[name]}
    </svg>
  );
}

/**
 * Marca de familia Tropikal Enramada: hoja/brote dorado sobre oscuro con los
 * acentos del tema Studio por defecto (Neón caramelo: rosa `--accent` y cian
 * `--accent-2`); el fondo es el degradado candy (#22173d → #0c0716).
 */
export function BrandMark({ size = 26 }: { size?: number }): JSX.Element {
  return (
    <svg
      className="brand-mark"
      width={size}
      height={size}
      viewBox="0 0 32 32"
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <linearGradient id="enramada-brand-bg" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#22173d" />
          <stop offset="1" stopColor="#0c0716" />
        </linearGradient>
      </defs>
      <rect width="32" height="32" rx="7.5" fill="url(#enramada-brand-bg)" />
      <rect
        x="1.2"
        y="1.2"
        width="29.6"
        height="29.6"
        rx="6.6"
        fill="none"
        stroke="var(--accent-2, #61e8ff)"
        strokeOpacity="0.4"
        strokeWidth="0.8"
      />
      <circle cx="15" cy="16.6" r="8.6" fill="none" stroke="var(--accent, #ff6ec7)" strokeWidth="2.3" />
      <circle cx="15" cy="16.6" r="4.9" fill="none" stroke="var(--accent-2, #61e8ff)" strokeWidth="1.8" />
      <circle cx="15" cy="16.6" r="1.9" fill="#ffd27a" />
      <path d="M21.6 10.2l2.6-2.4" stroke="#ffd27a" strokeWidth="1.5" strokeLinecap="round" />
      <ellipse cx="25.4" cy="6.6" rx="4.1" ry="2.1" fill="#ffd27a" transform="rotate(-45 25.4 6.6)" />
      <path d="M23.3 8.7l3.9-3.9" stroke="#0c0716" strokeWidth="0.7" strokeLinecap="round" opacity="0.55" />
    </svg>
  );
}
