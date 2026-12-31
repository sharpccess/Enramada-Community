/**
 * Tropikal Enramada — selección compartida del nodo activo (lienzo ↔ ficha).
 * Núcleo portable sin DOM ni React: el lienzo publica aquí el nodo
 * seleccionado de cada documento y la ficha puede suscribirse por `docId`.
 * No escribe datos del documento: sólo qué nodo está seleccionado.
 */
type Listener = () => void;

const selectionByDoc = new Map<string, string | null>();
const listeners = new Set<Listener>();

export function getEnramadaSelection(docId: string): string | null {
  return selectionByDoc.get(docId) ?? null;
}

export function setEnramadaSelection(docId: string, nodeId: string | null): void {
  const prev = selectionByDoc.get(docId) ?? null;
  if (prev === nodeId) return;
  if (nodeId === null) selectionByDoc.delete(docId);
  else selectionByDoc.set(docId, nodeId);
  for (const listener of [...listeners]) listener();
}

export function subscribeEnramadaSelection(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
