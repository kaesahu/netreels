import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  ChevronRight,
  Play,
  RotateCcw,
  Sparkles,
  XCircle,
} from 'lucide-react';
import { CHAPTERS } from '../data/chapters';
import { CHAPTER_MAP, SHORTS, formatDuration } from '../data/shorts';

interface Props {
  quizAnswers: Record<number, number>;
  savedIds: number[];
  onAnswerQuiz: (shortId: number, optionIdx: number, isCorrect: boolean) => void;
  onWatchShort: (shortId: number) => void;
}

export function QuizLabView({
  quizAnswers,
  savedIds,
  onAnswerQuiz,
  onWatchShort,
}: Props) {
  const [scope, setScope] = useState<'unanswered' | 'all' | 'saved' | number>('unanswered');
  const [cursor, setCursor] = useState(0);

  const deck = useMemo(() => {
    if (scope === 'unanswered') {
      const unanswered = SHORTS.filter(
        (s) => quizAnswers[s.id] !== s.checkQuestion.correctIndex
      );
      return unanswered.length > 0 ? unanswered : SHORTS;
    }
    if (scope === 'saved') {
      return SHORTS.filter((s) => savedIds.includes(s.id));
    }
    if (typeof scope === 'number') {
      return SHORTS.filter((s) => s.chapterId === scope);
    }
    return SHORTS;
  }, [quizAnswers, savedIds, scope]);

  const safeIdx = deck.length > 0 ? Math.min(cursor, deck.length - 1) : 0;
  const current = deck[safeIdx];

  const totalAced = SHORTS.filter(
    (s) => quizAnswers[s.id] === s.checkQuestion.correctIndex
  ).length;

  const selected = current ? quizAnswers[current.id] : undefined;
  const answered = selected !== undefined;
  const isCorrect =
    current && answered && selected === current.checkQuestion.correctIndex;

  return (
    <div className="h-full overflow-y-auto bg-black px-3 sm:px-6 py-4">
      <div className="max-w-2xl mx-auto space-y-5 pb-10">
        {/* Header */}
        <div className="flex items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-extrabold text-white flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-violet-400" />
              <span>Active Recall Quiz Lab</span>
            </h1>
            <p className="text-xs text-zinc-400 mt-0.5">
              1 crisp comprehension question for every single short — miss one, jump straight to its clip.
            </p>
          </div>
          <div className="px-3 py-1.5 rounded-xl bg-violet-500/15 border border-violet-400/30 text-right shrink-0">
            <div className="text-sm font-mono font-extrabold text-violet-200">
              {totalAced}/{SHORTS.length}
            </div>
            <div className="text-[10px] text-violet-300/80">Aced</div>
          </div>
        </div>

        {/* Scope Selector */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
          <button
            type="button"
            onClick={() => {
              setScope('unanswered');
              setCursor(0);
            }}
            className={`px-3 py-1.5 rounded-full text-xs font-semibold shrink-0 border transition ${
              scope === 'unanswered'
                ? 'bg-white text-black border-white'
                : 'bg-zinc-900 text-zinc-300 border-white/10 hover:bg-zinc-800'
            }`}
          >
            Needs Practice
          </button>
          <button
            type="button"
            onClick={() => {
              setScope('all');
              setCursor(0);
            }}
            className={`px-3 py-1.5 rounded-full text-xs font-semibold shrink-0 border transition ${
              scope === 'all'
                ? 'bg-white text-black border-white'
                : 'bg-zinc-900 text-zinc-300 border-white/10 hover:bg-zinc-800'
            }`}
          >
            All 65
          </button>
          <button
            type="button"
            onClick={() => {
              setScope('saved');
              setCursor(0);
            }}
            className={`px-3 py-1.5 rounded-full text-xs font-semibold shrink-0 border transition ${
              scope === 'saved'
                ? 'bg-white text-black border-white'
                : 'bg-zinc-900 text-zinc-300 border-white/10 hover:bg-zinc-800'
            }`}
          >
            Saved ({savedIds.length})
          </button>
          {CHAPTERS.map((ch) => (
            <button
              key={ch.id}
              type="button"
              onClick={() => {
                setScope(ch.id);
                setCursor(0);
              }}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold shrink-0 border transition ${
                scope === ch.id
                  ? 'bg-white text-black border-white'
                  : 'bg-zinc-900 text-zinc-300 border-white/10 hover:bg-zinc-800'
              }`}
            >
              {ch.emoji} Ch {ch.id}
            </button>
          ))}
        </div>

        {/* Flashcard */}
        {!current ? (
          <div className="rounded-2xl border border-white/10 bg-zinc-950 p-10 text-center space-y-2">
            <p className="text-sm font-bold text-white">No saved shorts yet</p>
            <p className="text-xs text-zinc-400">
              Bookmark any short in the Reels feed to review its question here.
            </p>
          </div>
        ) : (
          <div className="rounded-3xl border border-white/10 bg-zinc-950 p-5 sm:p-6 space-y-5 shadow-2xl">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span className="text-base">{CHAPTER_MAP[current.chapterId].emoji}</span>
                <span className="text-xs font-semibold text-zinc-300 truncate">
                  Short #{current.id} · {current.title}
                </span>
              </div>
              <span className="font-mono text-xs text-zinc-500 shrink-0">
                {safeIdx + 1} / {deck.length}
              </span>
            </div>

            <h2 className="text-base sm:text-lg font-bold text-white leading-snug">
              {current.checkQuestion.question}
            </h2>

            <div className="space-y-2.5">
              {current.checkQuestion.options.map((opt, idx) => {
                const isPicked = selected === idx;
                const isRight = idx === current.checkQuestion.correctIndex;
                let cls =
                  'bg-zinc-900/80 border-white/10 text-zinc-200 hover:bg-zinc-800 hover:border-white/25';
                if (answered) {
                  if (isRight) {
                    cls = 'bg-emerald-500/15 border-emerald-500/60 text-emerald-100';
                  } else if (isPicked && !isRight) {
                    cls = 'bg-rose-500/15 border-rose-500/60 text-rose-100';
                  } else {
                    cls = 'bg-zinc-900/30 border-white/5 text-zinc-500';
                  }
                }
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() =>
                      onAnswerQuiz(
                        current.id,
                        idx,
                        idx === current.checkQuestion.correctIndex
                      )
                    }
                    className={`w-full text-left p-3.5 rounded-xl border text-sm leading-snug transition flex items-start gap-3 ${cls}`}
                  >
                    <span className="w-6 h-6 rounded-full border border-current/30 text-xs font-bold flex items-center justify-center shrink-0">
                      {String.fromCharCode(65 + idx)}
                    </span>
                    <span className="flex-1">{opt}</span>
                    {answered && isRight && (
                      <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
                    )}
                    {answered && isPicked && !isRight && (
                      <XCircle className="w-5 h-5 text-rose-400 shrink-0" />
                    )}
                  </button>
                );
              })}
            </div>

            {answered && (
              <div
                className={`rounded-2xl p-4 border text-sm leading-relaxed space-y-2 ${
                  isCorrect
                    ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-100'
                    : 'bg-amber-500/10 border-amber-500/30 text-amber-100'
                }`}
              >
                <div className="font-bold text-xs uppercase tracking-wider">
                  {isCorrect ? 'Spot on! ✓' : 'Key intuition:'}
                </div>
                <p>{current.checkQuestion.explanation}</p>
              </div>
            )}

            <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/10">
              <button
                type="button"
                onClick={() => onWatchShort(current.id)}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-semibold text-white transition"
              >
                <Play className="w-3.5 h-3.5 fill-white" />
                <span>
                  Watch Short #{current.id} ({formatDuration(current.endSec - current.startSec)})
                </span>
              </button>

              <div className="flex items-center gap-2">
                {safeIdx > 0 && (
                  <button
                    type="button"
                    onClick={() => setCursor((c) => Math.max(0, c - 1))}
                    className="px-3 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-white/10 text-xs font-semibold text-zinc-300 transition"
                  >
                    Prev
                  </button>
                )}
                {safeIdx < deck.length - 1 ? (
                  <button
                    type="button"
                    onClick={() => setCursor((c) => Math.min(deck.length - 1, c + 1))}
                    className="flex items-center gap-1 px-4 py-2 rounded-xl bg-white text-black hover:bg-zinc-200 text-xs font-bold transition"
                  >
                    <span>Next</span>
                    <ChevronRight className="w-4 h-4" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setCursor(0)}
                    className="flex items-center gap-1 px-4 py-2 rounded-xl bg-white text-black hover:bg-zinc-200 text-xs font-bold transition"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Restart Deck</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
