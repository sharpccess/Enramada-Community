import{ cxT, isNewSixLang, normLang, tf, type Lang } from "./i18nLocal";
/**
 * Tropikal Enramada — PROMPT del Esquema (núcleo puro, sin DOM ni React).
 *
 * - `buildOutlinePrompt(tema, lang)`: genera el prompt para una IA externa en
 *   el idioma activo de la app. Pide un esquema rico en ramas (raíz + 4–7
 *   ramas, 18–35 líneas, máx. 3 niveles, 2 espacios por nivel) dentro de un
 *   único bloque de código ```text ... ```.
 * - `extractOutlineFromAi(raw)`: limpia la respuesta de la IA (cercas ``` /
 *   ~~~, blockquote de Markdown, BOM/zero-width, CRLF, tabs, dedent, viñetas
 *   iniciales) y decide si parece un esquema indentado listo para reemplazar
 *   el esquema actual.
 */

export type OutlinePromptLang = Lang;

export interface OutlineExtractResult {
  text: string;
  looksLikeOutline: boolean;
  /** La fuente traía un bloque cercado (``` / ~~~), señal típica de respuesta de IA. */
  fenced: boolean;
}

/** Límite del tema incrustado en el prompt (caracteres). */
const TOPIC_MAX = 1000;

const INVISIBLE_RE = /[\uFEFF\u200B-\u200D\u2060]/g;

function normalizeLang(lang?: OutlinePromptLang | string): OutlinePromptLang {
  return normLang(typeof lang === "string" ? lang : undefined);
}

/** Tema normalizado: sin invisibles, espacios colapsados, trim y tope ~1000. */
function normalizeTopic(topic: string): string {
  const s = String(topic ?? "")
    .replace(INVISIBLE_RE, "")
    .replace(/\s+/g, " ")
    .trim();
  if (s.length <= TOPIC_MAX) return s;
  const cut = s.slice(0, TOPIC_MAX);
  const sp = cut.lastIndexOf(" ");
  return (sp >= TOPIC_MAX - 200 ? cut.slice(0, sp) : cut).trim();
}

function promptEs(topic: string): string {
  const subject = topic || "(sin tema)";
  return [
    "Eres un experto en mapas mentales y esquemas. Crea un esquema rico en ramas sobre este tema:",
    "",
    `Tema: ${subject}`,
    "",
    "Reglas del esquema:",
    "- Estructura: una raíz + 4–7 ramas principales, cada una con subramas concretas.",
    "- Extensión: 18–35 líneas de nodos (las líneas de desglose con «- » no crean nodos).",
    "- Títulos breves (de 2 a 8 palabras) y una sola idea por línea.",
    "- Máximo 3 niveles de nodos: raíz, ramas y subramas.",
    "- La indentación es la jerarquía: exactamente 2 espacios por nivel.",
    "- La primera línea es la raíz, sin indentación y única; las ramas llevan 2 espacios y las subramas 4 espacios.",
    "- Desglose rápido: debajo de un concepto, una línea indentada un nivel más que empiece con «- » (guión y espacio) es un ítem de desglose rápido de ese concepto, NO un nodo hijo. Usa 2–6 ítems en conceptos clave, con texto muy corto (≤ 36 caracteres, tipo titular: «Corporativo», «Pyme», «Persona»); el icono se sugiere solo por palabra clave. Bajo «Tipos de cliente» escribe «    - Corporativo», «    - Pyme», «    - Persona».",
    "- Contenido rico: debajo de un nodo, una línea indentada un nivel más que empiece con «@ » (arroba y espacio) es el contenido o texto rico de ese nodo, NO un nodo hijo. Añade contenido a 1–3 nodos clave, con 1–3 frases por nodo (≤ 220 caracteres) que aporten contexto, datos o un ejemplo; usa una línea «@ » por párrafo y Markdown ligero si hace falta (**negrita**, *cursiva*, listas «- » o «1. », [enlace](https://...)). Bajo «Rama principal» escribe «    @ Explicación breve que desarrolla la idea.».",
    "- Sin numeración, sin viñetas en los títulos (salvo el guión del desglose rápido), sin markdown en los títulos, sin notas fuera de las líneas «@ », sin JSON, sin actos y sin explicaciones dentro del esquema.",
    "",
    "Formato de respuesta:",
    "- Devuelve SOLO un único bloque de código ```text ... ```, sin ningún texto antes ni después.",
    "- Escribe todo el esquema en español (el mismo idioma de este prompt).",
    "- Ejemplo solo del formato:",
    "```text",
    "Tema principal",
    "  Rama principal",
    "    @ Explicación breve que desarrolla la idea.",
    "    Subrama concreta",
    "    - Ítem de desglose",
    "    - Otro ítem",
    "  Otra rama principal",
    "    Otra subrama concreta",
    "```",
  ].join("\n");
}

function promptEn(topic: string): string {
  const subject = topic || "(no topic)";
  return [
    "You are an expert in mind maps and outlines. Create a branch-rich outline about this topic:",
    "",
    `Topic: ${subject}`,
    "",
    "Outline rules:",
    "- Structure: one root + 4–7 main branches, each with concrete sub-branches.",
    "- Length: 18–35 node lines (quick-breakdown lines with \"- \" do not create nodes).",
    "- Short titles (2–8 words) and one idea per line.",
    "- At most 3 node levels: root, branches and sub-branches.",
    "- Indentation is the hierarchy: exactly 2 spaces per level.",
    "- The first line is the root, with no indentation and unique; branches use 2 spaces and sub-branches use 4 spaces.",
    "- Quick breakdown: under a concept, a line indented one level deeper that starts with \"- \" (dash + space) is a quick breakdown item of that concept, NOT a child node. Use 2–6 items on key concepts, with very short labels (≤ 36 characters, headline style: \"Corporate\", \"SMB\", \"Individual\"); the icon is suggested automatically by keyword. Under \"Customer types\" write \"    - Corporate\", \"    - SMB\", \"    - Individual\".",
    "- Rich content: under a node, a line indented one level deeper that starts with \"@ \" (at sign + space) is the rich content/text of that node, NOT a child node. Add content to 1–3 key nodes, with 1–3 sentences per node (≤ 220 characters) giving context, data or an example; use one \"@ \" line per paragraph and light Markdown if needed (**bold**, *italic*, \"- \" or \"1. \" lists, [link](https://...)). Under \"Main branch\" write \"    @ Brief explanation that develops the idea.\".",
    "- No numbering, no bullets in titles (except the quick-breakdown dash), no markdown in titles, no notes outside the \"@ \" lines, no JSON, no acts and no explanations inside the outline.",
    "",
    "Response format:",
    "- Return ONLY a single code block ```text ... ```, with no text before or after it.",
    "- Write the whole outline in English (the same language as this prompt).",
    "- Format example only:",
    "```text",
    "Main topic",
    "  Main branch",
    "    @ Brief explanation that develops the idea.",
    "    Concrete sub-branch",
    "    - Breakdown item",
    "    - Another item",
    "  Another main branch",
    "    Another concrete sub-branch",
    "```",
  ].join("\n");
}


function promptPt(topic: string): string {
  const subject = topic || "(sem tema)";
  return [
    "Você é especialista em mapas mentais e esquemas. Crie um esquema rico em ramos sobre este tema:",
    "",
    `Tema: ${subject}`,
    "",
    "Regras do esquema:",
    "- Estrutura: uma raiz + 4–7 ramos principais, cada um com sub-ramos concretos.",
    "- Extensão: 18–35 linhas de nós (as linhas de detalhamento com \"- \" não criam nós).",
    "- Títulos breves (de 2 a 8 palavras) e uma só ideia por linha.",
    "- No máximo 3 níveis de nós: raiz, ramos e sub-ramos.",
    "- A indentação é a hierarquia: exatamente 2 espaços por nível.",
    "- A primeira linha é a raiz, sem indentação e única; os ramos levam 2 espaços e os sub-ramos 4 espaços.",
    "- Detalhamento rápido: abaixo de um conceito, uma linha indentada um nível mais fundo que comece com \"- \" (hífen e espaço) é um item de detalhamento rápido desse conceito, NÃO um nó filho. Use 2–6 itens em conceitos-chave, com texto bem curto (≤ 36 caracteres, tipo manchete: \"Corporativo\", \"PME\", \"Pessoa\"); o ícone é sugerido apenas pela palavra-chave. Abaixo de \"Tipos de cliente\" escreva \"    - Corporativo\", \"    - PME\", \"    - Pessoa\".",
    "- Conteúdo rico: abaixo de um nó, uma linha indentada um nível mais fundo que comece com \"@ \" (arroba e espaço) é o conteúdo ou texto rico desse nó, NÃO um nó filho. Adicione conteúdo a 1–3 nós-chave, com 1–3 frases por nó (≤ 220 caracteres) que tragam contexto, dados ou um exemplo; use uma linha \"@ \" por parágrafo e Markdown leve se precisar (**negrito**, *itálico*, listas \"- \" ou \"1. \", [link](https://...)). Abaixo de \"Ramo principal\" escreva \"    @ Explicação breve que desenvolve a ideia.\".",
    "- Sem numeração, sem marcadores nos títulos (exceto o hífen do detalhamento rápido), sem markdown nos títulos, sem notas fora das linhas \"@ \", sem JSON, sem atos e sem explicações dentro do esquema.",
    "",
    "Formato da resposta:",
    "- Devolva APENAS um único bloco de código ```text ... ```, sem nenhum texto antes ou depois.",
    "- Escreva todo o esquema em português do Brasil (o mesmo idioma deste prompt).",
    "- Exemplo só do formato:",
    "```text",
    "Tema principal",
    "  Ramo principal",
    "    @ Explicação breve que desenvolve a ideia.",
    "    Sub-ramo concreto",
    "    - Item de detalhamento",
    "    - Outro item",
    "  Outro ramo principal",
    "    Outro sub-ramo concreto",
    "```",
  ].join("\n");
}

function promptFr(topic: string): string {
  const subject = topic || "(sans sujet)";
  return [
    "Vous êtes un expert en cartes mentales et en plans. Créez un plan riche en branches sur ce sujet :",
    "",
    `Sujet : ${subject}`,
    "",
    "Règles du plan :",
    "- Structure : une racine + 4–7 branches principales, chacune avec des sous-branches concrètes.",
    "- Longueur : 18–35 lignes de nœuds (les lignes de détail avec « - » ne créent pas de nœuds).",
    "- Titres courts (de 2 à 8 mots) et une seule idée par ligne.",
    "- Maximum 3 niveaux de nœuds : racine, branches et sous-branches.",
    "- L'indentation est la hiérarchie : exactement 2 espaces par niveau.",
    "- La première ligne est la racine, sans indentation et unique ; les branches ont 2 espaces et les sous-branches 4 espaces.",
    "- Détail rapide : sous un concept, une ligne indentée d'un niveau de plus qui commence par « - » (tiret et espace) est un élément de détail rapide de ce concept, PAS un nœud enfant. Utilisez 2–6 éléments sur les concepts clés, avec un texte très court (≤ 36 caractères, style titre : « Entreprise », « PME », « Personne ») ; l'icône est suggérée uniquement par mot-clé. Sous « Types de client », écrivez «    - Entreprise », «    - PME », «    - Personne ».",
    "- Contenu riche : sous un nœud, une ligne indentée d'un niveau de plus qui commence par « @ » (arobase et espace) est le contenu ou le texte riche de ce nœud, PAS un nœud enfant. Ajoutez du contenu à 1–3 nœuds clés, avec 1–3 phrases par nœud (≤ 220 caractères) qui apportent contexte, données ou un exemple ; utilisez une ligne « @ » par paragraphe et un Markdown léger si besoin (**gras**, *italique*, listes « - » ou « 1. », [lien](https://...)). Sous « Branche principale », écrivez «    @ Brève explication qui développe l'idée. ».",
    "- Sans numérotation, sans puces dans les titres (sauf le tiret du détail rapide), sans Markdown dans les titres, sans notes en dehors des lignes « @ », sans JSON, sans actes et sans explications dans le plan.",
    "",
    "Format de la réponse :",
    "- Renvoyez UNIQUEMENT un seul bloc de code ```text ... ```, sans aucun texte avant ni après.",
    "- Écrivez tout le plan en français (la même langue que ce prompt).",
    "- Exemple uniquement du format :",
    "```text",
    "Sujet principal",
    "  Branche principale",
    "    @ Brève explication qui développe l'idée.",
    "    Sous-branche concrète",
    "    - Élément de détail",
    "    - Autre élément",
    "  Autre branche principale",
    "    Autre sous-branche concrète",
    "```",
  ].join("\n");
}

function promptDe(topic: string): string {
  const subject = topic || "(kein Thema)";
  return [
    "Du bist Experte für Mindmaps und Gliederungen. Erstelle eine reich verzweigte Gliederung zu diesem Thema:",
    "",
    `Thema: ${subject}`,
    "",
    "Regeln der Gliederung:",
    "- Struktur: eine Wurzel + 4–7 Hauptzweige, jeweils mit konkreten Unterzweigen.",
    "- Länge: 18–35 Knotenzeilen (die Aufschlüsselungszeilen mit „- \" erzeugen keine Knoten).",
    "- Kurze Titel (2 bis 8 Wörter) und eine Idee pro Zeile.",
    "- Höchstens 3 Knotenebenen: Wurzel, Zweige und Unterzweige.",
    "- Die Einrückung ist die Hierarchie: genau 2 Leerzeichen pro Ebene.",
    "- Die erste Zeile ist die Wurzel, ohne Einrückung und eindeutig; Zweige haben 2 Leerzeichen und Unterzweige 4 Leerzeichen.",
    "- Schnellaufschlüsselung: unter einem Konzept ist eine Zeile, die eine Ebene tiefer eingerückt ist und mit „- \" (Bindestrich und Leerzeichen) beginnt, ein Schnellaufschlüsselungspunkt dieses Konzepts, KEIN Kindknoten. Verwende 2–6 Punkte bei Schlüsselkonzepten mit sehr kurzem Text (≤ 36 Zeichen, Schlagzeilenstil: „Unternehmen\", „KMU\", „Person\"); das Symbol wird nur per Schlüsselwort vorgeschlagen. Unter „Kundentypen\" schreibe „    - Unternehmen\", „    - KMU\", „    - Person\".",
    "- Reichhaltiger Inhalt: unter einem Knoten ist eine Zeile, die eine Ebene tiefer eingerückt ist und mit „@ \" (At-Zeichen und Leerzeichen) beginnt, der Inhalt oder Rich-Text dieses Knotens, KEIN Kindknoten. Füge Inhalt bei 1–3 Schlüsselknoten hinzu, mit 1–3 Sätzen pro Knoten (≤ 220 Zeichen), die Kontext, Daten oder ein Beispiel liefern; verwende eine „@ \"-Zeile pro Absatz und leichtes Markdown bei Bedarf (**fett**, *kursiv*, Listen „- \" oder „1. \", [Link](https://...)). Unter „Hauptzweig\" schreibe „    @ Kurze Erklärung, die den Gedanken ausführt.\".",
    "- Keine Nummerierung, keine Aufzählungszeichen in Titeln (außer dem Bindestrich der Schnellaufschlüsselung), kein Markdown in Titeln, keine Notizen außerhalb der „@ \"-Zeilen, kein JSON, keine Akte und keine Erklärungen innerhalb der Gliederung.",
    "",
    "Format der Antwort:",
    "- Gib NUR einen einzigen Codeblock ```text ... ``` zurück, ohne Text davor oder danach.",
    "- Schreibe die gesamte Gliederung auf Deutsch (dieselbe Sprache wie dieser Prompt).",
    "- Beispiel nur für das Format:",
    "```text",
    "Hauptthema",
    "  Hauptzweig",
    "    @ Kurze Erklärung, die den Gedanken ausführt.",
    "    Konkreter Unterzweig",
    "    - Aufschlüsselungspunkt",
    "    - Weiterer Punkt",
    "  Weiterer Hauptzweig",
    "    Weiterer konkreter Unterzweig",
    "```",
  ].join("\n");
}

/**
 * Prompt determinista para que una IA externa genere un esquema del tema dado.
 * El idioma es el activo de la app (`"en"` → inglés; `"fr"` → francés; `"de"` → alemán; `"pt"` → portugués; cualquier otro → español).
 */
const OUTLINE_MORE_ES: readonly string[] = [
  "Eres un experto en mapas mentales y esquemas. Crea un esquema rico en ramas sobre este tema:",
  "",
  "Tema: {topic}",
  "",
  "Reglas del esquema:",
  "- Estructura: una raíz + 4–7 ramas principales, cada una con subramas concretas.",
  "- Extensión: 18–35 líneas de nodos (las líneas de desglose con «- » no crean nodos).",
  "- Títulos breves (de 2 a 8 palabras) y una sola idea por línea.",
  "- Máximo 3 niveles de nodos: raíz, ramas y subramas.",
  "- La indentación es la jerarquía: exactamente 2 espacios por nivel.",
  "- La primera línea es la raíz, sin indentación y única; las ramas llevan 2 espacios y las subramas 4 espacios.",
  "- Desglose rápido: debajo de un concepto, una línea indentada un nivel más que empiece con «- » (guión y espacio) es un ítem de desglose rápido de ese concepto, NO un nodo hijo. Usa 2–6 ítems en conceptos clave, con texto muy corto (≤ 36 caracteres, tipo titular: «Corporativo», «Pyme», «Persona»); el icono se sugiere solo por palabra clave. Bajo «Tipos de cliente» escribe «    - Corporativo», «    - Pyme», «    - Persona».",
  "- Contenido rico: debajo de un nodo, una línea indentada un nivel más que empiece con «@ » (arroba y espacio) es el contenido o texto rico de ese nodo, NO un nodo hijo. Añade contenido a 1–3 nodos clave, con 1–3 frases por nodo (≤ 220 caracteres) que aporten contexto, datos o un ejemplo; usa una línea «@ » por párrafo y Markdown ligero si hace falta (**negrita**, *cursiva*, listas «- » o «1. », [enlace](https://...)). Bajo «Rama principal» escribe «    @ Explicación breve que desarrolla la idea.».",
  "- Sin numeración, sin viñetas en los títulos (salvo el guión del desglose rápido), sin markdown en los títulos, sin notas fuera de las líneas «@ », sin JSON, sin actos y sin explicaciones dentro del esquema.",
  "",
  "Formato de respuesta:",
  "- Devuelve SOLO un único bloque de código ```text ... ```, sin ningún texto antes ni después.",
  "- Escribe todo el esquema en español (el mismo idioma de este prompt).",
  "- Ejemplo solo del formato:",
  "```text",
  "Tema principal",
  "  Rama principal",
  "    @ Explicación breve que desarrolla la idea.",
  "    Subrama concreta",
  "    - Ítem de desglose",
  "    - Otro ítem",
  "  Otra rama principal",
  "    Otra subrama concreta",
  "```",
];
const OUTLINE_MORE_EN: readonly string[] = [
  "You are an expert in mind maps and outlines. Create a branch-rich outline about this topic:",
  "",
  "Topic: {topic}",
  "",
  "Outline rules:",
  "- Structure: one root + 4–7 main branches, each with concrete sub-branches.",
  "- Length: 18–35 node lines (quick-breakdown lines with \"- \" do not create nodes).",
  "- Short titles (2–8 words) and one idea per line.",
  "- At most 3 node levels: root, branches and sub-branches.",
  "- Indentation is the hierarchy: exactly 2 spaces per level.",
  "- The first line is the root, with no indentation and unique; branches use 2 spaces and sub-branches use 4 spaces.",
  "- Quick breakdown: under a concept, a line indented one level deeper that starts with \"- \" (dash + space) is a quick breakdown item of that concept, NOT a child node. Use 2–6 items on key concepts, with very short labels (≤ 36 characters, headline style: \"Corporate\", \"SMB\", \"Individual\"); the icon is suggested automatically by keyword. Under \"Customer types\" write \"    - Corporate\", \"    - SMB\", \"    - Individual\".",
  "- Rich content: under a node, a line indented one level deeper that starts with \"@ \" (at sign + space) is the rich content/text of that node, NOT a child node. Add content to 1–3 key nodes, with 1–3 sentences per node (≤ 220 characters) giving context, data or an example; use one \"@ \" line per paragraph and light Markdown if needed (**bold**, *italic*, \"- \" or \"1. \" lists, [link](https://...)). Under \"Main branch\" write \"    @ Brief explanation that develops the idea.\".",
  "- No numbering, no bullets in titles (except the quick-breakdown dash), no markdown in titles, no notes outside the \"@ \" lines, no JSON, no acts and no explanations inside the outline.",
  "",
  "Response format:",
  "- Return ONLY a single code block ```text ... ```, with no text before or after it.",
  "- Write the whole outline in English (the same language as this prompt).",
  "- Format example only:",
  "```text",
  "Main topic",
  "  Main branch",
  "    @ Brief explanation that develops the idea.",
  "    Concrete sub-branch",
  "    - Breakdown item",
  "    - Another item",
  "  Another main branch",
  "    Another concrete sub-branch",
  "```",
];

export function buildOutlinePrompt(topic: string, lang?: OutlinePromptLang | string): string {
  const L = normalizeLang(lang);
  const clean = normalizeTopic(topic);
  if (L === "fr") return promptFr(clean);
  if (L === "de") return promptDe(clean);
  if (L === "pt") return promptPt(clean);
  if (L === "en") return promptEn(clean);
  if (!isNewSixLang(L)) return promptEs(clean);
  const subject = clean || cxT(L, "(sin tema)", "(no topic)");
  return OUTLINE_MORE_ES.map((es, i) => tf(cxT(L, es, OUTLINE_MORE_EN[i] ?? es), { topic: subject })).join("\n");
}

/* ------------------------------------------------------------------ */
/* Extracto y limpieza de la respuesta de la IA                        */
/* ------------------------------------------------------------------ */

/** Normaliza saltos de línea y quita BOM / caracteres de ancho cero. */
function normalizeRaw(src: string): string {
  return String(src ?? "")
    .replace(/\r\n?/g, "\n")
    .replace(INVISIBLE_RE, "");
}

/** Si TODO el contenido viene citado como blockquote de Markdown (`> `), quita el prefijo. */
function stripBlockquote(src: string): string {
  const lines = src.split("\n");
  const nonEmpty = lines.filter((l) => l.trim() !== "");
  if (nonEmpty.length === 0) return src;
  const quoteRe = /^[ ]{0,3}>[ ]?/;
  if (!nonEmpty.every((l) => quoteRe.test(l))) return src;
  return lines.map((l) => (l.trim() === "" ? "" : l.replace(quoteRe, ""))).join("\n");
}

interface FencedBlock {
  lang: string;
  body: string;
}

/** Bloques cercados (``` o ~~~, con o sin lenguaje) en orden de aparición. */
function extractFencedBlocks(src: string): FencedBlock[] {
  const lines = src.split("\n");
  const blocks: FencedBlock[] = [];
  let i = 0;
  while (i < lines.length) {
    const open = /^[ ]{0,3}(`{3,}|~{3,})(.*)$/.exec(lines[i]);
    if (!open) {
      i++;
      continue;
    }
    const marker = open[1];
    const fenceChar = marker[0];
    const info = open[2].trim();
    /* CommonMark: la línea de apertura con backticks no puede llevar backticks en el info. */
    if (fenceChar === "`" && info.includes("`")) {
      i++;
      continue;
    }
    /* Backtick y tilde no son metacaracteres de regex: no hace falta escaparlos. */
    const closeRe = new RegExp(`^[ ]{0,3}${fenceChar}{${marker.length},}[ ]*$`);
    const body: string[] = [];
    let j = i + 1;
    let closed = false;
    while (j < lines.length) {
      if (closeRe.test(lines[j])) {
        closed = true;
        break;
      }
      body.push(lines[j]);
      j++;
    }
    /* Una cerca sin cerrar se toma hasta el final (una IA a veces olvida cerrarla). */
    blocks.push({ lang: info, body: body.join("\n") });
    i = closed ? j + 1 : lines.length;
  }
  return blocks;
}

/** Quita líneas vacías al inicio y al final. */
function trimEmptyEdgeLines(lines: string[]): string[] {
  let start = 0;
  let end = lines.length;
  while (start < end && lines[start].trim() === "") start++;
  while (end > start && lines[end - 1].trim() === "") end--;
  return lines.slice(start, end);
}

/**
 * Limpia un candidato a esquema: tabs → 2 espacios, sin espacios finales,
 * sin vacías en los bordes, dedent si todas las líneas comparten sangría y
 * sin viñetas iniciales (`- `, `* `, `• `) conservando la sangría. Los guiones
 * internos de un título no se tocan.
 */
function cleanOutlineCandidate(src: string): string {
  let lines = src
    .split("\n")
    .map((l) => l.replace(/\t/g, "  ").replace(/[ ]+$/g, ""));
  lines = trimEmptyEdgeLines(lines);
  if (lines.length === 0) return "";

  let minIndent = Infinity;
  for (const l of lines) {
    if (l === "") continue;
    const lead = /^ */.exec(l);
    const n = lead ? lead[0].length : 0;
    if (n < minIndent) minIndent = n;
  }
  if (!Number.isFinite(minIndent)) minIndent = 0;
  if (minIndent > 0) {
    lines = lines.map((l) => (l === "" ? "" : l.slice(minIndent)));
  }

  lines = lines.map((l) => {
    /* El guión inicial se conserva: `- ítem` es una línea de desglose rápido.
       Solo se limpian las viñetas ajenas (`* `, `• `) y se normaliza el guión. */
    const bd = /^( *)-(?!\d)[ ]*(.+)$/.exec(l);
    if (bd && bd[2].trim() !== "") return `${bd[1]}- ${bd[2].replace(/[ ]+$/, "")}`;
    return l.replace(/^( *)([*•])[ ]+(.*)$/, "$1$3").replace(/[ ]+$/g, "");
  });

  return trimEmptyEdgeLines(lines).join("\n");
}

/**
 * ¿Parece un esquema? ≥2 líneas no vacías, la primera sin sangría y al menos
 * una posterior indentada (la indentación es la jerarquía).
 */
function looksLikeOutline(text: string): boolean {
  if (!text) return false;
  const lines = text.split("\n").filter((l) => l.trim() !== "");
  if (lines.length < 2) return false;
  if (/^[ ]/.test(lines[0])) return false;
  return lines.slice(1).some((l) => /^[ ]/.test(l));
}

/**
 * Extrae el esquema de una respuesta de IA: primer bloque cercado (``` o ~~~,
 * con o sin lenguaje) que parezca esquema; si no hay cerca válida, el texto
 * crudo. Normaliza CRLF, BOM/zero-width, blockquote de Markdown, tabs,
 * espacios finales, dedent, vacías en bordes y viñetas iniciales.
 */
export function extractOutlineFromAi(raw: string): OutlineExtractResult {
  const pre = stripBlockquote(normalizeRaw(raw));
  const blocks = extractFencedBlocks(pre);
  if (blocks.length > 0) {
    let firstNonEmpty: string | null = null;
    for (const b of blocks) {
      const candidate = cleanOutlineCandidate(b.body);
      if (!candidate) continue;
      if (firstNonEmpty === null) firstNonEmpty = candidate;
      if (looksLikeOutline(candidate)) return { text: candidate, looksLikeOutline: true, fenced: true };
    }
    return { text: firstNonEmpty ?? "", looksLikeOutline: false, fenced: true };
  }
  const text = cleanOutlineCandidate(pre);
  return { text, looksLikeOutline: looksLikeOutline(text), fenced: false };
}
