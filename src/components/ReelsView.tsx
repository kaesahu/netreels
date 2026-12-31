import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  Bookmark,
  Brain,
  Check,
  CheckCircle2,
  ChevronDown,
  Maximize2,
  MessageSquareText,
  Minimize2,
  MoreHorizontal,
  Play,
  Repeat,
  RotateCcw,
  SkipForward,
  Sparkles,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { CHAPTERS } from '../data/chapters';
import { CHAPTER_MAP, SHORTS, formatDuration, getShortsForChapter } from '../data/shorts';
import { VIDEO_IDS, type AudioMode, type EndBehavior, type LearningShort } from '../data/types';
import {
  StudyCompanionContent,
  type CompanionTab,
} from './StudyCompanionContent';
import {
  YouTubeSegmentPlayer,
  type VideoFitMode,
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
  const feedRef = useRef<HTMLDivElement | null>(null);
  const playerRef = useRef<YouTubeSegmentPlayerHandle | null>(null);
  const scrubberRef = useRef<HTMLDivElement | null>(null);
  const drawerTouchYRef = useRef<number | null>(null);
  const overlayTouchRef = useRef<{
    startY: number;
    startX: number;
    startScrollTop: number;
    startTime: number;
    dragging: boolean;
  } | null>(null);
  const scrollIdleTimerRef = useRef<number | null>(null);
  const didInitialScrollRef = useRef(false);
  const activeShortIdRef = useRef(activeShort.id);

  const [globalTimeSec, setGlobalTimeSec] = useState(activeShort.startSec);
  const [localTimeSec, setLocalTimeSec] = useState(0);
  const [isScrubbing, setIsScrubbing] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [hasStartedPlayback, setHasStartedPlayback] = useState(false);
  const [isFeedScrolling, setIsFeedScrolling] = useState(false);
  const [fitMode, setFitMode] = useState<VideoFitMode>('fit');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [chaptersOpen, setChaptersOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [companionTab, setCompanionTab] = useState<CompanionTab>('takeaways');
  const [showEndToast, setShowEndToast] = useState(false);
  const [popHeart, setPopHeart] = useState(false);

  activeShortIdRef.current = activeShort.id;

  const durationSec = activeShort.endSec - activeShort.startSec;
  const progressPct = durationSec > 0 ? Math.min(100, (localTimeSec / durationSec) * 100) : 0;
  const quizSelection = quizAnswers[activeShort.id];
  const anySheetOpen = drawerOpen || chaptersOpen || moreOpen;

  const scrollToShort = useCallback((id: number, behavior: ScrollBehavior = 'smooth') => {
    const feed = feedRef.current;
    if (!feed) return;
    const targetTop = Math.max(0, (id - 1) * feed.clientHeight);
    setIsFeedScrolling(behavior === 'smooth');
    feed.scrollTo({ top: targetTop, behavior });
    if (scrollIdleTimerRef.current) window.clearTimeout(scrollIdleTimerRef.current);
    scrollIdleTimerRef.current = window.setTimeout(
      () => setIsFeedScrolling(false),
      behavior === 'smooth' ? 400 : 60
    );
  }, []);

  useLayoutEffect(() => {
    if (!didInitialScrollRef.current) {
      didInitialScrollRef.current = true;
      scrollToShort(activeShort.id, 'instant' as ScrollBehavior);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    setGlobalTimeSec(activeShort.startSec);
    setLocalTimeSec(0);
    setShowEndToast(false);

    const feed = feedRef.current;
    if (feed) {
      const expectedTop = Math.max(0, (activeShort.id - 1) * feed.clientHeight);
      if (Math.abs(feed.scrollTop - expectedTop) > 12) {
        scrollToShort(activeShort.id, 'smooth');
      }
    }
  }, [activeShort.id, activeShort.startSec, scrollToShort]);

  useEffect(() => {
    const onResize = () => {
      const feed = feedRef.current;
      if (feed) {
        feed.scrollTop = Math.max(0, (activeShortIdRef.current - 1) * feed.clientHeight);
      }
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // Listen to native `scrollend` (iOS 17.4+ / Android Chrome) so isFeedScrolling NEVER gets stuck true
  useEffect(() => {
    const feed = feedRef.current;
    if (!feed) return;
    const onScrollEnd = () => {
      if (scrollIdleTimerRef.current) {
        window.clearTimeout(scrollIdleTimerRef.current);
        scrollIdleTimerRef.current = null;
      }
      const h = feed.clientHeight;
      if (h > 0) {
        const idx = Math.round(feed.scrollTop / h);
        const target = SHORTS[Math.max(0, Math.min(SHORTS.length - 1, idx))];
        if (target && target.id !== activeShortIdRef.current) {
          playerRef.current?.primeGesturePlay(target.startSec);
          onSelectShort(target.id);
        }
      }
      setIsFeedScrolling(false);
    };
    feed.addEventListener('scrollend', onScrollEnd);
    return () => feed.removeEventListener('scrollend', onScrollEnd);
  }, [onSelectShort]);

  const handleFeedScroll = () => {
    const feed = feedRef.current;
    if (!feed) return;
    if (!isFeedScrolling) setIsFeedScrolling(true);
    if (scrollIdleTimerRef.current) window.clearTimeout(scrollIdleTimerRef.current);

    scrollIdleTimerRef.current = window.setTimeout(() => {
      const h = feed.clientHeight;
      if (h <= 0) return;
      const idx = Math.round(feed.scrollTop / h);
      const target = SHORTS[Math.max(0, Math.min(SHORTS.length - 1, idx))];
      setIsFeedScrolling(false);
      if (target && target.id !== activeShortIdRef.current) {
        playerRef.current?.primeGesturePlay(target.startSec);
        onSelectShort(target.id);
      }
    }, 140);
  };

  const goNext = useCallback(() => {
    if (activeShort.id < SHORTS.length) {
      const nextId = activeShort.id + 1;
      setShowEndToast(false);
      playerRef.current?.primeGesturePlay(SHORTS[nextId - 1].startSec);
      onSelectShort(nextId);
      scrollToShort(nextId, 'smooth');
    }
  }, [activeShort.id, onSelectShort, scrollToShort]);

  const goPrev = useCallback(() => {
    if (activeShort.id > 1) {
      const prevId = activeShort.id - 1;
      setShowEndToast(false);
      playerRef.current?.primeGesturePlay(SHORTS[prevId - 1].startSec);
      onSelectShort(prevId);
      scrollToShort(prevId, 'smooth');
    }
  }, [activeShort.id, onSelectShort, scrollToShort]);

  const handleSelectChapter = useCallback(
    (chapterId: number) => {
      const chShorts = getShortsForChapter(chapterId);
      if (!chShorts.length) return;
      const firstUnmastered = chShorts.find((s) => !understoodIds.includes(s.id));
      const target = firstUnmastered ?? chShorts[0];
      setChaptersOpen(false);
      playerRef.current?.primeGesturePlay(target.startSec);
      onSelectShort(target.id);
      scrollToShort(target.id, 'smooth');
    },
    [onSelectShort, scrollToShort, understoodIds]
  );

  const handleSegmentEnd = useCallback(() => {
    onMarkWatched(activeShort.id);
    if (endBehavior === 'auto-next') {
      if (activeShort.id < SHORTS.length) goNext();
      else setShowEndToast(true);
    } else if (endBehavior === 'pause-quiz') {
      setShowEndToast(true);
    }
  }, [activeShort.id, endBehavior, goNext, onMarkWatched]);

  const handleDoubleTap = useCallback(() => {
    onMarkUnderstood(activeShort.id);
    setPopHeart(true);
    window.setTimeout(() => setPopHeart(false), 650);
  }, [activeShort.id, onMarkUnderstood]);

  const openDrawerTo = (tab: CompanionTab) => {
    setCompanionTab(tab);
    if (window.innerWidth < 1024) setDrawerOpen(true);
  };

  // Keyboard shortcuts on desktop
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
        setShowEndToast(false);
      } else if (e.key.toLowerCase() === 'f') {
        setFitMode((m) => (m === 'fill' ? 'fit' : 'fill'));
      } else if (e.key.toLowerCase() === 'g') {
        onToggleUnderstood(activeShort.id);
      } else if (e.key.toLowerCase() === 's') {
        onToggleSaved(activeShort.id);
      } else if (e.key === 'Escape') {
        setDrawerOpen(false);
        setChaptersOpen(false);
        setMoreOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeShort.id, goNext, goPrev, onToggleSaved, onToggleUnderstood]);

  // Pointer scrubbing on the razor-thin Instagram bottom scrubber
  const scrubAtClientX = (clientX: number) => {
    const el = scrubberRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    const localTarget = ratio * durationSec;
    setLocalTimeSec(localTarget);
    playerRef.current?.seekLocal(localTarget);
    setShowEndToast(false);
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

  const showLivePlayer = !isFeedScrolling && !anySheetOpen;
  const posterSrc = `https://i.ytimg.com/vi/${VIDEO_IDS[audioMode]}/hqdefault.jpg`;

  return (
    <div className="h-full w-full bg-black flex items-stretch justify-center gap-6 px-0 py-0 sm:px-4 sm:py-3 overflow-hidden max-w-6xl mx-auto">
      {/* FULL-SCREEN 9:16 INSTAGRAM REELS STAGE */}
      <div className="relative isolate flex-1 sm:flex-none sm:h-full sm:aspect-[9/16] sm:max-w-[430px] h-full w-full overflow-hidden bg-black sm:rounded-3xl sm:border sm:border-white/10 sm:shadow-2xl">
        {/* Double-Tap Got It Pop */}
        {popHeart && (
          <div className="pointer-events-none absolute inset-0 z-40 flex items-center justify-center">
            <div className="animate-heart-pop bg-emerald-500/90 text-black rounded-full p-5 shadow-2xl">
              <CheckCircle2 className="w-12 h-12 stroke-[2.5]" />
            </div>
          </div>
        )}

        {/* SINGLE PERSISTENT FULL-SCREEN YOUTUBE PLAYER LAYER (behind floating UI, hidden offscreen while scrolling/sheets open) */}
        <div
          onTouchStart={(e) => {
            const feed = feedRef.current;
            if (!feed) return;
            const t = e.touches[0];
            overlayTouchRef.current = {
              startY: t.clientY,
              startX: t.clientX,
              startScrollTop: feed.scrollTop,
              startTime: Date.now(),
              dragging: false,
            };
          }}
          onTouchMove={(e) => {
            const st = overlayTouchRef.current;
            const feed = feedRef.current;
            if (!st || !feed) return;
            const t = e.touches[0];
            const dy = t.clientY - st.startY;
            const dx = t.clientX - st.startX;
            if (!st.dragging && Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) {
              st.dragging = true;
              setIsFeedScrolling(true);
            }
            if (st.dragging) {
              feed.scrollTop = st.startScrollTop - dy;
            }
          }}
          onTouchEnd={(e) => {
            const st = overlayTouchRef.current;
            overlayTouchRef.current = null;
            if (!st || !st.dragging) {
              setIsFeedScrolling(false);
              return;
            }
            const dy = e.changedTouches[0].clientY - st.startY;
            const dt = Math.max(1, Date.now() - st.startTime);
            const velocity = Math.abs(dy) / dt;
            const shouldAdvance = Math.abs(dy) > 48 || velocity > 0.35;
            if (shouldAdvance && dy < 0 && activeShort.id < SHORTS.length) {
              goNext();
            } else if (shouldAdvance && dy > 0 && activeShort.id > 1) {
              goPrev();
            } else {
              scrollToShort(activeShort.id, 'smooth');
            }
          }}
          onTouchCancel={() => {
            overlayTouchRef.current = null;
            setIsFeedScrolling(false);
            scrollToShort(activeShort.id, 'instant' as ScrollBehavior);
          }}
          onWheel={(e) => {
            const feed = feedRef.current;
            if (!feed) return;
            feed.scrollTop += e.deltaY;
          }}
          className="absolute z-0"
          style={
            showLivePlayer
              ? { inset: 0 }
              : {
                  top: 0,
                  left: '-200vw',
                  width: '320px',
                  height: '568px',
                  pointerEvents: 'none',
                }
          }
        >
          <YouTubeSegmentPlayer
            ref={playerRef}
            short={activeShort}
            audioMode={audioMode}
            playbackRate={playbackRate}
            autoLoop={endBehavior === 'loop'}
            fitMode={fitMode}
            hideIframe={anySheetOpen}
            onTimeUpdate={(g, l) => {
              setGlobalTimeSec(g);
              if (!isScrubbing) setLocalTimeSec(l);
            }}
            onPlayStateChange={(playing) => {
              if (playing) setHasStartedPlayback(true);
            }}
            onSegmentEnd={handleSegmentEnd}
            onDoubleTap={handleDoubleTap}
          />
        </div>

        {/* NATIVE VERTICAL SCROLL-SNAP FEED OF ALL 65 FULL-SCREEN REELS */}
        <div
          ref={feedRef}
          onScroll={handleFeedScroll}
          className={`relative h-full w-full overflow-y-scroll snap-y snap-mandatory no-scrollbar overscroll-y-contain ${
            showLivePlayer ? 'z-20 pointer-events-none' : 'z-20 pointer-events-auto'
          }`}
          style={{ WebkitOverflowScrolling: 'touch' }}
        >
          {SHORTS.map((short) => {
            const ch = CHAPTER_MAP[short.chapterId];
            const isCurrent = short.id === activeShort.id;
            const isNearby = Math.abs(short.id - activeShort.id) <= 3;
            const sDuration = short.endSec - short.startSec;
            const sUnderstood = understoodIds.includes(short.id);
            const sSaved = savedIds.includes(short.id);
            const sQuizAced = quizAnswers[short.id] === short.checkQuestion.correctIndex;

            return (
              <article
                key={short.id}
                className="relative h-full w-full snap-start snap-always shrink-0 overflow-hidden"
              >
                {/* Slide poster backdrop ONLY for adjacent slides or while actively scrolling (never stuck over current live video!) */}
                {isNearby && (!isCurrent || isFeedScrolling || (!hasStartedPlayback && !showLivePlayer)) && (
                  <div className="absolute inset-0 bg-black overflow-hidden pointer-events-none">
                    {fitMode === 'fit' && (
                      <img
                        src={posterSrc}
                        alt=""
                        aria-hidden="true"
                        className="absolute inset-0 w-full h-full object-cover blur-2xl scale-125 opacity-35"
                      />
                    )}
                    <div
                      className={
                        fitMode === 'fill'
                          ? 'absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 h-full aspect-video min-w-full'
                          : 'absolute inset-0 flex items-center justify-center pb-28 sm:pb-24 landscape:pb-0'
                      }
                    >
                      <div
                        className={
                          fitMode === 'fill'
                            ? 'w-full h-full'
                            : 'w-full max-h-full aspect-video shadow-2xl'
                        }
                      >
                        <img
                          src={posterSrc}
                          alt={short.title}
                          loading="lazy"
                          className="w-full h-full object-contain bg-black brightness-95"
                        />
                      </div>
                    </div>
                    <div
                      className={`absolute inset-0 flex items-center justify-center ${
                        fitMode === 'fit' ? 'pb-28 sm:pb-24 landscape:pb-0' : ''
                      }`}
                    >
                      <div className="w-16 h-16 rounded-full bg-black/55 backdrop-blur-md border border-white/25 flex items-center justify-center shadow-2xl">
                        <Play className="w-7 h-7 text-white fill-white ml-1" />
                      </div>
                    </div>
                  </div>
                )}

                {/* Subtle Instagram top & bottom readability gradients (zero solid boxes!) */}
                <div className="pointer-events-none absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-black/75 via-black/25 to-transparent" />
                <div className="pointer-events-none absolute inset-x-0 bottom-0 h-56 bg-gradient-to-t from-black/90 via-black/45 to-transparent" />

                {/* MINIMAL FLOATING TOP BAR (Translucent pill + Mute) */}
                <div className="absolute inset-x-0 top-0 safe-top z-30 transform-gpu pointer-events-auto px-3 pt-3 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setChaptersOpen(true)}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-black/45 hover:bg-black/65 backdrop-blur-md border border-white/15 text-xs font-semibold text-white shadow-lg transition max-w-[72%]"
                  >
                    <span>{ch.emoji}</span>
                    <span className="truncate">{ch.shortTitle}</span>
                    <span className="text-white/60 font-mono text-[11px] shrink-0">
                      {short.id}/65
                    </span>
                    <ChevronDown className="w-3.5 h-3.5 text-white/75 shrink-0" />
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      const mutedNow = playerRef.current?.toggleMute() ?? false;
                      setIsMuted(mutedNow);
                    }}
                    aria-label={isMuted ? 'Unmute' : 'Mute'}
                    className="w-9 h-9 rounded-full bg-black/45 hover:bg-black/65 backdrop-blur-md border border-white/15 text-white flex items-center justify-center shadow-lg transition"
                  >
                    {isMuted ? (
                      <VolumeX className="w-4 h-4 text-rose-400" />
                    ) : (
                      <Volume2 className="w-4 h-4" />
                    )}
                  </button>
                </div>

                {/* MINIMAL INSTAGRAM BOTTOM-LEFT CAPTION + BOTTOM-RIGHT ICON RAIL */}
                <div className="absolute inset-x-0 bottom-3 z-30 transform-gpu px-3.5 flex items-end justify-between gap-3 pointer-events-none">
                  {/* Bottom-Left Floating Caption (Instagram Reels style) */}
                  <div className="flex-1 min-w-0 space-y-1.5 pb-1 pointer-events-auto">
                    {isCurrent && showEndToast && (
                      <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-violet-600/90 backdrop-blur-md text-xs font-bold text-white shadow-xl mb-1">
                        <button
                          type="button"
                          onClick={() => openDrawerTo('quiz')}
                          className="flex items-center gap-1"
                        >
                          <Sparkles className="w-3.5 h-3.5" />
                          <span>1-Q Check</span>
                        </button>
                        {short.id < SHORTS.length && (
                          <>
                            <span className="opacity-40">·</span>
                            <button
                              type="button"
                              onClick={goNext}
                              className="underline underline-offset-2"
                            >
                              Next ↓
                            </button>
                          </>
                        )}
                      </div>
                    )}

                    <button
                      type="button"
                      onClick={() => openDrawerTo('takeaways')}
                      className="text-left block w-full group focus:outline-none"
                    >
                      <div className="text-[11px] font-semibold text-white/75 drop-shadow">
                        Ch {ch.id} · {formatDuration(sDuration)}
                        {audioMode === 'no-sfx' ? ' · Clean' : ''}
                        {playbackRate !== 1 ? ` · ${playbackRate}×` : ''}
                      </div>
                      <h2 className="text-[16px] font-bold text-white leading-snug line-clamp-2 drop-shadow-[0_1px_4px_rgba(0,0,0,0.9)] mt-0.5">
                        {short.title}
                      </h2>
                      <p className="text-[12px] text-white/80 line-clamp-1 drop-shadow-[0_1px_3px_rgba(0,0,0,0.9)] mt-0.5">
                        {short.mentalModel}
                      </p>
                    </button>
                  </div>

                  {/* Bottom-Right Pure Instagram Reels Floating Action Column */}
                  <div className="flex flex-col items-center gap-4 pb-1 pointer-events-auto shrink-0">
                    {/* Got It (Heart-style mastery toggle) */}
                    <button
                      type="button"
                      onClick={() => onToggleUnderstood(short.id)}
                      aria-label={sUnderstood ? 'Understood' : 'Mark Understood'}
                      className="flex flex-col items-center gap-0.5 active:scale-90 transition"
                    >
                      <CheckCircle2
                        className={`w-7 h-7 drop-shadow-[0_2px_6px_rgba(0,0,0,0.85)] ${
                          sUnderstood ? 'text-emerald-400 fill-emerald-500/25' : 'text-white'
                        }`}
                      />
                      <span className="text-[10px] font-semibold text-white drop-shadow">
                        {sUnderstood ? 'Got It' : 'Learn'}
                      </span>
                    </button>

                    {/* Key Points & Transcript (Comments-style) */}
                    <button
                      type="button"
                      onClick={() => openDrawerTo('takeaways')}
                      aria-label="Key Points & Notes"
                      className="flex flex-col items-center gap-0.5 active:scale-90 transition"
                    >
                      <MessageSquareText className="w-7 h-7 text-white drop-shadow-[0_2px_6px_rgba(0,0,0,0.85)]" />
                      <span className="text-[10px] font-semibold text-white drop-shadow">
                        {short.keyPoints.length}
                      </span>
                    </button>

                    {/* 1-Question Check */}
                    <button
                      type="button"
                      onClick={() => openDrawerTo('quiz')}
                      aria-label="Quick 1-Question Check"
                      className="flex flex-col items-center gap-0.5 active:scale-90 transition"
                    >
                      <Brain
                        className={`w-7 h-7 drop-shadow-[0_2px_6px_rgba(0,0,0,0.85)] ${
                          sQuizAced ? 'text-violet-400' : 'text-white'
                        }`}
                      />
                      <span className="text-[10px] font-semibold text-white drop-shadow">
                        {sQuizAced ? 'Aced' : 'Quiz'}
                      </span>
                    </button>

                    {/* Save */}
                    <button
                      type="button"
                      onClick={() => onToggleSaved(short.id)}
                      aria-label="Save Short"
                      className="flex flex-col items-center gap-0.5 active:scale-90 transition"
                    >
                      <Bookmark
                        className={`w-6 h-6 drop-shadow-[0_2px_6px_rgba(0,0,0,0.85)] ${
                          sSaved ? 'text-amber-400 fill-amber-400' : 'text-white'
                        }`}
                      />
                    </button>

                    {/* Aspect Ratio Toggle: Default Uncropped 16:9 Fit <-> Optional 9:16 Zoom Fill */}
                    <button
                      type="button"
                      onClick={() => setFitMode((m) => (m === 'fit' ? 'fill' : 'fit'))}
                      aria-label={fitMode === 'fit' ? 'Zoom to fill 9:16' : 'Fit full 16:9 frame'}
                      title={fitMode === 'fit' ? 'Zoom to fill screen' : 'Show full uncropped 16:9 frame'}
                      className="flex flex-col items-center gap-0.5 active:scale-90 transition"
                    >
                      {fitMode === 'fit' ? (
                        <Maximize2 className="w-6 h-6 text-white drop-shadow-[0_2px_6px_rgba(0,0,0,0.85)]" />
                      ) : (
                        <Minimize2 className="w-6 h-6 text-amber-400 drop-shadow-[0_2px_6px_rgba(0,0,0,0.85)]" />
                      )}
                      <span className="text-[9.5px] font-semibold text-white/90 drop-shadow">
                        {fitMode === 'fit' ? 'Zoom' : 'Fit'}
                      </span>
                    </button>

                    {/* More Options (Speed, SFX, Loop/Auto) */}
                    <button
                      type="button"
                      onClick={() => setMoreOpen(true)}
                      aria-label="Playback options"
                      className="active:scale-90 transition"
                    >
                      <MoreHorizontal className="w-6 h-6 text-white drop-shadow-[0_2px_6px_rgba(0,0,0,0.85)]" />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>

        {/* RAZOR-THIN INSTAGRAM REELS BOTTOM SCRUBBER (Touch-draggable!) */}
        <div
          ref={scrubberRef}
          onPointerDown={handleScrubPointerDown}
          onPointerMove={handleScrubPointerMove}
          onPointerUp={handleScrubPointerUp}
          onPointerCancel={handleScrubPointerUp}
          className="absolute inset-x-0 bottom-0 z-30 transform-gpu pt-4 pb-0.5 cursor-pointer touch-none select-none"
          title="Drag to scrub within this short"
        >
          {isScrubbing && (
            <div className="mb-1.5 mx-auto w-fit px-2.5 py-0.5 rounded-full bg-black/80 text-[11px] font-mono font-bold text-white">
              {formatDuration(localTimeSec)} / {formatDuration(durationSec)}
            </div>
          )}
          <div className={`w-full bg-white/25 transition-all ${isScrubbing ? 'h-1.5' : 'h-[3px]'}`}>
            <div
              className="h-full bg-white transition-[width] duration-100"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>
      </div>

      {/* MOBILE SLIDE-UP SHEET: KEY POINTS, 1-Q CHECK & TRANSCRIPT */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 flex flex-col justify-end bg-black/70 backdrop-blur-sm lg:hidden">
          <div className="flex-1" onClick={() => setDrawerOpen(false)} />
          <div className="h-[80dvh] max-w-lg w-full mx-auto bg-zinc-950 border-t border-white/15 rounded-t-3xl flex flex-col overflow-hidden animate-slide-up shadow-2xl safe-bottom">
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
                  scrollToShort(id, 'smooth');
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

      {/* CHAPTER PICKER SHEET (Replaces bulky permanent Stories bar!) */}
      {chaptersOpen && (
        <div className="fixed inset-0 z-50 flex flex-col justify-end bg-black/70 backdrop-blur-sm">
          <div className="flex-1" onClick={() => setChaptersOpen(false)} />
          <div className="max-h-[75dvh] max-w-lg w-full mx-auto bg-zinc-950 border-t border-white/15 rounded-t-3xl flex flex-col overflow-hidden animate-slide-up shadow-2xl safe-bottom">
            <div className="px-4 pt-2.5 pb-3 border-b border-white/10 flex items-center justify-between">
              <div>
                <div className="text-sm font-bold text-white">Jump to Chapter</div>
                <div className="text-[11px] text-zinc-400">
                  {understoodIds.length} of 65 shorts mastered
                </div>
              </div>
              <button
                type="button"
                onClick={() => setChaptersOpen(false)}
                className="w-8 h-8 rounded-full bg-white/10 text-zinc-300 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="overflow-y-auto p-3 space-y-1.5 no-scrollbar">
              {CHAPTERS.map((ch) => {
                const chShorts = getShortsForChapter(ch.id);
                const done = chShorts.filter((s) => understoodIds.includes(s.id)).length;
                const isActive = ch.id === activeShort.chapterId;
                const isComplete = done === chShorts.length;
                return (
                  <button
                    key={ch.id}
                    type="button"
                    onClick={() => handleSelectChapter(ch.id)}
                    className={`w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-2xl border text-left transition ${
                      isActive
                        ? 'bg-white/10 border-amber-400/50 text-white'
                        : 'bg-zinc-900/60 border-white/5 text-zinc-200 hover:bg-zinc-900'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="text-lg shrink-0">{ch.emoji}</span>
                      <div className="min-w-0">
                        <div className="text-xs font-bold truncate">
                          Ch {ch.id}. {ch.title}
                        </div>
                        <div className="text-[10px] text-zinc-400">{chShorts.length} shorts</div>
                      </div>
                    </div>
                    <span
                      className={`text-[11px] font-mono font-bold px-2 py-0.5 rounded-full shrink-0 flex items-center gap-1 ${
                        isComplete
                          ? 'bg-emerald-500/20 text-emerald-300'
                          : 'bg-white/5 text-zinc-400'
                      }`}
                    >
                      {isComplete && <Check className="w-3 h-3" />}
                      {done}/{chShorts.length}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* PLAYBACK OPTIONS SHEET (More •••) */}
      {moreOpen && (
        <div className="fixed inset-0 z-50 flex flex-col justify-end bg-black/70 backdrop-blur-sm">
          <div className="flex-1" onClick={() => setMoreOpen(false)} />
          <div className="max-w-lg w-full mx-auto bg-zinc-950 border-t border-white/15 rounded-t-3xl p-4 space-y-4 animate-slide-up shadow-2xl safe-bottom">
            <div className="flex items-center justify-between">
              <span className="text-sm font-bold text-white">Reel Controls</span>
              <button
                type="button"
                onClick={() => setMoreOpen(false)}
                className="w-8 h-8 rounded-full bg-white/10 text-zinc-300 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Aspect Ratio */}
            <div className="space-y-1.5">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                Video Framing
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setFitMode('fit')}
                  className={`py-2 rounded-xl text-xs font-semibold transition ${
                    fitMode === 'fit' ? 'bg-white text-black' : 'bg-zinc-900 text-zinc-300'
                  }`}
                >
                  Full Frame (16:9)
                </button>
                <button
                  type="button"
                  onClick={() => setFitMode('fill')}
                  className={`py-2 rounded-xl text-xs font-semibold transition ${
                    fitMode === 'fill' ? 'bg-white text-black' : 'bg-zinc-900 text-zinc-300'
                  }`}
                >
                  Zoom Fill (9:16)
                </button>
              </div>
            </div>

            {/* Speed */}
            <div className="space-y-1.5">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                Playback Speed
              </div>
              <div className="grid grid-cols-5 gap-1.5">
                {SPEED_OPTIONS.map((spd) => (
                  <button
                    key={spd}
                    type="button"
                    onClick={() => onPlaybackRateChange(spd)}
                    className={`py-2 rounded-xl text-xs font-mono font-bold transition ${
                      playbackRate === spd ? 'bg-white text-black' : 'bg-zinc-900 text-zinc-300'
                    }`}
                  >
                    {spd}×
                  </button>
                ))}
              </div>
            </div>

            {/* Audio Track */}
            <div className="space-y-1.5">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                Audio Track
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => onAudioModeChange('original')}
                  className={`py-2 rounded-xl text-xs font-semibold transition ${
                    audioMode === 'original' ? 'bg-white text-black' : 'bg-zinc-900 text-zinc-300'
                  }`}
                >
                  Original (SFX)
                </button>
                <button
                  type="button"
                  onClick={() => onAudioModeChange('no-sfx')}
                  className={`py-2 rounded-xl text-xs font-semibold transition ${
                    audioMode === 'no-sfx' ? 'bg-sky-400 text-black' : 'bg-zinc-900 text-zinc-300'
                  }`}
                >
                  Clean (No SFX)
                </button>
              </div>
            </div>

            {/* When Short Ends */}
            <div className="space-y-1.5">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                When a Short Ends
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    ['pause-quiz', 'Pause & Quiz', Sparkles],
                    ['auto-next', 'Auto Scroll', SkipForward],
                    ['loop', 'Loop Clip', Repeat],
                  ] as const
                ).map(([mode, label, Icon]) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => onEndBehaviorChange(mode)}
                    className={`py-2 px-2 rounded-xl text-xs font-semibold flex items-center justify-center gap-1 transition ${
                      endBehavior === mode ? 'bg-white text-black' : 'bg-zinc-900 text-zinc-300'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{label}</span>
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                playerRef.current?.replay();
                setMoreOpen(false);
              }}
              className="w-full py-2.5 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-bold text-white flex items-center justify-center gap-1.5"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Replay Short #{activeShort.id}</span>
            </button>
          </div>
        </div>
      )}

      {/* Desktop Side Study Companion Panel (only on wide desktop lg+) */}
      <aside className="hidden lg:flex flex-col w-[420px] xl:w-[460px] h-full min-h-0 rounded-3xl border border-white/10 bg-zinc-950/95 overflow-hidden">
        <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between shrink-0 bg-zinc-900/50">
          <div className="min-w-0">
            <div className="text-[11px] font-bold uppercase tracking-wider text-amber-400">
              Deep Understanding Companion
            </div>
            <div className="text-xs text-zinc-400 truncate">
              Scroll or press ↑ / ↓ · Space play · F fit/fill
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
            onSelectShort={(id) => {
              onSelectShort(id);
              scrollToShort(id, 'smooth');
            }}
            onSearchTerm={onSearchTerm}
            onNextShort={goNext}
          />
        </div>
      </aside>
    </div>
  );
}
