







import { cxPick, type Lang } from "./i18nLocal";
export type BreakdownIconId =
  | "user"
  | "users"
  | "building"
  | "store"
  | "cart"
  | "card"
  | "coin"
  | "chart"
  | "target"
  | "rocket"
  | "bulb"
  | "gear"
  | "clock"
  | "calendar"
  | "check"
  | "star"
  | "heart"
  | "shield"
  | "lock"
  | "key"
  | "flag"
  | "book"
  | "cap"
  | "globe"
  | "pin"
  | "plane"
  | "box"
  | "truck"
  | "doc"
  | "folder"
  | "chat"
  | "bell"
  | "alert"
  | "question"
  | "tool"
  | "hammer"
  | "link"
  | "layers"
  | "grid"
  | "scale"
  | "phone"
  | "mail"
  | "home"
  | "leaf"
  | "bolt"
  | "trophy"
  | "compass"
  | "megaphone"
  | "briefcase"
  | "factory"
  | "filter";

export type BreakdownIconStroke =
  | { t: "line"; x1: number; y1: number; x2: number; y2: number }
  | { t: "circle"; cx: number; cy: number; r: number }
  | { t: "dot"; cx: number; cy: number; r: number }
  | { t: "poly"; pts: ReadonlyArray<readonly [number, number]>; closed?: boolean }
  | { t: "arc"; cx: number; cy: number; r: number; a0: number; a1: number };

export interface BreakdownIconDef {
  id: BreakdownIconId;
  label: { es: string; en: string; pt: string; fr: string; de: string };
  /** Palabras clave normalizadas (minúsculas, sin tildes) para sugerir icono. */
  keywords: readonly string[];
  strokes: readonly BreakdownIconStroke[];
}

const L = (x1: number, y1: number, x2: number, y2: number): BreakdownIconStroke => ({ t: "line", x1, y1, x2, y2 });
const C = (cx: number, cy: number, r: number): BreakdownIconStroke => ({ t: "circle", cx, cy, r });
const D = (cx: number, cy: number, r = 1.05): BreakdownIconStroke => ({ t: "dot", cx, cy, r });
const P = (pts: ReadonlyArray<readonly [number, number]>, closed = false): BreakdownIconStroke => ({ t: "poly", pts, closed });
const A = (cx: number, cy: number, r: number, a0: number, a1: number): BreakdownIconStroke => ({ t: "arc", cx, cy, r, a0, a1 });

/** Dientes de engranaje: radio interior → exterior en 8 direcciones. */
function gearTeeth(): BreakdownIconStroke[] {
  const out: BreakdownIconStroke[] = [];
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    const c = Math.cos(a);
    const s = Math.sin(a);
    out.push(L(12 + c * 6.4, 12 + s * 6.4, 12 + c * 9.1, 12 + s * 9.1));
  }
  return out;
}

const GEAR_STROKES: readonly BreakdownIconStroke[] = [C(12, 12, 4.6), C(12, 12, 1.3), ...gearTeeth()];

function def(
  id: BreakdownIconId,
  es: string,
  en: string,
  pt: string,
  fr: string,
  de: string,
  keywords: readonly string[],
  strokes: readonly BreakdownIconStroke[],
): BreakdownIconDef {
  return { id, label: { es, en, pt, fr, de }, keywords, strokes };
}

const HEART_PTS: ReadonlyArray<readonly [number, number]> = [
  [12, 20.2],
  [6.2, 15],
  [4.4, 11.2],
  [4.7, 8.5],
  [6.6, 6.6],
  [9.1, 6.4],
  [11.1, 7.8],
  [12, 9.4],
  [12.9, 7.8],
  [14.9, 6.4],
  [17.4, 6.6],
  [19.3, 8.5],
  [19.6, 11.2],
  [17.8, 15],
];

const STAR_PTS: ReadonlyArray<readonly [number, number]> = [
  [12, 3],
  [14.6, 9.1],
  [21.2, 9.8],
  [16.3, 14.2],
  [17.7, 20.8],
  [12, 17.4],
  [6.3, 20.8],
  [7.7, 14.2],
  [2.8, 9.8],
  [9.4, 9.1],
];

export const BREAKDOWN_ICONS: readonly BreakdownIconDef[] = [
  def("user", "Persona", "Person", "Pessoa", "Personne", "Person", ["persona", "cliente", "usuario", "person", "user", "customer", "cliente", "individual", "lead", "prospecto", "contacto"], [
    C(12, 8, 3.3),
    P([[4.8, 20.2], [6.3, 16.8], [9.5, 15.2], [14.5, 15.2], [17.7, 16.8], [19.2, 20.2]]),
  ]),
  def("users", "Grupo", "Group", "Grupo", "Groupe", "Gruppe", ["grupo", "equipo", "comunidad", "team", "group", "community", "usuarios", "cliente", "segmento", "audiencia", "publico"], [
    C(8.4, 9, 2.7),
    C(15.8, 9.4, 2.5),
    P([[2.8, 20], [4, 16.8], [6.6, 15.2], [10.4, 15.2], [12.8, 16.8]]),
    P([[12.8, 16.8], [15.2, 15.2], [18.4, 15.4], [21, 17], [21.7, 20]]),
  ]),
  def("building", "Empresa", "Company", "Empresa", "Entreprise", "Unternehmen", ["empresa", "compania", "negocio", "corporativo", "company", "business", "enterprise", "oficina", "organizacion", "b2b", "industria", "edificio"], [
    P([[5, 21], [5, 5], [14, 5], [14, 21]]),
    P([[14, 10], [19.5, 10], [19.5, 21]]),
    D(8, 8.5, 0.9), D(11, 8.5, 0.9), D(8, 12, 0.9), D(11, 12, 0.9), D(8, 15.5, 0.9), D(11, 15.5, 0.9),
    L(9.5, 21, 9.5, 18),
  ]),
  def("store", "Tienda", "Store", "Loja", "Boutique", "Geschäft", ["tienda", "comercio", "local", "retail", "store", "shop", "venta", "punto de venta", "sucursal"], [
    P([[4, 9.5], [5.8, 5], [18.2, 5], [20, 9.5]], true),
    P([[5, 9.5], [5, 20], [19, 20], [19, 9.5]]),
    P([[9.5, 20], [9.5, 14], [14.5, 14], [14.5, 20]]),
    A(7.5, 9.5, 2.5, 0, 180),
    A(12, 9.5, 2.5, 0, 180),
    A(16.5, 9.5, 2.5, 0, 180),
  ]),
  def("cart", "Compra", "Purchase", "Compra", "Achat", "Einkauf", ["compra", "carrito", "pedido", "ticket", "purchase", "cart", "order", "ecommerce", "ventas", "consumo"], [
    P([[2.8, 4.5], [5.8, 4.5], [8.8, 15.8], [18.4, 15.8], [21, 7.8], [6.6, 7.8]]),
    C(9.6, 19.2, 1.7),
    C(17.4, 19.2, 1.7),
  ]),
  def("card", "Pago", "Payment", "Pagamento", "Paiement", "Zahlung", ["pago", "tarjeta", "credito", "debito", "payment", "card", "cobro", "facturacion", "suscripcion"], [
    P([[3, 6], [21, 6], [21, 18], [3, 18]], true),
    L(3, 10.2, 21, 10.2),
    L(6.5, 14.4, 11, 14.4),
  ]),
  def("coin", "Dinero", "Money", "Dinheiro", "Argent", "Geld", ["dinero", "precio", "costo", "coste", "ingreso", "money", "price", "cost", "revenue", "presupuesto", "inversion", "pago", "margen"], [
    C(12, 12, 8.2),
    P([[14.4, 8.9], [11.4, 8.2], [9.2, 9.4], [9.5, 11.1], [12, 12], [14.6, 12.9], [14.9, 14.7], [12.5, 15.8], [9.4, 15]]),
    L(12, 6.4, 12, 17.6),
  ]),
  def("chart", "Crecimiento", "Growth", "Crescimento", "Croissance", "Wachstum", ["crecimiento", "grafica", "resultado", "metrica", "kpi", "growth", "chart", "metric", "ventas", "ingresos", "roi", "rendimiento", "progreso"], [
    P([[4, 3.5], [4, 20.5], [21, 20.5]]),
    L(7.5, 17, 7.5, 12.5),
    L(11.8, 17, 11.8, 8.5),
    L(16.1, 17, 16.1, 10.5),
    L(20, 17, 20, 6),
  ]),
  def("target", "Objetivo", "Goal", "Objetivo", "Objectif", "Ziel", ["objetivo", "meta", "estrategia", "foco", "goal", "target", "objective", "strategy", "vision", "proposito", "mision"], [
    C(12, 12, 8.4),
    C(12, 12, 4.6),
    D(12, 12, 1.3),
  ]),
  def("rocket", "Lanzamiento", "Launch", "Lançamento", "Lancement", "Start", ["lanzamiento", "arranque", "inicio", "impulso", "rocket", "cohete", "launch", "start", "growth", "escalar", "despegue", "innovacion"], [
    P([[12, 2.8], [16, 6.8], [16, 12], [13.8, 15.4], [10.2, 15.4], [8, 12], [8, 6.8]], true),
    P([[8, 11], [4.8, 14.2], [6.8, 16.4]]),
    P([[16, 11], [19.2, 14.2], [17.2, 16.4]]),
    C(12, 9.2, 1.7),
    P([[10.2, 17.4], [12, 21.4], [13.8, 17.4]]),
  ]),
  def("bulb", "Idea", "Idea", "Ideia", "Idée", "Idee", ["idea", "insight", "concepto", "creatividad", "propuesta", "bulb", "innovacion", "descubrimiento", "hipotesis"], [
    C(12, 9.8, 5.4),
    L(9.6, 16.6, 14.4, 16.6),
    L(10.4, 19.8, 13.6, 19.8),
    L(12, 15.2, 12, 16.6),
    L(12, 2.4, 12, 3.6),
    L(4.2, 5.2, 5.2, 6.2),
    L(19.8, 5.2, 18.8, 6.2),
    L(2.4, 11, 3.6, 11),
    L(20.4, 11, 21.6, 11),
  ]),
  def("gear", "Proceso", "Process", "Processo", "Processus", "Prozess", ["proceso", "motor", "operacion", "mecanica", "sistema", "process", "gear", "engine", "operation", "workflow", "metodo", "funcionamiento"], GEAR_STROKES),
  def("clock", "Tiempo", "Time", "Tempo", "Temps", "Zeit", ["tiempo", "plazo", "duracion", "hora", "rapidez", "time", "clock", "deadline", "duracion", "frecuencia", "velocidad", "espera"], [
    C(12, 12, 8.4),
    L(12, 12, 12, 6.8),
    L(12, 12, 16.2, 14.2),
  ]),
  def("calendar", "Fecha", "Date", "Data", "Date", "Datum", ["fecha", "agenda", "calendario", "cronograma", "semana", "mes", "date", "calendar", "schedule", "timeline", "plazo", "etapa"], [
    P([[4, 6], [20, 6], [20, 20.5], [4, 20.5]], true),
    L(4, 10.2, 20, 10.2),
    L(8.2, 3.6, 8.2, 7.6),
    L(15.8, 3.6, 15.8, 7.6),
    D(8, 14, 0.9), D(12, 14, 0.9), D(16, 14, 0.9), D(8, 17.4, 0.9), D(12, 17.4, 0.9),
  ]),
  def("check", "Beneficio", "Benefit", "Benefício", "Bénéfice", "Nutzen", ["beneficio", "ventaja", "hecho", "si", "correcto", "benefit", "check", "advantage", "done", "fortaleza", "valor", "solucion"], [
    C(12, 12, 8.4),
    P([[7.8, 12.3], [10.8, 15.3], [16.4, 9]]),
  ]),
  def("star", "Destacado", "Highlight", "Destaque", "À la une", "Highlight", ["destacado", "calidad", "premium", "favorito", "top", "star", "premium", "quality", "featured", "excelencia", "estrella"], [
    P(STAR_PTS, true),
  ]),
  def("heart", "Fidelidad", "Loyalty", "Fidelidade", "Fidélité", "Loyalität", ["fidelidad", "amor", "emocion", "pasio", "loyalty", "heart", "love", "care", "bienestar", "experiencia", "marca"], [
    P(HEART_PTS, true),
  ]),
  def("shield", "Confianza", "Trust", "Confiança", "Confiance", "Vertrauen", ["confianza", "seguridad", "proteccion", "garantia", "trust", "shield", "security", "safety", "respaldo", "privacidad", "riesgo"], [
    P([[12, 2.8], [20, 6.2], [19, 14.2], [12, 21.2], [5, 14.2], [4, 6.2]], true),
    P([[8.4, 11.8], [11, 14.4], [15.8, 8.8]]),
  ]),
  def("lock", "Privacidad", "Privacy", "Privacidade", "Confidentialité", "Privatsphäre", ["privacidad", "candado", "acceso", "seguro", "privado", "privacy", "lock", "secure", "password", "cifrado", "dato"], [
    P([[6, 11], [18, 11], [18, 20.5], [6, 20.5]], true),
    A(12, 11, 4.4, 180, 360),
    D(12, 15.4, 1.3),
    L(12, 15.4, 12, 17.8),
  ]),
  def("key", "Clave", "Key", "Chave", "Clé", "Schlüssel", ["clave", "llave", "acceso", "factor", "key", "access", "secreto", "ventaja", "desbloquear", "requisito"], [
    C(8, 12, 3.6),
    L(11.6, 12, 21, 12),
    L(17, 12, 17, 15.6),
    L(20, 12, 20, 15.2),
  ]),
  def("flag", "Meta", "Milestone", "Meta", "Jalon", "Meilenstein", ["meta", "hito", "logro", "bandera", "flag", "milestone", "goal", "checkpoint", "etapa", "objetivo"], [
    L(6, 3, 6, 21),
    P([[6, 4], [19, 4], [15.8, 8], [19, 12], [6, 12]], true),
  ]),
  def("book", "Teoría", "Theory", "Teoria", "Théorie", "Theorie", ["teoria", "libro", "estudio", "contenido", "conocimiento", "book", "theory", "study", "learn", "curso", "definicion"], [
    P([[4, 5.8], [11, 7.4], [11, 19.4], [4, 19.4]], true),
    P([[20, 5.8], [13, 7.4], [13, 19.4], [20, 19.4]], true),
    L(12, 7.4, 12, 20),
  ]),
  def("cap", "Educación", "Education", "Educação", "Éducation", "Bildung", ["educacion", "formacion", "curso", "escuela", "aprendizaje", "education", "learning", "course", "academia", "taller", "estudiante"], [
    P([[2.6, 9.4], [12, 4.8], [21.4, 9.4], [12, 14]], true),
    P([[6.8, 11.8], [6.8, 16.8], [12, 19], [17.2, 16.8], [17.2, 11.8]]),
    L(21, 9.4, 21, 15),
  ]),
  def("globe", "Global", "Global", "Global", "Global", "Global", ["global", "internacional", "mundo", "pais", "global", "international", "world", "exportacion", "mercado", "region"], [
    C(12, 12, 8.4),
    L(12, 3.6, 12, 20.4),
    L(3.6, 12, 20.4, 12),
    P([[8.2, 4.6], [10.4, 8.2], [10.8, 12], [10.4, 15.8], [8.2, 19.4]]),
    P([[15.8, 4.6], [13.6, 8.2], [13.2, 12], [13.6, 15.8], [15.8, 19.4]]),
  ]),
  def("pin", "Ubicación", "Location", "Localização", "Localisation", "Standort", ["ubicacion", "lugar", "zona", "ciudad", "location", "pin", "place", "region", "local", "direccion", "territorio"], [
    P([[12, 21.2], [6.2, 12.8], [5, 9], [6.8, 5.4], [10, 3.8], [14, 3.8], [17.2, 5.4], [19, 9], [17.8, 12.8]], true),
    C(12, 9.2, 2.4),
  ]),
  def("plane", "Envío", "Shipping", "Envio", "Expédition", "Versand", ["envio", "avion", "entrega", "aerolinea", "shipping", "plane", "delivery", "importacion", "viaje"], [
    P([[21.2, 2.8], [3, 10.4], [10.4, 12.8], [13, 20.6], [15, 14.2]], true),
    L(10.4, 12.8, 16.4, 7.4),
  ]),
  def("box", "Producto", "Product", "Produto", "Produit", "Produkt", ["producto", "caja", "paquete", "articulo", "item", "product", "box", "package", "skU", "catalogo", "bien"], [
    P([[4, 7.4], [12, 3.6], [20, 7.4], [20, 16.8], [12, 20.6], [4, 16.8]], true),
    P([[4, 7.4], [12, 11.2], [20, 7.4]]),
    L(12, 11.2, 12, 20.6),
  ]),
  def("truck", "Logística", "Logistics", "Logística", "Logistique", "Logistik", ["logistica", "camion", "transporte", "reparto", "entrega", "logistics", "truck", "delivery", "supply", "cadena", "distribucion"], [
    P([[3, 7], [14, 7], [14, 17], [3, 17]], true),
    P([[14, 10.4], [18.2, 10.4], [21, 13.4], [21, 17], [14, 17]]),
    C(7, 18.2, 1.8),
    C(17.4, 18.2, 1.8),
  ]),
  def("doc", "Documento", "Document", "Documento", "Document", "Dokument", ["documento", "informe", "archivo", "texto", "document", "report", "file", "guia", "manual", "contrato", "ficha"], [
    P([[6, 3], [14, 3], [19, 8], [19, 21], [6, 21]], true),
    P([[14, 3], [14, 8], [19, 8]]),
    L(9, 12.2, 16, 12.2),
    L(9, 15.6, 16, 15.6),
  ]),
  def("folder", "Categoría", "Category", "Categoria", "Catégorie", "Kategorie", ["categoria", "carpeta", "tipo", "clase", "category", "folder", "type", "grupo", "seccion", "familia", "clasificacion"], [
    P([[3, 6.4], [9, 6.4], [11, 8.8], [21, 8.8], [21, 19.2], [3, 19.2]], true),
  ]),
  def("chat", "Atención", "Support", "Atendimento", "Assistance", "Betreuung", ["atencion", "chat", "conversacion", "mensaje", "soporte", "support", "chat", "message", "comunicacion", "servicio", "consulta"], [
    P([[4, 4.8], [20, 4.8], [20, 16], [11, 16], [7, 20], [7, 16], [4, 16]], true),
    D(8.4, 10.4, 0.9), D(12, 10.4, 0.9), D(15.6, 10.4, 0.9),
  ]),
  def("bell", "Aviso", "Alert", "Aviso", "Alerte", "Hinweis", ["aviso", "notificacion", "recordatorio", "alarma", "alert", "notification", "bell", "reminder", "novedad"], [
    P([[6.8, 17], [5.6, 11], [7.4, 6.8], [12, 4.8], [16.6, 6.8], [18.4, 11], [17.2, 17]]),
    L(6.8, 17, 17.2, 17),
    D(12, 20, 1.4),
    D(12, 3.6, 0.9),
  ]),
  def("alert", "Riesgo", "Risk", "Risco", "Risque", "Risiko", ["riesgo", "peligro", "alerta", "advertencia", "problema", "risk", "warning", "alert", "dolor", "error", "fallo", "amenaza"], [
    P([[12, 3.4], [21.6, 19.2], [2.4, 19.2]], true),
    L(12, 9, 12, 14),
    D(12, 16.6, 0.95),
  ]),
  def("question", "Duda", "Question", "Dúvida", "Question", "Frage", ["duda", "pregunta", "question", "faq", "incognita", "reto", "desafio", "por que", "como"], [
    C(12, 12, 8.4),
    P([[9, 9.4], [9.8, 7.6], [12.2, 6.9], [14.4, 7.8], [15, 10], [14, 11.6], [12, 12.8], [12, 14.8]]),
    D(12, 17.4, 1),
  ]),
  def("tool", "Servicio", "Service", "Serviço", "Service", "Service", ["servicio", "herramienta", "soporte", "mantenimiento", "service", "tool", "support", "instalacion", "reparacion", "asistencia"], [
    P([[4.5, 19.5], [14.2, 9.8]]),
    C(16.6, 7.2, 3.4),
    P([[14.2, 9.6], [11.8, 7.2], [9.4, 9.6]]),
  ]),
  def("hammer", "Trabajo", "Work", "Trabalho", "Travail", "Arbeit", ["trabajo", "fuerza", "esfuerzo", "construccion", "obra", "work", "hammer", "build", "esfuerzo", "ejecucion", "accion"], [
    P([[12, 4], [20.4, 6.6], [18.6, 11.6], [10.2, 9]], true),
    L(14.6, 10.2, 5.6, 19.4),
  ]),
  def("link", "Conexión", "Connection", "Conexão", "Connexion", "Verbindung", ["conexion", "enlace", "integracion", "relacion", "connection", "link", "integration", "union", "puente", "vinculo"], [
    P([[9.4, 14.6], [6.4, 17.6], [4.4, 17.6], [3.2, 16.4], [3.2, 14.4], [6.2, 11.4], [8.2, 11.4]]),
    P([[14.6, 9.4], [17.6, 6.4], [19.6, 6.4], [20.8, 7.6], [20.8, 9.6], [17.8, 12.6], [15.8, 12.6]]),
    L(9, 15, 15, 9),
  ]),
  def("layers", "Niveles", "Levels", "Níveis", "Niveaux", "Ebenen", ["niveles", "capas", "estructura", "nivel", "levels", "layers", "stack", "arquitectura", "escalones", "profundidad", "jerarquia"], [
    P([[12, 3.2], [21.2, 8], [12, 12.8], [2.8, 8]], true),
    P([[2.8, 12], [12, 16.8], [21.2, 12]]),
    P([[2.8, 16], [12, 20.8], [21.2, 16]]),
  ]),
  def("grid", "Tipos", "Types", "Tipos", "Types", "Typen", ["tipos", "tipo", "matriz", "cuadricula", "clasificacion", "types", "grid", "matrix", "variantes", "modelos", "categoria"], [
    P([[4, 4], [20, 4], [20, 20], [4, 20]], true),
    L(9.3, 4, 9.3, 20),
    L(14.7, 4, 14.7, 20),
    L(4, 9.3, 20, 9.3),
    L(4, 14.7, 20, 14.7),
  ]),
  def("scale", "Balance", "Balance", "Balanço", "Équilibre", "Waage", ["balance", "legal", "justicia", "equilibrio", "comparacion", "balance", "legal", "scale", "tradeoff", "equidad", "norma"], [
    L(12, 4, 12, 20),
    L(5, 7, 19, 7),
    L(5, 7, 2.6, 13),
    L(5, 7, 7.4, 13),
    P([[2, 13], [8, 13]]),
    L(19, 7, 16.6, 13),
    L(19, 7, 21.4, 13),
    P([[16, 13], [22, 13]]),
    L(8, 20, 16, 20),
  ]),
  def("phone", "Contacto", "Contact", "Contato", "Contact", "Kontakt", ["contacto", "telefono", "movil", "llamada", "phone", "mobile", "contact", "call", "canal", "whatsapp"], [
    P([[7, 3], [17, 3], [17, 21], [7, 21]], true),
    L(10.6, 18, 13.4, 18),
    L(11.2, 5.6, 12.8, 5.6),
  ]),
  def("mail", "Correo", "Email", "E-mail", "E-mail", "E-Mail", ["correo", "email", "mail", "mensaje", "newsletter", "campaña", "comunicado", "buzon"], [
    P([[3, 6], [21, 6], [21, 18], [3, 18]], true),
    P([[3, 7], [12, 13], [21, 7]]),
  ]),
  def("home", "Hogar", "Home", "Lar", "Foyer", "Zuhause", ["hogar", "casa", "vivienda", "familiar", "home", "house", "residencial", "domestico"], [
    P([[3, 11], [12, 4], [21, 11]]),
    P([[5.2, 10], [5.2, 20], [18.8, 20], [18.8, 10]]),
    P([[9.8, 20], [9.8, 14], [14.2, 14], [14.2, 20]]),
  ]),
  def("leaf", "Sostenible", "Sustainable", "Sustentável", "Durable", "Nachhaltig", ["sostenible", "naturaleza", "verde", "ecologia", "sustentable", "sustainable", "green", "leaf", "naturaleza", "impacto", "eco"], [
    P([[4.8, 19.2], [5.8, 12.4], [9.4, 7.6], [15.4, 4.4], [20.2, 4.2], [20, 9], [17, 14.8], [12, 17.8]], true),
    L(4.8, 19.2, 15.4, 8.6),
  ]),
  def("bolt", "Energía", "Energy", "Energia", "Énergie", "Energie", ["energia", "rapidez", "chispa", "innovacion", "electricidad", "energy", "bolt", "fast", "power", "disrupcion", "impacto"], [
    P([[13.2, 2.2], [5, 13], [11, 13], [10.2, 21.8], [19, 10.8], [13, 10.8]], true),
  ]),
  def("trophy", "Premio", "Award", "Prêmio", "Prix", "Preis", ["premio", "logro", "exito", "reconocimiento", "award", "trophy", "win", "éxito", "exito", "galardon", "resultado"], [
    P([[8, 3.8], [16, 3.8], [16, 9], [14, 13], [10, 13], [8, 9]], true),
    P([[8, 5], [4, 5], [4.2, 8.8], [8, 11]]),
    P([[16, 5], [20, 5], [19.8, 8.8], [16, 11]]),
    L(12, 13, 12, 17),
    L(8.6, 20, 15.4, 20),
    L(10, 17, 14, 17),
  ]),
  def("compass", "Guía", "Guide", "Guia", "Guide", "Leitfaden", ["guia", "rumbo", "direccion", "navegacion", "guide", "compass", "direction", "roadmap", "brújula", "brujula", "norte"], [
    C(12, 12, 8.4),
    P([[16.4, 7.6], [13.4, 13.4], [7.6, 16.4], [10.6, 10.6]], true),
    D(12, 12, 0.8),
  ]),
  def("megaphone", "Marketing", "Marketing", "Marketing", "Marketing", "Marketing", ["marketing", "promocion", "difusion", "publicidad", "megafono", "marketing", "promotion", "campaign", "campaña", "voz", "comunicacion"], [
    P([[3, 9.6], [13, 5.6], [13, 18.4], [3, 14.4]], true),
    L(6.4, 15, 6.4, 19.6),
    L(15.4, 8.4, 20.4, 6.6),
    L(15.6, 12, 21, 12),
    L(15.4, 15.6, 20.4, 17.4),
  ]),
  def("briefcase", "Negocio", "Business", "Negócio", "Affaires", "Geschäft", ["negocio", "empresa", "puesto", "trabajo", "cargo", "business", "briefcase", "job", "professional", "servicio", "oferta"], [
    P([[3, 7.6], [21, 7.6], [21, 19.4], [3, 19.4]], true),
    P([[9, 7.6], [9, 4.8], [15, 4.8], [15, 7.6]]),
    L(3, 12.6, 21, 12.6),
    D(12, 12.6, 1),
  ]),
  def("factory", "Industria", "Industry", "Indústria", "Industrie", "Industrie", ["industria", "fabrica", "produccion", "planta", "manufactura", "industry", "factory", "production", "operacion", "cadena", "taller"], [
    P([[3, 20], [3, 10.4], [8, 13.2], [8, 10.4], [13, 13.2], [13, 10.4], [18, 13.2], [18, 6], [21, 6], [21, 20]], true),
    D(7, 17, 0.9), D(11.4, 17, 0.9), D(15.8, 17, 0.9),
  ]),
  def("filter", "Segmento", "Segment", "Segmento", "Segment", "Segment", ["segmento", "filtro", "seleccion", "criterio", "embudo", "segment", "filter", "embudo", "enfoque", "seleccion"], [
    P([[3, 4.8], [21, 4.8], [14, 12], [14, 20], [10, 18.2], [10, 12]], true),
  ]),
];

export const BREAKDOWN_ICON_IDS: readonly BreakdownIconId[] = BREAKDOWN_ICONS.map((d) => d.id);

const ICON_BY_ID: Record<string, BreakdownIconDef> = Object.fromEntries(BREAKDOWN_ICONS.map((d) => [d.id, d]));

export function isBreakdownIcon(v: unknown): v is BreakdownIconId {
  return typeof v === "string" && Object.prototype.hasOwnProperty.call(ICON_BY_ID, v);
}

export function breakdownIconOf(id: unknown): BreakdownIconDef | null {
  return typeof id === "string" && Object.prototype.hasOwnProperty.call(ICON_BY_ID, id) ? ICON_BY_ID[id] : null;
}

export function breakdownIconLabel(
  id: BreakdownIconId,
  lang: Lang = "es",
): string {
  const d = ICON_BY_ID[id];
  if (!d) return "";
  return cxPick<string>(d.label, lang);
}

/** Normaliza texto para buscar palabras clave (minúsculas, sin tildes). */
function foldText(raw: string): string {
  return raw
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9ñü\s+/#-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Sugiere un icono semántico a partir del texto del ítem (determinista). */
export function suggestBreakdownIcon(text: string): BreakdownIconId {
  const t = foldText(String(text ?? ""));
  if (!t) return "layers";
  let best: BreakdownIconId = "layers";
  let bestScore = 0;
  for (const d of BREAKDOWN_ICONS) {
    let score = 0;
    for (const kw of d.keywords) {
      const k = foldText(kw);
      if (!k) continue;
      if (t === k) score += 8 + k.length;
      else if (new RegExp(`(^|[^a-z0-9])${k.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}([^a-z0-9]|$)`).test(t)) score += 5 + k.length * 0.6;
      else if (k.length >= 4 && t.includes(k)) score += 2 + k.length * 0.25;
    }
    if (score > bestScore) {
      bestScore = score;
      best = d.id;
    }
  }
  return best;
}

/* ------------------------------------------------------------------ */
/* SVG (interfaz, HTML interactivo y sitio)                            */
/* ------------------------------------------------------------------ */

function f(n: number): string {
  return String(Math.round(n * 100) / 100);
}

function arcPathD(cx: number, cy: number, r: number, a0: number, a1: number): string {
  const r0 = (a0 * Math.PI) / 180;
  const r1 = (a1 * Math.PI) / 180;
  const x0 = cx + r * Math.cos(r0);
  const y0 = cy + r * Math.sin(r0);
  const x1 = cx + r * Math.cos(r1);
  const y1 = cy + r * Math.sin(r1);
  const large = Math.abs(a1 - a0) > 180 ? 1 : 0;
  const sweep = a1 >= a0 ? 1 : 0;
  return `M ${f(x0)} ${f(y0)} A ${f(r)} ${f(r)} 0 ${large} ${sweep} ${f(x1)} ${f(y1)}`;
}

/** Elementos SVG internos del icono (sin <svg>; coordenadas 24×24, currentColor). */
export function breakdownIconSvgInner(id: BreakdownIconId): string {
  const d = ICON_BY_ID[id];
  if (!d) return "";
  const parts: string[] = [];
  for (const s of d.strokes) {
    if (s.t === "line") {
      parts.push(`<line x1="${f(s.x1)}" y1="${f(s.y1)}" x2="${f(s.x2)}" y2="${f(s.y2)}"/>`);
    } else if (s.t === "circle") {
      parts.push(`<circle cx="${f(s.cx)}" cy="${f(s.cy)}" r="${f(s.r)}"/>`);
    } else if (s.t === "dot") {
      parts.push(`<circle cx="${f(s.cx)}" cy="${f(s.cy)}" r="${f(s.r)}" fill="currentColor" stroke="none"/>`);
    } else if (s.t === "poly") {
      const pts = s.pts.map((p) => `${f(p[0])},${f(p[1])}`).join(" ");
      parts.push(s.closed ? `<polygon points="${pts}"/>` : `<polyline points="${pts}"/>`);
    } else if (s.t === "arc") {
      parts.push(`<path d="${arcPathD(s.cx, s.cy, s.r, s.a0, s.a1)}"/>`);
    }
  }
  return parts.join("");
}

/** SVG completo del icono (line-art, currentColor). */
export function breakdownIconSvg(
  id: BreakdownIconId,
  opts: { size?: number; className?: string; strokeWidth?: number } = {},
): string {
  const size = typeof opts.size === "number" && Number.isFinite(opts.size) && opts.size > 0 ? opts.size : 16;
  const sw = typeof opts.strokeWidth === "number" && Number.isFinite(opts.strokeWidth) && opts.strokeWidth > 0 ? opts.strokeWidth : 1.9;
  const cls = opts.className ? ` class="${String(opts.className).replace(/"/g, "")}"` : "";
  return `<svg${cls} width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${breakdownIconSvgInner(id)}</svg>`;
}
