
export const ENRAMADA_BACKGROUND_IMAGE_MAX = 420000;
export const ENRAMADA_BACKGROUND_IMAGE_MAX_BYTES = 300000;

/** Sanea `backgroundImage`: data URL de imagen (PNG/JPEG/WEBP/GIF) o https ≤ 420000 chars. */
export function cleanBackgroundImage(raw: unknown): string | undefined {
  if (typeof raw !== "string") return undefined;
  const s = raw.trim();
  if (!s || s.length > ENRAMADA_BACKGROUND_IMAGE_MAX) return undefined;
  if (/^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=\s]+$/i.test(s)) {
    return s.replace(/\s+/g, "");
  }
  if (/^https:\/\/[^\s"'<>]+$/i.test(s)) return s;
  return undefined;
}

export function sameBackgroundImage(a: unknown, b: unknown): boolean {
  return cleanBackgroundImage(a) === cleanBackgroundImage(b);
}
