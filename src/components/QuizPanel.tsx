import { AnimatePresence, motion } from 'framer-motion';
import type { AppData } from '../types';
import type { QuizState } from '../hooks/useQuiz';

interface Props {
  app: AppData;
  quiz: QuizState;
  onSkip: () => void;
  onQuit: () => void;
  onAgain: () => void;
}

export function QuizPanel({ app, quiz, onSkip, onQuit, onAgain }: Props) {
  const name = (id: string) =>
    quiz.kind === 'region' ? `${app.regionById.get(id)?.name} Region` : app.mmdaById.get(id)?.mmda.name ?? id;
  const total = quiz.questions.length;
  const scope = quiz.kind === 'region' ? 'Ghana’s regions' : `${app.regionById.get(quiz.regionId ?? '')?.name} Region’s assemblies`;

  if (quiz.done) {
    const pct = quiz.score / total;
    const verdict = pct === 1 ? 'Perfect! 🏆' : pct >= 0.8 ? 'Excellent! 🎉' : pct >= 0.5 ? 'Good going 👍' : 'Keep exploring 🗺️';
    const newBest = quiz.score === quiz.best && quiz.score > 0;
    return (
      <div className="text-center">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Quiz · {scope}</p>
        <p className="mt-3 text-5xl font-extrabold tabular-nums text-slate-900">{quiz.score}<span className="text-2xl text-slate-400">/{total}</span></p>
        <p className="mt-2 text-lg font-semibold text-slate-800">{verdict}</p>
        <p className="mt-1 text-sm text-slate-500">{newBest ? 'New best score!' : `Your best: ${quiz.best}/${total}`}</p>
        <div className="mt-5 flex justify-center gap-2">
          <button type="button" onClick={onAgain} className="rounded-xl bg-accent px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-accent-strong">Play again</button>
          <button type="button" onClick={onQuit} className="rounded-xl border border-slate-200 bg-surface-raised px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50">Back to the map</button>
        </div>
      </div>
    );
  }

  const target = quiz.questions[quiz.index];
  const r = quiz.reveal;
  return (
    <div>
      <div className="flex items-center text-[11px] font-semibold uppercase tracking-wider text-slate-500">
        <span>Quiz · {scope}</span>
        <button type="button" onClick={onQuit} className="-my-2 ml-auto rounded-md px-2 py-2 normal-case tracking-normal text-slate-500 hover:bg-slate-100 hover:text-slate-800">Quit</button>
      </div>
      <div className="mt-2 flex gap-1" aria-hidden="true">
        {quiz.questions.map((q, i) => (
          <span key={q} className={`h-1.5 flex-1 rounded-full ${i < quiz.index || (i === quiz.index && r) ? 'bg-emerald-600' : i === quiz.index ? 'bg-emerald-200' : 'bg-slate-200'}`} />
        ))}
      </div>

      <p className="mt-5 text-sm text-slate-500">Question {quiz.index + 1} of {total}. Find it on the map:</p>
      <AnimatePresence mode="wait">
        <motion.p key={target} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }}
                  className="mt-1 text-2xl font-bold leading-tight text-slate-900" aria-live="polite">
          {name(target)}
        </motion.p>
      </AnimatePresence>

      <div className="mt-4 min-h-[52px]" aria-live="assertive">
        {r && (
          <motion.p initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }}
                    className={`rounded-xl px-3 py-2 text-sm font-medium ${!r.wrong && !r.skipped ? 'bg-emerald-50 text-emerald-800' : 'bg-rose-50 text-rose-800'}`}>
            {!r.wrong && !r.skipped
              ? quiz.streak >= 3 ? `Correct! 🔥 ${quiz.streak} in a row` : 'Correct! ✓'
              : r.skipped ? <>It’s highlighted in green.</>
              : <>That’s {name(r.wrong!)}. The right answer is shown in green.</>}
          </motion.p>
        )}
      </div>

      <div className="mt-2 flex items-center gap-3">
        <span className="text-sm text-slate-600">Score <b className="tabular-nums text-slate-900">{quiz.score}</b></span>
        {quiz.best > 0 && <span className="text-xs text-slate-400">Best {quiz.best}/{total}</span>}
        <button type="button" onClick={onSkip} disabled={!!r}
                className="ml-auto rounded-lg border border-slate-200 bg-surface-raised px-3 py-1.5 text-xs font-semibold text-slate-600 transition hover:bg-slate-50 disabled:opacity-40">
          Show me
        </button>
      </div>
      <p className="mt-6 text-xs leading-relaxed text-slate-400">
        Names and colours are hidden while you play. Scroll or pinch to zoom; drag to move.
      </p>
    </div>
  );
}
