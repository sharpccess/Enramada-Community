import { serializeDoc, type EnramadaDoc } from "../app/doc";
import { ENRAMADA_BRAND_URL } from "../core/branding";

export const ONLINE_HOME_URL = `${ENRAMADA_BRAND_URL}/`;
export const ONLINE_IMPORT_PAGE_URL = `${ENRAMADA_BRAND_URL}/importar/?from=community`;
export const SOURCE_CODE_URL = "https://github.com/sharpccess/enramada-community";
export const LICENSE_URL = `${SOURCE_CODE_URL}/blob/main/LICENSE`;
export const SOURCE_CODE_LABEL = "github.com/sharpccess/enramada-community";

/** Codifica texto UTF-8 como base64url sin padding. */
export function encodeImportPayload(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    const part = bytes.subarray(i, Math.min(bytes.length, i + chunk));
    binary += String.fromCharCode.apply(null, Array.from(part));
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

const MAX_INLINE_PAYLOAD = 900_000;

/** Enlace a la versión en línea: con el mapa en el hash si cabe; si no, página de importación. */
export function onlineImportUrlFor(doc: EnramadaDoc): string {
  try {
    const content = serializeDoc(doc);
    if (content.length <= MAX_INLINE_PAYLOAD) {
      const payload = encodeImportPayload(content);
      if (payload.length <= 1_200_000) {
        return `${ENRAMADA_BRAND_URL}/?editor=1#import=${payload}`;
      }
    }
  } catch {
    // si no se puede serializar, cae a la página de importación
  }
  return ONLINE_IMPORT_PAGE_URL;
}

export function openOnlineImport(doc: EnramadaDoc): void {
  const url = onlineImportUrlFor(doc);
  try {
    const win = window.open(url, "_blank", "noopener,noreferrer");
    if (win) {
      try {
        win.opener = null;
      } catch {
        // sin opener
      }
    }
  } catch {
    // sin ventanas: el enlace alternativo sigue disponible
  }
}
