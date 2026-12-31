import { useEffect, useRef, useState } from 'react';
import { Check, ChevronLeft, ChevronRight } from 'lucide-react';
import { CHAPTERS } from '../data/chapters';
import { getShortsForChapter } from '../data/shorts';

interface Props {
  activeChapterId: number;
  understoodIds: number[];
  onSelectChapter: (chapterId: number) => void;
}

export function StoriesBar({ activeChapterId, understoodIds, onSelectChapter }: Props) {
  const scrollerRef = useRef<HTMLDivElement | null>(null);
  const activeElRef = useRef<HTMLButtonElement | null>(null);
  const [canLeft, setCanLeft] = useState(false);
  const [canRight, setCanRight] = useState(true);

  const updateScrollButtons = () => {
    const el = scrollerRef.current;
    if (!el) return;
    setCanLeft(el.scrollLeft > 8);
    setCanRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 8);
  };

  useEffect(() => {
    activeElRef.current?.scrollIntoView({
      behavior: 'smooth',
      inline: 'center',
      block: 'nearest',
    });
    const t = window.setTimeout(updateScrollButtons, 250);
    return () => window.clearTimeout(t);
  }, [activeChapterId]);

  useEffect(() => {
    updateScrollButtons();
    window.addEventListener('resize', updateScrollButtons);
    return () => window.removeEventListener('resize', updateScrollButtons);
  }, []);

  const scrollByAmount = (dx: number) => {
    scrollerRef.current?.scrollBy({ left: dx, behavior: 'smooth' });
  };

  return (
    <div className="relative w-full border-b border-white/10 bg-black/95 backdrop-blur-md shrink-0">
      {canLeft && (
        <button
          type="button"
          onClick={() => scrollByAmount(-240)}
          aria-label="Scroll chapters left"
          className="hidden sm:flex absolute left-1.5 top-1/2 -translate-y-1/2 z-10 w-7 h-7 rounded-full bg-zinc-900/95 hover:bg-zinc-800 border border-white/15 text-white items-center justify-center shadow-lg transition"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>
      )}
      {canRight && (
        <button
          type="button"
          onClick={() => scrollByAmount(240)}
          aria-label="Scroll chapters right"
          className="hidden sm:flex absolute right-1.5 top-1/2 -translate-y-1/2 z-10 w-7 h-7 rounded-full bg-zinc-900/95 hover:bg-zinc-800 border border-white/15 text-white items-center justify-center shadow-lg transition"
        >
          <ChevronRight className="w-4 h-4" />
        </button>
      )}

      <div
        ref={scrollerRef}
        onScroll={updateScrollButtons}
        className="flex items-center gap-2.5 sm:gap-3 overflow-x-auto no-scrollbar px-2.5 sm:px-9 py-1.5 sm:py-2"
      >
        {CHAPTERS.map((chapter) => {
          const chShorts = getShortsForChapter(chapter.id);
          const masteredCount = chShorts.filter((s) => understoodIds.includes(s.id)).length;
          const total = chShorts.length;
          const isComplete = masteredCount === total && total > 0;
          const isActive = chapter.id === activeChapterId;
          const pct = total > 0 ? masteredCount / total : 0;
          const radius = 24;
          const circumference = 2 * Math.PI * radius;
          const strokeOffset = circumference * (1 - pct);

          return (
            <button
              key={chapter.id}
              ref={isActive ? activeElRef : null}
              type="button"
              onClick={() => onSelectChapter(chapter.id)}
              className="flex flex-col items-center gap-0.5 sm:gap-1 shrink-0 group focus:outline-none"
              title={`Chapter ${chapter.id}: ${chapter.title} (${masteredCount}/${total} mastered)`}
            >
              <div className="relative w-11 h-11 sm:w-14 sm:h-14 flex items-center justify-center">
                {/* Base / Instagram gradient ring */}
                <svg className="absolute inset-0 w-full h-full -rotate-90" viewBox="0 0 56 56">
                  <defs>
                    <linearGradient id={`ig-grad-${chapter.id}`} x1="0%" y1="0%" x2="100%" y2="100%">
                      <stop offset="0%" stopColor="#f59e0b" />
                      <stop offset="50%" stopColor="#ec4899" />
                      <stop offset="100%" stopColor="#8b5cf6" />
                    </linearGradient>
                  </defs>
                  <circle
                    cx="28"
                    cy="28"
                    r={radius}
                    fill="none"
                    stroke={isActive ? 'rgba(255,255,255,0.22)' : 'rgba(255,255,255,0.12)'}
                    strokeWidth="2.8"
                  />
                  {(pct > 0 || isActive) && (
                    <circle
                      cx="28"
                      cy="28"
                      r={radius}
                      fill="none"
                      stroke={isComplete ? '#10b981' : `url(#ig-grad-${chapter.id})`}
                      strokeWidth={isActive ? '3.2' : '2.8'}
                      strokeLinecap="round"
                      strokeDasharray={circumference}
                      strokeDashoffset={isActive && pct === 0 ? 0 : strokeOffset}
                      className="transition-all duration-500"
                    />
                  )}
                </svg>

                {/* Inner avatar circle */}
                <div
                  className={`w-8 h-8 sm:w-11 sm:h-11 rounded-full flex items-center justify-center text-sm sm:text-lg transition-transform duration-200 group-hover:scale-105 ${
                    isActive
                      ? 'bg-zinc-800 ring-2 ring-black'
                      : 'bg-zinc-900/90 ring-2 ring-black'
                  }`}
                >
                  <span>{chapter.emoji}</span>
                </div>

                {/* Chapter number or complete checkmark badge */}
                <span
                  className={`absolute -bottom-0.5 -right-0.5 min-w-[16px] sm:min-w-[18px] h-[16px] sm:h-[18px] px-1 rounded-full text-[8.5px] sm:text-[9px] font-bold flex items-center justify-center border-2 border-black ${
                    isComplete
                      ? 'bg-emerald-500 text-black'
                      : isActive
                      ? 'bg-amber-400 text-black'
                      : 'bg-zinc-800 text-zinc-300'
                  }`}
                >
                  {isComplete ? <Check className="w-2.5 h-2.5 stroke-[3]" /> : chapter.id}
                </span>
              </div>

              <span
                className={`text-[9.5px] sm:text-[10px] leading-tight max-w-[52px] sm:max-w-[60px] truncate transition-colors ${
                  isActive
                    ? 'text-white font-semibold'
                    : isComplete
                    ? 'text-emerald-400 font-medium'
                    : 'text-zinc-400 group-hover:text-zinc-200'
                }`}
              >
                {chapter.shortTitle}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
