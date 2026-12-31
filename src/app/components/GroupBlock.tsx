import { useEffect, useId, useMemo, useRef, useState } from "react";import { ENRAMADA_EMPHASES, ENRAMADA_EMPHASIS_LABELS, ENRAMADA_GROUP_LABELS_LINE, ENRAMADA_GROUP_LABELS_SHAPE, ENRAMADA_GROUP_LINES, ENRAMADA_GROUP_SHAPES, type EnramadaEmphasis, type EnramadaGroup, type EnramadaGroupLine, type EnramadaGroupShape } from "../../core/model";
import type { Lang } from "../../strings";import { ENRAMADA_NODE_COLORS, docToMap } from "../doc";import { useActiveTab, useApp } from "../store";import { selectedNodeIds } from "../tabs";import { Icon } from "./Icon";import { type Lang5, cxPick, cxT } from "../../i18n/cx";import { cxFlat } from "../i18nText";

export interface GroupBlockProps {
  /** Grupo visual a editar (metadatos `EnramadaGroup`). */
  group: EnramadaGroup;
  /** Idioma de los textos del editor. */
  lang: Lang;
}

interface GroupTexts {
  title: string;
  name: string;
  namePlaceholder: string;
  color: string;
  auto: string;
  autoTitle: string;
  shape: string;
  line: string;
  finish: string;
  vivo: string;
  sobrio: string;
  effect: string;
  effectHint: string;
  noEffect: string;
  collapse: string;
  expand: string;
  collapseTitle: string;
  expandTitle: string;
  addSelection: string;
  removeSelection: string;
  dissolve: string;
  dissolveTitle: string;
  nodes: string;
  countTitle: string;
  added: string;
  addFailed: string;
  selectHint: string;
}

const TEXTS: Record<Lang5, GroupTexts> = {
  es: {
    title: "Grupo visual",
    name: "Nombre del grupo",
    namePlaceholder: "Nombre del grupo",
    color: "Color",
    auto: "Auto",
    autoTitle: "Color automático (heredado del tema)",
    shape: "Forma",
    line: "Línea",
    finish: "Acabado",
    vivo: "Vivo",
    sobrio: "Sobrio",
    effect: "Efecto del grupo",
    effectHint: "Púlsala de nuevo para quitar el efecto",
    noEffect: "Sin efecto",
    collapse: "Plegar grupo",
    expand: "Desplegar grupo",
    collapseTitle: "Plegar grupo (oculta sus nodos)",
    expandTitle: "Desplegar grupo (muestra sus nodos)",
    addSelection: "Añadir selección al grupo",
    removeSelection: "Quitar selección del grupo",
    dissolve: "Disolver grupo",
    dissolveTitle: "Disolver grupo (quita la agrupación de sus nodos)",
    nodes: "nodos",
    countTitle: "Nodos que forman el grupo",
    added: "Selección añadida al grupo",
    addFailed: "No se pudo añadir la selección al grupo",
    selectHint: "Selecciona uno o más nodos en el mapa",
  },
  pt: {
    title: "Grupo visual",
    name: "Nome do grupo",
    namePlaceholder: "Nome do grupo",
    color: "Cor",
    auto: "Auto",
    autoTitle: "Cor automática (herdada do tema)",
    shape: "Forma",
    line: "Linha",
    finish: "Acabamento",
    vivo: "Vivo",
    sobrio: "Sóbrio",
    effect: "Efeito do grupo",
    effectHint: "Clique novamente para remover o efeito",
    noEffect: "Sem efeito",
    collapse: "Recolher grupo",
    expand: "Expandir grupo",
    collapseTitle: "Recolher grupo (oculta seus nós)",
    expandTitle: "Expandir grupo (mostra seus nós)",
    addSelection: "Adicionar seleção ao grupo",
    removeSelection: "Remover seleção do grupo",
    dissolve: "Dissolver grupo",
    dissolveTitle: "Dissolver grupo (remove o agrupamento dos nós)",
    nodes: "nós",
    countTitle: "Nós que formam o grupo",
    added: "Seleção adicionada ao grupo",
    addFailed: "Não foi possível adicionar a seleção ao grupo",
    selectHint: "Selecione um ou mais nós no mapa",
  },
  fr: {
    title: "Groupe visuel",
    name: "Nom du groupe",
    namePlaceholder: "Nom du groupe",
    color: "Couleur",
    auto: "Auto",
    autoTitle: "Couleur automatique (héritée du thème)",
    shape: "Forme",
    line: "Ligne",
    finish: "Finition",
    vivo: "Vif",
    sobrio: "Sobre",
    effect: "Effet du groupe",
    effectHint: "Cliquez à nouveau pour retirer l'effet",
    noEffect: "Sans effet",
    collapse: "Replier le groupe",
    expand: "Déplier le groupe",
    collapseTitle: "Replier le groupe (masque ses nœuds)",
    expandTitle: "Déplier le groupe (affiche ses nœuds)",
    addSelection: "Ajouter la sélection au groupe",
    removeSelection: "Retirer la sélection du groupe",
    dissolve: "Dissoudre le groupe",
    dissolveTitle: "Dissoudre le groupe (retire le regroupement de ses nœuds)",
    nodes: "nœuds",
    countTitle: "Nœuds qui composent le groupe",
    added: "Sélection ajoutée au groupe",
    addFailed: "Impossible d'ajouter la sélection au groupe",
    selectHint: "Sélectionnez un ou plusieurs nœuds sur la carte",
  },
  de: {
    title: "Visuelle Gruppe",
    name: "Gruppenname",
    namePlaceholder: "Gruppenname",
    color: "Farbe",
    auto: "Auto",
    autoTitle: "Automatische Farbe (vom Design geerbt)",
    shape: "Form",
    line: "Linie",
    finish: "Finish",
    vivo: "Lebendig",
    sobrio: "Schlicht",
    effect: "Gruppeneffekt",
    effectHint: "Klicke erneut, um den Effekt zu entfernen",
    noEffect: "Kein Effekt",
    collapse: "Gruppe einklappen",
    expand: "Gruppe ausklappen",
    collapseTitle: "Gruppe einklappen (blendet ihre Knoten aus)",
    expandTitle: "Gruppe ausklappen (zeigt ihre Knoten)",
    addSelection: "Auswahl zur Gruppe hinzufügen",
    removeSelection: "Auswahl aus der Gruppe entfernen",
    dissolve: "Gruppe auflösen",
    dissolveTitle: "Gruppe auflösen (entfernt die Gruppierung ihrer Knoten)",
    nodes: "Knoten",
    countTitle: "Knoten in dieser Gruppe",
    added: "Auswahl zur Gruppe hinzugefügt",
    addFailed: "Die Auswahl konnte nicht zur Gruppe hinzugefügt werden",
    selectHint: "Wähle einen oder mehrere Knoten auf der Karte aus",
  },
  en: {
    title: "Visual group",
    name: "Group name",
    namePlaceholder: "Group name",
    color: "Color",
    auto: "Auto",
    autoTitle: "Automatic color (from the theme)",
    shape: "Shape",
    line: "Line",
    finish: "Finish",
    vivo: "Lively",
    sobrio: "Plain",
    effect: "Group effect",
    effectHint: "Click again to remove the effect",
    noEffect: "No effect",
    collapse: "Collapse group",
    expand: "Expand group",
    collapseTitle: "Collapse group (hides its nodes)",
    expandTitle: "Expand group (shows its nodes)",
    addSelection: "Add selection to group",
    removeSelection: "Remove selection from group",
    dissolve: "Dissolve group",
    dissolveTitle: "Dissolve group (removes grouping from its nodes)",
    nodes: "nodes",
    countTitle: "Nodes in this group",
    added: "Selection added to the group",
    addFailed: "Could not add the selection to the group",
    selectHint: "Select one or more nodes on the map",
  },
};

const SHAPE_LABELS_PT: Record<EnramadaGroupShape, string> = {
  contour: "Contorno",
  round: "Arredondado",
  capsule: "Cápsula",
  band: "Faixa lateral",
  organic: "Orgânico",
};

const LINE_LABELS_PT: Record<EnramadaGroupLine, string> = {
  solid: "Sólida",
  dash: "Tracejada",
  double: "Dupla",
  neon: "Neon",
  rope: "Corda",
  chain: "Corrente",
};

const EMPHASIS_LABELS_PT: Record<EnramadaEmphasis, string> = {
  pulse: "Pulso",
  glow: "Halo",
  strobe: "Estrobo",
  float: "Flutuar",
  bounce: "Quique",
  orbit: "Órbita",
};

const SHAPE_LABELS_FR: Record<EnramadaGroupShape, string> = {
  contour: "Contour",
  round: "Arrondi",
  capsule: "Capsule",
  band: "Bande latérale",
  organic: "Organique",
};

const SHAPE_LABELS_DE: Record<EnramadaGroupShape, string> = {
  contour: "Kontur",
  round: "Abgerundet",
  capsule: "Kapsel",
  band: "Seitenband",
  organic: "Organisch",
};

const LINE_LABELS_FR: Record<EnramadaGroupLine, string> = {
  solid: "Pleine",
  dash: "Tirets",
  double: "Double",
  neon: "Néon",
  rope: "Corde",
  chain: "Chaîne",
};

const LINE_LABELS_DE: Record<EnramadaGroupLine, string> = {
  solid: "Durchgezogen",
  dash: "Gestrichelt",
  double: "Doppelt",
  neon: "Neon",
  rope: "Seil",
  chain: "Kette",
};

const EMPHASIS_LABELS_FR: Record<EnramadaEmphasis, string> = {
  pulse: "Pulsation",
  glow: "Halo",
  strobe: "Stroboscope",
  float: "Flottement",
  bounce: "Rebond",
  orbit: "Orbite",
};

const EMPHASIS_LABELS_DE: Record<EnramadaEmphasis, string> = {
  pulse: "Puls",
  glow: "Glühen",
  strobe: "Stroboskop",
  float: "Schweben",
  bounce: "Hüpfen",
  orbit: "Orbit",
};

const MAX_LABEL = 60;

export function GroupBlock({ group, lang }: GroupBlockProps): JSX.Element {
  const t = cxPick<GroupTexts>(TEXTS, lang);
  const tab = useActiveTab();
  const updateGroup = useApp((s) => s.updateGroup);
  const toggleGroupCollapsed = useApp((s) => s.toggleGroupCollapsed);
  const addSelectionToGroup = useApp((s) => s.addSelectionToGroup);
  const ungroupSelected = useApp((s) => s.ungroupSelected);
  const dissolveGroup = useApp((s) => s.dissolveGroup);
  const notify = useApp((s) => s.notify);

  const inputId = useId();
  const labelFocused = useRef(false);
  const [labelDraft, setLabelDraft] = useState<string | null>(null);

  /* Al cambiar de grupo, descarta el borrador local del nombre. */
  useEffect(() => {
    setLabelDraft(null);
  }, [group.id]);

  /* Cambios externos del nombre (deshacer, otro editor) se reflejan si el
   * campo no tiene el foco; mientras se teclea manda el borrador local para
   * que el saneo de la tienda (recortes, espacios) no mueva el cursor. */
  useEffect(() => {
    if (!labelFocused.current) setLabelDraft(null);
  }, [group.label]);

  const memberCount = useMemo(() => {
    const doc = tab?.doc;
    if (!doc || !Array.isArray(doc.nodes)) return 0;
    const map = docToMap(doc);
    return map.nodes.filter((n) => n.cluster === group.id).length;
  }, [tab, group.id]);

  const hasSelection = useMemo(() => {
    if (!tab || !tab.doc || !Array.isArray(tab.doc.nodes)) return false;
    return selectedNodeIds(tab).length > 0;
  }, [tab]);

  const shape = group.shape ?? "round";
  const line = group.line ?? "neon";
  const finish = group.finish ?? "vivo";
  const collapsed = group.collapsed === true;
  const currentColor = (group.color ?? "").toLowerCase();
  const labelValue = labelDraft ?? group.label;

  return (
    <section
      className="group-block"
      data-testid="group-block"
      data-group-id={group.id}
      aria-label={t.title}
    >
      <header className="gb-head">
        <div className="gb-head-row">
          <span className="gb-heading">
            <span
              className="gb-dot"
              aria-hidden="true"
              style={group.color ? { background: group.color } : undefined}
            />
            <span className="gb-title">{t.title}</span>
          </span>
          <span className="gb-count" data-testid="group-count" title={t.countTitle}>
            {memberCount} {t.nodes}
          </span>
        </div>
        <label className="gb-label gb-name-label" htmlFor={`${inputId}-name`}>
          {t.name}
        </label>
        <input
          id={`${inputId}-name`}
          className="gb-input"
          data-testid="group-label"
          type="text"
          value={labelValue}
          maxLength={MAX_LABEL}
          placeholder={t.namePlaceholder}
          aria-label={t.name}
          autoComplete="off"
          spellCheck={false}
          onFocus={() => {
            labelFocused.current = true;
          }}
          onBlur={() => {
            labelFocused.current = false;
            setLabelDraft(null);
          }}
          onChange={(e) => {
            const next = e.target.value.slice(0, MAX_LABEL);
            setLabelDraft(next);
            updateGroup(group.id, { label: next });
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.currentTarget.blur();
            } else if (e.key === "Escape") {
              labelFocused.current = false;
              setLabelDraft(null);
              e.currentTarget.blur();
            }
          }}
        />
      </header>

      <div className="gb-body">
        <div className="gb-field">
          <span className="gb-label" id={`${inputId}-color`}>
            {t.color}
          </span>
          <div className="gb-colors" role="group" aria-labelledby={`${inputId}-color`}>
            <button
              type="button"
              className={`gb-auto${group.color ? "" : " is-on"}`}
              data-testid="group-color-auto"
              aria-pressed={!group.color}
              title={t.autoTitle}
              onClick={() => updateGroup(group.id, { color: undefined })}
            >
              {t.auto}
            </button>
            {ENRAMADA_NODE_COLORS.map((c) => {
              const on = currentColor === c.toLowerCase();
              return (
                <button
                  key={c}
                  type="button"
                  className={`gb-swatch${on ? " is-on" : ""}`}
                  data-testid={`group-color-${c.replace("#", "").toLowerCase()}`}
                  aria-pressed={on}
                  aria-label={`${t.color} ${c}`}
                  title={c}
                  style={{ background: c }}
                  onClick={() => updateGroup(group.id, { color: c })}
                />
              );
            })}
          </div>
        </div>

        <div className="gb-field">
          <span className="gb-label" id={`${inputId}-shape`}>
            {t.shape}
          </span>
          <div className="gb-seg gb-seg-shape" role="group" aria-labelledby={`${inputId}-shape`}>
            {ENRAMADA_GROUP_SHAPES.map((s) => {
              const on = shape === s;
              const label =
                cxT(lang, cxFlat(ENRAMADA_GROUP_LABELS_SHAPE[s], lang), cxFlat(ENRAMADA_GROUP_LABELS_SHAPE[s], lang), SHAPE_LABELS_PT[s], SHAPE_LABELS_FR[s], SHAPE_LABELS_DE[s]);
              return (
                <button
                  key={s}
                  type="button"
                  className={`gb-seg-btn${on ? " is-on" : ""}`}
                  data-testid={`group-shape-${s}`}
                  aria-pressed={on}
                  title={`${t.shape}: ${label}`}
                  onClick={() => updateGroup(group.id, { shape: s })}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="gb-field">
          <span className="gb-label" id={`${inputId}-line`}>
            {t.line}
          </span>
          <div className="gb-seg gb-seg-line" role="group" aria-labelledby={`${inputId}-line`}>
            {ENRAMADA_GROUP_LINES.map((l) => {
              const on = line === l;
              const label =
                cxT(lang, cxFlat(ENRAMADA_GROUP_LABELS_LINE[l], lang), cxFlat(ENRAMADA_GROUP_LABELS_LINE[l], lang), LINE_LABELS_PT[l], LINE_LABELS_FR[l], LINE_LABELS_DE[l]);
              return (
                <button
                  key={l}
                  type="button"
                  className={`gb-seg-btn${on ? " is-on" : ""}`}
                  data-testid={`group-line-${l}`}
                  aria-pressed={on}
                  title={`${t.line}: ${label}`}
                  onClick={() => updateGroup(group.id, { line: l })}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="gb-field">
          <span className="gb-label" id={`${inputId}-finish`}>
            {t.finish}
          </span>
          <div className="gb-seg gb-seg-finish" role="group" aria-labelledby={`${inputId}-finish`}>
            <button
              type="button"
              className={`gb-seg-btn${finish === "vivo" ? " is-on" : ""}`}
              data-testid="group-finish-vivo"
              aria-pressed={finish === "vivo"}
              title={`${t.finish}: ${t.vivo}`}
              onClick={() => updateGroup(group.id, { finish: "vivo" })}
            >
              {t.vivo}
            </button>
            <button
              type="button"
              className={`gb-seg-btn${finish === "sobrio" ? " is-on" : ""}`}
              data-testid="group-finish-sobrio"
              aria-pressed={finish === "sobrio"}
              title={`${t.finish}: ${t.sobrio}`}
              onClick={() => updateGroup(group.id, { finish: "sobrio" })}
            >
              {t.sobrio}
            </button>
          </div>
        </div>

        <div className="gb-field">
          <span className="gb-label" id={`${inputId}-effect`}>
            {t.effect}
          </span>
          <div className="gb-chips" role="group" aria-labelledby={`${inputId}-effect`}>
            <button
              type="button"
              className={`gb-chip gb-chip-none${group.effect ? "" : " is-on"}`}
              data-testid="group-effect-none"
              aria-pressed={!group.effect}
              title={t.noEffect}
              onClick={() => updateGroup(group.id, { effect: undefined })}
            >
              {t.noEffect}
            </button>
            {ENRAMADA_EMPHASES.map((em: EnramadaEmphasis) => {
              const on = group.effect === em;
              const label =
                cxT(lang, cxFlat(ENRAMADA_EMPHASIS_LABELS[em], lang), cxFlat(ENRAMADA_EMPHASIS_LABELS[em], lang), EMPHASIS_LABELS_PT[em], EMPHASIS_LABELS_FR[em], EMPHASIS_LABELS_DE[em]);
              return (
                <button
                  key={em}
                  type="button"
                  className={`gb-chip gb-chip-${em}${on ? " is-on" : ""}`}
                  data-testid={`group-effect-${em}`}
                  aria-pressed={on}
                  title={on ? `${label} · ${t.effectHint}` : label}
                  onClick={() => updateGroup(group.id, { effect: on ? undefined : em })}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <footer className="gb-actions">
        <button
          type="button"
          className="btn btn-sm gb-btn gb-collapse"
          data-testid="group-collapse-toggle"
          aria-pressed={collapsed}
          aria-label={collapsed ? t.expand : t.collapse}
          title={collapsed ? t.expandTitle : t.collapseTitle}
          onClick={() => toggleGroupCollapsed(group.id)}
        >
          <Icon name={collapsed ? "expand" : "collapse"} size={14} />
          <span>{collapsed ? t.expand : t.collapse}</span>
        </button>
        <button
          type="button"
          className="btn btn-sm gb-btn"
          data-testid="group-add-selection"
          disabled={!hasSelection}
          title={hasSelection ? t.addSelection : t.selectHint}
          onClick={() => {
            const ok = addSelectionToGroup(group.id);
            notify(ok ? t.added : t.addFailed, ok ? "info" : "error");
          }}
        >
          <Icon name="plus" size={14} />
          <span>{t.addSelection}</span>
        </button>
        <button
          type="button"
          className="btn btn-sm gb-btn"
          data-testid="group-remove-selection"
          disabled={!hasSelection}
          title={hasSelection ? t.removeSelection : t.selectHint}
          onClick={() => {
            ungroupSelected();
          }}
        >
          <Icon name="minus" size={14} />
          <span>{t.removeSelection}</span>
        </button>
        <button
          type="button"
          className="btn btn-sm btn-danger gb-btn gb-danger"
          data-testid="group-dissolve"
          title={t.dissolveTitle}
          onClick={() => dissolveGroup(group.id)}
        >
          <Icon name="trash" size={14} />
          <span>{t.dissolve}</span>
        </button>
      </footer>
    </section>
  );
}

export default GroupBlock;
