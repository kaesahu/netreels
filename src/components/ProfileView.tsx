import { useState } from 'react';
import {
  Bookmark,
  CheckCircle2,
  Download,
  ExternalLink,
  Flame,
  NotebookPen,
  Play,
  RotateCcw,
  Upload,
} from 'lucide-react';
import { CHAPTERS } from '../data/chapters';
import { CHAPTER_MAP, SHORTS, formatDuration, getShortsForChapter } from '../data/shorts';
import { COURSE_META, type AudioMode, type EndBehavior } from '../data/types';
import type { LearningState } from '../hooks/useLearningState';

interface Props {
  state: LearningState;
  onOpenShort: (id: number) => void;
  onAudioModeChange: (mode: AudioMode) => void;
  onEndBehaviorChange: (behavior: EndBehavior) => void;
  onResetProgress: () => void;
  onImportState: (raw: string) => boolean;
}

export function ProfileView({
  state,
  onOpenShort,
  onAudioModeChange,
  onEndBehaviorChange,
  onResetProgress,
  onImportState,
}: Props) {
  const [subTab, setSubTab] = useState<'chapters' | 'saved' | 'notes'>('chapters');
  const [importFeedback, setImportFeedback] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  const masteredCount = state.understoodIds.length;
  const masteryPct = Math.round((masteredCount / SHORTS.length) * 100);
  const quizzesAced = SHORTS.filter(
    (s) => state.quizAnswers[s.id] === s.checkQuestion.correctIndex
  ).length;

  const masteredSec = SHORTS.filter((s) => state.understoodIds.includes(s.id)).reduce(
    (sum, s) => sum + (s.endSec - s.startSec),
    0
  );
  const masteredMin = Math.round(masteredSec / 60);

  const savedShorts = SHORTS.filter((s) => state.savedIds.includes(s.id));
  const notedShorts = SHORTS.filter((s) => (state.notes[s.id] ?? '').trim().length > 0);

  const handleExport = () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `netreels-progress-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const ok = onImportState(String(reader.result ?? ''));
      setImportFeedback(ok ? 'Progress imported!' : 'Invalid backup file.');
      window.setTimeout(() => setImportFeedback(null), 3000);
    };
    reader.readAsText(file);
  };

  return (
    <div className="h-full overflow-y-auto bg-black px-3 sm:px-6 py-4">
      <div className="max-w-3xl mx-auto space-y-6 pb-10">
        {/* Instagram-Profile-Style Header */}
        <div className="rounded-3xl border border-white/10 bg-zinc-950 p-5 sm:p-6">
          <div className="flex flex-col sm:flex-row items-center gap-5">
            {/* Circular Mastery Ring Avatar */}
            <div className="relative w-24 h-24 shrink-0 flex items-center justify-center">
              <svg className="w-24 h-24 -rotate-90" viewBox="0 0 96 96">
                <defs>
                  <linearGradient id="profile-ig" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#f59e0b" />
                    <stop offset="50%" stopColor="#ec4899" />
                    <stop offset="100%" stopColor="#8b5cf6" />
                  </linearGradient>
                </defs>
                <circle
                  cx="48"
                  cy="48"
                  r="42"
                  fill="none"
                  stroke="rgba(255,255,255,0.1)"
                  strokeWidth="6"
                />
                <circle
                  cx="48"
                  cy="48"
                  r="42"
                  fill="none"
                  stroke={masteryPct === 100 ? '#10b981' : 'url(#profile-ig)'}
                  strokeWidth="6"
                  strokeLinecap="round"
                  strokeDasharray={2 * Math.PI * 42}
                  strokeDashoffset={2 * Math.PI * 42 * (1 - masteryPct / 100)}
                  className="transition-all duration-700"
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-xl font-extrabold text-white">{masteryPct}%</span>
                <span className="text-[10px] text-zinc-400">Mastered</span>
              </div>
            </div>

            {/* Stats Row (Instagram Followers/Following style) */}
            <div className="flex-1 w-full space-y-3 text-center sm:text-left">
              <div className="flex flex-wrap items-center justify-center sm:justify-between gap-2">
                <div>
                  <h1 className="text-lg font-extrabold text-white">Your Networking Progress</h1>
                  <p className="text-xs text-zinc-400">
                    Based on {COURSE_META.creator}’s 3D Animated Networking Course
                  </p>
                </div>
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-500/15 border border-amber-400/30 text-amber-300 text-xs font-bold">
                  <Flame className="w-3.5 h-3.5" />
                  {state.streakDays}d streak
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2 pt-1">
                <div className="rounded-2xl bg-zinc-900/80 border border-white/5 p-2.5 text-center">
                  <div className="text-base font-extrabold font-mono text-white">
                    {masteredCount}/65
                  </div>
                  <div className="text-[10px] text-zinc-400">Understood</div>
                </div>
                <div className="rounded-2xl bg-zinc-900/80 border border-white/5 p-2.5 text-center">
                  <div className="text-base font-extrabold font-mono text-violet-300">
                    {quizzesAced}/65
                  </div>
                  <div className="text-[10px] text-zinc-400">Quizzes Aced</div>
                </div>
                <div className="rounded-2xl bg-zinc-900/80 border border-white/5 p-2.5 text-center">
                  <div className="text-base font-extrabold font-mono text-emerald-300">
                    {masteredMin}m
                  </div>
                  <div className="text-[10px] text-zinc-400">of 112m Done</div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Sub-Tabs (Chapters Grid / Saved / Notes) */}
        <div className="grid grid-cols-3 gap-1 p-1 rounded-2xl bg-zinc-950 border border-white/10">
          <button
            type="button"
            onClick={() => setSubTab('chapters')}
            className={`py-2 rounded-xl text-xs font-bold transition ${
              subTab === 'chapters' ? 'bg-white text-black' : 'text-zinc-400 hover:text-white'
            }`}
          >
            14 Chapters
          </button>
          <button
            type="button"
            onClick={() => setSubTab('saved')}
            className={`py-2 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5 ${
              subTab === 'saved' ? 'bg-white text-black' : 'text-zinc-400 hover:text-white'
            }`}
          >
            <Bookmark className="w-3.5 h-3.5" />
            <span>Saved ({savedShorts.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setSubTab('notes')}
            className={`py-2 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5 ${
              subTab === 'notes' ? 'bg-white text-black' : 'text-zinc-400 hover:text-white'
            }`}
          >
            <NotebookPen className="w-3.5 h-3.5" />
            <span>Notes ({notedShorts.length})</span>
          </button>
        </div>

        {/* Sub-Tab Content */}
        {subTab === 'chapters' && (
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            {CHAPTERS.map((ch) => {
              const chShorts = getShortsForChapter(ch.id);
              const done = chShorts.filter((s) => state.understoodIds.includes(s.id)).length;
              const pct = Math.round((done / chShorts.length) * 100);
              const firstTodo = chShorts.find((s) => !state.understoodIds.includes(s.id)) ?? chShorts[0];

              return (
                <button
                  key={ch.id}
                  type="button"
                  onClick={() => onOpenShort(firstTodo.id)}
                  className="text-left p-3.5 rounded-2xl bg-zinc-950 border border-white/10 hover:border-white/25 transition space-y-2.5"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xl">{ch.emoji}</span>
                    {pct === 100 ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                    ) : (
                      <span className="font-mono text-[11px] text-zinc-400">
                        {done}/{chShorts.length}
                      </span>
                    )}
                  </div>
                  <div>
                    <div className="text-[10px] text-zinc-500 font-semibold">Chapter {ch.id}</div>
                    <div className="text-xs font-bold text-white line-clamp-1">{ch.title}</div>
                  </div>
                  <div className="h-1.5 bg-zinc-900 rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{
                        width: `${pct}%`,
                        backgroundColor: pct === 100 ? '#10b981' : ch.accent,
                      }}
                    />
                  </div>
                </button>
              );
            })}
          </div>
        )}

        {subTab === 'saved' && (
          <div className="space-y-2.5">
            {savedShorts.length === 0 ? (
              <div className="rounded-2xl border border-white/10 bg-zinc-950 p-8 text-center text-xs text-zinc-400">
                No saved shorts yet. Tap the Bookmark icon on any Reel to build your review queue.
              </div>
            ) : (
              savedShorts.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => onOpenShort(s.id)}
                  className="w-full text-left p-3.5 rounded-2xl bg-zinc-950 border border-white/10 hover:border-amber-400/40 transition flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="text-[11px] text-zinc-400">
                      {CHAPTER_MAP[s.chapterId].emoji} Ch {s.chapterId} · Short #{s.id} ·{' '}
                      {formatDuration(s.endSec - s.startSec)}
                    </div>
                    <div className="text-sm font-bold text-white truncate">{s.title}</div>
                  </div>
                  <Play className="w-4 h-4 text-amber-400 shrink-0" />
                </button>
              ))
            )}
          </div>
        )}

        {subTab === 'notes' && (
          <div className="space-y-2.5">
            {notedShorts.length === 0 ? (
              <div className="rounded-2xl border border-white/10 bg-zinc-950 p-8 text-center text-xs text-zinc-400">
                You haven’t written any notes yet. Open the Transcript tab on any Reel to jot down reminders in your own words.
              </div>
            ) : (
              notedShorts.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => onOpenShort(s.id)}
                  className="w-full text-left p-4 rounded-2xl bg-zinc-950 border border-white/10 hover:border-white/25 transition space-y-1.5"
                >
                  <div className="flex items-center justify-between text-[11px] text-zinc-400">
                    <span>
                      {CHAPTER_MAP[s.chapterId].emoji} Short #{s.id} · {s.title}
                    </span>
                    <Play className="w-3.5 h-3.5 text-zinc-400" />
                  </div>
                  <p className="text-xs text-zinc-200 whitespace-pre-wrap leading-relaxed">
                    {state.notes[s.id]}
                  </p>
                </button>
              ))
            )}
          </div>
        )}

        {/* Preferences & Backup */}
        <div className="rounded-3xl border border-white/10 bg-zinc-950 p-5 space-y-4">
          <h2 className="text-xs font-bold uppercase tracking-wider text-zinc-400">
            Learning Preferences & Backup
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="p-3 rounded-2xl bg-zinc-900/70 border border-white/5 space-y-2">
              <div className="text-xs font-semibold text-white">Audio Track</div>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => onAudioModeChange('original')}
                  className={`py-1.5 rounded-lg text-xs font-semibold transition ${
                    state.audioMode === 'original'
                      ? 'bg-white text-black'
                      : 'bg-zinc-800 text-zinc-300'
                  }`}
                >
                  Original (SFX)
                </button>
                <button
                  type="button"
                  onClick={() => onAudioModeChange('no-sfx')}
                  className={`py-1.5 rounded-lg text-xs font-semibold transition ${
                    state.audioMode === 'no-sfx'
                      ? 'bg-sky-400 text-black'
                      : 'bg-zinc-800 text-zinc-300'
                  }`}
                >
                  Clean (No SFX)
                </button>
              </div>
            </div>

            <div className="p-3 rounded-2xl bg-zinc-900/70 border border-white/5 space-y-2">
              <div className="text-xs font-semibold text-white">When a Short Ends</div>
              <div className="grid grid-cols-3 gap-1">
                {(
                  [
                    ['pause-quiz', 'Check'],
                    ['auto-next', 'Auto'],
                    ['loop', 'Loop'],
                  ] as [EndBehavior, string][]
                ).map(([mode, label]) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => onEndBehaviorChange(mode)}
                    className={`py-1.5 rounded-lg text-xs font-semibold transition ${
                      state.endBehavior === mode
                        ? 'bg-white text-black'
                        : 'bg-zinc-800 text-zinc-300'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-white/10">
            <button
              type="button"
              onClick={handleExport}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-white/10 text-xs font-semibold text-zinc-200 transition"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export Progress</span>
            </button>

            <label className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-white/10 text-xs font-semibold text-zinc-200 transition cursor-pointer">
              <Upload className="w-3.5 h-3.5" />
              <span>Import Backup</span>
              <input
                type="file"
                accept="application/json"
                onChange={handleImportFile}
                className="hidden"
              />
            </label>

            {!confirmReset ? (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/25 text-xs font-semibold text-rose-300 transition ml-auto"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset Progress</span>
              </button>
            ) : (
              <div className="flex items-center gap-1.5 ml-auto">
                <button
                  type="button"
                  onClick={() => {
                    onResetProgress();
                    setConfirmReset(false);
                  }}
                  className="px-3 py-2 rounded-xl bg-rose-500 text-white text-xs font-bold"
                >
                  Confirm Reset
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="px-3 py-2 rounded-xl bg-zinc-800 text-zinc-300 text-xs"
                >
                  Cancel
                </button>
              </div>
            )}
          </div>

          {importFeedback && (
            <div className="text-xs text-emerald-400 font-medium">{importFeedback}</div>
          )}

          {/* Attribution Footer */}
          <div className="pt-3 border-t border-white/10 flex flex-wrap items-center justify-between gap-2 text-[11px] text-zinc-500">
            <span>
              Video credit: {COURSE_META.creator} — "{COURSE_META.title}"
            </span>
            <a
              href={COURSE_META.sourceUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-amber-400 hover:underline"
            >
              <span>Watch original on YouTube</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
