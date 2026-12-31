/**
 * Textos visibles de importación de archivos / esquema (FASE 1).
 * Traduce los códigos de `ImportFileError` (o el resultado `{ error, count, limit }`
 * de crear mapa desde un esquema pegado) a los mensajes localizados.
 */
import { IMPORT_FILE_MAX_NODES, ImportFileError } from "../core/importFile";
import { tf, type Strings } from "../strings";

function finiteNumber(v: unknown): number | undefined {
  return typeof v === "number" && Number.isFinite(v) ? v : undefined;
}

/**
 * Devuelve el texto localizado para un error de importación, o `null` si el
 * error no es de este flujo (para que el llamador use su mensaje genérico).
 */
export function importErrorText(input: unknown, S: Strings): string | null {
  let code = "";
  let count: number | undefined;
  let limit: number | undefined;

  if (input instanceof ImportFileError) {
    code = input.code;
    count = input.count;
    limit = input.limit;
  } else if (typeof input === "string") {
    code = input;
  } else if (input && typeof input === "object") {
    const rec = input as { code?: unknown; error?: unknown; message?: unknown; count?: unknown; limit?: unknown };
    code =
      typeof rec.code === "string"
        ? rec.code
        : typeof rec.error === "string"
          ? rec.error
          : typeof rec.message === "string"
            ? rec.message
            : "";
    count = finiteNumber(rec.count);
    limit = finiteNumber(rec.limit);
  }

  switch (code) {
    case "empty-file":
      return S.msgs.importEmpty;
    case "unsupported-file":
      return S.msgs.importUnsupported;
    case "read-failed":
      return S.msgs.importReadFailed;
    case "too-many-nodes":
      return tf(S.msgs.importTooManyNodes, {
        count: count ?? "?",
        max: limit ?? IMPORT_FILE_MAX_NODES,
      });
    case "invalid-opml":
      return S.msgs.invalidOpml;
    case "invalid-text":
      return S.msgs.invalidText;
    default:
      return null;
  }
}
