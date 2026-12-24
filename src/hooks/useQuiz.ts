import { useCallback, useEffect, useRef, useState } from 'react';
import type { AppData } from '../types';
import { track } from '../lib/analytics';

export type QuizKind = 'region' | 'district';

export interface QuizState {
  kind: QuizKind;
  /** set for district quizzes */
  regionId: string | null;
  questions: string[];
  index: number;
  score: number;
  streak: number;
  /** feedback for the current question while it is shown */
  reveal: { correct: string; wrong: string | null; skipped?: boolean } | null;
  done: boolean;
  best: number;
}

const ROUND = 10;
const bestKey = (kind: QuizKind, regionId: string | null) => `gce.quiz.best.${kind}${regionId ? '.' + regionId : ''}`;

function shuffle<T>(a: T[]): T[] {
  const b = [...a];
  for (let i = b.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [b[i], b[j]] = [b[j], b[i]];
  }
  return b;
}

const readBest = (k: string) => {
  try { return Number(localStorage.getItem(k)) || 0; } catch { return 0; }
};

/** "Find it on the map" quiz over regions, or over the assemblies of one region. */
export function useQuiz(app: AppData | null) {
  const [quiz, setQuiz] = useState<QuizState | null>(null);
  const timer = useRef<number | undefined>(undefined);
  const quizRef = useRef<QuizState | null>(null);
  quizRef.current = quiz;
  useEffect(() => () => window.clearTimeout(timer.current), []);
  useEffect(() => {
    if (quiz?.done) track('quiz_complete', { kind: quiz.kind, score: quiz.score, total: quiz.questions.length });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [quiz?.done]);

  const start = useCallback((kind: QuizKind, regionId: string | null = null) => {
    if (!app) return;
    window.clearTimeout(timer.current);
    track('quiz_start', { kind });
    const pool = kind === 'region'
      ? app.data.regions.map(r => r.id)
      : app.districtsGeo.features.filter(f => f.properties.region === regionId).map(f => f.properties.id);
    setQuiz({
      kind, regionId, questions: shuffle(pool).slice(0, ROUND), index: 0, score: 0, streak: 0,
      reveal: null, done: false, best: readBest(bestKey(kind, regionId)),
    });
  }, [app]);

  const advance = useCallback(() => {
    setQuiz(q => {
      if (!q) return q;
      if (q.index + 1 < q.questions.length) return { ...q, index: q.index + 1, reveal: null };
      const best = Math.max(q.best, q.score);
      try { localStorage.setItem(bestKey(q.kind, q.regionId), String(best)); } catch { /* private mode */ }
      return { ...q, reveal: null, done: true, best };
    });
  }, []);

  const answer = useCallback((id: string | null) => {
    const q = quizRef.current;
    if (!q || q.reveal || q.done) return;
    const target = q.questions[q.index];
    const right = id === target;
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(advance, right ? 900 : 1900);
    const next: QuizState = {
      ...q,
      score: q.score + (right ? 1 : 0),
      streak: right ? q.streak + 1 : 0,
      reveal: { correct: target, wrong: right || id === null ? null : id, skipped: id === null },
    };
    quizRef.current = next; // a second click before re-render must not answer twice
    setQuiz(next);
  }, [advance]);

  const quit = useCallback(() => { window.clearTimeout(timer.current); setQuiz(null); }, []);

  return { quiz, start, answer, skip: () => answer(null), quit };
}
