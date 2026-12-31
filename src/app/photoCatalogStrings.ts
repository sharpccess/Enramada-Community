/**
 * Textos del catálogo fotográfico en los 5 idiomas base (es/en/pt/fr/de). Los
 * 6 idiomas adicionales del repo caen a inglés (mismo criterio que `cxStr`
 * cuando no hay entrada en los diccionarios de i18n). Módulo sin React.
 */
import type { Lang } from "../strings";
import { normLang } from "../i18n/cx";
import { tf } from "../strings";

type PcLang = "es" | "en" | "pt" | "fr" | "de";

interface PcCopy {
  es: string;
  en: string;
  pt: string;
  fr: string;
  de: string;
}

const COPY = {
  kicker: {
    es: "Catálogo fotográfico",
    en: "Photo catalog",
    pt: "Catálogo fotográfico",
    fr: "Catalogue photo",
    de: "Fotokatalog",
  },
  sourceTitle: {
    es: "Catálogo de fotos",
    en: "Photo catalog",
    pt: "Catálogo de fotos",
    fr: "Catalogue de photos",
    de: "Fotokatalog",
  },
  sourceHint: {
    es: "Elige varias imágenes JPG, PNG o WebP, o una carpeta. Se ordenarán por fecha EXIF (si la tienen) o por nombre y se redimensionarán a 1920 px como máximo.",
    en: "Pick several JPG, PNG or WebP images, or a folder. They will be sorted by EXIF date (when available) or by name and resized to a maximum of 1920 px.",
    pt: "Escolha várias imagens JPG, PNG ou WebP, ou uma pasta. Serão ordenadas por data EXIF (se houver) ou por nome e redimensionadas para no máximo 1920 px.",
    fr: "Choisissez plusieurs images JPG, PNG ou WebP, ou un dossier. Elles seront triées par date EXIF (si disponible) ou par nom et redimensionnées à 1920 px maximum.",
    de: "Wähle mehrere JPG-, PNG- oder WebP-Bilder oder einen Ordner. Sie werden nach EXIF-Datum (falls vorhanden) oder nach Namen sortiert und auf höchstens 1920 px verkleinert.",
  },
  pickFiles: {
    es: "Elegir fotos…",
    en: "Choose photos…",
    pt: "Escolher fotos…",
    fr: "Choisir des photos…",
    de: "Fotos auswählen…",
  },
  pickFolder: {
    es: "Elegir carpeta…",
    en: "Choose folder…",
    pt: "Escolher pasta…",
    fr: "Choisir un dossier…",
    de: "Ordner auswählen…",
  },
  cancel: { es: "Cancelar", en: "Cancel", pt: "Cancelar", fr: "Annuler", de: "Abbrechen" },
  close: { es: "Cerrar", en: "Close", pt: "Fechar", fr: "Fermer", de: "Schließen" },
  choiceTitle: {
    es: "¿Qué quieres hacer con estas imágenes?",
    en: "What do you want to do with these images?",
    pt: "O que você quer fazer com estas imagens?",
    fr: "Que voulez-vous faire avec ces images ?",
    de: "Was möchtest du mit diesen Bildern tun?",
  },
  choiceHint: {
    es: "{n} fotos compatibles listas para catalogar.",
    en: "{n} compatible photos ready to catalog.",
    pt: "{n} fotos compatíveis prontas para catalogar.",
    fr: "{n} photos compatibles prêtes à être cataloguées.",
    de: "{n} kompatible Fotos zum Katalogisieren bereit.",
  },
  choiceFolder: {
    es: "Carpeta: {name}",
    en: "Folder: {name}",
    pt: "Pasta: {name}",
    fr: "Dossier : {name}",
    de: "Ordner: {name}",
  },
  choiceInvalid: {
    es: "{n} archivo(s) no compatible(s) se omitirán y se reportarán.",
    en: "{n} unsupported file(s) will be skipped and reported.",
    pt: "{n} arquivo(s) não compatível(is) serão ignorados e relatados.",
    fr: "{n} fichier(s) non pris en charge seront ignorés et signalés.",
    de: "{n} nicht unterstützte Datei(en) werden übersprungen und gemeldet.",
  },
  choiceCreate: {
    es: "Crear catálogo de fotos",
    en: "Create photo catalog",
    pt: "Criar catálogo de fotos",
    fr: "Créer un catalogue de photos",
    de: "Fotokatalog erstellen",
  },
  choiceAdd: {
    es: "Añadir al mapa actual",
    en: "Add to current map",
    pt: "Adicionar ao mapa atual",
    fr: "Ajouter à la carte actuelle",
    de: "Zur aktuellen Karte hinzufügen",
  },
  dialogTitle: {
    es: "Crear catálogo de fotos",
    en: "Create photo catalog",
    pt: "Criar catálogo de fotos",
    fr: "Créer un catalogue de photos",
    de: "Fotokatalog erstellen",
  },
  nameLabel: {
    es: "Nombre del catálogo",
    en: "Catalog name",
    pt: "Nome do catálogo",
    fr: "Nom du catalogue",
    de: "Katalogname",
  },
  defaultName: {
    es: "Mi catálogo",
    en: "My catalog",
    pt: "Meu catálogo",
    fr: "Mon catalogue",
    de: "Mein Katalog",
  },
  preparing: {
    es: "Preparando fotos…",
    en: "Preparing photos…",
    pt: "Preparando fotos…",
    fr: "Préparation des photos…",
    de: "Fotos werden vorbereitet…",
  },
  progress: {
    es: "{done} de {total}",
    en: "{done} of {total}",
    pt: "{done} de {total}",
    fr: "{done} sur {total}",
    de: "{done} von {total}",
  },
  count: {
    es: "{n} fotos",
    en: "{n} photos",
    pt: "{n} fotos",
    fr: "{n} photos",
    de: "{n} Fotos",
  },
  countOne: {
    es: "1 foto",
    en: "1 photo",
    pt: "1 foto",
    fr: "1 photo",
    de: "1 Foto",
  },
  weight: {
    es: "Peso estimado: {mb} MB",
    en: "Estimated size: {mb} MB",
    pt: "Peso estimado: {mb} MB",
    fr: "Poids estimé : {mb} Mo",
    de: "Geschätzte Größe: {mb} MB",
  },
  orderHint: {
    es: "Orden: {order}. Arrastra una foto sobre otra en el lienzo para reordenarlas.",
    en: "Order: {order}. Drag a photo onto another on the canvas to reorder them.",
    pt: "Ordem: {order}. Arraste uma foto sobre outra na tela para reordená-las.",
    fr: "Ordre : {order}. Faites glisser une photo sur une autre dans le canevas pour les réordonner.",
    de: "Reihenfolge: {order}. Ziehe ein Foto im Arbeitsbereich auf ein anderes, um sie umzusortieren.",
  },
  orderExif: {
    es: "fecha EXIF y luego nombre",
    en: "EXIF date, then name",
    pt: "data EXIF e depois nome",
    fr: "date EXIF puis nom",
    de: "EXIF-Datum, dann Name",
  },
  orderName: {
    es: "nombre de archivo",
    en: "file name",
    pt: "nome do arquivo",
    fr: "nom de fichier",
    de: "Dateiname",
  },
  warning: {
    es: "El catálogo pesa ~{mb} MB y puede tardar en abrirse o no caber en este dispositivo. Podrás crearlo, pero si es muy grande quizá no se guarde en el servidor.",
    en: "The catalog weighs ~{mb} MB and may take a while to open or not fit on this device. You can still create it, but if it is very large it may not save to the server.",
    pt: "O catálogo pesa ~{mb} MB e pode demorar em abrir ou não caber neste dispositivo. Você poderá criá-lo, mas se for muito grande talvez não seja salvo no servidor.",
    fr: "Le catalogue pèse ~{mb} Mo et peut être long à ouvrir ou ne pas tenir sur cet appareil. Vous pouvez le créer, mais s’il est très volumineux il risque de ne pas être enregistré sur le serveur.",
    de: "Der Katalog wiegt ~{mb} MB und kann lange zum Öffnen brauchen oder nicht auf dieses Gerät passen. Du kannst ihn erstellen, aber wenn er sehr groß ist, wird er vielleicht nicht auf dem Server gespeichert.",
  },
  warnAck: {
    es: "Entiendo y quiero crearlo igualmente",
    en: "I understand and want to create it anyway",
    pt: "Entendo e quero criá-lo mesmo assim",
    fr: "Je comprends et je veux le créer quand même",
    de: "Ich verstehe es und möchte ihn trotzdem erstellen",
  },
  confirm: {
    es: "Crear catálogo",
    en: "Create catalog",
    pt: "Criar catálogo",
    fr: "Créer le catalogue",
    de: "Katalog erstellen",
  },
  failedTitle: {
    es: "Archivos no importados ({n}):",
    en: "Files not imported ({n}):",
    pt: "Arquivos não importados ({n}):",
    fr: "Fichiers non importés ({n}) :",
    de: "Nicht importierte Dateien ({n}):",
  },
  failedMore: {
    es: "…y {n} más",
    en: "…and {n} more",
    pt: "…e {n} mais",
    fr: "…et {n} de plus",
    de: "…und {n} weitere",
  },
  tooMany: {
    es: "Máximo {max} fotos por importación: se encontraron {n}. No se importó nada.",
    en: "Maximum {max} photos per import: {n} were found. Nothing was imported.",
    pt: "Máximo de {max} fotos por importação: foram encontradas {n}. Nada foi importado.",
    fr: "{max} photos maximum par importation : {n} trouvées. Rien n’a été importé.",
    de: "Höchstens {max} Fotos pro Import: {n} gefunden. Es wurde nichts importiert.",
  },
  noValid: {
    es: "No hay ninguna imagen válida para crear el catálogo. No se creó ninguna pestaña.",
    en: "There is no valid image to create the catalog. No tab was created.",
    pt: "Não há nenhuma imagem válida para criar o catálogo. Nenhuma aba foi criada.",
    fr: "Aucune image valide pour créer le catalogue. Aucun onglet n’a été créé.",
    de: "Es gibt kein gültiges Bild für den Katalog. Es wurde kein Tab erstellt.",
  },
  created: {
    es: "Catálogo «{name}» creado con {n} fotos",
    en: "Catalog “{name}” created with {n} photos",
    pt: "Catálogo «{name}» criado com {n} fotos",
    fr: "Catalogue « {name} » créé avec {n} photos",
    de: "Katalog „{name}“ mit {n} Fotos erstellt",
  },
  reasonNotEmpty: {
    es: "no es una imagen",
    en: "not an image",
    pt: "não é uma imagem",
    fr: "n’est pas une image",
    de: "kein Bild",
  },
  reasonUnsupported: {
    es: "formato no admitido (solo JPG, PNG o WebP)",
    en: "unsupported format (JPG, PNG or WebP only)",
    pt: "formato não suportado (apenas JPG, PNG ou WebP)",
    fr: "format non pris en charge (JPG, PNG ou WebP uniquement)",
    de: "nicht unterstütztes Format (nur JPG, PNG oder WebP)",
  },
  reasonDecode: {
    es: "no se pudo leer o está dañada",
    en: "could not be read or is corrupted",
    pt: "não foi possível ler ou está danificada",
    fr: "illisible ou endommagée",
    de: "konnte nicht gelesen werden oder ist beschädigt",
  },
  reasonTooLarge: {
    es: "demasiado pesada incluso tras recomprimir",
    en: "too large even after recompressing",
    pt: "demasiado grande mesmo após recomprimir",
    fr: "trop lourde même après recompression",
    de: "auch nach erneutem Komprimieren zu groß",
  },
  reasonUnreadable: {
    es: "no se pudo leer la entrada",
    en: "entry could not be read",
    pt: "não foi possível ler a entrada",
    fr: "entrée illisible",
    de: "Eintrag konnte nicht gelesen werden",
  },
  sourcePickLabel: {
    es: "Origen de las fotos",
    en: "Photo source",
    pt: "Origem das fotos",
    fr: "Source des photos",
    de: "Fotoquelle",
  },
  lightboxLabel: {
    es: "Foto a pantalla completa",
    en: "Full-screen photo",
    pt: "Foto em tela cheia",
    fr: "Photo en plein écran",
    de: "Foto im Vollbild",
  },
  lightboxClose: {
    es: "Cerrar foto",
    en: "Close photo",
    pt: "Fechar foto",
    fr: "Fermer la photo",
    de: "Foto schließen",
  },
} as const satisfies Record<string, PcCopy>;

export type PhotoCatalogStringKey = keyof typeof COPY;

function langOf(lang: string | null | undefined): PcLang {
  const n = normLang(lang);
  return n === "es" || n === "en" || n === "pt" || n === "fr" || n === "de" ? n : "en";
}

/** Traduce una clave del catálogo con sustitución `{var}` (fallback inglés). */
export function pcT(
  lang: Lang | string | null | undefined,
  key: PhotoCatalogStringKey,
  vars?: Record<string, string | number>,
): string {
  const copy: PcCopy = COPY[key];
  const text = copy[langOf(lang)] || copy.en;
  return vars ? tf(text, vars) : text;
}
