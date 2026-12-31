import { iconArtCollectionOf, iconArtUrl } from "../../core/iconLibrary";

export interface IconArtGlyphProps {
  /** Id `coleccion/slug` del icono. */
  id: string;
  /** Clase extra opcional para el elemento pintado. */
  className?: string;
}

export function IconArtGlyph({ id, className }: IconArtGlyphProps): JSX.Element {
  const url = iconArtUrl(id);
  if (!url) return <></>;
  if (iconArtCollectionOf(id) === "iso") {
    const cls = className ? `icon-art-iso ${className}` : "icon-art-iso";
    return (
      <span
        className={cls}
        data-icon-kind="iso"
        aria-hidden="true"
        style={{ WebkitMaskImage: `url("${url}")`, maskImage: `url("${url}")` }}
      />
    );
  }
  return <img src={url} alt="" loading="lazy" decoding="async" draggable={false} className={className} />;
}
