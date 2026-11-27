import { DIAGNOSTIC_QUESTIONS, DISC_ORDER } from '../data/discSpinData';
import { DiagnosticAnalysis, DiscKey } from '../types';

/**
 * Largest-remainder (Hamilton) rounding so integer percentages always sum to 100
 * whenever total > 0.
 */
export function computeExactPercentages(
  totals: Record<DiscKey, number>,
): Record<DiscKey, number> {
  const total = DISC_ORDER.reduce((acc, k) => acc + totals[k], 0);
  if (total <= 0) {
    return { D: 0, I: 0, S: 0, C: 0 };
  }

  const raw = DISC_ORDER.map((k) => {
    const exact = (totals[k] / total) * 100;
    const floored = Math.floor(exact);
    return {
      key: k,
      floored,
      remainder: exact - floored,
    };
  });

  const sumFloored = raw.reduce((acc, item) => acc + item.floored, 0);
  let remaining = 100 - sumFloored;

  const sortedByRemainder = [...raw].sort((a, b) => {
    if (b.remainder !== a.remainder) return b.remainder - a.remainder;
    return totals[b.key] - totals[a.key];
  });

  const result: Record<DiscKey, number> = { D: 0, I: 0, S: 0, C: 0 };
  raw.forEach((item) => {
    result[item.key] = item.floored;
  });

  for (let i = 0; i < remaining && i < sortedByRemainder.length; i += 1) {
    result[sortedByRemainder[i].key] += 1;
  }

  return result;
}

/**
 * Sanitize stored diagnostic answers against the current question/option catalog
 * so stale or corrupted localStorage entries never skew scoring.
 */
export function sanitizeDiagnosticAnswers(
  raw: unknown,
): Record<string, string> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return {};
  }

  const record = raw as Record<string, unknown>;
  const clean: Record<string, string> = {};

  DIAGNOSTIC_QUESTIONS.forEach((q) => {
    const value = record[q.id];
    if (typeof value === 'string' && q.opcoes.some((opt) => opt.id === value)) {
      clean[q.id] = value;
    }
  });

  return clean;
}

/**
 * Computes mathematically consistent DISC diagnostic totals, exact percentages,
 * 2D quadrant coordinates derived directly from the DISC totals, and tie states.
 */
export function evaluateDiagnostic(
  answers: Record<string, string>,
  preferredTieProfile: DiscKey | null = null,
): DiagnosticAnalysis {
  const totals: Record<DiscKey, number> = { D: 0, I: 0, S: 0, C: 0 };
  let count = 0;

  DIAGNOSTIC_QUESTIONS.forEach((q) => {
    const selectedId = answers[q.id];
    if (!selectedId) return;
    const opt = q.opcoes.find((o) => o.id === selectedId);
    if (!opt) return;
    DISC_ORDER.forEach((k) => {
      totals[k] += opt.scores[k];
    });
    count += 1;
  });

  const totalPoints = DISC_ORDER.reduce((acc, k) => acc + totals[k], 0);
  const percentages = computeExactPercentages(totals);

  if (count === 0 || totalPoints <= 0) {
    return {
      count: 0,
      totalQuestions: DIAGNOSTIC_QUESTIONS.length,
      isComplete: false,
      totals,
      percentages,
      primary: null,
      tiedProfiles: [],
      isTie: false,
      secondaryProfiles: [],
      isPureProfile: false,
      hasOppositeSignals: false,
      marker: null,
      axes: {
        ativoPct: 0,
        reflexivoPct: 0,
        tarefasPct: 0,
        pessoasPct: 0,
      },
    };
  }

  const maxScore = Math.max(...DISC_ORDER.map((k) => totals[k]));
  const tiedProfiles = DISC_ORDER.filter((k) => totals[k] === maxScore);
  const isTie = tiedProfiles.length > 1;

  // Derive 2D axis coordinates directly from DISC scores so plotted marker
  // and diagnosed quadrant are always 100% consistent.
  // X: negative = Tarefas (D + C), positive = Pessoas (I + S)
  // Y: negative = Ativo (D + I), positive = Reflexivo (C + S)
  const tarefasScore = totals.D + totals.C;
  const pessoasScore = totals.I + totals.S;
  const ativoScore = totals.D + totals.I;
  const reflexivoScore = totals.C + totals.S;

  const x = (pessoasScore - tarefasScore) / totalPoints;
  const y = (reflexivoScore - ativoScore) / totalPoints;

  const tarefasPct = Math.round((tarefasScore / totalPoints) * 100);
  const pessoasPct = 100 - tarefasPct;
  const ativoPct = Math.round((ativoScore / totalPoints) * 100);
  const reflexivoPct = 100 - ativoPct;

  const primary: DiscKey =
    isTie && preferredTieProfile && tiedProfiles.includes(preferredTieProfile)
      ? preferredTieProfile
      : tiedProfiles[0];

  const remainingCandidates = DISC_ORDER.filter(
    (k) => k !== primary && totals[k] > 0,
  );
  const maxSecondary =
    remainingCandidates.length > 0
      ? Math.max(...remainingCandidates.map((k) => totals[k]))
      : 0;
  const secondaryProfiles =
    maxSecondary > 0
      ? remainingCandidates.filter((k) => totals[k] === maxSecondary)
      : [];

  const isPureProfile = remainingCandidates.length === 0;

  // Detect balanced opposite pairs (D vs S or I vs C) that pull the axis marker toward center
  const hasOppositeSignals =
    (totals.D > 0 && totals.S > 0 && Math.abs(totals.D - totals.S) <= 1 && (totals.D === maxScore || totals.S === maxScore)) ||
    (totals.I > 0 && totals.C > 0 && Math.abs(totals.I - totals.C) <= 1 && (totals.I === maxScore || totals.C === maxScore));

  return {
    count,
    totalQuestions: DIAGNOSTIC_QUESTIONS.length,
    isComplete: count === DIAGNOSTIC_QUESTIONS.length,
    totals,
    percentages,
    primary,
    tiedProfiles,
    isTie,
    secondaryProfiles,
    isPureProfile,
    hasOppositeSignals,
    marker: { x, y },
    axes: {
      ativoPct,
      reflexivoPct,
      tarefasPct,
      pessoasPct,
    },
  };
}
