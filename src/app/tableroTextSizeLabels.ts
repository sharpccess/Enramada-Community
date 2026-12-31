import type { Locale } from "../i18n/locales";
import { normalizeLocale } from "../i18n/locales";

/**
 * Etiquetas nativas del control «Tamaño de texto» de los ítems del Tablero
 * analítico (`TableroBlock`). Sin caída a inglés: los 11 idiomas tienen
 * registro completo obligatorio.
 */
export interface TableroTextSizeLabels {
  /** Título del grupo «Tamaño de texto» (etiqueta visible y aria-label). */
  groupLabel: string;
  /** Etiqueta visible del botón reducir («A−» en todos los idiomas). */
  dec: string;
  /** Etiqueta visible del botón aumentar («A+» en todos los idiomas). */
  inc: string;
  /** Texto accesible del botón reducir. */
  decAria: string;
  /** Texto accesible del botón aumentar. */
  incAria: string;
  /** Texto corto del botón Auto (máximo 10 caracteres). */
  auto: string;
  /** Tooltip del botón Auto: vuelve al tamaño automático (100 %). */
  autoTitle: string;
  /** Etiqueta accesible del indicador de porcentaje. */
  valueAria: string;
  /** Ayuda breve: a qué se aplica y que las filas crecen para que quepa. */
  hint: string;
}

const TABLERO_TEXT_SIZE_LABELS: Record<Locale, TableroTextSizeLabels> = {
  es: {
    groupLabel: "Tamaño de texto",
    dec: "A−",
    inc: "A+",
    decAria: "Reducir el tamaño del texto de los ítems",
    incAria: "Aumentar el tamaño del texto de los ítems",
    auto: "Auto",
    autoTitle: "Volver al tamaño automático (100 %)",
    valueAria: "Tamaño del texto de los ítems",
    hint: "Ajusta el texto de filas, celdas y encabezados del tablero; las filas crecen para que quepa.",
  },
  en: {
    groupLabel: "Text size",
    dec: "A−",
    inc: "A+",
    decAria: "Decrease item text size",
    incAria: "Increase item text size",
    auto: "Auto",
    autoTitle: "Return to the automatic size (100%)",
    valueAria: "Board item text size",
    hint: "Adjusts the text of rows, cells and headers of the board; rows grow to fit.",
  },
  pt: {
    groupLabel: "Tamanho do texto",
    dec: "A−",
    inc: "A+",
    decAria: "Diminuir o tamanho do texto dos itens",
    incAria: "Aumentar o tamanho do texto dos itens",
    auto: "Auto",
    autoTitle: "Voltar ao tamanho automático (100 %)",
    valueAria: "Tamanho do texto dos itens do painel",
    hint: "Ajusta o texto de linhas, células e cabeçalhos do painel; as linhas crescem para caber.",
  },
  fr: {
    groupLabel: "Taille du texte",
    dec: "A−",
    inc: "A+",
    decAria: "Réduire la taille du texte des éléments",
    incAria: "Augmenter la taille du texte des éléments",
    auto: "Auto",
    autoTitle: "Revenir à la taille automatique (100 %)",
    valueAria: "Taille du texte des éléments du tableau",
    hint: "Ajuste le texte des lignes, cellules et en-têtes du tableau ; les lignes s'agrandissent pour tout afficher.",
  },
  de: {
    groupLabel: "Textgröße",
    dec: "A−",
    inc: "A+",
    decAria: "Textgröße der Einträge verkleinern",
    incAria: "Textgröße der Einträge vergrößern",
    auto: "Auto",
    autoTitle: "Zur automatischen Größe zurückkehren (100 %)",
    valueAria: "Textgröße der Tabelleneinträge",
    hint: "Passt den Text von Zeilen, Zellen und Überschriften der Tafel an; Zeilen wachsen, damit alles hineinpasst.",
  },
  ko: {
    groupLabel: "텍스트 크기",
    dec: "A−",
    inc: "A+",
    decAria: "항목 텍스트 크기 줄이기",
    incAria: "항목 텍스트 크기 늘리기",
    auto: "자동",
    autoTitle: "자동 크기로 되돌리기(100%)",
    valueAria: "보드 항목 텍스트 크기",
    hint: "보드의 행, 셀, 머리글 텍스트를 조정하며, 내용이 들어가도록 행이 커집니다.",
  },
  zh: {
    groupLabel: "文字大小",
    dec: "A−",
    inc: "A+",
    decAria: "减小项目文字大小",
    incAria: "增大项目文字大小",
    auto: "自动",
    autoTitle: "恢复自动大小（100%）",
    valueAria: "看板项目文字大小",
    hint: "调整看板行、单元格和表头的文字大小；行会自动增高以完整显示内容。",
  },
  ja: {
    groupLabel: "テキストサイズ",
    dec: "A−",
    inc: "A+",
    decAria: "項目のテキストサイズを小さくする",
    incAria: "項目のテキストサイズを大きくする",
    auto: "自動",
    autoTitle: "自動サイズ（100%）に戻す",
    valueAria: "ボード項目のテキストサイズ",
    hint: "ボードの行・セル・見出しのテキストを調整します。内容が収まるように行は自動で広がります。",
  },
  it: {
    groupLabel: "Dimensione del testo",
    dec: "A−",
    inc: "A+",
    decAria: "Riduci la dimensione del testo degli elementi",
    incAria: "Aumenta la dimensione del testo degli elementi",
    auto: "Auto",
    autoTitle: "Torna alla dimensione automatica (100%)",
    valueAria: "Dimensione del testo degli elementi della lavagna",
    hint: "Regola il testo di righe, celle e intestazioni della lavagna; le righe si espandono per contenerlo.",
  },
  id: {
    groupLabel: "Ukuran teks",
    dec: "A−",
    inc: "A+",
    decAria: "Perkecil ukuran teks item",
    incAria: "Perbesar ukuran teks item",
    auto: "Auto",
    autoTitle: "Kembali ke ukuran otomatis (100%)",
    valueAria: "Ukuran teks item papan",
    hint: "Menyesuaikan teks baris, sel, dan judul papan; baris akan membesar agar muat.",
  },
  vi: {
    groupLabel: "Cỡ chữ",
    dec: "A−",
    inc: "A+",
    decAria: "Giảm cỡ chữ của các mục",
    incAria: "Tăng cỡ chữ của các mục",
    auto: "Tự động",
    autoTitle: "Quay lại cỡ chữ tự động (100%)",
    valueAria: "Cỡ chữ các mục của bảng",
    hint: "Điều chỉnh chữ của hàng, ô và tiêu đề bảng; các hàng sẽ giãn ra để vừa nội dung.",
  },
};

/** Devuelve las etiquetas nativas del idioma normalizado (por defecto `en`). */
export function tableroTextSizeLabels(lang: string | null | undefined): TableroTextSizeLabels {
  const locale = normalizeLocale(lang);
  return TABLERO_TEXT_SIZE_LABELS[locale];
}
