















export type EnramadaCardOccasion = "cumple" | "navidad" | "amor" | "invitacion" | "gracias" | "custom";

export interface EnramadaCard {
  enabled: boolean;
  occasion: EnramadaCardOccasion;
  kicker?: string;
  title: string;
  message?: string;
  sender?: string;
  /** `false` oculta la marca viral «Hecho con Enramada»; ausente/true = mostrada. */
  brand?: boolean;
}

export const ENRAMADA_CARD_OCCASIONS: readonly EnramadaCardOccasion[] = [
  "cumple",
  "navidad",
  "amor",
  "invitacion",
  "gracias",
  "custom",
] as const;

export const ENRAMADA_CARD_DEFAULT_OCCASION: EnramadaCardOccasion = "cumple";
export const ENRAMADA_CARD_MAX_KICKER = 64;
export const ENRAMADA_CARD_MAX_TITLE = 80;
export const ENRAMADA_CARD_MAX_MESSAGE = 420;
export const ENRAMADA_CARD_MAX_SENDER = 80;

export const ENRAMADA_CARD_OCCASION_LABELS: Record<EnramadaCardOccasion, { es: string; en: string; pt: string; fr: string; de: string }> = {
  cumple: { es: "Cumpleaños", en: "Birthday", pt: "Aniversário", fr: "Anniversaire", de: "Geburtstag" },
  navidad: { es: "Navidad", en: "Christmas", pt: "Natal", fr: "Noël", de: "Weihnachten" },
  amor: { es: "Amor y aniversario", en: "Love & anniversary", pt: "Amor e aniversário", fr: "Amour et anniversaire", de: "Liebe & Jahrestag" },
  invitacion: { es: "Invitación", en: "Invitation", pt: "Convite", fr: "Invitation", de: "Einladung" },
  gracias: { es: "Agradecimiento", en: "Thank you", pt: "Agradecimento", fr: "Remerciement", de: "Dankeschön" },
  custom: { es: "Personalizada", en: "Custom", pt: "Personalizada", fr: "Personnalisée", de: "Individuell" },
};

export const ENRAMADA_CARD_KICKERS: Record<EnramadaCardOccasion, { es: string; en: string; pt: string; fr: string; de: string }> = {
  cumple: { es: "¡Feliz cumpleaños!", en: "Happy birthday!", pt: "Feliz aniversário!", fr: "Joyeux anniversaire !", de: "Alles Gute zum Geburtstag!" },
  navidad: { es: "¡Feliz Navidad!", en: "Merry Christmas!", pt: "Feliz Natal!", fr: "Joyeux Noël !", de: "Frohe Weihnachten!" },
  amor: { es: "Con todo mi amor", en: "With all my love", pt: "Com todo meu amor", fr: "Avec tout mon amour", de: "Mit all meiner Liebe" },
  invitacion: { es: "Estás invitado", en: "You're invited", pt: "Você está convidado", fr: "Vous êtes invité", de: "Du bist eingeladen" },
  gracias: { es: "¡Gracias!", en: "Thank you!", pt: "Obrigado!", fr: "Merci !", de: "Danke!" },
  custom: { es: "Para ti", en: "For you", pt: "Para você", fr: "Pour vous", de: "Für dich" },
};

function isRec(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

export function isEnramadaCardOccasion(v: unknown): v is EnramadaCardOccasion {
  return typeof v === "string" && (ENRAMADA_CARD_OCCASIONS as readonly string[]).includes(v);
}

function cleanCardText(raw: unknown, max: number): string {
  if (typeof raw !== "string") return "";
  return raw.replace(/[\u0000-\u001f\u007f]+/g, " ").replace(/\s+/g, " ").trim().slice(0, max);
}

function cleanCardMessage(raw: unknown): string {
  if (typeof raw !== "string") return "";
  return raw
    .replace(/\r\n?/g, "\n")
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]+/g, " ")
    .split("\n")
    .map((l) => l.replace(/[ \t]+/g, " ").trim())
    .filter((l, i, arr) => l !== "" || (i > 0 && i < arr.length - 1))
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
    .slice(0, ENRAMADA_CARD_MAX_MESSAGE);
}

/** Sanea `card` crudo (tolerante e idempotente); null si no es objeto o está vacío. */
export function cleanEnramadaCard(raw: unknown): EnramadaCard | undefined {
  if (!isRec(raw)) return undefined;
  const occasion = isEnramadaCardOccasion(raw.occasion) ? raw.occasion : ENRAMADA_CARD_DEFAULT_OCCASION;
  const enabled = raw.enabled !== false;
  const kicker = cleanCardText(raw.kicker, ENRAMADA_CARD_MAX_KICKER);
  const title = cleanCardText(raw.title, ENRAMADA_CARD_MAX_TITLE);
  const message = cleanCardMessage(raw.message);
  const sender = cleanCardText(raw.sender, ENRAMADA_CARD_MAX_SENDER);
  const brand = raw.brand === false ? false : undefined;
  if (!kicker && !title && !message && !sender && raw.enabled === undefined && raw.occasion === undefined) {
    return undefined;
  }
  return {
    enabled,
    occasion,
    ...(kicker ? { kicker } : {}),
    title: title || ENRAMADA_CARD_KICKERS[occasion].es,
    ...(message ? { message } : {}),
    ...(sender ? { sender } : {}),
    ...(brand === false ? { brand: false } : {}),
  };
}

/** ¿El documento debe mostrar el sobre al abrir? */
export function cardActive(doc: { card?: EnramadaCard | null } | null | undefined): boolean {
  const c = doc ? cleanEnramadaCard(doc.card) : undefined;
  return !!c && c.enabled;
}

export function sameEnramadaCard(a: unknown, b: unknown): boolean {
  return JSON.stringify(cleanEnramadaCard(a) ?? null) === JSON.stringify(cleanEnramadaCard(b) ?? null);
}
