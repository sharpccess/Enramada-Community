/**
 * «Sorpréndeme» — iconos ilustrados automáticos (texto plano del título →
 * `node.iconArt`). Módulo PURO (sin React, DOM ni tienda).
 *
 * Pensado para el «Sorpréndeme» completo (`kind === "both"`): se llama justo
 * después de `applyPresetLookToDoc` (que NO toca iconos) y en el MISMO
 * changeset. Reglas:
 *  - Sólo asigna a nodos SIN icono: si el nodo ya trae `node.icon` (marca
 *    ligera) o `node.iconArt` (icono ilustrado, aunque sea de una colección
 *    retirada), se respeta y no se reemplaza nunca.
 *  - Coincidencia semántica ES/EN por palabras del título (sin acentos,
 *    mayúsculas ni plural simple): pago/dinero→finanzas, cliente/persona/
 *    equipo→personas, fecha/calendario→calendario, riesgo/alerta→aviso,
 *    idea/bombilla→bombilla, meta/objetivo→diana, comunicación/chat→chat,
 *    seguridad/candado→candado, datos/gráfico→datos, web/globo→web, etc.
 *    Los ids son REALES de `/iconos/catalogo.json` (Fluent 3D o Isocons;
 *    nunca `d3/` retirado).
 *  - Si el título no coincide: respaldo determinista rotando la colección
 *    temática de la receta (Fluent 3D por defecto), sin repetir mientras la
 *    colección tenga iconos libres y evitando repetir el icono anterior.
 *  - Determinista: mismo doc + receta + seed ⇒ mismo resultado; idempotente.
 */
import type { DesignPreset, DesignPresetNiche } from "./designPresets";
import { isIconArtId } from "./iconLibrary";
import type { EnramadaDoc, EnramadaNode } from "./model";

/** Regla semántica: palabras clave ES/EN (normalizadas) → iconos válidos del catálogo. */
export interface SurpriseIconRule {
  id: string;
  words: readonly string[];
  icons: readonly string[];
}

/** Mapa semántico ES/EN de títulos → iconos ilustrados reales del catálogo. */
export const SURPRISE_ICON_RULES: readonly SurpriseIconRule[] = [
  {
    id: "finanzas",
    words: [
      "pago", "pagos", "pagar", "cobro", "cobrar", "factura", "facturas", "facturacion", "dinero",
      "cash", "money", "costo", "costos", "coste", "costes", "precio", "precios", "presupuesto",
      "presupuestos", "budget", "budgets", "ingreso", "ingresos", "venta", "ventas", "sale", "sales",
      "revenue", "income", "moneda", "monedas", "coin", "coins", "banco", "bank", "bancos",
      "finanza", "finanzas", "finance", "financial", "inversion", "inversiones", "invest",
      "investment", "ahorro", "ahorros", "savings", "credito", "creditos", "credit", "nomina",
      "price", "pricing", "gasto", "gastos", "expense", "expenses", "margen", "profit", "ganancia",
      "ganancias", "payment", "payments", "pay", "invoice", "invoices", "billing", "salary",
      "salaries", "checkout",
    ],
    icons: [
      "fluent3d/money-bag",
      "fluent3d/coin",
      "fluent3d/dollar-banknote",
      "fluent3d/credit-card",
      "fluent3d/bank",
      "iso/account-balance-wallet",
      "fluent3d/chart-increasing-with-yen",
    ],
  },
  {
    id: "personas",
    words: [
      "cliente", "clientes", "customer", "customers", "persona", "personas", "person", "people",
      "usuario", "usuarios", "user", "users", "equipo", "equipos", "team", "teams", "grupo",
      "grupos", "group", "groups", "comunidad", "comunidades", "community", "publico", "audiencia",
      "audience", "miembro", "miembros", "member", "members", "colaborador", "colaboradores",
      "talento", "talents", "rrhh", "staff", "crew", "squad", "tribu", "tribu",
    ],
    icons: ["iso/group", "iso/person", "iso/groups", "iso/person-2", "iso/group-add", "iso/communities"],
  },
  {
    id: "calendario",
    words: [
      "fecha", "fechas", "date", "dates", "calendario", "calendarios", "calendar", "evento",
      "eventos", "event", "events", "plazo", "plazos", "deadline", "reunion", "reuniones",
      "meeting", "meetings", "cita", "citas", "agenda", "horario", "horarios", "schedule",
      "semana", "semanas", "week", "weeks", "mes", "meses", "month", "months", "dia", "dias",
      "day", "days", "ano", "anos", "year", "years", "trimestre", "quarter", "hito", "hitos",
      "milestone", "milestones",
    ],
    icons: [
      "fluent3d/calendar",
      "fluent3d/spiral-calendar",
      "fluent3d/tear-off-calendar",
      "fluent3d/alarm-clock",
      "iso/event-list",
    ],
  },
  {
    id: "riesgo",
    words: [
      "riesgo", "riesgos", "risk", "risks", "alerta", "alertas", "alert", "alerts", "aviso",
      "avisos", "warning", "warnings", "problema", "problemas", "problem", "issues", "issue",
      "error", "errores", "fallo", "fallos", "peligro", "peligros", "danger", "peligrosa",
      "emergencia", "emergencias", "emergency", "bloqueo", "bloqueos", "blocker", "critico",
      "critica", "critical", "incidente", "incidentes", "incident",
    ],
    icons: [
      "fluent3d/warning",
      "fluent3d/high-voltage",
      "iso/data-alert",
      "iso/emergency",
      "fluent3d/bomb",
      "iso/error-med",
    ],
  },
  {
    id: "idea",
    words: [
      "idea", "ideas", "bombilla", "bombillas", "bulb", "lightbulb", "lightbulbs", "creatividad",
      "creative", "creativo", "creativa", "creativos", "creativas", "inspiracion", "inspiration",
      "insight", "insights", "ocurrencia", "ocurrencias", "invento", "inventos", "invention",
      "chispa", "chispas", "spark", "sparks", "imaginacion", "imagination",
    ],
    icons: ["fluent3d/light-bulb", "fluent3d/crystal-ball", "fluent3d/glowing-star", "fluent3d/sparkles"],
  },
  {
    id: "meta",
    words: [
      "meta", "metas", "objetivo", "objetivos", "goal", "goals", "target", "targets", "proposito",
      "propositos", "purpose", "kpi", "kpis", "okr", "okrs", "resultado", "resultados", "result",
      "results", "logro", "logros", "achievement", "vision", "mision", "mission", "rumbo",
      "estrategia", "strategia", "strategy", "plan", "planes", "planificacion", "planning",
      "roadmap", "cronograma", "timeline", "proyecto", "proyectos", "project", "projects",
    ],
    icons: ["fluent3d/bullseye", "fluent3d/trophy", "fluent3d/rocket", "iso/flag", "fluent3d/goal-net"],
  },
  {
    id: "comunicacion",
    words: [
      "comunicacion", "comunicaciones", "communication", "communications", "chat", "chats",
      "mensaje", "mensajes", "message", "messages", "hablar", "conversacion", "conversaciones",
      "conversation", "correo", "correos", "email", "emails", "mail", "mails", "carta", "cartas",
      "letter", "contacto", "contactos", "contact", "llamada", "llamadas", "call", "calls",
      "telefono", "telefonos", "phone", "phones", "notificacion", "notificaciones", "notification",
      "notifications", "newsletter", "boletin", "boletines",
    ],
    icons: [
      "iso/communication",
      "iso/bubble",
      "iso/bubbles",
      "fluent3d/envelope",
      "fluent3d/e-mail",
      "fluent3d/mobile-phone",
      "fluent3d/loudspeaker",
    ],
  },
  {
    id: "seguridad",
    words: [
      "seguridad", "security", "seguro", "segura", "safe", "safety", "candado", "candados", "lock",
      "locks", "locked", "cerradura", "cerraduras", "clave", "claves", "password", "passwords",
      "contrasena", "contrasenas", "privacidad", "privacy", "proteccion", "protection", "escudo",
      "escudos", "shield", "shields", "cifrado", "cifrada", "encrypted", "encryption", "acceso",
      "accesos", "access", "permiso", "permisos", "permission", "permissions", "autenticacion",
      "authentication",
    ],
    icons: [
      "fluent3d/locked",
      "fluent3d/locked-with-key",
      "fluent3d/key",
      "fluent3d/shield",
      "iso/security",
      "iso/encrypted",
    ],
  },
  {
    id: "datos",
    words: [
      "dato", "datos", "data", "grafico", "graficos", "grafica", "graficas", "chart", "charts",
      "graph", "graphs", "estadistica", "estadisticas", "statistic", "statistics", "analisis",
      "analysis", "analitica", "analiticas", "analytics", "metrica", "metricas", "metric", "metrics",
      "indicador", "indicadores", "indicator", "indicators", "informe", "informes", "report",
      "reports", "medicion", "mediciones", "measure", "medir", "tablero", "dashboard", "dashboard",
      "rendimiento", "performance", "conversion", "conversions",
    ],
    icons: [
      "fluent3d/bar-chart",
      "fluent3d/chart-increasing",
      "fluent3d/chart-decreasing",
      "iso/analytics",
      "iso/bar-chart",
      "iso/chart-data",
    ],
  },
  {
    id: "web",
    words: [
      "web", "webs", "website", "sitio", "sitios", "site", "sites", "internet", "online", "globo",
      "globe", "mundo", "world", "global", "nube", "cloud", "clouds", "red", "redes", "network",
      "networks", "portal", "portales", "pagina", "paginas", "page", "pages", "dominio", "dominios",
      "domain", "servidor", "servidores", "server", "servers", "hosting", "online",
    ],
    icons: [
      "fluent3d/globe-with-meridians",
      "fluent3d/globe-showing-americas",
      "fluent3d/globe-showing-europe-africa",
      "fluent3d/cloud",
      "fluent3d/wireless",
      "fluent3d/world-map",
    ],
  },
  {
    id: "lanzamiento",
    words: [
      "lanzamiento", "lanzamientos", "launch", "launches", "lanzar", "despegar", "despegue",
      "cohete", "cohetes", "rocket", "rockets", "inicio", "inicios", "start", "starts", "arranque",
      "kickoff", "kick-off", "estreno", "estrenos", "release", "releases", "version", "versiones",
      "beta", "alpha", "salida", "salidas",
    ],
    icons: ["fluent3d/rocket", "iso/rocket", "iso/rocket-launch", "iso/start", "iso/apps"],
  },
  {
    id: "celebracion",
    words: [
      "premio", "premios", "award", "awards", "trofeo", "trofeos", "trophy", "trophies", "medalla",
      "medallas", "medal", "medals", "celebracion", "celebraciones", "celebration", "celebrar",
      "celebrate", "fiesta", "fiestas", "party", "parties", "regalo", "regalos", "gift", "gifts",
      "cumpleanos", "birthday", "aniversario", "anniversary", "graduacion", "graduation",
      "reconocimiento", "reconocimientos", "felicitacion", "felicitaciones",
    ],
    icons: [
      "fluent3d/trophy",
      "fluent3d/party-popper",
      "fluent3d/1st-place-medal",
      "fluent3d/wrapped-gift",
      "fluent3d/confetti-ball",
      "fluent3d/balloon",
    ],
  },
  {
    id: "educacion",
    words: [
      "curso", "cursos", "course", "courses", "clase", "clases", "class", "classes", "lesson",
      "lessons", "leccion", "lecciones", "aprendizaje", "learning", "aprender", "learn", "estudio",
      "estudios", "study", "escuela", "escuelas", "school", "colegio", "universidad", "university",
      "educacion", "education", "libro", "libros", "book", "books", "lectura", "lecturas", "reading",
      "taller", "talleres", "workshop", "workshops", "capacitacion", "training", "tema", "temas",
      "unidad", "unidades", "modulo", "modulos", "modulo", "silabo", "temario",
    ],
    icons: [
      "fluent3d/books",
      "fluent3d/open-book",
      "fluent3d/school",
      "fluent3d/pencil",
      "fluent3d/blue-book",
      "fluent3d/bookmark",
    ],
  },
  {
    id: "planificacion",
    words: [
      "tarea", "tareas", "task", "tasks", "actividad", "actividades", "activity", "activities",
      "checklist", "pendiente", "pendientes", "paso", "pasos", "step", "steps", "fase", "fases",
      "phase", "phases", "etapa", "etapas", "stage", "stages", "proceso", "procesos", "process",
      "flujo", "flujos", "workflow", "procedimiento", "procedimientos", "lista", "listas", "list",
      "lists", "documento", "documentos", "document", "documents", "archivo", "archivos", "file",
      "files", "carpeta", "carpetas", "folder", "folders", "enlace", "enlaces", "link", "links",
      "conexion", "conexiones", "connection", "conexiones", "estructura", "estructuras", "structure",
    ],
    icons: [
      "fluent3d/clipboard",
      "fluent3d/check-mark-button",
      "fluent3d/page-facing-up",
      "fluent3d/file-folder",
      "fluent3d/link",
      "fluent3d/puzzle-piece",
      "iso/view-timeline",
    ],
  },
  {
    id: "tecnologia",
    words: [
      "codigo", "codigos", "code", "coding", "desarrollo", "development", "dev", "software", "app",
      "apps", "aplicacion", "aplicaciones", "application", "applications", "programacion",
      "programming", "tecnologia", "tecnologias", "technology", "technologies", "tech", "sistema",
      "sistemas", "system", "systems", "servicio", "servicios", "service", "services", "api", "apis",
      "base", "bases", "database", "deploy", "deployment", "infraestructura",
      "infrastructure", "servidor", "servidores", "digital", "digitales", "plataforma",
      "plataformas", "platform", "producto", "productos", "product", "products",
    ],
    icons: [
      "fluent3d/laptop",
      "fluent3d/desktop-computer",
      "iso/deployed-code",
      "iso/deploy-code-upload",
      "fluent3d/gear",
      "fluent3d/bug",
    ],
  },
  {
    id: "marketing",
    words: [
      "marketing", "publicidad", "advertising", "campana", "campanas", "campaign", "campaigns",
      "promocion", "promociones", "promotion", "promo", "difusion", "anuncio", "anuncios", "ad",
      "ads", "marca", "marcas", "brand", "branding", "redes", "social", "sociales", "instagram",
      "facebook", "tiktok", "youtube", "contenido", "contenidos", "content", "contenidos",
      "diseno", "disenos", "design", "designs", "arte", "art",
      "pintura", "dibujo", "foto", "fotos", "fotografia", "video", "videos",
      "audiovisual", "podcast", "podcasts", "streaming",
    ],
    icons: [
      "fluent3d/megaphone",
      "fluent3d/loudspeaker",
      "fluent3d/party-popper",
      "fluent3d/camera",
      "fluent3d/artist-palette",
      "fluent3d/film-frames",
    ],
  },
  {
    id: "salud",
    words: [
      "salud", "health", "medico", "medica", "medical", "medicina", "medicine", "bienestar",
      "wellness", "wellbeing", "cuidado", "cuidados", "care", "ejercicio", "ejercicios", "exercise",
      "deporte", "deportes", "sport", "sports", "nutricion", "nutrition", "hospital", "clinica",
      "clinic", "terapia", "therapy", "descanso", "rest", "sueno", "sleep", "energia", "energy",
      "estres", "stress", "ansiedad", "anxiety", "mente", "mind", "cuerpo", "body",
    ],
    icons: [
      "fluent3d/stethoscope",
      "fluent3d/red-apple",
      "fluent3d/medical-symbol",
      "fluent3d/sports-medal",
      "iso/heart-check",
      "fluent3d/ambulance",    ],
  },
  {
    id: "viajes",
    words: [
      "viaje", "viajes", "travel", "travels", "trip", "trips", "destino", "destinos", "destination",
      "destinations", "vuelo", "vuelos", "flight", "flights", "avion", "aviones", "plane", "planes",
      "tren", "trenes", "train", "trains", "coche", "coches", "car", "cars", "auto", "autos",
      "ruta", "rutas", "route", "routes", "camino", "caminos", "mapa", "mapas", "map", "maps",
      "ubicacion", "ubicaciones", "location", "locations", "direccion", "direcciones", "address",
      "transporte", "transport", "logistica", "logistics", "envio", "envios", "shipping",
      "delivery", "hotel", "hoteles", "alojamiento", "tour", "tours", "excursion",
    ],
    icons: [
      "fluent3d/airplane",
      "fluent3d/luggage",
      "fluent3d/world-map",
      "fluent3d/round-pushpin",
      "fluent3d/automobile",
      "iso/directions",
    ],
  },
  {
    id: "hogar",
    words: [
      "casa", "casas", "hogar", "hogares", "home", "homes", "house", "houses", "oficina", "oficinas",
      "office", "offices", "sede", "sedes", "local", "locales", "edificio", "edificios", "building",
      "buildings", "empresa", "empresas", "company", "companies", "negocio", "negocios",
      "business", "businesses", "despacho", "despachos", "sucursal", "sucursales", "branch",
      "branches", "instalacion", "instalaciones", "facility", "facilities",
    ],
    icons: [
      "fluent3d/house",
      "fluent3d/house-with-garden",
      "fluent3d/office-building",
      "fluent3d/briefcase",
      "fluent3d/convenience-store",
    ],
  },
  {
    id: "busqueda",
    words: [
      "busqueda", "busquedas", "search", "searches", "buscar", "investigacion", "investigaciones",
      "research", "investigar", "explorar", "exploracion", "exploration", "explore", "analizar",
      "analiza", "revisar", "revision", "revisiones", "review", "reviews", "auditoria", "auditorias",
      "audit", "audits", "lupa", "descubrir", "descubrimiento", "discovery", "diagnostico",
      "diagnosis", "estudio", "estudiar",
    ],
    icons: [
      "fluent3d/magnifying-glass-tilted-left",
      "fluent3d/magnifying-glass-tilted-right",
      "fluent3d/telescope",
      "fluent3d/microscope",
      "iso/manage-search",
    ],
  },
  {
    id: "soporte",
    words: [
      "soporte", "support", "ayuda", "ayudas", "help", "asistencia", "assistance", "atencion",
      "atencion", "service", "servicio", "servicios", "soporte", "ticket", "tickets", "consulta",
      "consultas", "pregunta", "preguntas", "question", "questions", "duda", "dudas", "guia",
      "guias", "guide", "guides", "manual", "manuales", "faq", "faqs", "chat", "contacto",
    ],
    icons: [
      "iso/support-agent",
      "iso/question-exchange",
      "fluent3d/sos-button",
      "fluent3d/information",
      "fluent3d/red-question-mark",
    ],
  },
  {
    id: "calidad",
    words: [
      "calidad", "quality", "verificacion", "verificaciones", "verification", "verificar", "validar",
      "validacion", "validation", "aprobacion", "approval", "aprobar", "approve", "check", "checks",
      "chequeo", "chequeos", "control", "controles", "prueba", "pruebas", "test", "tests", "testing",
      "qa", "conforme", "cumplimiento", "compliance", "norma", "normas", "estandar", "estandares",
      "standard", "standards", "listo", "lista", "done", "ok", "exito", "success", "completado",
      "completada", "finished",
    ],
    icons: [
      "fluent3d/check-mark-button",
      "fluent3d/check-box-with-check",
      "fluent3d/check-mark",
      "iso/check-circle",
      "iso/check",
      "iso/done-outline",    ],
  },
  {
    id: "crecimiento",
    words: [
      "crecimiento", "growth", "crecer", "crece", "mejora", "mejoras", "improvement", "improvements",
      "optimizar", "optimizacion", "optimization", "optimize", "evolucion", "evolution", "evolucionar",
      "escala", "escalar", "scale", "scaling", "expancion", "expansion", "expandir", "expand",
      "semilla", "semillas", "seed", "seeds", "planta", "plantas", "plant", "plants", "arbol",
      "arboles", "tree", "trees", "jardin", "jardineria", "garden", "gardening", "florecer",
      "flor", "flores", "flower", "flowers", "cosecha", "harvest", "siembra", "sembrar", "cultivo",
      "cultivos", "cultivo", "verde", "verdes", "green", "sostenible", "sostenibilidad",
      "sustainability", "sustentable",
    ],
    icons: [
      "fluent3d/seedling",
      "fluent3d/potted-plant",
      "fluent3d/tulip",
      "fluent3d/deciduous-tree",
      "fluent3d/chart-increasing",
      "iso/trending-up",
    ],
  },
];

/** Colecciones temáticas de respaldo (Fluent 3D por defecto, ids reales). */
const POOL_LAUNCH = [
  "fluent3d/rocket", "fluent3d/party-popper", "fluent3d/trophy", "fluent3d/megaphone",
  "fluent3d/wrapped-gift", "fluent3d/chart-increasing", "fluent3d/light-bulb", "fluent3d/bullseye",
  "fluent3d/star", "fluent3d/coin", "fluent3d/confetti-ball", "fluent3d/musical-notes",
] as const;
const POOL_CLASS = [
  "fluent3d/books", "fluent3d/open-book", "fluent3d/school", "fluent3d/pencil", "fluent3d/memo",
  "fluent3d/light-bulb", "fluent3d/globe-with-meridians", "fluent3d/test-tube",
  "fluent3d/artist-palette", "fluent3d/bookmark", "fluent3d/microscope", "fluent3d/abacus",
] as const;
const POOL_PROJECT = [
  "fluent3d/clipboard", "fluent3d/check-mark-button", "fluent3d/briefcase", "fluent3d/gear",
  "fluent3d/calendar", "fluent3d/chart-increasing", "fluent3d/light-bulb", "fluent3d/link",
  "fluent3d/puzzle-piece", "fluent3d/bullseye", "fluent3d/rocket", "fluent3d/trophy",
] as const;
const POOL_SCIENCE = [
  "fluent3d/microscope", "fluent3d/test-tube", "fluent3d/dna", "fluent3d/atom-symbol",
  "fluent3d/telescope", "fluent3d/alembic", "fluent3d/abacus", "fluent3d/globe-with-meridians",
  "fluent3d/bar-chart", "fluent3d/light-bulb", "fluent3d/books", "fluent3d/gear",
] as const;
const POOL_BUSINESS = [
  "fluent3d/briefcase", "fluent3d/office-building", "fluent3d/chart-increasing", "fluent3d/coin",
  "fluent3d/bank", "fluent3d/gear", "fluent3d/calendar", "fluent3d/e-mail",
  "fluent3d/check-mark-button", "fluent3d/bullseye", "fluent3d/globe-with-meridians", "fluent3d/trophy",
] as const;
const POOL_PARTY = [
  "fluent3d/party-popper", "fluent3d/balloon", "fluent3d/confetti-ball", "fluent3d/tropical-drink",
  "fluent3d/mirror-ball", "fluent3d/pinata", "fluent3d/clinking-glasses", "fluent3d/birthday-cake",
  "fluent3d/musical-notes", "fluent3d/firecracker", "fluent3d/star", "fluent3d/guitar",
] as const;
const POOL_HALLOWEEN = [
  "fluent3d/jack-o-lantern", "fluent3d/spider-web", "fluent3d/spider", "fluent3d/bat",
  "fluent3d/candy", "fluent3d/crescent-moon", "fluent3d/fire", "fluent3d/bomb",
  "fluent3d/high-voltage", "fluent3d/firecracker",
] as const;
const POOL_CHRISTMAS = [
  "fluent3d/christmas-tree", "fluent3d/snowflake", "fluent3d/wrapped-gift", "fluent3d/bell",
  "fluent3d/star", "fluent3d/candle", "fluent3d/snowman", "fluent3d/sled",
  "fluent3d/glowing-star", "fluent3d/party-popper",
] as const;
const POOL_GENERAL = [
  "fluent3d/light-bulb", "fluent3d/rocket", "fluent3d/star", "fluent3d/calendar",
  "fluent3d/bullseye", "fluent3d/books", "fluent3d/briefcase", "fluent3d/globe-with-meridians",
  "fluent3d/gear", "fluent3d/trophy", "fluent3d/coin", "fluent3d/check-mark-button",
  "fluent3d/chart-increasing", "fluent3d/party-popper", "fluent3d/wrapped-gift", "fluent3d/puzzle-piece",
] as const;

/** Colecciones temáticas de respaldo por receta y por nicho (Fluent 3D). */
export const SURPRISE_ICON_POOLS: Readonly<Record<string, readonly string[]>> = {
  lanzamiento: POOL_LAUNCH,
  clase: POOL_CLASS,
  proyecto: POOL_PROJECT,
  ciencia: POOL_SCIENCE,
  negocio: POOL_BUSINESS,
  fiesta: POOL_PARTY,
  halloween: POOL_HALLOWEEN,
  navidad: POOL_CHRISTMAS,
  general: POOL_GENERAL,
};

/** Pools por nicho (cuando el preset no tiene id conocido). */
export const SURPRISE_ICON_NICHE_POOLS: Readonly<Record<DesignPresetNiche, readonly string[]>> = {
  educativo: POOL_CLASS,
  marketing: POOL_LAUNCH,
  empresa: POOL_BUSINESS,
  general: POOL_GENERAL,
};

const SCORE_MULT = 10;

/** Pliega un texto para comparar (minúsculas, sin acentos). */
export function surpriseFold(raw: unknown): string {
  return String(raw ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

function tokensOf(title: string): string[] {
  return surpriseFold(title)
    .split(/[^a-z0-9]+/)
    .filter((t) => t.length > 0);
}

function wordMatches(token: string, word: string): boolean {
  if (token === word) return true;
  if (word.length >= 3 && (token === `${word}s` || token === `${word}es`)) return true;
  /* Derivaciones/plurales largos (planificación→planificaciones, presupuesto→presupuestaria). */
  if (word.length >= 5 && token.length > word.length && token.length - word.length <= 3 && token.startsWith(word)) return true;
  return false;
}

/** Coincidencia semántica ES/EN para un título: regla ganadora e iconos, o null. */
export function matchSurpriseIconRule(title: string): SurpriseIconRule | null {
  const tokens = tokensOf(title);
  if (tokens.length === 0) return null;
  let best: SurpriseIconRule | null = null;
  let bestScore = 0;
  for (const rule of SURPRISE_ICON_RULES) {
    let longest = 0;
    let matches = 0;
    const seen = new Set<string>();
    for (const word of rule.words) {
      if (seen.has(word)) continue;
      for (const token of tokens) {
        if (!wordMatches(token, word)) continue;
        seen.add(word);
        matches++;
        if (word.length > longest) longest = word.length;
        break;
      }
    }
    if (matches === 0) continue;
    const score = longest * SCORE_MULT + matches;
    if (score > bestScore) {
      bestScore = score;
      best = rule;
    }
  }
  return best;
}

/** Icono semántico concreto (variante determinista por nodo) o null si no coincide. */
export function matchSurpriseIcon(title: string, salt = ""): string | null {
  const rule = matchSurpriseIconRule(title);
  if (!rule) return null;
  const icons = rule.icons.filter(isIconArtId);
  if (icons.length === 0) return null;
  const idx = stableHash(`${surpriseFold(title)}|${salt}`) % icons.length;
  return icons[idx];
}

/** Hash determinista (FNV-1a 32 bits) para variantes y rotación del respaldo. */
export function stableHash(raw: string): number {
  let h = 0x811c9dc5;
  const s = String(raw ?? "");
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

function presetIdOf(preset: DesignPreset | string | null | undefined): string {
  if (typeof preset === "string") return preset.trim().toLowerCase();
  if (preset && typeof preset === "object" && typeof preset.id === "string") return preset.id.trim().toLowerCase();
  return "";
}

function presetNicheOf(preset: DesignPreset | string | null | undefined): DesignPresetNiche | null {
  if (preset && typeof preset === "object" && preset.niche) return preset.niche;
  return null;
}

/** Colección temática de respaldo para una receta de diseño (Fluent 3D). */
export function surpriseIconPoolFor(preset: DesignPreset | string | null | undefined): readonly string[] {
  const id = presetIdOf(preset);
  if (id && SURPRISE_ICON_POOLS[id]) return SURPRISE_ICON_POOLS[id];
  const niche = presetNicheOf(preset);
  if (niche && SURPRISE_ICON_NICHE_POOLS[niche]) return SURPRISE_ICON_NICHE_POOLS[niche];
  return POOL_GENERAL;
}

/** ¿El nodo ya tiene un icono (marca ligera o ilustrado) que deba respetarse? */
function hasExistingIcon(node: EnramadaNode): boolean {
  const mark = typeof node.icon === "string" && node.icon.trim() !== "";
  const art = typeof node.iconArt === "string" && node.iconArt.trim() !== "";
  return mark || art;
}

/**
 * Asigna `iconArt` automáticamente a los nodos SIN icono de un documento
 * (para «Sorpréndeme» completo). Puro, determinista e idempotente:
 *  - respeta `node.icon` y `node.iconArt` existentes (no reemplaza ninguno);
 *  - coincidencia semántica ES/EN por título → iconos reales del catálogo;
 *  - sin coincidencia → rotación determinista del pool temático de la receta
 *    (Fluent 3D por defecto), sin repetir iconos de respaldo mientras haya;
 *  - devuelve el mismo doc si no hay cambios.
 */
export function assignSurpriseIcons(
  doc: EnramadaDoc,
  preset?: DesignPreset | string | null,
  seed?: number,
): EnramadaDoc {
  if (!doc || typeof doc !== "object" || !Array.isArray(doc.nodes)) return doc;
  const pool = surpriseIconPoolFor(preset).filter(isIconArtId);
  const poolLen = pool.length;
  const presetId = presetIdOf(preset) || "general";
  const seedKey = typeof seed === "number" && Number.isFinite(seed) ? Math.trunc(seed) : 0;
  let cursor = poolLen > 0 ? stableHash(`${presetId}|${seedKey}`) % poolLen : 0;
  const usedFallback = new Set<string>();
  let lastAssigned = "";
  let changed = false;

  const pickFallback = (): string | null => {
    if (poolLen === 0) return null;
    /* 1) icono libre del pool (sin repetir) y distinto al último asignado. */
    for (let tries = 0; tries < poolLen; tries++) {
      const cand = pool[(cursor + tries) % poolLen];
      if (!usedFallback.has(cand) && (poolLen === 1 || cand !== lastAssigned)) {
        cursor = (cursor + tries + 1) % poolLen;
        usedFallback.add(cand);
        return cand;
      }
    }
    /* 2) pool agotado: rota evitando repetir el inmediato anterior si se puede. */
    for (let tries = 0; tries < poolLen; tries++) {
      const cand = pool[(cursor + tries) % poolLen];
      if (poolLen === 1 || cand !== lastAssigned) {
        cursor = (cursor + tries + 1) % poolLen;
        usedFallback.add(cand);
        return cand;
      }
    }
    return pool[cursor % poolLen];
  };

  const nodes: EnramadaNode[] = doc.nodes.map((node, index) => {
    if (!node || typeof node !== "object" || hasExistingIcon(node)) return node;
    const salt = `${presetId}|${seedKey}|${node.id}|${index}`;
    let icon = matchSurpriseIcon(typeof node.title === "string" ? node.title : "", salt);
    if (!icon) icon = pickFallback();
    if (!icon || !isIconArtId(icon)) return node;
    lastAssigned = icon;
    changed = true;
    return { ...node, iconArt: icon };
  });

  if (!changed) return doc;
  return { ...doc, nodes };
}
