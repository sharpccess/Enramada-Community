import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { CommunityApp } from "./CommunityApp";
import { useApp } from "../app/store";
import { applyDocumentLang, detectBrowserLang, hasExplicitLangChoice, readStoredLang } from "../i18n/lang";
import { applyStudioThemeAttrs, loadStudioTheme } from "../app/studioThemes";
import { isStandalonePwa, isTauri } from "../platform";
import "../app/app.css";
import "../app/toolbar.css";
import "../app/groupBlock.css";
import "../app/smartartGallery.css";
import "../app/showPanel.css";
import "../app/worldEffect.css";
import "../app/themes.css";
import "../app/map-themes.css";
import "../app/f2.css";
import "../app/achievements.css";
import "../app/drafts.css";
import "../app/taskInline.css";
import "../app/intro.css";
import "../app/autoEffects.css";
import "../app/buzan-ui.css";
import "../app/review.css";
import "../app/contentObjects.css";
import "../app/smartart-activity.css";
import "../app/context-panel.css";
import "../app/outline-prompt.css";
import "../app/icon-art-field.css";
import "../app/icon-library.css";
import "../app/context-menu.css";
import "../app/components/TextArtDialog.css";
import "../app/mobile-ux.css";
import "../app/relaciones.css";
import "./community.css";

applyStudioThemeAttrs(document.documentElement, loadStudioTheme());

function syncPlatformAttrs(): void {
  const ds = document.documentElement.dataset;
  const tauri = isTauri();
  ds.platform = tauri ? "tauri" : "web";
  ds.displayMode = tauri ? "desktop" : isStandalonePwa() ? "standalone" : "browser";
}
syncPlatformAttrs();

function communityInitialLang(): "es" | "en" | "pt" | "fr" | "de" | "ko" | "zh" | "ja" | "it" | "id" | "vi" {
  try {
    const sp = new URLSearchParams(window.location.search);
    const q = sp.get("lang");
    if (q) {
      const n = q.trim().toLowerCase();
      if (/^(es|en|pt|fr|de|ko|zh|ja|it|id|vi)$/.test(n)) return n as "es";
    }
  } catch {
    // sin URL
  }
  if (hasExplicitLangChoice()) {
    const stored = readStoredLang();
    if (stored) return stored;
  }
  const browser = detectBrowserLang();
  return browser ?? "es";
}

const initialLang = communityInitialLang();
const st = useApp.getState();
if (st.lang !== initialLang) st.setLang(initialLang, { sync: false, persist: false });
applyDocumentLang(initialLang);
try {
  document.title = "Enramada Community — Mapas mentales en tu servidor";
} catch {
  // sin document
}

createRoot(document.getElementById("root") as HTMLElement).render(
  <StrictMode>
    <CommunityApp />
  </StrictMode>,
);
