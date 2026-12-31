export interface RuntimeHooks {
  canCreateMapWithTabs: (tabCount: number) => boolean;
  requestPlanLimit: (reason?: string) => void;
  trackMapGenerated: (kind: "editor-new" | "editor-template" | "editor-import" | "editor-ai") => void;
}

const defaults: RuntimeHooks = {
  canCreateMapWithTabs: () => true,
  requestPlanLimit: () => {},
  trackMapGenerated: () => {},
};

let hooks: RuntimeHooks = { ...defaults };

export function setRuntimeHooks(partial: Partial<RuntimeHooks>): void {
  hooks = { ...hooks, ...partial };
}

export function resetRuntimeHooks(): void {
  hooks = { ...defaults };
}

export function canCreateMapWithTabs(tabCount: number): boolean {
  return hooks.canCreateMapWithTabs(tabCount);
}

export function requestPlanLimit(reason = "new"): void {
  hooks.requestPlanLimit(reason);
}

export function trackMapGenerated(kind: Parameters<RuntimeHooks["trackMapGenerated"]>[0]): void {
  hooks.trackMapGenerated(kind);
}
