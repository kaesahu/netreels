import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Bookmark,
  Brain,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Lightbulb,
  MessageSquareText,
  Pause,
  Play,
  Repeat,
  RotateCcw,
  SkipForward,
  Sparkles,
  Volume2,
  X,
} from 'lucide-react';
import { CHAPTER_MAP, SHORTS, formatDuration, getShortsForChapter } from '../data/shorts';
import type { AudioMode, EndBehavior, LearningShort } from '../data/types';
import { StoriesBar } from './StoriesBar';
import {
  StudyCompanionContent,
  type CompanionTab,
} from './StudyCompanionContent';
import {
  YouTubeSegmentPlayer,
  type YouTubeSegmentPlayerHandle,
} from './YouTubeSegmentPlayer';

interface Props {
  activeShort: LearningShort;
  understoodIds: number[];
  savedIds: number[];
  quizAnswers: Record<number, number>;
  notes: Record<number, string>;
  audioMode: AudioMode;
  endBehavior: EndBehavior;
  playbackRate: number;
  onSelectShort: (id: number) => void;
  onMarkWatched: (id: number) => void;
  onToggleUnderstood: (id: number) => void;
  onMarkUnderstood: (id: number) => void;
  onToggleSaved: (id: number) => void;
  onAnswerQuiz: (shortId: number, optionIdx: number, isCorrect: boolean) => void;
  onNoteChange: (shortId: number, text: string) => void;
  onAudioModeChange: (mode: AudioMode) => void;
  onEndBehaviorChange: (behavior: EndBehavior) => void;
  onPlaybackRateChange: (rate: number) => void;
  onSearchTerm: (term: string) => void;
}

const SPEED_OPTIONS = [1, 1.25, 1.5, 1.75, 2];

export function ReelsView({
  activeShort,
  understoodIds,
  savedIds,
  quizAnswers,
  notes,
  audioMode,
  endBehavior,
  playbackRate,
  onSelectShort,
  onMarkWatched,
  onToggleUnderstood,
  onMarkUnderstood,
  onToggleSaved,
  onAnswerQuiz,
  onNoteChange,
  onAudioModeChange,
  onEndBehaviorChange,
  onPlaybackRateChange,
  onSearchTerm,
}: Props) {
  const playerRef = useRef<YouTubeSegmentPlayerHandle | null>(null);
  const touchStartYRef = useRef<number | null>(null);
  const wheelLockRef = useRef<number>(0);

  const [globalTimeSec, setGlobalTimeSec] = useState(activeShort.startSec);
  const [localTimeSec, setLocalTimeSec] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [companionTab, setCompanionTab] = useState<CompanionTab>('takeaways');
  const [showEndBanner, setShowEndBanner] = useState(false);
  const [popHeart, setPopHeart] = useState(false);

  const chapter = CHAPTER_MAP[activeShort.chapterId];
  const durationSec = activeShort.endSec - activeShort.startSec;
  const progressPct = durationSec > 0 ? Math.min(100, (localTimeSec / durationSec) * 100) : 0;
  const isUnderstood = understoodIds.includes(activeShort.id);
  const isSaved = savedIds.includes(activeShort.id);
  const quizSelection = quizAnswers[activeShort.id];
  const quizAced = quizSelection === activeShort.checkQuestion.correctIndex;

  useEffect(() => {
    setGlobalTimeSec(activeShort.startSec);
    setLocalTimeSec(0);
    setShowEndBanner(false);
  }, [activeShort.id, activeShort.startSec]);

  const goNext = useCallback(() => {
    if (activeShort.id < SHORTS.length) {
      setShowEndBanner(false);
      onSelectShort(activeShort.id + 1);
    }
  }, [activeShort.id, onSelectShort]);

  const goPrev = useCallback(() => {
    if (activeShort.id > 1) {
      setShowEndBanner(false);
      onSelectShort(activeShort.id - 1);
    }
  }, [activeShort.id, onSelectShort]);

  const handleSelectChapter = useCallback(
    (chapterId: number) => {
      const chShorts = getShortsForChapter(chapterId);
      if (!chShorts.length) return;
      const firstUnmastered = chShorts.find((s) => !understoodIds.includes(s.id));
      onSelectShort((firstUnmastered ?? chShorts[0]).id);
    },
    [onSelectShort, understoodIds]
  );

  const handleSegmentEnd = useCallback(() => {
    onMarkWatched(activeShort.id);
    if (endBehavior === 'auto-next') {
      if (activeShort.id < SHORTS.length) {
        onSelectShort(activeShort.id + 1);
      } else {
        setShowEndBanner(true);
      }
    } else if (endBehavior === 'pause-quiz') {
      setShowEndBanner(true);
    }
  }, [activeShort.id, endBehavior, onMarkWatched, onSelectShort]);

  const handleDoubleTap = useCallback(() => {
    onMarkUnderstood(activeShort.id);
    setPopHeart(true);
    window.setTimeout(() => setPopHeart(false), 650);
  }, [activeShort.id, onMarkUnderstood]);

  const openDrawerTo = (tab: CompanionTab) => {
    setCompanionTab(tab);
    setDrawerOpen(true);
  };

  // Keyboard shortcuts for snappy desktop Reels navigation
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;

      if (e.key === 'ArrowDown' || e.key.toLowerCase() === 'j') {
        e.preventDefault();
        goNext();
      } else if (e.key === 'ArrowUp' || e.key.toLowerCase() === 'k') {
        e.preventDefault();
        goPrev();
      } else if (e.key === ' ') {
        e.preventDefault();
        playerRef.current?.togglePlay();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        playerRef.current?.nudge(-5);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        playerRef.current?.nudge(5);
      } else if (e.key.toLowerCase() === 'r') {
        playerRef.current?.replay();
        setShowEndBanner(false);
      } else if (e.key.toLowerCase() === 'g') {
        onToggleUnderstood(activeShort.id);
      } else if (e.key.toLowerCase() === 's') {
        onToggleSaved(activeShort.id);
      } else if (e.key.toLowerCase() === 'q') {
        setCompanionTab('quiz');
        if (window.innerWidth < 1024) setDrawerOpen(true);
      } else if (e.key.toLowerCase() === 'n') {
        setCompanionTab('takeaways');
        if (window.innerWidth < 1024) setDrawerOpen(true);
      } else if (e.key === 'Escape') {
        setDrawerOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeShort.id, goNext, goPrev, onToggleSaved, onToggleUnderstood]);

  const handleTouchStart = (e: React.TouchEvent) => {
    if (drawerOpen) return;
    touchStartYRef.current = e.touches[0].clientY;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (drawerOpen || touchStartYRef.current === null) return;
    const deltaY = touchStartYRef.current - e.changedTouches[0].clientY;
    touchStartYRef.current = null;
    if (deltaY > 65) {
      goNext();
    } else if (deltaY < -65) {
      goPrev();
    }
  };

  const handleWheel = (e: React.WheelEvent) => {
    if (drawerOpen) return;
    const now = Date.now();
    if (now - wheelLockRef.current < 550) return;
    if (e.deltaY > 55) {
      wheelLockRef.current = now;
      goNext();
    } else if (e.deltaY < -55) {
      wheelLockRef.current = now;
      goPrev();
    }
  };

  const handleScrub = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    playerRef.current?.seekLocal(ratio * durationSec);
    setShowEndBanner(false);
  };

  const cycleSpeed = () => {
    const idx = SPEED_OPTIONS.indexOf(playbackRate);
    const next = SPEED_OPTIONS[(idx + 1) % SPEED_OPTIONS.length];
    onPlaybackRateChange(next);
  };

  const cycleEndMode = () => {
    const order: EndBehavior[] = ['pause-quiz', 'auto-next', 'loop'];
    const next = order[(order.indexOf(endBehavior) + 1) % order.length];
    onEndBehaviorChange(next);
  };

  const endModeLabel =
    endBehavior === 'pause-quiz'
      ? 'Check'
      : endBehavior === 'auto-next'
      ? 'Auto'
      : 'Loop';

  return (
    <div className="flex flex-col h-full min-h-0 bg-black">
      {/* Top Instagram Stories Bar (14 Chapters) */}
      <StoriesBar
        activeChapterId={activeShort.chapterId}
        understoodIds={understoodIds}
        onSelectChapter={handleSelectChapter}
      />

      {/* Main Reels Workspace */}
      <div className="flex-1 min-h-0 flex items-stretch justify-center gap-5 px-2 sm:px-4 py-2 sm:py-3 overflow-hidden max-w-6xl w-full mx-auto">
        {/* Center Instagram Reel Card */}
        <div
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
          onWheel={handleWheel}
          className="relative flex-1 max-w-[440px] h-full min-h-0 rounded-2xl sm:rounded-3xl overflow-hidden border border-white/10 bg-zinc-950 flex flex-col shadow-[0_0_60px_-15px_rgba(245,158,11,0.18)]"
          style={{
            backgroundImage: `radial-gradient(circle at 50% 18%, ${chapter.accent}22 0%, rgba(9,9,11,0.96) 58%, #000000 100%)`,
          }}
        >
          {/* Double-Tap Mastery Pop */}
          {popHeart && (
            <div className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center">
              <div className="animate-heart-pop bg-emerald-500/90 text-black rounded-full p-5 shadow-2xl">
                <CheckCircle2 className="w-12 h-12 stroke-[2.5]" />
              </div>
            </div>
          )}

          {/* Top Reel Header Bar */}
          <div className="px-3.5 pt-3 pb-2 flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-2 min-w-0">
              <span
                className="w-7 h-7 rounded-full flex items-center justify-center text-sm shrink-0 border border-white/15"
                style={{ backgroundColor: `${chapter.accent}25` }}
              >
                {chapter.emoji}
              </span>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="text-xs font-bold text-white truncate">
                    Ch {chapter.id} · {chapter.shortTitle}
                  </span>
                  <span className="px-1.5 py-0.5 rounded-md bg-white/10 text-[10px] font-mono text-zinc-200 shrink-0">
                    {activeShort.id}/{SHORTS.length}
                  </span>
                </div>
                <div className="text-[10px] text-zinc-400 truncate">{chapter.part}</div>
              </div>
            </div>

            {/* Micro Controls: SFX Toggle, Speed, End Mode */}
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() =>
                  onAudioModeChange(audioMode === 'original' ? 'no-sfx' : 'original')
                }
                title={
                  audioMode === 'original'
                    ? 'Using Original Audio (with SFX). Click for No-SFX Clean Audio.'
                    : 'Using No-SFX Clean Audio. Click for Original Audio.'
                }
                className={`px-2 py-1 rounded-full text-[10px] font-semibold border transition flex items-center gap-1 ${
                  audioMode === 'no-sfx'
                    ? 'bg-sky-500/20 border-sky-400/40 text-sky-300'
                    : 'bg-white/5 border-white/10 text-zinc-300 hover:bg-white/10'
                }`}
              >
                <Volume2 className="w-3 h-3" />
                <span>{audioMode === 'original' ? 'SFX' : 'Clean'}</span>
              </button>

              <button
                type="button"
                onClick={cycleSpeed}
                title="Change playback speed"
                className="px-2 py-1 rounded-full text-[10px] font-mono font-bold bg-white/5 hover:bg-white/10 border border-white/10 text-zinc-200 transition"
              >
                {playbackRate}×
              </button>

              <button
                type="button"
                onClick={cycleEndMode}
                title="What happens when a short ends: Check (pause for quiz) / Auto (next short) / Loop"
                className={`px-2 py-1 rounded-full text-[10px] font-semibold border transition flex items-center gap-1 ${
                  endBehavior === 'loop'
                    ? 'bg-amber-500/20 border-amber-400/40 text-amber-300'
                    : endBehavior === 'auto-next'
                    ? 'bg-emerald-500/20 border-emerald-400/40 text-emerald-300'
                    : 'bg-violet-500/20 border-violet-400/40 text-violet-300'
                }`}
              >
                {endBehavior === 'loop' ? (
                  <Repeat className="w-3 h-3" />
                ) : endBehavior === 'auto-next' ? (
                  <SkipForward className="w-3 h-3" />
                ) : (
                  <Sparkles className="w-3 h-3" />
                )}
                <span>{endModeLabel}</span>
              </button>
            </div>
          </div>

          {/* Video Frame + Scrubber */}
          <div className="px-3 shrink-0">
            <YouTubeSegmentPlayer
              ref={playerRef}
              short={activeShort}
              audioMode={audioMode}
              playbackRate={playbackRate}
              autoLoop={endBehavior === 'loop'}
              hideIframe={drawerOpen}
              onTimeUpdate={(g, l) => {
                setGlobalTimeSec(g);
                setLocalTimeSec(l);
              }}
              onPlayStateChange={setIsPlaying}
              onSegmentEnd={handleSegmentEnd}
              onDoubleTap={handleDoubleTap}
            />

            {/* Short-Local Reels Progress Scrubber */}
            <div className="mt-2 flex items-center gap-2">
              <button
                type="button"
                onClick={() => playerRef.current?.togglePlay()}
                aria-label={isPlaying ? 'Pause' : 'Play'}
                className="p-1.5 rounded-full bg-white/10 hover:bg-white/20 text-white transition"
              >
                {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5 fill-white" />}
              </button>

              <button
                type="button"
                onClick={() => {
                  playerRef.current?.replay();
                  setShowEndBanner(false);
                }}
                aria-label="Replay short"
                title="Replay short (R)"
                className="p-1.5 rounded-full bg-white/5 hover:bg-white/15 text-zinc-300 transition"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>

              <div
                onClick={handleScrub}
                className="flex-1 py-2 cursor-pointer group"
                title="Click to seek within this short"
              >
                <div className="h-1.5 bg-white/15 rounded-full overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-150"
                    style={{
                      width: `${progressPct}%`,
                      background: `linear-gradient(90deg, ${chapter.accent}, #f43f5e)`,
                    }}
                  />
                </div>
              </div>

              <span className="font-mono text-[11px] text-zinc-300 shrink-0 tabular-nums">
                {formatDuration(localTimeSec)} / {formatDuration(durationSec)}
              </span>
            </div>
          </div>

          {/* Lower Reel Body: Concept Details (left) + Instagram Action Rail (right) */}
          <div className="flex-1 min-h-0 flex gap-2.5 px-3.5 pt-1.5 pb-1 overflow-hidden">
            {/* Left info column */}
            <div className="flex-1 min-w-0 overflow-y-auto no-scrollbar space-y-2 pr-1 pb-2">
              <div>
                <h2 className="text-[15px] sm:text-base font-extrabold text-white leading-snug">
                  {activeShort.title}
                </h2>
                <p className="text-xs text-zinc-300/90 mt-1 leading-relaxed">
                  {activeShort.hook}
                </p>
              </div>

              {/* Mental Model Pill */}
              <div className="rounded-xl p-2.5 bg-white/[0.05] border border-white/10">
                <div className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-amber-400 mb-0.5">
                  <Lightbulb className="w-3 h-3" />
                  <span>Think of it like</span>
                </div>
                <p className="text-[12px] text-zinc-200 leading-relaxed">
                  {activeShort.mentalModel}
                </p>
              </div>

              {/* Concept Tags */}
              <div className="flex flex-wrap gap-1">
                {activeShort.terms.slice(0, 5).map((term) => (
                  <button
                    key={term}
                    type="button"
                    onClick={() => onSearchTerm(term)}
                    className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-white/[0.06] hover:bg-white/15 border border-white/10 text-zinc-300 transition"
                  >
                    #{term}
                  </button>
                ))}
              </div>

              {/* Segment Completion Prompt */}
              {showEndBanner && (
                <div className="rounded-xl p-2.5 bg-gradient-to-r from-violet-600/30 to-amber-500/20 border border-violet-400/40 space-y-2">
                  <div className="text-xs font-bold text-white flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                    <span>Short #{activeShort.id} done! Lock it in:</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setCompanionTab('quiz');
                        if (window.innerWidth < 1024) setDrawerOpen(true);
                      }}
                      className="flex-1 py-1.5 px-2.5 rounded-lg bg-white text-black text-xs font-bold hover:bg-zinc-200 transition"
                    >
                      Take 1-Q Check
                    </button>
                    {activeShort.id < SHORTS.length && (
                      <button
                        type="button"
                        onClick={goNext}
                        className="py-1.5 px-3 rounded-lg bg-white/15 hover:bg-white/25 text-white text-xs font-semibold transition"
                      >
                        Next ↓
                      </button>
                    )}
                  </div>
                </div>
              )}

              {/* Mobile Quick-Open Pills (hidden on lg where companion panel is visible) */}
              <div className="flex items-center gap-1.5 pt-0.5 lg:hidden">
                <button
                  type="button"
                  onClick={() => openDrawerTo('takeaways')}
                  className="flex-1 py-1.5 px-2 rounded-lg bg-white/10 hover:bg-white/15 text-[11px] font-semibold text-white transition"
                >
                  {activeShort.keyPoints.length} Key Points
                </button>
                <button
                  type="button"
                  onClick={() => openDrawerTo('quiz')}
                  className={`flex-1 py-1.5 px-2 rounded-lg text-[11px] font-semibold transition ${
                    quizAced
                      ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                      : 'bg-violet-500/25 text-violet-200 border border-violet-400/30'
                  }`}
                >
                  {quizAced ? 'Quiz Aced ✓' : '1-Q Check'}
                </button>
              </div>
            </div>

            {/* Right-Side Instagram Reels Action Rail (compact, never clips) */}
            <div className="flex flex-col items-center justify-center gap-1.5 shrink-0">
              {/* Got It (Mastered) */}
              <button
                type="button"
                onClick={() => onToggleUnderstood(activeShort.id)}
                title="Mark Understood (G) — or double-tap video"
                className="flex flex-col items-center gap-0.5 group"
              >
                <div
                  className={`w-8 h-8 rounded-full flex items-center justify-center transition ${
                    isUnderstood
                      ? 'bg-emerald-500 text-black shadow-lg shadow-emerald-500/30'
                      : 'bg-white/10 hover:bg-white/20 text-white'
                  }`}
                >
                  <CheckCircle2 className="w-4 h-4" />
                </div>
                <span className="text-[9.5px] font-medium text-zinc-300 leading-none">
                  {isUnderstood ? 'Got It' : 'Learn'}
                </span>
              </button>

              {/* Takeaways / Comments-style Drawer */}
              <button
                type="button"
                onClick={() => {
                  setCompanionTab('takeaways');
                  if (window.innerWidth < 1024) setDrawerOpen(true);
                }}
                title="Key Points & Transcript (N)"
                className="flex flex-col items-center gap-0.5"
              >
                <div className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition relative">
                  <MessageSquareText className="w-4 h-4" />
                  <span className="absolute -top-1 -right-1 px-1 min-w-[14px] h-[14px] rounded-full bg-amber-400 text-black text-[8.5px] font-bold flex items-center justify-center">
                    {activeShort.keyPoints.length}
                  </span>
                </div>
                <span className="text-[9.5px] font-medium text-zinc-300 leading-none">Points</span>
              </button>

              {/* 1-Question Check */}
              <button
                type="button"
                onClick={() => {
                  setCompanionTab('quiz');
                  if (window.innerWidth < 1024) setDrawerOpen(true);
                }}
                title="Quick 1-Question Check (Q)"
                className="flex flex-col items-center gap-0.5"
              >
                <div
                  className={`w-8 h-8 rounded-full flex items-center justify-center transition ${
                    quizAced
                      ? 'bg-violet-500 text-white shadow-lg shadow-violet-500/30'
                      : 'bg-white/10 hover:bg-white/20 text-white'
                  }`}
                >
                  <Brain className="w-4 h-4" />
                </div>
                <span className="text-[9.5px] font-medium text-zinc-300 leading-none">
                  {quizAced ? 'Aced' : 'Quiz'}
                </span>
              </button>

              {/* Save / Bookmark */}
              <button
                type="button"
                onClick={() => onToggleSaved(activeShort.id)}
                title="Save for Review (S)"
                className="flex flex-col items-center gap-0.5"
              >
                <div
                  className={`w-8 h-8 rounded-full flex items-center justify-center transition ${
                    isSaved
                      ? 'bg-amber-400 text-black'
                      : 'bg-white/10 hover:bg-white/20 text-white'
                  }`}
                >
                  <Bookmark className={`w-4 h-4 ${isSaved ? 'fill-black' : ''}`} />
                </div>
                <span className="text-[9.5px] font-medium text-zinc-300 leading-none">
                  {isSaved ? 'Saved' : 'Save'}
                </span>
              </button>
            </div>
          </div>

          {/* Crisp Prev / Next Reel Navigation Footer */}
          <div className="px-3.5 py-2 border-t border-white/10 bg-black/50 flex items-center justify-between gap-2 shrink-0">
            <button
              type="button"
              onClick={goPrev}
              disabled={activeShort.id === 1}
              aria-label="Previous Short"
              title="Previous Short (↑)"
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white/[0.07] hover:bg-white/15 disabled:opacity-25 text-xs font-semibold text-zinc-200 transition"
            >
              <ChevronUp className="w-4 h-4" />
              <span>Prev</span>
            </button>

            <span className="text-[11px] text-zinc-400 font-medium truncate">
              Swipe or tap · Short <span className="font-mono text-white font-bold">#{activeShort.id}</span> of {SHORTS.length}
            </span>

            <button
              type="button"
              onClick={goNext}
              disabled={activeShort.id === SHORTS.length}
              aria-label="Next Short"
              title="Next Short (↓)"
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white text-black hover:bg-zinc-200 disabled:opacity-25 text-xs font-bold transition"
            >
              <span>Next</span>
              <ChevronDown className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Mobile Slide-Up Drawer rendered as fixed top-level overlay (never obscured by iframe) */}
        {drawerOpen && (
          <div className="fixed inset-0 z-50 flex flex-col justify-end bg-black/75 backdrop-blur-sm lg:hidden">
            <div className="flex-1" onClick={() => setDrawerOpen(false)} />
            <div className="h-[78dvh] max-w-lg w-full mx-auto bg-zinc-950 border-t border-white/15 rounded-t-3xl flex flex-col overflow-hidden animate-slide-up shadow-2xl">
              <div className="flex items-center justify-between px-4 py-3 border-b border-white/10 shrink-0">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="text-xs font-bold text-amber-400 font-mono">
                    #{activeShort.id}
                  </span>
                  <span className="text-sm font-bold text-white truncate">
                    {activeShort.title}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  aria-label="Close drawer"
                  className="p-1.5 rounded-full bg-white/10 text-zinc-300 hover:text-white"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="flex-1 min-h-0">
                <StudyCompanionContent
                  short={activeShort}
                  activeTab={companionTab}
                  onTabChange={setCompanionTab}
                  globalTimeSec={globalTimeSec}
                  selectedQuizOption={quizSelection}
                  onAnswerQuiz={(idx) =>
                    onAnswerQuiz(
                      activeShort.id,
                      idx,
                      idx === activeShort.checkQuestion.correctIndex
                    )
                  }
                  note={notes[activeShort.id] ?? ''}
                  onNoteChange={(txt) => onNoteChange(activeShort.id, txt)}
                  understoodIds={understoodIds}
                  onSeekToGlobal={(sec) => {
                    playerRef.current?.seekToGlobal(sec);
                    setDrawerOpen(false);
                  }}
                  onSelectShort={(id) => {
                    onSelectShort(id);
                    setDrawerOpen(false);
                  }}
                  onSearchTerm={(term) => {
                    setDrawerOpen(false);
                    onSearchTerm(term);
                  }}
                  onNextShort={() => {
                    setDrawerOpen(false);
                    goNext();
                  }}
                />
              </div>
            </div>
          </div>
        )}

        {/* Desktop Side Study Companion Panel (always visible on lg+) */}
        <aside className="hidden lg:flex flex-col w-[420px] xl:w-[460px] h-full min-h-0 rounded-3xl border border-white/10 bg-zinc-950/95 overflow-hidden">
          <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between shrink-0 bg-zinc-900/50">
            <div className="min-w-0">
              <div className="text-[11px] font-bold uppercase tracking-wider text-amber-400">
                Deep Understanding Companion
              </div>
              <div className="text-xs text-zinc-400 truncate">
                Swipe or press ↑ / ↓ for shorts · Space to play/pause
              </div>
            </div>
            <span className="px-2 py-1 rounded-full bg-white/5 border border-white/10 font-mono text-[11px] text-zinc-300 shrink-0">
              {understoodIds.length}/65
            </span>
          </div>
          <div className="flex-1 min-h-0">
            <StudyCompanionContent
              short={activeShort}
              activeTab={companionTab}
              onTabChange={setCompanionTab}
              globalTimeSec={globalTimeSec}
              selectedQuizOption={quizSelection}
              onAnswerQuiz={(idx) =>
                onAnswerQuiz(
                  activeShort.id,
                  idx,
                  idx === activeShort.checkQuestion.correctIndex
                )
              }
              note={notes[activeShort.id] ?? ''}
              onNoteChange={(txt) => onNoteChange(activeShort.id, txt)}
              understoodIds={understoodIds}
              onSeekToGlobal={(sec) => playerRef.current?.seekToGlobal(sec)}
              onSelectShort={onSelectShort}
              onSearchTerm={onSearchTerm}
              onNextShort={goNext}
            />
          </div>
        </aside>
      </div>
    </div>
  );
}
