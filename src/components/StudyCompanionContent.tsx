import { useEffect, useRef } from 'react';
import {
  BookOpen,
  Brain,
  CheckCircle2,
  FileText,
  Lightbulb,
  Sparkles,
  XCircle,
} from 'lucide-react';
import { CHAPTER_MAP, formatDuration, formatTimestamp, getShortsForChapter } from '../data/shorts';
import { TRANSCRIPTS } from '../data/transcripts';
import type { LearningShort } from '../data/types';

export type CompanionTab = 'takeaways' | 'quiz' | 'transcript';

interface Props {
  short: LearningShort;
  activeTab: CompanionTab;
  onTabChange: (tab: CompanionTab) => void;
  globalTimeSec: number;
  selectedQuizOption?: number;
  onAnswerQuiz: (optionIdx: number) => void;
  note: string;
  onNoteChange: (text: string) => void;
  understoodIds: number[];
  onSeekToGlobal: (sec: number) => void;
  onSelectShort: (id: number) => void;
  onSearchTerm?: (term: string) => void;
  onNextShort?: () => void;
}

function renderInlineMarkdown(text: string) {
  // Supports **bold** and `code` cleanly without dangerouslySetInnerHTML
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return (
        <strong key={idx} className="font-semibold text-white">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('`') && part.endsWith('`')) {
      return (
        <code
          key={idx}
          className="px-1.5 py-0.5 rounded bg-zinc-800/90 border border-white/10 font-mono text-[11px] text-amber-300"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    return <span key={idx}>{part}</span>;
  });
}

export function StudyCompanionContent({
  short,
  activeTab,
  onTabChange,
  globalTimeSec,
  selectedQuizOption,
  onAnswerQuiz,
  note,
  onNoteChange,
  understoodIds,
  onSeekToGlobal,
  onSelectShort,
  onSearchTerm,
  onNextShort,
}: Props) {
  const chapter = CHAPTER_MAP[short.chapterId];
  const chapterShorts = getShortsForChapter(short.chapterId);
  const cues = TRANSCRIPTS[short.id] ?? [];
  const activeCueRef = useRef<HTMLButtonElement | null>(null);

  const activeCueIdx = cues.reduce((acc, cue, idx) => {
    if (globalTimeSec >= cue.sec) return idx;
    return acc;
  }, 0);

  useEffect(() => {
    if (activeTab === 'transcript') {
      activeCueRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [activeCueIdx, activeTab]);

  const answered = selectedQuizOption !== undefined;
  const isCorrect = answered && selectedQuizOption === short.checkQuestion.correctIndex;

  return (
    <div className="flex flex-col h-full min-h-0">
      {/* Tab switcher */}
      <div className="grid grid-cols-3 gap-1 p-1.5 bg-zinc-900/90 border-b border-white/10 shrink-0">
        <button
          type="button"
          onClick={() => onTabChange('takeaways')}
          className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-lg text-xs font-semibold transition ${
            activeTab === 'takeaways'
              ? 'bg-white text-black shadow'
              : 'text-zinc-400 hover:text-white'
          }`}
        >
          <BookOpen className="w-3.5 h-3.5" />
          <span>Key Points</span>
        </button>
        <button
          type="button"
          onClick={() => onTabChange('quiz')}
          className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-lg text-xs font-semibold transition relative ${
            activeTab === 'quiz'
              ? 'bg-white text-black shadow'
              : 'text-zinc-400 hover:text-white'
          }`}
        >
          <Brain className="w-3.5 h-3.5" />
          <span>1-Q Check</span>
          {isCorrect && (
            <span className="w-2 h-2 rounded-full bg-emerald-400 inline-block" />
          )}
        </button>
        <button
          type="button"
          onClick={() => onTabChange('transcript')}
          className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-lg text-xs font-semibold transition ${
            activeTab === 'transcript'
              ? 'bg-white text-black shadow'
              : 'text-zinc-400 hover:text-white'
          }`}
        >
          <FileText className="w-3.5 h-3.5" />
          <span>Transcript</span>
        </button>
      </div>

      {/* Scrollable body */}
      <div className="flex-1 overflow-y-auto px-4 py-3.5 space-y-4 no-scrollbar">
        {activeTab === 'takeaways' && (
          <>
            {/* Mental Model Callout */}
            <div className="rounded-xl p-3.5 bg-gradient-to-br from-amber-500/15 via-orange-500/10 to-transparent border border-amber-500/25">
              <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-amber-400 mb-1.5">
                <Lightbulb className="w-3.5 h-3.5" />
                <span>Mental Model</span>
              </div>
              <p className="text-sm text-zinc-100 leading-relaxed">{short.mentalModel}</p>
            </div>

            {/* Every Point Covered */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <h4 className="text-xs font-bold uppercase tracking-wider text-zinc-400">
                  Every Point in This Short
                </h4>
                <span className="text-[11px] font-mono text-zinc-500">
                  {formatTimestamp(short.startSec)} – {formatTimestamp(short.endSec)}
                </span>
              </div>
              <ul className="space-y-2.5">
                {short.keyPoints.map((pt, idx) => (
                  <li
                    key={idx}
                    className="flex items-start gap-2.5 text-[13px] text-zinc-300 leading-relaxed bg-zinc-900/60 border border-white/5 rounded-xl p-2.5"
                  >
                    <span className="w-5 h-5 rounded-full bg-zinc-800 text-amber-400 font-mono text-[11px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                      {idx + 1}
                    </span>
                    <span>{renderInlineMarkdown(pt)}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Key Terms */}
            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-zinc-400 mb-2">
                Concepts & Terms
              </h4>
              <div className="flex flex-wrap gap-1.5">
                {short.terms.map((term) => (
                  <button
                    key={term}
                    type="button"
                    onClick={() => onSearchTerm?.(term)}
                    className="px-2.5 py-1 rounded-full text-xs font-medium bg-zinc-900 hover:bg-zinc-800 border border-white/10 text-zinc-200 transition"
                    title={`Search all shorts for "${term}"`}
                  >
                    #{term}
                  </button>
                ))}
              </div>
            </div>

            {/* Chapter Shorts Navigator */}
            <div className="pt-1 border-t border-white/10">
              <div className="flex items-center justify-between mb-2">
                <h4 className="text-xs font-bold uppercase tracking-wider text-zinc-400">
                  Ch {chapter.id}: {chapter.title}
                </h4>
                <span className="text-[11px] text-zinc-500">
                  {chapterShorts.length} shorts
                </span>
              </div>
              <div className="space-y-1.5">
                {chapterShorts.map((s) => {
                  const active = s.id === short.id;
                  const mastered = understoodIds.includes(s.id);
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => onSelectShort(s.id)}
                      className={`w-full text-left flex items-center justify-between gap-2 px-3 py-2 rounded-xl border text-xs transition ${
                        active
                          ? 'bg-white/10 border-amber-400/50 text-white'
                          : 'bg-zinc-900/40 border-white/5 text-zinc-400 hover:bg-zinc-900 hover:text-zinc-200'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className={`w-5 h-5 rounded-full text-[10px] font-bold flex items-center justify-center shrink-0 ${
                            mastered
                              ? 'bg-emerald-500/20 text-emerald-400'
                              : active
                              ? 'bg-amber-400 text-black'
                              : 'bg-zinc-800 text-zinc-400'
                          }`}
                        >
                          {mastered ? '✓' : s.id}
                        </span>
                        <span className="truncate font-medium">{s.title}</span>
                      </div>
                      <span className="font-mono text-[10px] text-zinc-500 shrink-0">
                        {formatDuration(s.endSec - s.startSec)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </>
        )}

        {activeTab === 'quiz' && (
          <div className="space-y-4">
            <div className="rounded-xl p-4 bg-zinc-900/80 border border-white/10">
              <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-violet-400 mb-2">
                <Sparkles className="w-3.5 h-3.5" />
                <span>Quick Understanding Check · Short #{short.id}</span>
              </div>
              <p className="text-sm font-semibold text-white leading-snug">
                {short.checkQuestion.question}
              </p>
            </div>

            <div className="space-y-2">
              {short.checkQuestion.options.map((option, idx) => {
                const isSelected = selectedQuizOption === idx;
                const isRightOption = idx === short.checkQuestion.correctIndex;
                let style =
                  'bg-zinc-900/70 border-white/10 text-zinc-200 hover:bg-zinc-800/80 hover:border-white/20';

                if (answered) {
                  if (isRightOption) {
                    style = 'bg-emerald-500/15 border-emerald-500/60 text-emerald-100';
                  } else if (isSelected && !isRightOption) {
                    style = 'bg-rose-500/15 border-rose-500/60 text-rose-100';
                  } else {
                    style = 'bg-zinc-900/30 border-white/5 text-zinc-500';
                  }
                }

                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => onAnswerQuiz(idx)}
                    className={`w-full text-left p-3 rounded-xl border text-[13px] leading-snug transition flex items-start gap-2.5 ${style}`}
                  >
                    <span className="w-5 h-5 rounded-full border border-current/30 text-[11px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                      {String.fromCharCode(65 + idx)}
                    </span>
                    <span className="flex-1">{option}</span>
                    {answered && isRightOption && (
                      <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                    )}
                    {answered && isSelected && !isRightOption && (
                      <XCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                    )}
                  </button>
                );
              })}
            </div>

            {answered && (
              <div
                className={`rounded-xl p-3.5 border text-[13px] leading-relaxed ${
                  isCorrect
                    ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-100'
                    : 'bg-amber-500/10 border-amber-500/30 text-amber-100'
                }`}
              >
                <div className="font-bold text-xs uppercase tracking-wider mb-1">
                  {isCorrect ? 'Nailed it! Marked as Understood ✓' : 'Almost — here’s why it clicks:'}
                </div>
                <p>{short.checkQuestion.explanation}</p>
                {onNextShort && short.id < 65 && (
                  <button
                    type="button"
                    onClick={onNextShort}
                    className="mt-3 w-full py-2 rounded-lg bg-white text-black font-semibold text-xs hover:bg-zinc-200 transition"
                  >
                    Next Short (#{short.id + 1}) →
                  </button>
                )}
              </div>
            )}
          </div>
        )}

        {activeTab === 'transcript' && (
          <div className="space-y-4">
            {/* Personal Note Box */}
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-zinc-400 mb-1.5">
                Your Note for Short #{short.id}
              </label>
              <textarea
                value={note}
                onChange={(e) => onNoteChange(e.target.value)}
                placeholder="Write a quick reminder in your own words (auto-saved)..."
                rows={3}
                className="w-full rounded-xl bg-zinc-900 border border-white/10 focus:border-amber-400/60 focus:outline-none px-3 py-2 text-base sm:text-xs text-zinc-100 placeholder:text-zinc-500 resize-none"
              />
            </div>

            {/* Live Synced Verbatim Transcript */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <h4 className="text-xs font-bold uppercase tracking-wider text-zinc-400">
                  Synced Transcript (Tap to Jump)
                </h4>
                <span className="text-[10px] text-zinc-500">{cues.length} segments</span>
              </div>
              <div className="space-y-1.5">
                {cues.map((cue, idx) => {
                  const isCurrent = idx === activeCueIdx;
                  const localOffset = Math.max(0, cue.sec - short.startSec);
                  return (
                    <button
                      key={`${cue.sec}-${idx}`}
                      ref={isCurrent ? activeCueRef : null}
                      type="button"
                      onClick={() => onSeekToGlobal(cue.sec)}
                      className={`w-full text-left flex items-start gap-2.5 p-2 rounded-lg transition text-xs leading-relaxed ${
                        isCurrent
                          ? 'bg-amber-500/15 border border-amber-400/40 text-white'
                          : 'hover:bg-zinc-900 text-zinc-400 hover:text-zinc-200 border border-transparent'
                      }`}
                    >
                      <span
                        className={`font-mono text-[10px] shrink-0 mt-0.5 px-1.5 py-0.5 rounded ${
                          isCurrent ? 'bg-amber-400 text-black font-bold' : 'bg-zinc-900 text-zinc-500'
                        }`}
                      >
                        {formatDuration(localOffset)}
                      </span>
                      <span>{cue.text}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
