import { useEffect, useMemo, useRef, useState } from "react";import { createPortal } from "react-dom";import { ENRAMADA_TEMPLATES, THEME_IDS, buildEnramadaTemplate, docToMap, hrefHostOf, type EnramadaDoc, type EnramadaTemplateId, type EnramadaThemeName, type ThemeId } from "../doc";import { DESIGN_PRESETS, type DesignPresetNiche } from "../../core/designPresets";import { nodeById, rootOf } from "../../core/model";import { openExternalUrl } from "../../platform";
import { importErrorText } from "../importMessages";import { tf } from "../../strings";import { useActiveTab, useApp, useStrings } from "../store";import { bakeThumb, themeBackdrop } from "../preview";import { Icon } from "./Icon";import { IconLibraryDialog } from "./IconLibraryDialog";
import { cxT , normLang} from "../../i18n/cx";


function useDialogKeys(onClose: () => void): void {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [onClose]);
}

function DialogShell({
  title,
  testId,
  wide,
  bodyClass,
  onClose,
  children,
  footer,
}: {
  title: string;
  testId: string;
  wide?: boolean;
  bodyClass?: string;
  onClose: () => void;
  children: React.ReactNode;
  footer?: React.ReactNode;
}): JSX.Element {
  useDialogKeys(onClose);
  const S = useStrings();
  return createPortal(
    <div
      className="modal-overlay"
      data-testid={`${testId}-overlay`}
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={`modal modal-f2${wide ? " modal-wide" : ""}`}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        data-testid={testId}
      >
        <div className="modal-head">
          <h2 className="modal-title">{title}</h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label={S.actions.close} title={S.actions.close}>
            <Icon name="close" size={16} />
          </button>
        </div>
        <div className={`modal-body modal-body-f2${bodyClass ? ` ${bodyClass}` : ""}`}>{children}</div>
        {footer ? <div className="modal-actions">{footer}</div> : null}
      </div>
    </div>,
    document.body,
  );
}

/* ------------------------------------------------------------------ */
/* Nuevo mapa · galería de plantillas                                  */
/* ------------------------------------------------------------------ */

function Thumb({
  doc,
  theme,
  alt,
}: {
  doc: EnramadaDoc;
  theme?: EnramadaThemeName | null;
  alt: string;
}): JSX.Element {
  const src = useMemo(() => bakeThumb(doc, { width: 320, height: 176, theme }), [doc, theme]);
  const bg = themeBackdrop(theme ?? doc.theme);
  return (
    <span className="tpl-thumb" style={{ background: bg }}>
      {src ? <img src={src} alt={alt} draggable={false} /> : null}
    </span>
  );
}

/** Grupo de plantillas: nichos de recetas + grupo propio de Portales Enramada. */
type TemplateNiche = DesignPresetNiche | "portales" | "mapbooks";

/** Plantillas de la galería agrupadas por nicho (todas las de `ENRAMADA_TEMPLATES`, una vez cada una). */
const TEMPLATE_NICHES: ReadonlyArray<{ niche: TemplateNiche; ids: readonly EnramadaTemplateId[] }> = [
  { niche: "mapbooks", ids: ["mapbook"] },
  { niche: "educativo", ids: ["lesson", "tutorial", "examen", "concepto", "lectura"] },
  { niche: "marketing", ids: ["producto", "campana", "contenidos", "cliente"] },
  { niche: "portales", ids: ["escaparate", "bio", "hubproyecto"] },
  { niche: "empresa", ids: ["empresa", "project", "reunion", "diagnostico"] },
  { niche: "general", ids: ["clasico", "idea", "brainstorm", "problem", "notes", "cumple", "navidad", "amor", "invitacion", "gracias"] },
];

const PT_TEMPLATE_COPY: Record<string, { name: string; hint: string }> = {
  mapbook: { name: "Crie seu Mapbook", hint: "Modelo guiado em 5 ramos: do que trata, princípios-chave, ideias para aplicar, para quem é e sua nota pessoal." },
  idea: { name: "Ideia central", hint: "Uma ideia em uma frase e quatro perguntas para abri-la." },
  brainstorm: { name: "Brainstorm", hint: "Soltar sem filtro, combinar e avaliar sem frear o fluxo." },
  project: { name: "Planejamento de projeto", hint: "Objetivo, escopo, equipe, marcos e riscos com tarefas e progresso." },
  lesson: { name: "Aula ou lição", hint: "Objetivo, início, desenvolvimento, prática, fechamento e avaliação." },
  problem: { name: "Problema → causas → soluções", hint: "Fatos, causas raiz e soluções com próximo passo." },
  notes: { name: "Anotações", hint: "Temas, ideias-chave, dúvidas, links e tarefas de revisão." },
  producto: { name: "Produto / serviço", hint: "Proposta de valor, benefícios, oferta e preços, público, prova social e chamada para ação." },
  empresa: { name: "Empresa / estratégia", hint: "Resumo executivo, objetivos e KPIs, orçamento, riscos, decisões e equipe." },
  examen: { name: "Exame / revisão", hint: "Conteúdo, datas-chave, questões modelo e método de revisão espaçada." },
  concepto: { name: "Conceito / definição", hint: "Definição, características, exemplos, contraexemplos e conexões." },
  lectura: { name: "Leitura e compreensão", hint: "Antes, durante e depois: personagens, trama, ideias-chave e resenha." },
  campana: { name: "Campanha de marketing", hint: "Objetivo, público, mensagem, canais, orçamento e medição." },
  contenidos: { name: "Calendário de conteúdo", hint: "Plano do mês por semanas: peças, formatos e métricas." },
  cliente: { name: "Cliente ideal", hint: "Buyer persona: perfil, objetivos, dores, objeções, mensagem e contato." },
  reunion: { name: "Reunião / ata", hint: "Objetivo, pauta, decisões, acordos com tarefas e acompanhamento." },
  diagnostico: { name: "Diagnóstico FODA / SWOT", hint: "Forças, oportunidades, fraquezas, ameaças e ações." },
  tutorial: { name: "Tutorial passo a passo", hint: "Preparação, passos numerados com exemplo, erros comuns, verificação e fechamento." },
  cumple: { name: "Feliz aniversário", hint: "Envelope vivo para parabenizar com ramos de desejos, memórias e surpresa final." },
  navidad: { name: "Feliz Natal", hint: "Envelope natalino com o melhor do ano, tradições, desejos e brinde." },
  amor: { name: "Carta de amor / aniversário de namoro", hint: "Envelope íntimo com o que encanta, momentos, promessas e um detalhe especial." },
  invitacion: { name: "Convite vivo", hint: "Envelope de convite com data, local, plano, o que levar e confirmação." },
  gracias: { name: "Agradecimento vivo", hint: "Envelope para agradecer com motivos, o que significou e um fechamento afetuoso." },
  escaparate: { name: "Vitrine comercial", hint: "Portal de loja ou serviços: catálogo com preços e SKU, proposta, garantia, envios e contato." },
  bio: { name: "Bio-portfólio pessoal", hint: "Seu bio-site com mapa vivo: quem você é, serviços, projetos, prova social e contato." },
  hubproyecto: { name: "Hub de projeto ou empresa", hint: "Capa corporativa ou de projeto: propósito, serviços, marcos, equipe, mapa vivo e contato." },
};

const PT_PRESET_COPY: Record<string, { name: string; desc: string }> = {
  lanzamiento: { name: "Lançamento", desc: "Festa de produto: tema festa com plasma, ramos à direita e nexos elétricos." },
  clase: { name: "Aula", desc: "Aprendizagem serena: bosque com aurora, nexos naturais e efeitos que florescem." },
  proyecto: { name: "Projeto", desc: "Tecnologia e execução: neon com grade, ramos à direita e nexos de cabo e raio." },
  ciencia: { name: "Ciência", desc: "Exploração e descoberta: alien com campo de estrelas, ambos os lados e nexos orgânicos." },
  negocio: { name: "Negócio", desc: "Plano sóbrio e claro: ardósia com grade, ramos à direita e nexos de estrutura." },
  fiesta: { name: "Festa", desc: "Celebração viva: festa com bokeh, ambos os lados e efeitos de dado, bolo e confete." },
  halloween: { name: "Halloween", desc: "Noite assombrada: mundo halloween com nebulosa, radial e efeitos de abóbora e cripta." },
  navidad: { name: "Natal", desc: "Magia natalina: mundo natal com aurora, ambos os lados e efeitos de presente e baú." },
};

const FR_TEMPLATE_COPY: Record<string, { name: string; hint: string }> = {
  mapbook: { name: "Créez votre Mapbook", hint: "Modèle guidé en 5 branches : de quoi ça parle, principes clés, idées à appliquer, pour qui et votre note personnelle." },
  idea: { name: "Idée centrale", hint: "Une idée en une phrase et quatre questions pour l'ouvrir." },
  brainstorm: { name: "Brainstorming", hint: "Déballer sans filtre, combiner et évaluer sans freiner le flux." },
  project: { name: "Planification de projet", hint: "Objectif, périmètre, équipe, jalons et risques avec tâches et avancement." },
  lesson: { name: "Cours ou leçon", hint: "Objectif, mise en route, développement, pratique, clôture et évaluation." },
  problem: { name: "Problème → causes → solutions", hint: "Faits, causes racines et solutions avec prochaine étape." },
  notes: { name: "Notes", hint: "Thèmes, idées clés, questions, liens et tâches de révision." },
  producto: { name: "Produit / service", hint: "Proposition de valeur, avantages, offre et prix, public, preuve sociale et appel à l'action." },
  empresa: { name: "Entreprise / stratégie", hint: "Résumé exécutif, objectifs et KPI, budget, risques, décisions et équipe." },
  examen: { name: "Examen / révision", hint: "Programme, dates clés, questions types et méthode de révision espacée." },
  concepto: { name: "Concept / définition", hint: "Définition, caractéristiques, exemples, contre-exemples et liens." },
  lectura: { name: "Lecture et compréhension", hint: "Avant, pendant et après : personnages, intrigue, idées clés et critique." },
  campana: { name: "Campagne marketing", hint: "Objectif, public, message, canaux, budget et mesure." },
  contenidos: { name: "Calendrier de contenu", hint: "Plan du mois par semaines : contenus, formats et indicateurs." },
  cliente: { name: "Client idéal", hint: "Buyer persona : profil, objectifs, douleurs, objections, message et contact." },
  reunion: { name: "Réunion / compte rendu", hint: "Objectif, ordre du jour, décisions, accords avec tâches et suivi." },
  diagnostico: { name: "Diagnostic SWOT", hint: "Forces, opportunités, faiblesses, menaces et actions." },
  tutorial: { name: "Tutoriel pas à pas", hint: "Préparation, étapes numérotées avec exemple, erreurs courantes, vérification et clôture." },
  cumple: { name: "Joyeux anniversaire", hint: "Enveloppe vivante pour féliciter avec des branches de vœux, souvenirs et surprise finale." },
  navidad: { name: "Joyeux Noël", hint: "Enveloppe de Noël avec le meilleur de l'année, traditions, vœux et toast." },
  amor: { name: "Lettre d'amour / anniversaire de couple", hint: "Enveloppe intime avec ce qui séduit, moments, promesses et un détail spécial." },
  invitacion: { name: "Invitation vivante", hint: "Enveloppe d'invitation avec date, lieu, plan, à apporter et confirmation." },
  gracias: { name: "Remerciement vivant", hint: "Enveloppe pour remercier avec motifs, ce que cela a représenté et une clôture chaleureuse." },
  escaparate: { name: "Vitrine commerciale", hint: "Portail boutique ou services : catalogue avec prix et SKU, proposition, garantie, livraisons et contact." },
  bio: { name: "Bio-portfolio personnel", hint: "Votre bio-site avec carte vivante : qui vous êtes, services, projets, preuve sociale et contact." },
  hubproyecto: { name: "Hub de projet ou entreprise", hint: "Page d'accueil entreprise ou projet : raison d'être, services, jalons, équipe, carte vivante et contact." },
};

const DE_TEMPLATE_COPY: Record<string, { name: string; hint: string }> = {
  mapbook: { name: "Erstelle dein Mapbook", hint: "Geführte Vorlage mit 5 Zweigen: Worum es geht, Kernprinzipien, Ideen zum Anwenden, für wen und deine persönliche Notiz." },
  idea: { name: "Zentralgedanke", hint: "Eine Idee in einem Satz und vier Fragen, die sie öffnen." },
  brainstorm: { name: "Brainstorming", hint: "Ungefiltert sammeln, kombinieren und ohne Stocken bewerten." },
  project: { name: "Projektplanung", hint: "Ziel, Umfang, Team, Meilensteine und Risiken mit Aufgaben und Fortschritt." },
  lesson: { name: "Unterricht oder Lektion", hint: "Ziel, Einstieg, Verlauf, Übung, Abschluss und Bewertung." },
  problem: { name: "Problem → Ursachen → Lösungen", hint: "Fakten, Ursachen und Lösungen mit nächstem Schritt." },
  notes: { name: "Notizen", hint: "Themen, Kernideen, offene Fragen, Links und Wiederholungsaufgaben." },
  producto: { name: "Produkt / Dienstleistung", hint: "Wertversprechen, Vorteile, Angebot und Preise, Zielgruppe, soziale Belege und Handlungsaufforderung." },
  empresa: { name: "Unternehmen / Strategie", hint: "Executive Summary, Ziele und KPIs, Budget, Risiken, Entscheidungen und Team." },
  examen: { name: "Prüfung / Wiederholung", hint: "Lehrstoff, Schlüsseldaten, Beispielaufgaben und Methode für verteilte Wiederholung." },
  concepto: { name: "Konzept / Definition", hint: "Definition, Merkmale, Beispiele, Gegenbeispiele und Verbindungen." },
  lectura: { name: "Lesen und Verstehen", hint: "Vorher, währenddessen und danach: Figuren, Handlung, Kernideen und Rezension." },
  campana: { name: "Marketingkampagne", hint: "Ziel, Zielgruppe, Botschaft, Kanäle, Budget und Messung." },
  contenidos: { name: "Inhaltskalender", hint: "Monatsplan nach Wochen: Beiträge, Formate und Kennzahlen." },
  cliente: { name: "Idealer Kunde", hint: "Buyer Persona: Profil, Ziele, Schmerzen, Einwände, Botschaft und Kontakt." },
  reunion: { name: "Besprechung / Protokoll", hint: "Ziel, Tagesordnung, Entscheidungen, Absprachen mit Aufgaben und Nachverfolgung." },
  diagnostico: { name: "SWOT-Analyse", hint: "Stärken, Chancen, Schwächen, Risiken und Maßnahmen." },
  tutorial: { name: "Schritt-für-Schritt-Tutorial", hint: "Vorbereitung, nummerierte Schritte mit Beispiel, häufige Fehler, Prüfung und Abschluss." },
  cumple: { name: "Geburtstagskarte", hint: "Lebendiger Umschlag zum Gratulieren mit Wunschzweigen, Erinnerungen und finaler Überraschung." },
  navidad: { name: "Weihnachtskarte", hint: "Weihnachtsumschlag mit dem Besten des Jahres, Traditionen, Wünschen und Toast." },
  amor: { name: "Liebesbrief / Jahrestag", hint: "Intimer Umschlag mit dem, was verzaubert, Momenten, Versprechen und einem besonderen Detail." },
  invitacion: { name: "Lebendige Einladung", hint: "Einladungsumschlag mit Datum, Ort, Plan, Mitbringseln und Zusage." },
  gracias: { name: "Lebendiger Dank", hint: "Umschlag zum Danken mit Gründen, was es bedeutete und warmem Abschluss." },
  escaparate: { name: "Schaufenster", hint: "Shop- oder Serviceportal: Katalog mit Preisen und SKU, Angebot, Garantie, Versand und Kontakt." },
  bio: { name: "Persönliches Bio-Portfolio", hint: "Deine Bio-Webseite mit lebendiger Karte: wer du bist, Leistungen, Projekte, soziale Belege und Kontakt." },
  hubproyecto: { name: "Projekt- oder Unternehmens-Hub", hint: "Unternehmens- oder Projektstartseite: Zweck, Leistungen, Meilensteine, Team, lebendige Karte und Kontakt." },
};

const FR_PRESET_COPY: Record<string, { name: string; desc: string }> = {
  lanzamiento: { name: "Lancement", desc: "Fête de produit : thème fête avec plasma, branches à droite et liens électriques." },
  clase: { name: "Cours", desc: "Apprentissage serein : forêt avec aurore, liens naturels et effets qui éclosent." },
  proyecto: { name: "Projet", desc: "Technologie et exécution : néon quadrillé, branches à droite et liens câble et éclair." },
  ciencia: { name: "Science", desc: "Exploration et découverte : alien avec champ d'étoiles, deux côtés et liens organiques." },
  negocio: { name: "Affaires", desc: "Plan sobre et clair : ardoise quadrillée, branches à droite et liens structurés." },
  fiesta: { name: "Fête", desc: "Célébration vive : fête avec bokeh, deux côtés et effets de dé, gâteau et confettis." },
  halloween: { name: "Halloween", desc: "Nuit hantée : monde halloween avec nébuleuse, radial et effets de citrouille et crypte." },
  navidad: { name: "Noël", desc: "Magie de Noël : monde Noël avec aurore, deux côtés et effets de cadeau et coffre." },
};

const DE_PRESET_COPY: Record<string, { name: string; desc: string }> = {
  lanzamiento: { name: "Launch", desc: "Produktparty: Party-Thema mit Plasma, Zweigen rechts und elektrischen Links." },
  clase: { name: "Unterricht", desc: "Ruhiges Lernen: Wald mit Polarlicht, natürlichen Links und aufblühenden Effekten." },
  proyecto: { name: "Projekt", desc: "Technik und Umsetzung: Neon mit Raster, Zweige rechts und Kabel-/Blitz-Links." },
  ciencia: { name: "Wissenschaft", desc: "Erkundung und Entdeckung: Alien mit Sternenfeld, beidseitig und organischen Links." },
  negocio: { name: "Business", desc: "Klarer, nüchterner Plan: Schiefer mit Raster, Zweige rechts und Struktur-Links." },
  fiesta: { name: "Party", desc: "Lebendige Feier: Party mit Bokeh, beidseitig und Effekten von Würfel, Torte und Konfetti." },
  halloween: { name: "Halloween", desc: "Spuknacht: Halloween-Welt mit Nebel, radial und Effekten von Kürbis und Gruft." },
  navidad: { name: "Weihnachten", desc: "Weihnachtszauber: Weihnachtswelt mit Polarlicht, beidseitig und Effekten von Geschenk und Truhe." },
};

function NewMapDialog({ onClose }: { onClose: () => void }): JSX.Element {
  const S = useStrings();
  const lang = useApp((s) => s.lang);
  const newTabFromTemplate = useApp((s) => s.newTabFromTemplate);
  const newTabFromPreset = useApp((s) => s.newTabFromPreset);
  const nicheGroups = useMemo(() => {
    const tplLang = normLang(lang);
    const byId = new Map(ENRAMADA_TEMPLATES.map((def) => [def.id, { def, doc: buildEnramadaTemplate(def.id, tplLang) }] as const));
    return TEMPLATE_NICHES.map((group) => ({
      niche: group.niche,
      items: group.ids.map((id) => byId.get(id)).filter((x): x is NonNullable<typeof x> => !!x),
    }));
  }, [lang]);
  return (
    <DialogShell title={S.templates.title} testId="new-dialog" wide bodyClass="new-dialog-body" onClose={onClose}>
      <p className="modal-text new-dialog-hint">{S.templates.hint}</p>
      <div className="tpl-quick" role="list">
        <button
          type="button"
          className="tpl-blank-cta"
          data-testid="new-blank"
          role="listitem"
          onClick={() => newTabFromTemplate(null)}
        >
          <span className="tpl-blank-ic" aria-hidden="true">
            <Icon name="plus" size={18} />
          </span>
          <span className="tpl-blank-meta">
            <span className="tpl-name">{S.templates.blank}</span>
            <span className="tpl-hint">{S.templates.blankHint}</span>
          </span>
          <span className="tpl-blank-go" aria-hidden="true">→</span>
        </button>
      </div>
      <div className="tpl-niches">
        {nicheGroups.map(({ niche, items }) => (
          <section
            key={niche}
            className="tpl-niche"
            data-testid={`tpl-niche-${niche}`}
            aria-label={S.templates.niches[niche]}
          >
            <h3 className="tpl-niche-head">
              <span>{S.templates.niches[niche]}</span>
              <span className="tpl-niche-count" aria-hidden="true">{items.length}</span>
            </h3>
            <div className="tpl-grid" role="list">
              {items.map(({ def, doc }) => {
                const ptCopy = PT_TEMPLATE_COPY[def.id];
                const frCopy = FR_TEMPLATE_COPY[def.id];
                const deCopy = DE_TEMPLATE_COPY[def.id];
                const label =
                  cxT(lang, def.name.es, def.name.en, (ptCopy?.name ?? def.name.es), (frCopy?.name ?? def.name.en), (deCopy?.name ?? def.name.en));
                const hint =
                  cxT(lang, def.hint.es, def.hint.en, (ptCopy?.hint ?? def.hint.es), (frCopy?.hint ?? def.hint.en), (deCopy?.hint ?? def.hint.en));
                return (
                  <button
                    key={def.id}
                    type="button"
                    className="tpl-card"
                    data-testid={`tpl-${def.id}`}
                    role="listitem"
                    title={`${label} — ${hint}`}
                    onClick={() => newTabFromTemplate(def.id)}
                  >
                    <Thumb doc={doc} alt={label} />
                    <span className="tpl-meta">
                      <span className="tpl-name">
                        <span className="tpl-name-text">{label}</span>
                        <span className="tpl-count">{doc.nodes.length}</span>
                      </span>
                      <span className="tpl-hint">{hint}</span>
                    </span>
                  </button>
                );
              })}
            </div>
          </section>
        ))}
      </div>
      <section className="tpl-niche preset-section" data-testid="preset-section" aria-label={S.templates.sceneStyles}>
        <h3 className="tpl-niche-head">
          <span>{S.templates.sceneStyles}</span>
          <span className="tpl-niche-count" aria-hidden="true">{DESIGN_PRESETS.length}</span>
        </h3>
        <p className="tpl-niche-hint">{S.templates.sceneStylesHint}</p>
        <div className="preset-grid" role="list">
          {DESIGN_PRESETS.map((preset) => {
            const ptCopy = PT_PRESET_COPY[preset.id];
            const frCopy = FR_PRESET_COPY[preset.id];
            const deCopy = DE_PRESET_COPY[preset.id];
            const name =
              cxT(lang, preset.name.es, preset.name.en, (ptCopy?.name ?? preset.name.es), (frCopy?.name ?? preset.name.en), (deCopy?.name ?? preset.name.en));
            const desc =
              cxT(lang, preset.description.es, preset.description.en, (ptCopy?.desc ?? preset.description.es), (frCopy?.desc ?? preset.description.en), (deCopy?.desc ?? preset.description.en));
            const accent = preset.rootColor ?? preset.colors[0] ?? "#0090ff";
            return (
              <button
                key={preset.id}
                type="button"
                className="preset-card"
                data-testid={`preset-${preset.id}`}
                data-preset-niche={preset.niche ?? "general"}
                role="listitem"
                title={desc}
                onClick={() => newTabFromPreset(preset.id)}
              >
                <span className="preset-swatch" style={{ background: themeBackdrop(preset.theme) }} aria-hidden="true">
                  <span className="preset-dot" style={{ background: accent }} />
                </span>
                <span className="preset-meta">
                  <span className="preset-name">{name}</span>
                  <span className="preset-desc">{desc}</span>
                </span>
              </button>
            );
          })}
        </div>
      </section>
    </DialogShell>
  );
}

/* ------------------------------------------------------------------ */
/* Galería de temas del mapa                                           */
/* ------------------------------------------------------------------ */

function ThemeGalleryDialog({ onClose }: { onClose: () => void }): JSX.Element {
  const S = useStrings();
  const tab = useActiveTab();
  const doc = tab.doc;
  const setTheme = useApp((s) => s.setTheme);
  const setSeedVariant = useApp((s) => s.setSeedVariant);
  const previews = useMemo(() => {
    const out: Record<string, string | null> = {};
    for (const t of THEME_IDS) out[t] = bakeThumb(doc, { width: 300, height: 164, theme: t });
    return out;
  }, [doc]);
  return (
    <DialogShell
      title={S.themesGallery.title}
      testId="themes-dialog"
      wide
      onClose={onClose}
      footer={
        <>
          <button
            type="button"
            className="btn"
            data-testid="theme-variant"
            onClick={() => setSeedVariant()}
            title={S.inspector.variant}
          >
            <Icon name="theme" size={15} />
            <span>{S.themesGallery.variant}</span>
          </button>
          <button type="button" className="btn btn-primary" onClick={onClose}>
            {S.actions.close}
          </button>
        </>
      }
    >
      <p className="modal-text">{S.themesGallery.hint}</p>
      <div className="theme-grid" role="list">
        {THEME_IDS.map((t) => {
          const src = previews[t];
          const current = doc.theme === t;
          return (
            <button
              key={t}
              type="button"
              className={`theme-card${current ? " is-on" : ""}`}
              data-testid={`theme-card-${t}`}
              aria-pressed={current}
              role="listitem"
              onClick={() => setTheme(t as ThemeId)}
            >
              <span className="tpl-thumb" style={{ background: themeBackdrop(t) }}>
                {src ? <img src={src} alt={S.themesGallery.preview.replace("{name}", S.themes[t])} draggable={false} /> : null}
              </span>
              <span className="theme-card-name">
                {S.themes[t]}
                {current ? <Icon name="check" size={14} /> : null}
              </span>
            </button>
          );
        })}
      </div>
    </DialogShell>
  );
}

/* ------------------------------------------------------------------ */
/* Pegar lista → mapa                                                  */
/* ------------------------------------------------------------------ */

function PasteListDialog({ onClose }: { onClose: () => void }): JSX.Element {
  const S = useStrings();
  const tab = useActiveTab();
  const pasteList = useApp((s) => s.pasteList);
  const createMapFromPastedOutline = useApp((s) => s.createMapFromPastedOutline);
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const ref = useRef<HTMLTextAreaElement>(null);
  const map = useMemo(() => docToMap(tab.doc), [tab.doc]);
  const target =
    (tab.selectionId ? nodeById(map, tab.selectionId) : null) ?? rootOf(map) ?? { id: null, title: "" };
  useEffect(() => {
    const el = ref.current;
    if (el) {
      try {
        el.focus();
      } catch {
        // sin foco
      }
    }
  }, []);
  const submit = (): void => {
    if (!text.trim()) return;
    setError("");
    const added = pasteList(text, target.id);
    if (added > 0) onClose();
  };
  const createNewMap = (): void => {
    if (!text.trim()) return;
    setError("");
    const res = createMapFromPastedOutline(text);
    if (res.ok) {
      onClose();
      return;
    }
    if (res.error === "blocked") return;
    setError(S.msgs.invalidText);
  };
  return (
    <DialogShell
      title={S.paste.title}
      testId="paste-dialog"
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn" onClick={onClose}>
            {S.paste.cancel}
          </button>
          <button
            type="button"
            className="btn"
            data-testid="paste-create-map"
            disabled={!text.trim()}
            title={S.paste.createMapHint}
            onClick={createNewMap}
          >
            <Icon name="map" size={15} />
            <span>{S.paste.createMap}</span>
          </button>
          <button
            type="button"
            className="btn btn-primary"
            data-testid="paste-insert"
            disabled={!text.trim()}
            onClick={submit}
          >
            <Icon name="child" size={15} />
            <span>{S.paste.insert}</span>
          </button>
        </>
      }
    >
      <p className="modal-text">{S.paste.hint.replace("{target}", target.title)}</p>
      <div className="paste-target" data-testid="paste-target">
        <span className="paste-target-cap">{S.paste.target}</span>
        <span className="paste-target-name">{target.title}</span>
      </div>
      <textarea
        ref={ref}
        className="field-input field-area paste-area"
        data-testid="paste-input"
        rows={9}
        spellCheck={false}
        placeholder={S.paste.placeholder}
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          if (error) setError("");
        }}
        onKeyDown={(e) => {
          e.stopPropagation();
          if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
            e.preventDefault();
            submit();
          }
        }}
      />
      <p className="modal-text paste-new-hint">{S.paste.createMapHint}</p>
      {error ? (
        <p className="paste-error" role="alert" data-testid="paste-error">
          {error}
        </p>
      ) : null}
    </DialogShell>
  );
}

/* ------------------------------------------------------------------ */
/* Confirmar apertura de enlace externo                                */
/* ------------------------------------------------------------------ */

function LinkDialog({ href, title, onClose }: { href: string; title: string; onClose: () => void }): JSX.Element {
  const S = useStrings();
  const notify = useApp((s) => s.notify);
  const host = hrefHostOf(href);
  const open = (): void => {
    void openExternalUrl(href).then((ok) => {
      if (!ok) notify(S.marks.openBlocked, "error");
    });
    onClose();
  };
  return (
    <DialogShell
      title={S.marks.openTitle}
      testId="link-dialog"
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn" data-testid="link-cancel" onClick={onClose}>
            {S.marks.openCancel}
          </button>
          <button type="button" className="btn btn-primary" data-testid="link-open" onClick={open}>
            <Icon name="external" size={15} />
            <span>{S.marks.openConfirm}</span>
          </button>
        </>
      }
    >
      <p className="modal-text">{S.marks.openBody}</p>
      {title ? <div className="link-target-name">{title}</div> : null}
      <div className="link-target" data-testid="link-target">
        <span className="link-host">{host}</span>
        <span className="link-url">{href}</span>
      </div>
    </DialogShell>
  );
}


/* ------------------------------------------------------------------ */

/* ------------------------------------------------------------------ */

function ImportErrorDialog({ message, onClose }: { message: string; onClose: () => void }): JSX.Element {
  const S = useStrings();
  const R = S.importReport;
  return (
    <DialogShell
      title={R.errorTitle}
      testId="import-error-dialog"
      onClose={onClose}
      footer={
        <button type="button" className="btn btn-primary" data-testid="import-error-ok" onClick={onClose}>
          {R.ok}
        </button>
      }
    >
      <p className="modal-text" data-testid="import-error-message">{message}</p>
    </DialogShell>
  );
}

/* ------------------------------------------------------------------ */
/* Conmutador                                                          */
/* ------------------------------------------------------------------ */

export function Dialogs(): JSX.Element | null {
  const dialog = useApp((s) => s.dialog);
  const closeDialog = useApp((s) => s.closeDialog);
  if (!dialog) return null;
  if (dialog.kind === "new") return <NewMapDialog onClose={closeDialog} />;
  if (dialog.kind === "themes") return <ThemeGalleryDialog onClose={closeDialog} />;
  if (dialog.kind === "paste") return <PasteListDialog onClose={closeDialog} />;
  if (dialog.kind === "link") return <LinkDialog href={dialog.href} title={dialog.title} onClose={closeDialog} />;
  if (dialog.kind === "importError") return <ImportErrorDialog message={dialog.message} onClose={closeDialog} />;
  if (dialog.kind === "iconLib")
    return <IconLibraryDialog nodeId={dialog.nodeId} current={dialog.current} onClose={closeDialog} />;

  return null;
}
