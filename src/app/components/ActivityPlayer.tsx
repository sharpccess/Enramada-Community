import { useEffect, useMemo, useRef, useState, type CSSProperties, type MouseEvent as ReactMouseEvent } from "react";import { activityAnswerReady, activityClampPoint, activityDefaultQuestion, activityImageSrc, activityOrderStart, activityPairsRightOrder, activityQueue, activityScore, activitySignature, cleanSmartArtActivity, isActivityStepCorrect, type ActivityAnswer, type ActivityStep, type SmartArtActivity } from "../../core/smartArtActivity";
import type { Lang } from "../../strings";import { cxT , normLang} from "../../i18n/cx";import { cxFmt } from "../i18nText";

export interface ActivityPlayerProps {
  activity: SmartArtActivity;
  lang: Lang;
  /** Semilla estable del desorden determinista (por defecto "activity"). */
  seed?: string | number;
  /** Al llegar al resultado final (pulsar «Ver resultado»). */
  onFinish?: (score: number, total: number) => void;
  /** Al entrar en cada reto jugable (índice 0-based dentro de los jugables). */
  onStepChange?: (index: number, total: number) => void;
  /** `panel`: variante para paneles oscuros (Presentar); `inline`: editor. */
  variant?: "inline" | "panel";
  className?: string;
}

const PAIR_COLORS = ["#61e8ff", "#ff6ee1", "#ffd27a", "#34d399", "#a78bfa", "#60a5fa"];
const LETTERS = ["A", "B", "C", "D", "E", "F"];

/** Traducciones fr/de indexadas por el texto español de origen. */
const FR_DE: Record<string, { fr: string; de: string }> = {

  "Puedes elegir varias opciones.": { fr: "Vous pouvez choisir plusieurs options.", de: "Du kannst mehrere Optionen wählen." },
  "Ahora toca su pareja en la columna derecha.": { fr: "Touchez maintenant sa paire dans la colonne de droite.", de: "Tippe jetzt auf sein Paar in der rechten Spalte." },
  "Toca un elemento de la izquierda y luego su pareja; toca una pareja para deshacerla.": {
    fr: "Touchez un élément à gauche puis sa paire ; touchez une paire pour l'annuler.",
    de: "Tippe links auf ein Element und dann auf sein Paar; tippe auf ein Paar, um es rückgängig zu machen.",
  },
  "Columna izquierda": { fr: "Colonne de gauche", de: "Linke Spalte" },
  Izquierda: { fr: "Gauche", de: "Links" },
  "Columna derecha": { fr: "Colonne de droite", de: "Rechte Spalte" },
  Derecha: { fr: "Droite", de: "Rechts" },
  "Usa las flechas para ordenar los elementos.": { fr: "Utilisez les flèches pour ordonner les éléments.", de: "Nutze die Pfeile, um die Elemente zu ordnen." },
  Subir: { fr: "Monter", de: "Nach oben" },
  Bajar: { fr: "Descendre", de: "Nach unten" },
  "Toca otro punto para mover tu marca o pulsa Comprobar.": {
    fr: "Touchez un autre point pour déplacer votre repère ou appuyez sur Vérifier.",
    de: "Tippe auf einen anderen Punkt, um deine Markierung zu verschieben, oder drücke Prüfen.",
  },
  "Toca la zona que responde a la pregunta.": { fr: "Touchez la zone qui répond à la question.", de: "Tippe auf den Bereich, der die Frage beantwortet." },
  "Marcar zona en el medio": { fr: "Marquer une zone sur le média", de: "Bereich im Medium markieren" },
  "¡Puntaje perfecto! Dominas la actividad.": { fr: "Score parfait ! Vous maîtrisez l'activité.", de: "Perfekte Punktzahl! Du beherrschst die Aktivität." },
  "¡Buen trabajo! Repasa lo que falló y vuelve a intentarlo.": {
    fr: "Bon travail ! Revoyez ce qui a échoué et réessayez.",
    de: "Gute Arbeit! Wiederhole, was schiefging, und versuche es erneut.",
  },
  "Sigue practicando: revisa las explicaciones y reinténtalo.": {
    fr: "Continuez à pratiquer : relisez les explications et réessayez.",
    de: "Übe weiter: Lies die Erklärungen nach und versuche es erneut.",
  },
  "Actividad completada": { fr: "Activité terminée", de: "Aktivität abgeschlossen" },
  Reintentar: { fr: "Réessayer", de: "Erneut versuchen" },
  "Aún no hay retos jugables": { fr: "Aucun défi jouable pour l'instant", de: "Noch keine spielbaren Herausforderungen" },

  "Completa las preguntas y respuestas en el editor para activarlos.": {
    fr: "Complétez les questions et réponses dans l'éditeur pour les activer.",
    de: "Ergänze Fragen und Antworten im Editor, um sie zu aktivieren.",
  },
  "Añade retos en el editor de la actividad.": { fr: "Ajoutez des défis dans l'éditeur d'activité.", de: "Füge Herausforderungen im Aktivitätseditor hinzu." },

  "Se omitió 1 reto incompleto.": { fr: "1 défi incomplet a été omis.", de: "1 unvollständige Herausforderung wurde übersprungen." },
  "¡Correcto!": { fr: "Correct !", de: "Richtig!" },
  Incorrecto: { fr: "Incorrect", de: "Nicht ganz" },
  "Progreso de la actividad": { fr: "Progression de l'activité", de: "Fortschritt der Aktivität" },
  "Ver resultado": { fr: "Voir le résultat", de: "Ergebnis ansehen" },
  Siguiente: { fr: "Suivant", de: "Weiter" },
  Comprobar: { fr: "Vérifier", de: "Prüfen" },
};

/**
 * Envoltorio estable: remonta el estado interno cuando cambia la firma de la
 * actividad (edición/nodo distinto) sin que el estado del reproductor lo note.
 */
export function ActivityPlayer(props: ActivityPlayerProps): JSX.Element {
  const activity = props.activity;
  const sig = useMemo(() => activitySignature(activity), [activity]);
  return <ActivityPlayerInner key={sig} {...props} />;
}

function ActivityPlayerInner({
  activity,
  lang,
  seed = "activity",
  onFinish,
  onStepChange,
  variant = "inline",
  className,
}: ActivityPlayerProps): JSX.Element {
  const t = (es: string, en: string, pt: string, fr?: string, de?: string): string =>
    cxT(lang, es, en, pt, (fr ?? FR_DE[es]?.fr ?? en), (de ?? FR_DE[es]?.de ?? en));
  const clean = useMemo<SmartArtActivity>(
    () => cleanSmartArtActivity(activity) ?? { media: { kind: "none" }, steps: [] },
    [activity],
  );
  const queue = useMemo(() => activityQueue(clean), [clean]);
  const total = queue.items.length;
  const media = clean.media;

  const [idx, setIdx] = useState(0);
  const [answer, setAnswer] = useState<ActivityAnswer | null>(null);
  const [checked, setChecked] = useState(false);
  const [lastCorrect, setLastCorrect] = useState(false);
  const [results, setResults] = useState<boolean[]>([]);
  const [done, setDone] = useState(false);
  const [pendingLeft, setPendingLeft] = useState<number | null>(null);

  const safeIdx = total > 0 ? Math.min(Math.max(0, idx), total - 1) : 0;
  const current = !done && total > 0 ? queue.items[safeIdx] ?? null : null;
  const step: ActivityStep | null = current?.step ?? null;
  const score = results.filter(Boolean).length;

  /* Orden inicial determinista (hooks siempre llamados, aunque el paso no sea
   * de ordenar/parejas). */
  const orderStart = useMemo(() => {
    const it = queue.items[safeIdx];
    return it && it.step.kind === "order" ? activityOrderStart(it.step, `${String(seed)}:order:${it.index}`) : [];
  }, [queue, safeIdx, seed]);
  const pairsRight = useMemo(() => {
    const it = queue.items[safeIdx];
    return it && it.step.kind === "pairs" ? activityPairsRightOrder(it.step, `${String(seed)}:pairs:${it.index}`) : [];
  }, [queue, safeIdx, seed]);

  const finishRef = useRef(onFinish);
  finishRef.current = onFinish;
  const stepCbRef = useRef(onStepChange);
  stepCbRef.current = onStepChange;

  useEffect(() => {
    if (!done && total > 0) stepCbRef.current?.(safeIdx, total);
  }, [safeIdx, total, done]);

  const resetStep = (): void => {
    setAnswer(null);
    setChecked(false);
    setLastCorrect(false);
    setPendingLeft(null);
  };

  /* --- opción múltiple --- */
  const setChoice = (selected: number[]): void => {
    if (checked || !step || step.kind !== "choice") return;
    setAnswer({ kind: "choice", selected });
  };
  const toggleChoice = (i: number, multiple: boolean): void => {
    if (checked || !step || step.kind !== "choice") return;
    const cur = answer && answer.kind === "choice" ? answer.selected : [];
    if (!multiple) {
      setChoice([i]);
      return;
    }
    setChoice(cur.includes(i) ? cur.filter((v) => v !== i) : [...cur, i].sort((a, b) => a - b));
  };

  /* --- parejas --- */
  const pairMatches = (): Record<number, number> => (answer && answer.kind === "pairs" ? answer.matches : {});
  const setPairMatches = (next: Record<number, number>): void => {
    if (checked || !step || step.kind !== "pairs") return;
    setAnswer({ kind: "pairs", matches: next });
  };
  const clickPairLeft = (i: number): void => {
    if (checked || !step || step.kind !== "pairs") return;
    const cur = pairMatches();
    if (pendingLeft === i) {
      setPendingLeft(null);
      return;
    }
    if (cur[i] !== undefined) {
      const next = { ...cur };
      delete next[i];
      setPairMatches(next);
      setPendingLeft(null);
      return;
    }
    setPendingLeft(i);
  };
  const clickPairRight = (j: number): void => {
    if (checked || !step || step.kind !== "pairs") return;
    const cur = pairMatches();
    let owner = -1;
    for (const k of Object.keys(cur)) {
      if (cur[Number(k)] === j) {
        owner = Number(k);
        break;
      }
    }
    if (pendingLeft === null) {
      if (owner >= 0) {
        const next = { ...cur };
        delete next[owner];
        setPairMatches(next);
      }
      return;
    }
    const next = { ...cur };
    if (owner >= 0) delete next[owner];
    next[pendingLeft] = j;
    setPairMatches(next);
    setPendingLeft(null);
  };

  /* --- ordenar --- */
  const orderNow = (): number[] => {
    if (answer && answer.kind === "order" && step && step.kind === "order" && answer.order.length === step.items.length) {
      return answer.order;
    }
    return orderStart;
  };
  const moveOrder = (pos: number, dir: -1 | 1): void => {
    if (checked || !step || step.kind !== "order") return;
    const cur = orderNow();
    const j = pos + dir;
    if (j < 0 || j >= cur.length) return;
    const next = cur.slice();
    [next[pos], next[j]] = [next[j], next[pos]];
    setAnswer({ kind: "order", order: next });
  };

  /* --- hotspot --- */
  const markHotspot = (e: ReactMouseEvent<HTMLButtonElement>): void => {
    if (checked || !step || step.kind !== "hotspot") return;
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const p = activityClampPoint((e.clientX - rect.left) / rect.width, (e.clientY - rect.top) / rect.height);
    if (!p) return;
    setAnswer({ kind: "hotspot", point: p });
  };

  const ready = !!step && activityAnswerReady(step, answer);
  const check = (): void => {
    if (!step || checked || !activityAnswerReady(step, answer)) return;
    const ok = isActivityStepCorrect(step, answer);
    setChecked(true);
    setLastCorrect(ok);
    setResults((prev) => [...prev, ok]);
  };
  const next = (): void => {
    if (!step || !checked) return;
    if (safeIdx + 1 >= total) {
      const finalScore = results.filter(Boolean).length;
      setDone(true);
      finishRef.current?.(finalScore, total);
      return;
    }
    setIdx(safeIdx + 1);
    resetStep();
  };
  const restart = (): void => {
    setIdx(0);
    setResults([]);
    setDone(false);
    resetStep();
  };

  /* --- bloques de render --- */

  const mediaBlock = (): JSX.Element | null => {
    if (step && step.kind === "hotspot") return null;
    if (media.kind === "image") {
      const src = activityImageSrc(media);
      if (!src) return null;
      return (
        <figure className="actp-media" data-testid="activity-media-image">
          <img className="actp-media-img" src={src} alt={media.alt ?? ""} draggable={false} />
        </figure>
      );
    }

    return null;
  };

  const renderStep = (): JSX.Element | null => {
    if (!step) return null;
    if (step.kind === "choice") {
      const multi = step.multiple === true;
      const selected = answer && answer.kind === "choice" ? answer.selected : [];
      const q = step.question && step.question.trim() ? step.question : activityDefaultQuestion("choice", normLang(lang), multi);
      return (
        <>
          <h3 className="actp-question" data-testid="activity-question">
            {q}
          </h3>
          {multi ? (
            <p className="actp-hint">{t("Puedes elegir varias opciones.", "You can choose more than one option.", "Você pode escolher várias opções.")}</p>
          ) : null}
          <div className="actp-opts" role={multi ? "group" : "radiogroup"} aria-label={q}>
            {step.options.map((o, i) => {
              const picked = selected.includes(i);
              const correct = o.correct === true;
              const optCls =
                "actp-opt" +
                (picked ? " is-picked" : "") +
                (checked ? (correct ? " is-correct" : picked ? " is-wrong" : "") : "");
              return (
                <button
                  key={i}
                  type="button"
                  className={optCls}
                  data-testid={`activity-option-${i}`}
                  role={multi ? "checkbox" : "radio"}
                  aria-checked={picked}
                  disabled={checked}
                  onClick={() => toggleChoice(i, multi)}
                >
                  <span className="actp-opt-key" aria-hidden="true">
                    {multi ? (picked ? "✓" : "") : LETTERS[i] ?? String(i + 1)}
                  </span>
                  <span className="actp-opt-text">{o.text}</span>
                  {checked && correct ? (
                    <span className="actp-opt-mark" aria-hidden="true">
                      ✓
                    </span>
                  ) : checked && picked ? (
                    <span className="actp-opt-mark" aria-hidden="true">
                      ✗
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>
        </>
      );
    }
    if (step.kind === "pairs") {
      const q = step.question && step.question.trim() ? step.question : activityDefaultQuestion("pairs", normLang(lang));
      const matches = pairMatches();
      return (
        <>
          <h3 className="actp-question" data-testid="activity-question">
            {q}
          </h3>
          <p className="actp-hint">
            {pendingLeft !== null
              ? t("Ahora toca su pareja en la columna derecha.", "Now tap its pair in the right column.", "Agora toque no par dele na coluna direita.")
              : t("Toca un elemento de la izquierda y luego su pareja; toca una pareja para deshacerla.", "Tap an item on the left and then its pair; tap a pair to undo it.", "Toque em um item da esquerda e depois no par dele; toque em um par para desfazê-lo.")}
          </p>
          <div className="actp-pairs" data-testid="activity-pairs">
            <div className="actp-col" role="group" aria-label={t("Columna izquierda", "Left column", "Coluna esquerda")}>
              <p className="actp-col-title">{t("Izquierda", "Left", "Esquerda")}</p>
              {step.pairs.map((pr, i) => {
                const linked = matches[i] !== undefined;
                const picked = pendingLeft === i;
                const stateCls = checked ? (matches[i] === i ? " is-correct" : " is-wrong") : "";
                const style = { ["--pair-color" as string]: PAIR_COLORS[i % PAIR_COLORS.length] } as CSSProperties;
                return (
                  <button
                    key={i}
                    type="button"
                    className={`actp-pair-btn is-left${picked ? " is-picked" : ""}${linked ? " is-linked" : ""}${stateCls}`}
                    style={style}
                    data-testid={`activity-pair-left-${i}`}
                    aria-pressed={picked}
                    disabled={checked}
                    onClick={() => clickPairLeft(i)}
                  >
                    {linked ? (
                      <span className="actp-pair-tag" aria-hidden="true">
                        {i + 1}
                      </span>
                    ) : (
                      <span className="actp-pair-dot" aria-hidden="true" />
                    )}
                    <span className="actp-pair-text">{pr.left}</span>
                    {checked ? (
                      <span className="actp-pair-mark" aria-hidden="true">
                        {matches[i] === i ? "✓" : "✗"}
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </div>
            <div className="actp-col" role="group" aria-label={t("Columna derecha", "Right column", "Coluna direita")}>
              <p className="actp-col-title">{t("Derecha", "Right", "Direita")}</p>
              {pairsRight.map((j) => {
                const pr = step.pairs[j];
                if (!pr) return null;
                let owner = -1;
                for (const k of Object.keys(matches)) {
                  if (matches[Number(k)] === j) {
                    owner = Number(k);
                    break;
                  }
                }
                const linked = owner >= 0;
                const stateCls = checked ? (owner === j ? " is-correct" : " is-wrong") : "";
                const style = { ["--pair-color" as string]: PAIR_COLORS[(owner >= 0 ? owner : j) % PAIR_COLORS.length] } as CSSProperties;
                return (
                  <button
                    key={j}
                    type="button"
                    className={`actp-pair-btn is-right${linked ? " is-linked" : ""}${stateCls}`}
                    style={style}
                    data-testid={`activity-pair-right-${j}`}
                    disabled={checked}
                    onClick={() => clickPairRight(j)}
                  >
                    {linked ? (
                      <span className="actp-pair-tag" aria-hidden="true">
                        {owner + 1}
                      </span>
                    ) : (
                      <span className="actp-pair-dot" aria-hidden="true" />
                    )}
                    <span className="actp-pair-text">{pr.right}</span>
                    {checked ? (
                      <span className="actp-pair-mark" aria-hidden="true">
                        {owner === j ? "✓" : "✗"}
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </div>
          </div>
        </>
      );
    }
    if (step.kind === "order") {
      const q = step.question && step.question.trim() ? step.question : activityDefaultQuestion("order", normLang(lang));
      const order = orderNow();
      return (
        <>
          <h3 className="actp-question" data-testid="activity-question">
            {q}
          </h3>
          {!checked ? (
            <p className="actp-hint">{t("Usa las flechas para ordenar los elementos.", "Use the arrows to order the items.", "Use as setas para ordenar os itens.")}</p>
          ) : null}
          <div className="actp-order" data-testid="activity-order">
            {order.map((orig, pos) => {
              const text = step.items[orig] ?? "";
              const ok = checked && orig === pos;
              const bad = checked && orig !== pos;
              return (
                <div
                  key={orig}
                  className={`actp-order-row${ok ? " is-correct" : bad ? " is-wrong" : ""}`}
                  data-testid={`activity-order-row-${pos}`}
                  data-orig={orig}
                >
                  <span className="actp-order-pos" aria-hidden="true">
                    {pos + 1}
                  </span>
                  <span className="actp-order-body">
                    <span className="actp-order-text">{text}</span>
                    {bad ? (
                      <span className="actp-order-note">{cxFmt(lang, "Va en la posición {v0}", "Goes in position {v0}", { v0: orig + 1 }, "Vai na posição {v0}", "Va en position {v0}", "Gehört auf Position {v0}")}</span>
                    ) : null}
                  </span>
                  {!checked ? (
                    <span className="actp-order-moves">
                      <button
                        type="button"
                        className="actp-move"
                        data-testid={`activity-order-up-${pos}`}
                        disabled={pos === 0}
                        aria-label={cxFmt(lang, "Subir {v0}", "Move {v0} up", { v0: text }, "Mover {v0} para cima", "Monter {v0}", "{v0} nach oben")}
                        title={t("Subir", "Move up", "Mover para cima")}
                        onClick={() => moveOrder(pos, -1)}
                      >
                        ↑
                      </button>
                      <button
                        type="button"
                        className="actp-move"
                        data-testid={`activity-order-down-${pos}`}
                        disabled={pos === order.length - 1}
                        aria-label={cxFmt(lang, "Bajar {v0}", "Move {v0} down", { v0: text }, "Mover {v0} para baixo", "Descendre {v0}", "{v0} nach unten")}
                        title={t("Bajar", "Move down", "Mover para baixo")}
                        onClick={() => moveOrder(pos, 1)}
                      >
                        ↓
                      </button>
                    </span>
                  ) : (
                    <span className="actp-pair-mark" aria-hidden="true" style={{ color: ok ? "var(--actp-ok)" : "var(--actp-bad)" }}>
                      {ok ? "✓" : "✗"}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        </>
      );
    }
    if (step.kind === "hotspot") {
      const q = step.question && step.question.trim() ? step.question : activityDefaultQuestion("hotspot", normLang(lang));
      const imgSrc = media.kind === "image" ? activityImageSrc(media) : "";
      const isYt = false;
      const point = answer && answer.kind === "hotspot" ? answer.point : null;
      return (
        <>
          <h3 className="actp-question" data-testid="activity-question">
            {q}
          </h3>
          {!checked ? (
            <p className="actp-hint">
              {point
                ? t("Toca otro punto para mover tu marca o pulsa Comprobar.", "Tap another spot to move your mark or press Check.", "Toque em outro ponto para mover sua marca ou pressione Verificar.")
                : t("Toca la zona que responde a la pregunta.", "Tap the area that answers the question.", "Toque na área que responde à pergunta.")}
            </p>
          ) : null}
          <div className="actp-hotspot" data-testid="activity-hotspot">
            <img className="actp-hotspot-img" src={imgSrc} alt={media.alt ?? ""} draggable={false} />
            {checked
              ? step.zones.map((z, zi) => (
                  <span
                    key={zi}
                    className="actp-zone"
                    data-testid={`activity-zone-${zi}`}
                    style={{
                      left: `${z.x * 100}%`,
                      top: `${z.y * 100}%`,
                      width: `${z.w * 100}%`,
                      height: `${z.h * 100}%`,
                    }}
                  >
                    <span className="actp-zone-tag">{z.label && z.label.trim() ? z.label.trim() : zi + 1}</span>
                  </span>
                ))
              : null}
            <button
              type="button"
              className="actp-hotspot-layer"
              data-testid="activity-hotspot-layer"
              aria-label={t("Marcar zona en el medio", "Mark an area on the media", "Marcar área na mídia")}
              disabled={checked}
              onClick={markHotspot}
            />
            {point ? (
              <span
                className={`actp-mark${checked ? (lastCorrect ? " is-ok" : " is-bad") : ""}`}
                data-testid="activity-hotspot-mark"
                style={{ left: `${point.x * 100}%`, top: `${point.y * 100}%` }}
                aria-hidden="true"
              />
            ) : null}
          </div>
        </>
      );
    }
    return null;
  };

  const resultBlock = (): JSX.Element => {
    const s = activityScore(results);
    const perfect = s.total > 0 && s.correct === s.total;
    const msg = perfect
      ? t("¡Puntaje perfecto! Dominas la actividad.", "Perfect score! You have mastered the activity.", "Pontuação perfeita! Você domina a atividade.")
      : s.correct >= Math.ceil(s.total / 2)
        ? t("¡Buen trabajo! Repasa lo que falló y vuelve a intentarlo.", "Good job! Review what you missed and try again.", "Bom trabalho! Revise o que errou e tente novamente.")
        : t("Sigue practicando: revisa las explicaciones y reinténtalo.", "Keep practicing: review the explanations and try again.", "Continue praticando: revise as explicações e tente novamente.");
    return (
      <div className="actp-result" data-testid="activity-result" aria-live="polite">
        <span className="actp-result-kicker">{t("Actividad completada", "Activity complete", "Atividade concluída")}</span>
        <div
          className="actp-result-score"
          data-testid="activity-result-score"
          aria-label={cxFmt(lang, "{v0} de {v1} aciertos", "{v0} of {v1} correct", { v0: s.correct, v1: s.total }, "{v0} de {v1} acertos", "{v0} sur {v1} corrects", "{v0} von {v1} richtig")}
        >
          {s.correct}
          <small> / {s.total}</small>
        </div>
        <div className="actp-result-dots" aria-hidden="true">
          {results.map((r, i) => (
            <span key={i} className={`actp-dot ${r ? "is-ok" : "is-bad"}`}>
              {r ? "✓" : "✗"}
            </span>
          ))}
        </div>
        <p className="actp-result-msg">{msg}</p>
        <button type="button" className="actp-btn actp-btn-primary" data-testid="activity-retry" onClick={restart}>
          {t("Reintentar", "Try again", "Tentar novamente")}
        </button>
      </div>
    );
  };

  const emptyBlock = (): JSX.Element => {
    const noMedia = queue.skippedNoMedia > 0;
    const incomplete = queue.skippedIncomplete > 0;
    return (
      <div className="actp-empty" data-testid="activity-empty">
        <strong>{t("Aún no hay retos jugables", "No playable challenges yet", "Ainda não há desafios jogáveis")}</strong>
        {noMedia ? (
          <span>
            {t(
              "Un reto de zona necesita una imagen para jugarse.",
              "A hotspot challenge needs an image to be played.",
              "Um desafio de área precisa de uma imagem para ser jogado.",
            )}
          </span>
        ) : null}
        {incomplete ? (
          <span>
            {t(
              "Completa las preguntas y respuestas en el editor para activarlos.",
              "Complete the questions and answers in the editor to enable them.",
              "Complete as perguntas e respostas no editor para ativá-los.",
            )}
          </span>
        ) : null}
        {!noMedia && !incomplete ? (
          <span>{t("Añade retos en el editor de la actividad.", "Add challenges in the activity editor.", "Adicione desafios no editor da atividade.")}</span>
        ) : null}
      </div>
    );
  };

  const skippedParts: string[] = [];
  if (total > 0 && queue.skippedNoMedia > 0) {
    skippedParts.push(
      queue.skippedNoMedia === 1
        ? t("Se omitió 1 reto de zona porque falta imagen.", "1 hotspot challenge was skipped because its image is missing.", "1 desafio de área foi omitido porque falta imagem.")
        : cxFmt(lang, "Se omitieron {v0} retos de zona porque falta imagen.", "{v0} hotspot challenges were skipped because their image is missing.", { v0: queue.skippedNoMedia }, "{v0} desafios de área foram omitidos porque falta imagem.", "{v0} défis de zone ont été omis car une image manque.", "{v0} Bereichsherausforderungen wurden übersprungen, weil ein Bild fehlt."),
    );
  }
  if (total > 0 && queue.skippedIncomplete > 0) {
    skippedParts.push(
      queue.skippedIncomplete === 1
        ? t("Se omitió 1 reto incompleto.", "1 incomplete challenge was skipped.", "1 desafio incompleto foi omitido.")
        : cxFmt(lang, "Se omitieron {v0} retos incompletos.", "{v0} incomplete challenges were skipped.", { v0: queue.skippedIncomplete }, "{v0} desafios incompletos foram omitidos.", "{v0} défis incomplets ont été omis.", "{v0} unvollständige Herausforderungen wurden übersprungen."),
    );
  }

  const cls = `actp${variant === "panel" ? " actp-panel" : ""}${className ? ` ${className}` : ""}`;
  const doneCount = safeIdx + (checked ? 1 : 0);
  const progress = total > 0 ? Math.round((doneCount / total) * 100) : 0;
  const liveText = checked && !done ? (lastCorrect ? t("¡Correcto!", "Correct!", "Correto!") : t("Incorrecto", "Not quite", "Incorreto")) : "";

  return (
    <div
      className={cls}
      data-testid="activity-player"
      data-kind={step ? step.kind : undefined}
      data-done={done ? "1" : "0"}
      data-total={total}
    >
      {clean.prompt && clean.prompt.trim() ? (
        <p className="actp-prompt" data-testid="activity-prompt-text">
          {clean.prompt}
        </p>
      ) : null}

      {!done && step ? (
        <>
          <header className="actp-head">
            <span className="actp-kicker" data-testid="activity-progress-label">
              {cxFmt(lang, "Reto {v0} de {v1}", "Challenge {v0} of {v1}", { v0: safeIdx + 1, v1: total }, "Desafio {v0} de {v1}", "Défi {v0} sur {v1}", "Herausforderung {v0} von {v1}")}
            </span>
            <span
              className="actp-score"
              data-testid="activity-score"
              aria-label={cxFmt(lang, "Aciertos: {v0} de {v1}", "Correct: {v0} of {v1}", { v0: score, v1: total }, "Acertos: {v0} de {v1}", "Corrects : {v0} sur {v1}", "Richtig: {v0} von {v1}")}
            >
              ✓ {score}/{total}
            </span>
          </header>
          <div
            className="actp-bar"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={total}
            aria-valuenow={doneCount}
            aria-label={t("Progreso de la actividad", "Activity progress", "Progresso da atividade")}
            data-testid="activity-progress"
          >
            <span className="actp-bar-fill" style={{ width: `${progress}%` }} />
          </div>
          {mediaBlock()}
          <section
            className="actp-step"
            data-kind={step.kind}
            aria-label={cxFmt(lang, "Reto {v0}", "Challenge {v0}", { v0: safeIdx + 1 }, "Desafio {v0}", "Défi {v0}", "Herausforderung {v0}")}
          >
            {renderStep()}
          </section>
          {checked ? (
            <>
              <div className={`actp-feedback${lastCorrect ? " is-ok" : " is-bad"}`} data-testid="activity-feedback">
                <strong className="actp-feedback-title">
                  <span aria-hidden="true">{lastCorrect ? "✓" : "✗"}</span>
                  {lastCorrect ? t("¡Correcto!", "Correct!", "Correto!") : t("Incorrecto", "Not quite", "Incorreto")}
                </strong>
                {step.explanation && step.explanation.trim() ? (
                  <p className="actp-expl" data-testid="activity-explanation">
                    {step.explanation}
                  </p>
                ) : null}
              </div>
              <div className="actp-actions">
                <button type="button" className="actp-btn actp-btn-primary" data-testid="activity-next" onClick={next}>
                  {safeIdx + 1 >= total ? t("Ver resultado", "See results", "Ver resultado") : t("Siguiente", "Next", "Próximo")}
                </button>
              </div>
            </>
          ) : (
            <div className="actp-actions">
              <button
                type="button"
                className="actp-btn actp-btn-primary"
                data-testid="activity-check"
                disabled={!ready}
                onClick={check}
              >
                {t("Comprobar", "Check", "Verificar")}
              </button>
            </div>
          )}
        </>
      ) : done ? (
        resultBlock()
      ) : (
        emptyBlock()
      )}

      {skippedParts.length > 0 ? (
        <p className="actp-note" data-testid="activity-skipped-note">
          {skippedParts.join(" ")}
        </p>
      ) : null}

      <div className="actp-sr" role="status" aria-live="polite">
        {liveText}
      </div>
    </div>
  );
}
