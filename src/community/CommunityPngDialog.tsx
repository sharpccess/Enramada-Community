import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import type { EnramadaDoc } from "../app/doc";
import { docToMap } from "../app/doc";
import { bakeEnramadaPng, dataUrlToBytes } from "../core/bake";
import { imageExportDimensions } from "../core/imageExport";
import { enramadaBounds, shiftEnramadaMap } from "../core/model";
import { preloadEnramadaImages } from "../core/render";
import { safeFileName, exportBinaryFile } from "../platform";
import { buildIndex, clampTitle } from "../app/doc";
import { cmT as cxT } from "./communityI18n";
import { useApp } from "../app/store";
import { ENRAMADA_BRAND_URL } from "../core/branding";

const BAND_TEXT = "Hecho con Enramada";

/** Añade la banda inferior de marca al PNG horneado. */
async function addBrandBand(dataUrl: string): Promise<string> {
  const img = new Image();
  await new Promise<void>((resolve, reject) => {
    img.onload = () => resolve();
    img.onerror = () => reject(new Error("image-load-failed"));
    img.src = dataUrl;
  });
  const w = img.naturalWidth || img.width;
  const h = img.naturalHeight || img.height;
  if (!w || !h) return dataUrl;
  const bandH = Math.max(46, Math.round(Math.max(w, h) * 0.036));
  const cv = document.createElement("canvas");
  cv.width = w;
  cv.height = h + bandH;
  const ctx = cv.getContext("2d");
  if (!ctx) return dataUrl;
  ctx.drawImage(img, 0, 0);
  const g = ctx.createLinearGradient(0, h, 0, h + bandH);
  g.addColorStop(0, "#140d24");
  g.addColorStop(1, "#0b0618");
  ctx.fillStyle = g;
  ctx.fillRect(0, h, w, bandH);
  const topLine = Math.max(1, Math.round(bandH * 0.035));
  ctx.fillStyle = "rgba(255, 179, 71, 0.85)";
  ctx.fillRect(0, h, w, topLine);
  const fontPx = Math.max(11, Math.round(bandH * 0.36));
  const pad = Math.round(Math.max(12, w * 0.018));
  const cy = h + bandH / 2 + topLine / 2;
  const dot = Math.max(6, Math.round(fontPx * 0.55));
  ctx.fillStyle = "#ffb347";
  ctx.beginPath();
  ctx.arc(pad + dot / 2, cy, dot / 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.textBaseline = "middle";
  ctx.textAlign = "left";
  ctx.font = `700 ${fontPx}px "Segoe UI", system-ui, -apple-system, Arial, sans-serif`;
  ctx.fillStyle = "#ffffff";
  const madeX = pad + dot + Math.round(fontPx * 0.5);
  ctx.fillText(BAND_TEXT, madeX, cy);
  const madeW = ctx.measureText(BAND_TEXT).width;
  const urlLabel = ENRAMADA_BRAND_URL.replace(/^https?:\/\//, "");
  try {
    ctx.textAlign = "right";
    ctx.fillStyle = "rgba(255, 255, 255, 0.72)";
    ctx.font = `600 ${Math.max(10, Math.round(fontPx * 0.82))}px "Segoe UI", system-ui, -apple-system, Arial, sans-serif`;
    ctx.fillText(urlLabel, w - pad, cy);
  } catch {
    // sin texto de URL si no cabe
  }
  void madeW;
  return cv.toDataURL("image/png");
}

export interface CommunityPngDialogProps {
  open: boolean;
  doc: EnramadaDoc;
  onClose: () => void;
}

export function CommunityPngDialog({ open, doc, onClose }: CommunityPngDialogProps): JSX.Element | null {
  const lang = useApp((s) => s.lang);
  const notify = useApp((s) => s.notify);
  const [scale, setScale] = useState(1.5);
  const [backdrop, setBackdrop] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    setError("");
  }, [open]);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === "Escape" && !busy) {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [open, busy, onClose]);

  if (!open) return null;

  const doExport = async (): Promise<void> => {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const map = docToMap(doc);
      await preloadEnramadaImages(map);
      const bounds = enramadaBounds(map, true, 70);
      const shifted = shiftEnramadaMap(map, -bounds.x, -bounds.y);
      const dims = imageExportDimensions(bounds.w, bounds.h, scale);
      const baked = bakeEnramadaPng(shifted, bounds.w, bounds.h, {
        scale: dims.scale,
        drawBackdrop: backdrop,
        mime: "image/png",
        maxDim: Math.max(dims.width, dims.height, 2560),
        watermark: true,
      });
      if (!baked) throw new Error("bake-failed");
      const finalUrl = await addBrandBand(baked.dataUrl);
      const bytes = dataUrlToBytes(finalUrl);
      if (!bytes) throw new Error("encode-failed");
      const idx = buildIndex(doc);
      const base = safeFileName(clampTitle(doc.meta.title) || clampTitle(idx.root?.title || "") || "mapa", "mapa");
      const saved = await exportBinaryFile(`${base}.png`, bytes, "image/png", { name: "Imagen PNG", extensions: ["png"] });
      if (!saved) return;
      notify(cxT(lang, "PNG exportado: {name}", "PNG exported: {name}", "PNG exportado: {name}", "PNG exporté : {name}", "PNG exportiert: {name}").replace("{name}", saved.name));
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  return createPortal(
    <div className="modal-overlay" data-testid="community-png-overlay" onPointerDown={(e) => { if (e.target === e.currentTarget && !busy) onClose(); }}>
      <div className="modal cm-png-modal" role="dialog" aria-modal="true" aria-label={cxT(lang, "Exportar PNG", "Export PNG", "Exportar PNG", "Exporter PNG", "PNG exportieren")} data-testid="community-png-dialog">
        <div className="modal-head">
          <h2 className="modal-title">{cxT(lang, "Exportar PNG", "Export PNG", "Exportar PNG", "Exporter PNG", "PNG exportieren")}</h2>
          <button type="button" className="icon-btn" onClick={onClose} disabled={busy} aria-label={cxT(lang, "Cerrar", "Close", "Fechar", "Fermer", "Schließen")}>×</button>
        </div>
        <div className="modal-body">
          <p className="cm-muted">
            {cxT(lang, "Única exportación de Community. El PNG incluye la marca de Enramada.", "Community's only export. The PNG includes the Enramada brand band.", "Única exportação da Community. O PNG inclui a marca do Enramada.", "Seule exportation de Community. Le PNG inclut la bande de marque Enramada.", "Einziger Export von Community. Das PNG enthält die Enramada-Markenleiste.")}
          </p>
          <div className="cm-png-row">
            <span className="cm-png-label">{cxT(lang, "Nivel de zoom", "Zoom level", "Nível de zoom", "Niveau de zoom", "Zoomstufe")}</span>
            <div className="cm-png-opts" role="group">
              {[1.5, 2, 3].map((s) => (
                <button key={s} type="button" className={`btn${scale === s ? " btn-primary" : ""}`} data-testid={`png-scale-${s}`} onClick={() => setScale(s)} disabled={busy}>
                  {s}×
                </button>
              ))}
            </div>
          </div>
          <label className="cm-png-check">
            <input type="checkbox" checked={backdrop} onChange={(e) => setBackdrop(e.target.checked)} disabled={busy} data-testid="png-backdrop" />
            <span>{cxT(lang, "Incluir fondo del tema", "Include theme background", "Incluir fundo do tema", "Inclure le fond du thème", "Themenhintergrund einbeziehen")}</span>
          </label>
          {error ? <div className="cm-alert" role="alert">{error}</div> : null}
        </div>
        <div className="modal-actions">
          <button type="button" className="btn" onClick={onClose} disabled={busy}>{cxT(lang, "Cancelar", "Cancel", "Cancelar", "Annuler", "Abbrechen")}</button>
          <button type="button" className="btn btn-primary" data-testid="png-export-confirm" onClick={() => void doExport()} disabled={busy}>
            {busy ? cxT(lang, "Exportando…", "Exporting…", "Exportando…", "Exportation…", "Wird exportiert…") : cxT(lang, "Exportar PNG", "Export PNG", "Exportar PNG", "Exporter PNG", "PNG exportieren")}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
