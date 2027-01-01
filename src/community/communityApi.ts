export interface CommunityMapMeta {
  id: string;
  title: string;
  updatedAt: number;
  size: number;
  viewUrl: string;
}

export class CommunityApiError extends Error {
  code: string;
  status: number;
  constructor(message: string, code = "error", status = 0) {
    super(message);
    this.name = "CommunityApiError";
    this.code = code;
    this.status = status;
  }
}

/** Raíz de la instalación Community (resuelve rutas profundas como /escaparate/<id>). */
function communityBaseUrl(): string {
  try {
    const u = new URL(document.baseURI);
    let path = u.pathname;
    if (/\/escaparate\/[a-z0-9]{8,32}\/?$/i.test(path)) path = path.replace(/escaparate\/[a-z0-9]{8,32}\/?$/i, "");
    else if (/\/(?:escaparate|view|index)\.php$/i.test(path)) path = path.replace(/[^/]*$/, "");
    else if (!path.endsWith("/")) path = path.replace(/[^/]*$/, "");
    u.pathname = path.endsWith("/") ? path : `${path}/`;
    u.search = "";
    u.hash = "";
    return u.toString();
  } catch {
    return document.baseURI;
  }
}

function apiUrl(action: string, params: Record<string, string> = {}): string {
  try {
    const u = new URL("api/community.php", communityBaseUrl());
    u.searchParams.set("action", action);
    for (const [k, v] of Object.entries(params)) u.searchParams.set(k, v);
    return u.toString();
  } catch {
    const extra = Object.entries(params).map(([k, v]) => `&${encodeURIComponent(k)}=${encodeURIComponent(v)}`).join("");
    return `api/community.php?action=${encodeURIComponent(action)}${extra}`;
  }
}

export function resolveCommunityUrl(rel: string): string {
  try {
    return new URL(rel.replace(/^\/+/, ""), communityBaseUrl()).toString();
  } catch {
    return rel;
  }
}

export function communityViewHref(id: string): string {
  try {
    return new URL(`view.php?id=${encodeURIComponent(id)}`, communityBaseUrl()).toString();
  } catch {
    return `view.php?id=${encodeURIComponent(id)}`;
  }
}

export function communityShowcaseHref(id: string): string {
  try {
    return new URL(`escaparate/${encodeURIComponent(id)}`, communityBaseUrl()).toString();
  } catch {
    return `escaparate/${encodeURIComponent(id)}`;
  }
}

export function communityEditHref(id: string): string {
  try {
    return new URL(`?map=${encodeURIComponent(id)}`, communityBaseUrl()).toString();
  } catch {
    return `?map=${encodeURIComponent(id)}`;
  }
}

async function parseResponse<T>(res: Response): Promise<T> {
  let data: unknown = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }
  const obj = (data && typeof data === "object" ? data : {}) as Record<string, unknown>;
  if (!res.ok || obj.ok === false) {
    const code = typeof obj.error === "string" ? obj.error : `http_${res.status}`;
    const msg = typeof obj.message === "string" && obj.message ? obj.message : `Error del servidor (${res.status})`;
    throw new CommunityApiError(msg, code, res.status);
  }
  return obj as T;
}

export async function listCommunityMaps(): Promise<CommunityMapMeta[]> {
  const res = await fetch(apiUrl("list"), { headers: { Accept: "application/json" }, cache: "no-store" });
  const data = await parseResponse<{ maps?: CommunityMapMeta[] }>(res);
  const list = Array.isArray(data.maps) ? data.maps : [];
  return list.map((m) => ({
    id: String(m.id ?? ""),
    title: String(m.title ?? "Mapa sin título"),
    updatedAt: Number(m.updatedAt ?? 0) || 0,
    size: Number(m.size ?? 0) || 0,
    viewUrl: String(m.viewUrl ?? `view.php?id=${encodeURIComponent(String(m.id ?? ""))}`),
  }));
}

export async function loadCommunityMap(id: string): Promise<{ id: string; title: string; updatedAt: number; content: string; viewUrl: string }> {
  const res = await fetch(apiUrl("get", { id }), { headers: { Accept: "application/json" }, cache: "no-store" });
  const data = await parseResponse<{ id?: string; title?: string; updatedAt?: number; content?: string; viewUrl?: string }>(res);
  if (typeof data.content !== "string" || !data.content) throw new CommunityApiError("El archivo del mapa está vacío.", "empty", 0);
  return {
    id: String(data.id ?? id),
    title: String(data.title ?? "Mapa sin título"),
    updatedAt: Number(data.updatedAt ?? 0) || 0,
    content: data.content,
    viewUrl: String(data.viewUrl ?? `view.php?id=${encodeURIComponent(id)}`),
  };
}

export async function saveCommunityMap(id: string | null, content: string): Promise<{ id: string; title: string; updatedAt: number; viewUrl: string }> {
  const res = await fetch(apiUrl("save"), {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ id: id || undefined, content }),
  });
  const data = await parseResponse<{ id?: string; title?: string; updatedAt?: number; viewUrl?: string }>(res);
  if (!data.id) throw new CommunityApiError("El servidor no devolvió el identificador del mapa.", "no_id", 0);
  return {
    id: String(data.id),
    title: String(data.title ?? "Mapa sin título"),
    updatedAt: Number(data.updatedAt ?? 0) || 0,
    viewUrl: String(data.viewUrl ?? `view.php?id=${encodeURIComponent(String(data.id))}`),
  };
}

export async function deleteCommunityMap(id: string): Promise<void> {
  const res = await fetch(apiUrl("delete"), {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ id }),
  });
  await parseResponse<{ ok?: boolean }>(res);
}
