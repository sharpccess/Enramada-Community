/**
 * Ejemplos curados de Tablero en los 11 idiomas de la plataforma.
 * Tabla generada a partir de las traducciones curadas verificadas.
 * No importa `tablero.ts` en runtime para evitar dependencias circulares.
 */
import { normLang } from "../i18n/cx";
import type { Tablero, TableroCelda, TableroColumna, TableroFila } from "./tablero";

/** Mapa `<texto español> → { es, en, pt, fr, de, ko, zh, ja, it, id, vi }>`. */
export const TABLERO_EJEMPLO_TXT: Record<string, Record<string, string>> = {
  "Control del horario": {"es": "Control del horario", "en": "Control of your schedule", "pt": "Controle do horário", "fr": "Maîtrise de l'horaire", "de": "Kontrolle über Arbeitszeit", "ko": "근무 시간 조절", "zh": "掌控工作时间", "ja": "勤務時間の自由度", "it": "Controllo sull'orario", "id": "Kontrol jam kerja", "vi": "Chủ động lịch làm việc"},
  "Sin traslados ni interrupciones": {"es": "Sin traslados ni interrupciones", "en": "No commutes or interruptions", "pt": "Sem deslocamentos nem interrupções", "fr": "Sans trajets ni interruptions", "de": "Kein Pendeln, keine Störungen", "ko": "이동도 중단도 없이", "zh": "无通勤也无打扰", "ja": "通勤や中断がない", "it": "Nessun tragitto né interruzioni", "id": "Tanpa perjalanan atau gangguan", "vi": "Không di chuyển, không bị gián đoạn"},
  "Ahorro en transporte": {"es": "Ahorro en transporte", "en": "Transport savings", "pt": "Economia com transporte", "fr": "Économies de transport", "de": "Transporteinsparung", "ko": "교통비 절약", "zh": "节省交通费", "ja": "交通費の節約", "it": "Risparmio sui trasporti", "id": "Hemat biaya transport", "vi": "Tiết kiệm chi phí di chuyển"},
  "Menos gastos fijos al mes": {"es": "Menos gastos fijos al mes", "en": "Lower fixed monthly costs", "pt": "Menos custos fixos por mês", "fr": "Moins de frais fixes par mois", "de": "Weniger Fixkosten pro Monat", "ko": "매월 고정 지출 감소", "zh": "每月固定开支更少", "ja": "毎月の固定費が減る", "it": "Meno spese fisse al mese", "id": "Biaya tetap bulanan lebih rendah", "vi": "Giảm chi phí cố định mỗi tháng"},
  "Menos contacto con el equipo": {"es": "Menos contacto con el equipo", "en": "Less contact with the team", "pt": "Menos contato com a equipe", "fr": "Moins d'échanges d'équipe", "de": "Weniger Teamkontakt", "ko": "팀원과의 소통 감소", "zh": "与团队交流变少", "ja": "チームとの交流減少", "it": "Meno contatti col team", "id": "Kontak tim berkurang", "vi": "Ít tương tác với đồng nghiệp hơn"},
  "Reuniones más formales": {"es": "Reuniones más formales", "en": "More formal meetings", "pt": "Reuniões mais formais", "fr": "Réunions plus formelles", "de": "Formellere Meetings", "ko": "더 형식적인 회의", "zh": "会议更正式", "ja": "会議がより形式的に", "it": "Riunioni più formali", "id": "Rapat lebih formal", "vi": "Các cuộc họp trang trọng hơn"},
  "Horarios difusos": {"es": "Horarios difusos", "en": "Blurred work hours", "pt": "Horários indefinidos", "fr": "Horaires flous", "de": "Unklare Arbeitszeiten", "ko": "흐릿한 근무 시간", "zh": "工作时间模糊", "ja": "時間の境界が曖昧", "it": "Orari sfumati", "id": "Batas jam kerja kabur", "vi": "Giờ làm việc mơ hồ"},
  "Cuesta desconectar al final": {"es": "Cuesta desconectar al final", "en": "Hard to switch off at day's end", "pt": "Difícil desligar no fim do dia", "fr": "Difficile de décrocher le soir", "de": "Abends schwer abzuschalten", "ko": "퇴근 후에도 일을 못 놓음", "zh": "下班后难以放松", "ja": "仕事を切り替えにくい", "it": "Difficile staccare a fine giornata", "id": "Sulit berhenti di akhir hari", "vi": "Khó ngắt việc cuối ngày"},
  "Funciona mejor con días de oficina fijos": {"es": "Funciona mejor con días de oficina fijos", "en": "Works best with set office days", "pt": "Funciona melhor com dias fixos no escritório", "fr": "Idéal avec des jours fixes au bureau", "de": "Am besten mit festen Bürotagen", "ko": "정해진 사무실 출근일이 있을 때 가장 잘 작동함", "zh": "固定办公日效果更好", "ja": "出社日を固定すると効果的", "it": "Funziona meglio con giorni fissi in ufficio", "id": "Paling efektif dengan hari kantor tetap", "vi": "Hiệu quả nhất khi có ngày lên văn phòng cố định"},
  "Marca local reconocida": {"es": "Marca local reconocida", "en": "Recognized local brand", "pt": "Marca local reconhecida", "fr": "Marque locale reconnue", "de": "Bekannte lokale Marke", "ko": "인정받는 지역 브랜드", "zh": "本地知名品牌", "ja": "地元の有名ブランド", "it": "Marchio locale noto", "id": "Merek lokal dikenal", "vi": "Thương hiệu địa phương được biết đến"},
  "Equipo pequeño y rápido": {"es": "Equipo pequeño y rápido", "en": "Small, fast team", "pt": "Equipe pequena e ágil", "fr": "Équipe petite et rapide", "de": "Kleines, schnelles Team", "ko": "작고 민첩한 팀", "zh": "团队小巧敏捷", "ja": "小規模で俊敏なチーム", "it": "Team piccolo e rapido", "id": "Tim kecil dan cepat", "vi": "Đội nhóm nhỏ gọn và nhanh nhẹn"},
  "Poco presupuesto de mercadeo": {"es": "Poco presupuesto de mercadeo", "en": "Small marketing budget", "pt": "Verba curta de marketing", "fr": "Petit budget marketing", "de": "Kleines Marketingbudget", "ko": "부족한 마케팅 예산", "zh": "营销预算有限", "ja": "マーケティング予算が少ない", "it": "Poco budget marketing", "id": "Anggaran pemasaran kecil", "vi": "Ngân sách tiếp thị ít"},
  "Depende de un solo proveedor": {"es": "Depende de un solo proveedor", "en": "Relies on one supplier", "pt": "Depende de um só fornecedor", "fr": "Un seul fournisseur", "de": "Nur ein Lieferant", "ko": "단일 공급업체에 의존", "zh": "依赖单一供应商", "ja": "取引先が一社のみ", "it": "Un solo fornitore", "id": "Bergantung satu pemasok", "vi": "Phụ thuộc vào một nhà cung cấp duy nhất"},
  "Auge del comercio en línea": {"es": "Auge del comercio en línea", "en": "Online shopping boom", "pt": "Boom do comércio on-line", "fr": "Essor du e-commerce", "de": "Boom des Onlinehandels", "ko": "온라인 쇼핑 급성장", "zh": "电商蓬勃发展", "ja": "ネット通販の拡大", "it": "Boom del commercio online", "id": "Boom perdagangan online", "vi": "Thương mại trực tuyến bùng nổ"},
  "Alianzas con tiendas locales": {"es": "Alianzas con tiendas locales", "en": "Local store partnerships", "pt": "Parcerias com lojas locais", "fr": "Partenariats locaux", "de": "Lokale Partnerschaften", "ko": "동네 상점과의 제휴", "zh": "与本地商店合作", "ja": "地域の店舗と提携", "it": "Alleanze con negozi locali", "id": "Kemitraan dengan toko lokal", "vi": "Liên kết với cửa hàng địa phương"},
  "Competidores con envío gratis": {"es": "Competidores con envío gratis", "en": "Rivals offer free shipping", "pt": "Concorrentes com frete grátis", "fr": "Concurrents avec livraison gratuite", "de": "Wettbewerber mit Gratisversand", "ko": "공짜 배송을 내세우는 경쟁사", "zh": "竞争对手免运费", "ja": "送料無料の競合", "it": "Rivali con spedizione gratis", "id": "Pesaing dengan gratis ongkir", "vi": "Đối thủ miễn phí vận chuyển"},
  "Subida de costos logísticos": {"es": "Subida de costos logísticos", "en": "Rising logistics costs", "pt": "Alta nos custos logísticos", "fr": "Hausse des coûts logistiques", "de": "Steigende Logistikkosten", "ko": "물류비 상승", "zh": "物流成本上涨", "ja": "物流コストの上昇", "it": "Aumento dei costi logistici", "id": "Biaya logistik naik", "vi": "Chi phí hậu cần tăng"},
  "Básico": {"es": "Básico", "en": "Basic", "pt": "Básico", "fr": "Essentiel", "de": "Basis", "ko": "베이직", "zh": "基础版", "ja": "ベーシック", "it": "Base", "id": "Dasar", "vi": "Cơ bản"},
  "Pro": {"es": "Pro", "en": "Pro", "pt": "Pro", "fr": "Pro", "de": "Pro", "ko": "Pro", "zh": "Pro", "ja": "Pro", "it": "Pro", "id": "Pro", "vi": "Pro"},
  "Equipo": {"es": "Equipo", "en": "Team", "pt": "Equipe", "fr": "Équipe", "de": "Team", "ko": "팀", "zh": "团队", "ja": "チーム", "it": "Team", "id": "Tim", "vi": "Nhóm"},
  "Precio mensual": {"es": "Precio mensual", "en": "Monthly price", "pt": "Preço mensal", "fr": "Prix mensuel", "de": "Monatspreis", "ko": "월 요금", "zh": "每月价格", "ja": "月額料金", "it": "Prezzo mensile", "id": "Harga bulanan", "vi": "Giá hằng tháng"},
  "$0": {"es": "$0", "en": "$0", "pt": "$0", "fr": "$0", "de": "$0", "ko": "$0", "zh": "$0", "ja": "$0", "it": "$0", "id": "$0", "vi": "$0"},
  "$12": {"es": "$12", "en": "$12", "pt": "$12", "fr": "$12", "de": "$12", "ko": "$12", "zh": "$12", "ja": "$12", "it": "$12", "id": "$12", "vi": "$12"},
  "$24": {"es": "$24", "en": "$24", "pt": "$24", "fr": "$24", "de": "$24", "ko": "$24", "zh": "$24", "ja": "$24", "it": "$24", "id": "$24", "vi": "$24"},
  "Mapas ilimitados": {"es": "Mapas ilimitados", "en": "Unlimited maps", "pt": "Mapas sem limite", "fr": "Cartes illimitées", "de": "Unbegrenzte Karten", "ko": "무제한 맵", "zh": "无限导图", "ja": "マップ無制限", "it": "Mappe illimitate", "id": "Peta tanpa batas", "vi": "Sơ đồ tư duy không giới hạn"},
  "Presentaciones": {"es": "Presentaciones", "en": "Presentations", "pt": "Apresentações", "fr": "Présentations", "de": "Präsentationen", "ko": "프레젠테이션", "zh": "演示文稿", "ja": "プレゼンテーション", "it": "Presentazioni", "id": "Presentasi", "vi": "Bài thuyết trình"},
  "Exportar PNG": {"es": "Exportar PNG", "en": "Export PNG", "pt": "Exportar PNG", "fr": "Exporter en PNG", "de": "PNG exportieren", "ko": "PNG 저장", "zh": "导出 PNG", "ja": "PNGを書き出す", "it": "Esporta in PNG", "id": "Ekspor PNG", "vi": "Xuất PNG"},
  "Soporte prioritario": {"es": "Soporte prioritario", "en": "Priority support", "pt": "Suporte prioritário", "fr": "Support prioritaire", "de": "Prioritäts-Support", "ko": "우선 고객 지원", "zh": "优先支持", "ja": "優先サポート", "it": "Supporto prioritario", "id": "Dukungan prioritas", "vi": "Hỗ trợ ưu tiên"},
  "Proveedor A": {"es": "Proveedor A", "en": "Supplier A", "pt": "Fornecedor A", "fr": "Fournisseur A", "de": "Lieferant A", "ko": "공급업체 A", "zh": "供应商 A", "ja": "仕入先 A", "it": "Fornitore A", "id": "Pemasok A", "vi": "Nhà cung cấp A"},
  "Proveedor B": {"es": "Proveedor B", "en": "Supplier B", "pt": "Fornecedor B", "fr": "Fournisseur B", "de": "Lieferant B", "ko": "공급업체 B", "zh": "供应商 B", "ja": "仕入先 B", "it": "Fornitore B", "id": "Pemasok B", "vi": "Nhà cung cấp B"},
  "Proveedor C": {"es": "Proveedor C", "en": "Supplier C", "pt": "Fornecedor C", "fr": "Fournisseur C", "de": "Lieferant C", "ko": "공급업체 C", "zh": "供应商 C", "ja": "仕入先 C", "it": "Fornitore C", "id": "Pemasok C", "vi": "Nhà cung cấp C"},
  "Precio": {"es": "Precio", "en": "Price", "pt": "Preço", "fr": "Prix", "de": "Preis", "ko": "가격", "zh": "价格", "ja": "価格", "it": "Prezzo", "id": "Harga", "vi": "Giá"},
  "Soporte": {"es": "Soporte", "en": "Support", "pt": "Suporte", "fr": "Assistance", "de": "Support", "ko": "고객 지원", "zh": "客服支持", "ja": "サポート", "it": "Supporto", "id": "Dukungan", "vi": "Hỗ trợ"},
  "Tiempo de entrega": {"es": "Tiempo de entrega", "en": "Delivery time", "pt": "Tempo de entrega", "fr": "Délai de livraison", "de": "Lieferzeit", "ko": "납품 기간", "zh": "交付时间", "ja": "納期", "it": "Tempi di consegna", "id": "Waktu pengiriman", "vi": "Thời gian giao hàng"},
  "Seguridad": {"es": "Seguridad", "en": "Security", "pt": "Segurança", "fr": "Sécurité", "de": "Sicherheit", "ko": "보안", "zh": "安全性", "ja": "セキュリティ", "it": "Sicurezza", "id": "Keamanan", "vi": "Bảo mật"},
  "Libre": {"es": "Libre", "en": "Free", "pt": "Grátis", "fr": "Gratuit", "de": "Kostenlos", "ko": "공짜", "zh": "免费", "ja": "無料", "it": "Gratis", "id": "Gratis", "vi": "Miễn phí"},
  "Mapas por cuenta": {"es": "Mapas por cuenta", "en": "Maps per account", "pt": "Mapas por conta", "fr": "Cartes par compte", "de": "Karten pro Konto", "ko": "계정당 맵 수", "zh": "每账户导图数", "ja": "マップ数/アカウント", "it": "Mappe per account", "id": "Peta per akun", "vi": "Số bản đồ mỗi tài khoản"},
  "Ilimitados": {"es": "Ilimitados", "en": "Unlimited", "pt": "Sem limite", "fr": "Illimités", "de": "Unbegrenzt", "ko": "무제한", "zh": "不限量", "ja": "無制限", "it": "Illimitati", "id": "Tanpa batas", "vi": "Không giới hạn"},
  "Presentar": {"es": "Presentar", "en": "Present", "pt": "Apresentar", "fr": "Présenter", "de": "Präsentieren", "ko": "발표", "zh": "演示", "ja": "プレゼン", "it": "Presentare", "id": "Presentasi", "vi": "Thuyết trình"},
  "Miembros": {"es": "Miembros", "en": "Members", "pt": "Membros", "fr": "Membres", "de": "Mitglieder", "ko": "팀원 수", "zh": "成员", "ja": "メンバー", "it": "Membri", "id": "Anggota", "vi": "Thành viên"},
  "Precio (USD)": {"es": "Precio (USD)", "en": "Price (USD)", "pt": "Preço (USD)", "fr": "Prix (USD)", "de": "Preis (USD)", "ko": "가격 (USD)", "zh": "价格 (USD)", "ja": "価格 (USD)", "it": "Prezzo (USD)", "id": "Harga (USD)", "vi": "Giá (USD)"},
  "Investigación de usuarios": {"es": "Investigación de usuarios", "en": "User research", "pt": "Pesquisa com usuários", "fr": "Recherche utilisateurs", "de": "Nutzerforschung", "ko": "사용자 조사", "zh": "用户研究", "ja": "ユーザーリサーチ", "it": "Ricerca utenti", "id": "Riset pengguna", "vi": "Nghiên cứu người dùng"},
  "Prototipo navegable": {"es": "Prototipo navegable", "en": "Clickable prototype", "pt": "Protótipo navegável", "fr": "Prototype navigable", "de": "Klickbarer Prototyp", "ko": "클릭 가능한 프로타입", "zh": "可交互原型", "ja": "クリック可能なプロトタイプ", "it": "Prototipo navigabile", "id": "Prototipe bisa diklik", "vi": "Bản mẫu tương tác được"},
  "Pruebas con 5 personas": {"es": "Pruebas con 5 personas", "en": "Tests with 5 people", "pt": "Testes com 5 pessoas", "fr": "Tests avec 5 personnes", "de": "Tests mit 5 Personen", "ko": "5인 테스트", "zh": "5 人用户测试", "ja": "5人でのテスト", "it": "Test con 5 persone", "id": "Uji coba dengan 5 orang", "vi": "Thử nghiệm với 5 người"},
  "Ajustes de accesibilidad": {"es": "Ajustes de accesibilidad", "en": "Accessibility adjustments", "pt": "Ajustes de acessibilidade", "fr": "Réglages d'accessibilité", "de": "Barrierefreie Anpassungen", "ko": "접근성 개선", "zh": "无障碍优化", "ja": "アクセシビリティ調整", "it": "Regolazioni accessibilità", "id": "Penyesuaian aksesibilitas", "vi": "Điều chỉnh khả năng tiếp cận"},
  "Lanzamiento": {"es": "Lanzamiento", "en": "Launch", "pt": "Lançamento", "fr": "Lancement", "de": "Start", "ko": "출시", "zh": "发布", "ja": "公開", "it": "Lancio", "id": "Peluncuran", "vi": "Ra mắt"}
};

function filaDe(txt: string): Record<string, string> | undefined {
  if (!Object.prototype.hasOwnProperty.call(TABLERO_EJEMPLO_TXT, txt)) return undefined;
  return TABLERO_EJEMPLO_TXT[txt];
}

/** Localiza una cadena de ejemplo de tablero; texto fuera de tabla pasa verbatim. */
export function localizarTableroTexto(txt: string, lang?: string): string {
  if (!lang || typeof txt !== "string") return txt;
  const n = normLang(lang);
  if (n === "es") return txt;
  const row = filaDe(txt);
  if (!row) return txt;
  return row[n] ?? txt;
}

/**
 * Devuelve una copia profunda del ejemplo localizada al idioma `lang`
 * (`titulo`/`nota`/`veredicto`, `columnas[].texto`, `filas[].texto`/`nota` y
 * `celdas[*].texto`). Con `lang` omitido o español devuelve `t` sin tocar.
 */
export function localizarTableroEjemplo(t: Tablero, lang?: string): Tablero {
  if (!t || !lang || normLang(lang) === "es") return t;
  const columnas: TableroColumna[] = Array.isArray(t.columnas)
    ? t.columnas.map((c) => ({ ...c, texto: localizarTableroTexto(c.texto, lang) }))
    : t.columnas;
  const filas: TableroFila[] = Array.isArray(t.filas)
    ? t.filas.map((f) => {
        const nf: TableroFila = { ...f, texto: localizarTableroTexto(f.texto, lang) };
        if (typeof f.nota === "string") nf.nota = localizarTableroTexto(f.nota, lang);
        if (f.celdas && typeof f.celdas === "object") {
          const nc: Record<string, TableroCelda> = {};
          for (const key of Object.keys(f.celdas)) {
            const cell = f.celdas[key];
            nc[key] =
              cell && typeof cell === "object"
                ? { ...cell, ...(typeof cell.texto === "string" ? { texto: localizarTableroTexto(cell.texto, lang) } : {}) }
                : cell;
          }
          nf.celdas = nc;
        }
        return nf;
      })
    : t.filas;
  const out: Tablero = { ...t, columnas, filas };
  if (typeof out.veredicto === "string") out.veredicto = localizarTableroTexto(out.veredicto, lang);
  const extra = t as unknown as { titulo?: unknown; nota?: unknown };
  if (typeof extra.titulo === "string") {
    (out as unknown as Record<string, unknown>).titulo = localizarTableroTexto(extra.titulo, lang);
  }
  if (typeof extra.nota === "string") {
    (out as unknown as Record<string, unknown>).nota = localizarTableroTexto(extra.nota, lang);
  }
  return out;
}
