import { useApp } from "./store";import { readInspectorSections, writeInspectorSections, writeInspectorTab } from "./components/Inspector";

export function openInspectorSection(section: string, scrollTestId?: string): void {
  writeInspectorTab("nodo");
  const cur = readInspectorSections();
  if (!cur[section]) writeInspectorSections({ ...cur, [section]: true });
  if (typeof window !== "undefined") {
    try {
      window.dispatchEvent(
        new CustomEvent("enramada:inspector-intent", {
          detail: { tab: "nodo", section, testId: scrollTestId ?? null },
        }),
      );
    } catch {
      // sin CustomEvent: la Ficha montada ya lee la tarjeta persistida
    }
  }
  const st = useApp.getState();
  const active = st.tabs.find((t) => t.id === st.activeTabId);
  if (active && !active.ui.inspectorOpen) {
    try {
      st.setInspectorOpen(true);
    } catch {
      // sin tienda disponible
    }
  }
  if (typeof document === "undefined") return;
  let tries = 0;
  const reveal = (): void => {
    const wanted = scrollTestId ? document.querySelector<HTMLElement>(`[data-testid="${scrollTestId}"]`) : null;
    const el = wanted ?? document.querySelector<HTMLElement>('[data-testid="activity-editor"]');
    if (el) {
      try {
        el.scrollIntoView({ block: "center" });
      } catch {
        // sin scroll disponible
      }
      return;
    }
    if (tries++ < 50) window.setTimeout(reveal, 70);
  };
  window.setTimeout(reveal, 80);
}
