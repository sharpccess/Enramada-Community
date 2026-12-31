import type { Locale } from "../i18n/locales";
import { normalizeLocale } from "../i18n/locales";

/**
 * Etiquetas nativas del control de tamaño del texto del nexo (y de la relación).
 * Sin caída a inglés: los 11 idiomas tienen registro completo obligatorio.
 */
export interface LinkTextSizeLabels {
  /** Título del grupo «Tamaño del texto» (aria-label / etiqueta de grupo). */
  groupLabel: string;
  /** Etiqueta visible del botón reducir («A−» en todos los idiomas). */
  dec: string;
  /** Etiqueta visible del botón aumentar («A+» en todos los idiomas). */
  inc: string;
  /** Texto accesible del botón reducir (nexo). */
  decAria: string;
  /** Texto accesible del botón aumentar (nexo). */
  incAria: string;
  /** Texto accesible del botón reducir (relación). */
  decRelAria: string;
  /** Texto accesible del botón aumentar (relación). */
  incRelAria: string;
  /** Texto corto del botón Auto (máximo 10 caracteres). */
  auto: string;
  /** Tooltip del botón Auto: vuelve al tamaño automático del acabado. */
  autoTitle: string;
  /** Etiqueta accesible del indicador de px (nexo). */
  valueAria: string;
  /** Etiqueta accesible del indicador de px (relación). */
  valueRelAria: string;
  /** Texto corto del botón «Aplicar a los hijos». */
  cascade: string;
  /** Tooltip de la cascada: hijos y descendientes, nunca el nexo con su padre. */
  cascadeTitle: string;
  /** Tooltip de la cascada cuando el nodo no tiene hijos. */
  cascadeLeafTitle: string;
}

const LINK_TEXT_SIZE_LABELS: Record<Locale, LinkTextSizeLabels> = {
  es: {
    groupLabel: "Tamaño del texto",
    dec: "A−",
    inc: "A+",
    decAria: "Reducir tamaño del texto del nexo",
    incAria: "Aumentar tamaño del texto del nexo",
    decRelAria: "Reducir tamaño del texto de la relación",
    incRelAria: "Aumentar tamaño del texto de la relación",
    auto: "Auto",
    autoTitle: "Quitar el tamaño manual y volver al tamaño automático del acabado",
    valueAria: "Tamaño del texto del nexo en píxeles",
    valueRelAria: "Tamaño del texto de la relación en píxeles",
    cascade: "Aplicar a los hijos",
    cascadeTitle:
      "Aplica este tamaño (o Auto) a los nexos de los hijos y descendientes, nunca al nexo con su padre, y conserva los textos.",
    cascadeLeafTitle: "Este ítem no tiene hijos: no hay nexos descendientes a los que aplicar el tamaño.",
  },
  en: {
    groupLabel: "Text size",
    dec: "A−",
    inc: "A+",
    decAria: "Decrease link text size",
    incAria: "Increase link text size",
    decRelAria: "Decrease relationship text size",
    incRelAria: "Increase relationship text size",
    auto: "Auto",
    autoTitle: "Clear manual size and return to the finish's automatic text size",
    valueAria: "Link text size in pixels",
    valueRelAria: "Relationship text size in pixels",
    cascade: "Apply to children",
    cascadeTitle:
      "Applies this size (or Auto) to the links of children and descendants—never to this item's own link with its parent—and keeps the texts.",
    cascadeLeafTitle: "This item has no children, so there are no descendant links to apply the size to.",
  },
  pt: {
    groupLabel: "Tamanho do texto",
    dec: "A−",
    inc: "A+",
    decAria: "Diminuir o tamanho do texto do nexo",
    incAria: "Aumentar o tamanho do texto do nexo",
    decRelAria: "Diminuir o tamanho do texto da relação",
    incRelAria: "Aumentar o tamanho do texto da relação",
    auto: "Auto",
    autoTitle: "Remover o tamanho manual e voltar ao tamanho automático do acabamento",
    valueAria: "Tamanho do texto do nexo em pixels",
    valueRelAria: "Tamanho do texto da relação em pixels",
    cascade: "Aplicar aos filhos",
    cascadeTitle:
      "Aplica este tamanho (ou Auto) aos nexos dos filhos e descendentes, nunca ao nexo com seu pai, e mantém os textos.",
    cascadeLeafTitle: "Este item não tem filhos, portanto não há nexos descendentes aos quais aplicar o tamanho.",
  },
  fr: {
    groupLabel: "Taille du texte",
    dec: "A−",
    inc: "A+",
    decAria: "Réduire la taille du texte du lien",
    incAria: "Augmenter la taille du texte du lien",
    decRelAria: "Réduire la taille du texte de la relation",
    incRelAria: "Augmenter la taille du texte de la relation",
    auto: "Auto",
    autoTitle: "Retirer la taille manuelle et revenir à la taille automatique de la finition",
    valueAria: "Taille du texte du lien en pixels",
    valueRelAria: "Taille du texte de la relation en pixels",
    cascade: "Appliquer aux enfants",
    cascadeTitle:
      "Applique cette taille (ou Auto) aux liens des enfants et des descendants, jamais au lien avec son parent, et conserve les textes.",
    cascadeLeafTitle: "Cet élément n'a pas d'enfants : il n'y a aucun lien descendant auquel appliquer la taille.",
  },
  de: {
    groupLabel: "Textgröße",
    dec: "A−",
    inc: "A+",
    decAria: "Textgröße des Links verkleinern",
    incAria: "Textgröße des Links vergrößern",
    decRelAria: "Textgröße der Beziehung verkleinern",
    incRelAria: "Textgröße der Beziehung vergrößern",
    auto: "Auto",
    autoTitle: "Manuelle Größe entfernen und zur automatischen Textgröße der Ausführung (des Stils) zurückkehren",
    valueAria: "Textgröße des Links in Pixeln",
    valueRelAria: "Textgröße der Beziehung in Pixeln",
    cascade: "Auf Kinder anwenden",
    cascadeTitle:
      "Wendet diese Größe (oder Auto) auf die Links der Kinder und Nachfahren an – niemals auf den Link zum eigenen Elternknoten – und behält die Texte bei.",
    cascadeLeafTitle:
      "Dieses Element hat keine Kinder, daher gibt es keine Links von Nachfahren, auf die die Größe angewendet werden könnte.",
  },
  ko: {
    groupLabel: "텍스트 크기",
    dec: "A−",
    inc: "A+",
    decAria: "연결선 텍스트 크기 줄이기",
    incAria: "연결선 텍스트 크기 늘리기",
    decRelAria: "관계 텍스트 크기 줄이기",
    incRelAria: "관계 텍스트 크기 늘리기",
    auto: "자동",
    autoTitle: "수동 크기를 해제하고 마감 스타일의 자동 텍스트 크기로 되돌립니다",
    valueAria: "픽셀 단위 연결선 텍스트 크기",
    valueRelAria: "픽셀 단위 관계 텍스트 크기",
    cascade: "하위 항목에 적용",
    cascadeTitle:
      "이 크기(또는 자동)를 하위 항목과 후손 항목의 연결선에 적용하며, 부모와 연결된 자신의 연결선에는 적용하지 않고 기존 텍스트는 그대로 유지합니다.",
    cascadeLeafTitle: "이 항목에는 하위 항목이 없으므로 크기를 적용할 하위 항목의 연결선이 없습니다.",
  },
  zh: {
    groupLabel: "文字大小",
    dec: "A−",
    inc: "A+",
    decAria: "减小连接线文字大小",
    incAria: "增大连接线文字大小",
    decRelAria: "减小关系线文字大小",
    incRelAria: "增大关系线文字大小",
    auto: "自动",
    autoTitle: "取消手动大小，恢复为当前文字质感（样式）的自动大小",
    valueAria: "连接线文字大小（像素）",
    valueRelAria: "关系线文字大小（像素）",
    cascade: "应用到子项",
    cascadeTitle:
      "将此大小（或“自动”）应用到子项及后代项的连接线，绝不应用到该项与其父项之间的连接线，并保留原有文字。",
    cascadeLeafTitle: "此项目没有子项，因此没有可应用该大小的下级连接线。",
  },
  ja: {
    groupLabel: "テキストサイズ",
    dec: "A−",
    inc: "A+",
    decAria: "接続線のテキストサイズを小さくする",
    incAria: "接続線のテキストサイズを大きくする",
    decRelAria: "関係ラインのテキストサイズを小さくする",
    incRelAria: "関係ラインのテキストサイズを大きくする",
    auto: "自動",
    autoTitle: "手動のサイズ指定を解除し、仕上げ（スタイル）の自動テキストサイズに戻します",
    valueAria: "接続線のテキストサイズ（ピクセル）",
    valueRelAria: "関係ラインのテキストサイズ（ピクセル）",
    cascade: "子項目に適用",
    cascadeTitle:
      "このサイズ（または「自動」）を子項目および子孫項目の接続線に適用します。親項目との接続線には適用されず、既存のテキストは維持されます。",
    cascadeLeafTitle: "この項目には子項目がないため、サイズを適用する下位の接続線はありません。",
  },
  it: {
    groupLabel: "Dimensione del testo",
    dec: "A−",
    inc: "A+",
    decAria: "Riduci la dimensione del testo del collegamento",
    incAria: "Aumenta la dimensione del testo del collegamento",
    decRelAria: "Riduci la dimensione del testo della relazione",
    incRelAria: "Aumenta la dimensione del testo della relazione",
    auto: "Auto",
    autoTitle: "Rimuovi la dimensione manuale e torna alla dimensione automatica del testo della finitura",
    valueAria: "Dimensione del testo del collegamento in pixel",
    valueRelAria: "Dimensione del testo della relazione in pixel",
    cascade: "Applica ai figli",
    cascadeTitle:
      "Applica questa dimensione (o Auto) ai collegamenti dei figli e dei discendenti, mai al collegamento con il proprio genitore, e mantiene i testi.",
    cascadeLeafTitle: "Questo elemento non ha figli, quindi non ci sono collegamenti discendenti a cui applicare la dimensione.",
  },
  id: {
    groupLabel: "Ukuran teks",
    dec: "A−",
    inc: "A+",
    decAria: "Perkecil ukuran teks tautan",
    incAria: "Perbesar ukuran teks tautan",
    decRelAria: "Perkecil ukuran teks relasi",
    incRelAria: "Perbesar ukuran teks relasi",
    auto: "Auto",
    autoTitle: "Hapus ukuran manual dan kembali ke ukuran otomatis teks dari sentuhan akhir (gaya)",
    valueAria: "Ukuran teks tautan dalam piksel",
    valueRelAria: "Ukuran teks relasi dalam piksel",
    cascade: "Terapkan ke anak",
    cascadeTitle:
      "Menerapkan ukuran ini (atau Auto) ke tautan anak dan keturunannya, tidak pernah ke tautan dengan induknya sendiri, serta mempertahankan teksnya.",
    cascadeLeafTitle: "Item ini tidak memiliki anak, sehingga tidak ada tautan turunan untuk menerapkan ukuran ini.",
  },
  vi: {
    groupLabel: "Cỡ chữ",
    dec: "A−",
    inc: "A+",
    decAria: "Giảm cỡ chữ của văn bản liên kết",
    incAria: "Tăng cỡ chữ của văn bản liên kết",
    decRelAria: "Giảm cỡ chữ của văn bản mối quan hệ",
    incRelAria: "Tăng cỡ chữ của văn bản mối quan hệ",
    auto: "Tự động",
    autoTitle: "Xóa cỡ chữ thủ công và dùng lại cỡ chữ tự động của kiểu hoàn thiện",
    valueAria: "Cỡ chữ văn bản liên kết tính bằng pixel",
    valueRelAria: "Cỡ chữ văn bản mối quan hệ tính bằng pixel",
    cascade: "Áp dụng cho con",
    cascadeTitle:
      "Áp dụng cỡ chữ này (hoặc Tự động) cho liên kết của các mục con và hậu duệ, không bao giờ áp dụng cho liên kết với mục cha của chính nó, và luôn giữ nguyên các văn bản.",
    cascadeLeafTitle: "Mục này không có mục con nên không có liên kết hậu duệ nào để áp dụng cỡ chữ.",
  },
};

/** Devuelve las etiquetas nativas del idioma normalizado (por defecto `en`). */
export function linkTextSizeLabels(lang: string | null | undefined): LinkTextSizeLabels {
  const locale = normalizeLocale(lang);
  return LINK_TEXT_SIZE_LABELS[locale];
}
