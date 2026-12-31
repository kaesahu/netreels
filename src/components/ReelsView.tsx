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
import { CHAPTER_MAP, SHORTS, formatDuration, getShortById, getShortsForChapter } from '../data/shorts';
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
  const infoScrollRef = useRef<HTMLDivElement | null>(null);
  const scrubberRef = useRef<HTMLDivElement | null>(null);
  const touchStartRef = useRef<{ x: number; y: number; inScrollable: boolean } | null>(null);
  const drawerTouchYRef = useRef<number | null>(null);
  const wheelLockRef = useRef<number>(0);

  const [globalTimeSec, setGlobalTimeSec] = useState(activeShort.startSec);
  const [localTimeSec, setLocalTimeSec] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isScrubbing, setIsScrubbing] = useState(false);
  const [dragOffsetY, setDragOffsetY] = useState(0);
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

  const nextShortPreview = activeShort.id < SHORTS.length ? getShortById(activeShort.id + 1) : null;
  const prevShortPreview = activeShort.id > 1 ? getShortById(activeShort.id - 1) : null;

  useEffect(() => {
    setGlobalTimeSec(activeShort.startSec);
    setLocalTimeSec(0);
    setShowEndBanner(false);
    setDragOffsetY(0);
    if (infoScrollRef.current) infoScrollRef.current.scrollTop = 0;
  }, [activeShort.id, activeShort.startSec]);

  const goNext = useCallback(() => {
    if (activeShort.id < SHORTS.length) {
      const target = getShortById(activeShort.id + 1);
      setShowEndBanner(false);
      playerRef.current?.primeGesturePlay(target.startSec);
      onSelectShort(target.id);
    }
  }, [activeShort.id, onSelectShort]);

  const goPrev = useCallback(() => {
    if (activeShort.id > 1) {
      const target = getShortById(activeShort.id - 1);
      setShowEndBanner(false);
      playerRef.current?.primeGesturePlay(target.startSec);
      onSelectShort(target.id);
    }
  }, [activeShort.id, onSelectShort]);

  const handleSelectChapter = useCallback(
    (chapterId: number) => {
      const chShorts = getShortsForChapter(chapterId);
      if (!chShorts.length) return;
      const firstUnmastered = chShorts.find((s) => !understoodIds.includes(s.id));
      const target = firstUnmastered ?? chShorts[0];
      playerRef.current?.primeGesturePlay(target.startSec);
      onSelectShort(target.id);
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

  // Keyboard shortcuts for desktop Reels navigation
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

  // Smart mobile vertical swipe with live rubber-band drag feedback
  const handleTouchStart = (e: React.TouchEvent) => {
    if (drawerOpen || isScrubbing) return;
    const t = e.touches[0];
    const scrollEl = infoScrollRef.current;
    const targetNode = e.target as Node | null;
    const insideScroll = Boolean(scrollEl && targetNode && scrollEl.contains(targetNode));
    const canInnerScroll =
      insideScroll && scrollEl ? scrollEl.scrollHeight > scrollEl.clientHeight + 6 : false;

    touchStartRef.current = {
      x: t.clientX,
      y: t.clientY,
      inScrollable: canInnerScroll,
    };
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (drawerOpen || isScrubbing || !touchStartRef.current) return;
    const t = e.touches[0];
    const dx = t.clientX - touchStartRef.current.x;
    const dy = t.clientY - touchStartRef.current.y;

    // Ignore horizontal gestures
    if (Math.abs(dx) > Math.abs(dy) && Math.abs(dragOffsetY) < 10) return;

    // If user is scrolling inside the text area, only engage Reel swipe at top/bottom bounds
    if (touchStartRef.current.inScrollable && infoScrollRef.current) {
      const el = infoScrollRef.current;
      const atTop = el.scrollTop <= 2;
      const atBottom = el.scrollTop + el.clientHeight >= el.scrollHeight - 2;
      if ((dy < 0 && !atBottom) || (dy > 0 && !atTop)) {
        return;
      }
    }

    // Dampen rubber-band offset
    const maxDrag = 72;
    const damped = Math.max(-maxDrag, Math.min(maxDrag, dy * 0.45));
    // Add extra resistance at first/last short
    if ((damped > 0 && !prevShortPreview) || (damped < 0 && !nextShortPreview)) {
      setDragOffsetY(damped * 0.35);
    } else {
      setDragOffsetY(damped);
    }
  };

  const handleTouchEnd = () => {
    if (drawerOpen || !touchStartRef.current) return;
    const finalOffset = dragOffsetY;
    touchStartRef.current = null;
    setDragOffsetY(0);

    if (finalOffset <= -26 && nextShortPreview) {
      goNext();
    } else if (finalOffset >= 26 && prevShortPreview) {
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

  // Pointer-event scrubbing for smooth thumb dragging on phone + mouse dragging on desktop
  const scrubAtClientX = (clientX: number) => {
    const el = scrubberRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    const localTarget = ratio * durationSec;
    setLocalTimeSec(localTarget);
    playerRef.current?.seekLocal(localTarget);
    setShowEndBanner(false);
  };

  const handleScrubPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    setIsScrubbing(true);
    scrubAtClientX(e.clientX);
  };

  const handleScrubPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isScrubbing) return;
    e.stopPropagation();
    scrubAtClientX(e.clientX);
  };

  const handleScrubPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isScrubbing) return;
    e.stopPropagation();
    setIsScrubbing(false);
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }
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

      {/* Main Reels Workspace: Full-bleed edge-to-edge on phones, framed card + companion on desktop */}
      <div className="flex-1 min-h-0 flex items-stretch justify-center gap-5 px-0 py-0 sm:px-4 sm:py-3 overflow-hidden max-w-6xl w-full mx-auto">
        {/* Center Instagram Reel Stage */}
        <div
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
          onWheel={handleWheel}
          className="relative flex-1 sm:max-w-[440px] h-full min-h-0 rounded-none border-0 sm:rounded-3xl sm:border sm:border-white/10 overflow-hidden bg-zinc-950 flex flex-col sm:shadow-[0_0_60px_-15px_rgba(245,158,11,0.18)]"
          style={{
            backgroundImage: `radial-gradient(circle at 50% 18%, ${chapter.accent}22 0%, rgba(9,9,11,0.97) 58%, #000000 100%)`,
          }}
        >
          {/* Live Swipe-Peek Indicators (Mobile Reels feedback) */}
          {dragOffsetY >= 14 && prevShortPreview && (
            <div className="pointer-events-none absolute top-2 left-1/2 -translate-x-1/2 z-30 px-3 py-1 rounded-full bg-black/85 border border-white/20 text-[11px] font-semibold text-zinc-100 shadow-xl whitespace-nowrap max-w-[90%] truncate">
              ↓ Prev #{prevShortPreview.id}: {prevShortPreview.title}
            </div>
          )}
          {dragOffsetY <= -14 && nextShortPreview && (
            <div className="pointer-events-none absolute bottom-14 left-1/2 -translate-x-1/2 z-30 px-3 py-1 rounded-full bg-black/85 border border-amber-400/40 text-[11px] font-semibold text-amber-200 shadow-xl whitespace-nowrap max-w-[90%] truncate">
              ↑ Next #{nextShortPreview.id}: {nextShortPreview.title}
            </div>
          )}

          {/* Animated inner container that gently follows thumb drag */}
          <div
            className="flex-1 min-h-0 flex flex-col will-change-transform"
            style={{
              transform: dragOffsetY !== 0 ? `translateY(${dragOffsetY}px)` : undefined,
              transition: dragOffsetY === 0 ? 'transform 180ms cubic-bezier(0.22, 1, 0.36, 1)' : 'none',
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

            {/* Compact Reel Header Bar */}
            <div className="px-3 sm:px-3.5 pt-2 sm:pt-3 pb-1.5 sm:pb-2 flex items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className="w-6 h-6 sm:w-7 sm:h-7 rounded-full flex items-center justify-center text-xs sm:text-sm shrink-0 border border-white/15"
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
                  <div className="hidden sm:block text-[10px] text-zinc-400 truncate">{chapter.part}</div>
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
                      ? 'Using Original Audio (with SFX). Tap for No-SFX Clean Audio.'
                      : 'Using No-SFX Clean Audio. Tap for Original Audio.'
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
                  title="End of short behavior: Check / Auto / Loop"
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

            {/* Full-Bleed Mobile Video Frame + Thumb-Draggable Scrubber */}
            <div className="px-0 sm:px-3 shrink-0">
              <YouTubeSegmentPlayer
                ref={playerRef}
                short={activeShort}
                audioMode={audioMode}
                playbackRate={playbackRate}
                autoLoop={endBehavior === 'loop'}
                hideIframe={drawerOpen}
                onTimeUpdate={(g, l) => {
                  setGlobalTimeSec(g);
                  if (!isScrubbing) setLocalTimeSec(l);
                }}
                onPlayStateChange={setIsPlaying}
                onSegmentEnd={handleSegmentEnd}
                onDoubleTap={handleDoubleTap}
              />

              {/* Short-Local Reels Progress Scrubber (Pointer-draggable on phone & mouse) */}
              <div className="px-3 sm:px-0 mt-1 sm:mt-2 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => playerRef.current?.togglePlay()}
                  aria-label={isPlaying ? 'Pause' : 'Play'}
                  className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition shrink-0"
                >
                  {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5 fill-white ml-0.5" />}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    playerRef.current?.replay();
                    setShowEndBanner(false);
                  }}
                  aria-label="Replay short"
                  title="Replay short (R)"
                  className="w-8 h-8 rounded-full bg-white/5 hover:bg-white/15 text-zinc-300 flex items-center justify-center transition shrink-0"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>

                <div
                  ref={scrubberRef}
                  onPointerDown={handleScrubPointerDown}
                  onPointerMove={handleScrubPointerMove}
                  onPointerUp={handleScrubPointerUp}
                  onPointerCancel={handleScrubPointerUp}
                  className="flex-1 py-2.5 cursor-pointer touch-none select-none"
                  title="Drag or tap to seek within this short"
                >
                  <div className="relative h-1.5 bg-white/15 rounded-full">
                    <div
                      className="h-full rounded-full transition-[width] duration-100"
                      style={{
                        width: `${progressPct}%`,
                        background: `linear-gradient(90deg, ${chapter.accent}, #f43f5e)`,
                      }}
                    />
                    {/* Tactile scrubber thumb */}
                    <div
                      className={`absolute top-1/2 -translate-y-1/2 -translate-x-1/2 rounded-full bg-white shadow transition-transform ${
                        isScrubbing ? 'w-4 h-4 scale-110' : 'w-3 h-3'
                      }`}
                      style={{ left: `${progressPct}%` }}
                    />
                  </div>
                </div>

                <span className="font-mono text-[11px] text-zinc-300 shrink-0 tabular-nums">
                  {formatDuration(localTimeSec)} / {formatDuration(durationSec)}
                </span>
              </div>
            </div>

            {/* Lower Reel Body: Concept Details (left) + Instagram Action Rail (right) */}
            <div className="flex-1 min-h-0 flex gap-2.5 px-3 sm:px-3.5 pt-1 pb-1 overflow-hidden">
              {/* Scrollable concept column */}
              <div
                ref={infoScrollRef}
                className="flex-1 min-w-0 overflow-y-auto no-scrollbar space-y-2 pr-1 pb-2"
              >
                <div>
                  <h2 className="text-[15px] sm:text-base font-extrabold text-white leading-snug">
                    {activeShort.title}
                  </h2>
                  <p className="text-[12px] text-zinc-300/90 mt-1 leading-relaxed">
                    {activeShort.hook}
                  </p>
                </div>

                {/* Mental Model Card */}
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
                        className="flex-1 py-2 px-2.5 rounded-lg bg-white text-black text-xs font-bold hover:bg-zinc-200 transition"
                      >
                        Take 1-Q Check
                      </button>
                      {activeShort.id < SHORTS.length && (
                        <button
                          type="button"
                          onClick={goNext}
                          className="py-2 px-3 rounded-lg bg-white/15 hover:bg-white/25 text-white text-xs font-semibold transition"
                        >
                          Next ↓
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* Right-Side Instagram Reels Action Rail (adapts compactly on short <=730px phones like iPhone SE) */}
              <div className="flex flex-col items-center justify-center gap-1.5 sm:gap-2 [@media(max-height:730px)]:gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => onToggleUnderstood(activeShort.id)}
                  title="Mark Understood (G) — or double-tap video"
                  className="flex flex-col items-center gap-0.5 group"
                >
                  <div
                    className={`w-9 h-9 sm:w-8 sm:h-8 [@media(max-height:730px)]:w-7 [@media(max-height:730px)]:h-7 rounded-full flex items-center justify-center transition ${
                      isUnderstood
                        ? 'bg-emerald-500 text-black shadow-lg shadow-emerald-500/30'
                        : 'bg-white/10 hover:bg-white/20 text-white'
                    }`}
                  >
                    <CheckCircle2 className="w-[18px] h-[18px] sm:w-4 sm:h-4 [@media(max-height:730px)]:w-3.5 [@media(max-height:730px)]:h-3.5" />
                  </div>
                  <span className="text-[9.5px] [@media(max-height:730px)]:text-[8.5px] font-medium text-zinc-300 leading-none">
                    {isUnderstood ? 'Got It' : 'Learn'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setCompanionTab('takeaways');
                    if (window.innerWidth < 1024) setDrawerOpen(true);
                  }}
                  title="Key Points & Transcript (N)"
                  className="flex flex-col items-center gap-0.5"
                >
                  <div className="w-9 h-9 sm:w-8 sm:h-8 [@media(max-height:730px)]:w-7 [@media(max-height:730px)]:h-7 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition relative">
                    <MessageSquareText className="w-[18px] h-[18px] sm:w-4 sm:h-4 [@media(max-height:730px)]:w-3.5 [@media(max-height:730px)]:h-3.5" />
                    <span className="absolute -top-1 -right-1 px-1 min-w-[14px] h-[14px] rounded-full bg-amber-400 text-black text-[8.5px] font-bold flex items-center justify-center">
                      {activeShort.keyPoints.length}
                    </span>
                  </div>
                  <span className="text-[9.5px] [@media(max-height:730px)]:text-[8.5px] font-medium text-zinc-300 leading-none">Points</span>
                </button>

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
                    className={`w-9 h-9 sm:w-8 sm:h-8 [@media(max-height:730px)]:w-7 [@media(max-height:730px)]:h-7 rounded-full flex items-center justify-center transition ${
                      quizAced
                        ? 'bg-violet-500 text-white shadow-lg shadow-violet-500/30'
                        : 'bg-white/10 hover:bg-white/20 text-white'
                    }`}
                  >
                    <Brain className="w-[18px] h-[18px] sm:w-4 sm:h-4 [@media(max-height:730px)]:w-3.5 [@media(max-height:730px)]:h-3.5" />
                  </div>
                  <span className="text-[9.5px] [@media(max-height:730px)]:text-[8.5px] font-medium text-zinc-300 leading-none">
                    {quizAced ? 'Aced' : 'Quiz'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => onToggleSaved(activeShort.id)}
                  title="Save for Review (S)"
                  className="flex flex-col items-center gap-0.5"
                >
                  <div
                    className={`w-9 h-9 sm:w-8 sm:h-8 [@media(max-height:730px)]:w-7 [@media(max-height:730px)]:h-7 rounded-full flex items-center justify-center transition ${
                      isSaved
                        ? 'bg-amber-400 text-black'
                        : 'bg-white/10 hover:bg-white/20 text-white'
                    }`}
                  >
                    <Bookmark className={`w-[18px] h-[18px] sm:w-4 sm:h-4 [@media(max-height:730px)]:w-3.5 [@media(max-height:730px)]:h-3.5 ${isSaved ? 'fill-black' : ''}`} />
                  </div>
                  <span className="text-[9.5px] [@media(max-height:730px)]:text-[8.5px] font-medium text-zinc-300 leading-none">
                    {isSaved ? 'Saved' : 'Save'}
                  </span>
                </button>
              </div>
            </div>

            {/* Unified Thumb-Friendly Reel Footer Bar */}
            <div className="px-3 py-1.5 sm:py-2 border-t border-white/10 bg-black/70 flex items-center justify-between gap-2 shrink-0">
              <button
                type="button"
                onClick={goPrev}
                disabled={activeShort.id === 1}
                aria-label="Previous Short"
                title="Previous Short (↑)"
                className="flex items-center justify-center gap-1 min-h-[36px] px-2.5 rounded-xl bg-white/[0.08] hover:bg-white/15 disabled:opacity-25 text-xs font-semibold text-zinc-200 transition shrink-0"
              >
                <ChevronUp className="w-4 h-4" />
                <span className="hidden sm:inline">Prev</span>
              </button>

              {/* On mobile/tablet (< lg), quick thumb buttons for Key Points & 1-Q Check live right here */}
              <div className="flex-1 flex items-center gap-1.5 lg:hidden min-w-0">
                <button
                  type="button"
                  onClick={() => openDrawerTo('takeaways')}
                  className="flex-1 min-h-[36px] px-2 rounded-xl bg-white/[0.08] hover:bg-white/15 text-[11px] font-semibold text-white transition truncate"
                >
                  {activeShort.keyPoints.length} Key Points
                </button>
                <button
                  type="button"
                  onClick={() => openDrawerTo('quiz')}
                  className={`flex-1 min-h-[36px] px-2 rounded-xl text-[11px] font-semibold transition truncate ${
                    quizAced
                      ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                      : 'bg-violet-500/25 text-violet-100 border border-violet-400/30'
                  }`}
                >
                  {quizAced ? 'Quiz Aced ✓' : '1-Q Check'}
                </button>
              </div>

              {/* On desktop (lg+), show concise short counter */}
              <span className="hidden lg:inline text-[11px] text-zinc-400 font-medium truncate">
                Swipe or tap · Short <span className="font-mono text-white font-bold">#{activeShort.id}</span> of {SHORTS.length}
              </span>

              <button
                type="button"
                onClick={goNext}
                disabled={activeShort.id === SHORTS.length}
                aria-label="Next Short"
                title="Next Short (↓)"
                className="flex items-center justify-center gap-1 min-h-[36px] px-3 rounded-xl bg-white text-black hover:bg-zinc-200 disabled:opacity-25 text-xs font-bold transition shrink-0"
              >
                <span>Next</span>
                <ChevronDown className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Mobile Slide-Up Drawer with swipe-down-to-close handle */}
        {drawerOpen && (
          <div className="fixed inset-0 z-50 flex flex-col justify-end bg-black/75 backdrop-blur-sm lg:hidden">
            <div className="flex-1" onClick={() => setDrawerOpen(false)} />
            <div className="h-[82dvh] max-w-lg w-full mx-auto bg-zinc-950 border-t border-white/15 rounded-t-3xl flex flex-col overflow-hidden animate-slide-up shadow-2xl safe-bottom">
              {/* Drag-down handle & header */}
              <div
                onTouchStart={(e) => {
                  drawerTouchYRef.current = e.touches[0].clientY;
                }}
                onTouchEnd={(e) => {
                  if (drawerTouchYRef.current === null) return;
                  const delta = e.changedTouches[0].clientY - drawerTouchYRef.current;
                  drawerTouchYRef.current = null;
                  if (delta > 55) setDrawerOpen(false);
                }}
                className="px-4 pt-2 pb-3 border-b border-white/10 shrink-0 select-none"
              >
                <div className="w-10 h-1 rounded-full bg-white/25 mx-auto mb-2.5" />
                <div className="flex items-center justify-between gap-2">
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
                    className="w-8 h-8 rounded-full bg-white/10 text-zinc-300 hover:text-white flex items-center justify-center shrink-0"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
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
