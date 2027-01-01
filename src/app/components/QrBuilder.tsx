import { useRef, useState } from "react";
import { qrPng } from "../../core/qr";
import "../qr-builder.css";

export interface QrGenerated {
  dataUrl: string;
  width: number;
  height: number;
}

export interface QrBuilderProps {
  /** Recibe el PNG raster local generado (sin servicios externos). */
  onGenerated: (generated: QrGenerated) => void;
  /** Prefijo de data-testid (por defecto `qr-builder`). */
  testId?: string;
  /** Deshabilita el botón mientras la superficie está ocupada. */
  disabled?: boolean;
  /** Cierra el panel tras generar (compositor de contenido). */
  closeOnGenerate?: boolean;
  /** Texto del botón (por defecto «Crear código QR»). */
  buttonLabel?: string;
  /** Clase extra del botón para integrarlo en barras propias. */
  buttonClassName?: string;
}

export function QrBuilder({ onGenerated, testId = "qr-builder", disabled = false, closeOnGenerate = false, buttonLabel = "Crear código QR", buttonClassName = "" }: QrBuilderProps): JSX.Element {
  const [open, setOpen] = useState(false);
  const [url, setUrl] = useState("");
  const [error, setError] = useState("");
  const [preview, setPreview] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const panelId = `${testId}-panel`;

  const generate = (): void => {
    const text = url.trim();
    if (!text) {
      setError("Pega una URL para generar el código QR.");
      return;
    }
    const res = qrPng(text, { px: 640 });
    if (!res) {
      setError("La URL no cabe en un código QR. Prueba con una dirección más corta.");
      return;
    }
    setError("");
    setPreview(res.dataUrl);
    onGenerated({ dataUrl: res.dataUrl, width: res.width, height: res.height });
    if (closeOnGenerate) setOpen(false);
  };

  return (
    <div className="qr-builder" data-testid={testId}>
      <button
        type="button"
        className={`btn btn-sm qr-builder-toggle${buttonClassName ? ` ${buttonClassName}` : ""}`}
        data-testid={`${testId}-toggle`}
        aria-expanded={open}
        aria-controls={panelId}
        aria-label={buttonLabel || "Crear código QR"}
        disabled={disabled}
        onClick={() => {
          setOpen((v) => {
            const next = !v;
            if (next) window.setTimeout(() => inputRef.current?.focus(), 0);
            return next;
          });
          setError("");
        }}
      >
        {buttonLabel || "Crear código QR"}
      </button>
      {open ? (
        <div className="qr-builder-panel" id={panelId} data-testid={`${testId}-panel`}>
          <label className="qr-builder-label" htmlFor={`${testId}-url`}>
            URL del código QR
          </label>
          <input
            ref={inputRef}
            id={`${testId}-url`}
            type="text"
            inputMode="url"
            className="field-input qr-builder-input"
            data-testid={`${testId}-url`}
            placeholder="https://wa.me/… · https://instagram.com/… · https://tu-menu.com"
            value={url}
            disabled={disabled}
            onChange={(e) => {
              setUrl(e.target.value);
              setError("");
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                generate();
              }
            }}
          />
          <div className="qr-builder-row">
            <button
              type="button"
              className="btn btn-sm btn-primary"
              data-testid={`${testId}-generate`}
              disabled={disabled || !url.trim()}
              onClick={generate}
            >
              Generar QR y usar
            </button>
            {preview ? (
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => {
                  setPreview("");
                  setError("");
                }}
              >
                Limpiar
              </button>
            ) : null}
          </div>
          {error ? (
            <p className="qr-builder-error" role="alert" data-testid={`${testId}-error`}>
              {error}
            </p>
          ) : null}
          {preview ? (
            <div className="qr-builder-preview">
              <img src={preview} alt="Código QR generado" data-testid={`${testId}-preview`} />
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

export default QrBuilder;
